/** The line that says what just happened in Business. */
import { describe, expect, it } from 'vitest';
import { storyOf } from '../../src/client/screens/businessStory.js';
import type { BusinessEvent } from '../../src/shared/business.js';
import { HOTEL, SQUARES } from '../../src/shared/businessBoard.js';
import type { Color } from '../../src/shared/types.js';

const NAMES: Partial<Record<Color, string>> = { red: 'alice', green: 'bob' };
const tell = (e: BusinessEvent, me?: Color) => storyOf(e, (c, mid) => (c === me ? (mid ? 'you' : 'You') : NAMES[c]!), me)?.text;
const delhi = SQUARES.findIndex((s) => s.name === 'Delhi');
const offer = { from: 'red', to: 'green', give: [], want: [1], giveCash: 100, wantCash: 0 } as never;

describe('what happened', () => {
  it('says who did what, about others and about you', () => {
    const rent = { type: 'rent', color: 'red', to: 'green', amount: 400, square: delhi } as BusinessEvent;
    expect(tell(rent)).toBe('alice pays bob ₹400 rent for Delhi');
    expect(tell(rent, 'red')).toBe('You pay bob ₹400 rent for Delhi');
    expect(tell(rent, 'green')).toBe('alice pays you ₹400 rent for Delhi');
    expect(tell({ type: 'roll', color: 'red', dice: [3, 4] } as BusinessEvent)).toBe('alice rolled 3 + 4 = 7');
    expect(tell({ type: 'roll', color: 'red', dice: [5, 5] } as BusinessEvent, 'red')).toBe('You rolled 5 + 5 = 10, a double');
    expect(tell({ type: 'move', color: 'green', from: 30, to: delhi })).toBe('bob lands on Delhi');
    expect(tell({ type: 'salary', color: 'red', amount: 2000 })).toBe('alice passes Start: +₹2,000');
    expect(tell({ type: 'jail', color: 'red', from: 28 } as BusinessEvent)).toBe('alice goes to jail');
    expect(tell({ type: 'jail', color: 'red', from: 28 } as BusinessEvent, 'red')).toBe('You go to jail');
    expect(tell({ type: 'buy', color: 'green', square: delhi, price: 3800 })).toBe('bob buys Delhi for ₹3,800');
  });

  it('has a line for everything that can happen, without gaps in it', () => {
    const all: BusinessEvent[] = [
      { type: 'money', color: 'red', amount: -1500, why: 'tax' },
      { type: 'money', color: 'red', amount: 500, why: 'card' },
      { type: 'money', color: 'red', amount: -500, why: 'fine' },
      { type: 'money', color: 'red', amount: -500, why: 'repairs' },
      { type: 'money', color: 'red', amount: 900, why: 'jackpot' },
      { type: 'gift', color: 'red', to: 'green', amount: 100 },
      { type: 'card', color: 'red', deck: 'luck', card: 0 },
      { type: 'jailRoll', color: 'red', tries: 1 },
      { type: 'jailRoll', color: 'red', tries: 3 },
      { type: 'free', color: 'red', how: 'double' },
      { type: 'free', color: 'red', how: 'fine' },
      { type: 'free', color: 'red', how: 'pass' },
      { type: 'auction', square: delhi },
      { type: 'bid', color: 'red', amount: 100 },
      { type: 'drop', color: 'red' },
      { type: 'sold', color: 'red', square: delhi, price: 100 },
      { type: 'unsold', square: delhi },
      { type: 'build', color: 'red', square: delhi, level: 1, amount: 2000 },
      { type: 'build', color: 'red', square: delhi, level: HOTEL, amount: 2000 },
      { type: 'sell', color: 'red', square: delhi, level: 0, amount: 1000 },
      { type: 'mortgage', color: 'red', square: delhi, amount: 1900 },
      { type: 'redeem', color: 'red', square: delhi, amount: 2090 },
      { type: 'offer', offer },
      { type: 'deal', offer },
      { type: 'reject', offer },
      { type: 'debt', color: 'red', to: 'green', amount: 100 },
      { type: 'bankrupt', color: 'red', to: 'green' },
      { type: 'bankrupt', color: 'red', to: null },
      { type: 'round', round: 2 },
      { type: 'round', round: 15, boom: 2 },
      { type: 'again', color: 'red' },
      { type: 'surrender', color: 'red' },
    ] as BusinessEvent[];
    const lines = all.flatMap((e) => [tell(e), tell(e, 'red'), tell(e, 'green')]);
    for (const l of lines) {
      expect(l).toBeTruthy();
      expect(l).not.toMatch(/undefined|NaN|You \w+s |yous|[a-z]You/);
    }
    expect(tell({ type: 'build', color: 'red', square: delhi, level: HOTEL, amount: 2000 } as BusinessEvent)).toBe('alice builds a hotel in Delhi');
    expect(tell({ type: 'bankrupt', color: 'red', to: 'green' }, 'red')).toBe('You are bankrupt: everything goes to bob');
    // The turn has its own banner, and the end its own screen.
    expect(tell({ type: 'turn', color: 'red' })).toBeUndefined();
    expect(tell({ type: 'gameOver', ranks: ['red', 'green'] })).toBeUndefined();
  });
});
