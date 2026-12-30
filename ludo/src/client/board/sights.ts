import { SQUARES } from '../../shared/businessBoard.js';
import type { Color } from '../../shared/types.js';
import { is3d } from '../look.js';
import { atTempo, reducedMotion } from './animate.js';
import { landmarkModel } from './landmarks.js';
import { Solid } from './solid.js';
import { renderModels, slow3d } from './render3d.js';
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
const SMALLER: Record<number, number> = { 21: 0.7, 23: 0.72, 24: 0.72, 25: 0.7, 26: 0.68, 27: 0.72, 1: 0.76, 3: 0.66, 7: 0.74, 9: 0.76, 37: 0.86 };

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

/** The picture round a model: this wide, this high above its middle, this far below it, for one that is one square large. */
interface Frame {
  w: number;
  up: number;
  down: number;
}
const FRAME: Frame = { w: 1.5, up: 1.24, down: 0.5 };
/** How high above the ground you look at them from (degrees), in 3D and on the flat board: lower than the board's own camera, or you'd see roofs only. */
const UP = [36, 48] as const;

/** Something that stands on the board. */
export interface Sprite extends Spot {
  /** What it is made of now. */
  models: () => readonly Solid[];
  frame?: Frame;
  up?: readonly [solid: number, flat: number];
  /** Tapping it is tapping this square. */
  square?: number;
  /** For the page: what is built where. */
  data?: Record<string, string>;
}

/** No picture has more pixels than this. */
const LARGEST = 360_000;

/** Draws a model on a canvas `w` × `h` CSS pixels large. `foot`: how far its middle is from the canvas's bottom edge; `unit`: how large a square is. */
export function paintModel(canvas: HTMLCanvasElement, models: readonly Solid[], o: { w: number; h: number; unit: number; foot: number; yaw: number; up: number; sharp?: number; plain?: boolean }): void {
  // Finer than the screen: the leaning board shows it turned and a little smaller, and its edges stay smooth.
  const k = Math.min(3, (globalThis.devicePixelRatio || 1) * (o.sharp ?? 1) * (slow3d() ? 1 : 1.35), Math.sqrt(LARGEST / Math.max(1, o.w * o.h)));
  const [w, h] = [Math.max(1, Math.round(o.w * k)), Math.max(1, Math.round(o.h * k))];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  // A browser that can't draw shows the board without them.
  const g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, w, h);
  const at = { yaw: o.yaw, up: o.up, ox: w / 2, oy: h - o.foot * k };
  if (!o.plain && renderModels(g, models, { ...at, w, h, unit: o.unit * k })) return;
  // Without WebGL (or for now): the plain faces, on a soft round shadow.
  const scale = o.unit * k;
  const wide = Math.min(0.6, (w / scale) * 0.4, Math.max(...models.map((m) => m.extent.wide)) * 0.9);
  g.fillStyle = 'rgba(4, 20, 12, 0.22)';
  g.beginPath();
  g.ellipse(at.ox + 0.05 * scale, at.oy + 0.03 * scale, wide * scale, wide * scale * Math.sin((o.up * Math.PI) / 180), 0, 0, 2 * Math.PI);
  g.fill();
  for (const m of models) m.draw(g, { ...at, scale });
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

/**
 * Everything that stands on the board and doesn't move by itself. They are drawn a few at a time, so
 * that a slow phone never waits for them, and only when they change: turning the board turns the
 * finished pictures towards you. (Drawn anew at every angle, they changed one after the other: it flickered.)
 */
export class SightLayer {
  private all = new Map<string, { el: HTMLCanvasElement; s: Sprite }>();
  private owners = new Map<number, Color>();
  private queue = new Set<string>();
  /** Without a graphics card everything is drawn plainly first, so that nothing is missing, and finely after that: these have had their turn. */
  private sketched = new Set<string>();
  private frame: number | null = null;

  constructor(private layer: HTMLElement, private stage: Stage) {
    for (const [i, s] of SPOTS) {
      this.put(`sight${i}`, {
        ...s,
        square: i,
        models: () => {
          const owner = this.owners.get(i);
          return [landmarkModel(i)!, ...(owner ? [flagOf(owner, s.yaw > 0)] : [])];
        },
      });
    }
    stage.onLayout(() => this.repaint());
  }

  /** Puts something on the board, or changes what is there under this name. */
  put(key: string, s: Sprite): void {
    const old = this.all.get(key);
    let el = old?.el;
    // The same as before: nothing to draw.
    if (old && old.s.x === s.x && old.s.y === s.y && old.s.size === s.size && old.s.yaw === s.yaw && old.s.models()[0] === s.models()[0]) return;
    if (!el) {
      el = document.createElement('canvas');
      el.className = 'stand sight';
      el.setAttribute('aria-hidden', 'true');
      if (s.square !== undefined) el.dataset.at = String(s.square);
      // From back to front, for the flat board, where nothing else says which one is in front.
      const before = [...this.all.values()].filter((x) => x.s.y > s.y).sort((a, b) => a.s.y - b.s.y)[0];
      this.layer.insertBefore(el, before?.el ?? null);
    }
    const { cols, rows } = this.stage.size;
    const f = s.frame ?? FRAME;
    const pc = (n: number, of: number) => `${((n / of) * 100).toFixed(3)}%`;
    el.style.cssText = `left:${pc(s.x - (f.w * s.size) / 2, cols)};top:${pc(s.y - f.up * s.size, rows)};width:${pc(f.w * s.size, cols)};height:${pc((f.up + f.down) * s.size, rows)}`;
    Object.assign(el.dataset, s.data);
    this.all.set(key, { el, s });
    this.queue.add(key);
    this.next();
  }

  drop(key: string): void {
    this.all.get(key)?.el.remove();
    this.all.delete(key);
    this.queue.delete(key);
  }

  /** It has just been built: it drops onto the board. */
  rise(key: string): void {
    const el = this.all.get(key)?.el;
    if (!el || reducedMotion()) return;
    el.animate([{ translate: '0 -260%', scale: 0.4, opacity: 0 }, { translate: '0 0', scale: 1, opacity: 1, offset: 0.6, easing: 'ease-out' }, { scale: '1.12 0.82', offset: 0.74 }, { scale: 1 }], { duration: atTempo(620), easing: 'cubic-bezier(.5,0,.9,.6)' });
  }

  /** Whose a square is now, and whether it earns anything. */
  mark(square: number, owner: Color | null, pledged: boolean): void {
    const key = `sight${square}`;
    this.all.get(key)?.el.classList.toggle('pledged', pledged);
    if ((this.owners.get(square) ?? null) === owner) return;
    if (owner) this.owners.set(square, owner);
    else this.owners.delete(square);
    this.queue.add(key);
    this.next();
  }

  /** The landmark you see at a point of the screen, if there is one: the one in front, and not the empty space round it. */
  hit(x: number, y: number): number | null {
    let found: { square: number; y: number } | null = null;
    for (const { el, s } of this.all.values()) {
      if (s.square === undefined || (found && found.y > s.y)) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !el.width || x < r.left || x >= r.right || y < r.top || y >= r.bottom) continue;
      const seen = el.getContext('2d')?.getImageData(Math.floor(((x - r.left) / r.width) * el.width), Math.floor(((y - r.top) / r.height) * el.height), 1, 1).data[3];
      // Its shadow is not enough.
      if (seen && seen > 150) found = { square: s.square, y: s.y };
    }
    return found?.square ?? null;
  }

  private repaint(): void {
    this.sketched.clear();
    for (const key of this.all.keys()) this.queue.add(key);
    this.next();
  }

  private next(): void {
    if (this.frame !== null || !this.queue.size) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      const start = performance.now();
      for (const key of this.queue) {
        this.queue.delete(key);
        const sketch = slow3d() && !this.sketched.has(key);
        this.paint(key, sketch);
        if (sketch) {
          this.sketched.add(key);
          this.queue.add(key);
        }
        if (performance.now() - start > 7) break;
      }
      this.next();
    });
  }

  private paint(key: string, plain: boolean): void {
    const { el, s } = this.all.get(key)!;
    const unit = this.stage.cellPx * s.size;
    if (!unit) return;
    const f = s.frame ?? FRAME;
    paintModel(el, s.models(), { w: unit * f.w, h: unit * (f.up + f.down), unit, foot: unit * f.down, yaw: s.yaw, up: (s.up ?? UP)[is3d() ? 0 : 1], sharp: this.stage.zoomed, plain });
  }

  destroy(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.queue.clear();
    this.all.clear();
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
      // In a bot battle there is no time to look at it from all sides.
      const still = reducedMotion() || slow3d() || atTempo(1) < 1;
      // Thirty pictures a second are plenty for something this slow.
      if (w && now - last > 32) {
        last = now;
        const unit = Math.min(w / 1.42, h / (high * 0.91 + 0.66));
        paintModel(c, [model], { w, h, unit, foot: unit * 0.31, yaw: still ? -24 : Math.sin(now / 2600) * 42, up: 24 });
      }
      if (!still || !w) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }
}
