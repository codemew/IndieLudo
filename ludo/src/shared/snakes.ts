import { RuleError } from './rules.js';
import { bestOf, isOut, shuffle, type Rng, type TableAward, type TableBase } from './games.js';
import type { Color, Seat } from './types.js';

/**
 * Snakes & Ladders: pure rules, like rules.ts for Ludo. Functions change the state they are given and
 * return what happened, for the phones to animate. Squares go 1 to 100; 0 is beside the board,
 * where everyone starts.
 */

export const LAST_SQUARE = 100;
/** A jump: where it starts and where it ends. A snake goes down, a ladder up. */
export type Jump = readonly [from: number, to: number];

/**
 * What a surprise box can hold (an optional rule). Nobody knows until someone lands on it.
 * - rocket: up 10 squares. - banana: slip back 4. - antidote: the next snake doesn't bite.
 * - swap: change places with the player just ahead (the leader: with the one just behind).
 * - freeze: the rival furthest ahead misses a turn. - again: roll again.
 */
export type Surprise = 'rocket' | 'banana' | 'antidote' | 'swap' | 'freeze' | 'again';
export const SURPRISES: readonly Surprise[] = ['rocket', 'banana', 'antidote', 'swap', 'freeze', 'again'];
export const ROCKET_SQUARES = 10;
export const BANANA_SQUARES = 4;
/** How far a bumped player is knocked back (an optional rule): one row of the board. */
export const BUMP_SQUARES = 10;
/** Surprise boxes on the board at once. */
export const BOXES = 7;

export interface SnakesStats {
  rolls: number[];
  climbs: number;
  bites: number;
  /** Squares lost to snakes, bananas and bumps. */
  fallen: number;
  bumps: number;
  surprises: number;
}

export interface SnakesRules {
  /** A freshly made board each game instead of the classic one. */
  freshBoard?: boolean;
  /** Surprise boxes on the board. */
  surprises?: boolean;
  /** Landing on someone knocks them back a row. */
  bumps?: boolean;
  /** Roll two dice and choose which one to use. */
  pickDie?: boolean;
}

export interface SnakesState extends TableBase {
  kind: 'snakes';
  rules: SnakesRules;
  snakes: Jump[];
  ladders: Jump[];
  /** Squares with a surprise box on them. */
  boxes: number[];
  pos: Partial<Record<Color, number>>;
  /** Snake antidotes each player holds. */
  antidotes: Partial<Record<Color, number>>;
  /** Players who miss their next turn. */
  frozen: Color[];
  turn: {
    seat: number;
    phase: 'rolling' | 'picking';
    /** The dice waiting to be chosen from (pickDie). */
    dice: number[];
    /** Sixes in a row this turn; a third loses the turn. */
    sixes: number;
  };
  stats: Partial<Record<Color, SnakesStats>>;
}

export type SnakesEvent =
  | { type: 'roll'; color: Color; dice: number[] }
  /** `steps`: the die used. A move past 100 bounces back off it. */
  | { type: 'move'; color: Color; from: number; to: number; steps: number }
  | { type: 'ladder' | 'snake'; color: Color; from: number; to: number }
  /** The antidote saved them from this snake. */
  | { type: 'antidote'; color: Color; square: number }
  | { type: 'surprise'; color: Color; square: number; surprise: Surprise; target?: Color }
  /** Carried by a rocket, a banana or a swap. */
  | { type: 'shift'; color: Color; from: number; to: number; by: 'rocket' | 'banana' | 'swap' }
  | { type: 'bump'; color: Color; victim: Color; from: number; to: number }
  | { type: 'skip'; color: Color }
  | { type: 'again'; color: Color }
  | { type: 'penalty'; color: Color }
  | { type: 'box'; square: number }
  | { type: 'surrender'; color: Color }
  | { type: 'rank'; color: Color; rank: number }
  | { type: 'turn'; color: Color }
  | { type: 'gameOver'; ranks: Color[] };

/** The board everyone remembers. */
export const CLASSIC_LADDERS: readonly Jump[] = [[2, 38], [7, 14], [8, 31], [15, 26], [21, 42], [28, 84], [36, 44], [51, 67], [71, 91], [78, 98]];
export const CLASSIC_SNAKES: readonly Jump[] = [[16, 6], [46, 25], [49, 11], [62, 19], [64, 60], [74, 53], [89, 68], [92, 73], [95, 75], [99, 80]];

const rowOf = (n: number): number => Math.floor((n - 1) / 10);
/** Column 0 to 9 from the left: the numbers run back and forth, row by row from the bottom. */
export const colOf = (n: number): number => (rowOf(n) % 2 === 0 ? (n - 1) % 10 : 9 - ((n - 1) % 10));

/**
 * A square's place on the board, in squares from the top left. 0 (beside the board) sits below
 * the first square.
 */
export function squareAt(n: number): readonly [col: number, row: number] {
  return n <= 0 ? [0, 10] : [colOf(n), 9 - rowOf(n)];
}

/** Every square a move passes, bouncing back off 100. */
export function stepsOf(from: number, die: number): number[] {
  return Array.from({ length: die }, (_, i) => {
    const n = from + i + 1;
    return n <= LAST_SQUARE ? n : 2 * LAST_SQUARE - n;
  });
}

/** How much two snakes or ladders get in each other's way: whether they cross, and ends that lie on the other one. */
function inTheWay(one: Jump, two: Jump): number {
  const [a, b, c, d] = [...one, ...two].map(squareAt);
  type P = typeof a;
  const side = (p: P, q: P, x: P) => (q[0] - p[0]) * (x[1] - p[1]) - (q[1] - p[1]) * (x[0] - p[0]);
  const off = (p: P, q: P, x: P) => {
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    const t = Math.max(0, Math.min(1, ((x[0] - p[0]) * dx + (x[1] - p[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x[0] - p[0] - dx * t, x[1] - p[1] - dy * t);
  };
  const cross = side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  return (cross ? 2 : 0) + [off(a, b, c), off(a, b, d), off(c, d, a), off(c, d, b)].filter((x) => x < 0.7).length;
}
/** How hard a board is to read. */
export const tangle = (jumps: readonly Jump[]): number => jumps.reduce((n, j, i) => n + jumps.slice(i + 1).reduce((m, k) => m + inTheWay(j, k), 0), 0);

/** Places tried for each snake and ladder of a new board; the one least in the way of the others is taken. */
const TRIES = 14;

/**
 * A new board: eight snakes and eight ladders spread over the rows, laid so that they cross as
 * little as possible, no two sharing an end, none on 1 or 100, and always a snake near the top to
 * keep the leader honest.
 */
export function freshBoard(rng: Rng): { snakes: Jump[]; ladders: Jump[] } {
  const used = new Set<number>([1, LAST_SQUARE]);
  const pick = (lo: number, hi: number): number => {
    const free = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((n) => !used.has(n));
    return free[rng.int(0, free.length)];
  };
  const placed: Jump[] = [];
  /** A jump from somewhere in one row to somewhere in another (each: its lowest and highest number). */
  const lay = (from: readonly [number, number], to: readonly [number, number]): Jump => {
    const options = Array.from({ length: TRIES }, (): Jump => [pick(...from), pick(...to)]);
    const cost = (j: Jump) => placed.reduce((n, k) => n + inTheWay(j, k), 0);
    const best = options.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    placed.push(best);
    used.add(best[0]).add(best[1]);
    return best;
  };
  const row = (r: number): [number, number] => [Math.max(2, r * 10 + 1), Math.min(r * 10 + 10, LAST_SQUARE - 1)];
  // The long ones first, while there is room; then a few middling and some short ones of each.
  const ladders: Jump[] = [];
  const snakes: Jump[] = [];
  const climbs = [[0, 5], [7, 2], [1, 2], [2, 1], [3, 3], [4, 2], [5, 1], [6, 2]];
  const drops = [[9, 6], [8, 2], [7, 1], [6, 4], [5, 2], [4, 1], [3, 2], [2, 1]];
  climbs.forEach(([foot, up], i) => {
    ladders.push(lay(row(foot), row(foot + up)));
    const [head, down] = drops[i];
    snakes.push(lay(row(head), row(head - down)));
  });
  const byFrom = (a: Jump, b: Jump) => a[0] - b[0];
  return { snakes: snakes.sort(byFrom), ladders: ladders.sort(byFrom) };
}

/** Squares a surprise box may stand on: no snake or ladder end, no box yet, not the first or last few. */
function boxSpots(s: Pick<SnakesState, 'snakes' | 'ladders' | 'boxes'>): number[] {
  const busy = new Set([...s.snakes.flat(), ...s.ladders.flat(), ...s.boxes]);
  return Array.from({ length: 90 }, (_, i) => i + 5).filter((n) => !busy.has(n));
}

export function createSnakes(opts: { id: string; lobbyId: string; seats: Omit<Seat, 'timeouts'>[]; rules?: SnakesRules; rng: Rng; now?: number }): SnakesState {
  if (opts.seats.length < 2) throw new RuleError('BAD_SEAT_COUNT');
  const rules = opts.rules ?? {};
  const board = rules.freshBoard ? freshBoard(opts.rng) : { snakes: [...CLASSIC_SNAKES], ladders: [...CLASSIC_LADDERS] };
  const seats = opts.seats.map((s) => ({ ...s, timeouts: 0 }));
  const s: SnakesState = {
    kind: 'snakes',
    id: opts.id,
    lobbyId: opts.lobbyId,
    version: 1,
    seats,
    ranks: [],
    finished: false,
    createdAt: opts.now ?? Date.now(),
    deadline: 0,
    auto: false,
    rules,
    ...board,
    boxes: [],
    pos: Object.fromEntries(seats.map((x) => [x.color, 0])),
    antidotes: {},
    frozen: [],
    turn: { seat: opts.rng.int(0, seats.length), phase: 'rolling', dice: [], sixes: 0 },
    stats: Object.fromEntries(seats.map((x) => [x.color, { rolls: [0, 0, 0, 0, 0, 0], climbs: 0, bites: 0, fallen: 0, bumps: 0, surprises: 0 }])),
  };
  if (rules.surprises) s.boxes = shuffle(boxSpots(s), opts.rng).slice(0, BOXES).sort((a, b) => a - b);
  return s;
}

export type SnakesAction = { act: 'roll' } | { act: 'pick'; index: number };

/** Whose turn it is. */
export const snakesActor = (s: SnakesState): Color => s.seats[s.turn.seat].color;

/** Where a die would take a player in the end: along the board, then up a ladder or down a snake. */
export function outcomeOf(s: SnakesState, color: Color, die: number): number {
  const at = stepsOf(s.pos[color] ?? 0, die).at(-1)!;
  const ladder = s.ladders.find((l) => l[0] === at);
  if (ladder) return ladder[1];
  const snake = s.snakes.find((l) => l[0] === at);
  return snake && !s.antidotes[color] ? snake[1] : at;
}

export function applySnakes(s: SnakesState, color: Color, action: SnakesAction, rng: Rng): SnakesEvent[] {
  if (s.finished) throw new RuleError('GAME_OVER');
  if (snakesActor(s) !== color) throw new RuleError('NOT_YOUR_TURN');
  const ev: SnakesEvent[] = [];
  const stats = s.stats[color]!;
  if (action.act === 'roll') {
    if (s.turn.phase !== 'rolling') throw new RuleError('WRONG_PHASE');
    const dice = s.rules.pickDie ? [rng.die(), rng.die()] : [rng.die()];
    for (const d of dice) stats.rolls[d - 1]++;
    ev.push({ type: 'roll', color, dice });
    // Two of a kind leave nothing to choose.
    if (dice.length > 1 && dice[0] !== dice[1]) {
      s.turn.phase = 'picking';
      s.turn.dice = dice;
      return ev;
    }
    return play(s, color, dice[0], rng, ev);
  }
  if (action.act === 'pick') {
    if (s.turn.phase !== 'picking') throw new RuleError('WRONG_PHASE');
    const die = s.turn.dice[action.index];
    if (!die) throw new RuleError('ILLEGAL_MOVE');
    return play(s, color, die, rng, ev);
  }
  throw new RuleError('ILLEGAL_MOVE');
}

function play(s: SnakesState, color: Color, die: number, rng: Rng, ev: SnakesEvent[]): SnakesEvent[] {
  const stats = s.stats[color]!;
  s.turn.phase = 'rolling';
  s.turn.dice = [];
  if (die === 6 && ++s.turn.sixes >= 3) {
    ev.push({ type: 'penalty', color });
    return nextTurn(s, rng, ev);
  }
  const from = s.pos[color]!;
  let at = stepsOf(from, die).at(-1)!;
  ev.push({ type: 'move', color, from, to: at, steps: die });
  let again = die === 6;

  const shift = (who: Color, to: number, by: 'rocket' | 'banana' | 'swap') => {
    const was = s.pos[who]!;
    if (to < was && by === 'banana') s.stats[who]!.fallen += was - to;
    s.pos[who] = to;
    ev.push({ type: 'shift', color: who, from: was, to, by });
  };

  s.pos[color] = at;
  if (s.boxes.includes(at)) {
    s.boxes = s.boxes.filter((b) => b !== at);
    stats.surprises++;
    const square = at;
    const kind = SURPRISES[rng.int(0, SURPRISES.length)];
    const rivals = s.seats.map((x) => x.color).filter((c) => c !== color && !isOut(s, c));
    const byLead = [...rivals].sort((a, b) => s.pos[b]! - s.pos[a]!);
    if (kind === 'rocket') {
      ev.push({ type: 'surprise', color, square, surprise: kind });
      shift(color, Math.min(LAST_SQUARE, at + ROCKET_SQUARES), 'rocket');
    } else if (kind === 'banana') {
      ev.push({ type: 'surprise', color, square, surprise: kind });
      shift(color, Math.max(1, at - BANANA_SQUARES), 'banana');
    } else if (kind === 'antidote') {
      s.antidotes[color] = (s.antidotes[color] ?? 0) + 1;
      ev.push({ type: 'surprise', color, square, surprise: kind });
    } else if (kind === 'freeze') {
      const target = byLead[0];
      if (!s.frozen.includes(target)) s.frozen.push(target);
      ev.push({ type: 'surprise', color, square, surprise: kind, target });
    } else if (kind === 'swap') {
      // The nearest one ahead; for the leader the nearest behind (who is on the board).
      const target = [...byLead].reverse().find((c) => s.pos[c]! > at) ?? byLead.find((c) => s.pos[c]! > 0) ?? byLead[0];
      ev.push({ type: 'surprise', color, square, surprise: kind, target });
      const theirs = s.pos[target]!;
      shift(target, at, 'swap');
      shift(color, Math.max(1, theirs), 'swap');
    } else {
      again = true;
      ev.push({ type: 'surprise', color, square, surprise: kind });
    }
    at = s.pos[color]!;
    // A new box somewhere else, so there is always something to hope for.
    const spots = boxSpots(s).filter((n) => n !== square && !Object.values(s.pos).includes(n));
    if (spots.length) {
      const box = spots[rng.int(0, spots.length)];
      s.boxes = [...s.boxes, box].sort((a, b) => a - b);
      ev.push({ type: 'box', square: box });
    }
  }

  const ladder = s.ladders.find((l) => l[0] === at);
  const snake = s.snakes.find((l) => l[0] === at);
  if (ladder) {
    stats.climbs++;
    s.pos[color] = at = ladder[1];
    ev.push({ type: 'ladder', color, from: ladder[0], to: at });
  } else if (snake && s.antidotes[color]) {
    s.antidotes[color]!--;
    ev.push({ type: 'antidote', color, square: at });
  } else if (snake) {
    stats.bites++;
    stats.fallen += snake[0] - snake[1];
    s.pos[color] = at = snake[1];
    ev.push({ type: 'snake', color, from: snake[0], to: at });
  }

  if (s.rules.bumps && at < LAST_SQUARE) {
    for (const seat of s.seats) {
      const victim = seat.color;
      if (victim === color || isOut(s, victim) || s.pos[victim] !== at) continue;
      const to = Math.max(0, at - BUMP_SQUARES);
      s.pos[victim] = to;
      stats.bumps++;
      s.stats[victim]!.fallen += at - to;
      ev.push({ type: 'bump', color, victim, from: at, to });
    }
  }

  if (at === LAST_SQUARE) {
    s.ranks.push(color);
    ev.push({ type: 'rank', color, rank: s.ranks.length });
    if (s.seats.filter((x) => !isOut(s, x.color)).length <= 1) return endSnakes(s, ev);
    return nextTurn(s, rng, ev);
  }
  if (again) {
    ev.push({ type: 'again', color });
    return ev;
  }
  return nextTurn(s, rng, ev);
}

/** Passes the turn on; a frozen player's turn is skipped (once), and never everyone's. */
function nextTurn(s: SnakesState, _rng: Rng, ev: SnakesEvent[]): SnakesEvent[] {
  s.turn = { ...s.turn, phase: 'rolling', dice: [], sixes: 0 };
  const n = s.seats.length;
  for (let guard = 0; guard < 3 * n; guard++) {
    s.turn.seat = (s.turn.seat + 1) % n;
    const c = snakesActor(s);
    if (isOut(s, c)) continue;
    if (s.frozen.includes(c)) {
      s.frozen = s.frozen.filter((x) => x !== c);
      ev.push({ type: 'skip', color: c });
      continue;
    }
    break;
  }
  ev.push({ type: 'turn', color: snakesActor(s) });
  return ev;
}

/** Whoever is still climbing takes the next places by how far they got, then those who gave up. */
function endSnakes(s: SnakesState, ev: SnakesEvent[]): SnakesEvent[] {
  const rest = s.seats.map((x) => x.color).filter((c) => !isOut(s, c)).sort((a, b) => s.pos[b]! - s.pos[a]!);
  for (const c of [...rest, ...[...(s.surrendered ?? [])].reverse()]) {
    s.ranks.push(c);
    ev.push({ type: 'rank', color: c, rank: s.ranks.length });
  }
  s.finished = true;
  ev.push({ type: 'gameOver', ranks: [...s.ranks] });
  return ev;
}

export function surrenderSnakes(s: SnakesState, color: Color, rng: Rng): SnakesEvent[] {
  if (s.finished) throw new RuleError('GAME_OVER');
  if (!s.seats.some((x) => x.color === color)) throw new RuleError('NOT_SEATED');
  if (isOut(s, color)) throw new RuleError('ALREADY_OUT');
  const mine = snakesActor(s) === color;
  s.surrendered = [...(s.surrendered ?? []), color];
  const ev: SnakesEvent[] = [{ type: 'surrender', color }];
  if (s.seats.filter((x) => !isOut(s, x.color)).length <= 1) return endSnakes(s, ev);
  return mine ? nextTurn(s, rng, ev) : ev;
}

export function snakesAwards(s: SnakesState): TableAward[] {
  return bestOf(
    s.seats.map((x) => x.color),
    (c) => s.stats[c]!,
    [
      { key: 'climbs', icon: '🪜', title: 'Best climber' },
      { key: 'bites', icon: '🐍', title: 'Snake magnet' },
      { key: 'fallen', icon: '🪂', title: 'Longest falls' },
      { key: 'bumps', icon: '👊', title: 'Biggest bully' },
      { key: 'surprises', icon: '🎁', title: 'Box opener' },
    ],
  );
}
