import type { ChessEngine, Line, SearchOptions } from '../src/server/chess/engine.js';
import { cpOfMate } from '../src/server/chess/engine.js';
import type { Judged } from '../src/server/chess/coach.js';
import { endOf, exchange, legalMoves, materialOf, moveFrom, moveFromSan, other, parseFen, play, playLine, toFen, uciOf, type Move, type Pos } from '../src/shared/chess/rules.js';

/** What a capture wins, trades counted out; mate in one above all. */
function best(p: Pos): { m: Move | null; pawns: number; mate: boolean } {
  let out: { m: Move | null; pawns: number; mate: boolean } = { m: null, pawns: 0, mate: false };
  for (const m of legalMoves(p)) {
    const after = play(p, m);
    if (endOf(after) === 'mate') return { m, pawns: 1000, mate: true };
    if (!m.capture && !m.promo) continue;
    const won = materialOf(after.board, p.turn) - materialOf(p.board, p.turn) + materialOf(p.board, other(p.turn)) - materialOf(after.board, other(p.turn)) - exchange(after.board, m.to, other(p.turn));
    if (won > out.pawns) out = { m, pawns: won, mate: false };
  }
  return out;
}

const counted = new Map<string, Line[]>();
/** The moves a player who only counts pieces would think about, best first. Quiet moves are all the same to it. */
export function countingLines(p: Pos, only?: readonly string[]): Line[] {
  const key = toFen(p);
  let lines = counted.get(key);
  if (!lines) counted.set(key, (lines = count(p)));
  return lines.filter((l) => !only || only.includes(l.pv[0]));
}
function count(p: Pos): Line[] {
  return legalMoves(p)
    .map((m): Line => {
      const after = play(p, m);
      const end = endOf(after);
      if (end === 'mate') return { cp: cpOfMate(1), mate: 1, depth: 2, pv: [uciOf(m)] };
      const balance = materialOf(after.board, p.turn) - materialOf(after.board, other(p.turn));
      if (end) return { cp: 0, depth: 2, pv: [uciOf(m)] };
      const reply = best(after);
      if (reply.mate) return { cp: cpOfMate(-1), mate: -1, depth: 2, pv: [uciOf(m), uciOf(reply.m!)] };
      return { cp: 100 * (balance - reply.pawns), depth: 2, pv: [uciOf(m), ...(reply.m ? [uciOf(reply.m)] : [])] };
    })
    .sort((a, b) => b.cp - a.cp);
}

export interface FakeEngine extends Pick<ChessEngine, 'search' | 'terms'> {
  /** What the computer plays next; without any it plays what counting says. */
  replies: string[];
  /** Every search fails while this is set. */
  broken: boolean;
  asked: { fen: string; opts: SearchOptions }[];
}

/** Stands in for Stockfish: quick, and always of the same opinion. The teacher's own questions are the urgent ones. */
export function fakeEngine(replies: string[] = []): FakeEngine {
  const e: FakeEngine = {
    replies,
    broken: false,
    asked: [],
    search: async (fen, opts) => {
      e.asked.push({ fen, opts });
      if (e.broken) throw new Error('no engine');
      const p = parseFen(fen);
      if (!opts.urgent && e.replies.length) {
        const uci = e.replies.shift()!;
        if (!moveFrom(p, uci)) throw new Error(`the script says ${uci} in ${fen}`);
        return [{ cp: 0, depth: 1, pv: [uci] }];
      }
      return countingLines(p, opts.only).slice(0, opts.lines ?? 1);
    },
    terms: async () => null,
  };
  return e;
}

/** A move as the teacher sees it: what was played, what was better, how the other side answers, and what it threatened. */
export function judged(at: string, played: string, o: { best?: string; reply?: string; threat?: string; last?: Move; lost?: number; cp?: number; mate?: number; replyMate?: number } = {}): Judged {
  const before = parseFen(at);
  const m = moveFromSan(before, played);
  if (!m) throw new Error(`${played} is no move in ${at}`);
  const after = play(before, m);
  const line = (p: Pos, l: string) => playLine(p, l).moves;
  return {
    before,
    played: m,
    lines: o.best === undefined ? [] : [{ cp: o.cp ?? 100, ...(o.mate !== undefined && { mate: o.mate }), moves: line(before, o.best) }],
    reply: o.reply === undefined ? null : { cp: 100, ...(o.replyMate !== undefined && { mate: o.replyMate }), moves: line(after, o.reply) },
    threat: o.threat === undefined ? [] : line({ ...before, turn: other(before.turn), ep: -1 }, o.threat),
    ...(o.last && { last: o.last }),
    lost: o.lost ?? 20,
  };
}
