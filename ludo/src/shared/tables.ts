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
export const BUSINESS_STEP_MS = 150;
/** A card stays up long enough to be read. */
export const CARD_MS = 2700;
export const JUMP_MS = 900;
export const MONEY_MS = 650;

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
const BUSINESS_MS: Partial<Record<BusinessEvent['type'], number>> = {
  roll: ROLL_MS,
  salary: MONEY_MS,
  rent: 950,
  money: MONEY_MS,
  gift: 300,
  card: CARD_MS,
  jail: 1300,
  jailRoll: 800,
  free: 700,
  buy: 800,
  auction: 700,
  bid: 450,
  drop: 300,
  sold: 900,
  unsold: 500,
  build: 550,
  sell: 450,
  mortgage: 450,
  redeem: 450,
  offer: 400,
  deal: 1200,
  reject: 700,
  debt: 700,
  bankrupt: 1600,
  again: 500,
};

/** Squares a Business piece walks: forwards round the board, or a few back. */
export const walkOf = (e: { from: number; to: number; back?: true }): number => (e.back ? e.from - e.to + BOARD_LENGTH : e.to - e.from + BOARD_LENGTH) % BOARD_LENGTH;

/** How long the phones take to show these events. */
export function tableMs(kind: TableState['kind'], events: readonly TableEvent[]): number {
  // A chess clock waits for nobody's animations.
  if (kind === 'chess') return 0;
  let ms = 0;
  for (const e of events) {
    if (e.type === 'move' && 'steps' in e) ms += 150 + e.steps * SNAKES_STEP_MS;
    else if (e.type === 'move') ms += e.jump ? JUMP_MS : 200 + walkOf(e) * BUSINESS_STEP_MS;
    else ms += (kind === 'snakes' ? SNAKES_MS[e.type as SnakesEvent['type']] : BUSINESS_MS[e.type as BusinessEvent['type']]) ?? 0;
  }
  return ms;
}
