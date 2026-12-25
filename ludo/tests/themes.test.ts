import { afterEach, describe, expect, it } from 'vitest';
import type { PublicTable } from '../src/shared/tables.js';
import { THEMES, isTheme, themeAfter, themeOf, type ThemeId } from '../src/shared/themes.js';
import type { Lobby } from '../src/server/lobbies.js';
import { ADMIN_PW, clientForToken, http, signup, startTestServer, startTwoPlayerGame, type TestClient, type TestServer } from './serverHelpers.js';

const IDS = THEMES.map((t) => t.id);

describe('themes', () => {
  it('all of them come round before one is seen again; anything unknown is Classic', () => {
    const seen: ThemeId[] = ['candy'];
    while (seen.length < IDS.length) seen.push(themeAfter(seen.at(-1)));
    expect([...seen].sort()).toEqual([...IDS].sort());
    expect(themeAfter(seen.at(-1))).toBe('candy');
    expect([themeOf({}).id, themeOf({ theme: 'plaid' }).id, themeOf({ theme: 'wood' }).id]).toEqual(['classic', 'classic', 'wood']);
    expect([isTheme('marble'), isTheme('plaid'), isTheme(3)]).toEqual([true, false, false]);
  });
});

describe('the board’s theme on the server', () => {
  let t: TestServer;
  const clients: TestClient[] = [];
  afterEach(async () => {
    clients.splice(0).forEach((c) => c.close());
    await t?.close();
  });

  /** alice hosts and is no admin; bob is one. Both hear the board change. */
  async function setup() {
    t = await startTestServer();
    const a = await signup(t, 'alice');
    const b = await signup(t, 'bob');
    expect((await http(t.base, 'POST', '/api/admin/login', { body: { password: ADMIN_PW }, device: b.device, session: b.token })).status).toBe(200);
    const alice = await clientForToken(t.base, a.token, a.userId);
    const bob = await clientForToken(t.base, b.token, b.userId);
    clients.push(alice, bob);
    const heard: unknown[] = [];
    for (const c of [alice, bob]) c.socket.on('game:theme', (e) => heard.push(e));
    const gameId = await startTwoPlayerGame(alice, bob);
    return { a, alice, bob, gameId, heard, lobby: (): Lobby => t.server.ctx.lobbies.all()[0] };
  }
  const settle = () => new Promise((r) => setTimeout(r, 60));

  it('only an admin changes it mid-game: for everyone, without getting in the way of a move', async () => {
    const { a, alice, bob, gameId, heard } = await setup();
    const game = () => t.server.ctx.games.get(gameId)!;
    expect(alice.states.at(-1)!.state.theme).toBe('classic');
    // Being the host is not enough.
    expect(await alice.emit('game:theme', { gameId, theme: 'candy' })).toEqual({ ok: false, error: 'FORBIDDEN' });
    expect(game().theme).toBe('classic');
    const { version } = game();
    expect((await bob.emit('game:theme', { gameId, theme: 'midnight' })).ok).toBe(true);
    await settle();
    expect(heard).toEqual([{ gameId, theme: 'midnight' }, { gameId, theme: 'midnight' }]);
    expect([game().theme, game().version]).toEqual(['midnight', version]);
    // What isn't a theme, or a game.
    expect(await bob.emit('game:theme', { gameId, theme: 'plaid' })).toEqual({ ok: false, error: 'BAD_PAYLOAD' });
    expect(await bob.emit('game:theme', { gameId: 'nope', theme: 'wood' })).toEqual({ ok: false, error: 'NO_GAME' });
    // A phone that comes back gets it with the game, and it is in the database for after a restart.
    alice.close();
    const again = await clientForToken(t.base, a.token, a.userId);
    clients.push(again);
    expect(again.hello.game!.theme).toBe('midnight');
    const row = t.server.ctx.db.prepare('SELECT state_json FROM games WHERE id = ?').get(gameId) as { state_json: string };
    expect(JSON.parse(row.state_json).theme).toBe('midnight');
  });

  it('every next game gets another board by itself, going on from the admin’s choice', async () => {
    const { alice, bob, gameId, lobby } = await setup();
    const tables: PublicTable[] = [];
    alice.socket.on('table:state', (u: { state: PublicTable }) => tables.push(u.state));
    expect((await bob.emit('game:theme', { gameId, theme: 'candy' })).ok).toBe(true);
    const over = async () => {
      expect((await alice.emit('game:surrender', { gameId: lobby().gameId, actionId: crypto.randomUUID() })).ok).toBe(true);
      await settle();
      expect(lobby().status).toBe('waiting');
    };
    await over();
    expect(lobby().theme).toBe('marble');
    // Whichever game it is.
    await alice.emit('lobby:game', { game: 'snakes' });
    const seen: (string | undefined)[] = [];
    for (let i = 0; i < 2; i++) {
      await bob.emit('lobby:ready', { ready: true });
      expect((await alice.emit('lobby:start')).ok).toBe(true);
      await settle();
      seen.push(tables.at(-1)!.theme);
      await over();
    }
    expect(seen).toEqual(['marble', 'classic']);
  });
});
