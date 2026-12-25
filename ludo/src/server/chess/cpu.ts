import {
  VALUE,
  attacksFrom,
  attackersOf,
  exchange,
  fileOf,
  inCheck,
  keyOf,
  kingOf,
  legalMoves,
  loosePieces,
  moveFrom,
  other,
  piecesOf,
  play,
  playLine,
  rankOf,
  roleOf,
  START_FEN,
  toFen,
  uciOf,
  type Move,
  type Pos,
  type Side,
} from '../../shared/chess/rules.js';
import { styleOf, type StyleId, type Taste } from '../../shared/chess/styles.js';
import type { Trap } from '../../shared/chess/traps.js';
import type { OpeningBook } from './book.js';
import type { ChessEngine, Line } from './engine.js';

/**
 * The computer's play: Stockfish's judgement, held back to a person's strength, with a taste of its
 * own. A weaker opponent looks less far ahead and picks between more moves, so it overlooks things
 * the way people do; the style decides between moves that are about as good.
 */
export interface Dials {
  /** How many half-moves it looks ahead. */
  depth: number;
  /** How far from the best move it may stray (hundredths of a pawn): each this much worse is e times less likely. */
  spread: number;
  /** How often it doesn't see the obvious at all. */
  blind: number;
  /** At the top it thinks by nodes instead. */
  nodes?: number;
  /** How many half-moves of openings it knows. */
  book: number;
}

/** Strength → how it plays, set so that it loses about as much per move as people of that rating do. */
const TABLE: readonly (readonly [number, Dials])[] = [
  [400, { depth: 1, spread: 180, blind: 0.3, book: 2 }],
  [600, { depth: 1, spread: 145, blind: 0.22, book: 3 }],
  [800, { depth: 1.3, spread: 125, blind: 0.16, book: 4 }],
  [1000, { depth: 2, spread: 98, blind: 0.1, book: 6 }],
  [1200, { depth: 2.5, spread: 78, blind: 0.06, book: 7 }],
  [1400, { depth: 3.3, spread: 60, blind: 0.03, book: 8 }],
  [1600, { depth: 4.3, spread: 45, blind: 0.012, book: 10 }],
  [1800, { depth: 5.5, spread: 32, blind: 0, book: 12 }],
  [2000, { depth: 7, spread: 21, blind: 0, book: 14 }],
  [2200, { depth: 9, spread: 12, blind: 0, book: 16 }],
  [2400, { depth: 12, spread: 5, blind: 0, book: 18 }],
  [2600, { depth: 15, spread: 1.5, blind: 0, book: 20 }],
  [2800, { depth: 22, spread: 0.1, blind: 0, nodes: 1_500_000, book: 24 }],
];

export function dialsFor(strength: number): Dials {
  const i = TABLE.findIndex(([s]) => strength <= s);
  if (i === 0) return TABLE[0][1];
  if (i < 0) return TABLE.at(-1)![1];
  const [a, x] = TABLE[i - 1];
  const [b, y] = TABLE[i];
  const t = (strength - a) / (b - a);
  const mix = (k: 'depth' | 'spread' | 'blind' | 'book') => x[k] + (y[k] - x[k]) * t;
  return { depth: mix('depth'), spread: mix('spread'), blind: mix('blind'), book: Math.round(mix('book')), ...(y.nodes && t === 1 && { nodes: y.nodes }) };
}

const near = (a: number, b: number): number => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));
const forward = (s: number, side: Side): number => (side === 'w' ? rankOf(s) + 1 : 8 - rankOf(s));

/** How much a style likes a move, in hundredths of a pawn. */
export function likes(p: Pos, m: Move, taste: Taste): number {
  const me = p.turn;
  const foe = other(me);
  const after = play(p, m);
  const role = roleOf(m.piece);
  let n = 0;
  if (taste.attack) {
    const k = kingOf(p.board, foe);
    const aimed = (b: Pos) => piecesOf(b.board, me).filter((x) => x.role !== 'k' && x.role !== 'p' && attacksFrom(b.board, x.s).some((s) => near(s, k) <= 1)).length;
    let a = 14 * (aimed(after) - aimed(p)) + 4 * (near(m.from, k) - near(m.to, k));
    if (inCheck(after)) a += 12;
    // Pawns run at a king that isn't on their own king's side.
    if (role === 'p' && Math.abs(fileOf(m.to) - fileOf(k)) <= 1 && Math.abs(fileOf(kingOf(p.board, me)) - fileOf(k)) >= 3) a += 16;
    n += taste.attack * a;
  }
  const given = exchange(after.board, m.to, foe) - (m.capture ? VALUE[roleOf(m.capture)] : 0);
  if (taste.sacrifice && given > 0) n += taste.sacrifice * Math.min(70, 24 * given);
  if (taste.trade && m.capture && role !== 'p' && Math.abs(VALUE[roleOf(m.capture)] - VALUE[role]) <= 1 && attackersOf(p.board, m.to, foe).length) n += taste.trade * 26;
  if (taste.solid) {
    const loose = loosePieces(after, me).length;
    const k = kingOf(p.board, me);
    const wall = role === 'p' && near(m.from, k) <= 1 && forward(k, me) === 1 ? 1 : 0;
    n += taste.solid * (8 - 22 * loose - 24 * wall + (m.castle ? 26 : 0));
  }
  if (taste.space) n += taste.space * (role === 'p' && forward(m.to, me) >= 4 ? 16 + 4 * forward(m.to, me) - 16 : role === 'n' && forward(m.to, me) >= 5 ? 16 : 0);
  if (taste.queen && role === 'q' && p.full <= 8) n += taste.queen * 40;
  if (taste.quiet && !m.capture && !inCheck(after)) n += taste.quiet * 14;
  return n;
}

export interface CpuOptions {
  style: StyleId;
  strength: number;
  /** Heading for this trap, if the player goes along. */
  trap?: Trap;
  /** 0 to 1; injectable for the tests. */
  random?: () => number;
}

export interface CpuMove {
  uci: string;
  why: 'book' | 'trap' | 'search' | 'only';
}

/** Where a trap's line goes from each of its positions, the punishment included. */
export function trapPath(t: Trap): Map<string, string> {
  const out = new Map<string, string>();
  const add = (start: Pos, line: string) => {
    const { before, moves } = playLine(start, line);
    before.forEach((q, i) => q.turn === t.by && out.set(keyOf(q), uciOf(moves[i])));
  };
  const start = playLine(START_FEN, t.line);
  add(playLine(START_FEN, '').end, t.line);
  for (const b of t.bait) add(playLine(start.end, b.move).end, b.then);
  return out;
}

/** The computer's move. */
export async function chooseMove(p: Pos, plies: number, engine: Pick<ChessEngine, 'search'>, book: OpeningBook, o: CpuOptions): Promise<CpuMove | null> {
  const random = o.random ?? Math.random;
  const all = legalMoves(p);
  if (!all.length) return null;
  if (all.length === 1) return { uci: uciOf(all[0]), why: 'only' };
  const style = styleOf(o.style);
  const dials = dialsFor(o.strength);
  const key = keyOf(p);
  const pick = <T>(list: readonly { item: T; weight: number }[]): T => {
    let r = random() * list.reduce((n, x) => n + x.weight, 0);
    for (const x of list) if ((r -= x.weight) <= 0) return x.item;
    return list[list.length - 1].item;
  };

  if (o.trap) {
    const next = trapPath(o.trap).get(key);
    if (next && moveFrom(p, next)) return { uci: next, why: 'trap' };
  }
  if (plies < dials.book) {
    const own = p.turn === 'w' ? style.book.white : p.board[28] === 'P' ? style.book.e4 : p.board[27] === 'P' ? style.book.d4 : undefined;
    // Its own openings first; off those, whatever theory says.
    for (const list of own ? [own, undefined] : [undefined]) {
      const moves = await sound(p, book.moves(key, list), o.strength, style.taste.sacrifice || style.taste.tricks ? 110 : 50, engine);
      // The main roads much more often than the side streets.
      if (moves.length) return { uci: pick(moves.map((m) => ({ item: m.uci, weight: m.lines ** 1.4 }))), why: 'book' };
    }
  }

  const deep = Math.floor(dials.depth) + (random() < dials.depth % 1 ? 1 : 0);
  // A weak player has every move in mind, a strong one only a few good ones.
  const lines = await engine.search(toFen(p), { lines: o.strength >= 2700 ? 1 : o.strength >= 2300 ? 4 : o.strength >= 1700 ? 10 : 40, depth: Math.max(1, deep), nodes: dials.nodes ?? 600_000, ms: 4000 });
  if (!lines.length) return { uci: uciOf(all[Math.floor(random() * all.length)]), why: 'search' };
  const best = lines[0].cp;
  let options = lines.flatMap((l) => {
    const m = moveFrom(p, l.pv[0]);
    return m ? [{ l, m, cp: Math.max(-2500, Math.min(2500, l.cp)) }] : [];
  });
  // Now and then it simply doesn't see something: the best move doesn't cross its mind.
  if (options.length > 3 && random() < dials.blind) options = options.slice(1 + Math.floor(random() * 2));
  const warmth = o.strength >= 2700 ? 0 : o.strength >= 2200 ? 0.5 : 1;
  const scored = options.map((x) => ({ ...x, u: x.cp + warmth * likes(p, x.m, style.taste) }));
  if (style.taste.tricks && o.strength < 2700) await addTricks(p, scored, style.taste.tricks, engine, o.strength);
  const top = Math.max(...scored.map((x) => x.u));
  // Nobody plays into a mate they can see, or throws a won game away for style.
  const sane = scored.filter((x) => (Math.abs(best) > 90_000 ? x.l.cp >= best - 50 : x.l.cp > -90_000) || x.u === top);
  const chosen = pick(sane.map((x) => ({ item: x, weight: Math.exp(-Math.min(700, (top - x.u) / Math.max(0.05, dials.spread))) })));
  return { uci: uciOf(chosen.m), why: 'search' };
}

/** Theory knows many bad ideas by name. Whoever is good enough to know better leaves them out. */
async function sound(p: Pos, moves: { uci: string; lines: number }[], strength: number, tolerance: number, engine: Pick<ChessEngine, 'search'>): Promise<typeof moves> {
  if (strength < 1100 || moves.length < 2) return moves;
  const lines = await engine.search(toFen(p), { lines: moves.length, depth: 9, nodes: 150_000, ms: 1500, only: moves.map((m) => m.uci) });
  const good = new Set(lines.filter((l) => l.cp >= lines[0].cp - tolerance).map((l) => l.pv[0]));
  return good.size ? moves.filter((m) => good.has(m.uci)) : moves;
}

/** A trickster looks at the best few of its moves again: after which of them do most answers lose? */
async function addTricks(p: Pos, scored: { m: Move; u: number; l: Line }[], taste: number, engine: Pick<ChessEngine, 'search'>, strength: number): Promise<void> {
  const top = [...scored].sort((a, b) => b.u - a.u).slice(0, 4);
  await Promise.all(
    top.map(async (x) => {
      const after = play(p, x.m);
      const answers = await engine.search(toFen(after), { lines: 12, depth: strength < 1400 ? 5 : 7, nodes: 60_000, ms: 800 });
      if (answers.length < 4) return;
      const wrong = answers.filter((a) => answers[0].cp - a.cp > 120).length / answers.length;
      x.u += taste * 45 * wrong;
    }),
  );
}
