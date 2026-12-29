/** The hints for new players of Business: the lessons, and the advice on a decision. */
import { describe, expect, it } from 'vitest';
import { LESSON_IDS, adviceFor, lessonFor } from '../../src/client/screens/businessTips.js';
import { applyBusiness, businessActor, createBusiness, type BusinessState } from '../../src/shared/business.js';
import { DEEDS, SQUARES, siblings } from '../../src/shared/businessBoard.js';
import { chooseBusiness } from '../../src/shared/businessMind.js';
import { tableView } from '../../src/shared/tables.js';
import type { Color, Seat } from '../../src/shared/types.js';
import { seededRng } from '../helpers.js';

const NAMES: Partial<Record<Color, string>> = { red: 'alice', green: 'bob', yellow: 'carol' };
const nameOf = (c: Color) => NAMES[c]!;
const seat = (color: Color): Omit<Seat, 'timeouts'> => ({ color, userId: 1, username: nameOf(color), controller: 'human', connected: true });
const at = (name: string) => SQUARES.findIndex((s) => s.name === name);
/** alice's turn. */
const game = (change: (s: BusinessState) => void = () => {}): BusinessState => {
  const s = createBusiness({ id: 'x', lobbyId: 'l', seats: (['red', 'green', 'yellow'] as Color[]).map(seat), rules: { auctions: true, jackpot: true, rounds: 20 }, rng: { die: () => 1, int: (a) => a } });
  change(s);
  return s;
};
const lesson = (s: BusinessState, read: string[] = [], mine = true) => lessonFor(s, 'red', mine, new Set(read), nameOf);
const [cityA, cityB] = siblings(DEEDS.find((i) => SQUARES[i].kind === 'city' && siblings(i).length === 2)!);

describe('lessons', () => {
  it('come when they are needed, one at a time, and only once', () => {
    expect(lesson(game())!.id).toBe('welcome');
    expect(lesson(game(), ['welcome'])).toBeNull();
    expect(lesson(game(), [], false)).toBeNull();
    const buying = game((s) => ((s.pos.red = at('Delhi')), (s.turn.phase = 'buy')));
    expect(lesson(buying)).toMatchObject({ id: 'buy', title: 'Delhi is still free', press: '[data-act=buy]' });
    expect(lesson(buying)!.text).toContain('highest bidder');
    expect(lesson(game((s) => ((s.rules = {}), (s.pos.red = at('Delhi')), (s.turn.phase = 'buy'))))!.text).not.toContain('bidder');
    expect(lesson(game((s) => ((s.jail.red = 1))))!.id).toBe('jail');
    expect(lesson(game((s) => ((s.turn.phase = 'debt'), (s.debt = { amount: 500, to: 'green', why: 'rent' } as never))))!.id).toBe('debt');
    expect(lesson(game((s) => ((s.turn.phase = 'auction'), (s.auction = { square: at('Goa'), bid: 0, bidder: null, next: 'red', active: ['red', 'green'] } as never))))!.text).toContain('Goa');
    const offer = { from: 'green', to: 'red', give: [], want: [cityA], giveCash: 900, wantCash: 0 } as const;
    expect(lesson(game((s) => ((s.owner[cityA] = 'red'), (s.turn.phase = 'trade'), (s.offer = offer as never))))!.text).toContain('what bob would have');
  });

  it('building, the missing city, the flags, the last rounds, and the time in between', () => {
    const colour = game((s) => ((s.owner[cityA] = s.owner[cityB] = 'red'), (s.turn.phase = 'manage')));
    expect(lesson(colour)!.id).toBe('build');
    expect(lesson(colour)!.text).toMatch(/₹[\d,]+ with three on/);
    const short = game((s) => ((s.owner[cityA] = 'red'), (s.owner[cityB] = 'green')));
    expect(lesson(short)).toMatchObject({ id: 'trade', press: '#trade' });
    expect(lesson(short)!.text).toContain(`bob has ${SQUARES[cityB].name}`);
    expect(lesson(short, ['trade'])!.id).toBe('flags');
    expect(lesson(game((s) => ((s.owner[cityA] = 'red'), (s.round = 19))))!.id).toBe('end');
    const waiting = game((s) => ((s.turn.seat = 1), (s.round = 3)));
    expect(lesson(waiting, [], false)!.id).toBe('look');
    // Out of the game there is nothing to learn any more.
    expect(lesson(game((s) => (s.surrendered = ['red'])))).toBeNull();
    expect(new Set(LESSON_IDS).size).toBe(LESSON_IDS.length);
  });
});

describe('advice', () => {
  const advice = (change: (s: BusinessState) => void) => adviceFor(game(change), nameOf);

  it('gives the reason along with it', () => {
    const buying = (i: number, more: (s: BusinessState) => void = () => {}) => advice((s) => ((s.pos.red = i), (s.turn.phase = 'buy'), more(s)));
    expect(buying(cityB, (s) => (s.owner[cityA] = 'red'))).toMatchObject({ title: `Buy ${SQUARES[cityB].name}!`, press: '[data-act=buy]' });
    expect(buying(cityB, (s) => (s.owner[cityA] = 'green')).text).toContain('bob has the rest of this colour');
    expect(buying(at('Railway')).text).toContain('the more each of them earns');
    expect(buying(at('Delhi')).text).toContain('You keep ₹11,200');
    expect(buying(at('Delhi'), (s) => (s.cash.red = 1000))).toMatchObject({ title: 'Leave Delhi', press: '[data-act=decline]' });
    expect(buying(at('Delhi'), (s) => (s.cash.red = 1000)).text).toContain('₹2,800 short');
    expect(buying(at('Delhi'), (s) => ((s.cash.red = 3900), (s.owner[at('Agra')] = 'green'), (s.level[at('Agra')] = 3))).text).toMatch(/keep only ₹100, and landing on Agra costs ₹/);
    expect(advice((s) => ((s.jail.red = 1)))).toMatchObject({ press: '[data-act=fine]' });
    expect(advice((s) => ((s.jail.red = 1), (s.passes.red = 1)))).toMatchObject({ title: 'Use your pass' });
    expect(advice((s) => ((s.jail.red = 1), DEEDS.forEach((i) => (s.owner[i] = 'green')))).text).toContain('no hurry');
    expect(advice((s) => ((s.owner[cityA] = s.owner[cityB] = 'red'), (s.turn.phase = 'manage'))).title).toMatch(/^Build in/);
    expect(advice((s) => ((s.turn.phase = 'manage')))).toMatchObject({ title: 'End your turn' });
    expect(advice((s) => ((s.pos.red = 10), (s.owner[at('Agra')] = 'green'), (s.level[at('Agra')] = 5), (s.cash.red = 300))).text).toMatch(/Agra: ₹[\d,]+ rent, more than you have/);
    expect(advice(() => {}).text).toContain('Nothing dangerous');
  });

  it('fits every decision of whole games, and only uses what can be seen', () => {
    const seen = new Set<string>();
    for (let g = 1; g <= 14; g++) {
      const rng = seededRng(g * 17);
      const s = createBusiness({ id: 'x', lobbyId: 'l', seats: (['red', 'green', 'yellow'] as Color[]).map(seat), rules: g % 2 ? { auctions: true, jackpot: true, rounds: 20 } : {}, rng });
      for (let n = 0; !s.finished && n < 1500; n++) {
        // The phones don't know the order of the cards.
        const tip = adviceFor(tableView(s), nameOf);
        expect(`${tip.title} ${tip.text}`).not.toMatch(/undefined|NaN|null|₹-|  /);
        const a = chooseBusiness(s);
        seen.add(a.act);
        applyBusiness(s, businessActor(s), a, rng);
      }
    }
    for (const a of ['roll', 'buy', 'decline', 'bid', 'drop', 'build', 'mortgage', 'end', 'offer', 'accept']) expect([...seen]).toContain(a);
  });
});
