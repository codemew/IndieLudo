import crypto from 'node:crypto';
import { SCHEMAS, matchesSchema, type Ack, type TableIntent } from '../shared/protocol.js';
import type { Rng, TableKind } from '../shared/games.js';
import { applyBusiness, createBusiness, surrenderBusiness, type BusinessAction } from '../shared/business.js';
import { applySnakes, createSnakes, surrenderSnakes, type SnakesAction } from '../shared/snakes.js';
import { tableActor, tableMs, tableView, type PublicTable, type TableAction, type TableEvent, type TableState } from '../shared/tables.js';
import { MAX_MISSED_TURNS, tempoOf, type Color, type Seat } from '../shared/types.js';
import type { DB } from './db.js';
import type { DiceFn } from './dice.js';
import { businessRulesOf, snakesRulesOf, type Lobby } from './lobbies.js';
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
  log?: (msg: string) => void;
}

type LiveTable = Live<TableState, TableEvent>;

/** A bidder needs less time than someone running their empire. Parts of the turn timer. */
const PHASE_TIME: Partial<Record<string, number>> = { picking: 0.6, auction: 0.7, trade: 1.5, manage: 1.5, debt: 2 };

/**
 * Snakes & Ladders and Business, run like Ludo: the phones only say what they would like to do, the
 * server rolls, checks and decides. Exactly one player is to act at any moment (tableActor).
 */
export class TableGames extends SeatedGames<TableState, TableEvent> {
  private readonly rng: Rng;
  private readonly botDelayMs: number;
  private readonly animScale: number;

  constructor(private opts: TableGamesOptions) {
    super(opts, ['snakes', 'business']);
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
    const seat = this.actorSeat(state);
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
    const events = this.attempt(() => (state.kind === 'snakes' ? surrenderSnakes(state, seat.color, this.rng) : surrenderBusiness(state, seat.color, this.rng)));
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
    const pace = tableMs(state.kind, game.lastEvents) * this.animScale * tempoOf(state);
    game.lastEvents = [];
    const seat = this.actorSeat(state);
    if (seat.controller !== 'human' || state.auto) {
      state.deadline = 0;
      const think = state.botBattle ? Math.min(this.botDelayMs, BOT_BATTLE_THINK_MS) : state.turn.phase === 'auction' ? this.botDelayMs / 2 : this.botDelayMs;
      game.timer = setTimeout(() => this.play(game, false), think + pace);
      return;
    }
    const allowed = this.opts.turnTimeoutSec * 1000 * (PHASE_TIME[state.turn.phase] ?? 1);
    const ms = Math.min(timeLeftMs ?? allowed, allowed) + pace;
    state.deadline = Date.now() + ms;
    game.timer = setTimeout(() => this.play(game, true), ms);
  }

  /** The server acts for whoever is to act: a bot, or a person whose timer ran out (MAX_MISSED_TURNS in a row and a bot takes the seat). */
  private play(game: LiveTable, timedOut: boolean): void {
    const { state } = game;
    if (state.finished) return;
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
    case 'offer':
      return p.to === undefined ? null : { act: 'offer', to: p.to, give: p.give ?? [], want: p.want ?? [], giveCash: p.giveCash ?? 0, wantCash: p.wantCash ?? 0 };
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
