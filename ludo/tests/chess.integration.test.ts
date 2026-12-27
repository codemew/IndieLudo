import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import type { TableUpdate } from '../src/shared/protocol.js';
import type { ChessState } from '../src/shared/chess/duel.js';
import type { Drill, SchoolHome, TrainingView } from '../src/shared/chess/school.js';
import type { PublicTable } from '../src/shared/tables.js';
import type { MatchSummary } from '../src/shared/types.js';
import { ADMIN_PW, client, clientForToken, createLobby, http, signup, startTestServer, wait, type TestClient, type TestServer } from './serverHelpers.js';

/** Over the socket, with the real engine (looking only briefly). */
let t: TestServer | undefined;
const open: TestClient[] = [];
afterEach(async () => {
  open.splice(0).forEach((c) => c.close());
  await t?.close();
  t = undefined;
});
const join = async (name: string) => {
  const c = await client(t!, name);
  open.push(c);
  return c;
};
/** A player whose phone has entered the learning code. */
const joinLearner = async (name: string) => {
  const c = await join(name);
  expect((await http(t!.base, 'POST', '/api/learning/unlock', { body: { code: t!.server.ctx.learningGate.current }, session: c.token })).status).toBe(200);
  return c;
};
/** Every request about the school a phone can make, as the protocol lists them. */
const CHESS_EVENTS = [...readFileSync('src/shared/protocol.ts', 'utf8').matchAll(/'(chess:\w+)': \(p:/g)].map((m) => m[1]).sort();
let n = 0;
const intent = (s: PublicTable, act: string, extra: object = {}) => ({ gameId: s.id, version: s.version, actionId: `action-${n++}`, act, ...extra });

describe('the chess school over the socket', () => {
  it('level, game, mistake, second try, hint, exercises', async () => {
    t = await startTestServer({}, { chessEffort: 0.05 });
    const c = await joinLearner('alice');
    const views: TrainingView[] = [];
    c.socket.on('chess:game', (v: TrainingView) => views.push(v));
    const last = () => views.at(-1)!;
    const until = async (ok: () => boolean) => {
      for (let i = 0; i < 700 && !ok(); i++) await wait(10);
      expect(ok()).toBe(true);
    };
    expect(await c.emit<SchoolHome>('chess:home')).toMatchObject({ ok: true, data: { rating: null } });
    expect(await c.emit<SchoolHome>('chess:level', { level: 1 })).toMatchObject({ ok: true, data: { rating: 700 } });
    const started = await c.emit<TrainingView>('chess:start', { style: 'chick', strength: 400, side: 'w', help: 'full' });
    expect(started).toMatchObject({ ok: true, data: { you: 'w', phase: 'you' } });
    const { id } = (started as { data: TrainingView }).data;
    expect(await c.emit('chess:open', { gameId: id })).toMatchObject({ ok: true, data: { id } });
    await until(() => views.length > 0);
    // A queen thrown away on a guarded pawn: the real engine and the teacher agree on what that is.
    expect(await c.emit('chess:move', { gameId: id, version: last().version, uci: 'd2d5' })).toEqual({ ok: false, error: 'ILLEGAL_MOVE' });
    expect(await c.emit('chess:move', { gameId: id, version: last().version, uci: 'e2e4' })).toEqual({ ok: true });
    await until(() => last().phase === 'you' && last().moves.length === 2);
    await c.emit('chess:move', { gameId: id, version: last().version, uci: 'd1h5' });
    await until(() => ['you', 'wrong'].includes(last().phase) && last().moves.length >= 3);
    if (last().phase === 'wrong') {
      await c.emit('chess:keep', { gameId: id, version: last().version });
      await until(() => last().phase === 'you');
    }
    await c.emit('chess:move', { gameId: id, version: last().version, uci: 'h5h7' });
    await until(() => last().phase === 'wrong');
    expect(last().say[0].text.length).toBeGreaterThan(20);
    expect(await c.emit('chess:again', { gameId: id, version: last().version })).toEqual({ ok: true });
    await until(() => last().phase === 'you');
    expect(await c.emit('chess:hint', { gameId: id, version: last().version })).toEqual({ ok: true });
    await until(() => Boolean(last().hint));
    expect(await c.emit('chess:talk', { help: 'some' })).toEqual({ ok: true });
    expect(await c.emit('chess:resign', { gameId: id })).toEqual({ ok: true });
    const drills = ((await c.emit('chess:drill', { skill: 'fork', count: 3 })) as { data: Drill[] }).data;
    expect(drills).toHaveLength(3);
    expect(await c.emit('chess:solved', { id: drills[0].id, from: 'puzzle', ok: true })).toMatchObject({ ok: true });
    expect(await c.emit('chess:lesson', { id: 'fork' })).toEqual({ ok: true });
    expect(await c.emit('chess:lesson', { id: 'nothing' })).toEqual({ ok: false, error: 'NOT_FOUND' });
    // Two moves in one turn: the second is refused here, too.
    const again = ((await c.emit('chess:start', { style: 'chick', strength: 400, side: 'w', help: 'full' })) as { data: TrainingView }).data;
    const two = await Promise.all(['e2e4', 'd2d4'].flatMap((uci, i) => [c.emit('chess:move', { gameId: again.id, version: again.version + i, uci })]));
    expect(two).toEqual([{ ok: true }, { ok: false, error: 'NOT_YOUR_TURN' }]);
    // Somebody else's game is not to be seen.
    const eve = await joinLearner('eve');
    expect(await eve.emit('chess:open', { gameId: id })).toEqual({ ok: false, error: 'NO_GAME' });
    expect(await eve.emit('chess:start', { strength: 'much' })).toEqual({ ok: false, error: 'BAD_PAYLOAD' });
  });
});

describe('behind the learning code', () => {
  it('without it each and every request is refused; an admin can close it again, and nothing is lost', async () => {
    const logs: string[] = [];
    t = await startTestServer({}, { chessEffort: 0.05, log: (m) => logs.push(m) });
    const { token, userId, device } = await signup(t, 'bobby');
    const bob = await clientForToken(t.base, token, userId);
    open.push(bob);
    const turn = { gameId: 'g', version: 1 };
    const all: [string, object][] = [
      ['chess:home', {}],
      ['chess:level', { level: 1 }],
      ['chess:talk', { help: 'full' }],
      ['chess:start', {}],
      ['chess:open', { gameId: 'g' }],
      ['chess:move', { ...turn, uci: 'e2e4' }],
      ['chess:again', turn],
      ['chess:keep', turn],
      ['chess:hint', turn],
      ['chess:resign', { gameId: 'g' }],
      ['chess:drill', { count: 1 }],
      ['chess:solved', { id: 'x', from: 'puzzle', ok: true }],
      ['chess:lesson', { id: 'fork' }],
    ];
    // No request of the school's is left out here.
    expect(all.map(([e]) => e).sort()).toEqual(CHESS_EVENTS);
    for (const [event, payload] of all) {
      expect([event, await bob.emit(event, payload)]).toEqual([event, { ok: false, error: 'LEARNING_LOCKED' }]);
      await wait(60);
    }
    expect(logs.filter((l) => l.includes('without the learning code'))).toHaveLength(all.length);
    expect((t.server.ctx.db.prepare('SELECT COUNT(*) AS n FROM chess_learners').get() as { n: number }).n).toBe(0);

    // Not even for an admin: they can see the code, and enter it.
    await http(t.base, 'POST', '/api/admin/login', { body: { password: ADMIN_PW }, session: bob.token, device });
    expect(await bob.emit('chess:home')).toEqual({ ok: false, error: 'LEARNING_LOCKED' });

    const alice = await joinLearner('alice');
    expect(await alice.emit('chess:level', { level: 3 })).toMatchObject({ ok: true });
    const phone = t.server.ctx.sessions.resolve(alice.token)!.session.device_id;
    expect((await http(t.base, 'DELETE', `/api/admin/devices/${phone}/learning`, { session: bob.token })).status).toBe(200);
    expect(await alice.emit('chess:home')).toEqual({ ok: false, error: 'LEARNING_LOCKED' });
    expect((await http(t.base, 'POST', '/api/learning/unlock', { body: { code: t.server.ctx.learningGate.current }, session: alice.token })).status).toBe(200);
    expect(await alice.emit('chess:home')).toMatchObject({ ok: true, data: { rating: 1400 } });
  });
});

describe('two people at the board', () => {
  const start = async () => {
    const [a, b] = [await joinLearner('alice'), await joinLearner('bobby')];
    const id = await createLobby(a);
    expect(await a.emit('lobby:game', { game: 'chess' })).toEqual({ ok: true });
    expect(await a.emit('lobby:rules', { clock: 1 })).toEqual({ ok: true });
    await b.emit('lobby:join', { lobbyId: id, password: 'pw' });
    await b.emit('lobby:ready', { ready: true });
    let last: TableUpdate | undefined;
    for (const c of [a, b]) c.socket.on('table:state', (u: TableUpdate) => (last = u));
    expect(await a.emit('lobby:start')).toEqual({ ok: true });
    await wait(50);
    const state = () => last!.state as PublicTable & ChessState;
    const [w, bl] = state().seats[0].userId === a.userId ? [a, b] : [b, a];
    const move = async (c: TestClient, uci: string) => {
      expect(await c.emit('table:act', intent(state(), 'move', { uci }))).toEqual({ ok: true });
      await wait(15);
    };
    return { w, b: bl, id, state, move };
  };

  it('from the lobby to mate, into the history; the teacher stays out of it', async () => {
    t = await startTestServer();
    const { w, b, state, move } = await start();
    await move(w, 'f2f3');
    // No help from the school while a person is waiting for your move.
    expect(await b.emit('chess:start', { strength: 2800 })).toEqual({ ok: false, error: 'PLAYING_A_PERSON' });
    expect(await b.emit('chess:hint', { gameId: 'x', version: 1 })).toEqual({ ok: false, error: 'PLAYING_A_PERSON' });
    expect(await b.emit('chess:move', { gameId: 'x', version: 1, uci: 'e7e5' })).toEqual({ ok: false, error: 'PLAYING_A_PERSON' });
    await move(b, 'e7e5');
    await move(w, 'g2g4');
    await move(b, 'd8h4');
    expect(state()).toMatchObject({ finished: true, end: { how: 'mate', winner: 'black' } });
    expect(JSON.stringify(state())).not.toMatch(/"cp"|"best"|"hint"/);
    await wait(30);
    expect(t.server.ctx.users.get(b.userId)).toMatchObject({ wins: 1, games_played: 1 });
    const [m] = (await http(t.base, 'GET', '/api/history', { session: w.token })).json.matches as MatchSummary[];
    expect(m).toMatchObject({ game: 'chess', players: [{ won: true }, { won: false }] });
    // Afterwards the school is open again.
    expect(await b.emit('chess:start', { strength: 400 })).toMatchObject({ ok: true });
  });

  it('one turn is one move, however many are sent, and whatever the pawn at the end could become', async () => {
    t = await startTestServer();
    const { w, b, state, move } = await start();
    // White's pawn stands on b7 and can take on a8.
    for (const [i, uci] of ['a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'c8b7', 'a6b7', 'h7h6'].entries()) await move(i % 2 ? b : w, uci);
    const live = t.server.ctx.tables.get(state().id) as unknown as ChessState & { version: number };
    const send = (c: TestClient, uci: string, version: number) => c.emit('table:act', { gameId: live.id, version, actionId: `cheat-${n++}`, act: 'move', uci });
    const { version } = live;
    // A new piece has to be named, and be one a pawn can become.
    for (const uci of ['b7a8', 'b7a8k', 'b7a8p', 'b7b8q', 'g1f3q']) expect([uci, (await send(w, uci, version)).ok]).toEqual([uci, false]);
    expect(live.moves).toHaveLength(8);
    // The knight and the new queen at the same instant, for this version of the game and for the next ones.
    const answers = await Promise.all([send(w, 'g1f3', version), send(w, 'b7a8q', version), send(w, 'b7a8q', version + 1), send(w, 'b7a8q', version + 2)]);
    expect(answers).toEqual([{ ok: true }, ...Array(3).fill({ ok: false, error: 'NOT_YOUR_TURN' })]);
    expect(live.moves.map((m) => m.uci).slice(8)).toEqual(['g1f3']);
    expect(await send(w, 'b7a8q', live.version)).toEqual({ ok: false, error: 'NOT_YOUR_TURN' });
    // A turn later the pawn may go on: as that turn's one move.
    await wait(15);
    await move(b, 'h6h5');
    expect(await Promise.all([send(w, 'b7a8q', live.version), send(w, 'a1a7', live.version), send(w, 'a1a7', live.version + 1)])).toEqual([{ ok: true }, { ok: false, error: 'NOT_YOUR_TURN' }, { ok: false, error: 'NOT_YOUR_TURN' }]);
    expect(live.moves.map((m) => m.san).slice(8)).toEqual(['Nf3', 'h5', 'bxa8=Q']);
    expect(live.turn.seat).toBe(1);
  });

  it('a draw is nobody’s win, and with a bot the engine plays', async () => {
    t = await startTestServer();
    const { w, b, state } = await start();
    expect(await b.emit('table:act', intent(state(), 'offer'))).toEqual({ ok: true });
    await wait(15);
    expect(await w.emit('table:act', intent(state(), 'accept'))).toEqual({ ok: true });
    await wait(30);
    expect([w, b].map((c) => t!.server.ctx.users.get(c.userId))).toMatchObject([{ wins: 0, games_played: 1 }, { wins: 0, games_played: 1 }]);

    const c = await join('carol');
    let last: TableUpdate | undefined;
    c.socket.on('table:state', (u: TableUpdate) => (last = u));
    await createLobby(c, 'Bots');
    await c.emit('lobby:game', { game: 'chess' });
    await c.emit('lobby:rules', { level: 600 });
    await c.emit('lobby:addBot');
    expect(await c.emit('lobby:start')).toEqual({ ok: true });
    await wait(50);
    const now = () => last!.state as PublicTable & ChessState;
    if (now().seats[0].userId === c.userId) await c.emit('table:act', intent(now(), 'move', { uci: 'e2e4' }));
    for (let i = 0; i < 400 && now().moves.length < (now().seats[0].userId === c.userId ? 2 : 1); i++) await wait(10);
    expect(now().moves.length).toBeGreaterThan(0);
    expect(now().turn.seat).toBe(now().seats.findIndex((s) => s.userId === c.userId));
  });
});
