import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, type DB } from '../src/server/db.js';
import { CARD_DAYS, Records, cardDrill, choosePuzzles, flavoursOf, helpOf, homeOf, insightsOf, knows, matchFor, metTrap, newLearner, nextLesson, nextOpening, nextStyle, nextTrap, planFor, practised, puzzleDrill, rate, ratingOf, tipOn, trapLearned, visited, weakest, type Learner, type Puzzle } from '../src/server/chess/learner.js';
import { LESSONS } from '../src/shared/chess/lessons.js';
import { OPENINGS } from '../src/shared/chess/openings.js';
import { stageOf, streakFor, type SkillId } from '../src/shared/chess/skills.js';
import { STYLES } from '../src/shared/chess/styles.js';
import { TIPS } from '../src/shared/chess/tips.js';
import { TRAPS } from '../src/shared/chess/traps.js';

const DAY = 24 * 3600_000;
const learner = (over: Partial<Learner> = {}): Learner => ({ ...newLearner(), rating: 1000, ...over });

describe('learning from mistakes', () => {
  it('a skill is learned after enough good answers in a row, and lost again with a mistake', () => {
    const l = learner();
    const need = streakFor('fork');
    for (let i = 1; i < need; i++) expect(practised(l, 'fork', true, i)).toBeNull();
    practised(l, 'fork', false, 5);
    expect(l.skills.fork).toMatchObject({ streak: 0, missed: 1 });
    for (let i = 1; i < need; i++) expect(practised(l, 'fork', true, i)).toBeNull();
    expect(practised(l, 'fork', true, 9)).toBe('learned');
    expect(knows(l, 'fork')).toBe(true);
    practised(l, 'fork', false, 10);
    expect(knows(l, 'fork')).toBe(false);
    // Seen in every game, so more is asked for.
    expect(streakFor('hanging')).toBeGreaterThan(need);
  });

  it('whoever has learned something gets the deeper tips', () => {
    const l = learner();
    expect(TIPS.fork[0]).toContain(tipOn(l, 'fork'));
    for (let i = 0; i < streakFor('fork'); i++) practised(l, 'fork', true, i);
    expect(TIPS.fork[1]).toContain(tipOn(l, 'fork'));
    let step: string | null = null;
    for (let i = 0; i < 10 && step !== 'deeper'; i++) step = practised(l, 'fork', true, i);
    expect(step).toBe('deeper');
    expect(TIPS.fork[2]).toContain(tipOn(l, 'fork'));
    // A mistake after that starts them again a step earlier.
    practised(l, 'fork', false, 1);
    practised(l, 'fork', false, 2);
    expect(TIPS.fork[1]).toContain(tipOn(l, 'fork'));
  });

  it('tips come round before any is repeated', () => {
    const l = learner();
    const n = TIPS.pin[0].length;
    expect(new Set(Array.from({ length: n }, () => tipOn(l, 'pin'))).size).toBe(n);
    // A strong player doesn't hear the basics unless they miss them.
    const strong = learner({ rating: 1800 });
    expect(TIPS.pin[1]).toContain(tipOn(strong, 'pin'));
    practised(strong, 'pin', false, 1);
    expect(TIPS.pin[0]).toContain(tipOn(strong, 'pin'));
  });

  it('the weakest skill is the one missed most often, at this level', () => {
    const l = learner({ rating: 700 });
    expect(weakest(l)).toBeUndefined();
    practised(l, 'hanging', false, 1);
    practised(l, 'fork', false, 1);
    practised(l, 'fork', false, 1);
    expect(weakest(l)).toBe('fork');
    expect(weakest(l, (s) => s === 'hanging')).toBe('hanging');
    // Something for masters doesn't matter to a beginner yet.
    for (let i = 0; i < 5; i++) practised(l, 'bishops', false, 1);
    expect(weakest(l)).toBe('fork');
  });
});

describe('the rating', () => {
  it('moves towards what the results say, and less with help', () => {
    const alone = learner({ games: 30 });
    const helped = learner({ games: 30 });
    rate(alone, 1000, 1, 0);
    rate(helped, 1000, 1, 2);
    expect(alone.rating!).toBeGreaterThan(helped.rating!);
    expect(helped.rating!).toBeGreaterThan(1000);
    // A win against someone much weaker, with a lot of help, still costs nothing.
    const much = learner({ games: 30 });
    rate(much, 400, 1, 9);
    expect(much.rating).toBe(1000);
    const lost = learner({ games: 0 });
    rate(lost, 1000, 0, 0);
    expect(lost.rating).toBe(972);
    expect(lost.history).toEqual([972]);
    const low = learner({ rating: 300 });
    rate(low, 400, 0, 0);
    expect(low.rating).toBe(300);
  });

  it('decides the opponent, and how much the teacher talks', () => {
    expect(matchFor(learner({ rating: 1010 }))).toBe(1050);
    expect(matchFor(learner({ rating: 300 }))).toBe(400);
    expect(matchFor(learner({ rating: 3000 }))).toBe(2800);
    expect([700, 1500, 2100].map((rating) => helpOf(learner({ rating })))).toEqual(['full', 'some', 'after']);
    expect(helpOf(learner({ rating: 2100, help: 'full' }))).toBe('full');
    expect(ratingOf(newLearner())).toBe(700);
  });
});

describe('what comes next', () => {
  it('every style is met in turn, then the one that gives the most trouble', () => {
    const l = learner({ rating: 700 });
    const met: string[] = [];
    for (let i = 0; i < STYLES.length; i++) {
      const id = nextStyle(l);
      met.push(id);
      l.styles[id] = { won: 1, drawn: 0, lost: 0, best: 750 };
    }
    expect(met).toEqual(STYLES.map((s) => s.id));
    l.styles.snake = { won: 1, drawn: 0, lost: 6, best: 750 };
    expect(nextStyle(l)).toBe('snake');
    // One that isn't beaten stays for three games, then someone else gets a turn.
    const m = learner({ rating: 700, styles: { chick: { won: 0, drawn: 0, lost: 2, best: 0 } } });
    expect(nextStyle(m)).toBe('chick');
    m.styles.chick!.lost = 3;
    expect(nextStyle(m)).toBe('fox');
    // A beginner's opponent is no use to a club player.
    expect(nextStyle(learner({ rating: 1500 }))).toBe('fox');
  });

  it('traps: the ones they fell for first, and never the learned ones', () => {
    const l = learner({ rating: 700 });
    const first = nextTrap(l, undefined, () => 0)!;
    expect(first.stage).toBe(1);
    const other = TRAPS.find((t) => t.stage === 2 && t.by === 'w')!;
    metTrap(l, other.id, true);
    expect(nextTrap(l)?.id).toBe(other.id);
    expect(nextTrap(l, 'b')?.by).toBe('b');
    metTrap(l, other.id, false);
    expect(trapLearned(l, other.id)).toBe(false);
    metTrap(l, other.id, false);
    expect(trapLearned(l, other.id)).toBe(true);
    expect(nextTrap(l, undefined, () => 0)?.id).toBe(first.id);
    expect(nextTrap(learner({ rating: 1700 }), undefined, () => 0)!.stage).toBeGreaterThan(1);
    for (const t of TRAPS) l.traps[t.id] = { fell: 0, avoided: 2, streak: 2 };
    expect(nextTrap(l)).toBeUndefined();
  });

  it('lessons: about the weakest skill, then in order', () => {
    const l = learner({ rating: 700 });
    expect(nextLesson(l)?.id).toBe(LESSONS.find((x) => x.stage === 1)?.id);
    practised(l, 'fork', false, 1);
    expect(nextLesson(l)).toMatchObject({ id: 'fork', why: expect.stringContaining('Fork') });
    l.lessons.fork = 1;
    expect(nextLesson(l)?.id).not.toBe('fork');
    for (const x of LESSONS) l.lessons[x.id] = 1;
    expect(nextLesson(l)).toBeUndefined();
  });

  it('openings: one for White, then answers to both first moves, to their taste', () => {
    const l = learner({ rating: 1200 });
    const sides: string[] = [];
    for (let i = 0; i < 4; i++) {
      const o = OPENINGS.find((x) => x.id === nextOpening(l)!.id)!;
      sides.push(o.side === 'w' ? 'w' : o.against!);
      l.openings[o.id] = { games: 0, score: 0, accuracy: 0, done: true };
    }
    expect(sides.slice(0, 3)).toEqual(['w', 'e4', 'd4']);
    const w = { games: 4, captures: 40, attacks: 0, castled: 0, castleAt: 0, queenEarly: 0, hasty: 0 };
    expect(flavoursOf(learner())).toEqual(['simple']);
    expect(flavoursOf(learner({ ways: { ...w, attacks: 30 } }))).toContain('attack');
    expect(flavoursOf(learner({ ways: { ...w, captures: 20, castled: 4 } }))).toEqual(['strategic', 'solid']);
    expect(flavoursOf(learner({ ways: w }))).toEqual(['solid', 'simple']);
    expect(nextOpening(learner({ ways: { ...w, attacks: 30 } }))?.why).toContain('You like to attack');
    expect(nextOpening(learner({ ways: { ...w, captures: 20 } }))?.why).toContain('patiently');
  });

  it('a plan puts their own mistakes first', () => {
    const l = learner({ rating: 1200 });
    practised(l, 'fork', false, 1);
    metTrap(l, 'legal', true);
    l.styles.fox = { won: 0, drawn: 0, lost: 1, best: 0 };
    const plan = planFor(l, 3);
    expect(plan.map((s) => s.kind)).toEqual(['cards', 'lesson', 'style', 'trap', 'drill', 'opening']);
    expect(plan[0]).toMatchObject({ count: 3 });
    expect(plan[2]).toMatchObject({ id: 'fox', why: expect.stringContaining('still waiting') });
    expect(plan[3]).toMatchObject({ id: 'legal', why: 'You fell into this one. Not again!' });
    l.styles.fox = { won: 1, drawn: 0, lost: 0, best: 500 };
    expect(planFor(l, 0)[1]).toMatchObject({ why: expect.stringContaining('got better, too') });
  });
});

describe('what the teacher noticed', () => {
  it('strong sides, weak sides and habits', () => {
    const l = learner({ games: 9, phases: { opening: 90, middle: 70, end: 81 }, ways: { games: 6, captures: 60, attacks: 36, castled: 2, castleAt: 20, queenEarly: 4, hasty: 20 } });
    practised(l, 'fork', false, 1);
    for (let i = 0; i < 3; i++) practised(l, 'pin', true, 1);
    const all = insightsOf(l).join(' ');
    expect(all).toContain('strongest in the opening (90% accurate) and lose most in the middlegame (70%)');
    expect(all).toContain('learned 1 of 47 skills. The last one: pin');
    expect(all).toContain('What costs you most: fork');
    expect(all).toContain('never castled');
    expect(insightsOf(l)).toHaveLength(5);
    const m = learner({ ways: { games: 6, captures: 30, attacks: 1, castled: 6, castleAt: 80, queenEarly: 0, hasty: 24 }, openings: { 'French Defense': { games: 4, score: 0.5, accuracy: 60 } } });
    const more = insightsOf(m).join(' ');
    expect(more).toContain('around move 13');
    expect(more).toContain('Ten more seconds');
    expect(more).toContain('keep the tension');
    expect(more).toContain('The French Defense hasn’t been kind to you: 0.5 out of 4');
    const a = learner({ ways: { games: 4, captures: 40, attacks: 40, castled: 4, castleAt: 24, queenEarly: 0, hasty: 0 } });
    expect(insightsOf(a).join(' ')).toContain('You are an attacker');
    expect(insightsOf(learner())).toEqual([]);
  });

  it('counts the days in a row', () => {
    const l = learner();
    visited(l, 10 * DAY);
    visited(l, 10 * DAY + 5);
    visited(l, 11 * DAY);
    expect(l.day.run).toBe(2);
    visited(l, 14 * DAY);
    expect(l.day.run).toBe(1);
  });
});

describe('exercises', () => {
  const all: Puzzle[] = Array.from({ length: 60 }, (_, i) => ({ id: `p${i}`, fen: 'x', moves: ['a', 'b'], rating: 600 + i * 30, skills: [i % 2 ? 'fork' : 'pin', 'mate1'] as SkillId[], opening: '' }));
  it('near the player’s level, of the skill they need, and new', () => {
    const l = learner({ rating: 1200, puzzles: { rating: 1200, solved: 0, missed: 0, recent: ['p21'] } });
    const six = choosePuzzles(all, l, 'fork', 6, () => 0);
    expect(six).toHaveLength(6);
    expect(six.every((p) => p.skills[0] === 'fork' && p.id !== 'p21' && Math.abs(p.rating - 1200) < 350)).toBe(true);
    expect(new Set(six.map((p) => p.id)).size).toBe(6);
    expect(six[0].rating).toBeLessThan(six[5].rating);
    // Without a wish: what they miss.
    practised(l, 'pin', false, 1);
    expect(choosePuzzles(all, l, undefined, 4, () => 0).every((p) => p.skills[0] === 'pin')).toBe(true);
    expect(choosePuzzles(all, learner(), undefined, 3)).toHaveLength(3);
    expect(choosePuzzles(all.slice(0, 2), learner(), undefined, 9)).toHaveLength(2);
    expect(puzzleDrill(all[1], 'mate1')).toMatchObject({ id: 'p1', from: 'puzzle', skill: 'mate1' });
    expect(puzzleDrill(all[1], 'skewer').skill).toBe('fork');
  });
});

describe('the records', () => {
  let db: DB;
  let r: Records;
  beforeEach(() => {
    db = openDb(':memory:');
    db.prepare("INSERT INTO users (id, username, created_at, last_seen) VALUES (1, 'a', 0, 0)").run();
    r = new Records(db);
  });

  it('a mistake comes back after a day, then three, then a week, and is gone when it sits', () => {
    const c = { fen: 'some fen', best: ['e2e4', 'd2d4'], played: 'a2a3', skill: 'center' as const };
    r.addCard(1, c, 0);
    expect(r.cardCounts(1, 0)).toEqual({ due: 1, total: 1 });
    let now = 0;
    for (const [i, days] of CARD_DAYS.entries()) {
      const [card] = r.dueCards(1, now, 5);
      expect(card).toMatchObject({ box: i, best: ['e2e4', 'd2d4'] });
      if (i === 0) expect(cardDrill(card)).toMatchObject({ from: 'card', moves: ['e2e4'], also: ['d2d4'], played: 'a2a3' });
      r.tried(1, card.id, true, now);
      if (i + 1 < CARD_DAYS.length) {
        expect(r.dueCards(1, now + CARD_DAYS[i + 1] * DAY - 1, 5)).toEqual([]);
        now += CARD_DAYS[i + 1] * DAY;
      }
      expect(days).toBeGreaterThanOrEqual(0);
    }
    expect(r.cardCounts(1, now)).toEqual({ due: 0, total: 0 });
    // Missed: tomorrow again, from the start. The same mistake again: at once.
    r.addCard(1, c, now);
    const [again] = r.dueCards(1, now, 5);
    r.tried(1, again.id, true, now);
    r.tried(1, again.id, false, now);
    expect(r.dueCards(1, now + DAY, 5)[0].box).toBe(0);
    r.addCard(1, c, now);
    expect(r.cardCounts(1, now)).toEqual({ due: 1, total: 1 });
    // Somebody else's cards are nobody's business.
    expect(r.tried(2, again.id, true, now)).toBeUndefined();
  });

  it('a record saved by an older version gets the fields it doesn’t have', () => {
    db.prepare('INSERT INTO chess_learners (user_id, data) VALUES (1, ?)').run(JSON.stringify({ rating: 900, games: 2 }));
    expect(r.learner(1)).toMatchObject({ rating: 900, games: 2, skills: {}, day: { run: 0 } });
    r.change(1, (l) => practised(l, 'fork', true, 1));
    expect(r.learner(1).skills.fork?.ok).toBe(1);
  });

  it('the front page has everything in one piece', () => {
    const h = homeOf(learner({ rating: 1000 }), { due: 2, total: 5 }, null, []);
    expect(h).toMatchObject({ rating: 1000, puzzles: 1000, stage: stageOf(1000), cardsDue: 2, cardsTotal: 5, days: 0, current: null });
    expect(h.styles).toHaveLength(STYLES.length);
    expect(h.traps).toHaveLength(TRAPS.length);
    expect(h.skills).toHaveLength(47);
    expect(h.plan[0].kind).toBe('cards');
    expect(homeOf(newLearner(), { due: 0, total: 0 }, null, []).rating).toBeNull();
  });
});
