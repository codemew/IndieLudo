import { outcomeOf, snakesActor, type SnakesAction, type SnakesState } from '../shared/snakes.js';

// Business is played by the same careful player who gives the hints on the phones.
export { chooseBusiness } from '../shared/businessMind.js';

/** Snakes & Ladders: with two dice, the one that ends up highest (a six also rolls again; a third six loses the turn). */
export function chooseSnakes(s: SnakesState): SnakesAction {
  if (s.turn.phase === 'rolling') return { act: 'roll' };
  const me = snakesActor(s);
  const worth = (die: number) => {
    if (die === 6 && s.turn.sixes >= 2) return -1;
    return outcomeOf(s, me, die) + (die === 6 ? 3.5 : 0) + (s.boxes.includes((s.pos[me] ?? 0) + die) ? 1.5 : 0);
  };
  const [a, b] = s.turn.dice.map(worth);
  return { act: 'pick', index: b > a ? 1 : 0 };
}
