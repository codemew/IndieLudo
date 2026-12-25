import { describe, expect, it } from 'vitest';
import { chooseMove } from '../src/server/bot.js';
import { absoluteSquare, boardOf } from '../src/shared/board.js';
import { portalExit, portalSpots, randomPortals, twinOf } from '../src/shared/portals.js';
import { eventsFor } from '../src/shared/powers.js';
import { applyMove, createGameState, legalMoves } from '../src/shared/rules.js';
import { threatenedTokens } from '../src/shared/threats.js';
import type { Color, GameState } from '../src/shared/types.js';
import { seat, seededRng, withQueue } from './helpers.js';

/** Red (start 0) and yellow (start 26), with a portal joining squares 5 and 20. */
const make = (portals: [number, number][] = [[5, 20]]): GameState => createGameState({ id: 'g', lobbyId: 'l', seats: (['red', 'yellow'] as Color[]).map((c, i) => seat(c, i + 1)), portals, now: 0 });

describe('placing portals', () => {
  it('pairs on every board: never on a safe square, a home turn or just before a start, and well apart', () => {
    for (const n of [4, 5, 6] as const) {
      const b = boardOf(n);
      const spots = new Set(portalSpots(b));
      expect([...b.safe].some((s) => spots.has(s))).toBe(false);
      expect(spots.has(b.last)).toBe(false);
      expect(spots.has(b.last + 1)).toBe(false);
      for (let i = 1; i <= 50; i++) {
        const pairs = randomPortals(b, seededRng(i).int);
        expect(pairs).toHaveLength(n === 6 ? 3 : 2);
        const all = pairs.flat();
        expect(all.every((s) => spots.has(s))).toBe(true);
        for (const [a, z] of pairs) expect(Math.min(Math.abs(a - z), b.trackLength - Math.abs(a - z))).toBeGreaterThanOrEqual(10);
        for (const x of all) for (const y of all) if (x !== y) expect(Math.min(Math.abs(x - y), b.trackLength - Math.abs(x - y))).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('each square knows its twin', () => {
    const s = make();
    expect([twinOf(s, 5), twinOf(s, 20), twinOf(s, 6), twinOf({}, 5)]).toEqual([20, 5, null, null]);
  });
});

describe('going through one', () => {
  it('a move that ends on a portal comes out at its twin; passing over it does nothing', () => {
    const s = withQueue(make(), [3]);
    s.tokens.red = [2, -1, -1, -1];
    expect(legalMoves(s)).toEqual([{ dieIndex: 0, die: 3, tokenId: 0, from: 2, to: 20, portal: 5, captures: [] }]);
    expect(applyMove(s, 0, 0)[0]).toMatchObject({ type: 'move', from: 2, to: 20, portal: 5 });
    expect(s.tokens.red[0]).toBe(20);
    const over = withQueue(make(), [4]);
    over.tokens.red = [2, -1, -1, -1];
    expect(legalMoves(over)[0]).toMatchObject({ to: 6 });
    expect(legalMoves(over)[0].portal).toBeUndefined();
  });

  it('back the other way too, and in whichever colour’s own terms', () => {
    const b = boardOf(4);
    const s = make();
    expect(portalExit(s, 'red', 20, b)).toBe(5);
    // Square 5 is 31 on from yellow's start at 26, square 20 is 46.
    expect(portalExit(s, 'yellow', 31, b)).toBe(46);
    expect(portalExit(s, 'yellow', 46, b)).toBe(31);
    expect(portalExit(s, 'red', 53, b)).toBeNull(); // the home column
    expect(portalExit({}, 'red', 5, b)).toBeNull();
  });

  it('stays on its second lap', () => {
    const b = boardOf(4);
    const second = 58 + 5;
    expect(absoluteSquare('red', second, b)).toBe(5);
    const out = portalExit(make(), 'red', second, b)!;
    expect(absoluteSquare('red', out, b)).toBe(20);
    expect(out).toBeGreaterThan(b.home);
  });

  it('captures where it comes out, not where it went in', () => {
    const s = withQueue(make(), [3]);
    s.tokens.red = [2, -1, -1, -1];
    s.tokens.yellow = [46, 31, -1, -1]; // on square 20 and on square 5
    expect(legalMoves(s)[0].captures).toEqual([{ color: 'yellow', tokenId: 0 }]);
    applyMove(s, 0, 0);
    expect(s.tokens.yellow).toEqual([-1, 31, -1, -1]);
  });

  it('a token standing on one is in danger from the far side only', () => {
    const s = make();
    s.tokens.red = [2, -1, -1, -1];
    s.tokens.yellow = [46, -1, -1, -1]; // square 20, reached through square 5
    expect([...threatenedTokens(s)]).toEqual(['yellow:0']);
    s.tokens.red = [17, -1, -1, -1]; // three behind square 20: it would be carried off to 5
    expect([...threatenedTokens(s)]).toEqual([]);
  });

  it('a cloaked token gives nothing away', () => {
    const s = withQueue(make(), [3]);
    s.powerUps = true;
    s.powers = { red: ['cloak', null, null, null] };
    s.tokens.red = [2, -1, -1, -1];
    const ev = applyMove(s, 0, 0);
    expect(eventsFor(s, ev, 'yellow')[0]).toEqual({ type: 'ghost', color: 'red' });
    expect(eventsFor(s, ev, 'red')[0]).toMatchObject({ portal: 5 });
  });

  it('bots take a shortcut and avoid a long way back', () => {
    const s = withQueue(make(), [3]);
    s.tokens.red = [2, 9, -1, -1];
    expect(chooseMove(s)).toMatchObject({ tokenId: 0, to: 20 });
    s.tokens.red = [17, 9, -1, -1];
    expect(chooseMove(s)).toMatchObject({ tokenId: 1 });
  });
});
