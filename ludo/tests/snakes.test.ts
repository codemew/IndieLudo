import { describe, expect, it } from 'vitest';
import { chooseSnakes } from '../src/server/tableBots.js';
import {
  BOXES,
  CLASSIC_LADDERS,
  CLASSIC_SNAKES,
  SURPRISES,
  applySnakes,
  createSnakes,
  freshBoard,
  tangle,
  outcomeOf,
  snakesActor,
  snakesAwards,
  squareAt,
  stepsOf,
  surrenderSnakes,
  type SnakesRules,
  type SnakesState,
  type Surprise,
} from '../src/shared/snakes.js';
import type { Color } from '../src/shared/types.js';
import { scriptedRng, seat, seededRng } from './helpers.js';

const make = (colors: Color[] = ['red', 'green'], rules: SnakesRules = {}): SnakesState =>
  createSnakes({ id: 's1', lobbyId: 'l1', seats: colors.map((c, i) => seat(c, i + 1)), rules, rng: scriptedRng([]), now: 0 });
const roll = (s: SnakesState, dice: number[], ints: number[] = []) => applySnakes(s, snakesActor(s), { act: 'roll' }, scriptedRng(dice, ints));
const types = (ev: { type: string }[]) => ev.map((e) => e.type);

describe('the board', () => {
  it('numbers run back and forth from the bottom left, 100 at the top left', () => {
    expect([1, 10, 11, 20, 21, 91, 100].map(squareAt)).toEqual([[0, 9], [9, 9], [9, 8], [0, 8], [0, 7], [9, 0], [0, 0]]);
    expect(squareAt(0)).toEqual([0, 10]);
  });

  it('a move past 100 bounces back', () => {
    expect(stepsOf(97, 5)).toEqual([98, 99, 100, 99, 98]);
    expect(stepsOf(0, 2)).toEqual([1, 2]);
  });

  it('the classic board and every fresh one: ladders up, snakes down, no shared ends, nothing on 1 or 100', () => {
    const boards = [{ ladders: CLASSIC_LADDERS, snakes: CLASSIC_SNAKES }, freshBoard(scriptedRng([])), ...Array.from({ length: 200 }, (_, i) => freshBoard(seededRng(i + 1)))];
    for (const b of boards) {
      expect(b.ladders.every(([a, z]) => z > a && squareAt(z)[1] < squareAt(a)[1])).toBe(true);
      expect(b.snakes.every(([a, z]) => z < a && squareAt(z)[1] > squareAt(a)[1])).toBe(true);
      const ends = [...b.ladders.flat(), ...b.snakes.flat()];
      expect(new Set(b.ladders.map((l) => l[0]).concat(b.snakes.map((l) => l[0]))).size).toBe(b.ladders.length + b.snakes.length);
      expect(ends.every((n) => n > 1 && n < 100)).toBe(true);
    }
    const s = make(['red', 'green'], { freshBoard: true });
    expect(s.ladders).toHaveLength(8);
  });

  it('a fresh board is laid out to be read: no more tangled than the classic one, as a rule', () => {
    const classic = tangle([...CLASSIC_SNAKES, ...CLASSIC_LADDERS]);
    const fresh = Array.from({ length: 100 }, (_, i) => freshBoard(seededRng(i + 1))).map((b) => tangle([...b.snakes, ...b.ladders]));
    fresh.sort((x, y) => x - y);
    expect(fresh[50]).toBeLessThanOrEqual(classic);
    // Two that cross in the middle, against two side by side.
    expect(tangle([[1, 91], [10, 100]])).toBeGreaterThan(0);
    expect(tangle([[2, 22], [7, 27]])).toBe(0);
  });

  it('needs two players', () => {
    expect(() => make(['red'])).toThrow('BAD_SEAT_COUNT');
  });
});

describe('a turn', () => {
  it('moves by the die and passes on', () => {
    const s = make();
    const ev = roll(s, [3]);
    expect(ev).toEqual([
      { type: 'roll', color: 'red', dice: [3] },
      { type: 'move', color: 'red', from: 0, to: 3, steps: 3 },
      { type: 'turn', color: 'green' },
    ]);
    expect(s.pos.red).toBe(3);
    expect(s.stats.red!.rolls).toEqual([0, 0, 1, 0, 0, 0]);
  });

  it('up a ladder, down a snake', () => {
    const s = make();
    expect(roll(s, [2])).toContainEqual({ type: 'ladder', color: 'red', from: 2, to: 38 });
    s.pos.green = 12;
    expect(roll(s, [4])).toContainEqual({ type: 'snake', color: 'green', from: 16, to: 6 });
    expect(s.pos).toEqual({ red: 38, green: 6 });
    expect(s.stats.green).toMatchObject({ bites: 1, fallen: 10 });
    expect(s.stats.red).toMatchObject({ climbs: 1 });
  });

  it('a six rolls again, a third six in a row loses the turn without moving', () => {
    const s = make();
    expect(types(roll(s, [6]))).toEqual(['roll', 'move', 'again']);
    roll(s, [6]);
    const ev = roll(s, [6]);
    expect(types(ev)).toEqual(['roll', 'penalty', 'turn']);
    expect(s.pos.red).toBe(12);
    expect(snakesActor(s)).toBe('green');
    expect(s.turn.sixes).toBe(0);
  });

  it('refuses to act out of turn, in the wrong phase, or after the end', () => {
    const s = make();
    const rng = scriptedRng([1]);
    expect(() => applySnakes(s, 'green', { act: 'roll' }, rng)).toThrow('NOT_YOUR_TURN');
    expect(() => applySnakes(s, 'red', { act: 'pick', index: 0 }, rng)).toThrow('WRONG_PHASE');
    expect(() => applySnakes(s, 'red', { act: 'nope' } as never, rng)).toThrow('ILLEGAL_MOVE');
    s.finished = true;
    expect(() => applySnakes(s, 'red', { act: 'roll' }, rng)).toThrow('GAME_OVER');
  });

  it('needs the exact roll to finish; the last one left takes the last place', () => {
    const s = make();
    s.pos = { red: 96, green: 50 };
    roll(s, [5]); // bounces: 97 98 99 100 99 -> a snake at 99
    expect(s.pos.red).toBe(80);
    roll(s, [2]); // green
    s.pos.red = 96;
    const ev = roll(s, [4]);
    expect(types(ev)).toEqual(['roll', 'move', 'rank', 'rank', 'gameOver']);
    expect(s).toMatchObject({ finished: true, ranks: ['red', 'green'] });
  });

  it('with three, the others play on for second place', () => {
    const s = make(['red', 'green', 'yellow']);
    s.pos.red = 97;
    expect(types(roll(s, [3]))).toEqual(['roll', 'move', 'rank', 'turn']);
    expect(s.finished).toBe(false);
    roll(s, [1]);
    roll(s, [1]);
    // Red is done and skipped.
    expect(snakesActor(s)).toBe('green');
  });
});

describe('pick your die', () => {
  it('rolls two and waits for the choice; a pair plays at once', () => {
    const s = make(['red', 'green'], { pickDie: true });
    expect(types(roll(s, [3, 5]))).toEqual(['roll']);
    expect(s.turn).toMatchObject({ phase: 'picking', dice: [3, 5] });
    expect(() => roll(s, [1, 2])).toThrow('WRONG_PHASE');
    expect(() => applySnakes(s, 'red', { act: 'pick', index: 2 }, scriptedRng([]))).toThrow('ILLEGAL_MOVE');
    applySnakes(s, 'red', { act: 'pick', index: 1 }, scriptedRng([]));
    expect(s.pos.red).toBe(5);
    expect(types(roll(s, [4, 4]))).toEqual(['roll', 'move', 'turn']);
    expect(s.pos.green).toBe(4);
  });

  it('a bot takes the die that ends higher, but never its third six', () => {
    const s = make(['red', 'green'], { pickDie: true });
    expect(chooseSnakes(s)).toEqual({ act: 'roll' });
    roll(s, [2, 5]); // 2 is a ladder to 38
    expect(chooseSnakes(s)).toEqual({ act: 'pick', index: 0 });
    s.pos.red = 10;
    s.turn.dice = [6, 5]; // 16 is a snake
    expect(chooseSnakes(s)).toEqual({ act: 'pick', index: 1 });
    s.pos.red = 11;
    expect(chooseSnakes(s)).toEqual({ act: 'pick', index: 0 });
    s.turn.sixes = 2;
    expect(chooseSnakes(s)).toEqual({ act: 'pick', index: 1 });
    expect(outcomeOf(s, 'red', 5)).toBe(6);
    s.antidotes.red = 1;
    expect(outcomeOf(s, 'red', 5)).toBe(16);
  });
});

describe('surprise boxes', () => {
  /** Red on 40 rolls a 3 onto a box holding `kind`. */
  const open = (kind: Surprise, pos: Partial<Record<Color, number>> = {}, colors: Color[] = ['red', 'green', 'yellow']) => {
    const s = make(colors, { surprises: true });
    expect(s.boxes).toHaveLength(BOXES);
    s.boxes = [43];
    s.pos = { red: 40, green: 50, yellow: 20, ...pos };
    return { s, ev: roll(s, [3], [SURPRISES.indexOf(kind)]) };
  };

  it('stand on free squares, and a new one appears when one is opened', () => {
    const { s, ev } = open('antidote');
    expect(ev.some((e) => e.type === 'box')).toBe(true);
    expect(s.boxes).toHaveLength(1);
    const busy = [...s.snakes.flat(), ...s.ladders.flat(), 43];
    expect(busy).not.toContain(s.boxes[0]);
    expect(s.stats.red!.surprises).toBe(1);
  });

  it('a rocket carries on up, and a ladder at the end of it still counts', () => {
    const { s, ev } = open('rocket');
    expect(ev).toContainEqual({ type: 'shift', color: 'red', from: 43, to: 53, by: 'rocket' });
    expect(s.pos.red).toBe(53);
    s.boxes = [95];
    s.pos.green = 94;
    s.snakes = s.snakes.filter(([a]) => a !== 95);
    const end = roll(s, [1], [SURPRISES.indexOf('rocket')]);
    expect(end).toContainEqual({ type: 'rank', color: 'green', rank: 1 });
  });

  it('a banana slips back', () => {
    const { s } = open('banana');
    expect(s.pos.red).toBe(39);
    expect(s.stats.red!.fallen).toBe(4);
  });

  it('an antidote saves from the next snake, once', () => {
    const { s } = open('antidote');
    s.turn.seat = 0;
    expect(roll(s, [3])).toContainEqual({ type: 'antidote', color: 'red', square: 46 });
    expect(s.pos.red).toBe(46);
    expect(s.antidotes.red).toBe(0);
  });

  it('a freeze makes the leader miss a turn', () => {
    const { s, ev } = open('freeze');
    expect(ev).toContainEqual({ type: 'surprise', color: 'red', square: 43, surprise: 'freeze', target: 'green' });
    expect(types(ev).slice(-2)).toEqual(['skip', 'turn']);
    expect(snakesActor(s)).toBe('yellow');
    expect(s.frozen).toEqual([]);
  });

  it('a swap trades places with whoever is just ahead; the leader with whoever is just behind', () => {
    expect(open('swap').s.pos).toEqual({ red: 50, green: 43, yellow: 20 });
    expect(open('swap', { green: 30 }).s.pos).toEqual({ red: 30, green: 43, yellow: 20 });
    expect(open('swap', { green: 0, yellow: 0 }).s.pos.red).toBe(1);
  });

  it('roll again', () => {
    const { s, ev } = open('again');
    expect(ev.at(-1)).toEqual({ type: 'again', color: 'red' });
    expect(snakesActor(s)).toBe('red');
  });
});

describe('bumps', () => {
  it('landing on someone knocks them back a row, never below the start', () => {
    const s = make(['red', 'green', 'yellow'], { bumps: true });
    s.pos = { red: 40, green: 43, yellow: 43 };
    const ev = roll(s, [3]);
    expect(ev).toContainEqual({ type: 'bump', color: 'red', victim: 'green', from: 43, to: 33 });
    expect(s.pos).toEqual({ red: 43, green: 33, yellow: 33 });
    s.pos = { red: 4, green: 1, yellow: 80 };
    roll(s, [3]);
    expect(s.pos.red).toBe(0);
    expect(s.stats.green!.bumps).toBe(1);
  });
});

describe('giving up and awards', () => {
  it('the turn passes on; the last one standing wins', () => {
    const s = make(['red', 'green', 'yellow']);
    expect(types(surrenderSnakes(s, 'red', scriptedRng([])))).toEqual(['surrender', 'turn']);
    expect(() => surrenderSnakes(s, 'red', scriptedRng([]))).toThrow('ALREADY_OUT');
    expect(() => surrenderSnakes(s, 'blue', scriptedRng([]))).toThrow('NOT_SEATED');
    expect(types(surrenderSnakes(s, 'yellow', scriptedRng([])))).toEqual(['surrender', 'rank', 'rank', 'rank', 'gameOver']);
    expect(s.ranks).toEqual(['green', 'yellow', 'red']);
    expect(() => surrenderSnakes(s, 'green', scriptedRng([]))).toThrow('GAME_OVER');
  });

  it('awards the best of each kind, shared when tied, none for nothing', () => {
    const s = make();
    s.stats.red!.climbs = 3;
    s.stats.green!.climbs = 3;
    s.stats.green!.bites = 1;
    expect(snakesAwards(s).map((a) => [a.key, a.colors])).toEqual([
      ['climbs', ['red', 'green']],
      ['bites', ['green']],
    ]);
  });
});

it('bots play every kind of game to the end', () => {
  for (const rules of [{}, { surprises: true }, { freshBoard: true, surprises: true, bumps: true, pickDie: true }]) {
    for (let i = 1; i <= 25; i++) {
      const rng = seededRng(i);
      const s = createSnakes({ id: 'x', lobbyId: 'l', seats: (['red', 'green', 'yellow', 'blue'] as Color[]).map((c) => seat(c, null, 'bot')), rules, rng });
      let n = 0;
      while (!s.finished && n++ < 5000) {
        applySnakes(s, snakesActor(s), chooseSnakes(s), rng);
        expect(Object.values(s.pos).every((p) => p! >= 0 && p! <= 100)).toBe(true);
      }
      expect(s.finished).toBe(true);
      expect([...s.ranks].sort()).toEqual(['blue', 'green', 'red', 'yellow']);
    }
  }
});
