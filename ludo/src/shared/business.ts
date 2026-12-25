import { RuleError } from './rules.js';
import { bestOf, isOut, shuffle, type Rng, type TableAward, type TableBase } from './games.js';
import type { Color, Seat } from './types.js';
import {
  BOARD_LENGTH,
  CARDS,
  DEEDS,
  GO_TO_JAIL,
  HOTEL,
  JAIL,
  JAIL_FINE,
  MAX_JAIL_TRIES,
  SALARY,
  SQUARES,
  START_CASH,
  STATION_RENT,
  UTILITY_RENT,
  deedAt,
  siblings,
  type Deck,
} from './businessBoard.js';

/**
 * Business: the rules of the property game. Pure like the other engines: functions change the state
 * and return what happened. At any moment exactly one player is to act (businessActor), also in an
 * auction (bids go round the table), a trade (the one who was asked) and a debt (the one who owes).
 */

export type Phase = 'roll' | 'buy' | 'auction' | 'trade' | 'debt' | 'manage';

export interface BusinessRules {
  /** A square its player doesn't buy is auctioned (otherwise it just stays with the bank). */
  auctions?: boolean;
  /** Taxes and fines pile up on Holiday for whoever lands there. */
  jackpot?: boolean;
  /** The richest player wins after this many rounds; absent: the last one standing. */
  rounds?: number;
}

export interface Offer {
  from: Color;
  to: Color;
  /** Squares and money the proposer gives, and wants. */
  give: number[];
  want: number[];
  giveCash: number;
  wantCash: number;
}

/** Something to pay. `to`: null for the bank, with `why` saying what for. */
export interface Debt {
  to: Color | null;
  amount: number;
  why?: BankWhy;
}
type BankWhy = 'tax' | 'card' | 'fine' | 'repairs';

export interface BusinessStats {
  rolls: number[];
  rent: number;
  paid: number;
  built: number;
  jailed: number;
  deals: number;
  bought: number;
}

export interface BusinessState extends TableBase {
  kind: 'business';
  rules: BusinessRules;
  cash: Partial<Record<Color, number>>;
  pos: Partial<Record<Color, number>>;
  /** Failed tries to get out plus one; absent or 0 when free. */
  jail: Partial<Record<Color, number>>;
  /** Ways out of jail each player holds. */
  passes: Partial<Record<Color, number>>;
  /** Who owns each square (null: the bank, or nobody can). */
  owner: (Color | null)[];
  /** Houses on each city: 0 to 4, 5 a hotel. */
  level: number[];
  mortgaged: boolean[];
  turn: {
    seat: number;
    /** Where the turn order started: a round is over when it comes back here. */
    first: number;
    phase: Phase;
    dice: number[];
    /** Doubles in a row this turn; a third goes to jail. */
    doubles: number;
    /** They rolled a double and roll again after this. */
    again: boolean;
    /** Offers made this turn (MAX_OFFERS). */
    offers: number;
    /** What the auction, trade or debt goes back to when it is over. */
    back: 'roll' | 'manage';
  };
  auction?: { square: number; bid: number; bidder: Color | null; active: Color[]; next: Color };
  offer?: Offer;
  debt?: Debt;
  round: number;
  pot: number;
  /** The cards still to come, the next one last. The server's alone. */
  decks?: Record<Deck, number[]>;
  stats: Partial<Record<Color, BusinessStats>>;
}

export type BusinessEvent =
  | { type: 'roll'; color: Color; dice: number[] }
  /** `back`: walked backwards. `jump`: straight there (a card), round the board the short way for the eye. */
  | { type: 'move'; color: Color; from: number; to: number; back?: true; jump?: true }
  | { type: 'salary'; color: Color; amount: number }
  | { type: 'rent'; color: Color; to: Color; amount: number; square: number }
  /** Paid to the bank (negative) or by it. */
  | { type: 'money'; color: Color; amount: number; why: BankWhy | 'jackpot' }
  /** Straight from one player to another (a birthday, chai for everyone). */
  | { type: 'gift'; color: Color; to: Color; amount: number }
  | { type: 'card'; color: Color; deck: Deck; card: number }
  | { type: 'jail'; color: Color; from: number }
  | { type: 'jailRoll'; color: Color; tries: number }
  | { type: 'free'; color: Color; how: 'double' | 'fine' | 'pass' }
  | { type: 'buy'; color: Color; square: number; price: number }
  | { type: 'auction'; square: number }
  | { type: 'bid'; color: Color; amount: number }
  | { type: 'drop'; color: Color }
  | { type: 'sold'; color: Color; square: number; price: number }
  | { type: 'unsold'; square: number }
  | { type: 'build' | 'sell'; color: Color; square: number; level: number; amount: number }
  | { type: 'mortgage' | 'redeem'; color: Color; square: number; amount: number }
  | { type: 'offer'; offer: Offer }
  | { type: 'deal'; offer: Offer }
  | { type: 'reject'; offer: Offer }
  | { type: 'debt'; color: Color; to: Color | null; amount: number }
  | { type: 'bankrupt'; color: Color; to: Color | null }
  | { type: 'surrender'; color: Color }
  /** `boom`: from this round on every rent is this many times as high (a game without a last round). */
  | { type: 'round'; round: number; boom?: number }
  | { type: 'again'; color: Color }
  | { type: 'turn'; color: Color }
  | { type: 'rank'; color: Color; rank: number }
  | { type: 'gameOver'; ranks: Color[] };

export type BusinessAction =
  | { act: 'roll' | 'fine' | 'pass' | 'buy' | 'decline' | 'drop' | 'accept' | 'reject' | 'bankrupt' | 'end' }
  | { act: 'bid'; amount: number }
  | { act: 'build' | 'sell' | 'mortgage' | 'redeem'; square: number }
  | { act: 'offer'; to: Color; give: number[]; want: number[]; giveCash: number; wantCash: number };

/** Trade offers a player may make in one turn: enough to haggle, not to hold the table up. */
export const MAX_OFFERS = 3;
export const MIN_BID = 100;
export const BID_STEP = 50;
export const ROUND_CHOICES = [10, 20, 40, 0] as const;
export const DEFAULT_ROUNDS = 20;

export const mortgageValue = (i: number): number => (deedAt(i)?.price ?? 0) / 2;
/** Paying a mortgage back costs a tenth more. */
export const redeemCost = (i: number): number => Math.round(mortgageValue(i) * 1.1);
export const buildCost = (i: number): number => {
  const d = SQUARES[i];
  return d.kind === 'city' ? d.house : 0;
};

export function createBusiness(opts: { id: string; lobbyId: string; seats: Omit<Seat, 'timeouts'>[]; rules?: BusinessRules; rng: Rng; now?: number }): BusinessState {
  if (opts.seats.length < 2) throw new RuleError('BAD_SEAT_COUNT');
  const seats = opts.seats.map((s) => ({ ...s, timeouts: 0 }));
  const all = <T>(v: () => T) => Object.fromEntries(seats.map((s) => [s.color, v()])) as Partial<Record<Color, T>>;
  const first = opts.rng.int(0, seats.length);
  return {
    kind: 'business',
    id: opts.id,
    lobbyId: opts.lobbyId,
    version: 1,
    seats,
    ranks: [],
    finished: false,
    createdAt: opts.now ?? Date.now(),
    deadline: 0,
    auto: false,
    rules: opts.rules ?? {},
    cash: all(() => START_CASH),
    pos: all(() => 0),
    jail: {},
    passes: {},
    owner: Array(BOARD_LENGTH).fill(null),
    level: Array(BOARD_LENGTH).fill(0),
    mortgaged: Array(BOARD_LENGTH).fill(false),
    turn: { seat: first, first, phase: 'roll', dice: [], doubles: 0, again: false, offers: 0, back: 'roll' },
    round: 1,
    pot: 0,
    decks: { luck: shuffle(CARDS.luck.map((_, i) => i), opts.rng), news: shuffle(CARDS.news.map((_, i) => i), opts.rng) },
    stats: all(() => ({ rolls: [0, 0, 0, 0, 0, 0], rent: 0, paid: 0, built: 0, jailed: 0, deals: 0, bought: 0 })),
  };
}

// ---------- questions about the state ----------

/** Whose turn it is. */
export const turnColor = (s: BusinessState): Color => s.seats[s.turn.seat].color;

/** Who has to act now: usually whose turn it is; the bidder in an auction, the one asked in a trade. */
export function businessActor(s: BusinessState): Color {
  if (s.turn.phase === 'auction' && s.auction) return s.auction.next;
  if (s.turn.phase === 'trade' && s.offer) return s.offer.to;
  return turnColor(s);
}

export const playersIn = (s: BusinessState): Color[] => s.seats.map((x) => x.color).filter((c) => !isOut(s, c));
export const ownedBy = (s: BusinessState, c: Color): number[] => DEEDS.filter((i) => s.owner[i] === c);

/** Owns every square of this one's colour. */
export const hasSet = (s: BusinessState, i: number): boolean => {
  const o = s.owner[i];
  return o !== null && SQUARES[i].kind === 'city' && siblings(i).every((j) => s.owner[j] === o);
};

/**
 * A game without a last round has to end some day: from round 30 every rent is doubled, from 45
 * three times as high, and so on.
 */
export const BOOM_ROUNDS = 15;
export const boomOf = (s: Pick<BusinessState, 'rules' | 'round'>): number => (s.rules.rounds ? 1 : Math.max(1, Math.floor(s.round / BOOM_ROUNDS)));

/** What landing on this square costs a visitor. `double`: a card that says pay double. */
export function rentFor(s: BusinessState, i: number, dice: number, double = false): number {
  const d = SQUARES[i];
  const o = s.owner[i];
  if (o === null || s.mortgaged[i]) return 0;
  const k = (double ? 2 : 1) * boomOf(s);
  if (d.kind === 'city') return k * (s.level[i] ? d.rent[s.level[i]] : d.rent[0] * (hasSet(s, i) ? 2 : 1));
  const n = siblings(i).filter((j) => s.owner[j] === o).length;
  if (d.kind === 'station') return k * STATION_RENT[n - 1];
  if (d.kind === 'utility') return k * UTILITY_RENT[n - 1] * dice;
  return 0;
}

/** Everything a player is worth: money, squares (half when mortgaged) and buildings, at what they cost. */
export function netWorth(s: BusinessState, c: Color): number {
  return (s.cash[c] ?? 0) + ownedBy(s, c).reduce((sum, i) => sum + (s.mortgaged[i] ? mortgageValue(i) : deedAt(i)!.price) + s.level[i] * buildCost(i), 0);
}

/** The most a player could raise right now: money, every building sold back at half price, every square mortgaged. */
export function liquid(s: BusinessState, c: Color): number {
  return (s.cash[c] ?? 0) + ownedBy(s, c).reduce((sum, i) => sum + (s.mortgaged[i] ? 0 : mortgageValue(i)) + (s.level[i] * buildCost(i)) / 2, 0);
}

/** Houses go up evenly: only on the city of the set with the fewest. */
export function canBuild(s: BusinessState, c: Color, i: number): boolean {
  if (s.owner[i] !== c || !hasSet(s, i) || s.level[i] >= HOTEL || (s.cash[c] ?? 0) < buildCost(i)) return false;
  const set = siblings(i);
  return set.every((j) => !s.mortgaged[j] && s.level[j] >= s.level[i]);
}
/** …and come down evenly. */
export const canSell = (s: BusinessState, c: Color, i: number): boolean => s.owner[i] === c && s.level[i] > 0 && siblings(i).every((j) => s.level[j] <= s.level[i]);
/** A square can be mortgaged while nothing is built on its colour. */
export const canMortgage = (s: BusinessState, c: Color, i: number): boolean => s.owner[i] === c && !s.mortgaged[i] && siblings(i).every((j) => SQUARES[j].kind !== 'city' || s.level[j] === 0);
export const canRedeem = (s: BusinessState, c: Color, i: number): boolean => s.owner[i] === c && s.mortgaged[i] && (s.cash[c] ?? 0) >= redeemCost(i);
/** Squares that can change hands: nothing built on their colour. */
export const canTrade = (s: BusinessState, c: Color, i: number): boolean => s.owner[i] === c && siblings(i).every((j) => SQUARES[j].kind !== 'city' || s.level[j] === 0);

/** Something to do besides ending the turn: build, or pay a mortgage back. */
export const canManage = (s: BusinessState, c: Color): boolean => DEEDS.some((i) => canBuild(s, c, i) || canRedeem(s, c, i));

/** The smallest bid the auction takes now. */
export const nextBid = (s: BusinessState): number => (s.auction?.bidder ? s.auction.bid + BID_STEP : MIN_BID);

/** Why an offer isn't possible, or null when it is. */
export function offerProblem(s: BusinessState, o: Offer): string | null {
  if (o.from === o.to || isOut(s, o.to) || !s.seats.some((x) => x.color === o.to)) return 'BAD_OFFER';
  if (!o.give.length && !o.want.length) return 'EMPTY_OFFER';
  if (!o.give.length && !o.giveCash) return 'EMPTY_OFFER';
  if (!o.want.length && !o.wantCash) return 'EMPTY_OFFER';
  if (o.giveCash && o.wantCash) return 'BAD_OFFER';
  if (new Set([...o.give, ...o.want]).size !== o.give.length + o.want.length) return 'BAD_OFFER';
  if (!o.give.every((i) => canTrade(s, o.from, i)) || !o.want.every((i) => canTrade(s, o.to, i))) return 'BAD_OFFER';
  if (o.giveCash > (s.cash[o.from] ?? 0) || o.wantCash > (s.cash[o.to] ?? 0)) return 'NOT_ENOUGH_MONEY';
  return null;
}

// ---------- playing ----------

const pay = (s: BusinessState, c: Color, amount: number) => void (s.cash[c] = (s.cash[c] ?? 0) + amount);

export function applyBusiness(s: BusinessState, color: Color, a: BusinessAction, rng: Rng): BusinessEvent[] {
  if (s.finished) throw new RuleError('GAME_OVER');
  if (businessActor(s) !== color) throw new RuleError('NOT_YOUR_TURN');
  const ev: BusinessEvent[] = [];
  const t = s.turn;
  const need = (...phases: Phase[]) => {
    if (!phases.includes(t.phase)) throw new RuleError('WRONG_PHASE');
  };
  const legal = (ok: boolean, code = 'ILLEGAL_MOVE') => {
    if (!ok) throw new RuleError(code);
  };
  switch (a.act) {
    case 'roll':
      need('roll');
      return roll(s, color, rng, ev);
    case 'fine':
      need('roll');
      legal(Boolean(s.jail[color]));
      legal(s.cash[color]! >= JAIL_FINE, 'NOT_ENOUGH_MONEY');
      toBank(s, color, JAIL_FINE, 'fine', ev);
      s.jail[color] = 0;
      ev.push({ type: 'free', color, how: 'fine' });
      return ev;
    case 'pass':
      need('roll');
      legal(Boolean(s.jail[color]) && (s.passes[color] ?? 0) > 0);
      s.passes[color]!--;
      s.jail[color] = 0;
      ev.push({ type: 'free', color, how: 'pass' });
      return ev;
    case 'buy': {
      need('buy');
      const square = s.pos[color]!;
      const { price } = deedAt(square)!;
      legal(s.cash[color]! >= price, 'NOT_ENOUGH_MONEY');
      pay(s, color, -price);
      s.owner[square] = color;
      s.stats[color]!.bought++;
      ev.push({ type: 'buy', color, square, price });
      return afterLanding(s, rng, ev);
    }
    case 'decline': {
      need('buy');
      const square = s.pos[color]!;
      if (!s.rules.auctions) {
        ev.push({ type: 'unsold', square });
        return afterLanding(s, rng, ev);
      }
      // Bidding starts with the next player round and ends with the one who turned it down.
      const order = playersIn(s);
      const at = order.indexOf(color);
      const active = [...order.slice(at + 1), ...order.slice(0, at + 1)].filter((c) => s.cash[c]! >= MIN_BID);
      if (!active.length) {
        ev.push({ type: 'unsold', square });
        return afterLanding(s, rng, ev);
      }
      s.auction = { square, bid: 0, bidder: null, active, next: active[0] };
      t.phase = 'auction';
      ev.push({ type: 'auction', square });
      return ev;
    }
    case 'bid': {
      need('auction');
      const auction = s.auction!;
      legal(Number.isInteger(a.amount) && a.amount >= nextBid(s), 'BID_TOO_LOW');
      legal(a.amount <= s.cash[color]!, 'NOT_ENOUGH_MONEY');
      auction.bid = a.amount;
      auction.bidder = color;
      ev.push({ type: 'bid', color, amount: a.amount });
      return nextBidder(s, color, rng, ev);
    }
    case 'drop': {
      need('auction');
      ev.push({ type: 'drop', color });
      return nextBidder(s, color, rng, ev, true);
    }
    case 'build':
      need('roll', 'manage');
      legal(canBuild(s, color, a.square));
      pay(s, color, -buildCost(a.square));
      s.level[a.square]++;
      s.stats[color]!.built++;
      ev.push({ type: 'build', color, square: a.square, level: s.level[a.square], amount: buildCost(a.square) });
      return ev;
    case 'sell':
      need('roll', 'manage', 'buy', 'debt');
      legal(canSell(s, color, a.square));
      pay(s, color, buildCost(a.square) / 2);
      s.level[a.square]--;
      ev.push({ type: 'sell', color, square: a.square, level: s.level[a.square], amount: buildCost(a.square) / 2 });
      return settle(s, rng, ev);
    case 'mortgage':
      need('roll', 'manage', 'buy', 'debt');
      legal(canMortgage(s, color, a.square));
      pay(s, color, mortgageValue(a.square));
      s.mortgaged[a.square] = true;
      ev.push({ type: 'mortgage', color, square: a.square, amount: mortgageValue(a.square) });
      return settle(s, rng, ev);
    case 'redeem':
      need('roll', 'manage');
      legal(canRedeem(s, color, a.square));
      pay(s, color, -redeemCost(a.square));
      s.mortgaged[a.square] = false;
      ev.push({ type: 'redeem', color, square: a.square, amount: redeemCost(a.square) });
      return ev;
    case 'offer': {
      need('roll', 'manage');
      legal(t.offers < MAX_OFFERS, 'TOO_MANY_OFFERS');
      const offer: Offer = { from: color, to: a.to, give: [...a.give], want: [...a.want], giveCash: a.giveCash, wantCash: a.wantCash };
      const problem = offerProblem(s, offer);
      if (problem) throw new RuleError(problem);
      t.offers++;
      t.back = t.phase as 'roll' | 'manage';
      t.phase = 'trade';
      s.offer = offer;
      ev.push({ type: 'offer', offer });
      return ev;
    }
    case 'accept': {
      need('trade');
      const o = s.offer!;
      for (const i of o.give) s.owner[i] = o.to;
      for (const i of o.want) s.owner[i] = o.from;
      pay(s, o.from, o.wantCash - o.giveCash);
      pay(s, o.to, o.giveCash - o.wantCash);
      s.stats[o.from]!.deals++;
      s.stats[o.to]!.deals++;
      ev.push({ type: 'deal', offer: o });
      endOffer(s);
      return ev;
    }
    case 'reject':
      need('trade');
      ev.push({ type: 'reject', offer: s.offer! });
      endOffer(s);
      return ev;
    case 'bankrupt':
      need('debt');
      return goBankrupt(s, color, s.debt!.to, rng, ev);
    case 'end':
      need('manage');
      return endTurn(s, rng, ev);
    default:
      throw new RuleError('ILLEGAL_MOVE');
  }
}

function endOffer(s: BusinessState): void {
  s.turn.phase = s.turn.back;
  delete s.offer;
}

function roll(s: BusinessState, color: Color, rng: Rng, ev: BusinessEvent[]): BusinessEvent[] {
  const t = s.turn;
  const dice = [rng.die(), rng.die()];
  const double = dice[0] === dice[1];
  const sum = dice[0] + dice[1];
  t.dice = dice;
  for (const d of dice) s.stats[color]!.rolls[d - 1]++;
  ev.push({ type: 'roll', color, dice });
  if (s.jail[color]) {
    // In jail: a double gets you out (without another roll); after the third miss you pay and go.
    if (double) {
      s.jail[color] = 0;
      ev.push({ type: 'free', color, how: 'double' });
    } else if (s.jail[color]! < MAX_JAIL_TRIES) {
      ev.push({ type: 'jailRoll', color, tries: s.jail[color]! });
      s.jail[color]!++;
      return endTurn(s, rng, ev);
    } else {
      s.jail[color] = 0;
      // They leave whether or not they have it all: the guard takes what there is.
      const fine = Math.min(JAIL_FINE, s.cash[color]!);
      toBank(s, color, fine, 'fine', ev);
      ev.push({ type: 'free', color, how: 'fine' });
    }
  } else if (double) {
    t.doubles++;
    if (t.doubles >= 3) return toJail(s, color, rng, ev);
    t.again = true;
  }
  return advance(s, color, sum, rng, ev);
}

function advance(s: BusinessState, color: Color, steps: number, rng: Rng, ev: BusinessEvent[]): BusinessEvent[] {
  const from = s.pos[color]!;
  const to = (from + steps) % BOARD_LENGTH;
  s.pos[color] = to;
  ev.push({ type: 'move', color, from, to });
  if (from + steps >= BOARD_LENGTH) salary(s, color, ev);
  return land(s, color, rng, ev);
}

function salary(s: BusinessState, color: Color, ev: BusinessEvent[]): void {
  pay(s, color, SALARY);
  ev.push({ type: 'salary', color, amount: SALARY });
}

function toBank(s: BusinessState, color: Color, amount: number, why: BankWhy, ev: BusinessEvent[]): void {
  pay(s, color, -amount);
  if (s.rules.jackpot) s.pot += amount;
  ev.push({ type: 'money', color, amount: -amount, why });
}

/** Whatever the square they stand on does. `double`: rent is doubled (the "new line opens" card). */
function land(s: BusinessState, color: Color, rng: Rng, ev: BusinessEvent[], double = false): BusinessEvent[] {
  const square = s.pos[color]!;
  const sq = SQUARES[square];
  switch (sq.kind) {
    case 'gotojail':
      return toJail(s, color, rng, ev);
    case 'tax':
      return owe(s, color, { to: null, amount: sq.amount, why: 'tax' }, rng, ev);
    case 'holiday':
      if (s.rules.jackpot && s.pot > 0) {
        const amount = s.pot;
        s.pot = 0;
        pay(s, color, amount);
        ev.push({ type: 'money', color, amount, why: 'jackpot' });
      }
      return afterLanding(s, rng, ev);
    case 'luck':
    case 'news':
      return drawCard(s, color, sq.kind, rng, ev);
    case 'city':
    case 'station':
    case 'utility': {
      const owner = s.owner[square];
      if (owner === null) {
        s.turn.phase = 'buy';
        return ev;
      }
      const amount = owner === color ? 0 : rentFor(s, square, s.turn.dice[0] + s.turn.dice[1], double);
      if (!amount) return afterLanding(s, rng, ev);
      return owe(s, color, { to: owner, amount }, rng, ev);
    }
    default:
      return afterLanding(s, rng, ev);
  }
}

/** Pays at once when the money is there; otherwise the player has to raise it first (or go bankrupt). */
function owe(s: BusinessState, color: Color, debt: Debt, rng: Rng, ev: BusinessEvent[]): BusinessEvent[] {
  if (s.cash[color]! >= debt.amount) {
    payDebt(s, color, debt, ev);
    return afterLanding(s, rng, ev);
  }
  ev.push({ type: 'debt', color, to: debt.to, amount: debt.amount });
  if (liquid(s, color) < debt.amount) return goBankrupt(s, color, debt.to, rng, ev);
  s.turn.phase = 'debt';
  s.debt = debt;
  return ev;
}

function payDebt(s: BusinessState, color: Color, { to, amount, why }: Debt, ev: BusinessEvent[]): void {
  if (to === null) return toBank(s, color, amount, why ?? 'fine', ev);
  pay(s, color, -amount);
  pay(s, to, amount);
  s.stats[to]!.rent += amount;
  s.stats[color]!.paid += amount;
  ev.push({ type: 'rent', color, to, amount, square: s.pos[color]! });
}

/** After raising money: the debt is paid the moment it can be. */
function settle(s: BusinessState, rng: Rng, ev: BusinessEvent[]): BusinessEvent[] {
  const color = turnColor(s);
  if (s.turn.phase !== 'debt' || !s.debt || s.cash[color]! < s.debt.amount) return ev;
  const debt = s.debt;
  delete s.debt;
  payDebt(s, color, debt, ev);
  return afterLanding(s, rng, ev);
}

function drawCard(s: BusinessState, color: Color, deck: Deck, rng: Rng, ev: BusinessEvent[]): BusinessEvent[] {
  s.decks ??= { luck: [], news: [] };
  if (!s.decks[deck].length) s.decks[deck] = shuffle(CARDS[deck].map((_, i) => i), rng);
  const card = s.decks[deck].pop()!;
  ev.push({ type: 'card', color, deck, card });
  const e = CARDS[deck][card].effect;
  switch (e.do) {
    case 'money':
      if (e.amount >= 0) {
        pay(s, color, e.amount);
        ev.push({ type: 'money', color, amount: e.amount, why: 'card' });
        return afterLanding(s, rng, ev);
      }
      return owe(s, color, { to: null, amount: -e.amount, why: 'card' }, rng, ev);
    case 'each':
      // Nobody is ruined by a birthday: each gives what they have, up to the amount.
      for (const other of playersIn(s)) {
        if (other === color) continue;
        const [giver, taker] = e.amount > 0 ? [other, color] : [color, other];
        const amount = Math.min(Math.abs(e.amount), Math.max(0, s.cash[giver]!));
        if (!amount) continue;
        pay(s, giver, -amount);
        pay(s, taker, amount);
        ev.push({ type: 'gift', color: giver, to: taker, amount });
      }
      return afterLanding(s, rng, ev);
    case 'pass':
      s.passes[color] = (s.passes[color] ?? 0) + 1;
      return afterLanding(s, rng, ev);
    case 'jail':
      return toJail(s, color, rng, ev);
    case 'back': {
      const from = s.pos[color]!;
      const to = (from - e.steps + BOARD_LENGTH) % BOARD_LENGTH;
      s.pos[color] = to;
      ev.push({ type: 'move', color, from, to, back: true });
      return land(s, color, rng, ev);
    }
    case 'repairs': {
      const amount = ownedBy(s, color).reduce((n, i) => n + (s.level[i] === HOTEL ? e.hotel : s.level[i] * e.house), 0);
      if (!amount) return afterLanding(s, rng, ev);
      return owe(s, color, { to: null, amount, why: 'repairs' }, rng, ev);
    }
    case 'goto':
    case 'station': {
      const from = s.pos[color]!;
      let to = e.do === 'goto' ? e.square : from + 1;
      if (e.do === 'station') while (SQUARES[to % BOARD_LENGTH].kind !== 'station') to++;
      to %= BOARD_LENGTH;
      s.pos[color] = to;
      ev.push({ type: 'move', color, from, to, jump: true });
      if (to <= from) salary(s, color, ev);
      return land(s, color, rng, ev, e.do === 'station');
    }
  }
}

function toJail(s: BusinessState, color: Color, rng: Rng, ev: BusinessEvent[]): BusinessEvent[] {
  ev.push({ type: 'jail', color, from: s.pos[color]! });
  s.pos[color] = JAIL;
  s.jail[color] = 1;
  s.stats[color]!.jailed++;
  s.turn.again = false;
  return endTurn(s, rng, ev);
}

/** The square is dealt with: another roll after a double, a moment to build if there is something to build, or the next player. */
function afterLanding(s: BusinessState, rng: Rng, ev: BusinessEvent[]): BusinessEvent[] {
  const t = s.turn;
  const color = turnColor(s);
  if (t.again) {
    t.again = false;
    t.phase = 'roll';
    ev.push({ type: 'again', color });
    return ev;
  }
  if (canManage(s, color)) {
    t.phase = 'manage';
    return ev;
  }
  return endTurn(s, rng, ev);
}

/** Passes the bidding on; `dropped`: this player is out of the auction. Sold when one bidder is left, or nobody wants it. */
function nextBidder(s: BusinessState, color: Color, rng: Rng, ev: BusinessEvent[], dropped = false): BusinessEvent[] {
  const a = s.auction!;
  const at = a.active.indexOf(color);
  // Whoever can't meet the next bid is out too, so nobody is asked for nothing.
  const after = [...a.active.slice(at + 1), ...a.active.slice(0, at)].filter((c) => c === a.bidder || s.cash[c]! >= nextBid(s));
  a.active = dropped ? after : [...after, color];
  const next = after[0];
  if (!next || (a.active.length === 1 && a.bidder)) {
    delete s.auction;
    if (a.bidder) {
      pay(s, a.bidder, -a.bid);
      s.owner[a.square] = a.bidder;
      s.stats[a.bidder]!.bought++;
      ev.push({ type: 'sold', color: a.bidder, square: a.square, price: a.bid });
    } else ev.push({ type: 'unsold', square: a.square });
    return afterLanding(s, rng, ev);
  }
  a.next = next;
  return ev;
}

function endTurn(s: BusinessState, _rng: Rng, ev: BusinessEvent[]): BusinessEvent[] {
  const n = s.seats.length;
  const t = s.turn;
  let seat = t.seat;
  let wrapped = false;
  do {
    seat = (seat + 1) % n;
    if (seat === t.first) wrapped = true;
  } while (isOut(s, s.seats[seat].color) && seat !== t.seat);
  if (wrapped) {
    if (s.rules.rounds && s.round >= s.rules.rounds) return finish(s, ev);
    s.round++;
    const boom = boomOf(s);
    ev.push({ type: 'round', round: s.round, ...(boom > 1 && s.round % BOOM_ROUNDS === 0 && { boom }) });
  }
  s.turn = { ...t, seat, phase: 'roll', dice: [], doubles: 0, again: false, offers: 0, back: 'roll' };
  ev.push({ type: 'turn', color: s.seats[seat].color });
  return ev;
}

/** Everything they own goes to whoever ruined them (buildings sold to the bank first), or back to the bank. */
function goBankrupt(s: BusinessState, color: Color, to: Color | null, rng: Rng, ev: BusinessEvent[]): BusinessEvent[] {
  const wasTurn = turnColor(s) === color;
  for (const i of ownedBy(s, color)) {
    pay(s, color, (s.level[i] * buildCost(i)) / 2);
    s.level[i] = 0;
    s.owner[i] = to;
    if (to === null) s.mortgaged[i] = false;
  }
  if (to !== null) {
    pay(s, to, Math.max(0, s.cash[color]!));
    s.passes[to] = (s.passes[to] ?? 0) + (s.passes[color] ?? 0);
  }
  s.cash[color] = 0;
  s.passes[color] = 0;
  s.jail[color] = 0;
  s.surrendered = [...(s.surrendered ?? []), color];
  if (wasTurn) delete s.debt;
  ev.push({ type: 'bankrupt', color, to });
  if (playersIn(s).length <= 1) return finish(s, ev);
  return wasTurn ? endTurn(s, rng, ev) : ev;
}

/** Gives up at any point: everything goes back to the bank. An auction or trade they were part of goes on without them. */
export function surrenderBusiness(s: BusinessState, color: Color, rng: Rng): BusinessEvent[] {
  if (s.finished) throw new RuleError('GAME_OVER');
  if (!s.seats.some((x) => x.color === color)) throw new RuleError('NOT_SEATED');
  if (isOut(s, color)) throw new RuleError('ALREADY_OUT');
  const ev: BusinessEvent[] = [{ type: 'surrender', color }];
  // What was owed to them is owed to the bank now.
  if (s.debt?.to === color) s.debt.to = null;
  if (s.offer && (s.offer.from === color || s.offer.to === color)) endOffer(s);
  const mine = turnColor(s) === color;
  if (s.auction) {
    const a = s.auction;
    // Theirs was the best bid, or it was their turn: nobody bought it.
    if (mine || a.bidder === color) {
      delete s.auction;
      ev.push({ type: 'unsold', square: a.square });
      if (!mine) {
        goBankrupt(s, color, null, rng, ev);
        return s.finished ? ev : afterLanding(s, rng, ev);
      }
    } else if (a.next === color) {
      nextBidder(s, color, rng, ev, true);
    } else a.active = a.active.filter((c) => c !== color);
  }
  if (isOut(s, color) || s.finished) return ev;
  return goBankrupt(s, color, null, rng, ev);
}

/** The end: whoever is still in by what they are worth, then the bankrupt, the last to fall first. */
function finish(s: BusinessState, ev: BusinessEvent[]): BusinessEvent[] {
  const rest = playersIn(s).sort((a, b) => netWorth(s, b) - netWorth(s, a));
  for (const c of [...rest, ...[...(s.surrendered ?? [])].reverse()]) {
    s.ranks.push(c);
    ev.push({ type: 'rank', color: c, rank: s.ranks.length });
  }
  s.finished = true;
  delete s.auction;
  delete s.offer;
  delete s.debt;
  ev.push({ type: 'gameOver', ranks: [...s.ranks] });
  return ev;
}

export function businessAwards(s: BusinessState): TableAward[] {
  return bestOf(
    s.seats.map((x) => x.color),
    (c) => s.stats[c]!,
    [
      { key: 'rent', icon: '💰', title: 'Landlord of the match' },
      { key: 'paid', icon: '💸', title: 'Most generous guest' },
      { key: 'built', icon: '🏗️', title: 'Master builder' },
      { key: 'deals', icon: '🤝', title: 'Dealmaker' },
      { key: 'bought', icon: '🗝️', title: 'Biggest shopper' },
      { key: 'jailed', icon: '🚔', title: 'Jailbird' },
    ],
  );
}

