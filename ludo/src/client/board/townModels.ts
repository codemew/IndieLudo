import { HOTEL } from '../../shared/businessBoard.js';
import { ball, tree } from './landmarks.js';
import { Solid, type Deco } from './solid.js';

/** What stands in the middle of the Business board and on the squares' colour bands: buildings, trees, houses, cars. */

const LOOKS = [
  { wall: '#dfe6ee', glass: '#3c6a96', trim: '#f8fafc', roof: '#94a3b8' },
  { wall: '#e79a4b', glass: '#5b3a1a', trim: '#fdf0d9', roof: '#b4632a' },
  { wall: '#6f87a8', glass: '#cfe9fb', trim: '#e6eef7', roof: '#4a5d7a' },
  { wall: '#c9566c', glass: '#ffe3d2', trim: '#fff1ee', roof: '#8f2f45' },
] as const;

/** An office block or a block of flats, `floors` high. The four looks also differ in shape. */
function block(look: number, floors: number): Solid {
  const { wall, glass, trim, roof } = LOOKS[look];
  const m = new Solid();
  const [w, d] = [0.66, 0.58];
  const f = 0.135;
  m.box({ w: w + 0.16, d: d + 0.16, h: 0.03, c: '#c3c9c4', top: '#d9ded7' });
  // The ground floor: a door under a canopy, shop windows.
  m.box({ z: 0.03, w, d, h: 0.15, c: trim, front: [[0, 0, 0.12, 0.115, glass], [-0.21, 0.025, 0.14, 0.085, glass], [0.21, 0.025, 0.14, 0.085, glass]], side: [[0, 0.025, 0.4, 0.085, glass]] });
  m.box({ y: d / 2 + 0.03, z: 0.15, w: 0.22, d: 0.08, h: 0.018, c: roof });
  const h = floors * f;
  const rows = (n: number, step: number, win: number): Deco[] => Array.from({ length: floors * n }, (_, i): Deco => [((i % n) - (n - 1) / 2) * step, Math.floor(i / n) * f + 0.035, win, 0.075, glass]);
  if (look === 2) {
    // All glass, in bands, with a round corner tower.
    m.box({ z: 0.18, w: w - 0.04, d: d - 0.04, h, c: wall, front: Array.from({ length: floors }, (_, i): Deco => [0, i * f + 0.03, w - 0.12, 0.08, glass]), side: Array.from({ length: floors }, (_, i): Deco => [0, i * f + 0.03, d - 0.12, 0.08, glass]) });
    m.turn({ x: w / 2 - 0.1, y: d / 2 - 0.1, z: 0.18, n: 20, c: glass, rings: Array.from({ length: floors * 2 }, (_, i) => (i % 2 ? wall : glass)), p: Array.from({ length: floors * 2 + 1 }, (_, i) => [0.13, Math.floor(i / 2) * f + (i % 2 ? 0.09 : 0)] as const) });
  } else m.box({ z: 0.18, w: w - 0.04, d: d - 0.04, h, c: wall, front: rows(4, 0.145, 0.085), side: rows(3, 0.16, 0.09) });
  const z = 0.18 + h;
  if (look === 1 || look === 3) {
    // Balconies, and a tiled roof.
    if (look === 3) for (let i = 0; i < floors; i++) for (const x of [-0.0725, 0.2175]) m.box({ x: x - 0.0725, y: d / 2 + 0.005, z: 0.18 + i * f + 0.012, w: 0.2, d: 0.07, h: 0.035, c: trim });
    m.box({ z, w: w + 0.02, d: d + 0.02, h: 0.025, c: trim });
    m.roof({ z: z + 0.025, w: w + 0.02, d: d + 0.02, h: 0.15, c: roof, gable: wall });
  } else {
    m.box({ z, w: w - 0.01, d: d - 0.01, h: 0.035, c: trim, top: roof });
    m.box({ x: -0.13, y: -0.08, z: z + 0.035, w: 0.2, d: 0.18, h: 0.09, c: wall, top: roof });
    if (look === 0) {
      m.turn({ x: 0.16, y: 0.06, z: z + 0.035, n: 10, c: '#7a5230', p: [[0.06, 0], [0.06, 0.09], [0.066, 0.095], [0, 0.14]] });
      m.line([-0.13, -0.08, z + 0.12], [-0.13, -0.08, z + 0.34], 0.014, '#e23b3b');
    }
  }
  return m;
}

/** A little park with a fountain. */
function fountain(): Solid {
  const m = new Solid();
  m.turn({ n: 28, c: '#dcd3bd', p: [[0.36, 0], [0.36, 0.05], [0.33, 0.07], [0.3, 0.07], [0.3, 0.035]] });
  m.turn({ z: 0.03, n: 24, c: '#49b3e6', p: [[0.3, 0], [0.3, 0.015]] });
  m.turn({ z: 0.03, n: 16, c: '#efe8d6', p: [[0.07, 0], [0.045, 0.06], [0.035, 0.16], [0.13, 0.2], [0.15, 0.23], [0.13, 0.23], [0.03, 0.215], [0.025, 0.3], [0.07, 0.33], [0.075, 0.35], [0, 0.35]] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * Math.PI + 0.3;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    m.line([s * 0.03, c * 0.03, 0.4], [s * 0.1, c * 0.1, 0.42], 0.018, '#e8f8ff');
    m.line([s * 0.1, c * 0.1, 0.42], [s * 0.17, c * 0.17, 0.32], 0.018, '#e8f8ff');
    m.line([s * 0.17, c * 0.17, 0.32], [s * 0.21, c * 0.21, 0.07], 0.016, '#d4f1ff');
  }
  ball(m, 0, 0, 0.42, 0.035, '#f4fcff', true);
  return m;
}

/** The sign of the game, without its letters (they are real ones, on top). */
function board(): Solid {
  const m = new Solid();
  for (const x of [-0.72, 0.72]) m.turn({ x, n: 10, c: '#8a5a33', p: [[0.055, 0], [0.045, 0.06], [0.04, 0.5]] });
  m.box({ z: 0.32, w: 2.06, d: 0.09, h: 0.62, c: '#f2b632' });
  m.box({ y: 0.012, z: 0.37, w: 1.95, d: 0.1, h: 0.52, c: '#c4183c' });
  return m;
}

/** A tree: a round one, or a pointed one. */
const greens = (look: number): Solid => {
  const m = new Solid();
  if (look) {
    m.turn({ n: 6, c: '#7a5230', p: [[0.035, 0], [0.03, 0.12]] });
    for (const [z, r] of [[0.1, 0.19], [0.24, 0.15], [0.38, 0.105]]) m.turn({ z, n: 10, c: '#2f8a55', p: [[r * 0.9, 0], [r, 0.025], [0, 0.24]], bias: z * 0.1 });
  } else tree(m, 0, 0, 1.25);
  return m;
};

/** What a square has built on it, in a row: one to four houses, or a hotel. `down`: the row goes towards you instead of to the right. */
function homes(level: number, down: boolean): Solid {
  const m = new Solid();
  const put = (at: number, build: (k: Solid) => void) => (down ? m.at(0, at, 0, build) : m.at(at, 0, 0, build));
  if (level === HOTEL)
    put(0, (k) => {
      const [w, d] = down ? [0.2, 0.62] : [0.62, 0.2];
      const win = (n: number, step: number): Deco[] => Array.from({ length: n * 2 }, (_, i): Deco => [((i % n) - (n - 1) / 2) * step, 0.04 + Math.floor(i / n) * 0.12, step * 0.55, 0.07, '#ffe9b8']);
      k.box({ w, d, h: 0.3, c: '#d92b2b', front: win(down ? 2 : 6, down ? 0.085 : 0.095), side: win(down ? 6 : 2, down ? 0.095 : 0.085) });
      k.box({ z: 0.3, w: w + 0.02, d: d + 0.02, h: 0.02, c: '#fff1e0' });
      k.box({ z: 0.32, w: w * 0.8, d: d * 0.8, h: 0.07, c: '#b51f1f', taper: 0.02 });
      ball(k, 0, 0, 0.42, 0.035, '#f2b632');
    });
  else
    for (let i = 0; i < level; i++)
      put((i - 1.5) * 0.235, (k) => {
        k.box({ w: 0.165, d: 0.155, h: 0.12, c: '#fdf3d8', front: [[-0.035, 0, 0.042, 0.075, '#8a5230'], [0.035, 0.04, 0.045, 0.045, '#49b3e6']], side: [[0, 0.04, 0.05, 0.045, '#49b3e6']] });
        k.roof({ z: 0.115, w: 0.2, d: 0.2, h: 0.095, c: '#22a652', gable: '#fdf3d8' });
        k.box({ x: 0.045, y: -0.02, z: 0.15, w: 0.026, d: 0.026, h: 0.07, c: '#a5482f' });
      });
  return m;
}

/** A small car, looking to the right. */
function car(c: string): Solid {
  const m = new Solid();
  for (const x of [-0.1, 0.1]) for (const s of [-1, 1]) m.wheel(x, s * 0.075, 0.035, 0.035, 0.03, '#1f2430', '#e2e8f0', true);
  m.box({ z: 0.03, w: 0.34, d: 0.17, h: 0.065, c, side: [[-0.05, 0.02, 0.03, 0.025, '#fff3b0', 'round'], [0.05, 0.02, 0.03, 0.025, '#fff3b0', 'round']] });
  m.box({ x: -0.02, z: 0.09, w: 0.2, d: 0.15, h: 0.065, c: '#28405e', top: c, taper: 0.022 });
  return m;
}

const made = new Map<string, Solid>();
const once = (key: string, build: () => Solid): Solid => {
  let m = made.get(key);
  if (!m) made.set(key, (m = build()));
  return m;
};
export const blockModel = (look: number, floors: number): Solid => once(`block${look}-${floors}`, () => block(look, floors));
export const homesModel = (level: number, down: boolean): Solid => once(`homes${level}${down}`, () => homes(level, down));
export const treeModel = (look: number): Solid => once(`tree${look}`, () => greens(look));
export const carModel = (color: string): Solid => once(`car${color}`, () => car(color));
export const fountainModel = (): Solid => once('fountain', fountain);
export const signModel = (): Solid => once('sign', board);
