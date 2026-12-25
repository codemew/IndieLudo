import type { PlyView } from '../../shared/chess/school.js';
import type { Side } from '../../shared/chess/rules.js';
import { $, el } from '../ui.js';

/**
 * How the game went: the player's chance to win after every move, one line over a middle line at
 * even. The moves where a lot was lost carry a mark. Touching or dragging picks a move; the list of
 * moves beside it says the same in words.
 */
const W = 320;
const H = 84;

export class ChanceChart {
  readonly el: HTMLElement;
  private points: { ply: number; v: number }[];

  constructor(
    moves: readonly PlyView[],
    private you: Side,
    moments: readonly number[],
    private onPick: (ply: number) => void,
  ) {
    this.points = moves.flatMap((m, ply) => (m.chance === undefined ? [] : [{ ply, v: you === 'w' ? m.chance : 100 - m.chance }]));
    const n = Math.max(1, moves.length - 1);
    const x = (ply: number) => (ply / n) * (W - 12) + 6;
    const y = (v: number) => 6 + (1 - v / 100) * (H - 12);
    const line = this.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.ply).toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
    const spots = moments.flatMap((ply) => {
      const p = this.points.find((q) => q.ply === ply);
      const m = moves[ply];
      return p && m ? [`<g class="cc-spot v-${m.verdict}" transform="translate(${x(ply).toFixed(1)} ${y(p.v).toFixed(1)})"><circle r="5"/></g>`] : [];
    });
    this.el = el(`
      <figure class="chance" aria-label="Your chance to win, move by move">
        <figcaption><span>Your chance to win</span><output class="cc-read"></output></figcaption>
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-hidden="true">
          <line class="cc-even" x1="0" x2="${W}" y1="${y(50)}" y2="${y(50)}"/>
          <path class="cc-line" d="${line}"/>
          ${spots.join('')}
          <line class="cc-now" y1="0" y2="${H}"/>
        </svg>
        <span class="cc-cap cc-top" aria-hidden="true">you win</span><span class="cc-cap cc-bottom" aria-hidden="true">they win</span>
      </figure>`);
    const svg = $(this.el, 'svg') as unknown as SVGSVGElement;
    const pick = (e: PointerEvent) => {
      const box = svg.getBoundingClientRect();
      const ply = Math.round(((e.clientX - box.left) / Math.max(1, box.width)) * n);
      this.onPick(Math.max(0, Math.min(moves.length - 1, ply)));
    };
    svg.addEventListener('pointerdown', (e) => {
      svg.setPointerCapture?.(e.pointerId);
      pick(e);
    });
    svg.addEventListener('pointermove', (e) => (e.buttons || e.pointerType === 'mouse') && (e.buttons ? pick(e) : undefined));
    this.x = x;
  }
  private x: (ply: number) => number;

  /** Marks the move being looked at. */
  at(ply: number): void {
    const line = $(this.el, '.cc-now') as unknown as SVGLineElement;
    const p = [...this.points].reverse().find((q) => q.ply <= ply);
    line.setAttribute('x1', String(this.x(Math.max(0, ply))));
    line.setAttribute('x2', String(this.x(Math.max(0, ply))));
    $(this.el, '.cc-read').textContent = p ? `${Math.round(p.v)}%` : '';
  }
}
