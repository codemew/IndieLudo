import { afterEach, describe, expect, it } from 'vitest';
import type { Emote, TableUpdate } from '../src/shared/protocol.js';
import { matchesSchema } from '../src/shared/protocol.js';
import { tableActor, type PublicTable } from '../src/shared/tables.js';
import type { MatchSummary, PublicLobby } from '../src/shared/types.js';
import { client, clientForToken, createLobby, http, startTestServer, wait, type TestClient, type TestServer } from './serverHelpers.js';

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
/** The next table update that fits. */
const nextTable = (c: TestClient, pred: (u: TableUpdate) => boolean = () => true) =>
  new Promise<TableUpdate>((res, rej) => {
    const timer = setTimeout(() => rej(new Error('timed out waiting for table:state')), 4000);
    const on = (u: TableUpdate) => {
      if (!pred(u)) return;
      clearTimeout(timer);
      c.socket.off('table:state', on);
      res(u);
    };
    c.socket.on('table:state', on);
  });
let n = 0;
const intent = (s: PublicTable, act: string, extra: object = {}) => ({ gameId: s.id, version: s.version, actionId: `action-${n++}`, act, ...extra });

/** Two players in a lobby playing `game`, started: the state both phones got. */
async function start(game: string, rules: object = {}) {
  const host = await join('alice');
  const guest = await join('bobby');
  const id = await createLobby(host);
  expect(await host.emit('lobby:game', { game })).toEqual({ ok: true });
  expect(await host.emit('lobby:rules', rules)).toEqual({ ok: true });
  await guest.emit('lobby:join', { lobbyId: id, password: 'pw' });
  await guest.emit('lobby:ready', { ready: true });
  const both = Promise.all([nextTable(host), nextTable(guest)]);
  expect(await host.emit('lobby:start')).toEqual({ ok: true });
  const [{ state }] = await both;
  return { host, guest, id, state };
}

describe('Snakes & Ladders over the socket', () => {
  it('from the lobby to the last square, into the history', async () => {
    const dice = [2, 1, 6, 6, 5];
    t = await startTestServer({}, { dice: () => dice.shift() ?? 1 });
    const { host, guest, state } = await start('snakes', { surprises: false });
    expect(state.kind).toBe('snakes');
    expect(tableActor(state)).toBe('red');
    expect(await guest.emit('table:act', intent(state, 'roll'))).toEqual({ ok: false, error: 'NOT_YOUR_TURN' });
    const seen = nextTable(guest, (u) => Boolean(u.events));
    expect(await host.emit('table:act', intent(state, 'roll'))).toEqual({ ok: true });
    const u = await seen;
    expect(u.events!.map((e) => e.type)).toEqual(['roll', 'move', 'ladder', 'turn']);
    // An old version: refused, and the phone gets the state it missed.
    const again = nextTable(guest);
    expect(await guest.emit('table:act', intent(state, 'roll'))).toEqual({ ok: false, error: 'STALE_VERSION' });
    expect((await again).state.version).toBe(u.state.version);
    // Almost there.
    const live = t.server.ctx.tables.get(state.id) as unknown as { pos: Record<string, number> };
    live.pos.green = 99;
    const over = nextTable(host, (x) => x.state.finished);
    expect(await guest.emit('table:act', intent(u.state, 'roll'))).toEqual({ ok: true });
    expect((await over).state.ranks).toEqual(['green', 'red']);
    await wait(30);
    expect(host.lobbyStates.at(-1)).toMatchObject({ status: 'waiting', game: 'snakes' });
    expect(t.server.ctx.users.get(guest.userId)).toMatchObject({ wins: 1, games_played: 1 });
    expect(t.server.ctx.users.get(host.userId)).toMatchObject({ wins: 0, games_played: 1 });
    const h = await http(t.base, 'GET', '/api/history', { session: host.token });
    const [m] = h.json.matches as MatchSummary[];
    expect(m).toMatchObject({ game: 'snakes', players: [{ username: 'bobby', won: true }, { username: 'alice', won: false }] });
    expect((await http(t.base, 'GET', `/api/history/${m.id}`, { session: host.token })).json).toMatchObject({ match: { kind: 'snakes' } });
    // Someone who missed the end can still see it.
    expect(await host.emit('table:resume', { gameId: state.id })).toMatchObject({ ok: true, data: { finished: true } });
    const stranger = await join('carol');
    expect(await stranger.emit('table:resume', { gameId: state.id })).toEqual({ ok: false, error: 'NO_GAME' });
  });
});

describe('Business over the socket', () => {
  it('a reload, a spectator, a takeback, a surrender', async () => {
    t = await startTestServer({}, { dice: () => 1 });
    const { host, guest, id, state } = await start('business', { rounds: 10 });
    expect(state).not.toHaveProperty('decks');
    expect(state).toMatchObject({ kind: 'business', rules: { rounds: 10 } });
    // A reload.
    const back = await clientForToken(t.base, guest.token, guest.userId);
    open.push(back);
    expect(back.hello.game).toBeNull();
    expect(back.hello.table).toMatchObject({ id: state.id, kind: 'business' });
    expect(await back.emit('table:resume', { gameId: state.id })).toMatchObject({ ok: true });
    // Someone comes to watch.
    const carol = await join('carol');
    const first = nextTable(carol);
    expect(await carol.emit('lobby:join', { lobbyId: id, password: 'pw', watch: true })).toMatchObject({ ok: true });
    expect((await first).state.id).toBe(state.id);
    expect(await host.emit('game:takeback', { gameId: state.id })).toEqual({ ok: true });
    const end = nextTable(carol, (u) => u.state.finished);
    expect(await guest.emit('game:surrender', { gameId: state.id, actionId: 'give-up-1' })).toEqual({ ok: true });
    expect((await end).state.ranks).toEqual(['red', 'green']);
  });

  it('everyone agrees to abandon it: back to the lobby, nothing in the history', async () => {
    t = await startTestServer();
    const { host, guest, state } = await start('business');
    const gone = new Promise((r) => host.socket.once('game:abandoned', r));
    expect(await host.emit('game:abandonVote', { gameId: state.id })).toEqual({ ok: true });
    expect(await guest.emit('game:abandonAnswer', { gameId: state.id, yes: true })).toEqual({ ok: true });
    expect(await gone).toEqual({ gameId: state.id });
    expect(t.server.ctx.tables.get(state.id)).toBeUndefined();
    expect((await http(t.base, 'GET', '/api/history', { session: host.token })).json.matches).toEqual([]);
  });

  it('leaving hands the seat to a bot; the last one out closes the game', async () => {
    t = await startTestServer({}, { botDelayMs: 60_000 });
    const { host, guest, state } = await start('business');
    await guest.emit('lobby:leave');
    expect(t.server.ctx.tables.get(state.id)!.seats[1]).toMatchObject({ controller: 'bot', leftBy: guest.userId });
    await host.emit('lobby:leave');
    expect(t.server.ctx.tables.get(state.id)).toBeUndefined();
  });

  it('renames show in the game', async () => {
    t = await startTestServer();
    const { host, state } = await start('business');
    await http(t.base, 'PATCH', '/api/me', { body: { username: 'alicia' }, session: host.token });
    expect(t.server.ctx.tables.get(state.id)!.seats[0].username).toBe('alicia');
  });
});

describe('making a lobby for a game', () => {
  it('lobby:create takes the game', async () => {
    t = await startTestServer();
    const host = await join('alice');
    const r = await host.emit<PublicLobby>('lobby:create', { createPassword: 'create-pw', name: 'B', password: 'pw', game: 'business' });
    expect(r).toMatchObject({ ok: true, data: { game: 'business' } });
  });
});

describe('emotes', () => {
  const emotes = (c: TestClient) => {
    const got: Emote[] = [];
    c.socket.on('game:emote', (e: Emote) => got.push(e));
    return got;
  };

  it('reactions and throws reach everyone in the game, from players and spectators', async () => {
    t = await startTestServer();
    const { host, guest, id, state } = await start('snakes');
    const carol = await join('carol');
    await carol.emit('lobby:join', { lobbyId: id, password: 'pw', watch: true });
    const got = emotes(guest);
    const gameId = state.id;
    expect(await host.emit('game:emote', { gameId, emote: 'clap' })).toEqual({ ok: true });
    expect(await host.emit('game:emote', { gameId, emote: 'tomato', to: 'green' })).toEqual({ ok: true });
    expect(await carol.emit('game:emote', { gameId, emote: 'heart', to: 'red' })).toEqual({ ok: true });
    await wait(30);
    expect(got).toEqual([
      { gameId, from: host.userId, name: 'alice', color: 'red', emote: 'clap' },
      { gameId, from: host.userId, name: 'alice', color: 'red', emote: 'tomato', to: 'green' },
      { gameId, from: carol.userId, name: 'carol', color: null, emote: 'heart', to: 'red' },
    ]);
  });

  it('nothing at yourself, at an empty seat, unknown, or from outside; and not too many', async () => {
    t = await startTestServer();
    const { host, state } = await start('snakes');
    const gameId = state.id;
    for (const p of [{ emote: 'tomato' }, { emote: 'tomato', to: 'red' }, { emote: 'tomato', to: 'blue' }, { emote: 'clap', to: 'green' }, { emote: 'brick', to: 'green' }]) {
      expect(await host.emit('game:emote', { gameId, ...p })).toEqual({ ok: false, error: 'BAD_PAYLOAD' });
    }
    const carol = await join('carol');
    expect(await carol.emit('game:emote', { gameId, emote: 'clap' })).toEqual({ ok: false, error: 'NO_GAME' });
    const replies = [];
    for (let i = 0; i < 6; i++) replies.push(await host.emit('game:emote', { gameId, emote: 'fire' }));
    expect(replies.filter((r) => r.ok).length).toBeLessThan(6);
    expect(replies.at(-1)).toEqual({ ok: false, error: 'SLOW_DOWN' });
  });
});

it('lists of numbers in a payload are checked one by one', () => {
  const schema = { list: { type: 'ints' as const, max: 39, count: 3 } };
  expect(matchesSchema({ list: [1, 39] }, schema)).toBe(true);
  for (const list of [[40], [-1], [1.5], ['1'], [1, 2, 3, 4], 5, null]) expect(matchesSchema({ list }, schema)).toBe(false);
});
