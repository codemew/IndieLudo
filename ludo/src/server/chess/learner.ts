import { LESSONS, lessonsFor } from '../../shared/chess/lessons.js';
import { OPENINGS, type Flavour } from '../../shared/chess/openings.js';
import { helpFor, type Drill, type Help, type PastGame, type SchoolHome, type Step } from '../../shared/chess/school.js';
import { SKILLS, isSkill, skillOf, stageOf, streakFor, type SkillId } from '../../shared/chess/skills.js';
import { STRENGTH_MAX, STRENGTH_MIN, STYLES, isStyle, styleOf, type StyleId } from '../../shared/chess/styles.js';
import { TIPS } from '../../shared/chess/tips.js';
import { TRAPS, type Trap } from '../../shared/chess/traps.js';
import type { Side } from '../../shared/chess/rules.js';
import type { DB } from '../db.js';

/** What the school remembers about a player. Saved as one JSON document per player. */
export interface Learner {
  /** Null until they said how well they play. */
  rating: number | null;
  games: number;
  /** The rating after each of the last games. */
  history: number[];
  skills: Partial<Record<SkillId, SkillRecord>>;
  styles: Partial<Record<StyleId, { won: number; drawn: number; lost: number; best: number }>>;
  traps: Record<string, { fell: number; avoided: number; streak: number }>;
  /** Lessons finished, and when. */
  lessons: Record<string, number>;
  openings: Record<string, { games: number; score: number; accuracy: number; done?: true }>;
  puzzles: { rating: number; solved: number; missed: number; recent: string[] };
  /** Accuracy in each part of the game: a running average. */
  phases: { opening: number | null; middle: number | null; end: number | null };
  /** How they play, over their last games. */
  ways: { games: number; captures: number; attacks: number; castled: number; castleAt: number; queenEarly: number; hasty: number };
  day: { last: string; run: number };
  /** How often each tip was given, so they come round. */
  tips: Record<string, number>;
  help?: Help;
}

export interface SkillRecord {
  ok: number;
  missed: number;
  streak: number;
  learned?: true;
  /** How deep the tips go now: 0, 1 or 2. */
  tier: 0 | 1 | 2;
  at: number;
}

const DAY = 24 * 3600_000;
/** After how many days a mistake comes back, each time it is solved; then it is learned and goes away. */
export const CARD_DAYS = [0, 1, 3, 8, 21] as const;
/** The learned traps are only set again now and then. */
export const TRAP_STREAK = 2;

export function newLearner(): Learner {
  return {
    rating: null,
    games: 0,
    history: [],
    skills: {},
    styles: {},
    traps: {},
    lessons: {},
    openings: {},
    puzzles: { rating: 0, solved: 0, missed: 0, recent: [] },
    phases: { opening: null, middle: null, end: null },
    ways: { games: 0, captures: 0, attacks: 0, castled: 0, castleAt: 0, queenEarly: 0, hasty: 0 },
    day: { last: '', run: 0 },
    tips: {},
  };
}

export const ratingOf = (l: Learner): number => l.rating ?? 700;
export const helpOf = (l: Learner): Help => l.help ?? helpFor(ratingOf(l));
export const knows = (l: Learner, s: SkillId): boolean => Boolean(l.skills[s]?.learned);

/** One more time a skill came up. Returns 'learned' when it now counts as learned, 'deeper' when its tips go one step further. */
export function practised(l: Learner, skill: SkillId, ok: boolean, now: number): 'learned' | 'deeper' | null {
  const r = (l.skills[skill] ??= { ok: 0, missed: 0, streak: 0, tier: 0, at: now });
  r.at = now;
  if (!ok) {
    r.missed++;
    r.streak = 0;
    // Back on the list; the tips start where they were, or one step earlier.
    if (r.learned) delete r.learned;
    else if (r.tier > 0) r.tier = (r.tier - 1) as SkillRecord['tier'];
    return null;
  }
  r.ok++;
  r.streak++;
  if (!r.learned && r.streak >= streakFor(skill)) {
    r.learned = true;
    r.tier = Math.min(2, r.tier + 1) as SkillRecord['tier'];
    return 'learned';
  }
  if (r.learned && r.tier < 2 && r.streak % (2 * streakFor(skill) + 1) === 0) {
    r.tier = 2;
    return 'deeper';
  }
  return null;
}

/** The tip about a skill that this player should hear now: at their depth, and the one they heard least. */
export function tipOn(l: Learner, skill: SkillId): string {
  const tier = Math.max(l.skills[skill]?.tier ?? 0, stageOf(ratingOf(l)) >= 4 && !l.skills[skill]?.missed ? 1 : 0);
  const list = TIPS[skill][tier];
  const key = (i: number) => `${skill}.${tier}.${i}`;
  const i = list.map((_, k) => k).sort((a, b) => (l.tips[key(a)] ?? 0) - (l.tips[key(b)] ?? 0) || a - b)[0];
  l.tips[key(i)] = (l.tips[key(i)] ?? 0) + 1;
  return list[i];
}

const expected = (mine: number, theirs: number): number => 1 / (1 + 10 ** ((theirs - mine) / 400));

/**
 * The rating after a game. With help it moves less, and a helped win proves only half: the number
 * should say what the player can do alone.
 */
export function rate(l: Learner, strength: number, score: 1 | 0.5 | 0, helped: number): number {
  const mine = ratingOf(l);
  const k = (l.games < 8 ? 56 : l.games < 25 ? 32 : 20) * (helped ? 0.5 : 1);
  const worth = helped && score > 0.5 ? Math.max(0.5, 1 - 0.12 * helped) : score;
  const next = Math.round(mine + k * (worth - expected(mine, strength)));
  // Winning, even with help, never costs anything.
  l.rating = Math.max(300, score === 1 ? Math.max(mine, next) : next);
  l.games++;
  l.history = [...l.history, l.rating].slice(-40);
  return l.rating;
}

/** The strength an opponent should have for this player: a little above them, so there is something to learn. */
export const matchFor = (l: Learner): number => Math.max(STRENGTH_MIN, Math.min(STRENGTH_MAX, Math.round((ratingOf(l) + 30) / 50) * 50));

/** Whom to meet next: the styles one after the other; once all are known, the one that gives the most trouble. */
export function nextStyle(l: Learner): StyleId {
  const beaten = (id: StyleId) => (l.styles[id]?.best ?? 0) >= matchFor(l) - 250;
  // A style stays until it was beaten once at about the player's level, or three games were played.
  const open = STYLES.find((s) => {
    const r = l.styles[s.id];
    if (s.id === 'chick' && ratingOf(l) >= 1100) return false;
    return !r || (!beaten(s.id) && r.won + r.drawn + r.lost < 3);
  });
  if (open) return open.id;
  const trouble = (id: StyleId) => {
    const r = l.styles[id]!;
    return (r.lost + 0.5 * r.drawn + 1) / (r.won + r.drawn + r.lost + 2) + (beaten(id) ? 0 : 1);
  };
  return STYLES.filter((s) => l.styles[s.id])
    .map((s) => s.id)
    .sort((a, b) => trouble(b) - trouble(a))[0];
}

export const trapLearned = (l: Learner, id: string): boolean => (l.traps[id]?.streak ?? 0) >= TRAP_STREAK;

/** The trap to set next: one they fell for, then a new one of their stage. `by`: only traps this side sets. */
export function nextTrap(l: Learner, by?: Side, random: () => number = Math.random): Trap | undefined {
  const stage = stageOf(ratingOf(l));
  const open = TRAPS.filter((t) => t.stage <= stage + 1 && (!by || t.by === by) && !trapLearned(l, t.id));
  const fell = open.filter((t) => (l.traps[t.id]?.fell ?? 0) > 0);
  if (fell.length) return fell[Math.floor(random() * fell.length)];
  // Nobody who plays regularly wants to begin with the scholar's mate; it can still be picked from the list.
  const fit = open.filter((t) => t.stage >= stage - 1);
  const from = fit.length ? fit : open;
  const lowest = Math.min(...from.map((t) => t.stage));
  const now = from.filter((t) => t.stage === lowest);
  return now[Math.floor(random() * now.length)];
}

export function metTrap(l: Learner, id: string, fell: boolean): void {
  const t = (l.traps[id] ??= { fell: 0, avoided: 0, streak: 0 });
  if (fell) {
    t.fell++;
    t.streak = 0;
  } else {
    t.avoided++;
    t.streak++;
  }
}

/** The skill that costs this player most right now, among those of their stage. */
export function weakest(l: Learner, group?: (s: SkillId) => boolean): SkillId | undefined {
  const stage = stageOf(ratingOf(l));
  return SKILLS.filter((s) => s.stage <= stage + 1 && (!group || group(s.id)))
    .map((s) => ({ id: s.id, r: l.skills[s.id] }))
    .filter((x) => x.r && !x.r.learned && x.r.missed > 0)
    .sort((a, b) => b.r!.missed / (b.r!.ok + b.r!.missed + 2) + b.r!.missed * 0.05 - (a.r!.missed / (a.r!.ok + a.r!.missed + 2) + a.r!.missed * 0.05))[0]?.id;
}

/** The next lesson on the way: one about their weakest skill first, then their stage in order. */
export function nextLesson(l: Learner): { id: string; why: string } | undefined {
  const stage = stageOf(ratingOf(l));
  const weak = weakest(l);
  const forWeak = weak && lessonsFor(weak).find((x) => !l.lessons[x.id] && x.stage <= stage + 1);
  if (forWeak) return { id: forWeak.id, why: `${skillOf(weak).name}: that is what costs you most right now.` };
  const open = LESSONS.filter((x) => !l.lessons[x.id]);
  const next = open.find((x) => x.stage === stage) ?? open.find((x) => x.stage > stage) ?? open[0];
  return next && { id: next.id, why: next.gives };
}

/** What sort of player this is, from their games. */
export function flavoursOf(l: Learner): Flavour[] {
  const w = l.ways;
  if (w.games < 3) return ['simple'];
  const out: Flavour[] = [];
  if (w.attacks / w.games >= 5) out.push('attack', 'tactical');
  if (w.captures / w.games <= 7) out.push('strategic');
  if (w.castled / w.games >= 0.75) out.push('solid');
  return out.length ? out : ['solid', 'simple'];
}

/** An opening worth learning: for the colour where it hurts, in a style that fits. */
export function nextOpening(l: Learner): { id: string; why: string } | undefined {
  const stage = stageOf(ratingOf(l));
  const taste = flavoursOf(l);
  const done = (id: string) => l.openings[id]?.done;
  const have = { w: OPENINGS.some((o) => o.side === 'w' && done(o.id)), e4: OPENINGS.some((o) => o.against === 'e4' && done(o.id)), d4: OPENINGS.some((o) => o.against === 'd4' && done(o.id)) };
  const fits = (o: (typeof OPENINGS)[number]) => o.flavour.filter((f) => taste.includes(f)).length - Math.abs(o.stage - stage) * 0.8;
  const from = (test: (o: (typeof OPENINGS)[number]) => boolean) => OPENINGS.filter((o) => !done(o.id) && o.stage <= stage + 1 && test(o)).sort((a, b) => fits(b) - fits(a))[0];
  const like = taste.includes('attack') ? 'You like to attack, and this gives you the chance.' : taste.includes('strategic') ? 'You build up patiently: this fits you.' : 'Healthy, and easy to understand.';
  if (!have.w) return opt(from((o) => o.side === 'w'), `Your first opening for White. ${like}`);
  if (!have.e4) return opt(from((o) => o.against === 'e4'), `An answer to 1.e4. ${like}`);
  if (!have.d4) return opt(from((o) => o.against === 'd4'), `An answer to 1.d4. ${like}`);
  return opt(from(() => true), `One more to your repertoire. ${like}`);
}
const opt = (o: { id: string } | undefined, why: string) => o && { id: o.id, why };

/** What to do next, the most useful first. */
export function planFor(l: Learner, cardsDue: number): Step[] {
  const out: Step[] = [];
  if (cardsDue) out.push({ kind: 'cards', count: cardsDue, why: 'Positions from your own games in which you went wrong. Solve them, and they are gone for good.' });
  const lesson = nextLesson(l);
  if (lesson) out.push({ kind: 'lesson', ...lesson });
  const style = nextStyle(l);
  const s = styleOf(style);
  const r = l.styles[style];
  out.push({ kind: 'style', id: style, why: r ? (r.won ? `You have beaten ${s.name} before. ${s.name} got better, too.` : `${s.name} is still waiting for you to win.`) : `Someone new: ${s.about}` });
  const trap = nextTrap(l, undefined, () => 0);
  if (trap) out.push({ kind: 'trap', id: trap.id, why: l.traps[trap.id]?.fell ? 'You fell into this one. Not again!' : 'Can you smell it?' });
  const weak = weakest(l, (id) => ['safety', 'tactics', 'mates'].includes(skillOf(id).group));
  if (weak) out.push({ kind: 'drill', skill: weak, why: l.skills[weak]!.missed === 1 ? 'Missed once so far.' : `Missed ${l.skills[weak]!.missed} times so far.` });
  if (stageOf(ratingOf(l)) >= 2 || l.games >= 3) {
    const o = nextOpening(l);
    if (o) out.push({ kind: 'opening', ...o });
  }
  return out;
}

/** What the teacher has noticed, in a few sentences: the strong sides as well as the weak ones. */
export function insightsOf(l: Learner): string[] {
  const out: string[] = [];
  const parts = [
    ['the opening', l.phases.opening],
    ['the middlegame', l.phases.middle],
    ['the endgame', l.phases.end],
  ].filter((x): x is [string, number] => x[1] !== null) as [string, number][];
  if (parts.length >= 2 && l.games >= 3) {
    const sorted = [...parts].sort((a, b) => b[1] - a[1]);
    if (sorted[0][1] - sorted.at(-1)![1] >= 6) out.push(`You are strongest in ${sorted[0][0]} (${Math.round(sorted[0][1])}% accurate) and lose most in ${sorted.at(-1)![0]} (${Math.round(sorted.at(-1)![1])}%).`);
  }
  const learned = SKILLS.filter((s) => l.skills[s.id]?.learned);
  if (learned.length) out.push(`You have learned ${learned.length} of ${SKILLS.length} skills. The last one: ${learned.sort((a, b) => l.skills[b.id]!.at - l.skills[a.id]!.at)[0].name.toLowerCase()}.`);
  const weak = weakest(l);
  if (weak) out.push(`What costs you most: ${skillOf(weak).name.toLowerCase()}. ${TIPS[weak][l.skills[weak]!.tier][0]}`);
  const w = l.ways;
  if (w.games >= 3) {
    if (w.castled / w.games < 0.5) out.push('In more than half of your games you never castled. Try to do it before move ten.');
    else if (w.castleAt / Math.max(1, w.castled) > 11) out.push(`You castle around move ${Math.round(w.castleAt / w.castled)}. A little earlier would save you trouble.`);
    if (w.queenEarly / w.games >= 0.5) out.push('Your queen comes out early in most games. Let the knights go first.');
    if (w.hasty / w.games >= 3) out.push('Many of your mistakes come within a few seconds. Ten more seconds a move is the cheapest improvement there is.');
    if (w.attacks / w.games >= 5) out.push('You are an attacker. Look at openings with open lines, and learn to defend as well: attackers hate it.');
    else if (w.captures / w.games <= 7) out.push('You like to keep the tension. Closed openings and long plans suit you.');
  }
  const games = Object.entries(l.openings).filter(([, o]) => o.games >= 3);
  const bad = games.sort((a, b) => a[1].score / a[1].games - b[1].score / b[1].games)[0];
  if (bad && bad[1].score / bad[1].games < 0.35) out.push(`The ${bad[0]} hasn’t been kind to you: ${bad[1].score} out of ${bad[1].games}. Look at its plans, or try another one.`);
  return out.slice(0, 5);
}

/** The puzzles of content/chess/puzzles.csv. */
export interface Puzzle {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  skills: SkillId[];
  opening: string;
}

export function readPuzzles(csv: string): Puzzle[] {
  return csv
    .trim()
    .split('\n')
    .slice(1)
    .map((row) => {
      const [id, fen, moves, rating, skills, opening] = row.split(',');
      return { id, fen, moves: moves.split(' '), rating: Number(rating), skills: skills.split(' ').filter(isSkill), opening };
    });
}

/** The next puzzles for a player: of this skill (or a mix of what they need), near their level, and not seen lately. */
export function choosePuzzles(all: readonly Puzzle[], l: Learner, skill: SkillId | undefined, n: number, random: () => number = Math.random): Puzzle[] {
  const level = l.puzzles.rating || ratingOf(l);
  const recent = new Set(l.puzzles.recent);
  const out: Puzzle[] = [];
  const want = skill ? [skill] : SKILLS.filter((s) => s.stage <= stageOf(ratingOf(l)) + 1 && l.skills[s.id]?.missed && !l.skills[s.id]?.learned).map((s) => s.id);
  const fits = (p: Puzzle, strict: boolean) => !recent.has(p.id) && !out.includes(p) && (want.length === 0 || (strict ? want.includes(p.skills[0]) : p.skills.some((s) => want.includes(s))));
  for (let i = 0; i < n; i++) {
    // From a little easier to a little harder than they are.
    const aim = level - 120 + (240 * (i + 0.5)) / n;
    const near = all
      .filter((p) => fits(p, true))
      .concat(all.filter((p) => fits(p, false) && !fits(p, true)))
      .map((p) => ({ p, d: Math.abs(p.rating - aim) + (p.skills[0] && want.includes(p.skills[0]) ? 0 : 60) + random() * 90 }))
      .sort((a, b) => a.d - b.d)[0];
    if (!near) break;
    out.push(near.p);
  }
  return out;
}

export interface Card {
  id: number;
  fen: string;
  best: string[];
  played: string;
  skill: SkillId;
  box: number;
}

/** The school's records in the database. */
export class Records {
  constructor(private db: DB) {}

  learner(userId: number): Learner {
    const row = this.db.prepare('SELECT data FROM chess_learners WHERE user_id = ?').get(userId) as { data: string } | undefined;
    // Fields added later start as for a new player.
    return row ? { ...newLearner(), ...(JSON.parse(row.data) as Learner) } : newLearner();
  }

  save(userId: number, l: Learner): void {
    this.db.prepare('INSERT INTO chess_learners (user_id, data) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data').run(userId, JSON.stringify(l));
  }

  /** Reads, changes and saves in one go. */
  change<T>(userId: number, fn: (l: Learner) => T): T {
    const l = this.learner(userId);
    const out = fn(l);
    this.save(userId, l);
    return out;
  }

  addCard(userId: number, c: Omit<Card, 'id' | 'box'>, now: number): void {
    // The same position again: back to the first box.
    this.db
      .prepare(
        `INSERT INTO chess_cards (user_id, fen, best, played, skill, box, due_at) VALUES (?, ?, ?, ?, ?, 0, ?)
         ON CONFLICT(user_id, fen) DO UPDATE SET best = excluded.best, played = excluded.played, box = 0, due_at = excluded.due_at`,
      )
      .run(userId, c.fen, c.best.join(' '), c.played, c.skill, now);
  }

  dueCards(userId: number, now: number, limit: number): Card[] {
    const rows = this.db.prepare('SELECT id, fen, best, played, skill, box FROM chess_cards WHERE user_id = ? AND due_at <= ? ORDER BY due_at LIMIT ?').all(userId, now, limit) as unknown as (Omit<Card, 'best'> & { best: string })[];
    return rows.map((r) => ({ ...r, best: r.best.split(' ') }));
  }

  cardCounts(userId: number, now: number): { due: number; total: number } {
    const r = this.db.prepare('SELECT COUNT(*) AS total, SUM(due_at <= ?) AS due FROM chess_cards WHERE user_id = ?').get(now, userId) as { total: number; due: number | null };
    return { due: r.due ?? 0, total: r.total };
  }

  /** A card was tried: solved it moves on (and leaves after the last box), missed it starts again tomorrow. */
  tried(userId: number, id: number, ok: boolean, now: number): Card | undefined {
    const c = this.db.prepare('SELECT id, fen, best, played, skill, box FROM chess_cards WHERE id = ? AND user_id = ?').get(id, userId) as (Omit<Card, 'best'> & { best: string }) | undefined;
    if (!c) return undefined;
    const box = ok ? c.box + 1 : 0;
    if (box >= CARD_DAYS.length) this.db.prepare('DELETE FROM chess_cards WHERE id = ?').run(id);
    else this.db.prepare('UPDATE chess_cards SET box = ?, due_at = ? WHERE id = ?').run(box, now + Math.max(1, CARD_DAYS[box]) * DAY, id);
    return { ...c, best: c.best.split(' ') };
  }
}

export const cardDrill = (c: Card): Drill => ({ id: String(c.id), from: 'card', fen: c.fen, moves: [c.best[0]], also: c.best.slice(1), rating: 0, skill: c.skill, played: c.played });
export const puzzleDrill = (p: Puzzle, skill?: SkillId): Drill => ({ id: p.id, from: 'puzzle', fen: p.fen, moves: p.moves, rating: p.rating, skill: skill && p.skills.includes(skill) ? skill : p.skills[0] });

/** The local day, for the count of days in a row. */
export const dayOf = (now: number): string => new Date(now).toISOString().slice(0, 10);
export function visited(l: Learner, now: number): void {
  const today = dayOf(now);
  if (l.day.last === today) return;
  l.day = { last: today, run: l.day.last === dayOf(now - DAY) ? l.day.run + 1 : 1 };
}

export function homeOf(l: Learner, cards: { due: number; total: number }, current: SchoolHome['current'], past: PastGame[]): SchoolHome {
  const rating = ratingOf(l);
  return {
    rating: l.rating,
    puzzles: l.puzzles.rating || rating,
    stage: stageOf(rating),
    games: l.games,
    history: l.history,
    skills: SKILLS.map((s) => {
      const r = l.skills[s.id];
      return { id: s.id, ok: r?.ok ?? 0, missed: r?.missed ?? 0, streak: r?.streak ?? 0, learned: Boolean(r?.learned) };
    }),
    styles: STYLES.map((s) => ({ id: s.id, met: Boolean(l.styles[s.id]), won: 0, drawn: 0, lost: 0, best: 0, ...l.styles[s.id] })),
    nextStyle: nextStyle(l),
    traps: TRAPS.map((t) => ({ id: t.id, fell: l.traps[t.id]?.fell ?? 0, avoided: l.traps[t.id]?.avoided ?? 0, learned: trapLearned(l, t.id) })),
    lessons: Object.keys(l.lessons),
    openings: OPENINGS.map((o) => ({ id: o.id, done: Boolean(l.openings[o.id]?.done) })),
    cardsDue: cards.due,
    cardsTotal: cards.total,
    plan: planFor(l, cards.due),
    insights: insightsOf(l),
    days: l.day.run,
    current,
    past,
  };
}

export { isStyle };
