import { endOf, fileOf, inCheck, kingOf, legalMoves, moveFrom, nameOf, other, parseFen, play as playMove, rankOf, roleOf, sideOf, uciOf, type Move, type Piece, type Pos, type Role, type Side, type Square } from '../../shared/chess/rules.js';
import { atTempo, reducedMotion } from '../board/animate.js';
import type { Stage, StageOptions } from '../board/stage.js';
import { vibrate } from '../haptics.js';
import { play } from '../sound.js';
import { $, el } from '../ui.js';
import { installPieces, pieceSvg } from './pieces.js';

const ROLE_NAME: Record<Role, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const MOVE_MS = 300;
/** A finger must move this far (px) before a tap becomes a drag. */
const DRAG_PX = 9;

export interface Marks {
  marks?: readonly Square[];
  arrows?: readonly (readonly [Square, Square])[];
  /** "good" (an idea) or "bad" (a danger). */
  tone?: 'good' | 'bad';
}

export interface ChessBoardOptions {
  /** Whose side is at the bottom. */
  side: Side;
  /** Whose pieces may be moved now, if any. */
  mine?: () => Side | null;
  onMove?: (uci: string, m: Move) => void;
}

/** The board's own drawing, for the Stage it stands on. */
export function chessStage(): Omit<StageOptions, 'wrap'> {
  installPieces();
  const squares = Array.from({ length: 64 }, (_, i) => `<rect class="${((i % 8) + (i >> 3)) % 2 ? 'sq-d' : 'sq-l'}" x="${i % 8}" y="${i >> 3}" width="1" height="1"/>`).join('');
  return {
    cols: 8,
    rows: 8,
    cls: 'board-chess',
    headroom: 1,
    tilt: 32,
    html: `
      <svg class="board-svg chess-svg" viewBox="0 0 8 8" aria-hidden="true">${squares}</svg>
      <div class="chess-coords" aria-hidden="true"></div>
      <div class="chess-marks" aria-hidden="true"></div>
      <div class="chess-squares" role="grid" aria-label="Chess board"></div>
      <svg class="chess-arrows" viewBox="0 0 8 8" aria-hidden="true"></svg>
      <div class="token-layer chess-men"></div>`,
  };
}

/**
 * A chess board to look at and to move on: tap and tap, or drag. It knows the rules, so it shows
 * where a piece can go and lets nothing else through; what a move means is up to whoever uses it.
 */
export class ChessBoard {
  pos: Pos = parseFen('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  side: Side;
  private men = new Map<Square, HTMLElement>();
  private layer: HTMLElement;
  private squares: HTMLElement[] = [];
  private grid: HTMLElement;
  private selected: Square | null = null;
  private last: [Square, Square] | null = null;
  private shown: Marks = {};
  private queue: Promise<void> = Promise.resolve();
  /** Bumped when the board is set anew: animations still running then have nothing to say any more. */
  private era = 0;
  private off: (() => void)[] = [];
  /** Open while the player is asked what their pawn becomes: closes the question without an answer. */
  private unask: (() => void) | null = null;

  constructor(
    readonly stage: Stage,
    private o: ChessBoardOptions,
  ) {
    this.side = o.side;
    const root = stage.board;
    this.layer = $(root, '.chess-men');
    this.grid = $(root, '.chess-squares');
    for (let i = 0; i < 64; i++) {
      const b = el<HTMLElement>('<button class="csq" type="button" role="gridcell" tabindex="-1"></button>');
      this.grid.appendChild(b);
      this.squares.push(b);
    }
    this.label();
    this.bind();
  }

  // ---------- where things are ----------

  /** The square at a place on the board as it is seen (0 is top left), and back. */
  private squareAt(i: number): Square {
    const [x, y] = [i % 8, i >> 3];
    return this.side === 'w' ? (7 - y) * 8 + x : y * 8 + (7 - x);
  }
  private cell(s: Square): [number, number] {
    return this.side === 'w' ? [fileOf(s), 7 - rankOf(s)] : [7 - fileOf(s), rankOf(s)];
  }
  private put(node: HTMLElement, s: Square): void {
    const [x, y] = this.cell(s);
    node.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
    // Nearer pieces cover the ones behind them.
    node.style.zIndex = String(y + 1);
    node.dataset.p = String(s);
  }

  private label(): void {
    this.squares.forEach((b, i) => {
      const s = this.squareAt(i);
      b.dataset.s = String(s);
      b.dataset.name = nameOf(s);
    });
    const files = [...'abcdefgh'];
    const ranks = [...'87654321'];
    if (this.side === 'b') {
      files.reverse();
      ranks.reverse();
    }
    $(this.stage.board, '.chess-coords').innerHTML = files.map((f, i) => `<i class="cf" style="--i:${i}">${f}</i>`).join('') + ranks.map((r, i) => `<i class="cr" style="--i:${i}">${r}</i>`).join('');
  }

  turn(side: Side): void {
    if (side === this.side) return;
    this.side = side;
    this.label();
    this.set(this.pos, this.last ? { last: this.last } : {});
  }

  // ---------- showing a position ----------

  /** The position, at once. */
  set(fen: string | Pos, opts: { last?: readonly [Square, Square] | null } = {}): void {
    this.unask?.();
    this.era++;
    this.queue = Promise.resolve();
    this.pos = typeof fen === 'string' ? parseFen(fen) : fen;
    this.select(null);
    this.last = opts.last ? [opts.last[0], opts.last[1]] : null;
    this.layer.innerHTML = '';
    this.men.clear();
    this.pos.board.forEach((p, s) => p && this.add(p, s));
    this.paint();
  }

  private add(p: Piece, s: Square): HTMLElement {
    const node = el(`<div class="cman cman-${sideOf(p)}" data-role="${roleOf(p)}"><span class="cman-shadow"></span><span class="cman-stand">${pieceSvg(sideOf(p), roleOf(p))}</span></div>`);
    this.put(node, s);
    this.layer.appendChild(node);
    this.men.set(s, node);
    return node;
  }

  /** Plays a move on the board, after whatever is still moving. Resolves when it has landed. */
  move(uci: string, opts: { quiet?: boolean; slow?: number } = {}): Promise<void> {
    const { era } = this;
    this.queue = this.queue.then(async () => {
      if (era === this.era) await this.run(uci, opts);
    });
    return this.queue;
  }

  private async run(uci: string, opts: { quiet?: boolean; slow?: number }): Promise<void> {
    const m = moveFrom(this.pos, uci);
    if (!m) return;
    const { era } = this;
    this.unask?.();
    this.select(null);
    const before = this.pos;
    this.pos = playMove(before, m);
    this.last = [m.from, m.to];
    this.paint();
    const man = this.men.get(m.from);
    const takenAt = m.ep ? m.to + (before.turn === 'w' ? -8 : 8) : m.to;
    const taken = m.capture ? this.men.get(takenAt) : undefined;
    this.men.delete(m.from);
    if (taken) this.men.delete(takenAt);
    if (!man) return this.set(this.pos, { last: this.last });
    this.men.set(m.to, man);
    const flights = [this.glide(man, m.from, m.to, opts.slow)];
    if (m.castle) {
      const [a, b] = m.castle === 'k' ? [m.from + 3, m.from + 1] : [m.from - 4, m.from - 1];
      const rook = this.men.get(a);
      if (rook) {
        this.men.delete(a);
        this.men.set(b, rook);
        flights.push(this.glide(rook, a, b, opts.slow));
      }
    }
    await Promise.all(flights);
    if (era !== this.era) return;
    if (taken) this.fall(taken);
    if (m.promo) {
      man.remove();
      const queen = this.add(this.pos.board[m.to]!, m.to);
      if (!reducedMotion()) queen.querySelector('.cman-stand')?.animate([{ scale: '0.2', opacity: 0 }, { scale: '1.25', opacity: 1, offset: 0.6 }, { scale: '1' }], { duration: 420, easing: 'ease-out' });
    }
    if (opts.quiet) return;
    const end = endOf(this.pos);
    play(end === 'mate' ? 'checkmate' : inCheck(this.pos) ? 'check' : m.promo ? 'promote' : m.castle ? 'castle' : m.capture ? 'take' : 'place');
    if (m.capture || inCheck(this.pos)) vibrate(18);
    if (end === 'mate') this.stage.jolt(7);
  }

  /** From square to square: lifted a little on the way, a knight higher. */
  private async glide(man: HTMLElement, from: Square, to: Square, slow = 1): Promise<void> {
    this.put(man, to);
    man.classList.remove('dragged');
    const start = man.dataset.from;
    delete man.dataset.from;
    if (reducedMotion() || start === 'here') return;
    const [x0, y0] = this.cell(from);
    const [x1, y1] = this.cell(to);
    const far = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    const duration = atTempo((MOVE_MS + 35 * far) * slow);
    const rise = man.dataset.role === 'n' ? 34 : 14;
    man.style.zIndex = '20';
    man.querySelector<HTMLElement>('.cman-stand')?.animate([{ translate: '0 0' }, { translate: `0 -${rise}%`, offset: 0.45 }, { translate: '0 0' }], { duration, easing: 'ease-in-out' });
    man.querySelector<HTMLElement>('.cman-shadow')?.animate([{ opacity: 1, scale: '1' }, { opacity: 0.45, scale: '0.8', offset: 0.45 }, { opacity: 1, scale: '1' }], { duration, easing: 'ease-in-out' });
    try {
      await man.animate([{ transform: `translate(${x0 * 100}%, ${y0 * 100}%)` }, { transform: `translate(${x1 * 100}%, ${y1 * 100}%)` }], { duration, easing: 'cubic-bezier(.35,.05,.3,1)' }).finished;
    } catch {
      /* the board was set anew */
    }
    this.put(man, to);
  }

  /** A taken piece tips over and is gone. */
  private fall(man: HTMLElement): void {
    if (reducedMotion()) return man.remove();
    man.style.zIndex = '0';
    const spin = (Math.random() < 0.5 ? -1 : 1) * 75;
    man.querySelector('.cman-shadow')?.remove();
    man.querySelector<HTMLElement>('.cman-stand')!.animate([{ rotate: '0deg', opacity: 1 }, { rotate: `${spin}deg`, translate: `${spin / 3}% 6%`, opacity: 0.9, offset: 0.55 }, { rotate: `${spin * 1.15}deg`, translate: `${spin / 2.4}% 10%`, opacity: 0 }], { duration: atTempo(420), easing: 'ease-in', fill: 'forwards' }).finished.then(
      () => man.remove(),
      () => man.remove(),
    );
  }

  /** Squares and arrows of the teacher's. */
  show(m: Marks): void {
    this.shown = m;
    this.paint();
  }

  private paint(): void {
    const at = (s: Square, cls: string) => {
      const [x, y] = this.cell(s);
      return `<i class="cmark ${cls}" style="left:${x * 12.5}%;top:${y * 12.5}%"></i>`;
    };
    const { marks = [], arrows = [], tone = 'good' } = this.shown;
    const out: string[] = [];
    if (this.last) out.push(at(this.last[0], 'cm-last'), at(this.last[1], 'cm-last'));
    if (inCheck(this.pos)) out.push(at(kingOf(this.pos.board, this.pos.turn), 'cm-check'));
    for (const s of marks) out.push(at(s, `cm-${tone}`));
    if (this.selected !== null) {
      out.push(at(this.selected, 'cm-picked'));
      for (const m of legalMoves(this.pos, this.selected)) if (!m.promo || m.promo === 'q') out.push(at(m.to, m.capture ? 'cm-hit' : 'cm-go'));
    }
    $(this.stage.board, '.chess-marks').innerHTML = out.join('');
    $(this.stage.board, '.chess-arrows').innerHTML = arrows.map(([a, b]) => this.arrow(a, b, tone)).join('');
    const to = this.selected === null ? [] : legalMoves(this.pos, this.selected).map((m) => m.to);
    this.squares.forEach((b) => {
      const s = Number(b.dataset.s);
      const p = this.pos.board[s];
      b.setAttribute('aria-label', `${nameOf(s)}${p ? `, ${sideOf(p) === 'w' ? 'white' : 'black'} ${ROLE_NAME[roleOf(p)]}` : ''}${to.includes(s) ? ', can go here' : ''}`);
      b.classList.toggle('can', to.includes(s));
    });
    // One stop for the Tab key; the arrow keys walk over the board.
    if (!this.squares.some((b) => b.tabIndex === 0)) this.squares[60].tabIndex = 0;
    for (const [s, man] of this.men) man.classList.toggle('picked', s === this.selected);
  }

  private arrow(a: Square, b: Square, tone: string): string {
    const [x0, y0] = this.cell(a).map((v) => v + 0.5);
    const [x1, y1] = this.cell(b).map((v) => v + 0.5);
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
    const p = (d: number, side: number) => `${(x0 + ux * d - uy * side).toFixed(3)},${(y0 + uy * d + ux * side).toFixed(3)}`;
    const tip = len - 0.12;
    return `<polygon class="carrow ca-${tone}" points="${[p(0.3, 0.09), p(tip - 0.42, 0.09), p(tip - 0.42, 0.26), p(tip, 0), p(tip - 0.42, -0.26), p(tip - 0.42, -0.09), p(0.3, -0.09)].join(' ')}"/>`;
  }

  // ---------- moving ----------

  private get mine(): Side | null {
    return this.o.mine?.() ?? null;
  }

  private select(s: Square | null): void {
    if (this.selected === s) return;
    this.selected = s;
    this.paint();
  }

  private own(s: Square | undefined): boolean {
    if (s === undefined) return false;
    const p = this.pos.board[s];
    return Boolean(p && this.mine && sideOf(p) === this.mine && this.pos.turn === this.mine);
  }

  /** A square was tapped (or reached with the keyboard). */
  private tap(s: Square): void {
    if (!this.mine) return;
    if (this.selected !== null && legalMoves(this.pos, this.selected).some((m) => m.to === s)) return void this.go(this.selected, s);
    if (!this.own(s) || this.selected === s) return this.select(null);
    play('tap');
    this.select(s);
  }

  private async go(from: Square, to: Square, dragged = false): Promise<void> {
    const options = legalMoves(this.pos, from).filter((m) => m.to === to);
    if (!options.length) return;
    const { pos } = this;
    const m = options.length === 1 ? options[0] : await this.choose(options);
    // The answer counts for the position it was asked in, and for no other.
    if (!m || this.pos !== pos || !this.mine) return this.home(from);
    const man = this.men.get(from);
    // It is there already: carried by the finger.
    if (dragged && man) man.dataset.from = 'here';
    void this.move(uciOf(m));
    this.o.onMove?.(uciOf(m), m);
  }

  /** Puts a piece back on its square: it was carried somewhere, and didn't go there. */
  private home(from: Square): void {
    const man = this.men.get(from);
    if (!man) return;
    man.classList.remove('dragged');
    this.put(man, from);
  }

  /**
   * Which piece the pawn becomes. The question is only open as long as nothing else happens: touching
   * another piece, a move from either side, or the end of the turn closes it, and the pawn stays where it was.
   */
  private choose(options: Move[]): Promise<Move | undefined> {
    const side = this.pos.turn;
    this.unask?.();
    return new Promise((resolve) => {
      const box = el(`<div class="promo no-orbit" role="dialog" aria-label="Your pawn becomes a…">${options.map((m, i) => `<button data-i="${i}" aria-label="${ROLE_NAME[m.promo!]}">${pieceSvg(side, m.promo!)}</button>`).join('')}</div>`);
      const done = (m: Move | undefined) => {
        this.unask = null;
        box.remove();
        if (!m) {
          this.home(options[0].from);
          this.select(null);
        }
        resolve(m);
      };
      this.unask = () => done(undefined);
      box.onpointerdown = (e) => e.stopPropagation();
      box.onclick = (e) => {
        const b = (e.target as Element).closest<HTMLElement>('[data-i]');
        done(b ? options[Number(b.dataset.i)] : undefined);
      };
      box.onkeydown = (e) => e.key === 'Escape' && done(undefined);
      this.stage.hud.appendChild(box);
      $(box, 'button').focus();
    });
  }

  /** What lies under a finger: the square, and the piece whose figure covers that point. */
  private under(e: { clientX: number; clientY: number; target: EventTarget | null }): { square?: Square; man?: Square } {
    const list = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(e.clientX, e.clientY) : [e.target as Element];
    const num = (x: Element | null | undefined, key: 's' | 'p') => (x ? Number((x as HTMLElement).dataset[key]) : undefined);
    return { square: num(list.find((x) => x.classList?.contains('csq') && this.grid.contains(x)), 's'), man: num(list.find((x) => x.closest?.('.cman') && this.layer.contains(x))?.closest('.cman'), 'p') };
  }

  /**
   * Standing pieces hide part of the square behind them. With a piece in hand a square it can go to
   * counts, whatever stands in front of it; without one, the figure that was touched.
   */
  private aim(e: { clientX: number; clientY: number; target: EventTarget | null }): Square | undefined {
    const { square, man } = this.under(e);
    if (this.selected !== null) {
      const to = legalMoves(this.pos, this.selected).map((m) => m.to);
      if (man !== undefined && to.includes(man)) return man;
      if (square !== undefined && to.includes(square)) return square;
    }
    // The king's crown hides the pawn behind him, but it is the pawn that can move.
    const free = (s: Square | undefined) => s !== undefined && this.own(s) && legalMoves(this.pos, s).length > 0;
    if (free(man)) return man;
    if (free(square)) return square;
    return man !== undefined && this.own(man) ? man : (square ?? man);
  }

  private bind(): void {
    const board = this.stage.board;
    let hold: { id: number; x: number; y: number; from: Square; was: boolean; drag: boolean } | null = null;
    const down = (e: PointerEvent) => {
      if (!this.mine || hold || (e.target as Element).closest('.promo')) return;
      this.unask?.();
      const s = this.aim(e);
      if (s === undefined) return;
      if (this.selected !== null && legalMoves(this.pos, this.selected).some((m) => m.to === s)) {
        e.stopPropagation();
        return this.tap(s);
      }
      if (!this.own(s)) return this.select(null);
      // This finger moves a piece; it doesn't turn the board.
      e.stopPropagation();
      e.preventDefault();
      hold = { id: e.pointerId, x: e.clientX, y: e.clientY, from: s, was: this.selected === s, drag: false };
      if (this.selected !== s) {
        play('tap');
        this.select(s);
      }
    };
    const move = (e: PointerEvent) => {
      if (!hold || e.pointerId !== hold.id) return;
      if (!hold.drag) {
        if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < DRAG_PX) return;
        hold.drag = true;
      }
      const man = this.men.get(hold.from);
      if (!man) return;
      const { square } = this.under(e);
      if (square === undefined) return;
      man.classList.add('dragged');
      const [x, y] = this.cell(square);
      man.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
      man.style.zIndex = '30';
    };
    const up = (e: PointerEvent) => {
      if (!hold || e.pointerId !== hold.id) return;
      const h = hold;
      hold = null;
      if (!h.drag) {
        if (h.was) this.select(null);
        return;
      }
      const { square } = this.under(e);
      if (square !== undefined && e.type === 'pointerup' && legalMoves(this.pos, h.from).some((m) => m.to === square)) return void this.go(h.from, square, true);
      this.home(h.from);
    };
    const keys = (e: KeyboardEvent) => {
      const i = this.squares.indexOf(document.activeElement as HTMLElement);
      if (i < 0) return;
      const step: Record<string, number> = { ArrowLeft: i % 8 ? -1 : 0, ArrowRight: i % 8 < 7 ? 1 : 0, ArrowUp: i > 7 ? -8 : 0, ArrowDown: i < 56 ? 8 : 0 };
      if (e.key in step) {
        e.preventDefault();
        this.squares[i].tabIndex = -1;
        this.squares[i + step[e.key]].tabIndex = 0;
        this.squares[i + step[e.key]].focus();
      }
    };
    // Taps are handled when the finger goes down; a click without one comes from the keyboard or a screen reader.
    const click = (e: MouseEvent) => {
      if (e.detail !== 0) return;
      const b = (e.target as Element).closest<HTMLElement>('.csq');
      if (!b) return;
      this.unask?.();
      this.tap(Number(b.dataset.s));
    };
    board.addEventListener('pointerdown', down);
    board.addEventListener('click', click);
    board.addEventListener('keydown', keys);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    this.off.push(() => {
      board.removeEventListener('pointerdown', down);
      board.removeEventListener('click', click);
      board.removeEventListener('keydown', keys);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    });
  }

  /** The turn has changed, or something else about who may move: a piece in hand is put down. */
  refresh(): void {
    if (this.pos.turn !== this.mine) this.unask?.();
    if (this.selected !== null && !this.own(this.selected)) this.select(null);
    this.stage.board.classList.toggle('my-move', this.mine !== null && this.pos.turn === this.mine);
  }

  get waiting(): Side {
    return other(this.pos.turn);
  }

  destroy(): void {
    this.unask?.();
    this.era++;
    for (const fn of this.off) fn();
  }
}
