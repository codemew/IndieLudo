import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, type DB } from '../src/server/db.js';
import { LobbyManager, businessRulesOf, gameOf, snakesRulesOf } from '../src/server/lobbies.js';

let db: DB;
let lm: LobbyManager;
const alice = { id: 1, username: 'alice' };
const bob = { id: 2, username: 'bob' };
const make = () => new LobbyManager({ db, lobbyCreatePassword: 'secret', maxLobbies: 9, lobbyIdleCloseSec: 600, randomInt: () => 0 });
const create = (game?: string) => lm.create(alice, { createPassword: 'secret', name: 'Room', password: 'pw', ...(game !== undefined && { game }) });

beforeEach(() => {
  db = openDb(':memory:');
  lm = make();
});

describe('which game a lobby plays', () => {
  it('Ludo unless told otherwise; the host can switch, and everyone gets ready again', () => {
    const l = create();
    expect(gameOf(l)).toBe('ludo');
    expect(lm.toPublic(l).game).toBe('ludo');
    expect(lm.summaries()[0].game).toBeUndefined();
    lm.join(bob, l.id, 'pw');
    lm.setReady(2, true);
    expect(() => lm.setGame(2, 'snakes')).toThrow('NOT_HOST');
    expect(() => lm.setGame(1, 'chess')).toThrow('BAD_PAYLOAD');
    lm.setGame(1, 'ludo');
    expect(l.members[1].ready).toBe(true);
    lm.setGame(1, 'business');
    expect(l.members.map((m) => m.ready)).toEqual([false, false]);
    expect(lm.summaries()[0].game).toBe('business');
    // Still there after a restart.
    const again = make();
    again.load();
    expect(gameOf(again.get(l.id)!)).toBe('business');
  });

  it('can be chosen when the lobby is made', () => {
    expect(create('snakes').game).toBe('snakes');
    expect(() => create('chess')).toThrow('BAD_PAYLOAD');
  });

  it('Team-up only counts in Ludo, and is remembered while another game is on', () => {
    const l = create();
    lm.setTeams(1, true);
    lm.setShare(1, true);
    lm.addBot(1);
    expect(() => lm.checkStart(1)).toThrow('TEAMS_NEED_FOUR');
    lm.setGame(1, 'snakes');
    expect(lm.summaries()[0]).toMatchObject({ teams: false, share: false });
    expect(lm.checkStart(1)).toBe(l);
    lm.setGame(1, 'ludo');
    expect(lm.summaries()[0]).toMatchObject({ teams: true, share: true });
  });
});

describe('each game’s rules', () => {
  it('start with the usual ones and change one at a time', () => {
    const l = create('snakes');
    expect(snakesRulesOf(l)).toEqual({ freshBoard: false, surprises: true, bumps: false, pickDie: false });
    expect(businessRulesOf(l)).toEqual({ auctions: true, jackpot: true, rounds: 20 });
    lm.join(bob, l.id, 'pw');
    lm.setReady(2, true);
    lm.setRules(1, { surprises: true });
    expect(l.members[1].ready).toBe(true);
    lm.setRules(1, { bumps: true });
    expect(l.members[1].ready).toBe(false);
    lm.setRules(1, { freshBoard: true, pickDie: true, surprises: false, auctions: false, jackpot: false, rounds: 0, portals: true });
    expect(lm.toPublic(l)).toMatchObject({
      snakes: { freshBoard: true, surprises: false, bumps: true, pickDie: true },
      business: { auctions: false, jackpot: false, rounds: 0 },
      portals: true,
    });
    expect(() => lm.setRules(1, { rounds: 7 })).toThrow('BAD_PAYLOAD');
  });

  it('portals show in the list for Ludo only', () => {
    create();
    lm.setRules(1, { portals: true });
    expect(lm.summaries()[0].portals).toBe(true);
    lm.setGame(1, 'business');
    expect(lm.summaries()[0].portals).toBeUndefined();
  });
});
