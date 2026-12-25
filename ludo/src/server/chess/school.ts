import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { START_FEN, deadPosition, endOf, inCheck, kingOf, keyOf, legalMoves, materialOf, moveFrom, nameOf, other, parseFen, passed, piecesOf, play, playLine, roleOf, sanOf, toFen, uciOf, type ChessEnd, type Move, type Pos, type Side } from '../../shared/chess/rules.js';
import { lessonOf, positionOf } from '../../shared/chess/lessons.js';
import { openingOf } from '../../shared/chess/openings.js';
import { LEVELS, isHelp, type CoachNote, type Drill, type Help, type PastGame, type PlyView, type Purpose, type Report, type SchoolHome, type TrainingEnd, type TrainingPhase, type TrainingView, type Verdict } from '../../shared/chess/school.js';
import { isSkill, skillOf, stageOf, type SkillId } from '../../shared/chess/skills.js';
import { STRENGTH_MAX, STRENGTH_MIN, isStyle, styleOf, type StyleId } from '../../shared/chess/styles.js';
import { TRAPS, trapOf, type Trap } from '../../shared/chess/traps.js';
import type { DB } from '../db.js';
import { AppError } from '../errors.js';
import { OpeningBook } from './book.js';
import { accuracyOf, chance, dangerOf, explainTheirs, hintsFor, ideaOf, isDecided, isEndgame, isOpening, lessonsOf, movesOf, note, praiseFor, termReason, questionFor, questionOf, reasonFor, verdictOf, wins, written, type Danger, type Judged, type Reason } from './coach.js';
import { chooseMove } from './cpu.js';
import type { ChessEngine, Line } from './engine.js';
import { Records, cardDrill, choosePuzzles, helpOf, homeOf, insightsOf, knows, matchFor, metTrap, nextStyle, nextTrap, planFor, practised, puzzleDrill, rate, ratingOf, readPuzzles, tipOn, trapLearned, visited, weakest, type Learner, type Puzzle } from './learner.js';

export interface SchoolOptions {
  db: DB;
  engine: Pick<ChessEngine, 'search' | 'terms'>;
  /** Sends a player the game as it is now. */
  send: (userId: number, view: TrainingView) => void;
  log?: (msg: string) => void;
  now?: () => number;
  random?: () => number;
  /** How long the computer "thinks" at least, so its move can be followed (0 in tests). */
  paceMs?: number;
  /** Scales how long the engine looks (tests: less). */
  effort?: number;
}

export interface StartRequest {
  style?: string;
  strength?: number;
  side?: string;
  help?: string;
  trap?: string;
  opening?: string;
  /** A lesson's "play it out" step. */
  lesson?: string;
  step?: number;
}

interface Ply extends Omit<PlyView, 'best'> {
  by: Side;
  /** What the player missed or showed. */
  skill?: SkillId;
  /** How long the player thought. */
  ms?: number;
  /** For an exercise later: the best moves here. */
  best?: string[];
}

interface Game {
  id: string;
  userId: number;
  version: number;
  you: Side;
  style: StyleId;
  strength: number;
  help: Help;
  start: string;
  fen: string;
  given: number;
  moves: Ply[];
  phase: TrainingPhase;
  say: CoachNote[];
  chat?: string;
  /** Hints given and moves taken back in the position on the board. */
  hints: number;
  retries: number;
  hint?: CoachNote;
  used: { hints: number; retries: number };
  opening?: string;
  purpose?: Purpose;
  /** The trap the computer is heading for. */
  trap?: string;
  /** Traps dealt with in this game. */
  trapsMet: string[];
  /** The move that was a mistake and waits for a decision. */
  wrong?: { uci: string; verdict: Verdict; lost: number; note: CoachNote };
  result?: TrainingView['result'];
  report?: Report;
  learned: SkillId[];
  missed: SkillId[];
  /** Positions from this game that became exercises. */
  cards?: number;
  /** Skills missed in the position on the board: counted once, however often it is tried. */
  counted: boolean;
  turnAt: number;
  createdAt: number;
}

/** What the engine and the coach know about a position in which the player is to move. */
interface Look {
  pos: Pos;
  lines: { cp: number; mate?: number; moves: Move[] }[];
  threat: Move[];
  danger: Danger | null;
}

/** How long the engine looks, by the player's stage: a stronger player needs a closer look. */
const NODES = [0, 110_000, 150_000, 240_000, 420_000, 800_000] as const;
const LOOK_MS = 2500;
/** Games kept per player. */
const KEEP_GAMES = 60;
const PAST_SHOWN = 12;
/** Card positions remembered from one game, at most. */
const CARDS_PER_GAME = 5;

/** Every trap by the position in which the player has to choose. */
const ARMED = new Map(TRAPS.map((t) => [keyOf(playLine(START_FEN, t.line).end), t]));

/**
 * The chess school: one player against the computer, with the teacher beside them. The game lives on
 * the server: the phone says which move was made, and gets the position, what the teacher says, and
 * the computer's move. Nothing here is used for games between people.
 */
export class ChessSchool {
  readonly records: Records;
  private live = new Map<string, Game>();
  private looks = new WeakMap<Game, { key: string; look: Promise<Look> }>();
  private bookCache: OpeningBook | undefined;
  private puzzleCache: Puzzle[] | undefined;
  private readonly now: () => number;
  private readonly random: () => number;
  private closed = false;

  constructor(private o: SchoolOptions) {
    this.records = new Records(o.db);
    this.now = o.now ?? Date.now;
    this.random = o.random ?? Math.random;
  }

  get book(): OpeningBook {
    return (this.bookCache ??= new OpeningBook());
  }

  get puzzles(): Puzzle[] {
    return (this.puzzleCache ??= readPuzzles(readFileSync(new URL('../../../content/chess/puzzles.csv', import.meta.url), 'utf8')));
  }

  // ---------- the front page ----------

  home(userId: number): SchoolHome {
    const now = this.now();
    const l = this.records.change(userId, (x) => {
      visited(x, now);
      return x;
    });
    const g = this.currentOf(userId);
    return homeOf(l, this.records.cardCounts(userId, now), g ? { id: g.id, style: g.style, moves: Math.ceil((g.moves.length - g.given) / 2), ...(g.purpose && { purpose: g.purpose }) } : null, this.past(userId));
  }

  setLevel(userId: number, level: number): SchoolHome {
    const pick = LEVELS.find((x) => x.id === level);
    if (!pick) throw new AppError('BAD_PAYLOAD');
    this.records.change(userId, (l) => {
      l.rating = pick.rating;
      l.puzzles.rating = pick.rating;
      l.history = [pick.rating];
      delete l.help;
    });
    return this.home(userId);
  }

  setHelp(userId: number, help: string): void {
    if (!isHelp(help)) throw new AppError('BAD_PAYLOAD');
    this.records.change(userId, (l) => (l.help = help));
    const g = this.currentOf(userId);
    if (!g) return;
    g.help = help;
    this.changed(g);
  }

  private past(userId: number): PastGame[] {
    const rows = this.o.db.prepare('SELECT data FROM chess_games WHERE user_id = ? AND finished = 1 ORDER BY updated_at DESC LIMIT ?').all(userId, PAST_SHOWN) as { data: string }[];
    return rows.map((r) => {
      const g = JSON.parse(r.data) as Game;
      return { id: g.id, at: g.createdAt, style: g.style, strength: g.strength, you: g.you, score: g.result?.score ?? 0, moves: Math.ceil(g.moves.length / 2), accuracy: g.report?.accuracy ?? 0, ...(g.opening && { opening: g.opening }) };
    });
  }

  private currentOf(userId: number): Game | undefined {
    const row = this.o.db.prepare('SELECT id, data FROM chess_games WHERE user_id = ? AND finished = 0 ORDER BY updated_at DESC LIMIT 1').get(userId) as { id: string; data: string } | undefined;
    if (!row) return undefined;
    return this.live.get(row.id) ?? this.wake(JSON.parse(row.data) as Game);
  }

  /** A game from the database (after a restart): whatever it was waiting for starts again. */
  private wake(g: Game): Game {
    this.live.set(g.id, g);
    if (g.phase === 'judging') {
      // The move that was being looked at comes back to the player's hand.
      const last = g.moves.at(-1)!;
      g.moves.pop();
      g.phase = 'you';
      g.fen = toFen(this.positionAfter(g, g.moves.length));
      void this.move(g.userId, { gameId: g.id, version: g.version, uci: last.uci });
    } else if (g.phase === 'cpu') void this.cpuTurn(g);
    return g;
  }

  // ---------- drills ----------

  drill(userId: number, opts: { skill?: string; opening?: string; count: number; cards?: boolean }): Drill[] {
    const now = this.now();
    if (opts.cards) return this.records.dueCards(userId, now, opts.count).map(cardDrill);
    if (opts.skill !== undefined && !isSkill(opts.skill)) throw new AppError('BAD_PAYLOAD');
    const skill = opts.skill as SkillId | undefined;
    const l = this.records.learner(userId);
    const opening = opts.opening === undefined ? undefined : openingOf(opts.opening);
    if (opts.opening !== undefined && !opening) throw new AppError('NOT_FOUND', 404);
    // From one opening: whatever they train.
    if (opening) return choosePuzzles(this.puzzles.filter((p) => p.opening === opening.family), { ...l, skills: {} }, undefined, opts.count, this.random).map((p) => puzzleDrill(p));
    return choosePuzzles(this.puzzles, l, skill, opts.count, this.random).map((p) => puzzleDrill(p, skill));
  }

  /** An exercise was tried. `ok`: solved at the first try, without help. */
  solved(userId: number, p: { id: string; from: string; ok: boolean }): { rating: number; learned?: SkillId; tip?: string } {
    const now = this.now();
    if (p.from === 'card') {
      const card = this.records.tried(userId, Number(p.id), p.ok, now);
      if (!card) throw new AppError('NOT_FOUND', 404);
      return this.records.change(userId, (l) => {
        const step = practised(l, card.skill, p.ok, now);
        return { rating: l.puzzles.rating, ...(step && { learned: card.skill, tip: tipOn(l, card.skill) }), ...(!p.ok && { tip: tipOn(l, card.skill) }) };
      });
    }
    const puzzle = this.puzzles.find((x) => x.id === p.id);
    if (!puzzle) throw new AppError('NOT_FOUND', 404);
    return this.records.change(userId, (l) => {
      const mine = l.puzzles.rating || ratingOf(l);
      if (l.puzzles.recent.includes(p.id)) return { rating: mine };
      const k = l.puzzles.solved + l.puzzles.missed < 20 ? 48 : 24;
      l.puzzles.rating = Math.max(300, Math.round(mine + k * ((p.ok ? 1 : 0) - 1 / (1 + 10 ** ((puzzle.rating - mine) / 400)))));
      if (p.ok) l.puzzles.solved++;
      else l.puzzles.missed++;
      l.puzzles.recent = [...l.puzzles.recent, p.id].slice(-300);
      const skill = puzzle.skills[0];
      const step = practised(l, skill, p.ok, now);
      return { rating: l.puzzles.rating, ...(step && { learned: skill }), ...((step || !p.ok) && { tip: tipOn(l, skill) }) };
    });
  }

  lessonDone(userId: number, id: string): void {
    const lesson = lessonOf(id);
    if (!lesson) throw new AppError('NOT_FOUND', 404);
    this.records.change(userId, (l) => {
      l.lessons[id] ??= this.now();
    });
  }

  // ---------- starting ----------

  start(userId: number, req: StartRequest): TrainingView {
    const l = this.records.learner(userId);
    const old = this.currentOf(userId);
    if (old) this.drop(old);
    const trap = req.trap ? trapOf(req.trap) : undefined;
    const opening = req.opening ? openingOf(req.opening) : undefined;
    const lesson = req.lesson ? lessonOf(req.lesson) : undefined;
    const task = lesson?.steps[req.step ?? -1];
    if ((req.trap && !trap) || (req.opening && !opening) || (req.lesson && task?.kind !== 'play')) throw new AppError('NOT_FOUND', 404);
    if (req.style !== undefined && !isStyle(req.style)) throw new AppError('BAD_PAYLOAD');
    if (req.help !== undefined && !isHelp(req.help)) throw new AppError('BAD_PAYLOAD');
    if (req.strength && (req.strength < STRENGTH_MIN || req.strength > STRENGTH_MAX)) throw new AppError('BAD_PAYLOAD');

    let you: Side = req.side === 'w' || req.side === 'b' ? req.side : this.random() < 0.5 ? 'w' : 'b';
    let start = START_FEN;
    let given: { san: string; uci: string; by: Side }[] = [];
    let purpose: Purpose | undefined;
    let style: StyleId = (req.style as StyleId | undefined) ?? nextStyle(l);
    let strength = req.strength || matchFor(l);
    let help = (req.help as Help | undefined) ?? helpOf(l);
    if (trap) {
      you = other(trap.by);
      purpose = { kind: 'trap', id: trap.id };
      style = 'fox';
      strength = Math.max(strength, 1600);
      if (help === 'after') help = 'some';
      // Everything but the last move is on the board already; the computer plays that one.
      const line = playLine(START_FEN, trap.line);
      given = line.moves.slice(0, -1).map((m, i) => ({ san: sanOf(line.before[i], m), uci: uciOf(m), by: line.before[i].turn }));
    } else if (opening) {
      you = req.side === 'w' || req.side === 'b' ? req.side : opening.side;
      purpose = { kind: 'opening', id: opening.id };
      if (!req.style) style = 'owl';
      help = 'full';
    } else if (lesson && task?.kind === 'play') {
      start = toFen(positionOf(task.at));
      // "You are White, and Black moves first": otherwise the player has the move.
      you = task.goal === 'win' && task.at.includes(' b ') ? 'w' : parseFen(start).turn;
      purpose = { kind: 'lesson', id: lesson.id, goal: task.goal };
      style = 'owl';
      strength = 2400;
      help = 'some';
    }
    const now = this.now();
    let pos = parseFen(start);
    for (const m of given) pos = play(pos, moveFrom(pos, m.uci)!);
    const g: Game = {
      id: crypto.randomUUID(),
      userId,
      version: 1,
      you,
      style,
      strength,
      help,
      start,
      fen: toFen(pos),
      given: given.length,
      moves: given,
      phase: pos.turn === you ? 'you' : 'cpu',
      say: [],
      hints: 0,
      retries: 0,
      used: { hints: 0, retries: 0 },
      ...(purpose && { purpose }),
      trapsMet: [],
      learned: [],
      missed: [],
      counted: false,
      turnAt: now,
      createdAt: now,
    };
    if (trap) g.trap = trap.id;
    // In an ordinary game too: a trap this player hasn't learned, as often as the style likes them.
    else if (!purpose && this.random() < styleOf(style).traps) {
      const t = nextTrap(l, other(you), this.random);
      if (t) g.trap = t.id;
    }
    this.records.change(userId, (x) => {
      visited(x, now);
      g.say = this.welcome(g, x);
    });
    if (!purpose) g.chat = styleOf(style).says.hello;
    this.live.set(g.id, g);
    this.save(g);
    this.prune(userId);
    if (g.phase === 'cpu') void this.cpuTurn(g);
    else void this.yourTurn(g, false);
    return this.view(g);
  }

  /** The first words of a game: whom you play, how to play against them, and what to watch for this time. */
  private welcome(g: Game, l: Learner): CoachNote[] {
    const s = styleOf(g.style);
    const stage = stageOf(ratingOf(l));
    if (g.purpose?.kind === 'trap') {
      const t = trapOf(g.purpose.id)!;
      return [note('trap', l.traps[t.id]?.fell ? `You have met this one before: ${t.name}. This time you know better.` : 'Somebody is setting a trap for you. Look at the next move closely, and take your time.', { title: '🪤 Trap ahead' })];
    }
    if (g.purpose?.kind === 'opening') {
      const o = openingOf(g.purpose.id)!;
      return [note('idea', o.idea, { title: `📖 ${o.name}`, skill: 'theory' })];
    }
    if (g.purpose?.kind === 'lesson') {
      const goal = { mate: 'Give mate.', win: 'Win this position.', draw: 'Hold the draw.' }[g.purpose.goal];
      return [note('idea', goal, { title: '🎯 Your task' })];
    }
    const deep = stage === 1 ? 0 : stage <= 3 ? 1 : 2;
    const tips = s.beat[deep];
    const met = l.styles[g.style];
    const out = [note('idea', tips[(met ? met.won + met.drawn + met.lost : 0) % tips.length], { title: `${s.face} ${s.name}: ${s.title.toLowerCase()}`, ...(g.help === 'after' ? {} : { more: s.about }) })];
    const weak = weakest(l);
    if (weak && g.help !== 'after') out.push(note('info', `Last time it was ${skillOf(weak).name.toLowerCase()}. ${tipOn(l, weak)}`, { title: 'For you', skill: weak }));
    return out;
  }

  open(userId: number, id: string): TrainingView {
    return this.view(this.gameFor(userId, id));
  }

  private gameFor(userId: number, id: string): Game {
    let g = this.live.get(id);
    if (!g) {
      const row = this.o.db.prepare('SELECT data FROM chess_games WHERE id = ? AND user_id = ?').get(id, userId) as { data: string } | undefined;
      if (row) {
        g = JSON.parse(row.data) as Game;
        if (g.phase !== 'over') g = this.wake(g);
      }
    }
    if (!g || g.userId !== userId) throw new AppError('NO_GAME', 404);
    return g;
  }

  /** The game, if this really is about the position on its board. */
  private at(userId: number, p: { gameId: string; version: number }, phase: TrainingPhase): Game {
    const g = this.gameFor(userId, p.gameId);
    if (g.phase === 'over') throw new AppError('GAME_OVER', 409);
    if (g.phase !== phase) throw new AppError('NOT_YOUR_TURN', 409);
    if (g.version !== p.version) throw new AppError('STALE_VERSION', 409);
    return g;
  }

  // ---------- the player's side ----------

  /** The player's move: on the board at once (or refused, by throwing); the teacher then looks at it. */
  move(userId: number, p: { gameId: string; version: number; uci: string }): Promise<void> {
    const g = this.at(userId, p, 'you');
    const before = parseFen(g.fen);
    const m = moveFrom(before, p.uci);
    if (!m) throw new AppError('ILLEGAL_MOVE', 409);
    // Asked for before the move is on the board: what there was to see here.
    const look = this.look(g);
    const after = play(before, m);
    g.moves.push({ uci: p.uci, san: sanOf(before, m), by: g.you, ms: this.now() - g.turnAt, ...((g.hints || g.retries) && { helped: true as const }) });
    g.fen = toFen(after);
    g.phase = 'judging';
    g.hint = undefined;
    this.changed(g);
    return this.consider(g, before, m, after, look);
  }

  private async consider(g: Game, before: Pos, m: Move, after: Pos, look: Promise<Look>): Promise<void> {
    const { version } = g;
    try {
      await this.judge(g, before, m, after, await look);
    } catch (err) {
      if (this.closed || g.version !== version) return;
      this.o.log?.(`[chess] judging a move failed: ${(err as Error).message}`);
      g.say = [];
      this.go(g, after);
    }
  }

  private async judge(g: Game, before: Pos, m: Move, after: Pos, look: Look): Promise<void> {
    const { version } = g;
    const last = this.moveAt(g, g.moves.length - 2);
    const ply = g.moves.at(-1)!;
    const end = this.ended(g, after);
    const best = look.lines[0];
    if (this.closed) return;
    if (!best) return void this.go(g, after);

    // Compared at equal depth: the same engine, the same position, only this move.
    let mine = look.lines.find((x) => uciOf(x.moves[0]) === ply.uci);
    let reply: Judged['reply'] = null;
    if (!end) {
      const nodes = this.nodes(this.records.learner(g.userId));
      const [answer, own] = await Promise.all([this.search(after, { nodes, ms: LOOK_MS }), mine ? undefined : this.search(before, { nodes: nodes / 2, ms: LOOK_MS, only: [ply.uci] })]);
      if (this.closed || g.version !== version) return;
      reply = answer[0] ? await this.longer(after, answer[0]) : null;
      if (this.closed || g.version !== version) return;
      mine ??= own?.[0];
      // A closer look found something in the answer that the first look missed.
      if (reply && (!mine || -reply.cp < mine.cp - 60)) mine = { cp: -reply.cp, ...(reply.mate !== undefined && { mate: -reply.mate }), moves: [m, ...reply.moves] };
    } else mine = { cp: end === 'mate' ? 100_000 : 0, moves: [m] };

    const same = uciOf(best.moves[0]) === ply.uci;
    const trap = this.trapAt(g, before);
    // The answers to the traps were checked at leisure: they are right, whatever a quick look says.
    const right = Boolean(trap?.answer.includes(moveSan(ply.san)));
    const lost = same || right || end === 'mate' ? 0 : Math.max(0, chance(best.cp) - chance(mine?.cp ?? best.cp));
    const second = look.lines[1];
    const only = Boolean(second && (same || lost < 2.5) && chance(best.cp) - chance(second.cp) >= 18 && legalMoves(before).length > 2 && last?.to !== m.to);
    let verdict = verdictOf(lost, only);
    const known = this.fromStart(g) && g.moves.length <= 24 && lost < 9 && this.book.has(keyOf(before), ply.uci);
    if (known) verdict = 'book';
    ply.verdict = verdict;
    ply.lost = Math.round(lost * 10) / 10;
    ply.chance = this.whiteChance(after, reply?.cp ?? (end === 'mate' ? -100_000 : 0));

    const j: Judged = { before, played: m, lines: look.lines, reply, threat: look.threat, last, lost };
    const wrong = lost >= 6 && !known;
    let reason = wrong ? (end === 'stalemate' ? STALEMATE : reasonFor(j)) : null;
    if (reason?.vague) {
      const why = await this.deeper(play(before, best.moves[0]), after, g.you);
      if (this.closed || g.version !== version) return;
      if (why) reason = { ...reason, skill: why.skill, text: `${why.text} ${reason.text}` };
    }
    // Read only now: while the engine was looking, the player may have changed something in it.
    const l = this.records.learner(g.userId);
    // Without anything lost on the board it is a mistake at most, whatever the engine thinks of the plan.
    if (verdict === 'blunder' && reason && !reason.concrete && lost < 30) ply.verdict = verdict = 'mistake';
    const lesson = this.openingStep(g, before);
    const fell = trap?.bait.find((b) => moveSan(ply.san) === moveSan(b.move));

    // What this move says about the player.
    const news: CoachNote[] = [];
    if (reason) ply.skill = reason.skill;
    if (!g.counted) {
      for (const x of trap && fell ? [{ skill: trap.skills[0], ok: false }] : lessonsOf(j, verdict, reason)) news.push(...this.practise(g, l, x.skill, x.ok));
    }
    if (wrong && lost >= 11) {
      ply.best = look.lines.filter((x) => chance(best.cp) - chance(x.cp) < 4).map((x) => uciOf(x.moves[0]));
      if (!g.counted && !g.purpose && (g.cards = (g.cards ?? 0) + 1) <= CARDS_PER_GAME) this.records.addCard(g.userId, { fen: toFen(before), best: ply.best, played: ply.uci, skill: reason!.skill }, this.now());
    }
    if (trap && !g.trapsMet.includes(trap.id) && (fell || lost < 8)) {
      metTrap(l, trap.id, Boolean(fell));
      g.trapsMet.push(trap.id);
    }
    g.counted ||= wrong;
    this.records.save(g.userId, l);

    const says = styleOf(g.style).says;
    g.chat = undefined;
    if (trap && fell) {
      ply.note = note('trap', fell.why, { title: `🪤 ${trap.name}`, more: trap.learn, skill: trap.skills[0], ...(reply && { arrows: [[reply.moves[0].from, reply.moves[0].to]] as [number, number][] }) });
      g.chat = says.gotcha;
    } else if (trap && lost < 4 && g.trapsMet.at(-1) === trap.id && (this.isAim(g, trap) || trap.stage >= stageOf(ratingOf(l)))) {
      ply.note = note('star', trap.learn, { title: `🪤 Trap avoided: ${trap.name}`, skill: trap.skills[0] });
      g.chat = says.ouch;
    } else if (lesson) ply.note = this.openingNote(lesson, ply, lost, reason, before);
    else if (reason) ply.note = this.explain(reason, verdict, j, l, g);
    else {
      const p = praiseFor(j, verdict, g.help === 'full');
      if (p) ply.note = note('good', p.text, { skill: p.skill });
      if (p && ideaOf(before, [m], [], last).tactic && this.random() < 0.6) g.chat = says.ouch;
      if (known && g.help === 'full' && ply.note) ply.note.title = '📖 Book move';
    }

    // A mistake the player may take back: the game waits for them.
    const often = g.retries >= 3;
    const stop = !end && !often && ply.note && g.help !== 'after' && (fell || (lesson && ply.uci !== lesson.uci) || (wrong && (verdict === 'blunder' || (verdict === 'mistake' && (g.help === 'full' || (reason!.concrete && lost >= 15))))));
    if (stop && !isDecided(best.cp < 0 ? best.cp : 0)) {
      g.wrong = { uci: ply.uci, verdict, lost, note: ply.note! };
      g.phase = 'wrong';
      g.say = [ply.note!, ...news];
      if (!g.chat && verdict === 'blunder' && this.random() < 0.5) g.chat = says.gotcha;
      return this.changed(g);
    }
    // In a quiet game all of this is kept for afterwards.
    g.say = g.help === 'after' ? [] : [...(ply.note ? [ply.note] : []), ...news];
    this.go(g, after, end);
  }

  /** The words for a mistake: a question for those who can find it, the answer for beginners. */
  private explain(r: Reason, verdict: Verdict, j: Judged, l: Learner, g: Game): CoachNote {
    const stage = stageOf(ratingOf(l));
    const title = { inaccuracy: 'Not quite', mistake: 'A mistake', blunder: 'Careful!' }[verdict as 'mistake'] ?? '';
    const tip = tipOn(l, r.skill);
    const arrows = r.arrows.length ? { arrows: r.arrows } : {};
    // The second time in the same position it is said plainly.
    // Missed again: one step closer to it each time.
    if (r.missed && g.retries > 0) {
      const steps = hintsFor(j.before, j.lines, null, j.last);
      const h = steps[Math.min(g.retries, 2)];
      if (h) return note('bad', h.text, { title: 'Still something better', more: tip, skill: r.skill, marks: h.marks });
    }
    const plain = stage === 1 || g.retries > 0 || !r.concrete;
    const line = j.reply && r.concrete && !r.missed && !/\d(\.|…) /.test(r.text) ? ` (${written(play(j.before, j.played), j.reply.moves, 5)})` : '';
    if (plain) return note(verdict === 'inaccuracy' ? 'info' : 'bad', r.missed ? `${r.text} ${r.ask}` : r.text, { title, more: `${r.missed ? '' : `${r.ask} `}${tip}`, skill: r.skill, marks: r.marks, ...arrows });
    return note(verdict === 'inaccuracy' ? 'info' : 'bad', r.ask, { title, more: `${r.text}${line} ${tip}`, skill: r.skill, marks: r.marks, ...arrows, later: true });
  }

  /** A skill came up: into the record, and a word when it is learned. */
  private practise(g: Game, l: Learner, skill: SkillId, ok: boolean): CoachNote[] {
    const step = practised(l, skill, ok, this.now());
    if (!ok && !g.missed.includes(skill)) g.missed.push(skill);
    if (!step) return [];
    if (step === 'learned' && !g.learned.includes(skill)) g.learned.push(skill);
    if (g.help === 'after') return [];
    return [note('star', `Next step: ${tipOn(l, skill)}`, { title: `${skillOf(skill).icon} ${step === 'learned' ? 'Learned' : 'Even better at'}: ${skillOf(skill).name.toLowerCase()}`, skill })];
  }

  /** "Try again": the move goes back, and nothing is given away. */
  again(userId: number, p: { gameId: string; version: number }): void {
    const g = this.at(userId, p, 'wrong');
    g.moves.pop();
    g.fen = toFen(this.positionAfter(g, g.moves.length));
    g.wrong = undefined;
    g.retries++;
    g.used.retries++;
    g.phase = 'you';
    g.chat = undefined;
    g.turnAt = this.now();
    this.changed(g);
  }

  /** "Leave it": the game goes on with the mistake. */
  keep(userId: number, p: { gameId: string; version: number }): void {
    const g = this.at(userId, p, 'wrong');
    g.wrong = undefined;
    g.say = [];
    this.go(g, parseFen(g.fen));
  }

  /** One more step of help in this position. */
  async help(userId: number, p: { gameId: string; version: number }): Promise<void> {
    const g = this.at(userId, p, 'you');
    const { version } = g;
    const look = await this.look(g);
    if (g.version !== version) throw new AppError('STALE_VERSION', 409);
    const l = this.records.learner(userId);
    const list = this.hintSteps(g, look, l);
    const h = list[g.hints];
    if (!h) throw new AppError('NO_MORE_HINTS', 409);
    g.hints++;
    g.used.hints++;
    g.hint = note('idea', h.text, { title: `💡 Hint ${g.hints} of ${list.length}`, marks: h.marks, arrows: h.arrows });
    // The move itself was shown: it comes back as an exercise.
    if (g.hints === 4 && look.lines[0]) {
      const skill = ideaOf(look.pos, look.lines[0].moves).skill;
      this.records.addCard(userId, { fen: g.fen, best: [uciOf(look.lines[0].moves[0])], played: '', skill }, this.now());
    }
    this.changed(g);
  }

  private hintSteps(g: Game, look: Look, l: Learner) {
    const step = this.openingStep(g, look.pos);
    if (step) {
      const m = moveFrom(look.pos, step.uci)!;
      return [
        { text: `What theory plays here: ${lower(step.text)}`, marks: [], arrows: [] },
        { text: `It is a move with the ${roleName(m)} on ${nameOf(m.from)}.`, marks: [m.from], arrows: [] },
        { text: `${step.san}.`, marks: [m.to], arrows: [[m.from, m.to] as [number, number]] },
      ];
    }
    return hintsFor(look.pos, look.lines, look.danger, this.moveAt(g, g.moves.length - 1)).slice(0, hintCount(l));
  }

  resign(userId: number, gameId: string): void {
    const g = this.gameFor(userId, gameId);
    if (g.phase === 'over') return;
    // An exercise, or a game that hardly began, just ends.
    if (g.purpose || g.moves.filter((m) => m.by === g.you).length < 3) return this.drop(g, true);
    this.finish(g, 0, 'resign');
  }

  // ---------- the computer's side ----------

  /** The move stands. On with the game, or its end. */
  private go(g: Game, after: Pos, end: ChessEnd | null = this.ended(g, after)): void {
    g.hints = 0;
    g.retries = 0;
    g.counted = false;
    const won = this.goalReached(g, after);
    if (end || won) return this.finish(g, end === 'mate' ? (after.turn === g.you ? 0 : 1) : won ? 1 : 0.5, won && !end ? 'goal' : end!);
    if (after.turn === g.you) return void this.yourTurn(g);
    g.phase = 'cpu';
    this.changed(g);
    void this.cpuTurn(g);
  }

  private async cpuTurn(g: Game): Promise<void> {
    const { version } = g;
    const p = parseFen(g.fen);
    const started = Date.now();
    const line = this.openingStep(g, p);
    let uci = line?.uci;
    if (!uci) {
      const trap = g.trap ? trapOf(g.trap) : undefined;
      try {
        uci = (await chooseMove(p, this.fromStart(g) ? g.moves.length : 99, this.o.engine, this.book, { style: g.style, strength: g.strength, ...(trap && { trap }), random: this.random }))?.uci;
      } catch (err) {
        if (this.closed) return;
        this.o.log?.(`[chess] the engine failed, playing any sensible move: ${(err as Error).message}`);
        uci = anyMove(p, this.random);
      }
    }
    // Quicker in the opening, a little longer when there is something to think about.
    const pace = (this.o.paceMs ?? 700) * (0.7 + this.random() * (g.moves.length < 12 ? 0.4 : 0.9));
    await new Promise((r) => setTimeout(r, Math.max(0, pace - (Date.now() - started))));
    if (this.closed || g.version !== version || g.phase !== 'cpu' || !uci) return;
    const m = moveFrom(p, uci)!;
    const after = play(p, m);
    g.moves.push({ uci, san: sanOf(p, m), by: p.turn });
    g.fen = toFen(after);
    const end = this.ended(g, after);
    if (end || this.goalReached(g, after)) return this.go(g, after, end);
    await this.yourTurn(g);
  }

  /** The player is to move. The board is theirs at once; what the teacher has to say follows a moment later. */
  private async yourTurn(g: Game, send = true): Promise<void> {
    g.phase = 'you';
    g.hint = undefined;
    g.turnAt = this.now();
    const name = this.fromStart(g) ? this.book.nameOf(keyOf(parseFen(g.fen))) : undefined;
    const isNew = name && name !== g.opening;
    if (name) g.opening = name;
    if (send) this.changed(g);
    const { version } = g;
    let look: Look;
    try {
      look = await this.look(g);
    } catch (err) {
      if (!this.closed) this.o.log?.(`[chess] looking at a position failed: ${(err as Error).message}`);
      return;
    }
    if (this.closed || g.version !== version) return;
    const ply = g.moves.at(-1);
    if (ply && look.lines[0]) ply.chance = this.whiteChance(look.pos, look.lines[0].cp);
    const l = this.records.learner(g.userId);
    const words = this.beforeMove(g, look, l, isNew ? name : undefined);
    this.records.save(g.userId, l);
    // What was said about the player's last move stays, if there is nothing more urgent.
    const urgent = words.some((w) => w.tone === 'trap');
    const mine = g.moves.at(-2)?.note?.text;
    const kept = g.say.filter((x) => ((x.tone !== 'info' || x.text === mine) && !(urgent && (x.tone === 'trap' || x.tone === 'idea'))) || (g.moves.length <= g.given + 1 && !urgent));
    g.say = [...words.filter((w) => w.tone === 'trap' || w.tone === 'warn'), ...kept.slice(0, 2), ...words.filter((w) => w.tone !== 'trap' && w.tone !== 'warn')].slice(0, 3);
    // Not a new version: a move made meanwhile is still good.
    this.save(g);
    this.o.send(g.userId, this.view(g));
  }

  /** What to say before a move: as much as this player still needs, and nothing about what they have learned. */
  private beforeMove(g: Game, look: Look, l: Learner, opening: string | undefined): CoachNote[] {
    const { pos, lines, danger } = look;
    const out: CoachNote[] = [];
    const stage = stageOf(ratingOf(l));
    const trap = this.trapAt(g, pos);
    // A position that only happens to be one of the traps is left alone, unless it went wrong before.
    if (trap && !g.trapsMet.includes(trap.id) && g.help !== 'after' && !trapLearned(l, trap.id) && (this.isAim(g, trap) || l.traps[trap.id]?.fell)) {
      const t = l.traps[trap.id];
      // The first time there is a word of warning. The next time they are on their own.
      if (!t) out.push(note('trap', trap.warn, { title: '🪤 Something is wrong here' }));
      else if (t.fell && !t.streak) out.push(note('trap', 'You have stood here before. What happened then?', { title: '🪤 Remember?' }));
      return out;
    }
    const step = this.openingStep(g, pos);
    if (g.purpose?.kind === 'opening') {
      const o = openingOf(g.purpose.id)!;
      const done = this.openingAt(g);
      const theirs = done > 0 && g.moves.at(-1)?.by !== g.you ? o.line[done - 1] : undefined;
      if (step) return [note('info', `${theirs && done <= o.line.length ? `${theirs[0]}: ${lower(theirs[1])} ` : ''}Your move.`, { title: `📖 ${o.name}` })];
      if (done >= o.line.length && !l.openings[o.id]?.done) {
        l.openings[o.id] = { ...(l.openings[o.id] ?? { games: 0, score: 0, accuracy: 0 }), done: true };
        return [note('star', `That was the main line. Now play on. ${(g.you === 'w' ? o.white : o.black).join(' ')}`, { title: `📖 ${o.name}: learned`, more: `Watch out: ${o.watch.join(' ')}`, skill: 'theory' })];
      }
    }
    if (g.help === 'after' || !lines[0]) return out;
    const best = lines[0];
    const idea = ideaOf(pos, best.moves, look.threat, this.moveAt(g, g.moves.length - 1));
    const theirs = g.moves.at(-1);
    const theirMove = theirs && theirs.by !== g.you ? this.moveAt(g, g.moves.length - 1) : undefined;
    const theirPos = theirMove ? this.positionAfter(g, g.moves.length - 1) : undefined;
    if (danger && !knows(l, danger.skill) && !(idea.tactic?.id === 'mate')) {
      if (stage === 1) out.push(note('warn', danger.text, { title: '👁️ Look out', marks: danger.marks, arrows: danger.arrows, skill: danger.skill }));
      else if (g.help === 'full' || danger.skill === 'mate1') out.push(note('warn', 'Their move had a point. What do they want?', { title: '👁️ Stop and look', more: danger.text, marks: danger.marks, arrows: danger.arrows, later: true, skill: danger.skill }));
    }
    if (idea.tactic && (idea.gain >= 2 || idea.tactic.id === 'mate') && !knows(l, idea.skill) && (g.help === 'full' || l.skills[idea.skill]?.missed)) {
      out.push(note('idea', stage === 1 ? questionFor(idea.tactic.id) : 'There is something in this position. Look at checks, captures and threats.', { title: '✨ A chance', more: stage > 1 ? questionFor(idea.tactic.id) : (hintsFor(pos, lines, null)[1]?.text ?? ''), skill: idea.skill }));
    }
    if (out.length || g.help === 'some') {
      if (out.length) return out;
      if (opening && !opening.includes(':')) return [note('info', `This is the ${opening}.`, { title: '📖 Opening' })];
      // Now and then something to think about, at their depth.
      if (Math.floor(g.moves.length / 2) % 6 !== 5) return out;
      const topic = weakest(l) ?? idea.skill;
      return [note('info', tipOn(l, topic), { title: `${skillOf(topic).icon} ${skillOf(topic).name}`, skill: topic })];
    }
    // Something for every move: what their move was about, and a question to start from.
    const about = theirMove && theirPos ? explainTheirs(theirPos, theirMove) : '';
    if (inCheck(pos)) return [note('warn', 'Check! Can you take the piece, or put something in between? Otherwise the king has to move.', { title: 'Check', marks: [kingOf(pos.board, pos.turn)] })];
    if (opening) return [note('info', `${about ? `${theirs!.san}: ${lower(about)} ` : ''}You are in the ${opening}.`, { title: '📖 Opening' })];
    const turn = Math.floor(g.moves.length / 2);
    if (turn % 4 === 3) {
      const skill = weakest(l) ?? idea.skill;
      return [note('info', tipOn(l, skill), { title: `${skillOf(skill).icon} ${skillOf(skill).name}`, skill })];
    }
    return [note('info', `${about ? `${theirs!.san}: ${lower(about)} ` : ''}${questionOf(idea.skill)}`)];
  }

  // ---------- the end ----------

  private ended(g: Game, p: Pos): ChessEnd | null {
    return endOf(p, this.timesSeen(g, p));
  }

  private timesSeen(g: Game, p: Pos): number {
    const key = keyOf(p);
    let q = parseFen(g.start);
    let n = keyOf(q) === key ? 1 : 0;
    for (const m of g.moves) {
      q = play(q, moveFrom(q, m.uci)!);
      if (keyOf(q) === key) n++;
    }
    return n;
  }

  /** A lesson's task is done: a won position safely turned into a queen, or a draw held long enough. */
  private goalReached(g: Game, p: Pos): boolean {
    if (g.purpose?.kind !== 'lesson' || g.moves.length < 2) return false;
    const { goal } = g.purpose;
    const mine = materialOf(p.board, g.you) - materialOf(p.board, other(g.you));
    if (goal === 'draw') return deadPosition(p) || (g.moves.length >= 50 && mine > -6);
    if (goal === 'mate') return false;
    const started = parseFen(g.start);
    const ahead = mine - (materialOf(started.board, g.you) - materialOf(started.board, other(g.you)));
    const queen = piecesOf(p.board, g.you).some((x) => x.role === 'q') && !piecesOf(p.board, other(g.you)).some((x) => x.role === 'q');
    // Their move has to be answered first: a new queen may still be taken.
    return p.turn === g.you && queen && ahead >= 4;
  }

  private finish(g: Game, score: 1 | 0.5 | 0, how: TrainingEnd): void {
    const { purpose } = g;
    if (purpose?.kind === 'lesson' && purpose.goal === 'draw' && score === 0.5) score = 1;
    g.phase = 'over';
    g.result = { score, how };
    g.hint = undefined;
    g.wrong = undefined;
    const s = styleOf(g.style);
    if (!purpose) g.chat = score === 1 ? s.says.lose : score === 0 ? s.says.win : undefined;
    g.report = this.records.change(g.userId, (l) => this.report(g, l, score));
    g.say = [];
    this.changed(g);
  }

  private report(g: Game, l: Learner, score: 1 | 0.5 | 0): Report {
    const played = g.moves.slice(g.given);
    const mine = played.filter((m) => m.by === g.you);
    const accuracy = (list: Ply[]) => (list.length ? Math.round(list.reduce((n, m) => n + accuracyOf(m.lost ?? 0), 0) / list.length) : null);
    // The computer's moves weren't judged one by one: what they cost shows in how the chances changed.
    const swings: Ply[] = [];
    played.forEach((m, i) => {
      const prev = played[i - 1];
      if (m.by !== g.you && prev?.chance !== undefined && m.chance !== undefined) swings.push({ ...m, lost: Math.max(0, g.you === 'w' ? m.chance - prev.chance : prev.chance - m.chance) });
    });
    const part: Record<'opening' | 'middle' | 'end', Ply[]> = { opening: [], middle: [], end: [] };
    let q = this.positionAfter(g, g.given);
    const ways = { captures: 0, attacks: 0, castleAt: 0, queenEarly: false, hasty: 0 };
    for (const m of played) {
      const mv = moveFrom(q, m.uci)!;
      const next = play(q, mv);
      if (m.by === g.you) {
        part[isOpening(q) ? 'opening' : isEndgame(q) ? 'end' : 'middle'].push(m);
        if (mv.capture) ways.captures++;
        if (inCheck(next) || ideaOf(q, [mv]).skill === 'kingattack') ways.attacks++;
        if (mv.castle) ways.castleAt = q.full;
        if (roleOf(mv.piece) === 'q' && q.full <= 6 && !mv.capture) ways.queenEarly = true;
        if ((m.lost ?? 0) >= 11 && (m.ms ?? 99_999) < 5000) ways.hasty++;
      }
      q = next;
    }
    const phases = { opening: accuracy(part.opening), middle: accuracy(part.middle), end: accuracy(part.end) };
    const total = accuracy(mine) ?? 0;
    const before = ratingOf(l);
    const counted = !g.purpose && mine.length >= 8;
    if (counted) {
      rate(l, g.strength, score, g.used.hints + g.used.retries);
      const r = (l.styles[g.style] ??= { won: 0, drawn: 0, lost: 0, best: 0 });
      r[score === 1 ? 'won' : score === 0 ? 'lost' : 'drawn']++;
      if (score === 1) r.best = Math.max(r.best, g.strength);
      if (g.opening) {
        const family = g.opening.split(':')[0];
        const o = (l.openings[family] ??= { games: 0, score: 0, accuracy: 0 });
        o.accuracy = Math.round((o.accuracy * o.games + (phases.opening ?? total)) / (o.games + 1));
        o.games++;
        o.score += score;
      }
      for (const k of ['opening', 'middle', 'end'] as const) if (phases[k] !== null) l.phases[k] = l.phases[k] === null ? phases[k] : l.phases[k]! * 0.75 + phases[k]! * 0.25;
      const w = l.ways;
      // The last dozen games count most.
      if (w.games >= 12) for (const k of Object.keys(w) as (keyof typeof w)[]) w[k] *= 11 / 12;
      w.games++;
      w.captures += ways.captures;
      w.attacks += ways.attacks;
      if (ways.castleAt) {
        w.castled++;
        w.castleAt += ways.castleAt;
      }
      if (ways.queenEarly) w.queenEarly++;
      w.hasty += ways.hasty;
    }
    const at = (m: Ply) => g.moves.indexOf(m);
    const counts: Report['counts'] = {};
    for (const m of mine) if (m.verdict) counts[m.verdict] = (counts[m.verdict] ?? 0) + 1;
    const worst = mine.filter((m) => (m.lost ?? 0) >= 8).sort((a, b) => b.lost! - a.lost!);
    const moments = [...worst.slice(0, 3), ...mine.filter((m) => m.verdict === 'great').slice(0, 1)].map(at).sort((a, b) => a - b);
    const main = worst.find((m) => m.skill)?.skill;
    const due = this.records.cardCounts(g.userId, this.now()).due;
    const next = planFor(l, due).filter((s) => !(s.kind === 'trap' && g.purpose?.kind === 'trap' && s.id === g.purpose.id));
    return {
      accuracy: total,
      theirs: accuracy(swings) ?? 0,
      phases,
      counts,
      moments,
      rating: { before, after: ratingOf(l), counted },
      learned: g.learned,
      missed: g.missed,
      moral: main ? `${skillOf(main).name}: ${tipOn(l, main)}` : total >= 85 && score > 0 ? 'Hardly a mistake. Try a stronger opponent, or a new style.' : (insightsOf(l)[0] ?? 'Well played. One more?'),
      next: next.slice(0, 3),
    };
  }

  /** The game ends without a result. */
  private drop(g: Game, tell = false): void {
    g.phase = 'over';
    g.version++;
    this.live.delete(g.id);
    this.o.db.prepare('DELETE FROM chess_games WHERE id = ?').run(g.id);
    if (tell) this.o.send(g.userId, this.view(g));
  }

  // ---------- looking ----------

  private nodes(l: Learner): number {
    return Math.round(NODES[stageOf(ratingOf(l))] * (this.o.effort ?? 1));
  }

  private async search(p: Pos, opts: { nodes: number; ms: number; lines?: number; only?: string[] }): Promise<{ cp: number; mate?: number; moves: Move[] }[]> {
    const lines: Line[] = await this.o.engine.search(toFen(p), { ...opts, nodes: Math.max(500, Math.round(opts.nodes)), urgent: true });
    return lines.map((x) => ({ cp: x.cp, ...(x.mate !== undefined && { mate: x.mate }), moves: movesOf(p, x.pv) })).filter((x) => x.moves.length);
  }

  /** The engine sometimes shows only the first move or two of its line; the teacher needs to see how it goes on. */
  private async longer(p: Pos, line: { cp: number; mate?: number; moves: Move[] }): Promise<{ cp: number; mate?: number; moves: Move[] }> {
    let out = line;
    for (let i = 0; i < 2 && out.moves.length < 5; i++) {
      let q = p;
      for (const m of out.moves) q = play(q, m);
      if (!legalMoves(q).length) break;
      const more = (await this.search(q, { nodes: 40_000 * (this.o.effort ?? 1), ms: 500 }))[0];
      if (!more) break;
      out = { ...out, moves: [...out.moves, ...more.moves] };
    }
    return out;
  }

  /** The position the player has in front of them, looked at once. */
  private look(g: Game): Promise<Look> {
    const known = this.looks.get(g);
    if (known?.key === g.fen) return known.look;
    const pos = parseFen(g.fen);
    const l = this.records.learner(g.userId);
    const nodes = this.nodes(l);
    const look = (async (): Promise<Look> => {
      const turned = passed(pos);
      const [lines, theirs] = await Promise.all([this.search(pos, { nodes, ms: LOOK_MS, lines: 4 }), turned && legalMoves(turned).length ? this.search(turned, { nodes: nodes / 3, ms: 900 }) : []]);
      if (lines[0]) lines[0] = await this.longer(pos, lines[0]);
      // A threat is something that comes at once and costs something: not just a line that wins a pawn in the end.
      const real = (x: { cp: number; mate?: number; moves: Move[] }) => (x.mate !== undefined ? x.mate > 0 : wins(turned!, x.moves.slice(0, 3)) >= 1 && x.cp + (lines[0]?.cp ?? 0) >= 100);
      const threat = theirs[0] && real(theirs[0]) ? await this.longer(turned!, theirs[0]) : null;
      return { pos, lines, threat: threat?.moves ?? [], danger: dangerOf(pos, threat) };
    })();
    // A failed look is tried again the next time someone asks.
    look.catch(() => this.looks.get(g)?.look === look && this.looks.delete(g));
    this.looks.set(g, { key: g.fen, look });
    return look;
  }

  /** What the engine's evaluation says about the difference between two positions. */
  private async deeper(best: Pos, played: Pos, you: Side): Promise<{ skill: SkillId; text: string } | null> {
    const [a, b] = await Promise.all([this.o.engine.terms(toFen(best), true), this.o.engine.terms(toFen(played), true)]);
    return a && b ? termReason(a.terms, b.terms, you, isEndgame(played)) : null;
  }

  private whiteChance(p: Pos, cpForTurn: number): number {
    return Math.round(chance(p.turn === 'w' ? cpForTurn : -cpForTurn) * 10) / 10;
  }

  // ---------- where we are ----------

  private fromStart(g: Game): boolean {
    return g.start === START_FEN;
  }

  private positionAfter(g: Game, plies: number): Pos {
    let p = parseFen(g.start);
    for (const m of g.moves.slice(0, plies)) p = play(p, moveFrom(p, m.uci)!);
    return p;
  }

  private moveAt(g: Game, i: number): Move | undefined {
    const m = g.moves[i];
    return m && moveFrom(this.positionAfter(g, i), m.uci);
  }

  /** This is the trap the computer has been heading for. */
  private isAim(g: Game, t: Trap): boolean {
    return g.trap === t.id;
  }

  /** The trap this position is, if the computer's side is the one that sets it. */
  private trapAt(g: Game, p: Pos): Trap | undefined {
    if (!this.fromStart(g) || p.turn !== g.you) return undefined;
    const t = ARMED.get(keyOf(p));
    return t && t.by !== g.you ? t : undefined;
  }

  /** How far a game that practises an opening has followed its main line. */
  private openingAt(g: Game): number {
    if (g.purpose?.kind !== 'opening') return 0;
    const o = openingOf(g.purpose.id)!;
    const line = playLine(START_FEN, o.line.map(([san]) => san).join(' ')).moves.map(uciOf);
    let i = 0;
    while (i < g.moves.length && i < line.length && g.moves[i].uci === line[i]) i++;
    return i;
  }

  /** The main line's next move, while the game is still on it. */
  private openingStep(g: Game, p: Pos): { uci: string; san: string; text: string } | undefined {
    if (g.purpose?.kind !== 'opening') return undefined;
    const o = openingOf(g.purpose.id)!;
    const line = playLine(START_FEN, o.line.map(([san]) => san).join(' '));
    const i = line.before.findIndex((q) => keyOf(q) === keyOf(p));
    return i < 0 ? undefined : { uci: uciOf(line.moves[i]), san: o.line[i][0], text: o.line[i][1] };
  }

  private openingNote(step: { uci: string; san: string; text: string }, ply: Ply, lost: number, reason: Reason | null, before: Pos): CoachNote {
    if (ply.uci === step.uci) return note('good', step.text, { title: `📖 ${step.san}`, skill: 'theory' });
    if (reason && lost >= 11) return note('bad', reason.text, { title: 'Not here', more: `Theory plays ${step.san}: ${lower(step.text)}`, skill: reason.skill, marks: reason.marks, arrows: reason.arrows });
    const known = this.book.has(keyOf(before), ply.uci);
    return note('info', `${known ? 'That is played too, but it is a different road.' : 'Playable, but not our line.'} What would fit the idea better?`, { title: 'Another way', more: `The main line is ${step.san}: ${lower(step.text)}`, skill: 'theory' });
  }

  // ---------- saving and showing ----------

  private changed(g: Game): void {
    g.version++;
    this.save(g);
    this.o.send(g.userId, this.view(g));
  }

  private save(g: Game): void {
    this.o.db
      .prepare('INSERT INTO chess_games (id, user_id, data, finished, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, finished = excluded.finished, updated_at = excluded.updated_at')
      .run(g.id, g.userId, JSON.stringify(g), g.phase === 'over' ? 1 : 0, this.now());
    if (g.phase === 'over') this.live.delete(g.id);
  }

  private prune(userId: number): void {
    this.o.db.prepare('DELETE FROM chess_games WHERE user_id = ? AND finished = 1 AND id NOT IN (SELECT id FROM chess_games WHERE user_id = ? AND finished = 1 ORDER BY updated_at DESC LIMIT ?)').run(userId, userId, KEEP_GAMES);
  }

  view(g: Game): TrainingView {
    const over = g.phase === 'over';
    const quiet = g.help === 'after' && !over;
    const l = this.records.learner(g.userId);
    const steps = g.phase === 'you' ? (this.openingStep(g, parseFen(g.fen)) ? 3 : hintCount(l)) : 0;
    return {
      id: g.id,
      version: g.version,
      you: g.you,
      style: g.style,
      strength: g.strength,
      help: g.help,
      start: g.start,
      fen: g.fen,
      given: g.given,
      moves: g.moves.map((m) => ({
        uci: m.uci,
        san: m.san,
        ...(!quiet && m.verdict && { verdict: m.verdict }),
        ...(!quiet && m.note && { note: m.note }),
        ...(m.helped && { helped: true as const }),
        // How the game really stands is only told afterwards: during it, that would be playing for them.
        ...(over && { lost: m.lost, chance: m.chance, ...(m.best && { best: m.best[0] }) }),
      })),
      phase: g.phase,
      say: g.say,
      ...(g.chat && { chat: g.chat }),
      ...(g.phase === 'wrong' && { retry: true }),
      ...(g.hint && { hint: g.hint }),
      hintsLeft: Math.max(0, steps - g.hints),
      ...(g.opening && { opening: g.opening }),
      ...(g.purpose && { purpose: g.purpose }),
      ...(g.result && { result: g.result }),
      used: g.used,
      ...(g.report && { report: g.report }),
    };
  }

  close(): void {
    this.closed = true;
    this.live.clear();
  }
}

const STALEMATE: Reason = {
  skill: 'basicmates',
  text: 'Stalemate: their king isn’t in check, and they have no move. That is a draw.',
  ask: 'Before each move in a won game: does their king still have a move?',
  marks: [],
  arrows: [],
  concrete: true,
};

/** How many steps of help there are: a strong player gets a push, not an answer. */
const hintCount = (l: Learner): number => [0, 4, 4, 3, 3, 2][stageOf(ratingOf(l))];

const lower = (s: string): string => (/^[A-Z][a-z]/.test(s) && !/^(Black|White|I |Scholar|Najdorf|Gr|Nimzo)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const roleName = (m: Move): string => ({ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' })[roleOf(m.piece)];
const moveSan = (s: string): string => s.replace(/[+#]/g, '');

/** Without the engine: take what is free, or anything legal. */
function anyMove(p: Pos, random: () => number): string {
  const all = legalMoves(p);
  const good = all.filter((m) => wins(p, [m]) >= 1);
  const list = good.length ? good : all.filter((m) => wins(p, [m]) >= 0);
  const from = list.length ? list : all;
  return uciOf(from[Math.floor(random() * from.length)]);
}

