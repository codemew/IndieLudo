import { is3d, onLookChange, theme } from '../look.js';
import { el } from '../ui.js';
import { atTempo, reducedMotion } from './animate.js';

/** How far a 3D board leans back by default, in degrees. */
export const TILT = 36;
/** The camera's distance, in board sizes: further is flatter. */
const DISTANCE = 3.6;
/** How far a drag can turn the board, in degrees. */
const MAX_YAW = 32;
const TILT_RANGE = [12, 58] as const;
/** The board's edge sticks out this far beyond its squares (in squares) on every side; stage.css draws it. */
const RIM = 0.24;
/** The shadow's picture reaches this far beyond the squares. */
const SHADE = 1.7;
/** How thick the board is, in squares: six slices (stage.css `.board-slab`). */
const THICK = 0.54;
/** A finger must move this far (px) before it turns the board instead of tapping it. */
const DRAG_PX = 12;

export interface Fit {
  /** The flat board's size: as big as the space allows without changing its shape. */
  width: number;
  height: number;
  /** In 3D: how much larger or smaller the leaning board is drawn, so that it fills the space. */
  scale: number;
  /** In 3D: how far down it moves (px) to sit in the middle of the space, with what stands on it. */
  shift: number;
  /** The camera's distance in px. */
  distance: number;
}

/** Where the near and far edges of a leaning board land on the screen, from its middle (px), and how wide the near edge is. */
function project(width: number, height: number, tilt: number, distance: number): { near: number; far: number; wide: number } {
  const a = (tilt * Math.PI) / 180;
  const at = (y: number) => distance / (distance - y * Math.sin(a));
  const near = at(height / 2);
  return { near: (height / 2) * Math.cos(a) * near, far: (height / 2) * Math.cos(a) * at(-height / 2), wide: width * near };
}

/**
 * The size of a board of `cols` × `rows` squares in a space of `w` × `h`. Leaning back it looks
 * shorter, so where the height is the limit it can be drawn larger, and where the width is, a little
 * smaller, since its near edge comes towards you. `headroom`: how many squares high the things on
 * its far edge stand.
 */
export function fitBoard(w: number, h: number, cols: number, rows: number, tilt = 0, headroom = 0): Fit {
  const square = Math.max(0, Math.min(w / cols, h / rows));
  const width = Math.floor(square * cols);
  const height = Math.floor(square * rows);
  const distance = Math.max(1, DISTANCE * Math.max(width, height));
  if (!tilt || !width) return { width, height, scale: 1, shift: 0, distance };
  // From the middle of the board: up to the top of what stands at the back, down to the foot of its near edge.
  const under = RIM * Math.cos((tilt * Math.PI) / 180) + THICK * Math.sin((tilt * Math.PI) / 180);
  const reach = (k: number) => {
    const p = project(width * k, height * k, tilt, distance);
    return { up: p.far + Math.max(RIM, headroom) * square * k, down: p.near + under * square * k, wide: p.wide * (1 + (2 * RIM) / cols) };
  };
  let lo = 0.2;
  let hi = 2;
  for (let i = 0; i < 24; i++) {
    const k = (lo + hi) / 2;
    const r = reach(k);
    if (r.wide <= w && r.up + r.down <= h) lo = k;
    else hi = k;
  }
  const r = reach(lo);
  return { width, height, scale: lo, shift: (r.up - r.down) / 2, distance };
}

export interface StageOptions {
  /** The space the board may use; the stage sizes the board to it. */
  wrap: HTMLElement;
  /** Its size in squares. */
  cols: number;
  rows: number;
  /** What is drawn on the board, lying flat on it. */
  html: string;
  /** Its outline, for the thickness of the board: an SVG drawn once per slice (default: a rounded rectangle). */
  outline?: string;
  /** Classes and inline style of the #board element. */
  cls?: string;
  style?: string;
  /** How many squares high the things at the far edge stand (default 1). */
  headroom?: number;
  tilt?: number;
}

/**
 * The table every board game is played on. The board leans back in 3D (CSS transforms, no library),
 * has a thickness, and what stands on it (`.stand`) stays upright and faces you, however it is
 * turned; dragging it looks at it from another side and it springs back. On a phone that chose the
 * flat board, it is the plain board seen from above.
 *
 *   .board          the frame: the board's flat size, never transformed, so the layout is stable
 *     .board-cam    the camera: its distance, and the jolts and zooms
 *       .board-plane  the board itself, leaning
 *     .board-hud    banners and bubbles, always facing you
 */
export class Stage {
  readonly board: HTMLElement;
  readonly cam: HTMLElement;
  readonly plane: HTMLElement;
  /** For banners and bubbles: over the board, not leaning with it. */
  readonly hud: HTMLElement;
  private probe: HTMLElement;
  private fit: Fit = { width: 0, height: 0, scale: 1, shift: 0, distance: 1 };
  private tilt: number;
  private yaw = 0;
  /** How it is drawn now; null before the first time. */
  private shown3d: boolean | null = null;
  private lean: number;
  private spring: number | null = null;
  private off: (() => void)[] = [];
  private resized = new Set<() => void>();

  constructor(private o: StageOptions) {
    this.tilt = this.lean = o.tilt ?? TILT;
    const slab = o.outline ?? '<div class="slab-face"></div>';
    // The shadow and the lower slices of a plain board are small pictures (paintEdge): drawn in full they
    // took more of a phone's graphics memory than the board itself, and parts of it blinked.
    const edge = o.outline
      ? `<div class="board-ground" aria-hidden="true">${slab}</div>${[6, 5, 4, 3, 2, 1].map((i) => `<div class="board-slab" style="--i:${i}" aria-hidden="true">${slab}</div>`).join('')}`
      : `<canvas class="board-shade" aria-hidden="true"></canvas>${[6, 5, 4, 3, 2, 1].map((i) => `<canvas class="board-slab" style="--i:${i}" aria-hidden="true"></canvas>`).join('')}`;
    this.board = el(`
      <div class="board ${o.cls ?? ''}" id="board" style="--bw:${o.cols};--bh:${o.rows};${o.style ?? ''}">
        <div class="board-cam"><div class="board-plane">
          ${edge}
          ${o.html}
          <i class="board-probe" aria-hidden="true"></i>
        </div></div>
        <div class="board-hud"></div>
      </div>`);
    this.cam = this.board.querySelector('.board-cam')!;
    this.plane = this.board.querySelector('.board-plane')!;
    this.hud = this.board.querySelector('.board-hud')!;
    this.probe = this.board.querySelector('.board-probe')!;
    o.wrap.appendChild(this.board);

    // Size the board from its container's content box (never from vh, which jumps with the
    // keyboard). It must keep the board's exact shape: if flex squeezed one side, the drawing would
    // scale to the shorter side and the squares would drift away from the pieces.
    const ro = new ResizeObserver(() => this.layout());
    ro.observe(o.wrap);
    this.off.push(() => ro.disconnect(), onLookChange(() => this.paintLook()));
    this.bindOrbit();
    this.paintLook();
  }

  private paintLook(): void {
    const screen = this.o.wrap.closest<HTMLElement>('.screen');
    const before = screen?.dataset.look;
    if (screen) screen.dataset.look = theme();
    this.paintEdge();
    // Another theme in the middle of a game: the new colours come out of a flash of light.
    if (before && before !== theme() && !reducedMotion()) this.cam.animate([{ filter: 'brightness(2.2) saturate(0.2)' }, { filter: 'brightness(1) saturate(1)' }], { duration: 700, easing: 'ease-out' });
    if (this.shown3d === is3d()) return;
    const swing = this.shown3d === false;
    this.shown3d = is3d();
    this.board.classList.toggle('is-3d', is3d());
    this.board.classList.toggle('is-flat', !is3d());
    this.o.wrap.classList.toggle('wrap-3d', is3d());
    this.stopSpring();
    this.lean = this.tilt;
    this.yaw = 0;
    this.layout();
    // From 2D the board swings up out of the screen.
    if (swing) {
      this.lean = 0;
      this.springBack();
    }
  }

  layout(): void {
    const { wrap, cols, rows } = this.o;
    const cs = getComputedStyle(wrap);
    const w = wrap.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    const h = wrap.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
    this.fit = fitBoard(w, h, cols, rows, is3d() ? this.tilt : 0, this.o.headroom ?? 1);
    const { width, height, distance, shift } = this.fit;
    this.board.style.width = `${width}px`;
    this.board.style.height = `${height}px`;
    this.board.style.setProperty('--cell-px', `${width / cols}px`);
    this.cam.style.perspective = is3d() ? `${distance}px` : '';
    this.cam.style.transform = is3d() ? `translateY(${shift.toFixed(1)}px)` : '';
    this.paintEdge();
    this.pose();
    for (const fn of this.resized) fn();
  }

  /** The shadow under a plain board and the slices of its edge, as pictures no finer than they need to be. */
  private paintEdge(): void {
    const { width, height } = this.fit;
    if (!is3d() || !width) return;
    const cell = width / this.o.cols;
    const key = `${width}x${height}${theme()}`;
    const shade = this.board.querySelector<HTMLCanvasElement>('.board-shade');
    if (!shade || shade.dataset.key === key) return;
    shade.dataset.key = key;
    const round = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.fill();
    };
    /** Sets a picture's size: `out` squares larger than the board on every side, `k` pixels for one of the page's. */
    const open = (c: HTMLCanvasElement, out: number, k: number): CanvasRenderingContext2D | null => {
      c.width = Math.round((width + 2 * out * cell) * k);
      c.height = Math.round((height + 2 * out * cell) * k);
      return c.getContext('2d');
    };
    const css = getComputedStyle(this.board);
    const side = css.getPropertyValue('--slab-side').trim() || '#a57c47';
    // The top one is lit, from the upper left corner to the lower right one.
    const lit = css.getPropertyValue('--slab-top').match(/#[0-9a-f]{6}/gi) ?? [side];
    const slices = [...this.board.querySelectorAll<HTMLCanvasElement>('canvas.board-slab')];
    for (const c of slices) {
      const top = c === slices.at(-1);
      const k = top ? 2 : 1.25;
      const g = open(c, RIM, k);
      if (!g) return;
      if (top) {
        const light = g.createLinearGradient(0, 0, c.width, c.height);
        lit.forEach((v, i) => light.addColorStop(lit.length > 1 ? i / (lit.length - 1) : 0, v));
        // A thin bright line along its edge.
        g.fillStyle = 'rgba(255, 255, 255, 0.55)';
        round(g, 0, 0, c.width, c.height, 0.6 * cell * k);
        g.fillStyle = light;
        round(g, k, k, c.width - 2 * k, c.height - 2 * k, 0.6 * cell * k - k);
      } else {
        g.fillStyle = side;
        round(g, 0, 0, c.width, c.height, 0.6 * cell * k);
      }
    }
    // Soft by itself: a live blur would be worked out again for every frame while the board moves.
    const k = 0.25;
    const g = open(shade, SHADE, k);
    if (!g) return;
    const [w, h] = [shade.width, shade.height];
    const off = (SHADE - RIM) * cell * k;
    g.fillStyle = '#000';
    g.shadowColor = 'rgba(0, 0, 0, 0.55)';
    g.shadowBlur = 1.15 * cell * k;
    g.shadowOffsetX = 2 * w;
    round(g, off - 2 * w, off, w - 2 * off, h - 2 * off, 0.6 * cell * k);
  }

  /** The board's size in squares. */
  get size(): { cols: number; rows: number } {
    return { cols: this.o.cols, rows: this.o.rows };
  }

  /** How large a square is on the flat board (px), and how much larger the leaning board is drawn. */
  get cellPx(): number {
    return this.fit.width / this.o.cols;
  }
  get zoomed(): number {
    return is3d() ? this.fit.scale : 1;
  }

  /** Called whenever the board changes size or is turned back. */
  onLayout(fn: () => void): void {
    this.resized.add(fn);
  }

  private pose(): void {
    const s = this.plane.style;
    if (!is3d()) {
      s.transform = '';
      return;
    }
    s.setProperty('--tilt', `${this.lean.toFixed(2)}deg`);
    s.setProperty('--yaw', `${this.yaw.toFixed(2)}deg`);
    const k = this.fit.scale.toFixed(4);
    s.transform = `scale3d(${k}, ${k}, ${k}) rotateX(${this.lean.toFixed(2)}deg) rotateZ(${this.yaw.toFixed(2)}deg)`;
  }

  /** Where a square (or a box of squares) is on the screen now, whichever way the board leans. */
  rect(x: number, y: number, w = 1, h = 1): DOMRect {
    const s = this.probe.style;
    s.left = `${(x / this.o.cols) * 100}%`;
    s.top = `${(y / this.o.rows) * 100}%`;
    s.width = `${(w / this.o.cols) * 100}%`;
    s.height = `${(h / this.o.rows) * 100}%`;
    return this.probe.getBoundingClientRect();
  }

  // ---------- looking round it ----------

  private bindOrbit(): void {
    const { wrap } = this.o;
    let from: { id: number; x: number; y: number; yaw: number; lean: number } | null = null;
    let turning = false;
    const down = (e: PointerEvent) => {
      if (!is3d() || from || (e.target as Element).closest('.home-hold, .stack-bubble, .no-orbit')) return;
      from = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: this.yaw, lean: this.lean };
      turning = false;
    };
    const move = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      if (!turning) {
        if (Math.hypot(dx, dy) < DRAG_PX) return;
        turning = true;
        this.stopSpring();
        this.board.classList.add('orbiting');
      }
      this.yaw = Math.max(-MAX_YAW, Math.min(MAX_YAW, from.yaw - dx * 0.16));
      this.lean = Math.max(TILT_RANGE[0], Math.min(TILT_RANGE[1], from.lean + dy * 0.14));
      this.pose();
    };
    const up = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.id) return;
      from = null;
      if (!turning) return;
      turning = false;
      this.board.classList.remove('orbiting');
      // The drag was not a tap: the click that follows it must not move a piece.
      const swallow = (c: Event) => {
        c.stopPropagation();
        c.preventDefault();
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 60);
      this.springBack();
    };
    wrap.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    this.off.push(() => {
      wrap.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    });
  }

  /** Let go: the board swings back to where it was, a little past it, and settles. */
  private springBack(): void {
    if (reducedMotion()) {
      this.yaw = 0;
      this.lean = this.tilt;
      return this.pose();
    }
    let vy = 0;
    let vl = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      vy += (-70 * this.yaw - 10 * vy) * dt;
      vl += (-70 * (this.lean - this.tilt) - 10 * vl) * dt;
      this.yaw += vy * dt;
      this.lean += vl * dt;
      const still = Math.abs(this.yaw) < 0.05 && Math.abs(this.lean - this.tilt) < 0.05 && Math.abs(vy) < 0.3 && Math.abs(vl) < 0.3;
      if (still) {
        this.yaw = 0;
        this.lean = this.tilt;
      }
      this.pose();
      this.spring = still ? null : requestAnimationFrame(step);
    };
    this.spring = requestAnimationFrame(step);
  }

  private stopSpring(): void {
    if (this.spring !== null) cancelAnimationFrame(this.spring);
    this.spring = null;
  }

  // ---------- the camera ----------

  /** A short jolt through the whole board, `px` deep. */
  jolt(px: number, ms = 260): void {
    if (reducedMotion()) return;
    this.cam.animate([{ translate: '0 0' }, { translate: `0 ${px}px` }, { translate: `0 ${-px * 0.6}px` }, { translate: `0 ${px * 0.25}px` }, { translate: '0 0' }], { duration: atTempo(ms) });
  }

  /** The camera leans in on a square for a moment: something happened there. */
  zoom(x: number, y: number, by = 1.14, ms = 900): void {
    if (reducedMotion() || !is3d()) return;
    const at = this.rect(x, y);
    const box = this.cam.getBoundingClientRect();
    if (!box.width) return;
    this.cam.style.transformOrigin = `${(at.left + at.width / 2 - box.left).toFixed(0)}px ${(at.top + at.height / 2 - box.top).toFixed(0)}px`;
    this.cam.animate([{ scale: 1 }, { scale: by, offset: 0.28, easing: 'ease-in-out' }, { scale: by, offset: 0.55, easing: 'ease-in-out' }, { scale: 1 }], { duration: atTempo(ms), easing: 'cubic-bezier(.2,.8,.3,1)' });
  }

  destroy(): void {
    this.stopSpring();
    for (const fn of this.off) fn();
  }
}
