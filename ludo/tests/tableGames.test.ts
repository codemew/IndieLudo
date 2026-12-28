import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDb, type DB } from '../src/server/db.js';
import { MatchHistory } from '../src/server/history.js';
import type { Lobby } from '../src/server/lobbies.js';
import { TableGames, actionOf, type TableGamesOptions } from '../src/server/tableGames.js';
import type { BusinessState } from '../src/shared/business.js';
import type { SnakesState } from '../src/shared/snakes.js';
import { tableActor, tableAwards, tableMs, tableView, walkOf, type PublicTable, type TableEvent, type TableState } from '../src/shared/tables.js';
import type { Color } from '../src/shared/types.js';

let db: DB;
let sent: { state: PublicTable; events?: TableEvent[] }[];
let over: TableState[];
let dice: number[];

const lobby = (game: 'snakes' | 'business', who: (number | null)[] = [1, 2], extra: Partial<Lobby> = {}): Lobby =>
  ({
    id: 'L1',
    name: 'T',
    hostId: 1,
    passwordHash: '',
    members: who.map((id, i) => ({ color: (['red', 'green', 'yellow', 'blue'] as Color[])[i], userId: id, username: id ? `u${id}` : 'Bot', isBot: id === null, ready: true, connected: true, ...(id === 1 && { avatar: 'fox' }) })),
    spectators: [],
    status: 'waiting',
    gameId: null,
    createdAt: 0,
    allOfflineSince: null,
    game,
    snakes: { surprises: false },
    ...extra,
  }) as Lobby;

const make = (opts: Partial<TableGamesOptions> = {}) =>
  new TableGames({
    db,
    dice: () => dice.shift() ?? 1,
    randomInt: (min) => min,
    turnTimeoutSec: 30,
    disconnectGraceSec: 20,
    botDelayMs: 1000,
    animScale: 0,
    onUpdate: (state, events) => sent.push(structuredClone({ state, ...(events && { events }) })),
    onGameOver: (s) => over.push(s),
    ...opts,
  });

let n = 0;
const intent = (s: TableState, act: string, extra: object = {}) => ({ gameId: s.id, version: s.version, actionId: `action-${n++}`, act, ...extra });

beforeEach(() => {
  vi.useFakeTimers();
  db = openDb(':memory:');
  sent = [];
  over = [];
  dice = [];
});
afterEach(() => vi.useRealTimers());

describe('playing', () => {
  it('starts the lobby’s game with its rules', () => {
    const t = make();
    const s = t.create(lobby('snakes', [1, 2], { snakes: { bumps: true, surprises: false } })) as SnakesState;
    expect(s.kind).toBe('snakes');
    expect(s.rules).toEqual({ freshBoard: false, surprises: false, bumps: true, pickDie: false });
    expect(s.seats[0].avatar).toBe('fox');
    const b = t.create(lobby('business', [1, null], { business: { rounds: 0 } })) as BusinessState;
    expect(b.rules).toEqual({ auctions: true, jackpot: true, rounds: 0 });
    expect(t.publicState(b)).not.toHaveProperty('decks');
    expect(b.decks).toBeDefined();
    expect(t.get(b.id)).toBe(b);
  });

  it('checks every intent: shape, seat, version, rules, and repeats', () => {
    const log = vi.fn();
    const t = make({ log });
    const s = t.create(lobby('snakes')) as SnakesState;
    dice = [3, 4];
    expect(t.act(1, { ...intent(s, 'roll'), die: 6 })).toEqual({ ok: false, error: 'BAD_PAYLOAD' });
    expect(t.act(1, intent(s, 'dance'))).toEqual({ ok: false, error: 'BAD_PAYLOAD' });
    expect(t.act(1, intent(s, 'pick'))).toEqual({ ok: false, error: 'BAD_PAYLOAD' });
    expect(log).toHaveBeenCalledTimes(3);
    expect(t.act(1, { ...intent(s, 'roll'), gameId: 'nope' })).toEqual({ ok: false, error: 'NO_GAME' });
    expect(t.act(2, intent(s, 'roll'))).toEqual({ ok: false, error: 'NOT_YOUR_TURN' });
    expect(t.act(1, { ...intent(s, 'roll'), version: 7 })).toEqual({ ok: false, error: 'STALE_VERSION' });
    expect(t.act(1, intent(s, 'pick', { index: 0 }))).toEqual({ ok: false, error: 'WRONG_PHASE' });
    // An action of the other game.
    expect(t.act(1, intent(s, 'buy'))).toEqual({ ok: false, error: 'ILLEGAL_MOVE' });
    const p = intent(s, 'roll');
    expect(t.act(1, p)).toEqual({ ok: true });
    expect(t.act(1, p)).toEqual({ ok: true });
    expect(s.pos.red).toBe(3);
    expect(sent.at(-1)!.events!.map((e) => e.type)).toEqual(['roll', 'move', 'turn']);
    expect(s.version).toBe(2);
  });

  it('every kind of action has its fields', () => {
    const base = { gameId: 'g', version: 1, actionId: 'abcdefgh' };
    expect(actionOf({ ...base, act: 'pick', index: 1 })).toEqual({ act: 'pick', index: 1 });
    expect(actionOf({ ...base, act: 'bid', amount: 200 })).toEqual({ act: 'bid', amount: 200 });
    expect(actionOf({ ...base, act: 'bid' })).toBeNull();
    expect(actionOf({ ...base, act: 'build', square: 3 })).toEqual({ act: 'build', square: 3 });
    expect(actionOf({ ...base, act: 'mortgage' })).toBeNull();
    // Without anyone to trade with it is an offer of a draw, for chess.
    expect(actionOf({ ...base, act: 'offer' })).toEqual({ act: 'offer' });
    expect(actionOf({ ...base, act: 'move', uci: 'e2e4' })).toEqual({ act: 'move', uci: 'e2e4' });
    expect(actionOf({ ...base, act: 'move' })).toBeNull();
    expect(actionOf({ ...base, act: 'refuse' })).toEqual({ act: 'refuse' });
    expect(actionOf({ ...base, act: 'offer', to: 'red', giveCash: 100, want: [3] })).toEqual({ act: 'offer', to: 'red', give: [], want: [3], giveCash: 100, wantCash: 0 });
    for (const act of ['roll', 'fine', 'pass', 'buy', 'decline', 'drop', 'accept', 'reject', 'bankrupt', 'end']) expect(actionOf({ ...base, act })).toEqual({ act });
  });

  it('bots play by themselves, and a game between bots runs to the end', () => {
    const t = make({ dice: () => 1 + (n++ % 6), animScale: 1 });
    const s = t.create(lobby('business', [null, null, null]));
    expect(s.botBattle).toBe(true);
    expect(s.deadline).toBe(0);
    vi.advanceTimersByTime(4 * 3600_000);
    expect(s.finished).toBe(true);
    expect(over).toEqual([s]);
    // Gone from memory after a while, still there for late phones.
    vi.advanceTimersByTime(3600_000);
    expect(t.get(s.id)).toBeUndefined();
    expect(t.find(s.id)!.finished).toBe(true);
    const h = new MatchHistory(db);
    const [m] = h.list().matches;
    expect(m).toMatchObject({ game: 'business', botBattle: true });
    expect(m.players).toHaveLength(3);
    expect(m.players[0]).toMatchObject({ place: 1, won: true, bot: true });
    expect(h.get(s.id)).not.toHaveProperty('decks');
  });
});

describe('the clock', () => {
  it('plays for whoever is too late, and only for the rest of their turn', () => {
    const t = make();
    const s = t.create(lobby('snakes')) as SnakesState;
    expect(s.deadline).toBe(Date.now() + 30_000);
    dice = [6, 3];
    vi.advanceTimersByTime(30_000);
    expect(s.pos.red).toBe(6);
    expect(s.auto).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(s.pos.red).toBe(9);
    expect(tableActor(s)).toBe('green');
    expect(s.auto).toBe(false);
    expect(s.seats[0].timeouts).toBe(1);
  });

  it('a bidder gets less time, and someone else’s missed turn is not theirs', () => {
    const t = make();
    const s = t.create(lobby('business')) as BusinessState;
    dice = [1, 2];
    s.cash.red = 700; // can't buy the 800 square
    vi.advanceTimersByTime(30_000);
    expect(s.turn.phase).toBe('buy');
    vi.advanceTimersByTime(1299); // in Business a bot thinks a little longer
    expect(s.turn.phase).toBe('buy');
    vi.advanceTimersByTime(1);
    expect(s.turn.phase).toBe('auction');
    expect(tableActor(s)).toBe('green');
    expect(s.auto).toBe(false);
    expect(s.deadline).toBe(Date.now() + 21_000);
    vi.advanceTimersByTime(21_000);
    expect(s.auction!.active).toEqual(['red']);
  });

  it('five missed turns in a row and a bot takes the seat, until the player acts or takes it back', () => {
    const t = make({ dice: () => 1 });
    const s = t.create(lobby('snakes', [1, 2], { snakes: { surprises: false } })) as SnakesState;
    s.ladders = [];
    vi.advanceTimersByTime(31_000 * 10);
    expect(s.seats[0].controller).toBe('takeover');
    expect(t.takeback(1, s.id)).toEqual({ ok: true });
    expect(s.seats[0]).toMatchObject({ controller: 'human', timeouts: 0 });
    expect(t.takeback(9, s.id)).toEqual({ ok: false, error: 'NO_GAME' });
  });

  it('a phone that drops off: a bot plays after the grace time, and hands it back', () => {
    const t = make();
    const s = t.create(lobby('snakes'));
    t.setConnected(2, false);
    vi.advanceTimersByTime(20_000);
    expect(s.seats[1].controller).toBe('takeover');
    t.setConnected(2, true);
    expect(s.seats[1].controller).toBe('human');
  });
});

describe('leaving, giving up, stopping', () => {
  it('surrender at any time: the others keep their clock', () => {
    const t = make({ log: () => {} });
    const s = t.create(lobby('snakes', [1, 2, 3])) as SnakesState;
    vi.advanceTimersByTime(10_000);
    const p = { gameId: s.id, actionId: 'surrender-1' };
    expect(t.surrender(3, { ...p, extra: 1 })).toEqual({ ok: false, error: 'BAD_PAYLOAD' });
    expect(t.surrender(3, { ...p, gameId: 'x' })).toEqual({ ok: false, error: 'NO_GAME' });
    expect(t.surrender(9, p)).toEqual({ ok: false, error: 'NOT_SEATED' });
    expect(t.surrender(3, p)).toEqual({ ok: true });
    expect(t.surrender(3, p)).toEqual({ ok: true });
    expect(s.deadline).toBe(Date.now() + 20_000);
    expect(t.surrender(3, { ...p, actionId: 'surrender-2' })).toEqual({ ok: false, error: 'ALREADY_OUT' });
    expect(t.surrender(1, { ...p, actionId: 'surrender-3' })).toEqual({ ok: true });
    expect(over[0].ranks).toEqual(['green', 'red', 'yellow']);
    expect(t.act(2, intent(s, 'roll'))).toEqual({ ok: false, error: 'GAME_OVER' });
    const b = t.create(lobby('business'));
    expect(t.surrender(2, { gameId: b.id, actionId: 'surrender-4' })).toEqual({ ok: true });
    expect(b.ranks).toEqual(['red', 'green']);
  });

  it('a leaver’s seat goes to a bot; an abandoned game leaves no trace', () => {
    const t = make();
    const s = t.create(lobby('business'));
    t.leave(s.id, 1);
    expect(s.seats[0]).toMatchObject({ controller: 'bot', userId: null, leftBy: 1 });
    t.updateUser(2, { username: 'Neo', avatar: 'owl' });
    expect(s.seats[1]).toMatchObject({ username: 'Neo', avatar: 'owl' });
    expect(t.abandon(s.id)).toBe(s);
    expect(t.abandon(s.id)).toBeUndefined();
    expect(t.find(s.id)).toBeUndefined();
    const c = t.create(lobby('snakes'));
    t.abort(c.id);
    expect(t.get(c.id)).toBeUndefined();
    expect(new MatchHistory(db).list().matches).toEqual([]);
  });

  it('goes on after a restart, with everyone offline until they are back', () => {
    const t = make();
    const s = t.create(lobby('business', [1, null]));
    t.shutdown();
    const again = make();
    expect(again.restore()).toBe(1);
    const r = again.get(s.id) as BusinessState;
    expect(r.seats[0].connected).toBe(false);
    expect(r.decks).toEqual((s as BusinessState).decks);
    vi.advanceTimersByTime(20_000);
    expect(r.seats[0].controller).toBe('takeover');
    again.shutdown();
  });
});

describe('shared by the server and the phones', () => {
  it('how long things take to show', () => {
    expect(tableMs('snakes', [])).toBe(0);
    const step = tableMs('snakes', [{ type: 'move', color: 'red', from: 1, to: 4, steps: 3 }]);
    expect(tableMs('snakes', [{ type: 'move', color: 'red', from: 1, to: 6, steps: 5 }])).toBeGreaterThan(step);
    expect(tableMs('business', [{ type: 'move', color: 'red', from: 38, to: 3 }])).toBe(tableMs('business', [{ type: 'move', color: 'red', from: 0, to: 5 }]));
    expect(tableMs('business', [{ type: 'card', color: 'red', deck: 'luck', card: 1 }, { type: 'move', color: 'red', from: 0, to: 39, jump: true }])).toBeGreaterThan(3000);
    expect(tableMs('business', [{ type: 'turn', color: 'red' }])).toBe(0);
    // Every square of a walk can be followed, and what costs money can be read.
    expect(tableMs('business', [{ type: 'move', color: 'red', from: 0, to: 7 }])).toBeGreaterThanOrEqual(7 * 250);
    for (const e of [{ type: 'rent', color: 'red', to: 'green', amount: 100, square: 1 }, { type: 'buy', color: 'red', square: 1, price: 600 }, { type: 'sold', color: 'red', square: 1, price: 600 }] as const) expect(tableMs('business', [e])).toBeGreaterThanOrEqual(1500);
    expect(walkOf({ from: 17, to: 14, back: true })).toBe(3);
    expect(walkOf({ from: 38, to: 3 })).toBe(5);
  });

  it('views and awards for both', () => {
    const t = make();
    const s = t.create(lobby('snakes'));
    expect(tableView(s)).toBe(s);
    expect(tableAwards(s)).toEqual([]);
    expect(tableAwards(t.create(lobby('business')))).toEqual([]);
    t.shutdown();
  });
});
