import crypto from 'node:crypto';
import { SCHEMAS, matchesSchema, type Ack } from '../shared/protocol.js';
import { BASE, boardOf } from '../shared/board.js';
import { BASE_EXIT_HOPS, moveMs } from '../shared/heft.js';
import { applyMove, applyRespawn, applyRoll, applySurrender, createGameState, distinctChoices, legalMoves, TOKENS_PER_PLAYER } from '../shared/rules.js';
import { randomPortals } from '../shared/portals.js';
import { viewFor } from '../shared/powers.js';
import {
  FIRST_BLOOD_MS,
  FLOAT_PUSH_MS,
  FLOAT_STEP_MS,
  MAX_MISSED_TURNS,
  ORB_SPAWN_MS,
  PORTAL_MS,
  POWER_PICKUP_MS,
  SHIELD_BREAK_MS,
  SURRENDER_MS,
  WILDCARD_MS,
  WILDCARD_STAGGER_MS,
  tempoOf,
  type Color,
  type GameEvent,
  type GameState,
  type PublicGameState,
  type Seat,
} from '../shared/types.js';
import { chooseMove } from './bot.js';
import type { DB } from './db.js';
import type { DiceFn } from './dice.js';
import type { Lobby } from './lobbies.js';
import { BOT_BATTLE_THINK_MS, SeatedGames, type LiveGame as Live } from './seatedGames.js';

export interface GameManagerOptions {
  db: DB;
  dice: DiceFn;
  turnTimeoutSec: number;
  /** Time to choose a token after the roll (default: the same as `turnTimeoutSec`). */
  moveTimeoutSec?: number;
  disconnectGraceSec: number;
  /** "Thinking" pause before a bot acts, on top of the time the clients spend animating. */
  botDelayMs?: number;
  /** Pause before the server plays a human's only possible move. */
  autoMoveDelayMs?: number;
  /** Scales the animation time the server waits out before acting (0 in tests). */
  animScale?: number;
  randomInt?: (min: number, max: number) => number;
  /**
   * A change to send out. `state` is the whole truth, cloaked tokens included (power ups): pass it
   * through viewFor (powers.ts) for each phone, never straight out.
   */
  onUpdate?: (state: PublicGameState, events?: GameEvent[]) => void;
  onGameOver?: (state: GameState) => void;
  /** Whether this session is (still) an admin's: a forced roll left behind by one who has since logged out is dropped, not used. */
  isAdminSession?: (sessionId: number) => boolean;
  /** An admin's forced roll was used up (`value` null): tell that admin's session, and nobody else. */
  onForcedChange?: (sessionId: number, gameId: string, value: number | null) => void;
  log?: (msg: string) => void;
}

type LiveGame = Live<GameState, GameEvent>;

/** An admin's test aid: the next roll of this player's seat comes up `value` instead of from the dice. */
interface Forced {
  userId: number;
  sessionId: number;
  value: number;
}

/** Ludo games: the turns, timers and dice. Seats, takeovers and saving are SeatedGames'. */
export class GameManager extends SeatedGames<GameState, GameEvent> {
  /**
   * Forced rolls by game id. Kept here and nowhere else (not in the game state, not saved, not sent to
   * anyone but the admin's own phone).
   */
  private forced = new Map<string, Forced>();
  private readonly botDelayMs: number;
  private readonly autoMoveDelayMs: number;
  private readonly animScale: number;
  private readonly randomInt: (min: number, max: number) => number;

  constructor(private opts: GameManagerOptions) {
    super(opts, ['ludo']);
    this.botDelayMs = opts.botDelayMs ?? 1400;
    this.autoMoveDelayMs = opts.autoMoveDelayMs ?? 700;
    this.animScale = opts.animScale ?? 1;
    this.randomInt = opts.randomInt ?? ((min, max) => crypto.randomInt(min, max));
  }

  protected kindOf(): 'ludo' {
    return 'ludo';
  }

  protected send(state: GameState, events?: GameEvent[]): void {
    this.opts.onUpdate?.(this.fullState(state), events);
  }

  /** The game as `viewerId`'s phone may see it (null: someone watching): with power ups, opponents' cloaked tokens are left out. */
  publicState(state: GameState, viewerId: number | null): PublicGameState {
    return viewFor(this.fullState(state), this.colorOf(state, viewerId));
  }

  /** The seat colour of a player in a game, or null for anyone else (a spectator, someone who left). */
  colorOf(state: GameState, userId: number | null): Color | null {
    return (userId !== null && state.seats.find((s) => s.userId === userId)?.color) || null;
  }

  /** Everything, cloaked tokens included: for the server's own use and for onUpdate, which redacts it per phone. */
  private fullState(state: GameState): PublicGameState {
    return { ...state, legalMoves: legalMoves(state), serverNow: Date.now() };
  }

  create(lobby: Lobby): GameState {
    const seats = SeatedGames.seatsOf(lobby);
    const state = createGameState({
      id: crypto.randomUUID(),
      lobbyId: lobby.id,
      seats,
      firstSeat: this.randomInt(0, seats.length),
      teams: Boolean(lobby.teams),
      share: Boolean(lobby.teams && lobby.share),
      board: lobby.size,
      ...(lobby.powerUps && { powerUps: { seed: this.randomInt(1, 2 ** 31) } }),
      ...(lobby.portals && { portals: randomPortals(boardOf(lobby.size), this.randomInt) }),
      ...(lobby.moveSeconds !== undefined && { moveSeconds: lobby.moveSeconds }),
      ...(lobby.golden && { golden: Object.fromEntries(seats.map((s) => [s.color, this.randomInt(0, TOKENS_PER_PLAYER)])) }),
    });
    return this.open(state, lobby);
  }

  roll(userId: number, payload: unknown): Ack {
    if (!matchesSchema(payload, SCHEMAS.roll)) return this.badPayload(userId, 'game:roll', payload);
    const p = payload as { gameId: string; version: number; actionId: string };
    return this.intent(userId, p, 'rolling', (state) => applyRoll(state, this.takeForced(state, userId) ?? this.opts.dice()));
  }

  /**
   * Admin test aid (the caller has checked the session is an admin's): the next roll of this player's
   * own seat is `value` (1 to 6) instead of a random one; 0 puts it back to chance. It is used once.
   */
  forceRoll(userId: number, sessionId: number, payload: unknown): Ack {
    if (!matchesSchema(payload, SCHEMAS.gameForce)) return this.badPayload(userId, 'game:force', payload);
    const p = payload as { gameId: string; value: number };
    const game = this.games.get(p.gameId);
    if (!game || game.state.finished || !game.state.seats.some((s) => s.userId === userId && s.controller === 'human')) return { ok: false, error: 'NO_GAME' };
    if (p.value > 0) this.forced.set(p.gameId, { userId, sessionId, value: p.value });
    else this.forced.delete(p.gameId);
    this.opts.log?.(`[admin] user ${userId} ${p.value > 0 ? `set the next roll to ${p.value}` : 'cleared the forced roll'} in ${p.gameId}`);
    return { ok: true, data: { value: p.value > 0 ? p.value : null } };
  }

  /** The roll waiting for this player in a game, for a phone that (re)connects. */
  forcedFor(gameId: string, userId: number): number | null {
    const f = this.games.has(gameId) ? this.forced.get(gameId) : undefined;
    return f && f.userId === userId ? f.value : null;
  }

  /** Uses up the forced roll if it is this human's: the value, or undefined when the dice should decide. */
  private takeForced(state: GameState, userId: number | null): number | undefined {
    const f = this.forced.get(state.id);
    if (!f || userId === null || f.userId !== userId) return undefined;
    this.forced.delete(state.id);
    this.opts.onForcedChange?.(f.sessionId, state.id, null);
    return this.opts.isAdminSession && !this.opts.isAdminSession(f.sessionId) ? undefined : f.value;
  }

  move(userId: number, payload: unknown): Ack {
    if (!matchesSchema(payload, SCHEMAS.move)) return this.badPayload(userId, 'game:move', payload);
    const p = payload as { gameId: string; version: number; actionId: string; dieIndex: number; tokenId: number; color?: Color; lap?: boolean; raid?: Color; back?: boolean };
    return this.intent(userId, p, 'moving', (state) => applyMove(state, p.dieIndex, p.tokenId, p.lap === true, p.color, p.raid, p.back === true));
  }

  /**
   * Validation order: duplicate action → seat ownership → phase → version → legality.
   * The die is only rolled after every check has passed.
   */
  private intent(
    userId: number,
    p: { gameId: string; version: number; actionId: string },
    phase: GameState['turn']['phase'],
    apply: (state: GameState) => GameEvent[],
  ): Ack {
    const game = this.games.get(p.gameId);
    if (!game) return { ok: false, error: 'NO_GAME' };
    const { state } = game;
    if (game.seen.has(p.actionId)) return { ok: true };
    if (state.finished) return { ok: false, error: 'GAME_OVER' };
    const seat = state.seats[state.turn.seat];
    if (seat.userId !== userId || seat.controller === 'bot') return { ok: false, error: 'NOT_YOUR_TURN' };
    if (state.turn.phase !== phase) return { ok: false, error: 'WRONG_PHASE' };
    if (p.version !== state.version) return { ok: false, error: 'STALE_VERSION' };
    const seatBefore = state.turn.seat;
    const events = this.attempt(() => apply(state));
    if (!Array.isArray(events)) return events;
    // Acting yourself takes the seat (and the rest of an auto-played turn) back.
    seat.controller = 'human';
    seat.timeouts = 0;
    state.turn.auto = false;
    this.remember(game, p.actionId);
    this.commit(game, events, seatBefore);
    return { ok: true };
  }

  /**
   * A player gives up, at any time (not only on their turn). Anyone seated can, also while a
   * takeover bot plays for them; a retry with the same action id is a no-op.
   */
  surrender(userId: number, payload: unknown): Ack {
    if (!matchesSchema(payload, SCHEMAS.surrender)) return this.badPayload(userId, 'game:surrender', payload);
    const p = payload as { gameId: string; actionId: string };
    return this.anytime(userId, p, 'surrendered', (state, seat) => applySurrender(state, seat.color));
  }

  /**
   * A wildcard entry: home tokens (a bitmask of token ids) go back to base. Any time, like a
   * surrender, and it doesn't take a seat back from a takeover bot.
   */
  respawn(userId: number, payload: unknown): Ack {
    if (!matchesSchema(payload, SCHEMAS.respawn)) return this.badPayload(userId, 'game:respawn', payload);
    const p = payload as { gameId: string; actionId: string; tokens: number };
    const ids = [0, 1, 2, 3].filter((i) => p.tokens & (1 << i));
    return this.anytime(userId, p, `made a wildcard entry (${ids.join(',')})`, (state, seat) => applyRespawn(state, seat.color, ids));
  }

  /**
   * An action a seated player may take whatever the turn (surrender, wildcard entry). A retry
   * with the same action id is a no-op. The current player's timer is paused for it, not reset.
   */
  private anytime(userId: number, p: { gameId: string; actionId: string }, what: string, apply: (state: GameState, seat: Seat) => GameEvent[]): Ack {
    const game = this.games.get(p.gameId);
    if (!game) return { ok: false, error: 'NO_GAME' };
    if (game.seen.has(p.actionId)) return { ok: true };
    const seat = game.state.seats.find((s) => s.userId === userId);
    if (!seat) return { ok: false, error: 'NOT_SEATED' };
    const seatBefore = game.state.turn.seat;
    const events = this.attempt(() => apply(game.state, seat));
    if (!Array.isArray(events)) return events;
    this.opts.log?.(`[game ${game.state.id}] ${seat.username} ${what}`);
    this.remember(game, p.actionId);
    this.commit(game, events, seatBefore, true);
    return { ok: true };
  }

  /**
   * Applies a game-logic change: new version, timers, persistence, broadcast. `pause`: someone
   * acted out of turn, so the current player keeps the time they had left (plus the animation).
   */
  private commit(game: LiveGame, events: GameEvent[], seatBefore: number, pause = false): void {
    game.state.version++;
    // Auto-play covers the rest of one turn only (bonus rolls included).
    if (game.state.turn.seat !== seatBefore) game.state.turn.auto = false;
    game.lastEvents = events;
    const left = game.state.turn.deadline - Date.now();
    this.schedule(game, pause && game.state.turn.seat === seatBefore && game.state.turn.deadline > 0 ? Math.max(0, left) : undefined);
    this.persist(game);
    this.send(game.state, events);
    if (game.state.finished) {
      this.forced.delete(game.state.id);
      this.retire(game);
      this.opts.onGameOver?.(game.state);
    }
  }

  /** `timeLeftMs`: the current player's time left, kept instead of a fresh full timer. */
  protected schedule(game: LiveGame, timeLeftMs?: number): void {
    clearTimeout(game.timer);
    game.timer = undefined;
    const { state } = game;
    if (state.finished) return;
    // Clients are still animating the last change; nobody should act before they finish.
    const pace = this.animationMs(game.lastEvents) * tempoOf(state);
    game.lastEvents = [];
    const seat = state.seats[state.turn.seat];
    if (seat.controller !== 'human' || state.turn.auto) {
      state.turn.deadline = 0;
      const think = state.botBattle ? Math.min(this.botDelayMs, BOT_BATTLE_THINK_MS) : this.botDelayMs;
      game.timer = setTimeout(() => this.act(game, false), think + pace);
      return;
    }
    // Rolling gets the full time; choosing a token once the dice are rolled gets less (a roll with a single choice is played for them at once, below).
    const fullMs = this.opts.turnTimeoutSec * 1000;
    // The host's move time for this game when set (the lobby's slider), else the server's.
    const pickMs = (state.moveSeconds ?? this.opts.moveTimeoutSec ?? this.opts.turnTimeoutSec) * 1000;
    const allowedMs = state.turn.phase === 'moving' ? Math.min(fullMs, pickMs) : fullMs;
    const timeoutMs = Math.min(timeLeftMs ?? allowedMs, allowedMs) + pace;
    state.turn.deadline = Date.now() + timeoutMs;
    if (state.turn.phase === 'moving' && distinctChoices(legalMoves(state), state).length === 1) {
      game.timer = setTimeout(() => this.act(game, false), this.autoMoveDelayMs + pace);
      return;
    }
    game.timer = setTimeout(() => this.act(game, true), timeoutMs);
  }

  /** Roughly how long clients take to animate these events (mirrors screens/game.ts). */
  private animationMs(events: GameEvent[]): number {
    let ms = 0;
    for (const e of events) {
      if (e.type === 'move' && e.portal !== undefined) ms += PORTAL_MS;
      if (e.type === 'roll') ms += 1200;
      else if (e.type === 'move' && e.back) ms += FLOAT_PUSH_MS + FLOAT_STEP_MS * Math.abs(e.from - (e.portal ?? e.to));
      else if (e.type === 'move') ms += moveMs(e.kills ?? 0, e.from === BASE ? BASE_EXIT_HOPS : (e.steps ?? e.die));
      else if (e.type === 'capture') ms += e.firstBlood ? 600 + FIRST_BLOOD_MS : 600;
      else if (e.type === 'penalty') ms += 1000;
      else if (e.type === 'noMoves') ms += 650;
      else if (e.type === 'bonus') ms += 500;
      else if (e.type === 'surrender') ms += SURRENDER_MS;
      else if (e.type === 'respawn') ms += WILDCARD_MS + WILDCARD_STAGGER_MS * (e.tokenIds.length - 1);
      else if (e.type === 'power') ms += POWER_PICKUP_MS;
      else if (e.type === 'shield') ms += SHIELD_BREAK_MS;
      else if (e.type === 'orb') ms += ORB_SPAWN_MS;
      // 'ghost' is what opponents get instead of a cloaked move: the move's own time covers it.
    }
    return ms * this.animScale;
  }

  /**
   * The server acts for the current seat: a bot, a forced single move, or a human whose
   * timer ran out. A missed timer auto-plays the rest of that turn; MAX_MISSED_TURNS missed
   * turns in a row hand the seat to a takeover bot.
   */
  private act(game: LiveGame, timedOut: boolean): void {
    const { state } = game;
    if (state.finished) return;
    const seat = state.seats[state.turn.seat];
    if (timedOut && seat.controller === 'human') {
      seat.timeouts++;
      if (seat.timeouts >= MAX_MISSED_TURNS) seat.controller = 'takeover';
      else state.turn.auto = true;
    }
    const seatBefore = state.turn.seat;
    let events: GameEvent[];
    if (state.turn.phase === 'rolling') {
      // A human's own roll played for them (their timer ran out) still honours an admin's forced roll.
      events = applyRoll(state, (seat.controller === 'human' ? this.takeForced(state, seat.userId) : undefined) ?? this.opts.dice());
    } else {
      const move = chooseMove(state);
      if (!move) return;
      events = applyMove(state, move.dieIndex, move.tokenId, move.lap === true, move.color, move.raid, move.back === true);
    }
    this.commit(game, events, seatBefore);
  }
}
