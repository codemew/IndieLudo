import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GAMES, gameOf } from '../src/shared/chess/games.js';
import { LESSONS, lessonOf, lessonsFor, positionOf } from '../src/shared/chess/lessons.js';
import { OPENINGS, openingOf } from '../src/shared/chess/openings.js';
import { START_FEN, endOf, inCheck, moveFromSan, other, parseFen, play, playLine, sanOf, squareOf, toFen, uciOf } from '../src/shared/chess/rules.js';
import { DRILLED, SKILLS, isSkill } from '../src/shared/chess/skills.js';
import { STYLES } from '../src/shared/chess/styles.js';
import { TIPS } from '../src/shared/chess/tips.js';
import { TRAPS, trapOf } from '../src/shared/chess/traps.js';
import { OpeningBook } from '../src/server/chess/book.js';
import { ChessEngine } from '../src/server/chess/engine.js';

/** What the school teaches must be right: the rules check every move, the engine every claim. */
let engine: ChessEngine;
beforeAll(() => {
  engine = new ChessEngine({ size: 2 });
});
afterAll(() => engine.close());

const NODES = 60_000;
/** A position's value for whoever is to move; mate counts as very much. */
const value = async (fen: string, nodes = NODES): Promise<number> => (await engine.search(fen, { nodes }))[0]?.cp ?? 0;
/** Several at a time, but never more than the engine's queue takes. */
async function each<T>(list: readonly T[], fn: (x: T) => Promise<void>): Promise<void> {
  const todo = [...list];
  await Promise.all(Array.from({ length: 6 }, async () => { for (let x = todo.shift(); x !== undefined; x = todo.shift()) await fn(x); }));
}

describe('traps', () => {
  it('the bait loses, the answer holds, and the marks are right', async () => {
    const check = async (t: (typeof TRAPS)[number], nodes: number): Promise<string[]> => {
      const problems: string[] = [];
      const { end } = playLine(START_FEN, t.line);
      if (end.turn === t.by) problems.push(`${t.id}: it isn't the player's move`);
      const after = async (san: string) => -(await value(toFen(play(end, moveFromSan(end, san)!)), nodes));
      const answers = await Promise.all(t.answer.map(after));
      const good = Math.max(...answers);
      // Not always the very best move, but one after which the player stands no worse than before the trap.
      for (const [i, a] of answers.entries()) if (good - a > 130 && a < 0) problems.push(`${t.id}: ${t.answer[i]} isn't a good answer (${a} against ${good})`);
      for (const b of t.bait) {
        const line = playLine(play(end, moveFromSan(end, b.move)!), b.then);
        const over = endOf(line.end);
        if (b.then.endsWith('#') !== (over === 'mate')) problems.push(`${t.id}: ${b.then} and mate`);
        // At the end of its line whoever set the trap is clearly better.
        const now = over ? 1000 : (line.end.turn === t.by ? 1 : -1) * (await value(toFen(line.end), nodes));
        if (now < 40) problems.push(`${t.id}: ${b.move} doesn't lose (${now})`);
        if (over !== 'mate' && good - (await after(b.move)) < 25) problems.push(`${t.id}: ${b.move} is no worse than the answer`);
      }
      if (t.skills.some((s) => !isSkill(s))) problems.push(`${t.id}: skills`);
      return problems;
    };
    // A short look first; what it disputes gets a long one, which decides.
    const disputed: (typeof TRAPS)[number][] = [];
    await each(TRAPS, async (t) => void ((await check(t, NODES * 2)).length && disputed.push(t)));
    const problems: string[] = [];
    await each(disputed, async (t) => void problems.push(...(await check(t, 900_000))));
    expect(problems).toEqual([]);
    expect(trapOf('legal')?.name).toContain('Légal');
  });
});

describe('lessons', () => {
  it('positions, questions and links are in order', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      expect(l.skills.every(isSkill), l.id).toBe(true);
      if (l.game) expect(gameOf(l.game), l.id).toBeDefined();
      for (const [i, s] of l.steps.entries()) {
        const at = `${l.id} #${i + 1}`;
        if (s.kind === 'quiz') expect(s.right < s.options.length, at).toBe(true);
        if (s.kind === 'puzzles') expect(DRILLED.includes(s.skill), at).toBe(true);
        if (!('at' in s) || !s.at) continue;
        const p = positionOf(s.at);
        expect(inCheck(p, other(p.turn)), at).toBe(false);
        for (const m of 'marks' in s && s.marks ? s.marks.split(' ') : []) expect(squareOf(m) >= 0 && squareOf(m) < 64, `${at} ${m}`).toBe(true);
        for (const a of s.kind === 'show' && s.arrows ? s.arrows.split(' ') : []) expect(a, at).toMatch(/^[a-h][1-8][a-h][1-8]$/);
      }
    }
    expect(lessonOf('fork')?.stage).toBe(2);
    expect(lessonsFor('fork')[0].id).toBe('fork');
  });

  it('every move to find is legal, written properly, and as good as the lesson says', { timeout: 60_000 }, async () => {
    const problems: string[] = [];
    const finds = LESSONS.flatMap((l) => l.steps.flatMap((s, i) => (s.kind === 'find' ? [{ id: `${l.id} #${i + 1}`, s }] : [])));
    await each(finds, async ({ id, s }) => {
      const p = positionOf(s.at);
      const { moves, before } = playLine(p, s.line);
      moves.forEach((m, i) => sanOf(before[i], m) !== s.line.split(' ')[i] && problems.push(`${id}: ${s.line.split(' ')[i]} is ${sanOf(before[i], m)}`));
      for (const a of s.also ?? []) {
        const m = moveFromSan(p, a);
        if (!m || sanOf(p, m) !== a) problems.push(`${id}: ${a} is ${m ? sanOf(p, m) : 'not a move'}`);
      }
      // Two ways of being ten points up are equally good.
      const worse = async (nodes: number) => Math.min(1000, (await engine.search(toFen(p), { nodes }))[0].cp) - Math.min(1000, (await engine.search(toFen(p), { nodes: nodes / 2, only: [uciOf(moves[0])] }))[0].cp);
      // The point of some famous moves lies deeper than a quick look sees.
      if ((await worse(NODES * 2)) > 110 && (await worse(2_000_000)) > 110) problems.push(`${id}: ${s.line.split(' ')[0]} isn't good enough`);
    });
    expect(problems).toEqual([]);
  });

  it('what is to be played out can be won, or held', async () => {
    for (const l of LESSONS) {
      for (const [i, s] of l.steps.entries()) {
        if (s.kind !== 'play') continue;
        const p = positionOf(s.at);
        const cp = await value(toFen(p), NODES * 2);
        const mine = s.goal === 'win' && s.at.includes(' b ') ? -cp : cp;
        expect(s.goal === 'draw' ? Math.abs(mine) < 120 : mine > 300, `${l.id} #${i + 1}: ${mine}`).toBe(true);
      }
    }
  });
});

describe('openings', () => {
  it('every line is legal, commented, and leaves both sides alive', async () => {
    await each(OPENINGS, async (o) => {
      const { end, moves, before } = playLine(START_FEN, o.line.map(([san]) => san).join(' '));
      moves.forEach((m, i) => expect(sanOf(before[i], m), o.id).toBe(o.line[i][0]));
      expect(o.line.every(([, why]) => why.length > 2), o.id).toBe(true);
      const cp = (end.turn === 'w' ? 1 : -1) * (await value(toFen(end)));
      expect(Math.abs(cp) < 190, `${o.id}: ${cp}`).toBe(true);
      for (const t of o.traps ?? []) expect(trapOf(t), `${o.id}: ${t}`).toBeDefined();
      expect(o.side === 'b' ? o.against : 'e4', o.id).toBeDefined();
    });
    expect(openingOf('slav')?.name).toBe('Slav Defence');
  });

  it('theory knows them by name, and every style has openings of its own', () => {
    const book = new OpeningBook();
    const at = (line: string) => {
      const p = playLine(START_FEN, line).end;
      return toFen(p).split(' ').slice(0, 3).join(' ');
    };
    expect(book.nameOf(`${at('e4 e5 Nf3 Nc6 Bb5')} -`)).toBe('Ruy Lopez');
    const start = `${START_FEN.split(' ').slice(0, 3).join(' ')} -`;
    expect(book.has(start, 'e2e4')).toBe(true);
    expect(book.has(start, 'e2e5')).toBe(false);
    for (const s of STYLES) {
      expect(book.moves(start, s.book.white).length, s.id).toBeGreaterThan(0);
      expect(book.moves(`${at('e4')} -`, s.book.e4).length, s.id).toBeGreaterThan(0);
      expect(book.moves(`${at('d4')} -`, s.book.d4).length, s.id).toBeGreaterThan(0);
      expect(gameOf(s.game), s.id).toBeDefined();
    }
  });
});

describe('classic games', () => {
  it('are legal to the end, with notes on real moves', () => {
    for (const g of GAMES) {
      const { moves, before, end } = playLine(START_FEN, g.moves);
      const sans = g.moves.split(' ');
      moves.forEach((m, i) => expect(sanOf(before[i], m), g.id).toBe(sans[i]));
      expect(g.moves.endsWith('#'), g.id).toBe(endOf(end) === 'mate');
      for (const k of [...Object.keys(g.notes), ...Object.keys(g.ask)]) expect((parseInt(k, 10) - 1) * 2 + (k.endsWith('b') ? 1 : 0), `${g.id} ${k}`).toBeLessThan(sans.length);
      // The hero is the one whose moves are asked for.
      for (const k of Object.keys(g.ask)) expect(k.at(-1), `${g.id} ${k}`).toBe(g.hero);
    }
  });
});

describe('tips', () => {
  it('three depths for every skill, and nothing said twice', () => {
    const all = SKILLS.flatMap((s) => TIPS[s.id].flat());
    expect(new Set(all).size).toBe(all.length);
    for (const s of SKILLS) for (const list of TIPS[s.id]) expect(list.length, s.id).toBeGreaterThan(0);
    for (const s of STYLES) for (const list of s.beat) expect(list.length, s.id).toBeGreaterThan(0);
    expect(parseFen(START_FEN).turn).toBe('w');
  });
});
