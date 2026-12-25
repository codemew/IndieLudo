import type { Ack } from '../shared/protocol.js';
import type { GameKind, SeatedState } from '../shared/games.js';
import { RuleError } from '../shared/rules.js';
import { themeOf, type ThemeId } from '../shared/themes.js';
import type { Seat } from '../shared/types.js';
import type { DB } from './db.js';
import type { Lobby } from './lobbies.js';

export interface SeatedGamesOptions {
  db: DB;
  disconnectGraceSec: number;
  log?: (msg: string) => void;
}

export interface LiveGame<S, E> {
  state: S;
  timer?: NodeJS.Timeout;
  graceTimers: Map<number, NodeJS.Timeout>;
  /** Recently applied action ids, oldest first, for idempotent retries. */
  seen: Set<string>;
  /** Events of the last change, so the next timer can wait until clients finish animating them. */
  lastEvents: E[];
}

const SEEN_LIMIT = 500;
export const FINISHED_RETENTION_MS = 10 * 60_000;
/** A bot battle's bots don't stop to "think": they act as soon as the phones finish animating. */
export const BOT_BATTLE_THINK_MS = 100;

/**
 * What every game on the server has in common, whatever is played: which games are live, who
 * controls each seat (players dropping offline, bots taking over, people coming back or leaving for
 * good), saving to and restoring from the database. The rules, timers and turns are the subclasses'
 * (gameManager.ts for Ludo, tableGames.ts for Snakes & Ladders and Business).
 */
export abstract class SeatedGames<S extends SeatedState, E> {
  protected games = new Map<string, LiveGame<S, E>>();

  constructor(private base: SeatedGamesOptions, private readonly kinds: readonly GameKind[]) {}

  /** The game's kind, as saved with it. */
  protected abstract kindOf(state: S): GameKind;
  /** Starts the timer of whoever is to act. */
  protected abstract schedule(game: LiveGame<S, E>): void;
  /** Whether a bot plays on for someone who has been offline for a while. */
  protected takesOver(_state: S): boolean {
    return true;
  }
  /** A game was read back after a restart. */
  protected woke(_state: S): void {}
  /** Sends the state to the phones. */
  protected abstract send(state: S, events?: E[]): void;

  get(gameId: string): S | undefined {
    return this.games.get(gameId)?.state;
  }

  /** Live game, or a finished one from the database (for players who missed the ending). */
  find(gameId: string): S | undefined {
    const live = this.games.get(gameId);
    if (live) return live.state;
    const row = this.base.db.prepare(`SELECT state_json FROM games WHERE id = ? AND kind IN (${this.marks()})`).get(gameId, ...this.kinds) as { state_json: string } | undefined;
    return row ? (JSON.parse(row.state_json) as S) : undefined;
  }

  private marks(): string {
    return this.kinds.map(() => '?').join(', ');
  }

  protected static seatsOf(lobby: Lobby): Omit<Seat, 'timeouts'>[] {
    return lobby.members.map((m) => ({
      color: m.color,
      userId: m.userId,
      username: m.username,
      ...(m.avatar && { avatar: m.avatar }),
      controller: m.isBot ? 'bot' : 'human',
      connected: m.isBot || m.connected,
    }));
  }

  /** A game that just started, on the board its lobby has next. */
  protected open(state: S, lobby: Lobby): S {
    state.theme = themeOf(lobby).id;
    if (state.seats.every((s) => s.controller === 'bot')) state.botBattle = true;
    const game: LiveGame<S, E> = { state, graceTimers: new Map(), seen: new Set(), lastEvents: [] };
    this.games.set(state.id, game);
    for (const seat of state.seats) if (seat.controller === 'human' && !seat.connected) this.startGrace(game, seat);
    this.schedule(game);
    this.persist(game);
    return state;
  }

  /** Reloads unfinished games after a restart. Everyone is offline until they reconnect. */
  restore(): number {
    const rows = this.base.db.prepare(`SELECT state_json FROM games WHERE finished = 0 AND kind IN (${this.marks()})`).all(...this.kinds) as { state_json: string }[];
    for (const row of rows) {
      const state = JSON.parse(row.state_json) as S;
      const game: LiveGame<S, E> = { state, graceTimers: new Map(), seen: new Set(), lastEvents: [] };
      this.games.set(state.id, game);
      this.woke(state);
      for (const seat of state.seats) {
        if (seat.controller === 'bot') continue;
        seat.connected = false;
        if (seat.controller === 'human') this.startGrace(game, seat);
      }
      this.schedule(game);
      this.persist(game);
    }
    return rows.length;
  }

  protected badPayload(userId: number, event: string, payload: unknown): Ack {
    this.base.log?.(`[anticheat] user ${userId} sent malformed ${event}: ${JSON.stringify(payload)?.slice(0, 200)}`);
    return { ok: false, error: 'BAD_PAYLOAD' };
  }

  /** Runs a rule: what happened, or the refusal to answer with. */
  protected attempt(apply: () => E[]): E[] | Ack {
    try {
      return apply();
    } catch (err) {
      if (err instanceof RuleError) return { ok: false, error: err.code };
      throw err;
    }
  }

  /** Hand a seat back from the takeover bot without making a move. */
  takeback(userId: number, gameId: string): Ack {
    const game = this.games.get(gameId);
    const seat = game?.state.seats.find((s) => s.userId === userId);
    if (!game || !seat) return { ok: false, error: 'NO_GAME' };
    if (seat.controller === 'takeover') {
      seat.controller = 'human';
      seat.timeouts = 0;
      this.touch(game);
    }
    return { ok: true };
  }

  /** Another theme for everyone at this board. Like presence it bumps no version, so it gets in nobody's way. */
  setTheme(gameId: string, theme: ThemeId): S | undefined {
    const game = this.games.get(gameId);
    if (!game || game.state.finished) return undefined;
    game.state.theme = theme;
    this.persist(game);
    return game.state;
  }

  setConnected(userId: number, connected: boolean): void {
    for (const game of this.games.values()) {
      if (game.state.finished) continue;
      const seat = game.state.seats.find((s) => s.userId === userId);
      if (!seat || seat.controller === 'bot' || seat.connected === connected) continue;
      seat.connected = connected;
      let controllerChanged = false;
      if (connected) {
        clearTimeout(game.graceTimers.get(userId));
        game.graceTimers.delete(userId);
        if (seat.controller === 'takeover') {
          seat.controller = 'human';
          seat.timeouts = 0;
          controllerChanged = true;
        }
      } else {
        this.startGrace(game, seat);
      }
      this.touch(game, controllerChanged);
    }
  }

  /** The player left the game for good: a bot plays their seat until the end. */
  leave(gameId: string, userId: number): void {
    const game = this.games.get(gameId);
    const seat = game?.state.seats.find((s) => s.userId === userId);
    if (!game || !seat || game.state.finished) return;
    clearTimeout(game.graceTimers.get(userId));
    game.graceTimers.delete(userId);
    seat.controller = 'bot';
    seat.userId = null;
    // Still their match, for the history.
    seat.leftBy = userId;
    seat.connected = true;
    this.touch(game);
  }

  /** The player changed their name or avatar ('' = none): games in progress show it right away. */
  updateUser(userId: number, profile: { username: string; avatar: string }): void {
    for (const game of this.games.values()) {
      const seat = game.state.seats.find((s) => s.userId === userId);
      if (seat) {
        seat.username = profile.username;
        if (profile.avatar) seat.avatar = profile.avatar;
        else delete seat.avatar;
        this.touch(game, false);
      }
    }
  }

  /**
   * Abandons a game everyone voted to abandon: it stops, nobody wins, nothing is recorded, and it is
   * gone from the database, so not in the match history. Returns it (for its lobby), or undefined.
   */
  abandon(gameId: string): S | undefined {
    const game = this.games.get(gameId);
    if (!game || game.state.finished) return undefined;
    this.clearTimers(game);
    this.games.delete(gameId);
    this.base.db.prepare('DELETE FROM games WHERE id = ?').run(gameId);
    return game.state;
  }

  /** Drops a game whose lobby closed (everyone gone). */
  abort(gameId: string): void {
    const game = this.games.get(gameId);
    if (!game) return;
    this.clearTimers(game);
    game.state.finished = true;
    this.persist(game);
    this.games.delete(gameId);
  }

  shutdown(): void {
    for (const game of this.games.values()) this.clearTimers(game);
  }

  private startGrace(game: LiveGame<S, E>, seat: Seat): void {
    if (seat.userId === null) return;
    const userId = seat.userId;
    clearTimeout(game.graceTimers.get(userId));
    game.graceTimers.set(
      userId,
      setTimeout(() => {
        game.graceTimers.delete(userId);
        if (!seat.connected && seat.controller === 'human' && !game.state.finished && this.takesOver(game.state)) {
          seat.controller = 'takeover';
          this.base.log?.(`[game ${game.state.id}] ${seat.username} offline for ${this.base.disconnectGraceSec}s; bot takes over`);
          this.touch(game);
        }
      }, this.base.disconnectGraceSec * 1000),
    );
  }

  protected remember(game: LiveGame<S, E>, actionId: string): void {
    game.seen.add(actionId);
    if (game.seen.size > SEEN_LIMIT) game.seen.delete(game.seen.values().next().value!);
  }

  /** The game just ended. Late resumes are served from the database once it leaves memory. */
  protected retire(game: LiveGame<S, E>): void {
    this.clearTimers(game);
    setTimeout(() => this.games.delete(game.state.id), FINISHED_RETENTION_MS).unref();
  }

  /**
   * Presence/controller change. The version is not bumped, so an opponent going offline
   * never invalidates the intent you are about to send. Timers are only reset when who
   * controls a seat changed, so presence changes never extend anyone's turn.
   */
  protected touch(game: LiveGame<S, E>, reschedule = true): void {
    if (reschedule) this.schedule(game);
    this.persist(game);
    this.send(game.state);
  }

  private clearTimers(game: LiveGame<S, E>): void {
    clearTimeout(game.timer);
    for (const t of game.graceTimers.values()) clearTimeout(t);
    game.graceTimers.clear();
  }

  protected persist(game: LiveGame<S, E>): void {
    const s = game.state;
    this.base.db
      .prepare(
        `INSERT INTO games (id, lobby_id, kind, state_json, version, updated_at, finished) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, version = excluded.version,
           updated_at = excluded.updated_at, finished = excluded.finished`,
      )
      .run(s.id, s.lobbyId, this.kindOf(s), JSON.stringify(s), s.version, Date.now(), s.finished ? 1 : 0);
  }
}
