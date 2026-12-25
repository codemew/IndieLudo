import type { Side } from './rules.js';
import type { SkillId, StageN } from './skills.js';
import type { StyleId } from './styles.js';

/** What the server and the phones tell each other about the chess school. */

export type Verdict = 'book' | 'great' | 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export const VERDICT_INFO: Record<Verdict, { name: string; mark: string }> = {
  book: { name: 'Book move', mark: '📖' },
  great: { name: 'Great move', mark: '!!' },
  best: { name: 'Best move', mark: '★' },
  good: { name: 'Good move', mark: '✓' },
  inaccuracy: { name: 'Not quite', mark: '?!' },
  mistake: { name: 'Mistake', mark: '?' },
  blunder: { name: 'Blunder', mark: '??' },
};

/** Something the teacher says. */
export interface CoachNote {
  tone: 'info' | 'good' | 'warn' | 'bad' | 'idea' | 'trap' | 'star';
  title?: string;
  text: string;
  /** Said only when the player asks for it: so there is something to think about first. */
  more?: string;
  skill?: SkillId;
  /** Squares and arrows to show with it (0 is a1). `later`: only with `more`, because they give the answer away. */
  marks?: number[];
  arrows?: [number, number][];
  later?: true;
}

/** How much the teacher talks: at every move, when something happens, or only after the game. */
export type Help = 'full' | 'some' | 'after';
export const HELPS: readonly { id: Help; name: string; icon: string; text: string }[] = [
  { id: 'full', name: 'At my side', icon: '🗣️', text: 'A word on every move, and a second try after mistakes' },
  { id: 'some', name: 'When it matters', icon: '🤔', text: 'Only at big mistakes, chances and traps' },
  { id: 'after', name: 'After the game', icon: '📓', text: 'Quiet during the game, everything afterwards' },
];
export const isHelp = (v: unknown): v is Help => HELPS.some((h) => h.id === v);

/** How much help fits someone of this rating. */
export const helpFor = (rating: number): Help => (rating < 1200 ? 'full' : rating < 1900 ? 'some' : 'after');

export interface PlyView {
  uci: string;
  san: string;
  verdict?: Verdict;
  /** What the move cost in winning chances (0 to 100). */
  lost?: number;
  /** White's chance to win after it (0 to 100): only in the review of a finished game. */
  chance?: number;
  note?: CoachNote;
  /** What would have been better: only in the review. */
  best?: string;
  /** It was played after a hint, or on a second try. */
  helped?: true;
}

export type TrainingPhase =
  /** The player's move. */
  | 'you'
  /** The teacher looks at the move just played. */
  | 'judging'
  /** The computer thinks. */
  | 'cpu'
  /** The move was a mistake: try again, or keep it? */
  | 'wrong'
  | 'over';

export type TrainingEnd = 'mate' | 'resign' | 'stalemate' | 'material' | 'fifty' | 'repetition' | 'goal';

/** Why this game is played, when it isn't just a game. */
export type Purpose = { kind: 'trap'; id: string } | { kind: 'opening'; id: string } | { kind: 'lesson'; id: string; goal: 'mate' | 'win' | 'draw' };

export interface TrainingView {
  id: string;
  version: number;
  you: Side;
  style: StyleId;
  strength: number;
  help: Help;
  /** Where the game started from. */
  start: string;
  fen: string;
  moves: PlyView[];
  /** The first so many moves were set up, not played. */
  given: number;
  phase: TrainingPhase;
  /** What the teacher says now, and the opponent. */
  say: CoachNote[];
  chat?: string;
  /** In `wrong`: whether the move may be taken back. */
  retry?: boolean;
  /** Help asked for in this position, and how many more steps there are. */
  hint?: CoachNote;
  hintsLeft: number;
  opening?: string;
  purpose?: Purpose;
  /** The player may ask for a draw or give up; how it ended, seen by the player. */
  result?: { score: 1 | 0.5 | 0; how: TrainingEnd };
  used: { hints: number; retries: number };
  report?: Report;
}

/** What came out of a game. */
export interface Report {
  accuracy: number;
  /** The computer's, for comparison. */
  theirs: number;
  phases: { opening: number | null; middle: number | null; end: number | null };
  counts: Partial<Record<Verdict, number>>;
  /** The moments that decided it: indexes into `moves`. */
  moments: number[];
  rating: { before: number; after: number; counted: boolean };
  learned: SkillId[];
  missed: SkillId[];
  /** One sentence to take away. */
  moral: string;
  next: Step[];
}

/** Something the teacher suggests to do next, and why. */
export type Step =
  | { kind: 'cards'; count: number; why: string }
  | { kind: 'lesson'; id: string; why: string }
  | { kind: 'style'; id: StyleId; why: string }
  | { kind: 'trap'; id: string; why: string }
  | { kind: 'opening'; id: string; why: string }
  | { kind: 'drill'; skill: SkillId; why: string }
  | { kind: 'game'; id: string; why: string };

export interface SkillState {
  id: SkillId;
  ok: number;
  missed: number;
  /** Handled this often in a row. */
  streak: number;
  learned: boolean;
}

/** The school's front page for one player. */
export interface SchoolHome {
  /** Null until they have said how well they play. */
  rating: number | null;
  puzzles: number;
  stage: StageN;
  games: number;
  /** Ratings after each of the last games, oldest first. */
  history: number[];
  skills: SkillState[];
  styles: { id: StyleId; met: boolean; won: number; drawn: number; lost: number; best: number }[];
  /** The style to meet next. */
  nextStyle: StyleId;
  traps: { id: string; fell: number; avoided: number; learned: boolean }[];
  lessons: string[];
  openings: { id: string; done: boolean }[];
  cardsDue: number;
  cardsTotal: number;
  plan: Step[];
  /** What the teacher has noticed about this player. */
  insights: string[];
  /** Days in a row. */
  days: number;
  current: { id: string; style: StyleId; moves: number; purpose?: Purpose } | null;
  past: PastGame[];
}

export interface PastGame {
  id: string;
  at: number;
  style: StyleId;
  strength: number;
  you: Side;
  score: number;
  moves: number;
  accuracy: number;
  opening?: string;
}

export interface Drill {
  /** A puzzle's id, or a card's. */
  id: string;
  from: 'puzzle' | 'card';
  fen: string;
  /** The first move is theirs (shown), then the player's and theirs in turn. For a card, the player's best move alone. */
  moves: string[];
  rating: number;
  skill: SkillId;
  /** Cards: what was played then, and what else would have been fine. */
  played?: string;
  also?: string[];
}

/** How well someone says they play, when they come in for the first time. */
export const LEVELS = [
  { id: 0, name: 'I’m new to chess', icon: '🌱', rating: 400 },
  { id: 1, name: 'I know how the pieces move', icon: '🙂', rating: 700 },
  { id: 2, name: 'I play now and then', icon: '♟️', rating: 1000 },
  { id: 3, name: 'I play regularly', icon: '🏰', rating: 1400 },
  { id: 4, name: 'I’m a strong club player', icon: '🧠', rating: 1800 },
  { id: 5, name: 'I play tournaments, and win some', icon: '👑', rating: 2150 },
] as const;
