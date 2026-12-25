import { afterAll, describe, expect, it } from 'vitest';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OpeningBook } from '../src/server/chess/book.js';
import { chooseMove, dialsFor, likes, trapPath, type CpuOptions } from '../src/server/chess/cpu.js';
import { ChessEngine, MATE, readLines } from '../src/server/chess/engine.js';
import { START_FEN, keyOf, moveFromSan, parseFen, play, playLine, uciOf, type Pos } from '../src/shared/chess/rules.js';
import { STYLES } from '../src/shared/chess/styles.js';
import { TRAPS, trapOf } from '../src/shared/chess/traps.js';
import { fakeEngine } from './chessHelpers.js';

const book = new OpeningBook();
const seeded = (seed: number) => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const cpu = (p: Pos, plies: number, o: Partial<CpuOptions> = {}, engine = fakeEngine()) => chooseMove(p, plies, engine, book, { style: 'lion', strength: 1400, random: () => 0.5, ...o });

describe('how strong it plays', () => {
  it('each step up looks further, strays less and knows more openings', () => {
    let last = dialsFor(400);
    for (let s = 450; s <= 2800; s += 50) {
      const d = dialsFor(s);
      expect(d.depth).toBeGreaterThanOrEqual(last.depth);
      expect(d.spread).toBeLessThanOrEqual(last.spread);
      expect(d.blind).toBeLessThanOrEqual(last.blind);
      expect(d.book).toBeGreaterThanOrEqual(last.book);
      last = d;
    }
    expect(dialsFor(100)).toEqual(dialsFor(400));
    expect(dialsFor(9000).depth).toBe(dialsFor(2800).depth);
    expect(dialsFor(2800).nodes).toBeGreaterThan(1_000_000);
    expect(dialsFor(2750).nodes).toBeUndefined();
  });

  it('a weak one gives things away that a strong one never would', async () => {
    // A queen stands en prise: how often is she simply left there?
    const p = parseFen('r1b1kbnr/pppp1ppp/2n5/4p2q/4P1Q1/8/PPPP1PPP/RNB1KBNR w KQkq - 0 5');
    const random = seeded(7);
    const takes = async (strength: number) => {
      let n = 0;
      for (let i = 0; i < 40; i++) if ((await cpu(p, 99, { strength, style: 'owl', random }))!.uci === 'g4h5') n++;
      return n;
    };
    const [weak, strong] = [await takes(400), await takes(2200)];
    expect(strong).toBe(40);
    expect(weak).toBeLessThan(40);
    expect(weak).toBeGreaterThan(15);
  });

  it('never plays into a mate it sees, and always gives one', async () => {
    const p = parseFen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
    for (let i = 0; i < 5; i++) expect(await cpu(p, 99, { strength: 1800, random: seeded(i) })).toEqual({ uci: 'd1d8', why: 'search' });
    const q = parseFen('3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
    for (let i = 0; i < 10; i++) expect((await cpu(q, 99, { strength: 1800, random: seeded(i) }))!.uci).not.toBe('d1a1');
  });

  it('one move, no move, no answer', async () => {
    expect(await cpu(parseFen('7k/8/8/8/8/8/5q2/7K w - - 0 1'), 99)).toBeNull();
    expect(await cpu(parseFen('7k/6Q1/8/8/8/8/8/6RK b - - 0 1'), 99)).toBeNull();
    expect((await cpu(parseFen('k7/8/8/8/8/8/6q1/7K w - - 0 1'), 99))?.why).toBe('only');
    const silent = { ...fakeEngine(), search: async () => [] };
    expect((await cpu(parseFen(START_FEN), 99, {}, silent as never))?.why).toBe('search');
  });
});

describe('openings and traps', () => {
  it('each style opens with its own', async () => {
    const firsts = new Set<string>();
    for (const s of STYLES) {
      for (let i = 0; i < 4; i++) {
        const m = await cpu(parseFen(START_FEN), 0, { style: s.id, random: seeded(i * 77 + 5) });
        expect(m?.why, s.id).toBe('book');
        firsts.add(m!.uci);
      }
    }
    expect(firsts.size).toBeGreaterThan(2);
    // Off its own roads it plays what theory says; off theory it thinks.
    expect((await cpu(playLine(START_FEN, 'e4 e5 Nf3').end, 3, { style: 'boar' }))?.why).toBe('book');
    expect((await cpu(playLine(START_FEN, 'a4 h5 h4').end, 3))?.why).toBe('search');
  });

  it('walks into a trap’s position, sets it, and punishes', async () => {
    for (const t of TRAPS) expect(trapPath(t).size, t.id).toBeGreaterThan(2);
    const t = trapOf('legal')!;
    let p = parseFen(START_FEN);
    const sans = t.line.split(' ');
    for (const [i, san] of sans.entries()) {
      if (p.turn === t.by) expect(await cpu(p, i, { trap: t, strength: 600 })).toEqual({ uci: uciOf(moveFromSan(p, san)!), why: 'trap' });
      p = play(p, moveFromSan(p, san)!);
    }
    p = play(p, moveFromSan(p, t.bait[0].move)!);
    expect((await cpu(p, 99, { trap: t }))?.why).toBe('trap');
    // The player went another way: an ordinary game.
    expect((await cpu(playLine(START_FEN, 'd4 d5').end, 99, { trap: t }))?.why).not.toBe('trap');
    expect(trapPath(t).has(keyOf(playLine(START_FEN, 'd4').end))).toBe(false);
  });
});

describe('a taste of its own', () => {
  const fen = 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQ - 0 7';
  const like = (san: string, taste: Parameters<typeof likes>[2], at = fen) => likes(parseFen(at), moveFromSan(parseFen(at), san)!, taste);
  it('attackers, traders, walls and grabbers of space like different moves', () => {
    expect(like('Ng5', { attack: 1 })).toBeGreaterThan(like('a3', { attack: 1 }));
    expect(like('Bxf7+', { sacrifice: 1 })).toBeGreaterThan(like('Bb3', { sacrifice: 1 }));
    expect(like('O-O', { solid: 1 })).toBeGreaterThan(like('g4', { solid: 1 }));
    expect(like('Bxc6', { trade: 1 }, 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4')).toBeGreaterThan(like('a3', { trade: 1 }));
    expect(like('d4', { space: 1 })).toBeGreaterThan(like('a3', { space: 1 }));
    expect(like('Qe2', { queen: 1 })).toBeGreaterThan(like('a3', { queen: 1 }));
    expect(like('a3', { quiet: 1 })).toBeGreaterThan(like('Bxf7+', { quiet: 1 }));
    expect(like('a3', {})).toBe(0);
  });

  it('a trickster looks for moves after which most answers lose', async () => {
    const e = fakeEngine();
    const m = await cpu(parseFen(fen), 99, { style: 'fox', strength: 1200, random: seeded(3) }, e);
    expect(m?.why).toBe('search');
    expect(e.asked.filter((x) => x.opts.lines === 12)).toHaveLength(4);
  });
});

describe('the engine', () => {
  const dir = mkdtempSync(join(tmpdir(), 'engine-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const program = (name: string, code: string) => {
    const path = join(dir, `${name}.js`);
    writeFileSync(path, code);
    return path;
  };

  it('answers with its best lines, best first', async () => {
    const e = new ChessEngine({ size: 1 });
    try {
      const lines = await e.search(START_FEN, { lines: 3, depth: 6 });
      expect(lines).toHaveLength(3);
      expect(lines[0].cp).toBeGreaterThanOrEqual(lines[2].cp);
      expect(lines[0].pv[0]).toMatch(/^[a-h][12][a-h][34]$/);
      const mate = await e.search('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', { nodes: 5000 });
      expect(mate[0]).toMatchObject({ mate: 1, cp: MATE - 1, pv: ['d1d8'] });
      const [only] = await e.search(START_FEN, { depth: 4, ms: 500, only: ['a2a3'], urgent: true });
      expect(only.pv[0]).toBe('a2a3');
      expect(await e.search('7k/6Q1/8/8/8/8/8/6RK b - - 0 1', { depth: 3 })).toEqual([]);
      const t = await e.terms('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4');
      expect(t!.terms['King safety']).toHaveLength(2);
    } finally {
      e.close();
    }
    await expect(e.search(START_FEN, { depth: 1 })).rejects.toThrow('closed');
  });

  it('starts again after it stopped, and refuses more work than it can do', async () => {
    const logs: string[] = [];
    const dies = new ChessEngine({ size: 1, path: program('dies', 'process.stdin.once("data", () => process.exit(3))'), log: (m) => logs.push(m) });
    await expect(dies.search(START_FEN, { depth: 1 })).rejects.toThrow('the engine stopped (3)');
    await expect(dies.search(START_FEN, { depth: 1 })).rejects.toThrow('the engine stopped (3)');
    dies.close();
    const slow = new ChessEngine({ size: 1, path: program('slow', 'process.stdin.resume()') });
    const waiting = Array.from({ length: 41 }, () => slow.search(START_FEN, { depth: 1 }).catch((err: Error) => err.message));
    await expect(slow.search(START_FEN, { depth: 1 })).rejects.toThrow('busy');
    slow.close();
    expect(new Set(await Promise.all(waiting))).toEqual(new Set(['closed']));
  });

  it('stops when nobody needs it, and wakes up for the next question', async () => {
    const e = new ChessEngine({ size: 1, idleMs: 30 });
    try {
      await e.search(START_FEN, { depth: 2 });
      await new Promise((r) => setTimeout(r, 90));
      expect(await e.search(START_FEN, { depth: 2 })).toHaveLength(1);
    } finally {
      e.close();
    }
  });

  it('reads what it prints', () => {
    const out = ['info depth 1 seldepth 1 multipv 1 score cp 20 nodes 5 nps 5 time 1 pv e2e4 e7e5', 'info depth 1 seldepth 1 multipv 2 score cp 10 nodes 5 nps 5 time 1 pv d2d4', 'info depth 2 seldepth 2 multipv 1 score cp 35 upperbound nodes 9 nps 5 time 1 pv g1f3', 'info depth 2 seldepth 2 multipv 2 score cp -9 upperbound nodes 9 nps 5 time 1 pv g1f3', 'info depth 2 seldepth 2 multipv 1 score mate -2 nodes 9 nps 5 time 1 pv d2d4 d7d5 bmc 0.1', 'bestmove d2d4'];
    expect(readLines(out, 2)).toEqual([
      { cp: -9, depth: 2, pv: ['g1f3'] },
      { cp: -MATE + 2, mate: -2, depth: 2, pv: ['d2d4', 'd7d5'] },
    ]);
    // The same move twice (one of them old): once.
    expect(readLines([...out.slice(0, 2), out[2].replace('upperbound ', '').replace('g1f3', 'd2d4')], 2)).toHaveLength(1);
  });
});
