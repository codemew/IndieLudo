import { BOARD_LENGTH } from './businessBoard.js';
import { businessActor, businessAwards, type BusinessAction, type BusinessEvent, type BusinessRules, type BusinessState } from './business.js';
import { chessActor, chessAwards, type ChessAction, type ChessEvent, type ChessRules, type ChessState } from './chess/duel.js';
import type { TableAward } from './games.js';
import { snakesActor, snakesAwards, type SnakesAction, type SnakesEvent, type SnakesRules, type SnakesState } from './snakes.js';
import type { Color } from './types.js';

/** What the table games (everything but Ludo) have in common, for the server's manager and the phones' shared screen. */
export type TableState = SnakesState | BusinessState | ChessState;
export type TableEvent = SnakesEvent | BusinessEvent | ChessEvent;
export type TableAction = SnakesAction | BusinessAction | ChessAction;

/** A table game as the phones get it: without the server's secrets (the order of the cards), with its clock. */
export type PublicTable = TableState & { serverNow: number };

/** How a new lobby's games are played until the host says otherwise. */
export const DEFAULT_SNAKES_RULES: Readonly<Required<SnakesRules>> = { freshBoard: false, surprises: true, bumps: false, pickDie: false };
export const DEFAULT_BUSINESS_RULES: Readonly<Required<BusinessRules>> = { auctions: true, jackpot: true, rounds: 20 };
export const DEFAULT_CHESS_RULES: Readonly<Required<ChessRules>> = { clock: 2, level: 1400 };

export const tableActor = (s: TableState): Color => (s.kind === 'snakes' ? snakesActor(s) : s.kind === 'chess' ? chessActor(s) : businessActor(s));
export const tableAwards = (s: TableState): TableAward[] => (s.kind === 'snakes' ? snakesAwards(s) : s.kind === 'chess' ? chessAwards(s) : businessAwards(s));
/** Who won: the first to finish, or nobody (a draw in chess). */
export const tableWinners = (s: TableState): Color[] => (s.kind === 'chess' && !s.end?.winner ? [] : s.ranks.slice(0, 1));

/** A copy without what only the server may know. */
export function tableView<S extends TableState>(s: S): S {
  if (!('decks' in s)) return s;
  const { decks: _decks, ...rest } = s;
  return rest as unknown as S;
}

// ---- How long the phones animate things (ms). The server waits it out before anyone else acts. ----

export const ROLL_MS = 1250;
export const SNAKES_STEP_MS = 230;
export const SNAKE_MS = 1700;
export const LADDER_MS = 1100;
export const SURPRISE_MS = 1500;
export const SHIFT_MS = 700;
const SNAKES_MS: Partial<Record<SnakesEvent['type'], number>> = {
  roll: ROLL_MS,
  ladder: LADDER_MS,
  snake: SNAKE_MS,
  antidote: 1100,
  surprise: SURPRISE_MS,
  shift: SHIFT_MS,
  bump: 750,
  skip: 800,
  again: 500,
  penalty: 1000,
  surrender: 900,
  rank: 900,
};
/** One square of a Business piece's way: slow enough to count along. */
export const BUSINESS_STEP_MS = 250;
/** How long the last square, and the look at where it is, take after the walk. */
export const ARRIVE_MS = 350;
/** Business has more to take in than the other games (who paid whom, and what for), so what happens stays up long enough to be read. */
export const BUSINESS_MS = {
  /** The throw, and a moment to read the dice. */
  roll: ROLL_MS + 500,
  jump: 1200,
  salary: 1000,
  rent: 1900,
  money: 1100,
  gift: 450,
  card: 3600,
  jail: 1900,
  jailRoll: 1200,
  free: 1100,
  buy: 1700,
  auction: 1200,
  bid: 700,
  drop: 550,
  sold: 1700,
  unsold: 800,
  build: 1000,
  sell: 700,
  mortgage: 800,
  redeem: 800,
  offer: 600,
  deal: 2000,
  reject: 1000,
  debt: 1300,
  bankrupt: 2300,
  again: 700,
} as const satisfies Partial<Record<BusinessEvent['type'] | 'jump', number>>;
/** How much longer than in the other games a bot takes to make up its mind. */
export const botPace = (kind: TableState['kind']): number => (kind === 'business' ? 1.3 : 1);

/** Squares a Business piece walks: forwards round the board, or a few back. */
export const walkOf = (e: { from: number; to: number; back?: true }): number => (e.back ? e.from - e.to + BOARD_LENGTH : e.to - e.from + BOARD_LENGTH) % BOARD_LENGTH;

/** How long the phones take to show these events. */
export function tableMs(kind: TableState['kind'], events: readonly TableEvent[]): number {
  // A chess clock waits for nobody's animations.
  if (kind === 'chess') return 0;
  let ms = 0;
  for (const e of events) {
    if (e.type === 'move' && 'steps' in e) ms += 150 + e.steps * SNAKES_STEP_MS;
    else if (e.type === 'move') ms += e.jump ? BUSINESS_MS.jump : ARRIVE_MS + walkOf(e) * BUSINESS_STEP_MS;
    else ms += (kind === 'snakes' ? SNAKES_MS[e.type as SnakesEvent['type']] : BUSINESS_MS[e.type as keyof typeof BUSINESS_MS]) ?? 0;
  }
  return ms;
}
