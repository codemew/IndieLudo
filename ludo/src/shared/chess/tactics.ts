import { VALUE, attackersOf, attacksFrom, exchange, fileOf, inCheck, kingOf, legalMoves, other, pieceOf, pinnedBy, play, rankOf, raysOf, roleOf, sideOf, type Move, type Piece, type Pos, type Role, type Side, type Square } from './rules.js';

/**
 * Putting a name to what a line of moves does. The engine finds the moves; this says whether they
 * are a fork, a pin, a loose piece… and which pieces are part of it, so the teacher can explain it
 * and remember what this player still has to learn. Checked against labelled puzzles
 * (tests/chess.tactics.test.ts).
 */
export type TacticId =
  | 'mate'
  | 'hanging'
  | 'count'
  | 'fork'
  | 'pin'
  | 'skewer'
  | 'discovered'
  | 'doublecheck'
  | 'defender'
  | 'deflection'
  | 'decoy'
  | 'trapped'
  | 'between'
  | 'promotion';

export type MatePattern = 'backrank' | 'smothered' | 'support' | 'battery';

export interface OnBoard {
  role: Role;
  s: Square;
}

export interface Tactic {
  id: TacticId;
  /** Which move of the line does it (0: the first). */
  ply: number;
  /** The piece that does it, where it stands then. */
  by: OnBoard;
  /** What it is aimed at: both prongs of a fork, the pinned piece and what is behind it… */
  targets: OnBoard[];
  /** A mate: in how many moves, and its shape if it has a name. */
  mate?: number;
  pattern?: MatePattern;
}

const at = (board: readonly (Piece | null)[], s: Square): OnBoard => ({ role: roleOf(board[s]!), s });

/** The squares strictly between two on one line, or null when they aren't on one. */
export function between(a: Square, b: Square): Square[] | null {
  for (const ray of raysOf('q', a)) {
    const i = ray.indexOf(b);
    if (i >= 0) return ray.slice(0, i);
  }
  return null;
}

/** The shape of a mate, if it is one players know by name. */
export function matePattern(p: Pos): MatePattern | undefined {
  const k = kingOf(p.board, p.turn);
  const foe = other(p.turn);
  const checkers = attackersOf(p.board, k, foe);
  if (!checkers.length) return undefined;
  const by = roleOf(p.board[checkers[0]]!);
  const home = p.turn === 'w' ? 0 : 7;
  const around = attacksFrom(p.board, k);
  if (by === 'n' && around.every((s) => p.board[s] && sideOf(p.board[s]!) === p.turn)) return 'smothered';
  if (rankOf(k) === home && (by === 'r' || by === 'q') && rankOf(checkers[0]) === home) {
    const front = around.filter((s) => rankOf(s) !== home);
    // Shut in by its own pawns; one way out may be guarded instead.
    const shut = front.filter((s) => p.board[s] && sideOf(p.board[s]!) === p.turn).length;
    if (shut === front.length || shut >= 2) return 'backrank';
  }
  if (by === 'q' && around.includes(checkers[0])) return 'support';
  return undefined;
}

/** Whether `s` holds a piece of `side` that the other side wins by taking it. */
const loose = (board: readonly (Piece | null)[], s: Square, side: Side): boolean => exchange(board, s, other(side)) > 0;

/** What the piece that just landed on `s` attacks that hurts: the king, something dearer, or something loose. */
export function prongs(board: readonly (Piece | null)[], s: Square): OnBoard[] {
  const p = board[s]!;
  const side = sideOf(p);
  const mine = VALUE[roleOf(p)];
  return attacksFrom(board, s)
    .filter((t) => {
      const q = board[t];
      if (!q || sideOf(q) === side || roleOf(q) === 'p') return false;
      return roleOf(q) === 'k' || VALUE[roleOf(q)] > mine || (roleOf(q) !== roleOf(p) && !attackersOf(board, t, other(side)).length) || (roleOf(q) === roleOf(p) && !attackersOf(board, t, other(side)).length);
    })
    .map((t) => at(board, t))
    .sort((a, b) => VALUE[b.role] - VALUE[a.role]);
}

/** A piece that is attacked and has nowhere safe to go. */
export function isTrapped(p: Pos, s: Square): boolean {
  const q = p.board[s];
  if (!q || roleOf(q) === 'p' || roleOf(q) === 'k') return false;
  const side = sideOf(q);
  // In check there is something more urgent, and a pinned piece is a story of its own.
  if (!loose(p.board, s, side) || inCheck(p, side) || pinnedBy(p.board, s) !== null) return false;
  const own = p.turn === side ? p : { ...p, turn: side, ep: -1 };
  return legalMoves(own, s).every((m) => {
    // Selling itself for something as dear is a way out.
    if (m.capture && VALUE[roleOf(m.capture)] >= VALUE[roleOf(q)]) return false;
    return exchange(play(own, m).board, m.to, other(side)) > (m.capture ? VALUE[roleOf(m.capture)] : 0);
  });
}

interface Shot {
  /** The position before and after each move. */
  before: Pos[];
  after: Pos[];
  line: readonly Move[];
  side: Side;
  /** The move that led to the first position, if known. */
  last?: Move;
}

/** The later moves of the side that attacks, from ply `i` on (not included). */
const later = (x: Shot, i: number) => x.line.map((m, j) => ({ m, j })).filter(({ j }) => j > i && (j - i) % 2 === 0);

function fork(x: Shot, i: number): Tactic | null {
  const m = x.line[i];
  const { board } = x.after[i];
  if (roleOf(m.piece) === 'k') return null;
  const targets = prongs(board, m.to);
  if (targets.length < 2) return null;
  // One that can simply be taken forks nothing.
  if (attackersOf(board, m.to, other(x.side)).some((s) => !pinnedBy(board, s)) && exchange(board, m.to, other(x.side)) > 0) return null;
  const next = later(x, i);
  const pays = next.some(({ m: n }) => n.capture && n.from === m.to && targets.some((t) => t.s === n.to));
  if (next.length ? !pays : false) return null;
  return { id: 'fork', ply: i, by: at(board, m.to), targets };
}

function skewer(x: Shot, i: number): Tactic | null {
  const m = x.line[i];
  const { board } = x.after[i];
  const role = roleOf(board[m.to]!);
  const reply = x.line[i + 1];
  const hit = x.line[i + 2];
  if (!reply || !hit?.capture || hit.from !== m.to || !['b', 'r', 'q'].includes(role)) return null;
  const path = between(m.to, hit.to);
  if (!path?.includes(reply.from) || reply.to === hit.to) return null;
  const front = board[reply.from]!;
  const back = board[hit.to];
  if (!back || (VALUE[roleOf(front)] < VALUE[roleOf(back)] && roleOf(front) !== 'k')) return null;
  return { id: 'skewer', ply: i, by: at(board, m.to), targets: [at(board, reply.from), at(board, hit.to)] };
}

function discovered(x: Shot, i: number): Tactic | null {
  const m = x.line[i];
  const b0 = x.before[i].board;
  const { board } = x.after[i];
  const foe = other(x.side);
  const k = kingOf(board, foe);
  const checkers = attackersOf(board, k, x.side);
  if (checkers.length > 1) return { id: 'doublecheck', ply: i, by: at(board, m.to), targets: [at(board, k), ...checkers.filter((s) => s !== m.to).map((s) => at(board, s))] };
  const opened = (shooter: Square, target: Square) => shooter !== m.to && Boolean(between(shooter, target)?.includes(m.from)) && !attackersOf(b0, target, x.side).includes(shooter);
  if (checkers.length === 1 && !m.castle && opened(checkers[0], k)) return { id: 'discovered', ply: i, by: at(board, checkers[0]), targets: [at(board, k)] };
  for (const { m: n, j } of later(x, i)) {
    if (j > i + 2 || !n.capture || roleOf(n.capture) === 'p' || !board[n.from] || sideOf(board[n.from]!) !== x.side || !board[n.to]) continue;
    if (opened(n.from, n.to) && x.line[i + 1]?.to !== n.to) return { id: 'discovered', ply: i, by: at(board, n.from), targets: [at(board, n.to)] };
  }
  return null;
}

/** The pin that matters: a piece that can't take back or run because of what stands behind it, or one that is then won. */
function pin(x: Shot, i: number): Tactic | null {
  const m = x.line[i];
  const { board } = x.after[i];
  const foe = other(x.side);
  // It lands (or takes) where only a pinned piece "guards".
  const guards = attackersOf(board, m.to, foe);
  const frozen = guards.filter((s) => {
    const by = pinnedBy(board, s);
    // It may still move along the line of the pin.
    return by !== null && by !== m.to && !between(by, kingOf(board, foe))?.includes(m.to);
  });
  if (frozen.length) {
    const free = board.map((p, s) => (frozen.includes(s) ? null : p));
    if (exchange(board, m.to, foe) > 0 && exchange(free, m.to, foe) === 0) {
      const by = pinnedBy(board, frozen[0])!;
      return { id: 'pin', ply: i, by: at(board, by), targets: [at(board, frozen[0]), at(board, kingOf(board, foe))] };
    }
  }
  // A new pin, or one that is there already: the piece on it is attacked and falls.
  for (const { m: n } of later(x, i).slice(0, 2)) {
    if (!n.capture) continue;
    const stuck = board[n.to];
    if (!stuck || sideOf(stuck) !== foe || roleOf(stuck) === 'p') continue;
    const by = pinnedBy(board, n.to);
    if (by !== null) return { id: 'pin', ply: i, by: at(board, by), targets: [at(board, n.to), at(board, kingOf(board, foe))] };
    // Against the queen rather than the king.
    for (const s of attackersOf(board, n.to, x.side)) {
      if (!['b', 'r', 'q'].includes(roleOf(board[s]!)) || s !== m.to) continue;
      const ray = raysOf(roleOf(board[s]!), s).find((r) => r.includes(n.to))!;
      const behind = ray.slice(ray.indexOf(n.to) + 1).find((t) => board[t]);
      if (behind !== undefined && sideOf(board[behind]!) === foe && VALUE[roleOf(board[behind]!)] > VALUE[roleOf(stuck)] && VALUE[roleOf(board[behind]!)] > VALUE[roleOf(board[s]!)]) return { id: 'pin', ply: i, by: at(board, s), targets: [at(board, n.to), at(board, behind)] };
    }
  }
  return null;
}

function trapped(x: Shot, i: number): Tactic | null {
  const p = x.after[i];
  const reply = x.line[i + 1];
  const hit = x.line[i + 2];
  if (!hit?.capture || roleOf(hit.capture) === 'p') return null;
  // It may have run to a square where it is taken all the same.
  const s = reply.to === hit.to ? reply.from : hit.to;
  if (!p.board[s] || !isTrapped(p, s)) return null;
  return { id: 'trapped', ply: i, by: at(p.board, x.line[i].to), targets: [at(p.board, s)] };
}

/** It takes the one piece that guarded something, which then falls. */
function defender(x: Shot, i: number): Tactic | null {
  const m = x.line[i];
  const hit = x.line[i + 2];
  if (!m.capture || !hit || inCheck(x.after[i]) || inCheck(x.before[i]) || hit.from === m.to || hit.to === m.to || x.line[i + 1].to === hit.to) return null;
  const b0 = x.before[i].board;
  const b2 = x.before[i + 2].board;
  const end = x.after[i + 2];
  const foe = other(x.side);
  if (!attacksFrom(b0, m.to).includes(hit.to)) return null;
  const mates = inCheck(end) && !legalMoves(end).length;
  if (!mates && !(hit.capture && roleOf(hit.capture) !== 'p' && !attackersOf(b2, hit.to, foe).length)) return null;
  return { id: 'defender', ply: i, by: at(x.after[i].board, m.to), targets: [at(b0, m.to), b0[hit.to] ? at(b0, hit.to) : { role: 'k', s: kingOf(b0, foe) }] };
}

/** It forces a piece away from what it was guarding (deflection), or onto a square where it is hit (decoy). */
function lure(x: Shot, i: number): Tactic | null {
  const m = x.line[i];
  const reply = x.line[i + 1];
  const hit = x.line[i + 2];
  if (!hit) return null;
  const b1 = x.after[i].board;
  const b2 = x.after[i + 1].board;
  const role = roleOf(reply.piece);
  const paid = !m.capture || VALUE[roleOf(m.capture)] < VALUE[roleOf(m.piece)];
  if (reply.to === m.to && ['k', 'q', 'r'].includes(role) && attacksFrom(x.after[i + 2].board, hit.to).includes(m.to)) {
    if (role === 'k' || x.line[i + 4]?.to === m.to) return { id: 'decoy', ply: i, by: at(b1, m.to), targets: [at(b2, reply.to)] };
  }
  if (!paid || !(reply.to === m.to || inCheck(x.after[i])) || !(hit.capture || hit.promo)) return null;
  if (hit.capture && VALUE[roleOf(hit.capture)] > VALUE[roleOf(hit.piece)]) return null;
  if (hit.to === reply.to || hit.to === m.to || !attacksFrom(b1, reply.from).includes(hit.to) || attacksFrom(b2, reply.to).includes(hit.to)) return null;
  return { id: 'deflection', ply: i, by: at(b1, m.to), targets: [at(b1, reply.from), b1[hit.to] ? at(b1, hit.to) : { role: roleOf(hit.piece), s: hit.to }] };
}

/** Everything the line does that has a name, the most telling first. `side`: the one who starts. */
export function tacticsIn(start: Pos, line: readonly Move[], last?: Move): Tactic[] {
  if (!line.length) return [];
  const before: Pos[] = [];
  const after: Pos[] = [];
  let p = start;
  for (const m of line) {
    before.push(p);
    p = play(p, m);
    after.push(p);
  }
  const x: Shot = { before, after, line, side: start.turn, last };
  const found: Tactic[] = [];
  const end = after[after.length - 1];
  const mates = line.length % 2 === 1 && inCheck(end) && !legalMoves(end).length;
  if (mates) {
    const m = line[line.length - 1];
    const pattern = matePattern(end);
    found.push({ id: 'mate', ply: line.length - 1, by: at(end.board, m.to), targets: [at(end.board, kingOf(end.board, end.turn))], mate: (line.length + 1) / 2, ...(pattern && { pattern }) });
  }
  const m0 = line[0];
  const b0 = start.board;
  // Taking what is simply there: the first thing to say, unless the point only comes later.
  if (m0.capture && !m0.ep) {
    const taken = VALUE[roleOf(m0.capture)];
    const guarded = attackersOf(b0, m0.to, other(x.side)).length > 0;
    const wins = exchange(b0, m0.to, x.side, m0.from);
    // Taking back what just took something is only the rest of a trade.
    const again = last?.to === m0.to && last.capture && VALUE[roleOf(last.capture)] >= taken;
    const keeps = line.length < 3 || gainOf(start, line.slice(0, 3)) >= gainOf(start, line.slice(0, 1));
    if (taken >= 3 && wins > 0 && !again && (guarded ? line.length <= 3 || line[1].to === m0.to : keeps)) found.push({ id: guarded ? 'count' : 'hanging', ply: 0, by: at(after[0].board, m0.to), targets: [at(b0, m0.to)] });
  }
  // Something was just taken, but first a check or a bigger threat, and only then it is taken back.
  if (last?.capture && line[2]?.to === last.to && line[2].capture && m0.to !== last.to && line[1].to !== last.to && (inCheck(after[0]) || m0.capture) && attackersOf(b0, last.to, x.side).length) {
    found.push({ id: 'between', ply: 0, by: at(after[0].board, m0.to), targets: [at(b0, last.to)] });
  }
  for (let i = 0; i < line.length - (mates ? 1 : 0); i += 2) {
    for (const look of [discovered, fork, skewer, defender, lure, pin, trapped]) {
      const t = look(x, i);
      if (t && !found.some((f) => f.id === t.id)) found.push(t);
    }
    if (line[i].promo && !found.some((f) => f.id === 'promotion')) found.push({ id: 'promotion', ply: i, by: at(after[i].board, line[i].to), targets: [] });
  }
  return found;
}

/** What `side` has more than before, in pawns, once the line is played (counting it out where a capture is still open). */
export function gainOf(start: Pos, line: readonly Move[]): number {
  const count = (p: Pos) => p.board.reduce((n, q) => (q && roleOf(q) !== 'k' ? n + (sideOf(q) === start.turn ? 1 : -1) * VALUE[roleOf(q)] : n), 0);
  let p = start;
  for (const m of line) p = play(p, m);
  return count(p) - count(start);
}

/** Pieces of `side` attacked by something, whether or not that wins them. */
export function attackedPieces(p: Pos, side: Side): OnBoard[] {
  return p.board.flatMap((q, s) => (q && sideOf(q) === side && roleOf(q) !== 'k' && attackersOf(p.board, s, other(side)).length ? [{ role: roleOf(q), s }] : []));
}

/** The files with no pawn at all, and those with none of `side`'s. */
export function openFiles(board: readonly (Piece | null)[], side: Side): { open: number[]; half: number[] } {
  const pawns = (s: Side) => new Set(board.flatMap((q, i) => (q === pieceOf(s, 'p') ? [fileOf(i)] : [])));
  const mine = pawns(side);
  const theirs = pawns(other(side));
  const files = [0, 1, 2, 3, 4, 5, 6, 7];
  return { open: files.filter((f) => !mine.has(f) && !theirs.has(f)), half: files.filter((f) => !mine.has(f) && theirs.has(f)) };
}
