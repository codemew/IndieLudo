import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { moveFrom, parseFen, play, playLine, squareOf, type Move } from '../src/shared/chess/rules.js';
import { DRILLED, SKILLS } from '../src/shared/chess/skills.js';
import { attackedPieces, between, isTrapped, matePattern, openFiles, prongs, tacticsIn } from '../src/shared/chess/tactics.js';
import { skillFor } from '../src/server/chess/coach.js';
import { readPuzzles } from '../src/server/chess/learner.js';

const puzzles = readPuzzles(readFileSync('content/chess/puzzles.csv', 'utf8'));
const ids = (fen: string, line: string) => {
  const p = parseFen(fen);
  return tacticsIn(p, playLine(p, line).moves).map((t) => t.id);
};

describe('the puzzles', () => {
  it('there are enough of every skill, at every level', () => {
    expect(puzzles.length).toBeGreaterThan(4000);
    expect(new Set(puzzles.map((p) => p.id)).size).toBe(puzzles.length);
    for (const s of DRILLED) {
      const own = puzzles.filter((p) => p.skills.includes(s));
      expect([s, own.length > 60, Math.min(...own.map((p) => p.rating)) < 1200, Math.max(...own.map((p) => p.rating)) > 2200]).toEqual([s, true, true, true]);
    }
  });

  it('the recogniser agrees with the people who labelled them', () => {
    // The labels Lichess's players and programs gave each puzzle are the truth here; every tenth puzzle is enough.
    const known = new Set(['mate1', 'mate2', 'mate3', 'backrank', 'smothered', 'fork', 'pin', 'skewer', 'discovered', 'defender', 'trapped', 'deflection', 'decoy', 'between', 'promotion', 'hanging']);
    let named = 0;
    let right = 0;
    let asked = 0;
    puzzles
      .filter((_, i) => i % 10 === 0)
      .forEach((x) => {
        if (!known.has(x.skills[0])) return;
        asked++;
        let p = parseFen(x.fen);
        const line: Move[] = [];
        const at = [p];
        for (const u of x.moves) {
          const m = moveFrom(p, u)!;
          line.push(m);
          p = play(p, m);
          at.push(p);
        }
        const found = tacticsIn(at[1], line.slice(1), line[0]);
        if (!found.length) return;
        named++;
        const mates = x.skills.some((s) => s.startsWith('mate')) || ['backrank', 'smothered'].includes(x.skills[0]);
        if (x.skills.includes(skillFor(found[0])) || (found[0].id === 'mate' && mates) || (found[0].id === 'count' && x.skills.includes('hanging'))) right++;
      });
    expect(asked).toBeGreaterThan(200);
    expect(named / asked).toBeGreaterThan(0.93);
    expect(right / named).toBeGreaterThan(0.93);
  });
});

describe('naming what a line does', () => {
  it('forks, pins, skewers and hidden attacks', () => {
    expect(ids('r3k3/5ppp/8/3N4/8/8/5PPP/4K3 w - - 0 1', 'Nc7+ Kd7 Nxa8')).toContain('fork');
    expect(ids('8/8/8/3k3q/8/8/8/R3K3 w - - 0 1', 'Ra5+ Kc4 Rxh5')).toContain('skewer');
    expect(ids('3qk3/5ppp/8/8/8/3B4/5PPP/3RK3 w - - 0 1', 'Bb5+ Ke7 Rxd8')).toContain('discovered');
    expect(ids('4k3/p4ppp/2n5/1B6/3P4/8/5PPP/4K3 w - - 0 1', 'd5 a6 dxc6')).not.toContain('fork');
    expect(ids('4k3/8/8/8/8/8/8/3rK3 w - - 0 1', 'Kxd1')).toEqual(['hanging']);
    expect(ids('5rk1/5ppp/5n2/6B1/8/3Q4/2B2PPP/6K1 w - - 0 1', 'Bxf6 gxf6 Qxh7#')).toEqual(expect.arrayContaining(['mate', 'defender']));
    expect(ids('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a8=Q+')).toContain('promotion');
    expect(tacticsIn(parseFen('4k3/8/8/8/8/8/8/4K3 w - - 0 1'), [])).toEqual([]);
  });

  it('mates by their shape', () => {
    expect(matePattern(playLine('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Rd8#').end)).toBe('backrank');
    expect(matePattern(playLine('6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1', 'Nf7#').end)).toBe('smothered');
    expect(matePattern(playLine('7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'Qg7#').end)).toBe('support');
    expect(matePattern(parseFen('4k3/8/8/8/8/8/8/4K3 w - - 0 1'))).toBeUndefined();
  });

  it('small questions about a position', () => {
    expect(between(squareOf('a1'), squareOf('d4'))).toEqual([squareOf('b2'), squareOf('c3')]);
    expect(between(squareOf('a1'), squareOf('b3'))).toBeNull();
    const p = parseFen('r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1');
    expect(prongs(p.board, squareOf('c7')).map((x) => x.role)).toEqual(['k', 'r']);
    expect(attackedPieces(p, 'b').map((x) => x.role)).toEqual(['r']);
    // A bishop in the corner with a pawn in front of its only road.
    expect(isTrapped(parseFen('5k2/5p1B/4p1p1/8/8/8/8/6K1 b - - 0 1'), squareOf('h7'))).toBe(false);
    expect(isTrapped(parseFen('8/5pkB/4p1p1/8/8/8/8/6K1 b - - 0 1'), squareOf('h7'))).toBe(true);
    expect(openFiles(parseFen('4k3/p6p/8/8/8/8/P7/4K3 w - - 0 1').board, 'w')).toEqual({ open: [1, 2, 3, 4, 5, 6], half: [7] });
  });

  it('every skill has its name and place', () => {
    expect(new Set(SKILLS.map((s) => s.id)).size).toBe(SKILLS.length);
    for (const s of DRILLED) expect(SKILLS.some((x) => x.id === s)).toBe(true);
  });
});
