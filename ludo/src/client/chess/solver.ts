import { moveFrom, play as playMove, sanOf, type Side } from '../../shared/chess/rules.js';
import type { CoachNote, Drill } from '../../shared/chess/school.js';
import { skillOf } from '../../shared/chess/skills.js';
import { sleep } from '../board/animate.js';
import { play } from '../sound.js';
import type { Frame } from './frame.js';

/**
 * One position in which the player finds the moves, and the answers are played for them: an
 * exercise, a lesson's task, a moment in a classic game.
 */
export interface Riddle {
  fen: string;
  /** The right moves and the answers in turn, starting with the player's. */
  moves: readonly string[];
  /** Other first moves that are fine too. */
  also?: readonly string[];
  /** Played before the player's turn. */
  first?: string;
  ask: CoachNote;
  hint?: string;
  /** Said at the end. */
  done: CoachNote;
}

export interface SolverResult {
  /** Solved at the first try, without help. */
  ok: boolean;
  /** Found, if not at once; false when it was shown. */
  found: boolean;
}

/** After this many wrong tries the answer may be looked at. */
const TRIES = 2;

export class Solver {
  private at = 0;
  private wrong = 0;
  private busy = false;
  private riddle: Riddle | null = null;
  private side: Side = 'w';
  private finish: ((r: SolverResult) => void) | null = null;
  private gone = false;

  constructor(
    private f: Frame,
    /** The buttons besides the solver's own ("Skip"…). */
    private extra: () => Parameters<Frame['buttons']>[0] = () => [],
  ) {}

  /** Whose pieces may be moved now. */
  mine(): Side | null {
    return this.riddle && !this.busy ? this.side : null;
  }

  async solve(r: Riddle, opts: { flip?: boolean } = {}): Promise<SolverResult> {
    const { board } = this.f;
    this.riddle = r;
    this.at = 0;
    this.wrong = 0;
    this.busy = true;
    board.set(r.fen);
    this.side = r.first ? (board.pos.turn === 'w' ? 'b' : 'w') : board.pos.turn;
    if (opts.flip !== false) board.turn(this.side);
    this.f.say([r.ask]);
    const result = new Promise<SolverResult>((resolve) => (this.finish = resolve));
    this.buttons();
    if (r.first) {
      await sleep(550);
      if (this.gone || this.riddle !== r) return result;
      await board.move(r.first);
    }
    this.busy = false;
    board.refresh();
    return result;
  }

  private buttons(): void {
    this.f.buttons([
      ...(this.riddle?.hint && this.wrong === 0 && this.at === 0 ? [{ id: 'hint', label: '💡 Hint', kind: 'ghost' as const, onClick: () => this.help() }] : []),
      ...(this.wrong >= TRIES ? [{ id: 'show', label: '👀 Show me', kind: 'ghost' as const, onClick: () => void this.reveal() }] : []),
      ...this.extra(),
    ]);
  }

  private help(): void {
    this.wrong = Math.max(1, this.wrong);
    this.f.say([{ tone: 'idea', title: '💡 Hint', text: this.riddle!.hint! }]);
    this.buttons();
  }

  /** The player has moved on the board. */
  async tried(uci: string): Promise<void> {
    const r = this.riddle;
    if (!r || this.busy) return;
    this.busy = true;
    const { board } = this.f;
    const right = r.moves[this.at];
    if (uci !== right && !(this.at === 0 && r.also?.includes(uci))) {
      this.wrong++;
      await sleep(420);
      if (this.gone || this.riddle !== r) return;
      play('oops');
      this.f.say([{ tone: 'bad', title: 'Not that one', text: this.wrong > 1 && r.hint ? r.hint : 'Look again: what would they answer?' }]);
      this.back(r);
      this.buttons();
      this.busy = false;
      board.refresh();
      return;
    }
    // Another good move: the point is made, the rest of the line belongs to the main one.
    if (uci !== right) return this.end(r, true);
    this.at++;
    if (this.at >= r.moves.length) {
      await sleep(260);
      return this.end(r, true);
    }
    await sleep(430);
    if (this.gone || this.riddle !== r) return;
    await board.move(r.moves[this.at++]);
    if (this.at >= r.moves.length) return this.end(r, true);
    this.busy = false;
    board.refresh();
  }

  /** The position before the wrong move. */
  private back(r: Riddle): void {
    const { board } = this.f;
    board.set(r.fen);
    let p = board.pos;
    let last: [number, number] | null = null;
    for (const u of [...(r.first ? [r.first] : []), ...r.moves.slice(0, this.at)]) {
      const m = moveFrom(p, u)!;
      p = playMove(p, m);
      last = [m.from, m.to];
    }
    board.set(p, { last });
  }

  /** Plays the solution. */
  async reveal(): Promise<void> {
    const r = this.riddle;
    if (!r || this.busy) return;
    this.busy = true;
    while (this.at < r.moves.length && !this.gone && this.riddle === r) {
      await this.f.board.move(r.moves[this.at++], { slow: 1.6 });
      await sleep(520);
    }
    if (!this.gone && this.riddle === r) this.end(r, false);
  }

  private end(r: Riddle, found: boolean): void {
    if (this.gone || this.riddle !== r) return;
    this.riddle = null;
    this.busy = false;
    if (found) play(this.wrong ? 'tap' : 'insight');
    this.f.say([r.done]);
    this.finish?.({ ok: found && !this.wrong, found });
    this.finish = null;
  }

  destroy(): void {
    this.gone = true;
    this.riddle = null;
  }
}

/** An exercise from the server as a riddle. */
export function riddleOf(d: Drill, f: Frame): Riddle {
  const s = skillOf(d.skill);
  const board = f.board;
  if (d.from === 'card') {
    board.set(d.fen);
    const white = board.pos.turn === 'w';
    const m = d.played ? moveFrom(board.pos, d.played) : undefined;
    const best = moveFrom(board.pos, d.moves[0]);
    return {
      fen: d.fen,
      moves: d.moves,
      also: d.also,
      ask: { tone: 'idea', title: '🩹 From one of your games', text: `${m ? `You played ${sanOf(board.pos, m)} here, and it was a mistake.` : 'You needed help here.'} What is better? ${white ? 'White' : 'Black'} to move.` },
      hint: s.what,
      done: { tone: 'good', title: 'That’s it', text: `${best ? sanOf(board.pos, best) : ''}. ${s.name}: ${s.what}` },
    };
  }
  board.set(d.fen);
  const you: Side = board.pos.turn === 'w' ? 'b' : 'w';
  return {
    fen: d.fen,
    first: d.moves[0],
    moves: d.moves.slice(1),
    ask: { tone: 'idea', title: `${you === 'w' ? 'White' : 'Black'} to move`, text: 'Find the best move. Checks, captures, threats, in that order.' },
    hint: `${s.name}: ${s.what}`,
    done: { tone: 'good', title: `${s.icon} ${s.name}`, text: s.what },
  };
}

export const sideToMove = (f: Frame): Side => f.board.pos.turn;
