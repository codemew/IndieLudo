import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDb, type DB } from '../src/server/db.js';
import { MatchHistory } from '../src/server/history.js';
import { LobbyManager, chessRulesOf, type Lobby } from '../src/server/lobbies.js';
import { TableGames, type TableGamesOptions } from '../src/server/tableGames.js';
import { applyChess, chessActor, chessAwards, createChess, flagChess, surrenderChess, takenBy, timeLeft, type ChessState } from '../src/shared/chess/duel.js';
import { moveFromSan, parseFen, uciOf } from '../src/shared/chess/rules.js';
import { tableActor, tableAwards, tableMs, tableView, tableWinners, type PublicTable, type TableEvent, type TableState } from '../src/shared/tables.js';
import type { Color } from '../src/shared/types.js';
import { seat } from './helpers.js';

const MIN = 60_000;
const game = (rules = {}) => createChess({ id: 'g', lobbyId: 'l', seats: [seat('black', 2), seat('white', 1)], rules, now: 0 });
const act = (s: ChessState, san: string, now = 0) => applyChess(s, chessActor(s), { act: 'move', uci: uciOf(moveFromSan(parseFen(s.fen), san)!) }, now);
const all = (s: ChessState, line: string) => line.split(' ').forEach((san) => act(s, san));

describe('a game between two', () => {
  it('White begins, whoever sat down first; turns, clocks and extra seconds', () => {
    const s = game({ clock: 0 });
    expect(s.seats.map((x) => x.color)).toEqual(['white', 'black']);
    expect(s.clock).toEqual({ white: 3 * MIN, black: 3 * MIN });
    expect(act(s, 'e4', 10_000)).toEqual([{ type: 'chess', color: 'white', uci: 'e2e4', san: 'e4' }, { type: 'turn', color: 'black' }]);
    expect(s.clock.white).toBe(3 * MIN - 10_000 + 2000);
    expect(timeLeft(s, 15_000)).toBe(3 * MIN - 5000);
    expect(() => applyChess(s, 'white', { act: 'move', uci: 'd2d4' })).toThrow('NOT_YOUR_TURN');
    expect(() => applyChess(s, 'black', { act: 'move', uci: 'e7e4' })).toThrow('ILLEGAL_MOVE');
    expect(s.stats.white).toMatchObject({ seconds: 10 });
    expect(() => createChess({ id: 'g', lobbyId: 'l', seats: [seat('white', 1)] })).toThrow('NOT_ENOUGH_PLAYERS');
    // An unknown clock is the usual one.
    expect(game({ clock: 77 }).clock.white).toBe(10 * MIN);
  });

  it('checkmate, with its awards', () => {
    const s = game();
    all(s, 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#');
    expect(s).toMatchObject({ finished: true, ranks: ['white', 'black'], end: { how: 'mate', winner: 'white' } });
    expect(tableWinners(s)).toEqual(['white']);
    expect(chessAwards(s).map((a) => a.key)).toEqual(['mate', 'captures', 'checks']);
    expect(tableAwards(s)).toEqual(chessAwards(s));
    expect(() => applyChess(s, 'black', { act: 'move', uci: 'e8e7' })).toThrow('GAME_OVER');
    expect(() => surrenderChess(s, 'black')).toThrow('GAME_OVER');
    expect(takenBy(s.moves)).toEqual({ white: ['p'], black: [] });
    expect(takenBy([{ uci: 'e2e4' }, { uci: 'nonsense' }])).toEqual({ white: [], black: [] });
  });

  it('draws: agreed, and by repetition', () => {
    const s = game();
    expect(() => applyChess(s, 'black', { act: 'accept' })).toThrow('WRONG_PHASE');
    expect(applyChess(s, 'black', { act: 'offer' })).toEqual([{ type: 'drawOffer', color: 'black' }]);
    expect(() => applyChess(s, 'white', { act: 'offer' })).toThrow('WRONG_PHASE');
    expect(() => applyChess(s, 'black', { act: 'accept' })).toThrow('WRONG_PHASE');
    expect(applyChess(s, 'white', { act: 'refuse' })).toEqual([{ type: 'drawRefused', color: 'white' }]);
    // Playing on is an answer, too.
    applyChess(s, 'black', { act: 'offer' });
    act(s, 'e4');
    expect(s.offer).toBeUndefined();
    // One's own offer stands after one's own move.
    applyChess(s, 'black', { act: 'offer' });
    act(s, 'e5');
    expect(s.offer).toBe('black');
    expect(applyChess(s, 'white', { act: 'accept' })).toEqual([{ type: 'gameOver', ranks: ['white', 'black'], draw: true }]);
    expect(s.end).toEqual({ how: 'agreed' });
    expect(tableWinners(s)).toEqual([]);

    const r = game();
    all(r, 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8');
    expect(r.end).toEqual({ how: 'repetition' });
  });

  it('time, and giving up', () => {
    const s = game({ clock: 0 });
    act(s, 'e4', 0);
    expect(flagChess(s, 4 * MIN)).toEqual([{ type: 'gameOver', ranks: ['white', 'black'] }]);
    expect(s).toMatchObject({ clock: { black: 0 }, end: { how: 'time', winner: 'white' } });
    expect(timeLeft(s, 9 * MIN)).toBe(0);
    // Nobody wins on time without the pieces to mate.
    const bare = game();
    bare.fen = '4k3/8/8/8/8/8/8/3QK3 w - - 0 60';
    flagChess(bare);
    expect(bare.end).toEqual({ how: 'time' });
    const g = game();
    expect(surrenderChess(g, 'white').map((e) => e.type)).toEqual(['surrender', 'gameOver']);
    expect(g).toMatchObject({ surrendered: ['white'], ranks: ['black', 'white'], end: { how: 'resign', winner: 'black' } });
  });

  it('a new queen gets an award of her own', () => {
    const s = game();
    all(s, 'a4 b5 axb5 a6 bxa6 Bb7 axb7 h6 bxa8=Q');
    expect(chessAwards(s).find((a) => a.key === 'queens')).toMatchObject({ colors: ['white'], value: 1 });
    expect(takenBy(s.moves).white).toEqual(['r', 'b', 'p', 'p']);
  });
});

describe('on the server', () => {
  let db: DB;
  let sent: { state: PublicTable; events?: TableEvent[] }[];
  let over: TableState[];
  let n = 0;
  const lobby = (who: (number | null)[] = [1, 2], chess = {}): Lobby =>
    ({
      id: 'L1',
      name: 'T',
      hostId: 1,
      passwordHash: '',
      members: who.map((id, i) => ({ color: (['white', 'black'] as Color[])[i], userId: id, username: id ? `u${id}` : 'Bot', isBot: id === null, ready: true, connected: true })),
      spectators: [],
      status: 'waiting',
      gameId: null,
      createdAt: 0,
      allOfflineSince: null,
      game: 'chess',
      chess,
    }) as Lobby;
  const make = (opts: Partial<TableGamesOptions> = {}) =>
    new TableGames({ db, dice: () => 1, turnTimeoutSec: 30, disconnectGraceSec: 20, botDelayMs: 1000, animScale: 0, onUpdate: (state, events) => sent.push(structuredClone({ state, ...(events && { events }) })), onGameOver: (s) => over.push(s), ...opts });
  const intent = (s: TableState, a: string, extra: object = {}) => ({ gameId: s.id, version: s.version, actionId: `action-${n++}`, act: a, ...extra });
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    db = openDb(':memory:');
    sent = [];
    over = [];
  });
  afterEach(() => vi.useRealTimers());

  it('moves, wrong moves, and words about a draw at any time', () => {
    const t = make();
    const s = t.create(lobby()) as ChessState;
    expect(tableActor(s)).toBe('white');
    expect(s.deadline).toBe(1_000_000 + 10 * MIN);
    expect(t.act(2, intent(s, 'move', { uci: 'e7e5' }))).toEqual({ ok: false, error: 'NOT_YOUR_TURN' });
    expect(t.act(1, intent(s, 'move', { uci: 'e2e5' }))).toEqual({ ok: false, error: 'ILLEGAL_MOVE' });
    expect(t.act(1, intent(s, 'roll'))).toEqual({ ok: false, error: 'BAD_PAYLOAD' });
    expect(t.act(2, intent(s, 'offer'))).toEqual({ ok: true });
    expect(t.act(1, intent(s, 'refuse'))).toEqual({ ok: true });
    vi.advanceTimersByTime(5000);
    expect(t.act(1, intent(s, 'move', { uci: 'e2e4' }))).toEqual({ ok: true });
    expect(sent.at(-1)!.events!.map((e) => e.type)).toEqual(['chess', 'turn']);
    expect(sent.at(-1)!.state).toMatchObject({ kind: 'chess', clock: { white: 10 * MIN }, serverNow: 1_005_000 });
    expect(tableMs('chess', sent.at(-1)!.events!)).toBe(0);
    expect(tableView(s)).toMatchObject({ moves: [{ uci: 'e2e4', san: 'e4' }] });
    // A chess move means nothing in the other games.
    const other = t.create({ ...lobby(), game: 'snakes' } as Lobby);
    expect(t.act(1, intent(other, 'move', { uci: 'e2e4' }))).toEqual({ ok: false, error: 'BAD_PAYLOAD' });
    expect(t.act(3, intent(s, 'offer'))).toEqual({ ok: false, error: 'NOT_YOUR_TURN' });
  });

  it('the clock runs for whoever is to move, connected or not, and nobody plays for them', () => {
    const t = make();
    const s = t.create(lobby([1, 2], { clock: 0 })) as ChessState;
    t.act(1, intent(s, 'move', { uci: 'e2e4' }));
    t.setConnected(2, false);
    vi.advanceTimersByTime(2 * MIN);
    expect(s.finished).toBe(false);
    expect(s.seats[1].controller).toBe('human');
    vi.advanceTimersByTime(MIN + 10);
    expect(over).toEqual([s]);
    expect(s.end).toEqual({ how: 'time', winner: 'white' });
  });

  it('a restart: the time in between is nobody’s', () => {
    const t = make();
    const s = t.create(lobby()) as ChessState;
    vi.advanceTimersByTime(MIN);
    t.act(1, intent(s, 'move', { uci: 'e2e4' }));
    t.shutdown();
    vi.advanceTimersByTime(60 * MIN);
    const back = make();
    back.restore();
    const again = back.get(s.id) as ChessState;
    expect(again.moves).toHaveLength(1);
    expect(timeLeft(again, Date.now())).toBe(10 * MIN);
    back.shutdown();
  });

  it('whoever leaves has given up', () => {
    const t = make();
    const s = t.create(lobby()) as ChessState;
    t.leave(s.id, 1);
    expect(s.end).toEqual({ how: 'resign', winner: 'black' });
    const r = t.create(lobby()) as ChessState;
    expect(t.surrender(2, { gameId: r.id, actionId: 'give-up-1' })).toEqual({ ok: true });
    expect(r.end).toEqual({ how: 'resign', winner: 'white' });
    t.leave('nothing', 1);
  });

  it('a bot asks the engine; without an answer it gives up rather than let anyone wait', async () => {
    const moves = ['e7e5', null];
    const logs: string[] = [];
    const t = make({ chessMove: async () => moves.shift() ?? null, log: (m) => logs.push(m) });
    const s = t.create(lobby([1, null])) as ChessState;
    t.act(1, intent(s, 'move', { uci: 'e2e4' }));
    await vi.advanceTimersByTimeAsync(1100);
    expect(s.moves.map((m) => m.san)).toEqual(['e4', 'e5']);
    // A draw offered to a bot stays without an answer until it moves on.
    t.act(1, intent(s, 'move', { uci: 'g1f3' }));
    await vi.advanceTimersByTimeAsync(1100);
    expect(s.end).toEqual({ how: 'resign', winner: 'white' });
    const broken = make({ chessMove: () => Promise.reject(new Error('broken')), log: (m) => logs.push(m) });
    const b = broken.create(lobby([null, 1])) as ChessState;
    await vi.advanceTimersByTimeAsync(1100);
    expect(b.end).toEqual({ how: 'resign', winner: 'black' });
    expect(logs.some((l) => l.includes('the chess engine failed: broken'))).toBe(true);
  });

  it('draws and wins in the history', () => {
    db.prepare("INSERT INTO users (id, username, created_at, last_seen) VALUES (1, 'u1', 0, 0), (2, 'u2', 0, 0)").run();
    const t = make();
    const s = t.create(lobby()) as ChessState;
    t.act(1, intent(s, 'move', { uci: 'e2e4' }));
    t.act(2, intent(s, 'offer'));
    t.act(1, intent(s, 'accept'));
    const h = new MatchHistory(db);
    const [m] = h.list({ userId: 1 }).matches;
    expect(m).toMatchObject({ game: 'chess', draw: true });
    expect(m.players.some((p) => p.won)).toBe(false);
    expect(h.get(m.id)).toMatchObject({ kind: 'chess', end: { how: 'agreed' } });
  });
});

describe('the lobby', () => {
  it('two seats, White and Black; what doesn’t fit is said', () => {
    const lm = new LobbyManager({ db: openDb(':memory:'), lobbyCreatePassword: 'secret', maxLobbies: 9, lobbyIdleCloseSec: 600, randomInt: () => 0 });
    const l = lm.create({ id: 1, username: 'alice' }, { createPassword: 'secret', name: 'Room', password: 'pw', game: 'chess' });
    expect(['white', 'black']).toContain(l.members[0].color);
    lm.addBot(1);
    expect(new Set(l.members.map((m) => m.color))).toEqual(new Set(['white', 'black']));
    expect(() => lm.addBot(1)).toThrow();
    expect(lm.summaries()[0]).toMatchObject({ game: 'chess', seats: 2 });
    lm.setRules(1, { clock: 3, level: 2200 });
    expect(chessRulesOf(l)).toMatchObject({ clock: 3, level: 2200 });
    expect(() => lm.setRules(1, { clock: 99 })).toThrow('BAD_PAYLOAD');
    expect(() => lm.setRules(1, { level: 1 })).toThrow('BAD_PAYLOAD');
    // Back to Ludo and its colours, and to chess again.
    lm.setGame(1, 'ludo');
    expect(l.members.every((m) => !['white', 'black'].includes(m.color))).toBe(true);
    lm.addBot(1);
    lm.setGame(1, 'chess');
    expect(l.members).toHaveLength(2);
    // A third can only watch.
    lm.setGame(1, 'ludo');
    lm.join({ id: 2, username: 'bob' }, l.id, 'pw');
    lm.join({ id: 3, username: 'carol' }, l.id, 'pw');
    expect(() => lm.setGame(1, 'chess')).toThrow('CHESS_FOR_TWO');
  });
});
