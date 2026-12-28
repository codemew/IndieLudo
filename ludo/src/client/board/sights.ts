import { SQUARES } from '../../shared/businessBoard.js';
import type { Color } from '../../shared/types.js';
import { is3d } from '../look.js';
import { reducedMotion } from './animate.js';
import { landmarkModel } from './landmarks.js';
import { Solid } from './solid.js';
import type { Stage } from './stage.js';

/** The landmarks on the Business board, each on its own plot next to its square, and pictures of them elsewhere. */

export interface Spot {
  /** The middle of its plot, in squares. */
  x: number;
  y: number;
  /** How large the model is: 1 fills a square. */
  size: number;
  /** Which way it looks: its front turned to the left (above 0) or to the right. */
  yaw: number;
}

/**
 * Where each landmark stands: in front of its square, towards the middle. The squares next to a
 * corner would share a plot there, so they and their neighbours move up a little, towards the squares
 * that have no landmark (cards and taxes).
 */
const LEFT: Record<number, number> = { 9: 10.72, 11: 9.5, 12: 8.5, 13: 7.5, 14: 6.5, 15: 5.5, 16: 4.5, 18: 2.86, 19: 1.98 };
const RIGHT: Record<number, number> = { 29: 1.98, 30: 2.84, 31: 3.7, 33: 5.5, 34: 6.5, 35: 7.5, 37: 9.5, 39: 10.72 };
const TOP: Record<number, number> = { 21: 2.36, 23: 3.44, 24: 4.25, 25: 5.06, 26: 5.87, 27: 6.68 };
const BOTTOM: Record<number, number> = { 1: 7.1, 3: 5.5, 5: 3.5, 6: 2.62, 7: 1.76 };
const SMALLER: Record<number, number> = { 21: 0.76, 23: 0.72, 24: 0.72, 25: 0.74, 26: 0.68, 27: 0.72, 1: 0.76, 3: 0.72, 7: 0.74, 9: 0.76, 37: 0.86 };

export const SPOTS: ReadonlyMap<number, Spot> = new Map(
  (
    [
      [LEFT, (at: number) => ({ x: 1.5, y: at, yaw: -24 })],
      [RIGHT, (at: number) => ({ x: 7.5, y: at, yaw: 24 })],
      [TOP, (at: number) => ({ x: at, y: 1.74, yaw: (at - 4.5) * 9 })],
      [BOTTOM, (at: number) => ({ x: at, y: 11.52, yaw: (at - 4.5) * 9 })],
    ] as const
  ).flatMap(([side, spot]) => Object.entries(side).map(([i, at]) => [Number(i), { ...spot(at), size: SMALLER[Number(i)] ?? 0.8 }] as const)),
);

/** The picture round a model that is one square large: this wide, this high above its middle, this far below it. */
const FRAME = { w: 1.5, up: 1.24, down: 0.46 };
/** How high above the ground you look at them from (degrees): lower than the board's own camera, or you'd see roofs only. */
const UP_3D = 36;
const UP_FLAT = 48;

/** Draws a model on a canvas `w` × `h` CSS pixels large. `foot`: how far its middle is from the canvas's bottom edge; `unit`: how large a square is. */
export function paintModel(canvas: HTMLCanvasElement, models: readonly Solid[], o: { w: number; h: number; unit: number; foot: number; yaw: number; up: number; shadow?: number; sharp?: number }): void {
  const k = Math.min(3, (globalThis.devicePixelRatio || 1) * (o.sharp ?? 1));
  const [w, h] = [Math.max(1, Math.round(o.w * k)), Math.max(1, Math.round(o.h * k))];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  // A browser that can't draw shows the board without them.
  const g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, w, h);
  const at = { yaw: o.yaw, up: o.up, ox: w / 2, oy: h - o.foot * k, scale: o.unit * k };
  if (o.shadow) {
    g.fillStyle = 'rgba(4, 20, 12, 0.28)';
    g.beginPath();
    g.ellipse(at.ox + 0.05 * at.scale, at.oy + 0.04 * at.scale, o.shadow * at.scale, o.shadow * at.scale * Math.sin((o.up * Math.PI) / 180), 0, 0, 2 * Math.PI);
    g.fill();
  }
  for (const m of models) m.draw(g, at);
}

/** The player's colour as a number a canvas understands. */
export const inkOf = (color: Color): string => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--${color}`).trim();
  return /^#[0-9a-f]{6}$/i.test(v) ? v : '#64748b';
};

/** The owner's flag, at the front corner of the plot. */
const flags = new Map<string, Solid>();
function flagOf(color: Color, left: boolean): Solid {
  const key = `${color}${left}`;
  let m = flags.get(key);
  if (!m) {
    const [x, y, h, d] = [left ? 0.44 : -0.44, 0.44, 0.74, left ? -1 : 1];
    m = new Solid()
      .turn({ x, y, n: 8, c: '#f8fafc', p: [[0.05, 0], [0.04, 0.04], [0, 0.05]] })
      .line([x, y, 0], [x, y, h], 0.034, '#f8fafc')
      .sheet([[x, y, h], [x + 0.34 * d, y, h - 0.03], [x + 0.27 * d, y, h - 0.13], [x + 0.34 * d, y, h - 0.24], [x, y, h - 0.25]], inkOf(color), { bright: true, bias: 1 });
    flags.set(key, m);
  }
  return m;
}

/** All of them on the board. They are drawn a few at a time, so that a slow phone never waits for them. */
export class SightLayer {
  private els = new Map<number, HTMLCanvasElement>();
  private owners = new Map<number, Color>();
  private queue = new Set<number>();
  private frame: number | null = null;
  private yaw = 0;

  constructor(private layer: HTMLElement, private stage: Stage) {
    // From back to front, for the flat board, where nothing else says which one is in front.
    for (const [i, s] of [...SPOTS].sort((a, b) => a[1].y - b[1].y)) {
      const c = document.createElement('canvas');
      c.className = 'stand sight';
      c.dataset.at = String(i);
      c.setAttribute('aria-hidden', 'true');
      const { cols, rows } = stage.size;
      c.style.cssText = `left:${(((s.x - (FRAME.w * s.size) / 2) / cols) * 100).toFixed(3)}%;top:${(((s.y - FRAME.up * s.size) / rows) * 100).toFixed(3)}%;width:${(((FRAME.w * s.size) / cols) * 100).toFixed(3)}%;height:${((((FRAME.up + FRAME.down) * s.size) / rows) * 100).toFixed(3)}%`;
      this.layer.appendChild(c);
      this.els.set(i, c);
      this.queue.add(i);
    }
    stage.onLayout(() => this.repaint());
    stage.onTurn((yaw) => {
      // Dragging the board round shows them from the side.
      if (Math.abs(yaw - this.yaw) < (yaw === 0 ? 0.01 : 3)) return;
      this.yaw = yaw;
      this.repaint();
    });
    this.repaint();
  }

  /** Whose it is now, and whether it earns anything. */
  mark(square: number, owner: Color | null, pledged: boolean): void {
    const c = this.els.get(square);
    if (!c) return;
    c.classList.toggle('pledged', pledged);
    if ((this.owners.get(square) ?? null) === owner) return;
    if (owner) this.owners.set(square, owner);
    else this.owners.delete(square);
    this.queue.add(square);
    this.next();
  }

  /** The landmark you see at a point of the screen, if there is one: the one in front, and not the empty space round it. */
  hit(x: number, y: number): number | null {
    let found: number | null = null;
    // The last one is the nearest.
    for (const [i, c] of this.els) {
      const r = c.getBoundingClientRect();
      if (!r.width || !c.width || x < r.left || x >= r.right || y < r.top || y >= r.bottom) continue;
      const seen = c.getContext('2d')?.getImageData(Math.floor(((x - r.left) / r.width) * c.width), Math.floor(((y - r.top) / r.height) * c.height), 1, 1).data[3];
      if (seen && seen > 40) found = i;
    }
    return found;
  }

  private repaint(): void {
    for (const i of this.els.keys()) this.queue.add(i);
    this.next();
  }

  private next(): void {
    if (this.frame !== null || !this.queue.size) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      const start = performance.now();
      for (const i of this.queue) {
        this.queue.delete(i);
        this.paint(i);
        if (performance.now() - start > 7) break;
      }
      this.next();
    });
  }

  private paint(i: number): void {
    const s = SPOTS.get(i)!;
    const unit = this.stage.cellPx * s.size;
    if (!unit) return;
    const owner = this.owners.get(i);
    paintModel(this.els.get(i)!, [landmarkModel(i)!, ...(owner ? [flagOf(owner, s.yaw > 0)] : [])], {
      w: unit * FRAME.w,
      h: unit * (FRAME.up + FRAME.down),
      unit,
      foot: unit * FRAME.down,
      yaw: s.yaw + this.yaw,
      up: is3d() ? UP_3D : UP_FLAT,
      sharp: this.stage.zoomed,
    });
  }

  destroy(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.queue.clear();
    this.els.clear();
  }
}

/** A landmark's picture for a card, turning slowly: `spinSights` draws it. */
export const sightHtml = (square: number): string => (SPOTS.has(square) ? `<canvas class="sight-pic" data-sight="${square}" aria-hidden="true"></canvas>` : `<span class="sight-pic">${SQUARES[square].icon}</span>`);

/** Draws the pictures of landmarks in `box`, and keeps them turning for as long as they are on the page. */
export function spinSights(box: Element): void {
  for (const c of box.querySelectorAll<HTMLCanvasElement>('canvas[data-sight]:not([data-on])')) {
    c.dataset.on = '1';
    const model = landmarkModel(Number(c.dataset.sight))!;
    const { high } = model.extent;
    let last = -Infinity;
    const draw = (now: number): void => {
      if (!c.isConnected) return;
      const { clientWidth: w, clientHeight: h } = c;
      // Thirty pictures a second are plenty for something this slow.
      if (w && now - last > 32) {
        last = now;
        const unit = Math.min(w / 1.42, h / (high * 0.91 + 0.66));
        paintModel(c, [model], { w, h, unit, foot: unit * 0.31, yaw: reducedMotion() ? -24 : Math.sin(now / 2600) * 42, up: 24, shadow: 0.62 });
      }
      if (!reducedMotion()) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }
}
