/**
 * Small solid models: landmarks, buildings and vehicles made of boxes and turned shapes, without a
 * library or picture files: a model is just a list of numbers. There are two ways to draw one:
 * `mesh` gives fine triangles, with rounded edges and smooth curves, for the graphics card
 * (render3d.ts); `draw` paints its plain faces on a canvas from back to front, for a browser without
 * WebGL.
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
/** A flat piece of the fine drawing: its corners, and which way the surface looks at each of them. */
interface Fine {
  p: V3[];
  n: V3[];
  c: Rgb;
  bright?: boolean;
  thin?: boolean;
}
interface Part {
  faces: Face[];
  /** The same with rounded edges and smooth curves; made when it is asked for. */
  fine: () => Fine[];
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
  /** Lying down: its axis goes to the right, or towards you, instead of up. */
  axis?: 'x' | 'y';
  /** Keeps its edges: a pyramid, a cut stone, a mountain. (So do shapes with fewer than six sides.) */
  hard?: boolean;
}

// ---- making the fine drawing ----

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Which way a face looks: out of the model. */
function outward(p: readonly V3[]): V3 {
  const [a, b] = [sub(p[1], p[0]), sub(p[p.length - 1], p[0])];
  return unit([a[2] * b[1] - a[1] * b[2], a[0] * b[2] - a[2] * b[0], a[1] * b[0] - a[0] * b[1]]);
}
const flat = (f: Face, off = 0): Fine => {
  const n = outward(f.p);
  return { p: off ? f.p.map((q) => add(q, n, off)) : f.p, n: f.p.map(() => n), c: f.c, ...(f.bright && { bright: true }), ...(f.thin && { thin: true }) };
};
/** What lies on a face, each a hair above the one before it. */
const laid = (f: Face): Fine[] => (f.on ?? []).map((d, i) => flat(d, 0.0008 + i * 0.0016));

/** How much of an edge is rounded off, in squares. */
const EDGE = 0.013;

/**
 * Flat faces that meet at edges, with the edges and corners rounded: every face shrinks a little, and
 * narrow strips that turn from one face's direction to the next one's close the gaps.
 */
function rounded(faces: readonly Face[], edge: number): Fine[] {
  const key = (q: V3) => q.map((v) => Math.round(v * 1e5)).join();
  const out: Fine[] = [];
  const edges = new Map<string, { a: V3; b: V3; n: V3; c: Rgb }>();
  const corners = new Map<string, { p: V3; n: V3; c: Rgb }[]>();
  for (const f of faces) {
    const n = outward(f.p);
    const k = f.p.length;
    const inner = f.p.map((v, i): V3 => {
      const [to, from] = [sub(f.p[(i + 1) % k], v), sub(f.p[(i + k - 1) % k], v)];
      const [u, w] = [unit(to), unit(from)];
      const sin = Math.sqrt(Math.max(0.05, 1 - (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) ** 2));
      const by = Math.min(edge / sin, len(to) * 0.4, len(from) * 0.4);
      return add(add(v, u, by), w, by);
    });
    out.push({ p: inner, n: inner.map(() => n), c: f.c }, ...laid(f));
    inner.forEach((q, i) => {
      const j = (i + 1) % k;
      const here = key(f.p[i]);
      corners.set(here, [...(corners.get(here) ?? []), { p: q, n, c: f.c }]);
      const [e, back] = [`${here}|${key(f.p[j])}`, `${key(f.p[j])}|${here}`];
      const other = edges.get(back);
      if (other) out.push({ p: [q, inner[j], other.a, other.b], n: [n, n, other.n, other.n], c: f.c });
      else edges.set(e, { a: q, b: inner[j], n, c: f.c });
    });
  }
  for (const c of corners.values()) if (c.length === 3) out.push({ p: c.map((x) => x.p), n: c.map((x) => x.n), c: c[0].c });
  return out;
}

/** Below this angle (radians) between two pieces of an outline, they are one curve. */
const CURVE = 0.75;

/** An outline turned round the z axis: curved where the outline is, round all the way. */
function lathe(o: TurnShape, n: number): Fine[] {
  const { p } = o;
  const round = !o.hard && n >= 6;
  const widest = Math.max(...p.map(([r]) => r));
  const around = round ? Math.max(1, Math.round((8 + Math.min(28, widest * 90)) / n)) * n : n;
  const fine = widest < 0.06 ? 2 : 4;
  const c = rgb(o.c);
  const other = o.c2 ? rgb(o.c2) : c;
  const dir = (j: number): [number, number, number] => {
    const [dr, dz] = [p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1]];
    const l = Math.hypot(dr, dz) || 1e-9;
    return [dr / l, dz / l, l];
  };
  /** The way the outline goes at its corner `i`, if it goes on smoothly there. */
  const flow = (i: number): [number, number] | null => {
    if (!round || i === 0 || i === p.length - 1) return null;
    const [a, b] = [dir(i - 1), dir(i)];
    if (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))) > CURVE) return null;
    const t = [a[0] * b[2] + b[0] * a[2], a[1] * b[2] + b[1] * a[2]];
    const l = Math.hypot(t[0], t[1]) || 1;
    return [t[0] / l, t[1] / l];
  };
  const out: Fine[] = [];
  const at = (r: number, h: number, a: number): V3 => [r * Math.sin(a), r * Math.cos(a), h];
  const looks = (tr: number, tz: number, a: number): V3 => unit([tz * Math.sin(a), tz * Math.cos(a), -tr]);
  for (let j = 0; j + 1 < p.length; j++) {
    const [dr, dz, l] = dir(j);
    if (l < 1e-6) continue;
    const [t0, t1] = [flow(j) ?? [dr, dz], flow(j + 1) ?? [dr, dz]];
    const steps = flow(j) || flow(j + 1) ? fine : 1;
    // A smooth curve through the outline's corners.
    const spot = (t: number): [number, number, number, number] => {
      const [a, b, e, f] = [2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2];
      const [a1, b1, e1, f1] = [6 * t ** 2 - 6 * t, 3 * t ** 2 - 4 * t + 1, -6 * t ** 2 + 6 * t, 3 * t ** 2 - 2 * t];
      const mix = (i: 0 | 1, w: number, x: number, y: number, z: number) => p[j][i] * w + t0[i] * l * x + p[j + 1][i] * y + t1[i] * l * z;
      return [Math.max(0, mix(0, a, b, e, f)), mix(1, a, b, e, f), mix(0, a1, b1, e1, f1), mix(1, a1, b1, e1, f1)];
    };
    const ring = o.rings ? rgb(o.rings[j] ?? o.c) : null;
    for (let i = 0; i < steps; i++) {
      const [r0, h0, tr0, tz0] = spot(i / steps);
      const [r1, h1, tr1, tz1] = spot((i + 1) / steps);
      for (let k = 0; k < around; k++) {
        const [a0, a1] = [(k / around) * 2 * Math.PI, ((k + 1) / around) * 2 * Math.PI];
        const m = (a0 + a1) / 2;
        const [x0, x1] = round ? [a0, a1] : [m, m];
        const quad = [at(r0, h0, a0), at(r0, h0, a1), at(r1, h1, a1), at(r1, h1, a0)];
        const n4 = [looks(tr0, tz0, x0), looks(tr0, tz0, x1), looks(tr1, tz1, x1), looks(tr1, tz1, x0)];
        const cut = r0 < 1e-6 ? [1, 4] : r1 < 1e-6 ? [0, 3] : [0, 4];
        out.push({ p: quad.slice(...cut), n: n4.slice(...cut), c: ring ?? (Math.floor((k / around) * n + 1e-6) % 2 ? other : c), ...(o.bright && { bright: true }) });
      }
    }
  }
  const [r, h] = p.at(-1)!;
  if (r > 1e-6) out.push({ p: Array.from({ length: around }, (_, k) => at(r, h, (k / around) * 2 * Math.PI)), n: Array.from({ length: around }, (): V3 => [0, 0, 1]), c, ...(o.bright && { bright: true }) });
  return out;
}

/** Glass, gold, water and lamps: they catch the light. */
const SHINY = new Set(['#f2b632', '#a9def5', '#bfe6f7', '#7fe0ff', '#c9f5ff', '#f2fdff', '#a5ebff', '#49b3e6', '#5ec0ea', '#5ec3ee', '#58bbe6', '#28405e', '#3c6a96', '#fff3b0'].map((h) => rgb(h).join()));

/** The fine drawing as triangles: 3 numbers for the corner, 3 for its direction, 3 for its colour (0 to 1), and what it is made of. */
export const MESH_STRIDE = 10;
/** What a triangle is made of (added up). */
export const BRIGHT = 1;
export const THIN = 2;
export const SHINE = 4;

export class Solid {
  private parts: Part[] = [];
  private lines: Line[] = [];

  /** Puts everything `build` makes somewhere else, larger or smaller, turned round, or with its right side `raised` (degrees). */
  at(x: number, y: number, z: number, build: (m: Solid) => void, scale = 1, turn = 0, raised = 0): this {
    const m = new Solid();
    build(m);
    const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
    const [t, k] = [Math.sin((raised * Math.PI) / 180), Math.cos((raised * Math.PI) / 180)];
    const spin = ([a0, b, h0]: V3): V3 => {
      const [a, h] = [a0 * k - h0 * t, a0 * t + h0 * k];
      return [a * c - b * s, a * s + b * c, h];
    };
    const go = (q: V3): V3 => add([x, y, z], spin(q), scale);
    const face = (f: Face): Face => ({ ...f, p: f.p.map(go), ...(f.on && { on: f.on.map(face) }) });
    for (const p of m.parts) this.parts.push({ faces: p.faces.map(face), mid: go(p.mid), bias: p.bias, fine: () => p.fine().map((f) => ({ ...f, p: f.p.map(go), n: f.n.map(spin) })) });
    for (const l of m.lines) this.lines.push({ ...l, a: go(l.a), b: go(l.b), width: l.width * scale });
    return this;
  }

  box(o: BoxShape): this {
    const { x = 0, y = 0, z = 0, w, d, h, taper: t = 0 } = o;
    const c = rgb(o.c);
    const [x0, x1, y0, y1, z1] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + h];
    // Along each wall from its foot's middle; a wall that leans in leans its windows, too.
    const lean = t / h;
    /** `curve`: how many pieces a round window is made of. */
    const faces = (curve: number): Face[] => {
      const face = (p: V3[], deco: readonly Deco[] | undefined, foot: V3, along: V3, up: V3, out: V3): Face => ({ p, c, ...(deco && { on: deco.map((k) => this.deco(k, foot, along, up, out, curve)) }) });
      return [
        face([[x0, y1, z], [x1, y1, z], [x1 - t, y1 - t, z1], [x0 + t, y1 - t, z1]], o.front, [x, y1, z], [1, 0, 0], [0, -lean, 1], [0, 1, 0]),
        face([[x1, y0, z], [x0, y0, z], [x0 + t, y0 + t, z1], [x1 - t, y0 + t, z1]], o.front, [x, y0, z], [-1, 0, 0], [0, lean, 1], [0, -1, 0]),
        face([[x1, y1, z], [x1, y0, z], [x1 - t, y0 + t, z1], [x1 - t, y1 - t, z1]], o.side, [x1, y, z], [0, -1, 0], [-lean, 0, 1], [1, 0, 0]),
        face([[x0, y0, z], [x0, y1, z], [x0 + t, y1 - t, z1], [x0 + t, y0 + t, z1]], o.side, [x0, y, z], [0, 1, 0], [lean, 0, 1], [-1, 0, 0]),
        { p: [[x0 + t, y1 - t, z1], [x1 - t, y1 - t, z1], [x1 - t, y0 + t, z1], [x0 + t, y0 + t, z1]], c: rgb(o.top ?? o.c) },
      ];
    };
    this.parts.push({ mid: [x, y, z + h / 2], bias: o.bias ?? 0, faces: faces(6), fine: () => rounded(faces(14), Math.min(EDGE, Math.min(w, d, h) * 0.16)) });
    return this;
  }

  private deco([u, v, w, h, color, shape]: Deco, foot: V3, along: V3, up: V3, out: V3, curve: number): Face {
    const outline: [number, number][] = [[-w / 2, 0], [w / 2, 0]];
    if (shape === 'round') {
      outline.length = 0;
      for (let i = 0; i < 2 * curve; i++) outline.push([(Math.cos((i / curve) * Math.PI) * w) / 2, h / 2 + (Math.sin((i / curve) * Math.PI) * h) / 2]);
    } else if (shape) {
      // A round arch, or one with a point: straight up to the spring, then in.
      const spring = Math.max(0, h - w * (shape === 'arch' ? 0.5 : 0.72));
      for (let i = 0; i <= curve; i++) {
        const k = i / curve;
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
    const lie = ([a, b, h]: V3): V3 => (o.axis === 'x' ? [h, a, b] : o.axis === 'y' ? [b, h, a] : [a, b, h]);
    const put = (q: V3): V3 => add([x, y, z], lie(q));
    const at = (r: number, k: number, h: number): V3 => put([r * Math.sin((k / n) * 2 * Math.PI), r * Math.cos((k / n) * 2 * Math.PI), h]);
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
    this.parts.push({ faces, mid: put([0, 0, (low + h) / 2]), bias: o.bias ?? 0, fine: () => lathe(o, n).map((f) => ({ ...f, p: f.p.map(put), n: f.n.map(lie) })) });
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
    this.parts.push({ faces, mid: [x, y, z + h / 3], bias: o.bias ?? 0, fine: () => rounded(faces, Math.min(EDGE, Math.min(w, d, h) * 0.16)) });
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
    // A tyre with round shoulders, and a hub in it.
    const fine = new Solid();
    const axis = along ? 'y' : 'x';
    const t = thick / 2;
    fine.turn({ axis, n: r > 0.07 ? 20 : 12, c, p: [[r * 0.5, -t], [r * 0.86, -t], [r * 0.97, -t * 0.72], [r, -t * 0.2], [r, t * 0.2], [r * 0.97, t * 0.72], [r * 0.86, t], [r * 0.5, t]] });
    fine.turn({ axis, n: 10, c: hub, p: [[0, -t * 1.04], [r * 0.3, -t * 1.1], [r * 0.52, -t * 0.92], [r * 0.52, t * 0.92], [r * 0.3, t * 1.1], [0, t * 1.04]] });
    this.parts.push({ faces, mid: [x, y, z], bias: 0, fine: () => fine.parts.flatMap((q) => q.fine().map((f) => ({ ...f, p: f.p.map((v) => add([x, y, z], v)) }))) });
    return this;
  }

  /** A sheet of anything: cloth, a net, water, a sail. */
  sheet(p: V3[], c: string, opts: { bright?: boolean; bias?: number } = {}): this {
    const mid = [0, 1, 2].map((i) => p.reduce((n, q) => n + q[i], 0) / p.length) as unknown as V3;
    const face: Face = { p, c: rgb(c), thin: true, ...(opts.bright && { bright: true }) };
    this.parts.push({ faces: [face], mid, bias: opts.bias ?? 0, fine: () => [flat(face)] });
    return this;
  }

  line(a: V3, b: V3, width: number, c: string): this {
    this.lines.push({ a, b, width, c: rgb(c) });
    return this;
  }

  /** The fine drawing, as triangles for the graphics card. */
  mesh(): Float32Array {
    const fine = this.parts.flatMap((p) => p.fine());
    for (const l of this.lines) {
      // A line is a thin rod.
      const way = unit(sub(l.b, l.a));
      const side = unit(Math.abs(way[2]) > 0.9 ? [way[2], 0, -way[0]] : [way[1], -way[0], 0]);
      const third: V3 = [way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]];
      const n = 8;
      const out = (k: number): V3 => add([0, 0, 0], add([side[0] * Math.cos((k / n) * 2 * Math.PI), side[1] * Math.cos((k / n) * 2 * Math.PI), side[2] * Math.cos((k / n) * 2 * Math.PI)], third, Math.sin((k / n) * 2 * Math.PI)));
      for (let k = 0; k < n; k++) {
        const [a, b] = [out(k), out(k + 1)];
        fine.push({ p: [add(l.a, a, l.width / 2), add(l.a, b, l.width / 2), add(l.b, b, l.width / 2), add(l.b, a, l.width / 2)], n: [a, b, b, a], c: l.c });
      }
    }
    const out = new Float32Array(fine.reduce((n, f) => n + (f.p.length - 2) * 3, 0) * MESH_STRIDE);
    let i = 0;
    for (const f of fine) {
      const kind = (f.bright ? BRIGHT : 0) + (f.thin ? THIN : 0) + (SHINY.has(f.c.join()) ? SHINE : 0);
      for (let k = 1; k + 1 < f.p.length; k++) {
        for (const v of [0, k, k + 1]) {
          out.set(f.p[v], i);
          out.set(f.n[v], i + 3);
          out.set([f.c[0] / 255, f.c[1] / 255, f.c[2] / 255, kind], i + 6);
          i += MESH_STRIDE;
        }
      }
    }
    return out;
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
