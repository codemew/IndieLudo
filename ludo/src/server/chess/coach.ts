import {
  VALUE,
  attackersOf,
  attacksFrom,
  endOf,
  exchange,
  fileOf,
  inCheck,
  kingOf,
  materialOf,
  moveFrom,
  nameOf,
  other,
  pieceOf,
  piecesOf,
  play,
  rankOf,
  roleOf,
  sanOf,
  sideOf,
  type Move,
  type Piece,
  type Pos,
  type Role,
  type Side,
  type Square,
} from '../../shared/chess/rules.js';
import { openFiles, tacticsIn, type OnBoard, type Tactic } from '../../shared/chess/tactics.js';
import { skillOf, type SkillId } from '../../shared/chess/skills.js';
import type { CoachNote, Verdict } from '../../shared/chess/school.js';
import type { TermName, Terms } from './engine.js';

/**
 * What the teacher makes of a move. The engine says how good it is; everything here is about why,
 * in words, and about which skill it shows or lacks. Nothing here plays or searches: it only reads
 * the engine's lines, so all of it can be tested with a position and a line.
 */

// ---------- how good ----------

/** The chance to win from a score, 0 to 100 (the curve Lichess fitted to real games). */
export const chance = (cp: number): number => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-2000, Math.min(2000, cp)))) - 1);

/** How well a move was played, 0 to 100, from what it cost. */
export const accuracyOf = (lost: number): number => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * lost) - 3.1669));

export function verdictOf(lost: number, only: boolean): Verdict {
  if (lost < 2.5) return only ? 'great' : 'best';
  if (lost < 6) return 'good';
  if (lost < 11) return 'inaccuracy';
  return lost < 19 ? 'mistake' : 'blunder';
}

// ---------- words ----------

const ROLE_NAME: Record<Role, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** "your knight on f3", "their king". */
const named = (x: OnBoard, whose: 'your' | 'their'): string => (x.role === 'k' ? `${whose} king` : `${whose} ${ROLE_NAME[x.role]} on ${nameOf(x.s)}`);
const both = (list: string[]): string => (list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
export const count = (n: number): string => NUMBER[n] ?? String(n);

/** "3. Nf3 Nc6 4. Bb5": a line with its move numbers. */
export function written(p: Pos, line: readonly Move[], max = 6): string {
  const out: string[] = [];
  for (const [i, m] of line.slice(0, max).entries()) {
    if (p.turn === 'w') out.push(`${p.full}.`);
    else if (i === 0) out.push(`${p.full}…`);
    out.push(sanOf(p, m));
    p = play(p, m);
  }
  return out.join(' ');
}

export function movesOf(p: Pos, pv: readonly string[], max = 12): Move[] {
  const out: Move[] = [];
  for (const u of pv.slice(0, max)) {
    const m = moveFrom(p, u);
    if (!m) break;
    out.push(m);
    p = play(p, m);
  }
  return out;
}

export const SKILL_OF: Record<Tactic['id'], SkillId> = {
  mate: 'mate2',
  hanging: 'hanging',
  count: 'count',
  fork: 'fork',
  pin: 'pin',
  skewer: 'skewer',
  discovered: 'discovered',
  doublecheck: 'discovered',
  defender: 'defender',
  deflection: 'deflection',
  decoy: 'decoy',
  trapped: 'trapped',
  between: 'between',
  promotion: 'promotion',
};
export function skillFor(t: Tactic): SkillId {
  if (t.id !== 'mate') return SKILL_OF[t.id];
  if (t.pattern === 'backrank' || t.pattern === 'smothered') return t.pattern;
  return t.mate === 1 ? 'mate1' : t.mate === 2 ? 'mate2' : 'mate3';
}

/** A tactic in a sentence, by whoever does it: "you" or "they". */
export function tell(t: Tactic, doer: 'you' | 'they'): string {
  const [mine, foe] = doer === 'you' ? (['your', 'their'] as const) : (['their', 'your'] as const);
  const by = named(t.by, mine);
  const [a, b] = t.targets.map((x) => named(x, foe));
  switch (t.id) {
    case 'mate': {
      const how = t.pattern === 'backrank' ? ' on the back rank' : t.pattern === 'smothered' ? ', smothered by its own pieces' : '';
      return t.mate === 1 ? `That is checkmate${how}.` : `That is mate in ${count(t.mate!)}${how}.`;
    }
    case 'hanging':
      return `${cap(a)} has no guard: it can simply be taken.`;
    case 'count':
      return VALUE[t.by.role] < VALUE[t.targets[0].role] ? `${cap(a)} is worth more than the ${ROLE_NAME[t.by.role]} that can take it: a good trade, whatever comes back.` : `${cap(a)} is attacked more often than it is guarded.`;
    case 'fork':
      return `A fork: ${by} attacks ${both(t.targets.slice(0, 3).map((x) => named(x, foe)))} at once.`;
    case 'pin':
      return `${cap(a)} is pinned${b ? `: behind it stands ${b}` : ''}.`;
    case 'skewer':
      return `A skewer: ${a} has to move, and ${b} behind it falls.`;
    case 'discovered':
      return `A discovered attack: a piece steps aside, and ${by} hits ${a}.`;
    case 'doublecheck':
      return `Double check: two pieces attack ${a}, so only the king may move.`;
    case 'defender':
      return `${cap(a)} was the guard of ${b}. Without it, that falls.`;
    case 'deflection':
      return `${cap(a)} is called away from its duty, and ${b ?? 'what it guarded'} is left alone.`;
    case 'decoy':
      return `${cap(a)} is lured onto a square where the next move hits it.`;
    case 'trapped':
      return `${cap(a)} is attacked and has no safe square left.`;
    case 'between':
      return 'An in-between move: first something stronger, and only then taking back.';
    case 'promotion':
      return `${cap(mine)} pawn gets through and becomes a new piece.`;
  }
}

// ---------- what a line brings ----------

/** What the line wins for whoever starts it, in pawns, with a capture that is still open counted out. */
export function wins(p: Pos, line: readonly Move[]): number {
  const me = p.turn;
  const before = materialOf(p.board, me) - materialOf(p.board, other(me));
  let q = p;
  let best = -Infinity;
  // The balance after each of their answers: a line may stop in the middle of a trade.
  for (const [i, m] of line.entries()) {
    q = play(q, m);
    const now = materialOf(q.board, me) - materialOf(q.board, other(me)) - before;
    if (q.turn === me) best = now;
    else if (i === line.length - 1) best = now - exchange(q.board, m.to, other(me));
  }
  return best;
}

/** What is said of a move that is simply fine: a reason to say nothing. */
export const NOTHING_SPECIAL = 'improves the position';

export interface Idea {
  skill: SkillId;
  /** What the move is for, starting with a verb: "brings out a new piece". */
  text: string;
  tactic?: Tactic;
  /** It wins something for real (pawns). */
  gain: number;
}

export const isOpening = (p: Pos): boolean => p.full <= 12 && piecesOf(p.board, 'w').length + piecesOf(p.board, 'b').length > 24;
/** The queens are gone, or hardly anything else is left. */
export function isEndgame(p: Pos): boolean {
  const big = (s: Side) => piecesOf(p.board, s).reduce((n, x) => n + (x.role === 'p' || x.role === 'k' ? 0 : VALUE[x.role]), 0);
  return big('w') + big('b') <= 26 || Math.max(big('w'), big('b')) <= 13;
}
const homeRank = (side: Side): number => (side === 'w' ? 0 : 7);
/** The rank seen from this side: 1 to 8. */
const rankFor = (s: Square, side: Side): number => (side === 'w' ? rankOf(s) + 1 : 8 - rankOf(s));
const minorsAtHome = (p: Pos, side: Side): number => piecesOf(p.board, side).filter((x) => (x.role === 'n' || x.role === 'b') && rankOf(x.s) === homeRank(side)).length;

export function isPassed(board: readonly (Piece | null)[], s: Square, side: Side): boolean {
  const foe = pieceOf(other(side), 'p');
  return !board.some((q, t) => q === foe && Math.abs(fileOf(t) - fileOf(s)) <= 1 && rankFor(t, side) > rankFor(s, side));
}

/** A square from which no enemy pawn can ever chase it. */
function isHole(board: readonly (Piece | null)[], s: Square, side: Side): boolean {
  const foe = pieceOf(other(side), 'p');
  return !board.some((q, t) => q === foe && Math.abs(fileOf(t) - fileOf(s)) === 1 && rankFor(t, side) > rankFor(s, side));
}

/**
 * What a move is good for: the first thing about it that a teacher would mention. `line`: how the
 * engine goes on after it. `threat`: what the other side would do if it were their move.
 */
export function ideaOf(p: Pos, line: readonly Move[], threat: readonly Move[] = [], last?: Move): Idea {
  const m = line[0];
  const me = p.turn;
  const foe = other(me);
  const after = play(p, m);
  const role = roleOf(m.piece);
  const gain = wins(p, line);
  const tactics = tacticsIn(p, line, last);
  // Only what comes at once or right after the first answer: later on it is no longer what this move is about.
  const lead = tactics.find((t) => t.id === 'mate') ?? (gain >= 1 ? tactics.find((t) => t.ply <= 2) : undefined);
  if (lead) return { skill: skillFor(lead), text: lead.id === 'mate' ? `mates${lead.mate! > 1 ? ` in ${count(lead.mate!)}` : ''}` : `wins something: ${skillOf(skillFor(lead)).name.toLowerCase()}`, tactic: lead, gain };
  if (inCheck(p)) return { skill: 'threats', text: m.capture ? 'takes the piece that gives check' : role === 'k' ? 'brings the king out of check' : 'blocks the check', gain };
  if (m.castle) return { skill: 'castle', text: 'brings the king to safety and a rook into the game', gain };
  if (m.promo) return { skill: 'promotion', text: 'makes a new queen', gain };
  if (last?.capture && m.to === last.to) return { skill: 'count', text: 'takes back', gain };
  if (m.capture && gain >= 1) return { skill: 'hanging', text: `wins ${roleOf(m.capture) === 'p' ? 'a pawn' : `the ${ROLE_NAME[roleOf(m.capture)]}`}`, gain };
  // Something of theirs was in the air, and this stops it.
  const danger = threat.length ? wins({ ...p, turn: foe, ep: -1 }, threat) : 0;
  if (danger >= 1 && threat.length) {
    const hit = threat[0];
    const still = moveFrom(after, nameOf(hit.from) + nameOf(hit.to) + (hit.promo ?? ''));
    if (!still || exchange(after.board, hit.to, foe, hit.from) <= 0 || m.from === hit.to) return { skill: 'threats', text: 'takes care of what they threatened', gain };
  }
  const endgame = isEndgame(p);
  if (role === 'p' && isPassed(p.board, m.from, me) && rankFor(m.to, me) >= 4 && endgame) return { skill: 'passed', text: 'pushes a passed pawn', gain };
  if (role === 'k' && endgame) return { skill: 'kingend', text: 'brings the king into the game', gain };
  if (isOpening(p)) {
    if ((role === 'n' || role === 'b') && rankOf(m.from) === homeRank(me)) {
      const guards = attacksFrom(after.board, m.to).find((s) => after.board[s] && sideOf(after.board[s]!) === me && attackersOf(p.board, s, foe).length && !attackersOf(p.board, s, me).length);
      return { skill: 'develop', text: guards === undefined ? 'brings out a new piece' : `brings out a new piece and guards ${nameOf(guards)}`, gain };
    }
    if (role === 'p' && [3, 4].includes(fileOf(m.to)) && [4, 5].includes(rankFor(m.to, me))) return { skill: 'center', text: 'takes a share of the centre', gain };
  }
  if (role === 'r') {
    const files = openFiles(after.board, me);
    if (rankFor(m.to, me) === 7) return { skill: 'files', text: 'brings a rook to the seventh rank', gain };
    if (fileOf(m.from) !== fileOf(m.to) && (files.open.includes(fileOf(m.to)) || files.half.includes(fileOf(m.to)))) return { skill: 'files', text: `puts a rook on the ${files.open.includes(fileOf(m.to)) ? 'open' : 'half-open'} ${'abcdefgh'[fileOf(m.to)]}-file`, gain };
    if (endgame) return { skill: 'rookend', text: 'makes the rook active', gain };
  }
  if (role === 'n' && [4, 5, 6].includes(rankFor(m.to, me)) && isHole(after.board, m.to, me) && attackersOf(after.board, m.to, me).some((s) => roleOf(after.board[s]!) === 'p')) return { skill: 'outpost', text: 'puts the knight on a square where no pawn can chase it', gain };
  if (m.capture) {
    const ahead = materialOf(p.board, me) - materialOf(p.board, foe);
    if (ahead >= 2 && roleOf(m.capture) !== 'p') return { skill: 'convert', text: 'trades pieces while you are ahead', gain };
    return { skill: 'trades', text: 'trades', gain };
  }
  if (role === 'p') {
    const hits = attacksFrom(after.board, m.to).some((s) => after.board[s] === pieceOf(foe, 'p')) || attackersOf(after.board, m.to, foe).some((s) => roleOf(after.board[s]!) === 'p');
    if (hits) return { skill: isOpening(p) ? 'center' : 'plan', text: 'strikes at their pawns', gain };
    const k = kingOf(p.board, me);
    if (rankFor(k, me) === 1 && [6, 7, 1, 0].includes(fileOf(m.to)) && Math.abs(fileOf(k) - fileOf(m.to)) <= 1) return { skill: 'backrank', text: 'gives the king some air', gain };
    if (rankFor(m.to, me) >= 5) return { skill: 'space', text: 'takes space', gain };
  }
  const king = kingOf(after.board, foe);
  const near = (b: Pos) => piecesOf(b.board, me).filter((x) => x.role !== 'k' && x.role !== 'p' && attacksFrom(b.board, x.s).some((s) => Math.max(Math.abs(fileOf(s) - fileOf(king)), Math.abs(rankOf(s) - rankOf(king))) <= 1)).length;
  if (inCheck(after) || near(after) > near(p)) return { skill: 'kingattack', text: 'brings another piece near their king', gain };
  if (role !== 'p' && role !== 'k') {
    const room = attacksFrom(after.board, m.to).length - attacksFrom(p.board, m.from).length;
    if (room >= 2 || endgame) return { skill: 'activity', text: `gives the ${ROLE_NAME[role]} a better square`, gain };
  }
  return { skill: isOpening(p) ? 'theory' : 'plan', text: NOTHING_SPECIAL, gain };
}

// ---------- why a move was wrong ----------

export interface Judged {
  /** The position before the move, and the move. */
  before: Pos;
  played: Move;
  /** The engine's best lines before the move (from the player's side), best first. */
  lines: readonly { cp: number; mate?: number; moves: readonly Move[] }[];
  /** The best answer to the move played (from the other side), empty when the game is over. */
  reply: { cp: number; mate?: number; moves: readonly Move[] } | null;
  /** What the other side threatened before the move, if anything. */
  threat: readonly Move[];
  last?: Move;
  /** What the move cost, in winning chances (0 to 100). */
  lost: number;
}

export interface Reason {
  skill: SkillId;
  /** For everyone: what went wrong, without the better move. */
  text: string;
  /** Put as a question, for a player who can find it alone. */
  ask: string;
  marks: Square[];
  arrows: [Square, Square][];
  /** Whether it is about something concrete (material or mate) rather than taste. */
  concrete: boolean;
  /** It isn't a mistake that was made but a chance that was missed. */
  missed?: true;
  /** There is nothing on the board to point at: the engine's evaluation may know more (termReason). */
  vague?: true;
}

const arrow = (m: Move): [Square, Square] => [m.from, m.to];

/** Why the move played was wrong. */
export function reasonFor(j: Judged): Reason {
  const { before, played, reply, threat, lines } = j;
  const me = before.turn;
  const foe = other(me);
  const after = play(before, played);
  const best = lines[0];
  if (reply && reply.moves.length) {
    const r = reply.moves;
    const loss = wins(after, r);
    const tactics = tacticsIn(after, r, played);
    const main = tactics[0];
    const san = sanOf(after, r[0]);
    const known = threat.length > 0 && threat[0].from === r[0].from && threat[0].to === r[0].to;
    if (reply.mate !== undefined && reply.mate > 0 && !(best?.mate !== undefined && best.mate < 0)) {
      const n = reply.mate;
      return {
        skill: known ? 'threats' : n === 1 ? 'mate1' : 'kingsafety',
        text: `${known ? 'They were threatening mate, and it is still there' : 'This lets them mate you'}: ${written(after, r, 5)}${n > 3 ? ' and so on' : ''}.`,
        ask: n === 1 ? 'Look at every check they have now. One of them ends the game.' : 'Your king is in danger after this. Look at their checks, one by one.',
        marks: [kingOf(after.board, me)],
        arrows: [arrow(r[0])],
        concrete: true,
      };
    }
    // Taking back at the end of an even trade isn't a loss.
    const paid = played.capture ? VALUE[roleOf(played.capture)] : 0;
    if (loss - paid >= 1 || (loss >= 1 && j.lost >= 11 && wins(before, best?.moves ?? []) > paid - loss + 0.5)) {
      const target = r.find((m, i) => i % 2 === 0 && m.capture);
      const fallen = target?.to;
      const piece = target?.capture ? ROLE_NAME[roleOf(target.capture)] : 'piece';
      if (r[0].to === played.to && r[0].capture) {
        const guarded = attackersOf(after.board, played.to, me).length > 0;
        return {
          skill: guarded ? 'count' : 'hanging',
          text: `On ${nameOf(played.to)} your ${ROLE_NAME[roleOf(r[0].capture)]} can be taken by the ${ROLE_NAME[roleOf(r[0].piece)]} on ${nameOf(r[0].from)}${guarded ? `, and what you get back is worth less` : ', and nothing guards it'}.`,
          ask: `Look at ${nameOf(played.to)} again: what can take there, and what do you get for it?`,
          marks: [played.to],
          arrows: [arrow(r[0])],
          concrete: true,
        };
      }
      if (known) {
        return {
          skill: 'threats',
          text: `They were already threatening ${san}, and your move doesn’t stop it.${main && main.id !== 'hanging' ? ` ${tell(main, 'they')}` : ` It costs you the ${piece}.`}`,
          ask: 'Their last move had a point. What were they going to do next?',
          marks: fallen === undefined ? [] : [fallen],
          arrows: [arrow(r[0])],
          concrete: true,
        };
      }
      const guard = r[0].capture && attacksFrom(before.board, played.from).includes(r[0].to) && !attacksFrom(after.board, played.to).includes(r[0].to);
      if (guard) {
        return {
          skill: 'defender',
          text: `Your ${ROLE_NAME[roleOf(played.piece)]} was guarding ${nameOf(r[0].to)}. Now that it has left, ${san} wins your ${ROLE_NAME[roleOf(r[0].capture!)]}.`,
          ask: `What was your ${ROLE_NAME[roleOf(played.piece)]} doing on ${nameOf(played.from)}? It had a job there.`,
          marks: [r[0].to, played.from],
          arrows: [arrow(r[0])],
          concrete: true,
        };
      }
      if (main && main.id !== 'mate' && main.ply <= 2) {
        return { skill: skillFor(main), text: `It allows ${main.ply ? written(after, r, main.ply + 1) : san}. ${tell(main, 'they')}`, ask: questionFor(main.id), marks: main.targets.map((t) => t.s), arrows: [arrow(r[0])], concrete: true };
      }
      return {
        skill: 'threats',
        text: `After ${written(after, r, 5)} you lose ${loss >= 2 ? `the ${piece}` : 'a pawn'}.`,
        ask: `What can they take after this? Follow it for two moves.`,
        marks: fallen === undefined ? [] : [fallen],
        arrows: [arrow(r[0])],
        concrete: true,
      };
    }
  }
  // Nothing lost: then something was missed.
  if (best?.moves.length) {
    const idea = ideaOf(before, best.moves, threat, j.last);
    if (idea.tactic) {
      const t = idea.tactic;
      return {
        skill: idea.skill,
        text: t.id === 'mate' ? `You had a mate in ${count(t.mate!)} here.` : 'You could have won something here.',
        ask: questionFor(t.id),
        marks: t.targets.map((x) => x.s),
        arrows: [],
        concrete: true,
        missed: true,
      };
    }
    const bad = habitOf(j);
    if (bad) return bad;
    const m = best.moves[0];
    const which = `${ROLE_NAME[roleOf(m.piece)]} on ${nameOf(m.from)}`;
    if (m.capture && played.capture && m.to === played.to) {
      return { skill: 'trades', text: `Taking was right, but with the ${which}.`, ask: 'Which of your pieces should take? Look at what each of them leaves behind.', marks: [m.from], arrows: [], concrete: false };
    }
    if (idea.text === NOTHING_SPECIAL) {
      return { vague: true, skill: idea.skill, text: `Your ${which} had a better square to go to.`, ask: `Is your ${which} doing enough?`, marks: [m.from], arrows: [], concrete: false };
    }
    return {
      skill: idea.skill,
      text: `A better plan was a move that ${idea.text}.`,
      ask: SKILL_QUESTION[idea.skill] ?? 'Which of your pieces does the least? Is there a better square for it?',
      marks: [],
      arrows: [],
      concrete: false,
    };
  }
  return habitOf(j) ?? { skill: 'plan', text: 'There was something better.', ask: 'What is your plan here?', marks: [], arrows: [], concrete: false };
}

/** Habits that cost a little each time: only worth mentioning when the engine agrees that the move was worse. */
export function habitOf(j: Pick<Judged, 'before' | 'played' | 'lines'>): Reason | null {
  const { before, played } = j;
  const me = before.turn;
  const role = roleOf(played.piece);
  const say = (skill: SkillId, text: string, ask: string, marks: Square[] = [played.to]): Reason => ({ skill, text, ask, marks, arrows: [], concrete: false });
  if (isOpening(before)) {
    const home = minorsAtHome(before, me);
    if (role === 'q' && home >= 3 && !played.capture) return say('queenout', 'The queen is out early. They will chase her and bring out pieces while they do it.', 'Is it the queen’s turn already? Which pieces are still at home?');
    if (played.capture && roleOf(played.capture) === 'p' && home >= 2) return say('grab', 'A pawn, but it costs you time, and most of your pieces are still at home.', 'You win a pawn. What do they do with the moves you spend?');
    if ((role === 'n' || role === 'b') && rankOf(played.from) !== homeRank(me) && !played.capture && home >= 2) return say('repeat', `This ${ROLE_NAME[role]} was out already. Others are still waiting at home.`, 'Which of your pieces hasn’t moved yet?', [played.to]);
    if (role === 'k' && !played.castle && before.castle) return say('castle', 'Now your king can’t castle any more.', 'What does this do to castling?');
    if (role === 'p' && [0, 7].includes(fileOf(played.to)) && home >= 2) return say('develop', 'A pawn on the edge doesn’t help your pieces out.', 'Does this move bring a piece into the game?');
    // One step with the g- or b-pawn makes a place for the bishop: that is a plan. Two steps only leave holes.
    if (role === 'p' && [1, 6].includes(fileOf(played.to)) && rankFor(played.to, me) > 3 && home >= 2) return say('develop', 'That pawn doesn’t help your pieces out, and it leaves weak squares behind.', 'Does this move bring a piece into the game?');
  }
  const k = kingOf(before.board, me);
  if (role === 'p' && !isEndgame(before) && rankFor(k, me) === 1 && Math.abs(fileOf(played.from) - fileOf(k)) <= 1 && fileOf(k) !== 4 && !played.capture) return say('kingsafety', 'That pawn was part of the wall in front of your king, and it can’t go back.', 'What does this pawn leave behind, next to your king?');
  if (role === 'p') {
    const after = play(before, played);
    const mine = pieceOf(me, 'p');
    const files = after.board.flatMap((q, s) => (q === mine ? [fileOf(s)] : []));
    const f = fileOf(played.to);
    if (files.filter((x) => x === f).length > before.board.filter((q, s) => q === mine && fileOf(s) === f).length && files.filter((x) => x === f).length > 1) return say('pawns', `It leaves you with two pawns on the ${'abcdefgh'[f]}-file: they can’t guard each other.`, 'What do your pawns look like after this?');
  }
  if (played.capture && role === 'b' && roleOf(played.capture) === 'n') return say('bishops', 'You gave a bishop for a knight without getting anything special for it.', 'Whose piece was better, the one you gave or the one you took?');
  return null;
}

const SKILL_QUESTION: Partial<Record<SkillId, string>> = {
  hanging: 'Is anything of theirs without a guard?',
  promotion: 'Which pawn is closest to the end of the board?',
  mate1: 'Do you have a check? Look at all of them.',
  mate2: 'How many squares does their king have?',
  pawns: 'Which pawns are weak here, yours and theirs?',
  bishops: 'Which bishop is the better one, and why?',
  kingsafety: 'How safe is your king if the lines open?',
  develop: 'Which of your pieces are still at home?',
  center: 'Who controls the middle of the board? Can you change that?',
  castle: 'How safe is your king where he is now?',
  files: 'Is there an open file without a rook of yours?',
  outpost: 'Is there a square that none of their pawns can attack any more?',
  kingend: 'The queens are gone. What is your king doing?',
  passed: 'Which of your pawns has nobody in its way?',
  trades: 'Who is happier if pieces are traded here?',
  convert: 'You are ahead. What makes the game simpler?',
  plan: 'Look at the pawns: on which side should you play?',
  space: 'Where could you take a little more room?',
  kingattack: 'How many of your pieces look at their king? Could one more join?',
  backrank: 'Does your king have a way out?',
  threats: 'What do they want to do next?',
  activity: 'Which of your pieces does the least?',
  rookend: 'Is your rook attacking something, or only guarding?',
  count: 'Something was just taken. Do you want to take back?',
  theory: 'What is this opening about? Which squares do your pieces want?',
};
export const questionOf = (s: SkillId): string => SKILL_QUESTION[s] ?? skillOf(s).what;

export function questionFor(id: Tactic['id']): string {
  switch (id) {
    case 'mate':
      return 'Look at every check on the board, even the ones that cost something.';
    case 'hanging':
      return 'Go through the pieces one by one: which of them has no guard?';
    case 'count':
      return 'Can something small of yours take something bigger? And where do more of your pieces look than of theirs?';
    case 'fork':
      return 'Is there a square from which one piece attacks two?';
    case 'pin':
      return 'Look along the lines: which piece can’t move because of what stands behind it?';
    case 'skewer':
      return 'Look along the lines: do two pieces stand one behind the other?';
    case 'discovered':
    case 'doublecheck':
      return 'What happens if a piece steps out of the way of the one behind it?';
    case 'defender':
      return 'One piece guards something important, all alone. Which one?';
    case 'deflection':
      return 'One piece has two jobs. What if it has to choose?';
    case 'decoy':
      return 'On which square would you like to see the king or the queen? How could it get there?';
    case 'trapped':
      return 'Which piece has the fewest squares to go to?';
    case 'between':
      return 'Before taking back: is there a check or a bigger threat first?';
    case 'promotion':
      return 'How far is that pawn from the end of the board? Who can stop it?';
  }
}

// ---------- what they threaten, and what there is to find ----------

export interface Danger {
  skill: SkillId;
  /** Said plainly. */
  text: string;
  marks: Square[];
  arrows: [Square, Square][];
}

/** What the other side would do if it were their move, if it hurts. `line`: their best moves then. */
export function dangerOf(p: Pos, line: { mate?: number; moves: readonly Move[] } | null): Danger | null {
  if (!line?.moves.length) return null;
  const q: Pos = { ...p, turn: other(p.turn), ep: -1 };
  const m = line.moves[0];
  if (line.mate !== undefined && line.mate > 0) {
    return { skill: line.mate === 1 ? 'mate1' : 'threats', text: line.mate === 1 ? `They threaten mate with ${sanOf(q, m)}.` : `They threaten ${sanOf(q, m)} with a mating attack.`, marks: [kingOf(p.board, p.turn)], arrows: [arrow(m)] };
  }
  if (wins(q, line.moves) < 1) return null;
  const t = tacticsIn(q, line.moves).find((x) => x.id !== 'mate');
  const target = line.moves.find((x, i) => i % 2 === 0 && x.capture);
  if (t && t.id !== 'hanging' && t.id !== 'count') return { skill: skillFor(t), text: `They threaten ${sanOf(q, m)}. ${tell(t, 'they')}`, marks: t.targets.map((x) => x.s), arrows: [arrow(m)] };
  if (!target?.capture) return null;
  return { skill: 'threats', text: `They threaten to take your ${ROLE_NAME[roleOf(target.capture)]} on ${nameOf(target.to)}.`, marks: [target.to], arrows: [arrow(m)] };
}

export interface Hint {
  text: string;
  marks: Square[];
  arrows: [Square, Square][];
}

/**
 * Help in steps, each saying a little more: a question, where to look, what the idea is, and, only
 * for beginners, the move itself.
 */
export function hintsFor(p: Pos, lines: Judged['lines'], danger: Danger | null, last?: Move): Hint[] {
  const best = lines[0];
  if (!best?.moves.length) return [];
  const m = best.moves[0];
  const idea = ideaOf(p, best.moves, [], last);
  const san = sanOf(p, m);
  const piece = ROLE_NAME[roleOf(m.piece)];
  const show: Hint = { text: `${san} is the move: it ${idea.text}. You will meet this position again in your exercises.`, marks: [m.to], arrows: [arrow(m)] };
  if (inCheck(p)) {
    return [
      { text: 'You are in check. There are three ways out: take the piece, step in between, or move the king. Try them in this order.', marks: [kingOf(p.board, p.turn)], arrows: [] },
      { text: `The best answer here ${idea.text}.`, marks: [m.from], arrows: [] },
      show,
    ];
  }
  if (!idea.tactic && m.capture && idea.gain >= 1) {
    return [
      { text: SKILL_QUESTION.hanging!, marks: [], arrows: [] },
      { text: `Look at their ${ROLE_NAME[roleOf(m.capture)]} on ${nameOf(m.to)}.`, marks: [m.to], arrows: [] },
      { text: `Your ${piece} on ${nameOf(m.from)} can do something about it.`, marks: [m.from, m.to], arrows: [] },
      show,
    ];
  }
  if (idea.tactic) {
    const t = idea.tactic;
    return [
      { text: questionFor(t.id), marks: [], arrows: [] },
      { text: t.id === 'mate' ? `Their king is short of squares. Your ${piece} begins.` : `Look at ${both(t.targets.slice(0, 2).map((x) => named(x, 'their')))}.`, marks: t.id === 'mate' ? [kingOf(p.board, other(p.turn))] : t.targets.map((x) => x.s), arrows: [] },
      { text: `${skillOf(idea.skill).name}: it starts with your ${piece} on ${nameOf(m.from)}.`, marks: [m.from], arrows: [] },
      show,
    ];
  }
  if (danger) {
    return [
      { text: 'First things first: what did their last move attack?', marks: [], arrows: [] },
      { text: danger.text, marks: danger.marks, arrows: danger.arrows },
      { text: `The best answer ${idea.text}. It is a move with your ${piece}.`, marks: [m.from], arrows: [] },
      show,
    ];
  }
  return [
    { text: `No tricks to be seen, so it is about good squares. ${questionOf(idea.skill)}`, marks: [], arrows: [] },
    { text: `Your ${piece} on ${nameOf(m.from)} could do more.`, marks: [m.from], arrows: [] },
    { text: `Look for a move that ${idea.text}.`, marks: [m.from], arrows: [] },
    show,
  ];
}

// ---------- praise ----------

const SAW_IT = ['Good: you saw what they wanted, and stopped it.', 'That takes the sting out of their idea.', 'Well defended.', 'They had something in mind. Not any more.'];

/** What was good about a good move, if there is something worth saying. `solid`: whether to say something about quiet moves too. */
export function praiseFor(j: Judged, verdict: Verdict, solid: boolean): { text: string; skill: SkillId } | null {
  const turn = j.before.full;
  const { before, played, lines, threat, last } = j;
  const line = lines.find((l) => l.moves[0] && l.moves[0].from === played.from && l.moves[0].to === played.to)?.moves ?? [played];
  const idea = ideaOf(before, line, threat, last);
  if (idea.tactic?.id === 'mate') return { skill: idea.skill, text: idea.tactic.mate === 1 ? 'Checkmate!' : `Yes! ${tell(idea.tactic, 'you')}` };
  if (idea.tactic) return { skill: idea.skill, text: idea.tactic.ply === 0 ? `You saw it! ${tell(idea.tactic, 'you')}` : 'Strong. There is something behind this move: do you see what comes next?' };
  if (idea.skill === 'threats' && !inCheck(before)) return solid || turn % 3 === 0 ? { skill: 'threats', text: SAW_IT[turn % SAW_IT.length] } : null;
  if (verdict === 'great') return { skill: idea.skill, text: 'The only good move, and you found it.' };
  if (!solid || idea.text === NOTHING_SPECIAL) return null;
  return { skill: idea.skill, text: `Good. It ${idea.text}.` };
}

/** The skills a move shows or misses, for the player's record. */
export function lessonsOf(j: Judged, verdict: Verdict, reason: Reason | null): { skill: SkillId; ok: boolean }[] {
  const out: { skill: SkillId; ok: boolean }[] = [];
  const fine = verdict === 'best' || verdict === 'great' || verdict === 'good' || verdict === 'book';
  if (!fine) {
    if (reason && (reason.concrete || verdict !== 'inaccuracy')) out.push({ skill: reason.skill, ok: false });
    // The kind of trick that was overlooked, as well as having overlooked it.
    if (reason?.concrete && !reason.missed && j.reply?.moves.length) {
      const t = tacticsIn(play(j.before, j.played), j.reply.moves, j.played)[0];
      if (t && t.id !== 'mate' && skillFor(t) !== reason.skill) out.push({ skill: skillFor(t), ok: false });
    }
    return out;
  }
  const line = j.lines.find((l) => l.moves[0] && l.moves[0].from === j.played.from && l.moves[0].to === j.played.to)?.moves ?? [j.played];
  const idea = ideaOf(j.before, line, j.threat, j.last);
  if ((idea.tactic && (idea.tactic.ply === 0 || idea.tactic.id === 'mate')) || (!idea.tactic && idea.gain >= 1 && j.played.capture) || ['threats', 'castle', 'files', 'outpost', 'passed', 'kingend', 'convert'].includes(idea.skill)) out.push({ skill: idea.skill, ok: true });
  // Everybody's first two moves do that; they prove nothing.
  else if (isOpening(j.before) && j.before.full > 2 && (idea.skill === 'develop' || idea.skill === 'center')) out.push({ skill: idea.skill, ok: true });
  // Nothing of theirs was hanging in the air, and nothing of ours is now: a piece was kept safe while others were in reach.
  if (j.threat.length && wins({ ...j.before, turn: other(j.before.turn), ep: -1 }, j.threat) >= 1 && !out.some((x) => x.skill === 'threats')) out.push({ skill: 'threats', ok: true });
  return out;
}

export const note = (tone: CoachNote['tone'], text: string, extra: Partial<CoachNote> = {}): CoachNote => ({ tone, text, ...extra });

/** A word on what the computer's move is about, for a player who is learning to ask "what does it want?". */
export function explainTheirs(p: Pos, m: Move): string {
  const after = play(p, m);
  if (endOf(after) === 'mate') return 'Checkmate.';
  const me = p.turn;
  const foe = other(me);
  const hits = attacksFrom(after.board, m.to).filter((s) => {
    const q = after.board[s];
    return q && sideOf(q) === foe && roleOf(q) !== 'k' && exchange(after.board, s, me, m.to) > 0;
  });
  if (inCheck(after)) return 'Check.';
  if (hits.length) return `It attacks your ${both(hits.slice(0, 2).map((s) => `${ROLE_NAME[roleOf(after.board[s]!)]} on ${nameOf(s)}`))}.`;
  const slip = slipOf(p, m);
  if (slip) return slip;
  if (m.capture) return `It takes your ${ROLE_NAME[roleOf(m.capture)]} on ${nameOf(m.to)}.`;
  const idea = ideaOf(p, [m]);
  if (idea.tactic) return tell(idea.tactic, 'they');
  return idea.text === NOTHING_SPECIAL ? '' : `It ${idea.text}.`;
}

/** What their move gives you, seen from your side. */
function slipOf(p: Pos, m: Move): string | null {
  const me = p.turn;
  const role = roleOf(m.piece);
  const home = minorsAtHome(p, me);
  if (role === 'k' && !m.castle && p.castle.includes(me === 'w' ? 'K' : 'k')) return 'Now their king can’t castle any more.';
  if (isOpening(p) && home >= 2) {
    if (role === 'q' && !m.capture && home >= 3) return 'Their queen is out early. Can you attack her and bring out a piece?';
    if ((role === 'n' || role === 'b') && rankOf(m.from) !== homeRank(me) && rankOf(m.to) === homeRank(me)) return 'It goes back home: that is a free move for you.';
    if ((role === 'n' || role === 'b') && rankOf(m.from) !== homeRank(me) && !m.capture) return 'The same piece again. Use the time to bring out a new one.';
    if (role === 'p' && [0, 7].includes(fileOf(m.to)) && !m.capture) return 'It doesn’t bring out a piece. You gain a move.';
  }
  const k = kingOf(p.board, me);
  if (role === 'p' && !isEndgame(p) && !m.capture && rankFor(k, me) === 1 && fileOf(k) !== 4 && Math.abs(fileOf(m.from) - fileOf(k)) <= 1 && rankFor(m.from, me) === 2) return 'It loosens the wall in front of their king.';
  return null;
}

/** The game is as good as decided: nothing to teach about single moves. */
export const isDecided = (cp: number): boolean => Math.abs(cp) > 900;

/** What each part of the engine's evaluation means for a player, when it got worse. */
const TERM: Partial<Record<TermName, { skill: SkillId; text: string }>> = {
  'King safety': { skill: 'kingsafety', text: 'Your king is less safe after this.' },
  Mobility: { skill: 'activity', text: 'Your pieces have fewer squares after this.' },
  Pawns: { skill: 'pawns', text: 'It makes your pawns weaker.' },
  Space: { skill: 'space', text: 'It gives away room.' },
  Threats: { skill: 'threats', text: 'It leaves them more to attack.' },
  Passed: { skill: 'passed', text: 'A passed pawn decides here, and this doesn’t help yours or stop theirs.' },
  Knights: { skill: 'outpost', text: 'Your knights stand worse after this.' },
  Bishops: { skill: 'bishops', text: 'Your bishops stand worse after this.' },
  Rooks: { skill: 'files', text: 'Your rooks stand worse after this.' },
};

/**
 * When nothing on the board explains why a move is worse: the part of the evaluation that suffered
 * most, compared with the position after the best move. Both are White's share minus Black's.
 */
export function termReason(afterBest: Terms, afterPlayed: Terms, side: Side, endgame: boolean): { skill: SkillId; text: string } | null {
  const sign = side === 'w' ? 1 : -1;
  const at = (t: Terms, k: TermName) => (t[k]?.[endgame ? 1 : 0] ?? 0) * sign;
  const worst = (Object.keys(TERM) as TermName[]).map((k) => ({ k, d: at(afterBest, k) - at(afterPlayed, k) })).sort((a, b) => b.d - a.d)[0];
  return worst.d >= 0.2 ? TERM[worst.k]! : null;
}
