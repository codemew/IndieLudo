import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ChessSchool, type SchoolOptions, type StartRequest } from '../src/server/chess/school.js';
import { openDb, type DB } from '../src/server/db.js';
import { LESSONS } from '../src/shared/chess/lessons.js';
import { openingOf } from '../src/shared/chess/openings.js';
import { START_FEN, moveFromSan, parseFen, playLine, toFen, uciOf } from '../src/shared/chess/rules.js';
import type { TrainingView } from '../src/shared/chess/school.js';
import { trapOf } from '../src/shared/chess/traps.js';
import { fakeEngine, type FakeEngine } from './chessHelpers.js';

const DAY = 24 * 3600_000;
let db: DB;
let engine: FakeEngine;
let school: ChessSchool;
let now = 100 * DAY;
let last: TrainingView;
let logs: string[];

/** Without theory, so that the script alone decides what the computer plays. */
const noBook = { nameOf: () => undefined, has: () => false, moves: () => [] };
function open(over: Partial<SchoolOptions> = {}, book = false): ChessSchool {
  const s = new ChessSchool({ db, engine, paceMs: 0, random: () => 0.5, now: () => now, log: (m) => logs.push(m), send: (_, v) => (last = structuredClone(v)), ...over });
  if (!book) (s as unknown as { bookCache: unknown }).bookCache = noBook;
  return s;
}
const until = async (ok: () => boolean) => {
  for (let i = 0; i < 400 && !ok(); i++) await new Promise((r) => setTimeout(r, 1));
  if (!ok()) throw new Error(`still ${last?.phase}: ${JSON.stringify(last?.say)}`);
};
/** Until the teacher has said what there is to say. */
const settled = async () => {
  await until(() => ['you', 'wrong', 'over'].includes(last.phase));
  await new Promise((r) => setTimeout(r, 15));
};
const uci = (san: string) => uciOf(moveFromSan(parseFen(last.fen), san)!);
const begin = async (req: StartRequest = {}) => {
  last = school.start(1, { style: 'chick', strength: 400, side: 'w', help: 'full', ...req });
  await settled();
  return last;
};
const move = async (san: string) => {
  void school.move(1, { gameId: last.id, version: last.version, uci: uci(san) });
  await settled();
  return last;
};
const ref = () => ({ gameId: last.id, version: last.version });
/** A script of the computer's moves, written as in books. */
const script = (line: string, side: 'w' | 'b' = 'b') => {
  const { moves, before } = playLine(START_FEN, line);
  engine.replies = moves.flatMap((m, i) => (before[i].turn === side ? [uciOf(m)] : []));
};

beforeEach(() => {
  db = openDb(':memory:');
  for (const id of [1, 2]) db.prepare('INSERT INTO users (id, username, created_at, last_seen) VALUES (?, ?, 0, 0)').run(id, `u${id}`);
  engine = fakeEngine();
  logs = [];
  now = 100 * DAY;
  school = open();
  school.setLevel(1, 1);
});
afterEach(() => school.close());

describe('coming in', () => {
  it('says how well one plays, and gets a plan', () => {
    expect(school.home(2).rating).toBeNull();
    const h = school.setLevel(2, 3);
    expect(h).toMatchObject({ rating: 1400, puzzles: 1400, current: null, past: [], days: 1 });
    expect(h.plan.length).toBeGreaterThan(2);
    expect(() => school.setLevel(2, 9)).toThrow('BAD_PAYLOAD');
    expect(() => school.setHelp(2, 'loud')).toThrow('BAD_PAYLOAD');
    now += DAY;
    expect(school.home(2).days).toBe(2);
  });

  it('refuses what it doesn’t know', () => {
    for (const [req, code] of [[{ trap: 'x' }, 'NOT_FOUND'], [{ opening: 'x' }, 'NOT_FOUND'], [{ lesson: 'fork', step: 0 }, 'NOT_FOUND'], [{ style: 'x' }, 'BAD_PAYLOAD'], [{ help: 'x' }, 'BAD_PAYLOAD'], [{ strength: 90 }, 'BAD_PAYLOAD']] as const) expect(() => school.start(1, req), code).toThrow(code);
  });
});

describe('a game with the teacher', () => {
  it('a queen put where she can be taken: why, a second try, and a card for later', async () => {
    script('e4 e5 Qh5 Nc6 Qxe5+ Nxe5 a3 a6');
    await begin();
    expect(last.chat).toBeTruthy();
    expect(last.say[0].title).toContain('Pip');
    await move('e4');
    expect(last.moves.map((m) => m.san)).toEqual(['e4', 'e5']);
    await move('Qh5');
    await move('Qxe5+');
    expect(last.phase).toBe('wrong');
    expect(last.retry).toBe(true);
    expect(last.say[0]).toMatchObject({ tone: 'bad', skill: 'hanging' });
    expect(last.say[0].text).toContain('On e5 your queen can be taken by the knight on c6');
    // What the engine thinks of the position is told to nobody during the game.
    expect(last.moves.some((m) => m.chance !== undefined || m.lost !== undefined)).toBe(false);
    expect(school.home(1).cardsDue).toBe(1);

    school.again(1, ref());
    expect(last).toMatchObject({ phase: 'you', used: { retries: 1 } });
    expect(last.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Qh5', 'Nc6']);
    // The same mistake again: one card, and it counts once.
    await move('Qxe5+');
    expect(last.phase).toBe('wrong');
    expect(school.home(1).cardsTotal).toBe(1);
    expect(school.home(1).skills.find((s) => s.id === 'hanging')?.missed).toBe(1);
    school.keep(1, ref());
    await settled();
    expect(last.moves.at(-1)?.san).toBe('Nxe5');
    expect(last.moves[4]).toMatchObject({ verdict: 'blunder', helped: true });

    // The card, as an exercise.
    const [card] = school.drill(1, { cards: true, count: 5 });
    expect(card).toMatchObject({ from: 'card', skill: 'hanging', played: 'h5e5' });
    expect(card.moves).toHaveLength(1);
    expect(school.solved(1, { id: card.id, from: 'card', ok: false }).tip).toBeTruthy();
    now += DAY;
    expect(school.solved(1, { id: card.id, from: 'card', ok: true })).toMatchObject({ rating: 700 });
    expect(() => school.solved(1, { id: '999', from: 'card', ok: true })).toThrow('NOT_FOUND');
  });

  it('hints come one at a time, and the last one makes an exercise', async () => {
    await begin();
    const left = last.hintsLeft;
    expect(left).toBe(4);
    const seen = new Set<string>();
    for (let i = 1; i <= 4; i++) {
      await school.help(1, ref());
      expect(last.hint?.title).toBe(`💡 Hint ${i} of 4`);
      expect(last.hintsLeft).toBe(left - i);
      seen.add(last.hint!.text);
    }
    expect(seen.size).toBe(4);
    await expect(school.help(1, ref())).rejects.toThrow('NO_MORE_HINTS');
    expect(school.home(1).cardsTotal).toBe(1);
    // A strong player gets a push in the right direction, and no answers.
    school.setLevel(1, 5);
    await begin({ strength: 2100 });
    expect(last.hintsLeft).toBeLessThan(4);
  });

  it('checkmate, the report, and the game among the past ones', async () => {
    script('e4 e5 Bc4 Nc6 Qh5 Nf6');
    await begin();
    for (const san of ['e4', 'Bc4', 'Qh5']) await move(san);
    // The mate is there: a beginner is asked to look, without being told where.
    expect(last.say.map((s) => s.title)).toContain('✨ A chance');
    expect(JSON.stringify(last.say)).not.toContain('Qxf7');
    await move('Qxf7#');
    expect(last).toMatchObject({ phase: 'over', result: { score: 1, how: 'mate' } });
    expect(last.report).toMatchObject({ rating: { counted: false }, accuracy: 100 });
    expect(last.report!.next.length).toBeGreaterThan(0);
    expect(last.moves.at(-1)).toMatchObject({ lost: 0, chance: 99.9 });
    const h = school.home(1);
    expect(h.current).toBeNull();
    expect(h.past[0]).toMatchObject({ score: 1, moves: 4, style: 'chick' });
    // It can be looked at again, but not played on.
    expect(school.open(1, last.id).phase).toBe('over');
    expect(() => school.open(2, last.id)).toThrow('NO_GAME');
    expect(() => school.again(1, ref())).toThrow('GAME_OVER');
    school.resign(1, last.id);
    expect(school.home(1).past).toHaveLength(1);
  });

  it('a whole game counts: rating, style, opening and habits', async () => {
    script('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6');
    school.close();
    school = open({}, true);
    // Its own book is off for a strength this low after two moves; the script goes on.
    await begin();
    for (const san of ['e4', 'Nf3', 'Bc4', 'c3', 'd3', 'O-O', 'Re1', 'Bb3', 'h3']) {
      if (!moveFromSan(parseFen(last.fen), san)) break;
      await move(san);
      if (last.phase === 'wrong') {
        school.keep(1, ref());
        await settled();
      }
      if (engine.replies.length === 0) break;
    }
    while (last.phase === 'you' && last.moves.length < 18) {
      const p = parseFen(last.fen);
      const quiet = ['a3', 'h3', 'Kh1', 'Kg1', 'a4', 'Kh2', 'b3', 'g3', 'Nbd2', 'd3'].find((s) => moveFromSan(p, s));
      if (!quiet) break;
      await move(quiet);
      if ((last.phase as string) === 'wrong') {
        school.keep(1, ref());
        await settled();
      }
    }
    school.resign(1, last.id);
    expect(last.result).toEqual({ score: 0, how: 'resign' });
    expect(last.report!.rating).toMatchObject({ before: 700, counted: true });
    expect(last.report!.rating.after).toBeLessThan(700);
    const h = school.home(1);
    expect(h.games).toBe(1);
    expect(h.styles.find((s) => s.id === 'chick')).toMatchObject({ met: true, lost: 1 });
    expect(h.past[0].opening).toBeTruthy();
  });

  it('stopping a game that hardly began leaves no trace', async () => {
    await begin();
    const { id } = last;
    school.resign(1, id);
    expect(last.phase).toBe('over');
    expect(last.result).toBeUndefined();
    expect(school.home(1)).toMatchObject({ current: null, past: [] });
    // Starting another one ends the one before.
    await begin();
    const first = last.id;
    await begin();
    expect(last.id).not.toBe(first);
    expect(() => school.open(1, first)).toThrow('NO_GAME');
  });

  it('draws are draws', async () => {
    // Knights out and back, three times over.
    script('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8');
    await begin({ help: 'after' });
    for (const san of ['Nf3', 'Ng1', 'Nf3', 'Ng1']) await move(san);
    expect(last.result).toEqual({ score: 0.5, how: 'repetition' });
  });

  it('only their own game, only their own turn, only the newest version', async () => {
    script('e4 e5');
    await begin();
    const { id, version } = last;
    expect(() => school.move(2, { gameId: id, version, uci: 'e2e4' })).toThrow('NO_GAME');
    expect(() => school.move(1, { gameId: 'x', version, uci: 'e2e4' })).toThrow('NO_GAME');
    expect(() => school.move(1, { gameId: id, version, uci: 'e2e5' })).toThrow('ILLEGAL_MOVE');
    expect(() => school.move(1, { gameId: id, version: 99, uci: 'e2e4' })).toThrow('STALE_VERSION');
    expect(() => school.again(1, ref())).toThrow('NOT_YOUR_TURN');
    void school.move(1, { gameId: id, version, uci: 'e2e4' });
    expect(() => school.move(1, { gameId: id, version: version + 1, uci: 'd2d4' })).toThrow('NOT_YOUR_TURN');
    await settled();
  });
});

describe('how much the teacher talks', () => {
  it('quiet: nothing during the game, everything afterwards', async () => {
    script('e4 e5 Qh5 Nc6 Qxe5+ Nxe5 Nf3 Nxf3+');
    await begin({ help: 'after' });
    for (const san of ['e4', 'Qh5', 'Qxe5+', 'Nf3']) {
      await move(san);
      expect(last.say).toEqual([]);
      expect(last.phase).toBe('you');
      expect(last.moves.some((m) => m.verdict || m.note)).toBe(false);
    }
    school.resign(1, last.id);
    expect(last.moves[4]).toMatchObject({ verdict: 'blunder', best: expect.any(String), note: { tone: 'bad' } });
    expect(last.report!.moments).toContain(4);
    expect(last.report!.moral.length).toBeGreaterThan(10);
  });

  it('can be changed in the middle, even while the engine is looking', async () => {
    script('e4 e5');
    await begin();
    void school.move(1, { ...ref(), uci: 'e2e4' });
    school.setHelp(1, 'after');
    await settled();
    expect(last.help).toBe('after');
    await begin({ help: undefined });
    expect(last.help).toBe('after');
  });

  it('a club player is asked, a beginner is told', async () => {
    school.setLevel(1, 3);
    script('e4 e5 Qh5 Nc6');
    await begin();
    await move('e4');
    await move('Qh5');
    await move('Qxe5+');
    expect(last.phase).toBe('wrong');
    expect(last.say[0].text).toMatch(/^Look at e5 again/);
    expect(last.say[0]).toMatchObject({ later: true, more: expect.stringContaining('knight on c6') });
  });

  it('what they threaten is pointed out until the player sees it alone', async () => {
    script('Nc3 e5 Nf3 e4');
    await begin();
    await move('Nc3');
    await move('Nf3');
    expect(last.say[0]).toMatchObject({ tone: 'warn', title: '👁️ Look out', text: 'They threaten to take your knight on f3.' });
    // The same with the skill learned: not a word.
    script('Nc3 e5 Nf3 e4');
    school.records.change(1, (l) => (l.skills.threats = { ok: 9, missed: 0, streak: 9, learned: true, tier: 1, at: 0 }));
    await begin();
    await move('Nc3');
    await move('Nf3');
    expect(last.say.some((s) => s.tone === 'warn')).toBe(false);
  });

  it('a small mistake is explained, and the words stay while the computer answers', async () => {
    script('Nc3 e5 Nf3 e4 Nd4 d6');
    await begin();
    for (const san of ['Nc3', 'Nf3', 'Nd4']) await move(san);
    expect(last.moves[4].verdict).toBe('inaccuracy');
    expect(last.phase).toBe('you');
    expect(last.say).toContainEqual(expect.objectContaining({ title: 'Not quite', skill: 'repeat' }));
  });

  it('a skill used often enough is learned, with a tip one step further', async () => {
    school.records.change(1, (l) => (l.skills.threats = { ok: 7, missed: 1, streak: 7, tier: 0, at: 0 }));
    script('Nc3 e5 Nf3 e4 Nxe4 d6');
    await begin();
    for (const san of ['Nc3', 'Nf3', 'Nxe4']) await move(san);
    expect(last.say.map((s) => s.title)).toContain('👁️ Learned: seeing threats');
    school.resign(1, last.id);
    expect(last.report!.learned).toEqual(['threats']);
  });
});

describe('traps', () => {
  const t = trapOf('legal')!;
  it('fall for it once, know it the next time', async () => {
    await begin({ trap: 'legal', help: 'after' });
    // Everything is on the board, and the computer has just set it.
    expect(last).toMatchObject({ you: t.by === 'w' ? 'b' : 'w', purpose: { kind: 'trap', id: 'legal' }, given: t.line.split(' ').length - 1, help: 'some' });
    expect(last.moves).toHaveLength(last.given + 1);
    expect(last.say[0]).toMatchObject({ tone: 'trap', text: t.warn });
    await move(t.bait[0].move);
    expect(last.phase).toBe('wrong');
    expect(last.say[0]).toMatchObject({ tone: 'trap', title: `🪤 ${t.name}`, text: t.bait[0].why });
    expect(last.chat).toBeTruthy();
    school.again(1, ref());
    await move(t.answer[0]);
    expect(school.home(1).traps.find((x) => x.id === 'legal')).toMatchObject({ fell: 1, learned: false });
    // An exercise leaves no game behind when it ends.
    school.resign(1, last.id);
    expect(school.home(1).past).toEqual([]);

    await begin({ trap: 'legal' });
    expect(last.say[0].text).toContain('You have stood here before');
    await move(t.answer[0]);
    expect(last.say.map((s) => s.title)).toContain(`🪤 Trap avoided: ${t.name}`);
    await begin({ trap: 'legal' });
    await move(t.answer[0]);
    expect(school.home(1).traps.find((x) => x.id === 'legal')).toMatchObject({ fell: 1, avoided: 2, learned: true });
    // Learned: no warning any more.
    await begin({ trap: 'legal' });
    expect(last.say.some((s) => s.tone === 'trap' && s.text === t.warn)).toBe(false);
  });
});

describe('openings', () => {
  it('the main line, move by move, and what it is about', async () => {
    const o = openingOf('italian')!;
    await begin({ opening: 'italian', style: undefined });
    expect(last).toMatchObject({ you: 'w', style: 'owl', hintsLeft: 3 });
    expect(last.say[0].title).toBe(`📖 ${o.name}`);
    // Another move: allowed, but not what is practised here.
    await move('d4');
    expect(last.phase).toBe('wrong');
    expect(last.say[0].more).toContain('The main line is e4');
    school.again(1, ref());
    await school.help(1, ref());
    await school.help(1, ref());
    await school.help(1, ref());
    expect(last.hint?.text).toBe('e4.');
    for (const [i, [san]] of o.line.entries()) if (i % 2 === 0) await move(san);
    expect(last.say.map((s) => s.title)).toContain(`📖 ${o.name}: learned`);
    expect(school.home(1).openings.find((x) => x.id === 'italian')?.done).toBe(true);
    // For Black the computer plays White's part.
    await begin({ opening: 'carokann', side: undefined });
    expect(last).toMatchObject({ you: 'b' });
    expect(last.moves[0].san).toBe('e4');
  });
});

describe('lessons', () => {
  const task = (goal: string) => {
    for (const l of LESSONS) for (const [step, s] of l.steps.entries()) if (s.kind === 'play' && s.goal === goal) return { lesson: l.id, step };
    throw new Error(goal);
  };
  it('positions to play out', async () => {
    for (const goal of ['mate', 'win', 'draw']) {
      await begin({ ...task(goal), help: undefined });
      expect(last.purpose).toMatchObject({ kind: 'lesson', goal });
      expect(last.strength).toBe(2400);
      expect(last.say[0].title).toBe('🎯 Your task');
    }
    school.lessonDone(1, 'fork');
    expect(school.home(1).lessons).toEqual(['fork']);
    expect(() => school.lessonDone(1, 'nothing')).toThrow('NOT_FOUND');
  });

  it('a draw held is a task done, a stalemate in a won position isn’t', async () => {
    await begin({ ...task('mate') });
    const g = (school as unknown as { live: Map<string, { fen: string; start: string; you: string; moves: unknown[]; phase: string; purpose: { goal: string } }> }).live.get(last.id)!;
    const at = (fen: string, goal: string) => {
      Object.assign(g, { fen, start: fen, you: 'w', moves: [], phase: 'you', purpose: { ...g.purpose, goal } });
      last = { ...last, fen };
    };
    // The queen takes the last square from the king without giving check.
    at('7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'mate');
    await move('Qg6');
    expect(last.result).toEqual({ score: 0.5, how: 'stalemate' });
    expect(last.moves.at(-1)?.note?.text).toContain('Stalemate');
  });
});

describe('exercises', () => {
  it('of one skill, of an opening, or mixed; the exercise rating follows', () => {
    const forks = school.drill(1, { skill: 'fork', count: 4 });
    expect(forks).toHaveLength(4);
    expect(forks.every((d) => d.skill === 'fork')).toBe(true);
    expect(school.drill(1, { opening: 'italian', count: 3 })).toHaveLength(3);
    expect(school.drill(1, { count: 5 })).toHaveLength(5);
    expect(() => school.drill(1, { skill: 'x', count: 1 })).toThrow('BAD_PAYLOAD');
    expect(() => school.drill(1, { opening: 'x', count: 1 })).toThrow('NOT_FOUND');
    const up = school.solved(1, { id: forks[0].id, from: 'puzzle', ok: true }).rating;
    expect(up).toBeGreaterThan(700);
    // Twice the same one counts once.
    expect(school.solved(1, { id: forks[0].id, from: 'puzzle', ok: true }).rating).toBe(up);
    const down = school.solved(1, { id: forks[1].id, from: 'puzzle', ok: false });
    expect(down.rating).toBeLessThan(up);
    expect(down.tip).toBeTruthy();
    expect(() => school.solved(1, { id: 'none', from: 'puzzle', ok: true })).toThrow('NOT_FOUND');
    // And they aren't given again soon.
    expect(school.drill(1, { skill: 'fork', count: 12 }).some((d) => [forks[0].id, forks[1].id].includes(d.id))).toBe(false);
  });
});

describe('when something goes wrong', () => {
  it('without the engine the game still goes on', async () => {
    engine.broken = true;
    await begin();
    await move('e4');
    expect(last.phase).toBe('you');
    expect(last.moves).toHaveLength(2);
    expect(logs.some((l) => l.includes('the engine failed'))).toBe(true);
    await expect(school.help(1, ref())).rejects.toThrow('no engine');
    engine.broken = false;
    await school.help(1, ref());
    expect(last.hint).toBeTruthy();
  });

  it('a restart in the middle: the move being looked at, and the computer’s turn', async () => {
    script('e4 e5 Nf3 Nc6');
    await begin();
    void school.move(1, { ...ref(), uci: 'e2e4' });
    expect(last.phase).toBe('judging');
    school.close();
    school = open();
    const h = school.home(1);
    expect(h.current).toMatchObject({ style: 'chick', moves: 1 });
    await settled();
    expect(last.moves.map((m) => m.san)).toEqual(['e4', 'e5']);
    // Now with the computer to move.
    const row = db.prepare('SELECT data FROM chess_games WHERE id = ?').get(last.id) as { data: string };
    const g = JSON.parse(row.data);
    g.moves.pop();
    Object.assign(g, { phase: 'cpu', fen: toFen(playLine(START_FEN, 'e4').end) });
    school.close();
    db.prepare('UPDATE chess_games SET data = ?').run(JSON.stringify(g));
    school = open();
    engine.replies = ['c7c5'];
    last = school.open(1, g.id);
    await settled();
    expect(last.moves.map((m) => m.san)).toEqual(['e4', 'c5']);
  });

  it('keeps the last sixty games', async () => {
    const add = db.prepare('INSERT INTO chess_games (id, user_id, data, finished, updated_at) VALUES (?, 1, ?, 1, ?)');
    for (let i = 0; i < 70; i++) add.run(`g${i}`, JSON.stringify({ id: `g${i}`, moves: [], you: 'w', style: 'fox', strength: 800, createdAt: i }), i);
    await begin();
    expect((db.prepare('SELECT COUNT(*) AS n FROM chess_games WHERE finished = 1').get() as { n: number }).n).toBe(60);
    expect(school.home(1).past).toHaveLength(12);
    expect(school.home(1).past[0].id).toBe('g69');
  });
});
