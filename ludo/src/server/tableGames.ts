import crypto from 'node:crypto';
import { SCHEMAS, matchesSchema, type Ack, type TableIntent } from '../shared/protocol.js';
import type { Rng, TableKind } from '../shared/games.js';
import { applyBusiness, createBusiness, surrenderBusiness, type BusinessAction } from '../shared/business.js';
import { applyChess, createChess, flagChess, surrenderChess, timeLeft, type ChessAction, type ChessState } from '../shared/chess/duel.js';
import { applySnakes, createSnakes, surrenderSnakes, type SnakesAction } from '../shared/snakes.js';
import { botPace, tableActor, tableMs, tableView, type PublicTable, type TableAction, type TableEvent, type TableState } from '../shared/tables.js';
import { MAX_MISSED_TURNS, tempoOf, type Color, type Seat } from '../shared/types.js';
import type { DB } from './db.js';
import type { DiceFn } from './dice.js';
import { businessRulesOf, chessRulesOf, snakesRulesOf, type Lobby } from './lobbies.js';
import { BOT_BATTLE_THINK_MS, SeatedGames, type LiveGame as Live } from './seatedGames.js';
import { chooseBusiness, chooseSnakes } from './tableBots.js';

export interface TableGamesOptions {
  db: DB;
  dice: DiceFn;
  turnTimeoutSec: number;
  disconnectGraceSec: number;
  /** "Thinking" pause before a bot acts, on top of the time the clients spend animating. */
  botDelayMs?: number;
  /** Scales the animation time the server waits out before acting (0 in tests). */
  animScale?: number;
  randomInt?: (min: number, max: number) => number;
  /** A change to send out, already without the server's secrets. */
  onUpdate?: (state: PublicTable, events?: TableEvent[]) => void;
  onGameOver?: (state: TableState) => void;
  /** What a bot plays in a game of chess ("e2e4"). */
  chessMove?: (state: ChessState) => Promise<string | null>;
  log?: (msg: string) => void;
}

type LiveTable = Live<TableState, TableEvent>;

/** A bidder needs less time than someone running their empire. Parts of the turn timer. */
const PHASE_TIME: Partial<Record<string, number>> = { picking: 0.6, auction: 0.7, trade: 1.5, manage: 1.5, debt: 2 };

/**
 * Snakes & Ladders, Business and chess, run like Ludo: the phones only say what they would like to
 * do, the server rolls, checks and decides. Exactly one player is to act at any moment (tableActor).
 * Chess differs in two ways: its clocks take the place of the turn timer, and nobody ever plays for
 * a person. Someone who goes offline loses time, and someone who leaves has given up.
 */
export class TableGames extends SeatedGames<TableState, TableEvent> {
  private readonly rng: Rng;
  private readonly botDelayMs: number;
  private readonly animScale: number;

  constructor(private opts: TableGamesOptions) {
    super(opts, ['snakes', 'business', 'chess']);
    this.rng = { die: opts.dice, int: opts.randomInt ?? ((min, max) => crypto.randomInt(min, max)) };
    this.botDelayMs = opts.botDelayMs ?? 1400;
    this.animScale = opts.animScale ?? 1;
  }

  protected kindOf(state: TableState): TableKind {
    return state.kind;
  }

  protected send(state: TableState, events?: TableEvent[]): void {
    this.opts.onUpdate?.(this.publicState(state), events);
  }

  /** What the phones may see, the same for everyone. */
  publicState(state: TableState): PublicTable {
    return { ...tableView(state), serverNow: Date.now() };
  }

  create(lobby: Lobby): TableState {
    const opts = { id: crypto.randomUUID(), lobbyId: lobby.id, seats: SeatedGames.seatsOf(lobby), rng: this.rng };
    if (lobby.game === 'chess') return this.open(createChess({ ...opts, rules: chessRulesOf(lobby) }), lobby);
    return this.open(lobby.game === 'business' ? createBusiness({ ...opts, rules: businessRulesOf(lobby) }) : createSnakes({ ...opts, rules: snakesRulesOf(lobby) }), lobby);
  }

  /** Validation order as for Ludo: duplicate action → seat ownership → version → the rules. */
  act(userId: number, payload: unknown): Ack {
    const p = payload as TableIntent;
    const game = matchesSchema(payload, SCHEMAS.tableAct) ? this.games.get(p.gameId) : undefined;
    const action = matchesSchema(payload, SCHEMAS.tableAct) ? actionOf(p) : null;
    if (!action) return this.badPayload(userId, 'table:act', payload);
    if (!game) return { ok: false, error: 'NO_GAME' };
    const { state } = game;
    if (game.seen.has(p.actionId)) return { ok: true };
    if (state.finished) return { ok: false, error: 'GAME_OVER' };
    // What only makes sense in the other games.
    if (isChessAct(action) ? state.kind !== 'chess' : state.kind === 'chess' && action.act !== 'accept') return this.badPayload(userId, 'table:act', payload);
    // A word about a draw may be said at any time; everything else on one's own turn.
    const seat = state.kind === 'chess' && action.act !== 'move' ? (state.seats.find((s) => s.userId === userId) ?? this.actorSeat(state)) : this.actorSeat(state);
    if (seat.userId !== userId || seat.controller === 'bot') return { ok: false, error: 'NOT_YOUR_TURN' };
    if (p.version !== state.version) return { ok: false, error: 'STALE_VERSION' };
    const events = this.attempt(() => this.apply(state, seat.color, action));
    if (!Array.isArray(events)) return events;
    // Acting yourself takes the seat (and the rest of an auto-played turn) back.
    seat.controller = 'human';
    seat.timeouts = 0;
    state.auto = false;
    this.remember(game, p.actionId);
    this.commit(game, events, seat.color);
    return { ok: true };
  }

  /** A player gives up, at any time. A retry with the same action id is a no-op. */
  surrender(userId: number, payload: unknown): Ack {
    if (!matchesSchema(payload, SCHEMAS.surrender)) return this.badPayload(userId, 'game:surrender', payload);
    const p = payload as { gameId: string; actionId: string };
    const game = this.games.get(p.gameId);
    if (!game) return { ok: false, error: 'NO_GAME' };
    if (game.seen.has(p.actionId)) return { ok: true };
    const { state } = game;
    const seat = state.seats.find((s) => s.userId === userId);
    if (!seat) return { ok: false, error: 'NOT_SEATED' };
    const before = tableActor(state);
    const left = state.deadline - Date.now();
    const events = this.attempt(() => (state.kind === 'chess' ? surrenderChess(state, seat.color) : state.kind === 'snakes' ? surrenderSnakes(state, seat.color, this.rng) : surrenderBusiness(state, seat.color, this.rng)));
    if (!Array.isArray(events)) return events;
    this.opts.log?.(`[game ${state.id}] ${seat.username} surrendered`);
    this.remember(game, p.actionId);
    // Someone else was to act: they keep the time they had left.
    this.commit(game, events, before, !state.finished && tableActor(state) === before && state.deadline > 0 ? Math.max(0, left) : undefined);
    return { ok: true };
  }

  private actorSeat(state: TableState): Seat {
    const color = tableActor(state);
    return state.seats.find((s) => s.color === color)!;
  }

  private apply(state: TableState, color: Color, action: TableAction): TableEvent[] {
    if (state.kind === 'chess') return applyChess(state, color, action as ChessAction);
    return state.kind === 'snakes' ? applySnakes(state, color, action as SnakesAction, this.rng) : applyBusiness(state, color, action as BusinessAction, this.rng);
  }

  /** `before`: who was to act until now. `timeLeftMs`: they still are, and keep the time they had. */
  private commit(game: LiveTable, events: TableEvent[], before: Color, timeLeftMs?: number): void {
    const { state } = game;
    state.version++;
    // Auto-play lasts until the turn (or the bidding, or the question) passes to someone else.
    if (state.finished || tableActor(state) !== before || events.some((e) => e.type === 'turn')) state.auto = false;
    game.lastEvents = events;
    this.schedule(game, timeLeftMs);
    this.persist(game);
    this.send(state, events);
    if (state.finished) {
      this.retire(game);
      this.opts.onGameOver?.(state);
    }
  }

  protected schedule(game: LiveTable, timeLeftMs?: number): void {
    clearTimeout(game.timer);
    game.timer = undefined;
    const { state } = game;
    if (state.finished) return;
    if (state.kind === 'chess') return this.runClock(game as Live<ChessState, TableEvent>);
    const pace = tableMs(state.kind, game.lastEvents) * this.animScale * tempoOf(state);
    game.lastEvents = [];
    const seat = this.actorSeat(state);
    if (seat.controller !== 'human' || state.auto) {
      state.deadline = 0;
      const delay = this.botDelayMs * botPace(state.kind);
      const think = state.botBattle ? Math.min(delay, BOT_BATTLE_THINK_MS) : state.turn.phase === 'auction' ? delay / 2 : delay;
      game.timer = setTimeout(() => this.play(game, false), think + pace);
      return;
    }
    const allowed = this.opts.turnTimeoutSec * 1000 * (PHASE_TIME[state.turn.phase] ?? 1);
    const ms = Math.min(timeLeftMs ?? allowed, allowed) + pace;
    state.deadline = Date.now() + ms;
    game.timer = setTimeout(() => this.play(game, true), ms);
  }

  // ---- chess ----

  protected override takesOver(state: TableState): boolean {
    return state.kind !== 'chess';
  }

  /** The time the server was down is nobody's. */
  protected override woke(state: TableState): void {
    if (state.kind === 'chess') state.clockAt = Date.now();
  }

  /** The clock of whoever is to move runs until it is empty; a bot thinks for a moment and moves. */
  private runClock(game: Live<ChessState, TableEvent>): void {
    const { state } = game;
    game.lastEvents = [];
    const now = Date.now();
    const left = Math.max(0, timeLeft(state, now));
    state.deadline = now + left;
    const seat = this.actorSeat(state);
    const live = game as unknown as LiveTable;
    if (seat.controller !== 'bot') {
      game.timer = setTimeout(() => this.commit(live, flagChess(state), seat.color), left);
      return;
    }
    const { version } = state;
    const think = state.botBattle ? 350 : Math.min(this.botDelayMs, left / 20);
    game.timer = setTimeout(() => {
      const still = () => this.games.get(state.id) === live && !state.finished && state.version === version;
      void (this.opts.chessMove?.(state) ?? Promise.resolve(null))
        .catch((err: Error) => {
          this.opts.log?.(`[game ${state.id}] the chess engine failed: ${err.message}`);
          return null;
        })
        .then((uci) => {
          if (!still()) return;
          // Without a move there is no game: the bot gives up rather than leave a person waiting.
          const events = this.attempt(() => (uci ? applyChess(state, seat.color, { act: 'move', uci }) : surrenderChess(state, seat.color)));
          if (Array.isArray(events)) this.commit(live, events, seat.color);
        });
    }, think);
  }

  /** Nobody plays on for someone who leaves a game of chess: they have given up. */
  override leave(gameId: string, userId: number): void {
    const game = this.games.get(gameId);
    const seat = game?.state.seats.find((s) => s.userId === userId);
    if (game && seat && game.state.kind === 'chess' && !game.state.finished) return this.commit(game, surrenderChess(game.state, seat.color), seat.color);
    super.leave(gameId, userId);
  }

  /** The server acts for whoever is to act: a bot, or a person whose timer ran out (MAX_MISSED_TURNS in a row and a bot takes the seat). */
  private play(game: LiveTable, timedOut: boolean): void {
    const { state } = game;
    if (state.finished || state.kind === 'chess') return;
    const seat = this.actorSeat(state);
    if (timedOut && seat.controller === 'human') {
      seat.timeouts++;
      if (seat.timeouts >= MAX_MISSED_TURNS) seat.controller = 'takeover';
      else state.auto = true;
    }
    const action = state.kind === 'snakes' ? chooseSnakes(state) : chooseBusiness(state, seat.controller === 'human');
    this.commit(game, this.apply(state, seat.color, action), seat.color);
  }
}

/** Something only a game of chess knows ("accept" is an answer in Business too). */
const isChessAct = (a: TableAction): boolean => a.act === 'move' || a.act === 'refuse' || (a.act === 'offer' && !('to' in a));

/** The action in a payload (its fields already have the right types), or null when it isn't one. */
export function actionOf(p: TableIntent): TableAction | null {
  switch (p.act) {
    case 'pick':
      return p.index === undefined ? null : { act: 'pick', index: p.index };
    case 'bid':
      return p.amount === undefined ? null : { act: 'bid', amount: p.amount };
    case 'build':
    case 'sell':
    case 'mortgage':
    case 'redeem':
      return p.square === undefined ? null : { act: p.act, square: p.square };
    case 'move':
      return p.uci === undefined ? null : { act: 'move', uci: p.uci };
    case 'refuse':
      return { act: p.act };
    case 'offer':
      // A draw (chess) goes to the only other player; a trade names who it is for.
      return p.to === undefined ? { act: 'offer' } : { act: 'offer', to: p.to, give: p.give ?? [], want: p.want ?? [], giveCash: p.giveCash ?? 0, wantCash: p.wantCash ?? 0 };
    case 'roll':
    case 'fine':
    case 'pass':
    case 'buy':
    case 'decline':
    case 'drop':
    case 'accept':
    case 'reject':
    case 'bankrupt':
    case 'end':
      return { act: p.act };
    default:
      return null;
  }
}
