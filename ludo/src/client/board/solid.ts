/**
 * Small solid models, drawn on a canvas: landmarks and vehicles made of boxes and turned shapes, lit
 * from one side, seen from any side. Each part is drawn from back to front, so there is no need for
 * WebGL, a library or picture files, and a model is just a list of numbers.
 *
 * A model stands on the ground at the origin. x goes to the right, y towards you, z up; one unit is
 * one square of the board.
 */

export type V3 = readonly [x: number, y: number, z: number];
type Rgb = readonly [number, number, number];

/** Something drawn on a flat face: its middle from the face's middle, its foot from the face's foot, its size, its colour, its shape. */
export type Deco = readonly [u: number, v: number, w: number, h: number, color: string, shape?: 'arch' | 'point' | 'round'];

interface Face {
  p: V3[];
  c: Rgb;
  /** Not shaded: light, glass, water. */
  bright?: boolean;
  /** Seen from both sides. */
  thin?: boolean;
  /** Lies on the face before it, and goes with it. */
  on?: Face[];
}
interface Part {
  faces: Face[];
  /** Its middle: decides what covers what. */
  mid: V3;
  /** Draws it earlier (below 0) or later than its place says. */
  bias: number;
}
interface Line {
  a: V3;
  b: V3;
  width: number;
  c: Rgb;
}

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;

export interface BoxShape {
  /** Its middle, and the height of its foot. */
  x?: number;
  y?: number;
  z?: number;
  w: number;
  d: number;
  h: number;
  c: string;
  top?: string;
  /** What is on the front (and the back), and on the two sides. */
  front?: readonly Deco[];
  side?: readonly Deco[];
  /** Narrower at the top by this much on every side. */
  taper?: number;
  bias?: number;
}
export interface TurnShape {
  x?: number;
  y?: number;
  z?: number;
  /** The outline, from the foot up: how far from the middle, how high. */
  p: readonly (readonly [r: number, z: number])[];
  /** How many sides (more is rounder). */
  n?: number;
  c: string;
  /** Every other side in this colour: ribs, flutes, stripes. */
  c2?: string;
  /** Colours of the rings from the foot up, instead of `c`. */
  rings?: readonly string[];
  bright?: boolean;
  bias?: number;
}

export class Solid {
  private parts: Part[] = [];
  private lines: Line[] = [];

  /** Puts everything `build` makes somewhere else, larger or smaller, or turned round (degrees). */
  at(x: number, y: number, z: number, build: (m: Solid) => void, scale = 1, turn = 0): this {
    const m = new Solid();
    build(m);
    const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
    const go = ([a, b, h]: V3): V3 => [x + (a * c - b * s) * scale, y + (a * s + b * c) * scale, z + h * scale];
    const face = (f: Face): Face => ({ ...f, p: f.p.map(go), ...(f.on && { on: f.on.map(face) }) });
    for (const p of m.parts) this.parts.push({ faces: p.faces.map(face), mid: go(p.mid), bias: p.bias });
    for (const l of m.lines) this.lines.push({ ...l, a: go(l.a), b: go(l.b), width: l.width * scale });
    return this;
  }

  box(o: BoxShape): this {
    const { x = 0, y = 0, z = 0, w, d, h, taper: t = 0 } = o;
    const c = rgb(o.c);
    const [x0, x1, y0, y1, z1] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + h];
    const face = (p: V3[], deco: readonly Deco[] | undefined, foot: V3, along: V3, up: V3, out: V3): Face => ({ p, c, ...(deco && { on: deco.map((k) => this.deco(k, foot, along, up, out)) }) });
    // Along each wall from its foot's middle; a wall that leans in leans its windows, too.
    const lean = t / h;
    this.parts.push({
      mid: [x, y, z + h / 2],
      bias: o.bias ?? 0,
      faces: [
        face([[x0, y1, z], [x1, y1, z], [x1 - t, y1 - t, z1], [x0 + t, y1 - t, z1]], o.front, [x, y1, z], [1, 0, 0], [0, -lean, 1], [0, 1, 0]),
        face([[x1, y0, z], [x0, y0, z], [x0 + t, y0 + t, z1], [x1 - t, y0 + t, z1]], o.front, [x, y0, z], [-1, 0, 0], [0, lean, 1], [0, -1, 0]),
        face([[x1, y1, z], [x1, y0, z], [x1 - t, y0 + t, z1], [x1 - t, y1 - t, z1]], o.side, [x1, y, z], [0, -1, 0], [-lean, 0, 1], [1, 0, 0]),
        face([[x0, y0, z], [x0, y1, z], [x0 + t, y1 - t, z1], [x0 + t, y0 + t, z1]], o.side, [x0, y, z], [0, 1, 0], [lean, 0, 1], [-1, 0, 0]),
        { p: [[x0 + t, y1 - t, z1], [x1 - t, y1 - t, z1], [x1 - t, y0 + t, z1], [x0 + t, y0 + t, z1]], c: rgb(o.top ?? o.c) },
      ],
    });
    return this;
  }

  private deco([u, v, w, h, color, shape]: Deco, foot: V3, along: V3, up: V3, out: V3): Face {
    const outline: [number, number][] = [[-w / 2, 0], [w / 2, 0]];
    if (shape === 'round') {
      outline.length = 0;
      for (let i = 0; i < 12; i++) outline.push([(Math.cos((i / 6) * Math.PI) * w) / 2, h / 2 + (Math.sin((i / 6) * Math.PI) * h) / 2]);
    } else if (shape) {
      // A round arch, or one with a point: straight up to the spring, then in.
      const spring = Math.max(0, h - w * (shape === 'arch' ? 0.5 : 0.72));
      for (let i = 0; i <= 6; i++) {
        const k = i / 6;
        const across = shape === 'arch' ? Math.cos(k * Math.PI) : 1 - 2 * k;
        const rise = shape === 'arch' ? Math.sin(k * Math.PI) : 1 - Math.abs(across) ** 1.8;
        outline.push([(across * w) / 2, spring + rise * (h - spring)]);
      }
    } else outline.push([w / 2, h], [-w / 2, h]);
    const at = ([a, b]: [number, number]): V3 => [0, 1, 2].map((i) => foot[i] + along[i] * (u + a) + up[i] * (v + b) + out[i] * 0.002) as unknown as V3;
    return { p: outline.map(at), c: rgb(color) };
  }

  /** A shape turned on a lathe: towers, domes, cones, wheels lying down. */
  turn(o: TurnShape): this {
    const { x = 0, y = 0, z = 0, n = 14 } = o;
    const c = rgb(o.c);
    const other = o.c2 ? rgb(o.c2) : c;
    const at = (r: number, k: number, h: number): V3 => [x + r * Math.sin((k / n) * 2 * Math.PI), y + r * Math.cos((k / n) * 2 * Math.PI), z + h];
    const faces: Face[] = [];
    for (let j = 0; j + 1 < o.p.length; j++) {
      const [[r0, h0], [r1, h1]] = [o.p[j], o.p[j + 1]];
      const ring = o.rings ? rgb(o.rings[j] ?? o.c) : null;
      for (let k = 0; k < n; k++) {
        const p = [at(r0, k, h0), at(r0, k + 1, h0), at(r1, k + 1, h1), at(r1, k, h1)];
        faces.push({ p: r0 < 1e-6 ? p.slice(1) : r1 < 1e-6 ? p.slice(0, 3) : p, c: ring ?? (k % 2 ? other : c), ...(o.bright && { bright: true }) });
      }
    }
    const [r, h] = o.p.at(-1)!;
    if (r > 1e-6) faces.push({ p: Array.from({ length: n }, (_, k) => at(r, k, h)), c, ...(o.bright && { bright: true }) });
    const low = o.p[0][1];
    this.parts.push({ faces, mid: [x, y, z + (low + h) / 2], bias: o.bias ?? 0 });
    return this;
  }

  /** A pitched roof; its ridge goes from left to right, or (`deep`) from you away. */
  roof(o: { x?: number; y?: number; z: number; w: number; d: number; h: number; c: string; gable?: string; deep?: boolean; bias?: number }): this {
    const { x = 0, y = 0, z, w, d, h } = o;
    const [x0, x1, y0, y1] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2];
    const [a, b]: [V3, V3] = o.deep ? [[x, y1, z + h], [x, y0, z + h]] : [[x0, y, z + h], [x1, y, z + h]];
    const c = rgb(o.c);
    const g = rgb(o.gable ?? o.c);
    const faces: Face[] = o.deep
      ? [{ p: [[x1, y1, z], [x1, y0, z], b, a], c }, { p: [[x0, y0, z], [x0, y1, z], a, b], c }, { p: [[x0, y1, z], [x1, y1, z], a], c: g }, { p: [[x1, y0, z], [x0, y0, z], b], c: g }]
      : [{ p: [[x0, y1, z], [x1, y1, z], b, a], c }, { p: [[x1, y0, z], [x0, y0, z], a, b], c }, { p: [[x1, y1, z], [x1, y0, z], b], c: g }, { p: [[x0, y0, z], [x0, y1, z], a], c: g }];
    this.parts.push({ faces, mid: [x, y, z + h / 3], bias: o.bias ?? 0 });
    return this;
  }

  /** A wheel standing up, its axle from left to right (or, `along`, towards you). */
  wheel(x: number, y: number, z: number, r: number, thick: number, c = '#1f2430', hub = '#cbd5e1', along = false): this {
    const n = 12;
    const at = (k: number, side: number, q = r): V3 => {
      const [a, b] = [Math.cos((k / n) * 2 * Math.PI) * q, Math.sin((k / n) * 2 * Math.PI) * q];
      return along ? [x + a, y + side, z + b] : [x + side, y + a, z + b];
    };
    const faces: Face[] = [];
    for (let k = 0; k < n; k++) faces.push({ p: [at(k, -thick / 2), at(k + 1, -thick / 2), at(k + 1, thick / 2), at(k, thick / 2)], c: rgb(c), thin: true });
    for (const s of [-1, 1]) faces.push({ p: Array.from({ length: n }, (_, k) => at(k, (s * thick) / 2)), c: rgb(c), thin: true, on: [{ p: Array.from({ length: n }, (_, k) => at(k, s * (thick / 2 + 0.002), r * 0.45)), c: rgb(hub), thin: true }] });
    this.parts.push({ faces, mid: [x, y, z], bias: 0 });
    return this;
  }

  /** A sheet of anything: cloth, a net, water, a sail. */
  sheet(p: V3[], c: string, opts: { bright?: boolean; bias?: number } = {}): this {
    const mid = [0, 1, 2].map((i) => p.reduce((n, q) => n + q[i], 0) / p.length) as unknown as V3;
    this.parts.push({ faces: [{ p, c: rgb(c), thin: true, ...(opts.bright && { bright: true }) }], mid, bias: opts.bias ?? 0 });
    return this;
  }

  line(a: V3, b: V3, width: number, c: string): this {
    this.lines.push({ a, b, width, c: rgb(c) });
    return this;
  }

  /** How many faces there are (for the tests: a phone draws them all at once). */
  get size(): number {
    return this.parts.reduce((n, p) => n + p.faces.reduce((k, f) => k + 1 + (f.on?.length ?? 0), 0), 0) + this.lines.length;
  }

  /** The highest point, and how far it reaches from the middle. */
  get extent(): { high: number; wide: number } {
    let high = 0;
    let wide = 0;
    for (const { faces } of this.parts) for (const f of faces) for (const [x, y, z] of f.p) [high, wide] = [Math.max(high, z), Math.max(wide, Math.hypot(x, y))];
    for (const l of this.lines) for (const [x, y, z] of [l.a, l.b]) [high, wide] = [Math.max(high, z), Math.max(wide, Math.hypot(x, y))];
    return { high, wide };
  }

  /**
   * Draws it, seen from `yaw` (degrees; the model turns to the left as it grows) and from `up` degrees
   * above the ground. `ox`,`oy`: where its foot is on the canvas; `scale`: pixels for one square.
   */
  draw(g: CanvasRenderingContext2D, o: { yaw: number; up: number; ox: number; oy: number; scale: number }): void {
    const [sy, cy] = [Math.sin((o.yaw * Math.PI) / 180), Math.cos((o.yaw * Math.PI) / 180)];
    const [su, cu] = [Math.sin((o.up * Math.PI) / 180), Math.cos((o.up * Math.PI) / 180)];
    /** Turned towards you: right, near, up. */
    const turned = ([x, y, z]: V3): V3 => [x * cy - y * sy, x * sy + y * cy, z];
    const flat = ([x, y, z]: V3): [number, number] => [o.ox + x * o.scale, o.oy + (y * su - z * cu) * o.scale];
    const near = ([, y, z]: V3): number => y * cu + z * su;
    type Shape = { depth: number; paint: () => void };
    const all: Shape[] = [];
    g.lineJoin = 'round';

    const fill = (f: Face, light?: number): void => {
      const p = f.p.map(turned);
      const [a, b] = [0, 1, 2].map((i) => p[1][i] - p[0][i]).reduce<[number[], number[]]>((acc, v, i) => ((acc[0][i] = v), (acc[1][i] = p[p.length - 1][i] - p[0][i]), acc), [[], []]);
      const nx = a[2] * b[1] - a[1] * b[2];
      const ny = a[0] * b[2] - a[2] * b[0];
      const nz = a[1] * b[0] - a[0] * b[1];
      const len = Math.hypot(nx, ny, nz) || 1;
      // Its outside looks away from you: nothing to see. (A sheet has no inside.)
      const facing = (ny * cu + nz * su) / len;
      if (facing <= 0.001 && !f.thin) return;
      const s = f.thin && facing < 0 ? -1 : 1;
      // The sun stands high on the left, behind you.
      const sun = Math.max(0, (s * (nx * -0.5 + ny * 0.5 + nz * 0.71)) / len);
      const k = light ?? (f.bright ? 1.06 : 0.5 + 0.62 * sun);
      // Shade is a little blue, light a little warm.
      const mixed = f.c.map((v, i) => Math.round(Math.min(255, v * k + (k < 0.75 ? [0, 3, 12][i] : k > 1 ? [6, 4, 0][i] : 0))));
      const css = `rgb(${mixed.join()})`;
      g.beginPath();
      p.forEach((q, i) => {
        const [x, y] = flat(q);
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      });
      g.closePath();
      g.fillStyle = css;
      g.fill();
      // Neighbours meet without a hair of light between them.
      g.strokeStyle = css;
      g.lineWidth = 0.7;
      g.stroke();
      for (const d of f.on ?? []) fill(d, k);
    };

    for (const part of this.parts) {
      const faces = part.faces.map((f) => ({ f, depth: near(turned([0, 1, 2].map((i) => f.p.reduce((n, q) => n + q[i], 0) / f.p.length) as unknown as V3)) })).sort((a, b) => a.depth - b.depth);
      all.push({ depth: near(turned(part.mid)) + part.bias, paint: () => faces.forEach(({ f }) => fill(f)) });
    }
    for (const l of this.lines) {
      const [a, b] = [turned(l.a), turned(l.b)];
      all.push({
        depth: (near(a) + near(b)) / 2 + 0.01,
        paint: () => {
          g.beginPath();
          g.moveTo(...flat(a));
          g.lineTo(...flat(b));
          g.lineCap = 'round';
          g.lineWidth = Math.max(0.8, l.width * o.scale);
          g.strokeStyle = `rgb(${l.c.join()})`;
          g.stroke();
        },
      });
    }
    all.sort((a, b) => a.depth - b.depth).forEach((s) => s.paint());
  }
}
