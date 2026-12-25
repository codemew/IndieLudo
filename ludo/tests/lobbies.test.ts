import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openDb, type DB } from '../src/server/db.js';
import { LobbyManager, hashLobbyPassword, verifyLobbyPassword } from '../src/server/lobbies.js';

let db: DB;
let now: number;
let lm: LobbyManager;
const onLeaveGame = vi.fn();
const onClosed = vi.fn();

const alice = { id: 1, username: 'alice' };
const bob = { id: 2, username: 'bob' };
const carol = { id: 3, username: 'carol' };

function make(maxLobbies = 50): LobbyManager {
  // randomInt 0: the first free colour, so these tests know who gets which seat.
  return new LobbyManager({ db, lobbyCreatePassword: 'secret', maxLobbies, lobbyIdleCloseSec: 600, now: () => now, onLeaveGame, onClosed, randomInt: () => 0 });
}

function create(user = alice, password = 'pw') {
  return lm.create(user, { createPassword: 'secret', name: 'Room', password });
}

beforeEach(() => {
  db = openDb(':memory:');
  now = 1_000_000;
  onLeaveGame.mockReset();
  onClosed.mockReset();
  lm = make();
});

describe('passwords', () => {
  it('hashes lobby passwords with a salt', () => {
    const a = hashLobbyPassword('pw');
    expect(a).not.toContain('pw');
    expect(a).not.toBe(hashLobbyPassword('pw'));
    expect(verifyLobbyPassword('pw', a)).toBe(true);
    expect(verifyLobbyPassword('PW', a)).toBe(false);
  });

  it('rejects a wrong creation password', () => {
    expect(() => lm.create(alice, { createPassword: 'nope', name: 'Room', password: 'pw' })).toThrow('WRONG_CREATE_PASSWORD');
    expect(() => lm.create(alice, { createPassword: '', name: 'Room', password: 'pw' })).toThrow('WRONG_CREATE_PASSWORD');
  });

  it('rejects a wrong lobby password', () => {
    const l = create();
    expect(() => lm.join(bob, l.id, 'wrong')).toThrow('WRONG_LOBBY_PASSWORD');
    expect(lm.join(bob, l.id, 'pw').members).toHaveLength(2);
  });

  it('never exposes the password hash publicly', () => {
    const l = create();
    expect(JSON.stringify(lm.toPublic(l))).not.toContain(l.passwordHash);
    expect(JSON.stringify(lm.summaries())).not.toContain(l.passwordHash);
  });
});

describe('membership', () => {
  it('assigns free colours and enforces capacity', () => {
    const l = create();
    lm.join(bob, l.id, 'pw');
    lm.join(carol, l.id, 'pw');
    lm.addBot(alice.id);
    expect(l.members.map((m) => m.color)).toEqual(['red', 'green', 'yellow', 'blue']);
    expect(() => lm.join({ id: 4, username: 'dan' }, l.id, 'pw')).toThrow('LOBBY_FULL');
    expect(() => lm.addBot(alice.id)).toThrow('LOBBY_FULL');
  });

  it('rejects colour conflicts', () => {
    const l = create();
    lm.join(bob, l.id, 'pw');
    expect(() => lm.setColor(bob.id, 'red')).toThrow('COLOR_TAKEN');
    lm.setColor(bob.id, 'blue');
    expect(l.members.find((m) => m.userId === bob.id)!.color).toBe('blue');
    // The freed colour is available again.
    lm.join(carol, l.id, 'pw');
    expect(l.members.find((m) => m.userId === carol.id)!.color).toBe('green');
  });

  it('hands host over when the host leaves, closes when no human is left', () => {
    const l = create();
    lm.join(bob, l.id, 'pw');
    lm.addBot(alice.id);
    lm.leave(alice.id);
    expect(l.hostId).toBe(bob.id);
    lm.leave(bob.id);
    expect(lm.get(l.id)).toBeUndefined();
    expect(onClosed).toHaveBeenCalled();
    expect(db.prepare('SELECT COUNT(*) AS n FROM lobbies').get()).toEqual({ n: 0 });
  });

  it('only the host can add bots, kick and start', () => {
    const l = create();
    lm.join(bob, l.id, 'pw');
    expect(() => lm.addBot(bob.id)).toThrow('NOT_HOST');
    expect(() => lm.kick(bob.id, alice.id)).toThrow('NOT_HOST');
    expect(() => lm.checkStart(bob.id)).toThrow('NOT_HOST');
    lm.kick(alice.id, bob.id);
    expect(lm.forUser(bob.id)).toBeUndefined();
  });

  it('adding and removing a bot', () => {
    const l = create();
    lm.addBot(alice.id);
    expect(l.members[1]).toMatchObject({ isBot: true, ready: true, color: 'green', userId: null });
    lm.removeBot(alice.id, 'green');
    expect(l.members).toHaveLength(1);
  });

  it('start needs 2+ seats and every non-host human ready', () => {
    const l = create();
    expect(() => lm.checkStart(alice.id)).toThrow('NOT_ENOUGH_PLAYERS');
    lm.join(bob, l.id, 'pw');
    expect(() => lm.checkStart(alice.id)).toThrow('NOT_ALL_READY');
    lm.setReady(bob.id, true);
    expect(lm.checkStart(alice.id)).toBe(l);
  });

  it('switching lobbies leaves the old waiting lobby but not a running game', () => {
    const l1 = create();
    const l2 = create(bob);
    lm.join(carol, l1.id, 'pw');
    lm.join(carol, l2.id, 'pw');
    expect(lm.forUser(carol.id)?.id).toBe(l2.id);
    expect(l1.members.some((m) => m.userId === carol.id)).toBe(false);

    lm.markPlaying(l2.id, 'g1');
    expect(() => lm.join(carol, l1.id, 'pw')).toThrow('ALREADY_IN_GAME');
    expect(() => lm.join({ id: 9, username: 'zed' }, l2.id, 'pw')).toThrow('GAME_IN_PROGRESS');
  });

  it('leaving during a game notifies the game', () => {
    const l = create();
    lm.join(bob, l.id, 'pw');
    lm.markPlaying(l.id, 'g1');
    lm.leave(bob.id);
    expect(onLeaveGame).toHaveBeenCalledWith(l, bob.id);
    expect(() => lm.setColor(alice.id, 'blue')).toThrow('GAME_IN_PROGRESS');
  });

  it('caps the number of lobbies', () => {
    lm = make(1);
    create();
    expect(() => create(bob)).toThrow('TOO_MANY_LOBBIES');
  });
});

describe('after a game and idle cleanup', () => {
  it('drops bots and offline humans, reopens for connected humans', () => {
    const l = create();
    lm.join(bob, l.id, 'pw');
    lm.join(carol, l.id, 'pw');
    lm.addBot(alice.id);
    lm.setReady(bob.id, true);
    lm.markPlaying(l.id, 'g1');
    lm.setConnected(carol.id, false);
    lm.finishGame(l.id);
    expect(l.status).toBe('waiting');
    expect(l.gameId).toBeNull();
    expect(l.members.map((m) => m.username)).toEqual(['alice', 'bob']);
    expect(l.members.every((m) => !m.ready)).toBe(true);
    expect(lm.forUser(carol.id)).toBeUndefined();
  });

  it('closes the lobby when no connected human is left', () => {
    const l = create();
    lm.join(bob, l.id, 'pw');
    lm.markPlaying(l.id, 'g1');
    lm.setConnected(alice.id, false);
    lm.setConnected(bob.id, false);
    lm.finishGame(l.id);
    expect(lm.get(l.id)).toBeUndefined();
    expect(lm.forUser(alice.id)).toBeUndefined();
  });

  it('passes the host on if the host was dropped', () => {
    const l = create();
    lm.join(bob, l.id, 'pw');
    lm.markPlaying(l.id, 'g1');
    lm.setConnected(alice.id, false);
    lm.finishGame(l.id);
    expect(l.hostId).toBe(bob.id);
  });

  it('sweeps lobbies whose humans have all been offline too long', () => {
    const idle = create();
    const active = create(bob);
    lm.setConnected(alice.id, false);
    now += 599_000;
    expect(lm.sweep()).toBe(0);
    now += 2_000;
    expect(lm.sweep()).toBe(1);
    expect(lm.get(idle.id)).toBeUndefined();
    expect(lm.get(active.id)).toBeDefined();
  });

  it('coming back online stops the idle clock', () => {
    const l = create();
    lm.setConnected(alice.id, false);
    now += 500_000;
    lm.setConnected(alice.id, true);
    now += 500_000;
    expect(lm.sweep()).toBe(0);
    expect(lm.get(l.id)).toBeDefined();
  });

  it('reloads persisted lobbies with everyone offline', () => {
    const l = create();
    lm.join(bob, l.id, 'pw');
    const again = make();
    again.load();
    const loaded = again.get(l.id)!;
    expect(loaded.members.map((m) => m.username)).toEqual(['alice', 'bob']);
    expect(loaded.members.every((m) => !m.connected)).toBe(true);
    expect(again.forUser(bob.id)?.id).toBe(l.id);
    expect(verifyLobbyPassword('pw', loaded.passwordHash)).toBe(true);
  });
});

describe('random colours', () => {
  it('the host and joiners get a random free colour, never one that is taken', () => {
    const picks = [2, 0, 0, 1]; // indexes into whatever colours are still free (the second draw is the lobby's first board theme)
    const lm2 = new LobbyManager({ db, lobbyCreatePassword: 'secret', maxLobbies: 9, lobbyIdleCloseSec: 600, randomInt: (_min, max) => Math.min(picks.shift() ?? 0, max - 1) });
    const l = lm2.create(alice, { createPassword: 'secret', name: 'Room', password: 'pw' });
    lm2.join(bob, l.id, 'pw');
    lm2.join(carol, l.id, 'pw');
    lm2.addBot(alice.id);
    // red green yellow blue → index 2 = yellow; then [red green blue] → 0 = red; then [green blue] → 1 = blue; the bot gets green.
    expect(lm2.get(l.id)!.members.map((m) => m.color)).toEqual(['yellow', 'red', 'blue', 'green']);
  });

  it('with real randomness the host is not always red', () => {
    const lm2 = new LobbyManager({ db, lobbyCreatePassword: 'secret', maxLobbies: 500, lobbyIdleCloseSec: 600 });
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const l = lm2.create({ id: 100 + i, username: `p${i}` }, { createPassword: 'secret', name: 'Room', password: 'pw' });
      seen.add(l.members[0].color);
    }
    expect(seen).toEqual(new Set(['red', 'green', 'yellow', 'blue']));
  });
});

describe('bots on the seat you tap', () => {
  it('adds the bot on exactly the colour chosen, and refuses a taken or unknown one', () => {
    const l = create();
    for (const color of ['yellow', 'blue', 'green'] as const) {
      lm.addBot(alice.id, color);
      expect(lm.get(l.id)!.members.find((m) => m.color === color)).toMatchObject({ isBot: true, username: `Bot ${color[0].toUpperCase()}${color.slice(1)}` });
    }
    const l2 = make();
    const other = l2.create(bob, { createPassword: 'secret', name: 'Room 2', password: 'pw' });
    const taken = other.members[0].color;
    expect(() => l2.addBot(bob.id, taken)).toThrow('COLOR_TAKEN');
    expect(() => l2.addBot(bob.id, 'purple' as never)).toThrow('INVALID_COLOR');
  });

  it('every bot is named after the seat it sits on, also after swapping with a player', () => {
    const l = create();
    lm.join(bob, l.id, 'pw');
    const free = (['red', 'green', 'yellow', 'blue'] as const).find((c) => !lm.get(l.id)!.members.some((m) => m.color === c))!;
    lm.addBot(alice.id, free);
    const bobColor = lm.get(l.id)!.members.find((m) => m.userId === bob.id)!.color;
    expect(lm.askSwap(bob.id, free)).toMatchObject({ swapped: true });
    const bot = lm.get(l.id)!.members.find((m) => m.isBot)!;
    expect(bot.color).toBe(bobColor);
    expect(bot.username).toBe(`Bot ${bobColor[0].toUpperCase()}${bobColor.slice(1)}`);
    for (const m of lm.get(l.id)!.members.filter((x) => x.isBot)) expect(m.username.toLowerCase()).toBe(`bot ${m.color}`);
  });

  it('a lobby saved with a mismatched bot name is fixed when the server restarts', () => {
    const l = create();
    lm.addBot(alice.id, 'blue');
    // Simulate a lobby saved by an older version: the bot moved seats but kept its old name.
    const saved = JSON.parse((db.prepare('SELECT data FROM lobbies WHERE id = ?').get(l.id) as { data: string }).data);
    saved.members.find((m: { isBot: boolean }) => m.isBot).username = 'Bot Red';
    db.prepare('UPDATE lobbies SET data = ? WHERE id = ?').run(JSON.stringify(saved), l.id);
    const restarted = make();
    restarted.load();
    expect(restarted.get(l.id)!.members.find((m) => m.isBot)).toMatchObject({ color: 'blue', username: 'Bot Blue' });
  });
});

describe('4, 5 or 6 seats', () => {
  const dave = { id: 4, username: 'dave' };
  const erin = { id: 5, username: 'erin' };
  const finn = { id: 6, username: 'finn' };
  const gus = { id: 7, username: 'gus' };

  it('new lobbies have 4 seats; the host can make it 5 or 6, which brings purple and orange', () => {
    const l = create();
    expect(lm.toPublic(l).size).toBe(4);
    expect(lm.summaries()[0].size).toBe(4);
    expect(() => lm.setColor(alice.id, 'purple')).toThrow('INVALID_COLOR');
    lm.join(bob, l.id, 'pw');
    expect(() => lm.setSize(bob.id, 6)).toThrow('NOT_HOST');
    lm.setReady(bob.id, true);
    lm.setSize(alice.id, 6);
    expect(lm.toPublic(l).size).toBe(6);
    expect(l.members.find((m) => m.userId === bob.id)!.ready).toBe(false); // the game they agreed to changed
    lm.setColor(alice.id, 'orange');
    for (const u of [carol, dave, erin, finn]) lm.join(u, l.id, 'pw');
    expect(new Set(l.members.map((m) => m.color)).size).toBe(6);
    expect(() => lm.join(gus, l.id, 'pw')).toThrow('LOBBY_FULL');
    expect(() => lm.addBot(alice.id)).toThrow('LOBBY_FULL');
    expect(lm.setSize(alice.id, 6)).toBe(l); // no change
    expect(() => lm.setSize(alice.id, 7 as 6)).toThrow('BAD_PAYLOAD');
  });

  it('a smaller board: refused while too many are seated; players on purple or orange move to a free colour', () => {
    const l = create();
    lm.setSize(alice.id, 6);
    lm.setColor(alice.id, 'purple');
    lm.join(bob, l.id, 'pw');
    lm.addBot(alice.id, 'orange');
    lm.addBot(alice.id, 'green');
    lm.join(carol, l.id, 'pw');
    expect(() => lm.setSize(alice.id, 4)).toThrow('TOO_MANY_PLAYERS');
    lm.removeBot(alice.id, 'green');
    lm.setSize(alice.id, 4);
    expect(l.members.every((m) => ['red', 'green', 'yellow', 'blue'].includes(m.color))).toBe(true);
    expect(new Set(l.members.map((m) => m.color)).size).toBe(4);
    expect(l.members.find((m) => m.userId === alice.id)!.color).toBe('green');
    expect(l.members.find((m) => m.isBot)!.username).toBe('Bot Blue'); // a bot is named after its seat
  });

  it('bots fill every seat of the board; Team-up only with 4 seats', () => {
    const l = create();
    lm.setTeams(alice.id, true);
    lm.setSize(alice.id, 5);
    expect(l.teams).toBe(false);
    expect(() => lm.setTeams(alice.id, true)).toThrow('TEAMS_NEED_FOUR');
    lm.fillBots(alice.id);
    expect(l.members.map((m) => m.color).sort()).toEqual(['blue', 'green', 'purple', 'red', 'yellow']);
    expect(lm.checkStart(alice.id)).toBe(l);
    l.teams = true; // a lobby saved oddly: still refused at the start
    expect(() => lm.checkStart(alice.id)).toThrow('TEAMS_NEED_FOUR');
  });
});
