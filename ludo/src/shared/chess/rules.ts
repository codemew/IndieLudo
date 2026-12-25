/**
 * The rules of chess, for the server and the phones: positions, legal moves, notation, and how a
 * game ends. A position is a plain value: playing a move gives a new one, so the teacher can try
 * things out without ever touching the game. (Checked against the known perft counts in the tests.)
 */

export type Side = 'w' | 'b';
export type Role = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
/** A piece as in FEN: capitals are White's. */
export type Piece = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K' | 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
/** 0 is a1, 7 is h1, 63 is h8. */
export type Square = number;

export interface Pos {
  board: (Piece | null)[];
  turn: Side;
  /** Castling still allowed, as in FEN ("KQkq", '' for none). */
  castle: string;
  /** The square a pawn just jumped over, or -1. */
  ep: Square;
  /** Half-moves since a capture or a pawn move (the fifty-move rule). */
  half: number;
  full: number;
}

export interface Move {
  from: Square;
  to: Square;
  piece: Piece;
  capture?: Piece;
  promo?: Exclude<Role, 'p' | 'k'>;
  ep?: true;
  castle?: 'k' | 'q';
}

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const fileOf = (s: Square): number => s & 7;
export const rankOf = (s: Square): number => s >> 3;
export const sq = (file: number, rank: number): Square => rank * 8 + file;
export const nameOf = (s: Square): string => 'abcdefgh'[s & 7] + ((s >> 3) + 1);
export const squareOf = (name: string): Square => (name.charCodeAt(1) - 49) * 8 + name.charCodeAt(0) - 97;
export const sideOf = (p: Piece): Side => (p < 'a' ? 'w' : 'b');
export const roleOf = (p: Piece): Role => p.toLowerCase() as Role;
export const other = (s: Side): Side => (s === 'w' ? 'b' : 'w');
export const pieceOf = (s: Side, r: Role): Piece => (s === 'w' ? r.toUpperCase() : r) as Piece;
/** Light squares and dark ones. */
export const isLight = (s: Square): boolean => ((s & 7) + (s >> 3)) % 2 === 1;

/** What a piece is worth, in pawns (the king can't be traded). */
export const VALUE: Record<Role, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

const onBoard = (f: number, r: number): boolean => f >= 0 && f < 8 && r >= 0 && r < 8;
const steps = (list: readonly (readonly [number, number])[]): Square[][] =>
  Array.from({ length: 64 }, (_, s) => list.flatMap(([df, dr]) => (onBoard(fileOf(s) + df, rankOf(s) + dr) ? [sq(fileOf(s) + df, rankOf(s) + dr)] : [])));
const rays = (list: readonly (readonly [number, number])[]): Square[][][] =>
  Array.from({ length: 64 }, (_, s) =>
    list
      .map(([df, dr]) => {
        const out: Square[] = [];
        for (let f = fileOf(s) + df, r = rankOf(s) + dr; onBoard(f, r); f += df, r += dr) out.push(sq(f, r));
        return out;
      })
      .filter((x) => x.length),
  );
const STRAIGHT = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const DIAGONAL = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
export const KNIGHT_STEPS = steps([[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]);
export const KING_STEPS = steps([...STRAIGHT, ...DIAGONAL]);
const ROOK_RAYS = rays(STRAIGHT);
const BISHOP_RAYS = rays(DIAGONAL);
const QUEEN_RAYS = ROOK_RAYS.map((r, s) => [...r, ...BISHOP_RAYS[s]]);
/** The squares a pawn of this side attacks. */
export const PAWN_HITS: Record<Side, Square[][]> = { w: steps([[-1, 1], [1, 1]]), b: steps([[-1, -1], [1, -1]]) };
export const raysOf = (role: Role, s: Square): Square[][] => (role === 'r' ? ROOK_RAYS[s] : role === 'b' ? BISHOP_RAYS[s] : role === 'q' ? QUEEN_RAYS[s] : []);

// ---------- FEN ----------

export function parseFen(fen: string): Pos {
  const [rows, turn = 'w', castle = '-', ep = '-', half = '0', full = '1'] = fen.trim().split(/\s+/);
  const board: (Piece | null)[] = Array(64).fill(null);
  const ranks = rows.split('/');
  if (ranks.length !== 8) throw new Error(`bad FEN: ${fen}`);
  ranks.forEach((row, i) => {
    let f = 0;
    for (const c of row) {
      if (c >= '1' && c <= '8') f += Number(c);
      else {
        if (!'pnbrqkPNBRQK'.includes(c) || f > 7) throw new Error(`bad FEN: ${fen}`);
        board[sq(f++, 7 - i)] = c as Piece;
      }
    }
    if (f !== 8) throw new Error(`bad FEN: ${fen}`);
  });
  if (board.filter((p) => p === 'K').length !== 1 || board.filter((p) => p === 'k').length !== 1) throw new Error(`bad FEN (kings): ${fen}`);
  return { board, turn: turn === 'b' ? 'b' : 'w', castle: castle === '-' ? '' : castle, ep: ep === '-' ? -1 : squareOf(ep), half: Number(half) || 0, full: Number(full) || 1 };
}

function placement(board: readonly (Piece | null)[]): string {
  const rows: string[] = [];
  for (let r = 7; r >= 0; r--) {
    let row = '';
    let gap = 0;
    for (let f = 0; f < 8; f++) {
      const p = board[sq(f, r)];
      if (!p) gap++;
      else {
        row += (gap || '') + p;
        gap = 0;
      }
    }
    rows.push(row + (gap || ''));
  }
  return rows.join('/');
}

export const toFen = (p: Pos): string => `${placement(p.board)} ${p.turn} ${p.castle || '-'} ${p.ep < 0 ? '-' : nameOf(p.ep)} ${p.half} ${p.full}`;

/**
 * What makes two positions the same (for repetitions and the opening book): the pieces, who is to
 * move, castling, and an en passant capture that can really be made.
 */
export function keyOf(p: Pos): string {
  const ep = p.ep >= 0 && PAWN_HITS[other(p.turn)][p.ep].some((s) => p.board[s] === pieceOf(p.turn, 'p')) && legalMoves(p).some((m) => m.ep);
  return `${placement(p.board)} ${p.turn} ${p.castle || '-'} ${ep ? nameOf(p.ep) : '-'}`;
}

// ---------- attacks ----------

/** The squares the piece on `s` attacks (its own pieces' squares too: it guards those). */
export function attacksFrom(board: readonly (Piece | null)[], s: Square): Square[] {
  const p = board[s];
  if (!p) return [];
  const role = roleOf(p);
  if (role === 'n') return KNIGHT_STEPS[s];
  if (role === 'k') return KING_STEPS[s];
  if (role === 'p') return PAWN_HITS[sideOf(p)][s];
  const out: Square[] = [];
  for (const ray of raysOf(role, s))
    for (const t of ray) {
      out.push(t);
      if (board[t]) break;
    }
  return out;
}

/** Where `by`'s pieces attack `s` from. */
export function attackersOf(board: readonly (Piece | null)[], s: Square, by: Side): Square[] {
  const out: Square[] = [];
  const pawn = pieceOf(by, 'p');
  const knight = pieceOf(by, 'n');
  const king = pieceOf(by, 'k');
  const queen = pieceOf(by, 'q');
  const rook = pieceOf(by, 'r');
  const bishop = pieceOf(by, 'b');
  for (const t of PAWN_HITS[other(by)][s]) if (board[t] === pawn) out.push(t);
  for (const t of KNIGHT_STEPS[s]) if (board[t] === knight) out.push(t);
  for (const t of KING_STEPS[s]) if (board[t] === king) out.push(t);
  for (const ray of ROOK_RAYS[s])
    for (const t of ray) {
      const p = board[t];
      if (!p) continue;
      if (p === rook || p === queen) out.push(t);
      break;
    }
  for (const ray of BISHOP_RAYS[s])
    for (const t of ray) {
      const p = board[t];
      if (!p) continue;
      if (p === bishop || p === queen) out.push(t);
      break;
    }
  return out;
}

export const kingOf = (board: readonly (Piece | null)[], side: Side): Square => board.indexOf(pieceOf(side, 'k'));
export const inCheck = (p: Pos, side: Side = p.turn): boolean => attackersOf(p.board, kingOf(p.board, side), other(side)).length > 0;

// ---------- moves ----------

const PROMOS = ['q', 'r', 'b', 'n'] as const;
/** The castling right that is lost when something leaves or lands on a corner or a king's square. */
const RIGHTS: Record<number, string> = { 0: 'Q', 7: 'K', 4: 'KQ', 56: 'q', 63: 'k', 60: 'kq' };

function pseudoMoves(p: Pos, only?: Square): Move[] {
  const { board, turn } = p;
  const out: Move[] = [];
  const foe = other(turn);
  for (let from = 0; from < 64; from++) {
    const piece = board[from];
    if (!piece || sideOf(piece) !== turn || (only !== undefined && only !== from)) continue;
    const role = roleOf(piece);
    if (role === 'p') {
      const up = turn === 'w' ? 8 : -8;
      const last = turn === 'w' ? 7 : 0;
      const add = (to: Square, extra: Partial<Move> = {}) => {
        if (rankOf(to) === last) for (const promo of PROMOS) out.push({ from, to, piece, ...extra, promo });
        else out.push({ from, to, piece, ...extra });
      };
      if (!board[from + up]) {
        add(from + up);
        if (rankOf(from) === (turn === 'w' ? 1 : 6) && !board[from + 2 * up]) add(from + 2 * up);
      }
      for (const to of PAWN_HITS[turn][from]) {
        const hit = board[to];
        if (hit && sideOf(hit) === foe) add(to, { capture: hit });
        else if (to === p.ep) out.push({ from, to, piece, capture: pieceOf(foe, 'p'), ep: true });
      }
      continue;
    }
    for (const to of attacksFrom(board, from)) {
      const hit = board[to];
      if (!hit) out.push({ from, to, piece });
      else if (sideOf(hit) === foe) out.push({ from, to, piece, capture: hit });
    }
    if (role === 'k' && p.castle && from === (turn === 'w' ? 4 : 60)) {
      const free = (...ss: Square[]) => ss.every((s) => !board[s]);
      const calm = (...ss: Square[]) => ss.every((s) => !attackersOf(board, s, foe).length);
      const rook = pieceOf(turn, 'r');
      if (p.castle.includes(turn === 'w' ? 'K' : 'k') && board[from + 3] === rook && free(from + 1, from + 2) && calm(from, from + 1, from + 2)) out.push({ from, to: from + 2, piece, castle: 'k' });
      if (p.castle.includes(turn === 'w' ? 'Q' : 'q') && board[from - 4] === rook && free(from - 1, from - 2, from - 3) && calm(from, from - 1, from - 2)) out.push({ from, to: from - 2, piece, castle: 'q' });
    }
  }
  return out;
}

/** The position after a move (which must be one legalMoves gave). */
export function play(p: Pos, m: Move): Pos {
  const board = p.board.slice();
  board[m.from] = null;
  board[m.to] = m.promo ? pieceOf(p.turn, m.promo) : m.piece;
  if (m.ep) board[m.to + (p.turn === 'w' ? -8 : 8)] = null;
  if (m.castle) {
    const [a, b] = m.castle === 'k' ? [m.from + 3, m.from + 1] : [m.from - 4, m.from - 1];
    board[b] = board[a];
    board[a] = null;
  }
  let { castle } = p;
  if (castle) for (const s of [m.from, m.to]) if (RIGHTS[s]) castle = [...castle].filter((c) => !RIGHTS[s].includes(c)).join('');
  const pawn = roleOf(m.piece) === 'p';
  return {
    board,
    turn: other(p.turn),
    castle,
    ep: pawn && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1,
    half: pawn || m.capture ? 0 : p.half + 1,
    full: p.full + (p.turn === 'b' ? 1 : 0),
  };
}

/** Every legal move, or only those of the piece on `from`. */
export function legalMoves(p: Pos, from?: Square): Move[] {
  return pseudoMoves(p, from).filter((m) => !inCheck(play(p, m), p.turn));
}

/** The same position with the other side to move ("what would they do if it were their turn?"), or null while in check. */
export function passed(p: Pos): Pos | null {
  if (inCheck(p)) return null;
  return { ...p, turn: other(p.turn), ep: -1 };
}

// ---------- notation ----------

export const uciOf = (m: Pick<Move, 'from' | 'to' | 'promo'>): string => nameOf(m.from) + nameOf(m.to) + (m.promo ?? '');

/** The legal move written like "e2e4" or "e7e8q", if there is one. */
export function moveFrom(p: Pos, uci: string): Move | undefined {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return undefined;
  const from = squareOf(uci.slice(0, 2));
  return legalMoves(p, from).find((m) => uciOf(m) === uci);
}

/** Standard notation: "Nf3", "exd5", "O-O", "Rad1", "e8=Q#". */
export function sanOf(p: Pos, m: Move): string {
  const after = play(p, m);
  const check = inCheck(after) ? (legalMoves(after).length ? '+' : '#') : '';
  if (m.castle) return (m.castle === 'k' ? 'O-O' : 'O-O-O') + check;
  const role = roleOf(m.piece);
  const to = nameOf(m.to);
  if (role === 'p') return (m.capture ? `${nameOf(m.from)[0]}x` : '') + to + (m.promo ? `=${m.promo.toUpperCase()}` : '') + check;
  const twins = role === 'k' ? [] : legalMoves(p).filter((x) => x.piece === m.piece && x.to === m.to && x.from !== m.from);
  let which = '';
  if (twins.length) {
    const from = nameOf(m.from);
    if (twins.every((x) => fileOf(x.from) !== fileOf(m.from))) which = from[0];
    else if (twins.every((x) => rankOf(x.from) !== rankOf(m.from))) which = from[1];
    else which = from;
  }
  return role.toUpperCase() + which + (m.capture ? 'x' : '') + to + check;
}

/** The legal move a player would write like this ("Nf3", with or without + # ! ?), if it names exactly one. */
export function moveFromSan(p: Pos, san: string): Move | undefined {
  const s = san.replace(/[+#!?]+$/g, '').replace(/0/g, 'O');
  const all = legalMoves(p);
  if (s === 'O-O' || s === 'O-O-O') return all.find((m) => m.castle === (s === 'O-O' ? 'k' : 'q'));
  const x = /^([NBRQK])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([QRBN]))?$/.exec(s);
  if (!x) return undefined;
  const [, role, file, rank, to, promo] = x;
  const hits = all.filter(
    (m) =>
      !m.castle &&
      m.to === squareOf(to) &&
      roleOf(m.piece) === (role ?? 'p').toLowerCase() &&
      (!file || nameOf(m.from)[0] === file) &&
      (!rank || nameOf(m.from)[1] === rank) &&
      (m.promo ?? '') === (promo ?? '').toLowerCase(),
  );
  return hits.length === 1 ? hits[0] : undefined;
}

/** Plays a line written in standard notation ("e4 e5 Nf3", move numbers allowed): every move with the position before it. Throws at the first that isn't legal. */
export function playLine(start: Pos | string, line: string): { moves: Move[]; before: Pos[]; end: Pos } {
  let p = typeof start === 'string' ? parseFen(start) : start;
  const moves: Move[] = [];
  const before: Pos[] = [];
  for (const word of line.replace(/\d+\.+/g, ' ').trim().split(/\s+/)) {
    if (!word || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(word)) continue;
    const m = moveFromSan(p, word);
    if (!m) throw new Error(`"${word}" is not a move here (${toFen(p)}) in: ${line}`);
    moves.push(m);
    before.push(p);
    p = play(p, m);
  }
  return { moves, before, end: p };
}

/** A line of "e2e4" moves in standard notation, as far as it is legal. */
export function sansOf(p: Pos, ucis: readonly string[]): string[] {
  const out: string[] = [];
  for (const u of ucis) {
    const m = moveFrom(p, u);
    if (!m) break;
    out.push(sanOf(p, m));
    p = play(p, m);
  }
  return out;
}

// ---------- how a game ends ----------

export type ChessEnd = 'mate' | 'stalemate' | 'material' | 'fifty' | 'repetition';

/** Neither side has enough left to give mate. */
export function deadPosition(p: Pos): boolean {
  const left: { role: Role; s: Square }[] = [];
  for (let s = 0; s < 64; s++) {
    const q = p.board[s];
    if (q && roleOf(q) !== 'k') left.push({ role: roleOf(q), s });
  }
  if (left.length <= 1) return left.every((x) => x.role === 'n' || x.role === 'b');
  return left.every((x) => x.role === 'b' && isLight(x.s) === isLight(left[0].s));
}

/** Whether this side alone could still give mate (for a clock that runs out). */
export function canMate(p: Pos, side: Side): boolean {
  const own = p.board.filter((x): x is Piece => x !== null && sideOf(x) === side && roleOf(x) !== 'k').map(roleOf);
  return own.length > 1 || own.some((r) => r === 'p' || r === 'r' || r === 'q');
}

/** How the game has ended, or null while it goes on. `seen`: how often this position has come up, this time included. */
export function endOf(p: Pos, seen = 1): ChessEnd | null {
  if (!legalMoves(p).length) return inCheck(p) ? 'mate' : 'stalemate';
  if (deadPosition(p)) return 'material';
  if (p.half >= 100) return 'fifty';
  return seen >= 3 ? 'repetition' : null;
}

// ---------- counting ----------

/** All the pieces of a side with their squares. */
export function piecesOf(board: readonly (Piece | null)[], side: Side): { s: Square; role: Role }[] {
  const out: { s: Square; role: Role }[] = [];
  for (let s = 0; s < 64; s++) {
    const p = board[s];
    if (p && sideOf(p) === side) out.push({ s, role: roleOf(p) });
  }
  return out;
}

/** What a side's pieces are worth together, the king left out. */
export const materialOf = (board: readonly (Piece | null)[], side: Side): number => piecesOf(board, side).reduce((n, x) => n + (x.role === 'k' ? 0 : VALUE[x.role]), 0);

/**
 * Static exchange evaluation: what `side` wins (in pawns) by starting to capture on `s`, if both
 * keep taking back with their cheapest piece and either may stop. 0 when capturing doesn't pay.
 */
export function exchange(board: readonly (Piece | null)[], s: Square, side: Side, first?: Square): number {
  const target = board[s];
  if (!target) return 0;
  const b = board.slice();
  let on = VALUE[roleOf(target)];
  let turn = side;
  const gains: number[] = [];
  let from: Square | undefined = first;
  for (;;) {
    if (from === undefined) {
      const list = attackersOf(b, s, turn).sort((x, y) => VALUE[roleOf(b[x]!)] - VALUE[roleOf(b[y]!)]);
      from = list[0];
      // A king can't take what is still guarded.
      if (from !== undefined && roleOf(b[from]!) === 'k' && attackersOf(b.map((x, i) => (i === from ? null : x)), s, other(turn)).length) from = undefined;
    }
    if (from === undefined) break;
    const p = b[from]!;
    gains.push(on);
    on = VALUE[roleOf(p)];
    b[s] = p;
    b[from] = null;
    turn = other(turn);
    from = undefined;
  }
  // From the end backwards: each side may decline to go on, except the very first capture when it is asked about.
  let net = 0;
  for (let i = gains.length - 1; i >= 0; i--) net = i === 0 && first !== undefined ? gains[0] - net : Math.max(0, gains[i] - net);
  return net;
}

/** The pieces of `side` that the other side can win by simply taking them, dearest first. */
export function loosePieces(p: Pos, side: Side): { s: Square; role: Role; loss: number }[] {
  return piecesOf(p.board, side)
    .filter((x) => x.role !== 'k')
    .map((x) => ({ ...x, loss: exchange(p.board, x.s, other(side)) }))
    .filter((x) => x.loss > 0)
    .sort((a, b) => b.loss - a.loss);
}

/** The square between which and the king (or `behind`) the piece on `s` is stuck, if a slider pins it to its own king. */
export function pinnedBy(board: readonly (Piece | null)[], s: Square): Square | null {
  const p = board[s];
  if (!p || roleOf(p) === 'k') return null;
  const side = sideOf(p);
  const k = kingOf(board, side);
  const bare = board.slice();
  bare[s] = null;
  const now = attackersOf(board, k, other(side));
  return attackersOf(bare, k, other(side)).find((a) => !now.includes(a)) ?? null;
}
