import type { Rng, TableAward, TableBase } from '../games.js';
import { bestOf } from '../games.js';
import { RuleError } from '../rules.js';
import type { Color, Seat } from '../types.js';
import { START_FEN, canMate, endOf, inCheck, keyOf, moveFrom, parseFen, play, roleOf, sanOf, toFen, type ChessEnd, type Pos } from './rules.js';

/**
 * A game of chess between two people in a lobby (or against a plain bot): clocks, draw offers and
 * the rules, and nothing else. No engine and no teacher comes near it: those are for training games
 * (server/chess/school.ts).
 */

/** Minutes for each player, and seconds added after every move. */
export const CLOCKS = [
  { minutes: 3, plus: 2, name: 'Blitz' },
  { minutes: 5, plus: 3, name: 'Blitz' },
  { minutes: 10, plus: 5, name: 'Rapid' },
  { minutes: 15, plus: 10, name: 'Rapid' },
  { minutes: 30, plus: 20, name: 'Classical' },
] as const;
/** The strengths a bot in a lobby can play at. */
export const BOT_LEVELS = [600, 1000, 1400, 1800, 2200, 2600] as const;

export interface ChessRules {
  /** An index into CLOCKS. */
  clock?: number;
  /** How strong a bot plays, if one sits down (a value of BOT_LEVELS). */
  level?: number;
}

export type DuelEnd = ChessEnd | 'resign' | 'time' | 'agreed';

export interface ChessStats {
  captures: number;
  checks: number;
  /** Time used, in seconds. */
  seconds: number;
  /** The die rolls every game's results page may show: chess has none. */
  rolls?: number[];
}

export interface ChessState extends TableBase {
  kind: 'chess';
  rules: ChessRules;
  /** `seat`: 0 is White. */
  turn: { seat: number; phase: 'move' };
  fen: string;
  moves: { uci: string; san: string }[];
  /** Milliseconds left on each clock when the last move was made. */
  clock: Partial<Record<Color, number>>;
  /** When the clock of whoever is to move started running (the server's time). */
  clockAt: number;
  /** Who has offered a draw. */
  offer?: Color;
  /** How it ended; no `winner`: a draw. */
  end?: { how: DuelEnd; winner?: Color };
  stats: Partial<Record<Color, ChessStats>>;
}

export type ChessAction = { act: 'move'; uci: string } | { act: 'offer' } | { act: 'accept' } | { act: 'refuse' };

export type ChessEvent =
  | { type: 'chess'; color: Color; uci: string; san: string }
  | { type: 'drawOffer'; color: Color }
  | { type: 'drawRefused'; color: Color }
  | { type: 'turn'; color: Color }
  | { type: 'surrender'; color: Color }
  /** `draw`: nobody won, and the ranks are only the seats' order. */
  | { type: 'gameOver'; ranks: Color[]; draw?: true };

const clockOf = (r: ChessRules) => CLOCKS[r.clock ?? 2] ?? CLOCKS[2];

export function createChess(o: { id: string; lobbyId: string; seats: Omit<Seat, 'timeouts'>[]; rules?: ChessRules; rng?: Rng; now?: number }): ChessState {
  const now = o.now ?? Date.now();
  // White sits first, whatever order they came in.
  const seats = [...o.seats].sort((a, b) => Number(b.color === 'white') - Number(a.color === 'white')).map((s) => ({ ...s, timeouts: 0 }));
  if (seats.length !== 2) throw new RuleError('NOT_ENOUGH_PLAYERS');
  const ms = clockOf(o.rules ?? {}).minutes * 60_000;
  return {
    id: o.id,
    lobbyId: o.lobbyId,
    kind: 'chess',
    version: 1,
    seats,
    rules: { ...o.rules },
    turn: { seat: 0, phase: 'move' },
    fen: START_FEN,
    moves: [],
    clock: Object.fromEntries(seats.map((s) => [s.color, ms])),
    clockAt: now,
    stats: {},
    ranks: [],
    finished: false,
    createdAt: now,
    deadline: 0,
    auto: false,
  };
}

export const chessActor = (s: ChessState): Color => s.seats[s.turn.seat].color;
const rivalOf = (s: ChessState, c: Color): Color => s.seats.find((x) => x.color !== c)!.color;
/** What is left on the clock of whoever is to move, now. */
export const timeLeft = (s: ChessState, now: number): number => (s.clock[chessActor(s)] ?? 0) - (s.finished ? 0 : now - s.clockAt);

function over(s: ChessState, how: DuelEnd, winner?: Color): ChessEvent[] {
  s.finished = true;
  s.end = { how, ...(winner && { winner }) };
  delete s.offer;
  s.ranks = winner ? [winner, rivalOf(s, winner)] : s.seats.map((x) => x.color);
  return [{ type: 'gameOver', ranks: s.ranks, ...(!winner && { draw: true as const }) }];
}

/** How often the position on the board has come up. */
function timesSeen(s: ChessState, p: Pos): number {
  const key = keyOf(p);
  let q = parseFen(START_FEN);
  let n = keyOf(q) === key ? 1 : 0;
  for (const m of s.moves) {
    q = play(q, moveFrom(q, m.uci)!);
    if (keyOf(q) === key) n++;
  }
  return n;
}

/** Takes the time off the clock of whoever moved, adds their seconds, and starts the other one. */
function press(s: ChessState, now: number): void {
  const me = chessActor(s);
  const used = Math.max(0, now - s.clockAt);
  const st = (s.stats[me] ??= { captures: 0, checks: 0, seconds: 0 });
  st.seconds += Math.round(used / 1000);
  s.clock[me] = Math.max(0, (s.clock[me] ?? 0) - used) + clockOf(s.rules).plus * 1000;
  s.clockAt = now;
}

/** `color` does something: a move on their own turn, anything about a draw at any time. */
export function applyChess(s: ChessState, color: Color, a: ChessAction, now = Date.now()): ChessEvent[] {
  if (s.finished) throw new RuleError('GAME_OVER');
  if (a.act === 'offer') {
    if (s.offer) throw new RuleError('WRONG_PHASE');
    s.offer = color;
    return [{ type: 'drawOffer', color }];
  }
  if (a.act === 'accept' || a.act === 'refuse') {
    if (!s.offer || s.offer === color) throw new RuleError('WRONG_PHASE');
    if (a.act === 'accept') return over(s, 'agreed');
    delete s.offer;
    return [{ type: 'drawRefused', color }];
  }
  if (chessActor(s) !== color) throw new RuleError('NOT_YOUR_TURN');
  const before = parseFen(s.fen);
  const m = moveFrom(before, a.uci);
  if (!m) throw new RuleError('ILLEGAL_MOVE');
  press(s, now);
  const after = play(before, m);
  const san = sanOf(before, m);
  const st = s.stats[color]!;
  if (m.capture) st.captures++;
  if (inCheck(after)) st.checks++;
  s.moves.push({ uci: a.uci, san });
  s.fen = toFen(after);
  s.turn.seat = 1 - s.turn.seat;
  // Playing on is an answer to the other side's offer.
  if (s.offer && s.offer !== color) delete s.offer;
  const events: ChessEvent[] = [{ type: 'chess', color, uci: a.uci, san }];
  const end = endOf(after, timesSeen(s, after));
  if (end) return [...events, ...over(s, end, end === 'mate' ? color : undefined)];
  return [...events, { type: 'turn', color: chessActor(s) }];
}

/** Gave up, or left. */
export function surrenderChess(s: ChessState, color: Color): ChessEvent[] {
  if (s.finished) throw new RuleError('GAME_OVER');
  s.surrendered = [color];
  return [{ type: 'surrender', color }, ...over(s, 'resign', rivalOf(s, color))];
}

/** The clock ran out: lost, unless the other side couldn't mate with what is left. */
export function flagChess(s: ChessState, now = Date.now()): ChessEvent[] {
  const color = chessActor(s);
  const rival = rivalOf(s, color);
  (s.stats[color] ??= { captures: 0, checks: 0, seconds: 0 }).seconds += Math.round((now - s.clockAt) / 1000);
  s.clock[color] = 0;
  const side = rival === 'white' ? 'w' : 'b';
  return over(s, 'time', canMate(parseFen(s.fen), side) ? rival : undefined);
}

export function chessAwards(s: ChessState): TableAward[] {
  const colors = s.ranks.length ? s.ranks : s.seats.map((x) => x.color);
  const queens = (c: Color) => s.moves.filter((m, i) => m.san.includes('=') && s.seats[i % 2].color === c).length;
  return bestOf(colors, (c) => ({ mate: s.end?.how === 'mate' && s.end.winner === c ? 1 : 0, queens: queens(c), captures: s.stats[c]?.captures ?? 0, checks: s.stats[c]?.checks ?? 0 }), [
    { key: 'mate', icon: '♚', title: 'Checkmate' },
    { key: 'queens', icon: '👑', title: 'New queens' },
    { key: 'captures', icon: '⚔️', title: 'Most captures' },
    { key: 'checks', icon: '❗', title: 'Most checks' },
  ]);
}

/** The pieces each side has taken, for the players' cards: their FEN letters, dearest first. */
export function takenBy(moves: readonly { uci: string }[], start = START_FEN): { white: string[]; black: string[] } {
  let p = parseFen(start);
  const out = { white: [] as string[], black: [] as string[] };
  for (const { uci } of moves) {
    const m = moveFrom(p, uci);
    if (!m) break;
    if (m.capture) out[p.turn === 'w' ? 'white' : 'black'].push(m.capture);
    p = play(p, m);
  }
  const worth = (x: string) => 'pnbrq'.indexOf(roleOf(x as 'p'));
  for (const list of [out.white, out.black]) list.sort((a, b) => worth(b) - worth(a));
  return out;
}

export const END_TEXT: Record<DuelEnd, string> = {
  mate: 'by checkmate',
  resign: 'by resignation',
  time: 'on time',
  agreed: 'agreed',
  stalemate: 'by stalemate',
  material: 'nobody can mate any more',
  fifty: 'fifty moves without a capture or a pawn move',
  repetition: 'the same position three times',
};
