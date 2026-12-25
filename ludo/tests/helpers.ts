import type { Seat } from '../src/shared/types.js';
import { createGameState } from '../src/shared/rules.js';
import type { Color, GameState } from '../src/shared/types.js';

export function seat(color: Color, userId: number | null = null, controller: Seat['controller'] = 'human'): Omit<Seat, 'timeouts'> {
  return { color, userId, username: color, controller, connected: true };
}

/** A game with the given colours, red (or the first colour) to move. */
export function game(colors: Color[] = ['red', 'yellow'], firstSeat = 0): GameState {
  return createGameState({ id: 'g1', lobbyId: 'l1', seats: colors.map((c, i) => seat(c, i + 1)), firstSeat, now: 0 });
}

/** Puts the current player straight into the moving phase with the given dice. */
export function withQueue(state: GameState, queue: number[]): GameState {
  state.turn.phase = 'moving';
  state.turn.queue = [...queue];
  return state;
}

/** Returns a dice function that plays back the given values, then throws. */
export function scriptedDice(values: number[]): () => number {
  const queue = [...values];
  return () => {
    const v = queue.shift();
    if (v === undefined) throw new Error('scripted dice exhausted');
    return v;
  };
}

/** An Rng (shared/games.ts) that plays back dice and picks; without a pick left it takes the lowest. */
export function scriptedRng(dice: number[], ints: number[] = []): { die: () => number; int: (min: number, max: number) => number; dice: number[]; ints: number[] } {
  return {
    dice,
    ints,
    die: () => {
      const v = dice.shift();
      if (v === undefined) throw new Error('scripted dice exhausted');
      return v;
    },
    int: (min, max) => Math.min(max - 1, Math.max(min, ints.shift() ?? min)),
  };
}

/** Repeatable pseudo-random numbers, for simulations. */
export function seededRng(seed: number): { die: () => number; int: (min: number, max: number) => number } {
  let s = seed;
  const next = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  return { die: () => 1 + Math.floor(next() * 5.9999), int: (min, max) => min + Math.floor(next() * (max - min) * 0.99999) };
}
