import { describe, expect, it } from 'vitest';
import { START_FEN, canMate, deadPosition, endOf, exchange, inCheck, keyOf, legalMoves, loosePieces, moveFrom, moveFromSan, nameOf, parseFen, passed, pinnedBy, play, playLine, sanOf, sansOf, squareOf, toFen, uciOf, type Pos } from '../src/shared/chess/rules.js';

const perft = (p: Pos, d: number): number => (d === 1 ? legalMoves(p).length : legalMoves(p).reduce((n, m) => n + perft(play(p, m), d - 1), 0));
const san = (fen: string, uci: string) => {
  const p = parseFen(fen);
  return sanOf(p, moveFrom(p, uci)!);
};

describe('legal moves', () => {
  // The counts every chess program is checked against (chessprogramming.org, Perft Results).
  it.each([
    ['the start', START_FEN, [20, 400, 8902]],
    ['castling, pins, en passant', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039]],
    ['an endgame', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
    ['promotions', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
    ['a discovered check', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486]],
  ])('perft: %s', (_name, fen, counts) => {
    counts.forEach((n, i) => expect(perft(parseFen(fen), i + 1)).toBe(n));
  });

  it('writes a position down and reads it back', () => {
    for (const fen of [START_FEN, 'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 12 41']) expect(toFen(parseFen(fen))).toBe(fen);
    for (const bad of ['', 'x', '8/8/8/8/8/8/8/8 w - - 0 1', 'rnbqkbnr/ppppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQQBNR w']) expect(() => parseFen(bad)).toThrow();
  });
});

describe('notation', () => {
  it('names moves the way players write them', () => {
    expect(san('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1')).toBe('O-O');
    expect(san('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1', 'e8c8')).toBe('O-O-O');
    expect(san('4k3/8/8/8/8/8/4K3/R6R w - - 0 1', 'a1d1')).toBe('Rad1');
    expect(san('4k3/8/8/R7/8/8/4K3/R7 w - - 0 1', 'a1a3')).toBe('R1a3');
    expect(san('7k/5P2/6K1/8/8/8/8/8 w - - 0 1', 'f7f8q')).toBe('f8=Q#');
    expect(san('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3', 'e5f6')).toBe('exf6');
    // Two queens that could both go there, on the same file and rank as each other's rival.
    expect(san('1k6/8/8/8/4Q2Q/8/8/K6Q w - - 0 1', 'h4e1')).toBe('Qh4e1');
  });

  it('reads them again, and refuses what is not a move or is not clear', () => {
    const p = parseFen('4k3/8/8/8/8/8/4K3/R6R w - - 0 1');
    expect(uciOf(moveFromSan(p, 'Rad1!?')!)).toBe('a1d1');
    for (const bad of ['Rd1', 'Ra9', 'e4', 'O-O', '', 'Kc4']) expect(moveFromSan(p, bad)).toBeUndefined();
    for (const bad of ['a1a9', 'a1', 'e2e4e5', 'zz11']) expect(moveFrom(p, bad)).toBeUndefined();
    const { moves, end } = playLine(START_FEN, '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0');
    expect([moves.length, endOf(end)]).toEqual([7, 'mate']);
    expect(() => playLine(START_FEN, 'e4 e5 Ke3')).toThrow(/Ke3/);
    expect(sansOf(parseFen(START_FEN), ['e2e4', 'e7e5', 'g1f3', 'e1e8'])).toEqual(['e4', 'e5', 'Nf3']);
  });
});

describe('the end of a game', () => {
  it('stalemate, bare kings, fifty moves, three times the same', () => {
    expect(endOf(parseFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toBe('stalemate');
    expect(endOf(parseFen('7k/8/6K1/8/8/8/8/8 b - - 0 1'))).toBe('material');
    expect(endOf(parseFen('7k/8/6K1/8/8/8/7R/8 w - - 100 90'))).toBe('fifty');
    expect(endOf(parseFen('7k/8/6K1/8/8/8/7R/8 w - - 10 90'), 3)).toBe('repetition');
    expect(endOf(parseFen(START_FEN))).toBeNull();
    // Same-coloured bishops can never mate; a bishop each on opposite colours could, with help.
    const dead = (fen: string) => deadPosition(parseFen(fen));
    expect([dead('5bk1/8/8/8/8/8/8/2B1K3 w - - 0 1'), dead('2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1'), dead('4k3/8/8/8/8/8/8/1N2K3 w - - 0 1'), dead('4k3/8/8/8/8/8/P7/4K3 w - - 0 1')]).toEqual([true, false, true, false]);
    expect(['w', 'b'].map((s) => canMate(parseFen('4k1n1/8/8/8/8/8/7P/4K3 w - - 0 1'), s as 'w'))).toEqual([true, false]);
  });

  it('a position is the same whatever the clocks say, and en passant counts only when it can be played', () => {
    const { end } = playLine(START_FEN, 'Nf3 Nf6 Ng1 Ng8');
    expect(keyOf(end)).toBe(keyOf(parseFen(START_FEN)));
    expect(keyOf(playLine(START_FEN, 'e4').end)).toMatch(/ -$/);
    expect(keyOf(playLine(START_FEN, 'e4 a6 e5 d5').end)).toMatch(/ d6$/);
  });
});

describe('counting', () => {
  const at = (fen: string, s: string, side: 'w' | 'b') => exchange(parseFen(fen).board, squareOf(s), side);
  it('what an exchange wins', () => {
    // Free, guarded by a pawn, and taken twice against once.
    expect(at('4k3/8/8/3n4/8/8/3R4/4K3 w - - 0 1', 'd5', 'w')).toBe(3);
    expect(at('4k3/8/4p3/3n4/8/8/3R4/4K3 w - - 0 1', 'd5', 'w')).toBe(0);
    expect(at('4k3/8/4p3/3n4/4P3/8/3R4/4K3 w - - 0 1', 'd5', 'w')).toBe(3);
    // The queen behind the rook joins in.
    expect(at('3rk3/8/8/3n4/8/8/3R4/3QK3 w - - 0 1', 'd5', 'w')).toBe(3);
    // A king can't take what is guarded.
    expect(at('4k3/8/8/8/8/2b5/3p4/4K3 w - - 0 1', 'd2', 'w')).toBe(0);
  });

  it('loose pieces and pins', () => {
    const p = parseFen('4k3/8/8/1b1n4/8/8/3R4/4K3 w - - 0 1');
    expect(loosePieces(p, 'b').map((x) => nameOf(x.s))).toEqual(['d5']);
    const pinned = parseFen('4k3/4n3/8/8/8/8/4R3/4K3 b - - 0 1');
    expect(nameOf(pinnedBy(pinned.board, squareOf('e7'))!)).toBe('e2');
    expect(pinnedBy(pinned.board, squareOf('e2'))).toBeNull();
    expect(passed(pinned)!.turn).toBe('w');
    const check = parseFen('4k3/8/8/8/8/8/4R3/4K3 b - - 0 1');
    expect([inCheck(check), passed(check)]).toEqual([true, null]);
  });
});
