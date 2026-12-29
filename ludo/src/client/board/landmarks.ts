import { SQUARES } from '../../shared/businessBoard.js';
import { Solid, type Deco } from './solid.js';

/**
 * What stands beside each property of the Business board: a small model of what its city is known
 * for, and something fitting for the stations and utilities. Each fits on one square and is about
 * one and a quarter squares high.
 */
export interface Landmark {
  /** What it is, for the deed and for screen readers. */
  name: string;
  build: (m: Solid) => void;
}

const MARBLE = '#f4f0e6';
const DARK = '#4a3427';
const GOLD = '#f2b632';
const LEAF = '#3f9b52';
const WATER = '#49b3e6';
const GLASS = '#a9def5';

/** `n` of the same thing side by side on a wall, `step` apart. */
const row = (n: number, step: number, v: number, w: number, h: number, c: string, shape?: 'arch' | 'point' | 'round'): Deco[] => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * step, v, w, h, c, shape] as const);
const four = (x: number, y: number, put: (x: number, y: number) => void): void => {
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(a * x, b * y);
};

/** An onion dome with a golden tip; `r` is how wide its neck is. */
const onion = (m: Solid, x: number, y: number, z: number, r: number, c: string, tip = GOLD): void => {
  m.turn({ x, y, z, c, p: [[r * 0.9, 0], [r * 1.12, r * 0.45], [r * 1.05, r * 0.95], [r * 0.66, r * 1.5], [r * 0.22, r * 1.95], [0, r * 2.15]] });
  m.turn({ x, y, z: z + r * 2.05, n: 6, c: tip, p: [[r * 0.12, 0], [0, r * 0.7]], bias: 0.02 });
};
const dome = (m: Solid, x: number, y: number, z: number, r: number, c: string, high = 1, n = 14): void => {
  m.turn({ x, y, z, c, n, p: [0, 18, 36, 54, 72, 82, 90].map((a) => [r * Math.max(0, Math.cos((a * Math.PI) / 180)), r * Math.sin((a * Math.PI) / 180) * high] as const) });
};
/** A ball: leaves, smoke, foam. */
export const ball = (m: Solid, x: number, y: number, z: number, r: number, c: string, bright = false): void => {
  m.turn({ x, y, z, c, n: 9, bright, p: [-90, -55, -20, 15, 50, 75, 90].map((a) => [r * Math.max(0, Math.cos((a * Math.PI) / 180)), r * Math.sin((a * Math.PI) / 180)] as const) });
};
/** A little open pavilion on four posts under a dome. */
const pavilion = (m: Solid, x: number, y: number, z: number, r: number, c: string): void => {
  four(r * 0.7, r * 0.7, (a, b) => m.box({ x: x + a, y: y + b, z, w: r * 0.3, d: r * 0.3, h: r * 1.1, c }));
  m.box({ x, y, z: z + r * 1.1, w: r * 2.3, d: r * 2.3, h: r * 0.2, c, bias: 0.02 });
  dome(m, x, y, z + r * 1.3, r * 0.95, c, 1.1, 10);
};
const minaret = (m: Solid, x: number, y: number, z: number, h: number, r: number, c: string, balconies = 3): void => {
  m.turn({ x, y, z, n: 10, c, p: [[r, 0], [r * 0.72, h]] });
  for (let i = 1; i <= balconies; i++) m.turn({ x, y, z: z + (h * i) / (balconies + 0.15), n: 10, c, p: [[r * 0.95, -r * 0.4], [r * 1.35, 0], [r * 1.35, r * 0.25], [r * 0.7, r * 0.3]], bias: 0.01 * i });
  onion(m, x, y, z + h, r * 0.72, c);
};
const palm = (m: Solid, x: number, y: number, h: number, lean = 0.06): void => {
  m.turn({ x, y, n: 6, c: '#9a6b3f', p: [[0.03, 0], [0.02, h]] });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 2 * Math.PI;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    // Each leaf rises, bends over and hangs down, folded along its middle.
    const at = (r: number, side: number, z: number): readonly [number, number, number] => [x + s * r + c * side, y + c * r - s * side, h + z];
    for (const e of [-1, 1]) {
      const green = (i + (e > 0 ? 1 : 0)) % 2 ? '#2f9e4d' : '#43b162';
      m.sheet([at(0, 0, 0.015), at(0.1, 0.045 * e, 0.045), at(0.12, 0, 0.065)], green, { bias: 0.05 + lean });
      m.sheet([at(0.12, 0, 0.065), at(0.1, 0.045 * e, 0.045), at(0.2, 0.04 * e, 0.0), at(0.21, 0, 0.025)], green, { bias: 0.05 + lean });
      m.sheet([at(0.21, 0, 0.025), at(0.2, 0.04 * e, 0.0), at(0.27, 0, -0.09)], green, { bias: 0.05 + lean });
    }
  }
};
const pine = (m: Solid, x: number, y: number, s: number, c = '#2e7d4f'): void => {
  m.turn({ x, y, n: 6, c: '#7a5230', p: [[0.02 * s, 0], [0.02 * s, 0.08 * s]] });
  for (const [z, r] of [[0.06, 0.13], [0.16, 0.1], [0.26, 0.07]]) m.turn({ x, y, z: z * s, n: 8, c, p: [[r * s, 0], [0, 0.17 * s]], bias: z * 0.1 });
};
export const tree = (m: Solid, x: number, y: number, s: number, c = LEAF): void => {
  m.turn({ x, y, n: 6, c: '#7a5230', p: [[0.035 * s, 0], [0.024 * s, 0.12 * s], [0.024 * s, 0.24 * s]] });
  ball(m, x, y, 0.33 * s, 0.15 * s, c);
  ball(m, x - 0.09 * s, y + 0.05 * s, 0.25 * s, 0.1 * s, '#4bae60');
  ball(m, x + 0.1 * s, y + 0.03 * s, 0.27 * s, 0.105 * s, '#379048');
};
/** A flag on a pole. */
const flag = (m: Solid, x: number, y: number, z: number, h: number, c: string, size = 0.14): void => {
  m.line([x, y, z], [x, y, z + h], 0.016, '#6b4a2b');
  m.sheet([[x, y, z + h], [x + size, y + 0.02, z + h - size * 0.3], [x, y, z + h - size * 0.62]], c, { bias: 0.06 });
};
const battlements = (m: Solid, x: number, y: number, z: number, w: number, n: number, c: string): void => {
  for (let i = 0; i < n; i++) m.box({ x: x + (i - (n - 1) / 2) * (w / n), y, z, w: (w / n) * 0.6, d: 0.05, h: 0.045, c, bias: 0.02 });
};
const wheels = (m: Solid, xs: readonly number[], w: number, r: number): void => {
  for (const x of xs) for (const s of [-1, 1]) m.wheel(x, s * w, r, r, 0.05, '#1f2430', '#d7dde6', true);
};

const CITY: Record<string, Landmark> = {
  Patna: {
    name: 'Golghar',
    build(m) {
      m.turn({ c: MARBLE, n: 20, p: [[0.44, 0], [0.43, 0.14], [0.39, 0.34], [0.31, 0.54], [0.18, 0.7], [0.07, 0.76], [0, 0.77]] });
      m.box({ y: 0.41, w: 0.2, d: 0.1, h: 0.24, c: '#e4dcc6', front: [[0, 0, 0.12, 0.18, DARK, 'arch']] });
      // The stairs that wind round it to the top.
      for (let i = 0; i < 15; i++) {
        const a = -0.5 + i * 0.17;
        const z = 0.05 + i * 0.044;
        const r = 0.455 * Math.sqrt(Math.max(0, 1 - (z / 0.8) ** 2)) + 0.02;
        for (const s of [0, Math.PI]) m.at(Math.sin(a + s) * r, Math.cos(a + s) * r, 0, (k) => k.box({ w: 0.1, d: 0.07, h: z + 0.02, c: '#d8cfb6', top: '#fffaf0' }), 1, 0);
      }
      m.turn({ z: 0.76, n: 8, c: '#d8cfb6', p: [[0.06, 0], [0.06, 0.06], [0, 0.1]] });
      tree(m, 0.42, -0.3, 0.9);
    },
  },
  Ranchi: {
    name: 'Hundru Falls',
    build(m) {
      m.turn({ n: 18, y: 0.28, c: WATER, p: [[0.4, 0], [0.38, 0.03]], bright: true, bias: -0.3 });
      for (const [x, y, w, d, h, c] of [[-0.29, -0.16, 0.36, 0.5, 0.78, '#8a6f58'], [0.3, -0.18, 0.34, 0.46, 0.88, '#7d6450'], [0, -0.3, 0.4, 0.3, 0.72, '#6d5746'], [-0.4, 0.12, 0.18, 0.26, 0.34, '#97806a'], [0.4, 0.1, 0.18, 0.28, 0.42, '#8f765f']] as const) m.box({ x, y, w, d, h, c, top: '#5da35a', taper: 0.035 });
      m.sheet([[-0.11, -0.14, 0.73], [0.12, -0.14, 0.73], [0.14, 0.02, 0.38], [-0.13, 0.02, 0.38]], '#e8f8ff', { bright: true, bias: 0.12 });
      m.sheet([[-0.13, 0.02, 0.38], [0.14, 0.02, 0.38], [0.19, 0.16, 0.03], [-0.17, 0.16, 0.03]], '#bfe9fb', { bright: true, bias: 0.12 });
      for (const [x, z] of [[-0.05, 0.6], [0.04, 0.5], [0.0, 0.25], [0.09, 0.2], [-0.08, 0.15]]) m.line([x, 0.03, z], [x, 0.1, z - 0.13], 0.018, '#ffffff');
      for (const [x, y, q] of [[-0.21, 0.17, 0.06], [-0.1, 0.22, 0.075], [0.02, 0.21, 0.08], [0.13, 0.22, 0.07], [0.22, 0.17, 0.055]]) ball(m, x, y, 0.03, q, '#f4fcff', true);
      pine(m, -0.32, -0.1, 0.01);
      m.at(-0.3, -0.16, 0.78, (k) => tree(k, 0, 0, 0.75));
      m.at(0.32, -0.2, 0.88, (k) => tree(k, 0, 0, 0.7));
    },
  },
  Guwahati: {
    name: 'Kamakhya Temple',
    build(m) {
      m.box({ w: 0.92, d: 0.8, h: 0.08, c: '#a8a093' });
      // A beehive with ribs, and little ones round it.
      m.turn({ x: -0.12, z: 0.08, n: 16, c: '#c9713f', c2: '#a9562c', p: [[0.29, 0], [0.31, 0.2], [0.29, 0.42], [0.21, 0.63], [0.09, 0.76], [0, 0.79]] });
      m.turn({ x: -0.12, z: 0.86, n: 8, c: GOLD, p: [[0.05, 0], [0.07, 0.04], [0.02, 0.08], [0.03, 0.12], [0, 0.22]] });
      for (const [x, y] of [[-0.38, 0.27], [0.14, 0.3], [-0.38, -0.28], [0.14, -0.28]]) {
        m.turn({ x, y, z: 0.08, n: 8, c: '#d98a50', c2: '#b9673a', p: [[0.09, 0], [0.095, 0.1], [0.06, 0.2], [0, 0.26]] });
        m.turn({ x, y, z: 0.33, n: 6, c: GOLD, p: [[0.02, 0], [0, 0.07]] });
      }
      m.box({ x: 0.27, z: 0.08, w: 0.32, d: 0.36, h: 0.22, c: '#e8c9a0', front: row(2, 0.14, 0, 0.09, 0.15, DARK, 'arch'), side: [[0, 0, 0.14, 0.17, DARK, 'arch']] });
      m.roof({ x: 0.27, z: 0.3, w: 0.36, d: 0.42, h: 0.14, c: '#b5482f', gable: '#e8c9a0' });
    },
  },
  Puri: {
    name: 'Jagannath Temple',
    build(m) {
      m.box({ w: 0.9, d: 0.84, h: 0.07, c: '#b9ab90' });
      const stone = '#e3cfa4';
      const line = '#c7ae7c';
      // The tall curved tower, its layers, and the ribbed stone on top.
      m.turn({ y: -0.14, z: 0.07, n: 12, c: stone, c2: line, p: [[0.25, 0], [0.255, 0.3], [0.24, 0.55], [0.2, 0.78], [0.13, 0.93]] });
      m.turn({ y: -0.14, z: 1.0, n: 12, c: '#f1e2bd', c2: line, p: [[0.09, 0], [0.16, 0.03], [0.16, 0.07], [0.08, 0.1]], bias: 0.05 });
      m.turn({ y: -0.14, z: 1.1, n: 8, c: GOLD, p: [[0.05, 0], [0.05, 0.03], [0, 0.1]], bias: 0.06 });
      flag(m, 0, -0.14, 1.12, 0.24, '#e2342b', 0.22);
      for (const [z, w] of [[0.07, 0.42], [0.3, 0.38], [0.38, 0.28], [0.46, 0.18]]) m.box({ y: 0.22, z, w, d: w * 0.8, h: z < 0.1 ? 0.23 : 0.08, c: z < 0.1 ? '#efe0ba' : stone, ...(z < 0.1 && { front: [[0, 0, 0.13, 0.17, DARK, 'arch'], ...row(2, 0.28, 0.05, 0.06, 0.1, '#a88d5d')], side: row(2, 0.15, 0.05, 0.07, 0.1, '#a88d5d') }), taper: z < 0.1 ? 0 : 0.03 });
      m.turn({ y: 0.22, z: 0.54, n: 8, c: '#f1e2bd', p: [[0.05, 0], [0.06, 0.03], [0, 0.09]] });
      for (const x of [-0.36, 0.36]) m.turn({ x, y: 0.2, z: 0.07, n: 8, c: stone, c2: line, p: [[0.08, 0], [0.08, 0.14], [0.04, 0.27], [0, 0.31]] });
    },
  },
  Varanasi: {
    name: 'Dashashwamedh Ghat',
    build(m) {
      m.box({ y: 0.4, w: 0.98, d: 0.2, h: 0.03, c: WATER, top: '#5ec3ee', bias: -0.2 });
      for (let i = 0; i < 5; i++) m.box({ y: 0.24 - i * 0.075, z: 0, w: 0.96, d: 0.09, h: 0.07 + i * 0.055, c: i % 2 ? '#d9a066' : '#c98a50', top: '#efc48f' });
      m.box({ y: -0.28, w: 0.96, d: 0.3, h: 0.36, c: '#cf8f55', top: '#efc48f' });
      // Two temples above the steps.
      for (const [x, s, c] of [[-0.25, 1, '#e8743b'], [0.29, 0.78, '#f0d9a8']] as const) {
        m.box({ x, y: -0.27, z: 0.36, w: 0.26 * s, d: 0.24 * s, h: 0.2 * s, c: '#f3dcae', front: [[0, 0, 0.1 * s, 0.15 * s, DARK, 'arch']] });
        m.turn({ x, y: -0.27, z: 0.36 + 0.2 * s, n: 10, c, c2: '#c9552a', p: [[0.13 * s, 0], [0.125 * s, 0.13 * s], [0.08 * s, 0.32 * s], [0, 0.47 * s]] });
        m.turn({ x, y: -0.27, z: 0.36 + 0.65 * s, n: 6, c: GOLD, p: [[0.025, 0], [0, 0.11]] });
      }
      // Umbrellas of straw, lamps on the water, a boat.
      for (const [x, y, z] of [[-0.05, 0.02, 0.23], [0.14, 0.1, 0.18], [-0.36, 0.08, 0.18]]) {
        m.line([x, y, z], [x, y, z + 0.19], 0.014, '#7a5230');
        m.turn({ x, y, z: z + 0.15, n: 9, c: '#f0c14b', c2: '#dd9f2c', p: [[0.12, 0], [0, 0.07]], bias: 0.08 });
      }
      m.box({ x: 0.26, y: 0.41, z: 0.03, w: 0.24, d: 0.07, h: 0.05, c: '#2f6fb0', top: '#7a5230', taper: -0.015 });
      for (const x of [-0.4, -0.22, -0.05]) m.turn({ x, y: 0.43, z: 0.03, n: 6, c: '#ffd45a', p: [[0.02, 0], [0, 0.05]], bright: true });
    },
  },
  Indore: {
    name: 'Rajwada Palace',
    build(m) {
      m.box({ w: 0.94, d: 0.7, h: 0.05, c: '#b9ab90' });
      // Three floors of stone, four of wood.
      m.box({ z: 0.05, w: 0.84, d: 0.5, h: 0.34, c: '#cfae84', front: [[0, 0, 0.2, 0.29, DARK, 'point'], ...row(2, 0.5, 0.03, 0.09, 0.11, '#7a5230', 'arch'), ...row(2, 0.5, 0.19, 0.09, 0.11, '#7a5230', 'arch')], side: [...row(3, 0.15, 0.03, 0.08, 0.11, '#7a5230', 'arch'), ...row(3, 0.15, 0.19, 0.08, 0.11, '#7a5230', 'arch')] });
      for (let i = 0; i < 4; i++) {
        const w = 0.5 - i * 0.02;
        const z = 0.39 + i * 0.15;
        m.box({ z, w, d: 0.34, h: 0.13, c: '#94593a', front: [...row(5, w / 5.2, 0.02, w / 7.4, 0.095, '#f2cf8f', 'arch'), ...row(5, w / 5.2, 0.02, w / 14, 0.07, '#4a2a18', 'arch')], side: row(3, 0.1, 0.02, 0.06, 0.09, '#f2cf8f', 'arch') });
        m.box({ z: z + 0.13, w: w + 0.02, d: 0.36, h: 0.02, c: '#5f3620', top: '#7a4a2c' });
      }
      battlements(m, 0, 0.16, 0.99, 0.48, 7, '#a5683f');
      for (const x of [-0.2, 0.2]) m.turn({ x, y: 0.1, z: 0.99, n: 8, c: '#a5683f', p: [[0.05, 0], [0.045, 0.06], [0, 0.13]], bias: 0.05 });
      for (const x of [-0.42, 0.42]) {
        m.turn({ x, y: 0.2, z: 0.05, n: 10, c: '#d9bb93', p: [[0.09, 0], [0.085, 0.46]] });
        dome(m, x, 0.2, 0.51, 0.1, '#e9d3b0', 1.1, 10);
      }
    },
  },
  Bhopal: {
    name: 'Sanchi Stupa',
    build(m) {
      m.turn({ n: 24, c: '#cdb793', c2: '#c2aa84', p: [[0.47, 0], [0.47, 0.14]] });
      m.turn({ y: -0.04, z: 0.14, n: 22, c: '#d8c39e', p: [[0.38, 0], [0.38, 0.05], [0.365, 0.2], [0.31, 0.34], [0.21, 0.44], [0.11, 0.48]] });
      m.box({ y: -0.04, z: 0.6, w: 0.17, d: 0.17, h: 0.09, c: '#c2aa84', front: row(3, 0.05, 0.01, 0.025, 0.06, '#8d7752'), side: row(3, 0.05, 0.01, 0.025, 0.06, '#8d7752') });
      m.line([0, -0.04, 0.68], [0, -0.04, 0.98], 0.022, '#a08a63');
      for (const [z, r] of [[0.76, 0.12], [0.84, 0.09], [0.92, 0.06]]) m.turn({ y: -0.04, z, n: 12, c: '#e6d5b4', p: [[r, 0], [r * 0.9, 0.025], [0, 0.04]], bias: 0.06 + z * 0.02 });
      // The gateway in front: two posts, three beams.
      for (const x of [-0.15, 0.15]) m.box({ x, y: 0.42, w: 0.055, d: 0.06, h: 0.46, c: '#e0c691' });
      for (const [z, w] of [[0.3, 0.44], [0.38, 0.47], [0.46, 0.5]]) m.box({ y: 0.42, z, w, d: 0.055, h: 0.032, c: '#ead3a2', bias: 0.03 });
      for (const x of [-0.08, 0, 0.08]) m.box({ x, y: 0.42, z: 0.33, w: 0.025, d: 0.03, h: 0.13, c: '#d2b67f', bias: 0.02 });
      m.turn({ y: 0.42, z: 0.49, n: 8, c: GOLD, p: [[0.04, 0], [0.045, 0.03], [0, 0.07]], bias: 0.04 });
    },
  },
  Shimla: {
    name: 'Christ Church',
    build(m) {
      // Snow on the ground, and hills behind.
      m.turn({ x: -0.26, y: -0.3, n: 7, hard: true, c: '#8fa3bd', rings: ['#7f94b0', '#f7fbff'], p: [[0.3, 0], [0.13, 0.5], [0, 0.78]] });
      m.turn({ x: 0.28, y: -0.32, n: 7, hard: true, c: '#8fa3bd', rings: ['#8a9fba', '#ffffff'], p: [[0.26, 0], [0.13, 0.34], [0, 0.6]] });
      m.box({ y: 0.06, w: 0.94, d: 0.74, h: 0.04, c: '#e9f1f8' });
      m.box({ x: 0.1, y: 0.04, z: 0.04, w: 0.42, d: 0.34, h: 0.27, c: '#f5d469', side: row(3, 0.1, 0.05, 0.05, 0.15, '#4a6fa5', 'point'), front: row(4, 0.1, 0.05, 0.05, 0.15, '#4a6fa5', 'point') });
      m.roof({ x: 0.1, y: 0.04, z: 0.31, w: 0.46, d: 0.4, h: 0.21, c: '#e6eef6', gable: '#f5d469' });
      m.box({ x: -0.2, y: 0.09, z: 0.04, w: 0.22, d: 0.22, h: 0.6, c: '#f7dc80', front: [[0, 0, 0.1, 0.17, '#7a4a28', 'point'], [0, 0.24, 0.08, 0.13, '#4a6fa5', 'point'], [0, 0.44, 0.1, 0.1, '#ffffff', 'round']], side: [[0, 0.24, 0.08, 0.13, '#4a6fa5', 'point'], [0, 0.44, 0.1, 0.1, '#ffffff', 'round']] });
      four(0.09, 0.09, (x, y) => m.turn({ x: x - 0.2, y: y + 0.09, z: 0.64, n: 6, c: '#e9c04c', p: [[0.025, 0], [0, 0.16]] }));
      m.turn({ x: -0.2, y: 0.09, z: 0.64, n: 4, c: '#d9e4ee', p: [[0.12, 0], [0, 0.24]] });
      pine(m, 0.41, 0.26, 1.1);
      pine(m, -0.4, 0.32, 0.85);
    },
  },
  Lucknow: {
    name: 'Rumi Darwaza',
    build(m) {
      const c = '#eed6a0';
      const deep = '#cda768';
      m.box({ w: 0.98, d: 0.5, h: 0.05, c: '#b9a78a' });
      m.box({ z: 0.05, w: 0.66, d: 0.3, h: 0.66, c, front: [[0, 0, 0.54, 0.62, deep, 'point'], [0, 0, 0.42, 0.5, '#fbeecb', 'point'], [0, 0, 0.27, 0.35, '#7a5230', 'point']], side: row(1, 0, 0.1, 0.12, 0.3, deep, 'arch') });
      // The crown of petals along the top of the arch.
      for (let i = -4; i <= 4; i++) {
        const a = (i / 4.4) * 1.35;
        m.turn({ x: Math.sin(a) * 0.35, y: 0.02, z: 0.42 + Math.cos(a) * 0.33, n: 6, c: '#fff0c8', p: [[0.035, 0], [0.045, 0.05], [0, 0.12]], bias: 0.08 });
      }
      m.box({ z: 0.71, w: 0.2, d: 0.2, h: 0.07, c });
      pavilion(m, 0, 0, 0.78, 0.09, '#f8e7bb');
      for (const x of [-0.41, 0.41]) {
        m.turn({ x, z: 0.05, n: 10, c, c2: '#e3c78c', p: [[0.09, 0], [0.075, 0.62]] });
        for (const z of [0.25, 0.47]) m.turn({ x, z, n: 10, c: '#fff0c8', p: [[0.09, 0], [0.105, 0.03], [0.08, 0.05]], bias: 0.02 });
        pavilion(m, x, 0, 0.67, 0.07, '#f8e7bb');
      }
    },
  },
  Agra: {
    name: 'Taj Mahal',
    build(m) {
      m.box({ w: 0.98, d: 0.92, h: 0.08, c: '#e9e2d2', top: '#fbf8f0', front: row(9, 0.1, 0.015, 0.05, 0.05, '#cfc5ae', 'arch'), side: row(9, 0.1, 0.015, 0.05, 0.05, '#cfc5ae', 'arch') });
      const arches: Deco[] = [[0, 0, 0.22, 0.32, '#ffffff'], [0, 0, 0.17, 0.27, '#9aa3b5', 'point'], ...row(2, 0.38, 0.02, 0.09, 0.12, '#aeb6c6', 'point'), ...row(2, 0.38, 0.17, 0.09, 0.12, '#aeb6c6', 'point')];
      m.box({ z: 0.08, w: 0.56, d: 0.5, h: 0.34, c: MARBLE, front: arches, side: arches });
      m.box({ z: 0.42, w: 0.24, d: 0.52, h: 0.045, c: MARBLE });
      m.turn({ z: 0.42, n: 18, c: MARBLE, p: [[0.165, 0], [0.165, 0.11]] });
      onion(m, 0, 0, 0.53, 0.18, '#fffdf7');
      four(0.2, 0.18, (x, y) => pavilion(m, x, y, 0.42, 0.055, MARBLE));
      four(0.43, 0.39, (x, y) => minaret(m, x, y, 0.08, 0.6, 0.038, '#fbf8f0'));
    },
  },
  Jaipur: {
    name: 'Hawa Mahal',
    build(m) {
      const pink = '#e98b76';
      const light = '#fbd3c2';
      m.box({ y: 0.06, w: 0.96, d: 0.5, h: 0.05, c: '#c9a08c' });
      // Five floors of little windows, narrower each time, like a honeycomb.
      [0.9, 0.82, 0.62, 0.42, 0.24].forEach((w, i) => {
        const n = [9, 8, 6, 4, 2][i];
        const z = 0.05 + i * 0.2;
        m.box({ z, w, d: 0.26 - i * 0.02, h: 0.19, c: i % 2 ? '#ee9a86' : pink, top: light, front: [...row(n, w / n, 0.03, (w / n) * 0.62, 0.12, '#fff3ea', 'arch'), ...row(n, w / n, 0.045, (w / n) * 0.34, 0.08, '#8f3b32', 'arch')], side: [[0, 0.04, 0.1, 0.11, '#fff3ea', 'arch']] });
        for (let k = 0; k < n; k++) dome(m, (k - (n - 1) / 2) * (w / n), 0.1 - i * 0.012, z + 0.185, (w / n) * 0.36, light, 0.9, 8);
      });
      for (const x of [-0.06, 0.06]) m.turn({ x, z: 1.08, n: 6, c: GOLD, p: [[0.02, 0], [0, 0.12]] });
      m.box({ y: 0.17, z: 0.05, w: 0.16, d: 0.06, h: 0.17, c: light, front: [[0, 0, 0.1, 0.14, '#8f3b32', 'arch']], bias: 0.05 });
    },
  },
  Surat: {
    name: 'Diamond Market',
    build(m) {
      m.box({ w: 0.86, d: 0.8, h: 0.06, c: '#c7ccd6' });
      // Two wings of glass offices, and what is traded there.
      for (const x of [-0.3, 0.3]) m.box({ x, y: -0.16, z: 0.06, w: 0.2, d: 0.34, h: x < 0 ? 0.58 : 0.72, c: '#7fb4d6', top: '#dcecf6', front: Array.from({ length: 5 }, (_, i) => [0, 0.05 + i * 0.11, 0.16, 0.06, '#d6f1ff'] as const), side: Array.from({ length: 5 }, (_, i) => [0, 0.05 + i * 0.11, 0.28, 0.06, '#bfe4f7'] as const) });
      m.turn({ y: 0.12, z: 0.06, n: 12, c: '#475569', p: [[0.2, 0], [0.18, 0.06], [0.07, 0.09], [0.06, 0.16]] });
      m.turn({ y: 0.12, z: 0.2, n: 8, hard: true, c: '#7fe0ff', c2: '#c9f5ff', p: [[0.0, 0], [0.31, 0.36], [0.31, 0.4], [0.19, 0.53]], bias: 0.1 });
      m.turn({ y: 0.12, z: 0.73, n: 8, hard: true, c: '#f2fdff', c2: '#a5ebff', p: [[0.19, 0], [0, 0.001]], bias: 0.12 });
      for (const [x, z] of [[0.27, 0.86], [-0.3, 0.78]]) {
        m.line([x - 0.05, 0.14, z], [x + 0.05, 0.14, z], 0.014, '#ffffff');
        m.line([x, 0.14, z - 0.06], [x, 0.14, z + 0.06], 0.014, '#ffffff');
      }
    },
  },
  Ahmedabad: {
    name: 'Shaking Minarets',
    build(m) {
      const c = '#cf9a63';
      const dark = '#a8713f';
      m.box({ w: 0.92, d: 0.6, h: 0.06, c: '#b9a78a' });
      m.box({ z: 0.06, w: 0.56, d: 0.3, h: 0.42, c, front: [[0, 0, 0.24, 0.34, '#5f3a20', 'point'], ...row(2, 0.4, 0.05, 0.08, 0.2, dark, 'arch')], side: [[0, 0.05, 0.12, 0.2, dark, 'arch']] });
      battlements(m, 0, 0.14, 0.48, 0.52, 7, '#dcae7c');
      dome(m, 0, -0.02, 0.48, 0.13, '#dcae7c');
      for (const x of [-0.34, 0.34]) {
        m.turn({ x, z: 0.06, n: 12, c, c2: '#bb8450', p: [[0.115, 0], [0.105, 0.36], [0.085, 0.62], [0.07, 0.9]] });
        for (const [z, r] of [[0.4, 0.15], [0.62, 0.13], [0.82, 0.11]]) m.turn({ x, z, n: 12, c: '#e3ba8b', p: [[r * 0.7, 0], [r, 0.04], [r, 0.07], [r * 0.65, 0.08]], bias: 0.03 + z * 0.04 });
        m.turn({ x, z: 0.96, n: 10, c: '#e3ba8b', p: [[0.08, 0], [0.07, 0.06], [0, 0.18]], bias: 0.08 });
      }
    },
  },
  Pune: {
    name: 'Shaniwar Wada',
    build(m) {
      const c = '#a9784f';
      m.box({ w: 0.98, d: 0.62, h: 0.05, c: '#8fa765' });
      m.box({ z: 0.05, w: 0.94, d: 0.24, h: 0.4, c, top: '#c79a70', side: row(1, 0, 0.1, 0.05, 0.12, DARK) });
      battlements(m, 0, 0.1, 0.45, 0.92, 9, '#c08f63');
      // The great gate between its two round towers.
      m.box({ y: 0.12, z: 0.05, w: 0.34, d: 0.16, h: 0.46, c: '#b98659', front: [[0, 0, 0.21, 0.36, '#5b3018', 'point'], [0, 0, 0.012, 0.3, '#d9a55f']] });
      for (const s of [-1, 1]) {
        m.turn({ x: s * 0.24, y: 0.15, z: 0.05, n: 14, c, c2: '#9d6e47', p: [[0.12, 0], [0.105, 0.46], [0.115, 0.5]] });
        m.turn({ x: s * 0.24, y: 0.15, z: 0.55, n: 12, c: '#c79a70', p: [[0.115, 0], [0.115, 0.03], [0.05, 0.05]] });
        m.turn({ x: s * 0.44, y: 0.04, z: 0.05, n: 12, c, p: [[0.09, 0], [0.08, 0.44]] });
      }
      m.box({ y: 0.08, z: 0.51, w: 0.36, d: 0.2, h: 0.17, c: '#7a4524', front: row(5, 0.068, 0.02, 0.045, 0.12, '#f4d79c', 'arch') });
      m.roof({ y: 0.08, z: 0.68, w: 0.42, d: 0.27, h: 0.12, c: '#b3492c', gable: '#7a4524' });
      flag(m, 0, 0.08, 0.78, 0.38, '#ff8a1f', 0.24);
    },
  },
  Kochi: {
    name: 'Chinese Fishing Nets',
    build(m) {
      m.box({ y: 0.12, w: 0.98, d: 0.74, h: 0.035, c: '#3f9fd1', top: '#5ec0ea' });
      m.box({ y: -0.36, w: 0.98, d: 0.26, h: 0.08, c: '#d9b878', top: '#ecd097' });
      // The frame on the shore, and four long arms holding the net over the water.
      const [ax, ay, az] = [0, 0.16, 0.88] as const;
      for (const x of [-0.16, 0.16]) {
        m.line([x, -0.2, 0.06], [x * 0.3, -0.02, 0.72], 0.035, '#7a5230');
        m.line([x, 0.05, 0.03], [x * 0.3, -0.02, 0.72], 0.03, '#8f6238');
      }
      m.line([0, -0.42, 0.5], [ax, ay, az], 0.035, '#8f6238');
      const ends = [[-0.44, -0.06, 0.4], [0.44, -0.06, 0.4], [0.4, 0.44, 0.34], [-0.4, 0.44, 0.34]] as const;
      for (const e of ends) {
        m.line([ax, ay, az], [e[0] * 0.62, ay + (e[1] - ay) * 0.62, 0.74], 0.022, '#a87847');
        m.line([e[0] * 0.62, ay + (e[1] - ay) * 0.62, 0.74], [...e], 0.018, '#a87847');
      }
      const low = [0, 0.19, 0.17] as const;
      for (let i = 0; i < 4; i++) {
        const [a, b] = [ends[i], ends[(i + 1) % 4]];
        for (let k = 0; k <= 4; k++) {
          const p = [0, 1, 2].map((j) => a[j] + ((b[j] - a[j]) * k) / 4) as unknown as readonly [number, number, number];
          m.line(p, low, 0.008, '#e8f3f7');
        }
        for (const t of [0.3, 0.6]) m.line([a[0] + (low[0] - a[0]) * t, a[1] + (low[1] - a[1]) * t, a[2] + (low[2] - a[2]) * t], [b[0] + (low[0] - b[0]) * t, b[1] + (low[1] - b[1]) * t, b[2] + (low[2] - b[2]) * t], 0.008, '#e8f3f7');
      }
      for (const x of [-0.12, 0, 0.1]) m.turn({ x, y: -0.4, z: 0.36, n: 7, c: '#6b7280', p: [[0.03, 0], [0.045, 0.04], [0, 0.08]] });
      palm(m, -0.4, -0.38, 0.62);
      m.box({ x: 0.33, y: 0.36, z: 0.035, w: 0.22, d: 0.08, h: 0.05, c: '#d9482b', top: '#7a5230', taper: -0.015 });
    },
  },
  Goa: {
    name: 'Church of Panjim',
    build(m) {
      const w = '#fdfdfb';
      m.box({ y: 0.02, w: 0.98, d: 0.92, h: 0.03, c: '#b9a78a', top: '#e8d9b4' });
      // The white stairs that cross before it.
      for (let i = 0; i < 4; i++) m.box({ y: 0.36 - i * 0.09, w: 0.62 - i * 0.05, d: 0.12, h: 0.06 + i * 0.05, c: i % 2 ? '#e6eef4' : w, top: '#ffffff' });
      for (const s of [-1, 1]) {
        m.line([s * 0.28, 0.42, 0.1], [s * 0.05, 0.25, 0.2], 0.03, '#8fb7d9');
        m.line([s * 0.05, 0.25, 0.2], [s * 0.24, 0.1, 0.29], 0.03, '#8fb7d9');
      }
      m.box({ y: -0.18, w: 0.72, d: 0.4, h: 0.22, c: '#e6eef4' });
      m.box({ y: -0.18, z: 0.22, w: 0.32, d: 0.34, h: 0.44, c: w, front: [[0, 0, 0.12, 0.2, '#3b6ea5', 'arch'], [0, 0.27, 0.09, 0.12, '#3b6ea5', 'arch']], side: row(2, 0.15, 0.08, 0.07, 0.2, '#3b6ea5', 'arch') });
      m.roof({ y: -0.18, z: 0.66, w: 0.32, d: 0.36, h: 0.16, c: '#c8553a', gable: w, deep: true });
      m.line([0, 0, 0.8], [0, 0, 1.0], 0.022, '#3b6ea5');
      m.line([-0.05, 0, 0.93], [0.05, 0, 0.93], 0.022, '#3b6ea5');
      for (const x of [-0.24, 0.24]) {
        m.box({ x, y: -0.12, z: 0.22, w: 0.17, d: 0.2, h: 0.5, c: w, front: [[0, 0.04, 0.07, 0.13, '#3b6ea5', 'arch'], [0, 0.3, 0.08, 0.13, '#3b6ea5', 'arch']], side: [[0, 0.3, 0.08, 0.13, '#3b6ea5', 'arch']] });
        m.turn({ x, y: -0.12, z: 0.72, n: 4, c: '#c8553a', p: [[0.12, 0], [0, 0.16]] });
      }
      palm(m, 0.42, 0.14, 0.66);
      palm(m, -0.43, 0.2, 0.5);
    },
  },
  Kolkata: {
    name: 'Victoria Memorial',
    build(m) {
      m.box({ w: 0.98, d: 0.78, h: 0.07, c: '#dcd8ce', top: '#f7f5ef' });
      const wall: Deco[] = [...row(6, 0.13, 0.04, 0.06, 0.15, '#aab4c4', 'arch')];
      m.box({ z: 0.07, w: 0.84, d: 0.46, h: 0.25, c: MARBLE, front: wall, side: row(3, 0.13, 0.04, 0.06, 0.15, '#aab4c4', 'arch') });
      m.box({ y: 0.21, z: 0.07, w: 0.26, d: 0.16, h: 0.35, c: '#fffdf7', front: [[0, 0, 0.17, 0.29, '#8b97ab', 'arch'], [0, 0, 0.1, 0.2, '#5f6b80', 'arch']] });
      m.roof({ y: 0.21, z: 0.42, w: 0.28, d: 0.18, h: 0.06, c: MARBLE });
      // The great dome on its drum of columns, and the angel on top.
      m.box({ z: 0.32, w: 0.36, d: 0.36, h: 0.08, c: MARBLE });
      m.turn({ z: 0.4, n: 16, c: '#fffdf7', c2: '#b8c1cf', p: [[0.16, 0], [0.16, 0.15]] });
      m.turn({ z: 0.55, n: 16, c: MARBLE, p: [[0.185, 0], [0.185, 0.025]] });
      dome(m, 0, 0, 0.575, 0.175, '#fdfbf5', 1.12, 18);
      m.turn({ z: 0.76, n: 8, c: MARBLE, p: [[0.04, 0], [0.04, 0.06], [0.055, 0.07], [0, 0.11]] });
      m.turn({ z: 0.87, n: 6, c: '#3b3f46', p: [[0.02, 0], [0.028, 0.06], [0, 0.13]] });
      m.sheet([[-0.07, 0, 0.98], [0, 0, 0.93], [0.07, 0, 0.98], [0, 0, 0.95]], '#3b3f46', { bias: 0.1 });
      four(0.36, 0.17, (x, y) => {
        m.box({ x, y, z: 0.07, w: 0.15, d: 0.15, h: 0.36, c: '#fffdf7', front: [[0, 0.05, 0.06, 0.14, '#aab4c4', 'arch'], [0, 0.24, 0.06, 0.07, '#aab4c4', 'arch']], side: [[0, 0.05, 0.06, 0.14, '#aab4c4', 'arch']] });
        pavilion(m, x, y, 0.43, 0.055, MARBLE);
      });
    },
  },
  Hyderabad: {
    name: 'Charminar',
    build(m) {
      const c = '#ecd7a6';
      const arches: Deco[] = [[0, 0, 0.3, 0.4, '#d2b276', 'point'], [0, 0, 0.24, 0.35, '#6d4c2c', 'point'], ...row(5, 0.09, 0.45, 0.055, 0.08, '#a07a45', 'arch')];
      m.box({ w: 0.86, d: 0.82, h: 0.05, c: '#c4b595' });
      m.box({ z: 0.05, w: 0.5, d: 0.48, h: 0.56, c, front: arches, side: arches });
      m.box({ z: 0.61, w: 0.56, d: 0.54, h: 0.035, c: '#fbedc7' });
      m.box({ z: 0.645, w: 0.36, d: 0.34, h: 0.1, c, front: row(5, 0.065, 0.015, 0.04, 0.07, '#a07a45', 'arch'), side: row(5, 0.06, 0.015, 0.04, 0.07, '#a07a45', 'arch') });
      battlements(m, 0, 0.24, 0.645, 0.5, 8, '#fbedc7');
      four(0.27, 0.26, (x, y) => minaret(m, x, y, 0.05, 0.92, 0.062, '#f4e2b6', 4));
    },
  },
  Chennai: {
    name: 'Kapaleeshwarar Temple',
    build(m) {
      m.box({ w: 0.9, d: 0.66, h: 0.05, c: '#b9a78a' });
      m.box({ z: 0.05, w: 0.76, d: 0.46, h: 0.2, c: '#d9b98a', front: [[0, 0, 0.17, 0.19, '#4a2c1a'], ...row(2, 0.5, 0.03, 0.08, 0.13, '#a87f4c')], side: row(2, 0.2, 0.03, 0.08, 0.13, '#a87f4c') });
      // The gate tower: floor upon floor of painted figures.
      const paint = ['#2fa8a0', '#e2574c', '#f2b632', '#4d7fd1', '#e07fb0', '#58b368', '#f4efe0'];
      let z = 0.25;
      for (let i = 0; i < 6; i++) {
        const w = 0.68 - i * 0.082;
        const d = 0.4 - i * 0.045;
        const n = 8 - i;
        m.box({ z, w, d, h: 0.105, c: ['#e8806f', '#62bdb5', '#f0c559', '#7fa6e0', '#e79cc0', '#7ec98b'][i], front: Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * (w / n), 0.012, (w / n) * 0.62, 0.08, k === (n - 1) / 2 ? '#4a2c1a' : paint[(k * 3 + i) % 7], 'arch'] as const), side: Array.from({ length: 4 }, (_, k) => [(k - 1.5) * (d / 4), 0.012, (d / 4) * 0.6, 0.08, paint[(k + i * 2) % 7], 'arch'] as const), taper: 0.018 });
        m.box({ z: z + 0.105, w: w - 0.01, d: d + 0.01, h: 0.018, c: '#fbe9bd' });
        z += 0.123;
      }
      // A barrel on top, with a row of golden pots.
      m.box({ z, w: 0.24, d: 0.15, h: 0.05, c: '#e2574c', top: '#f2b632' });
      m.roof({ z: z + 0.05, w: 0.28, d: 0.16, h: 0.09, c: '#3f9d95', gable: '#f2b632' });
      for (const x of [-0.09, -0.03, 0.03, 0.09]) m.turn({ x, z: z + 0.13, n: 6, c: GOLD, p: [[0.014, 0], [0.02, 0.025], [0, 0.08]], bias: 0.08 });
    },
  },
  Bengaluru: {
    name: 'Vidhana Soudha',
    build(m) {
      const c = '#d6d0c4';
      for (let i = 0; i < 4; i++) m.box({ y: 0.36 - i * 0.05, w: 0.42, d: 0.08, h: 0.03 + i * 0.03, c: '#e8e3d8' });
      m.box({ y: -0.06, w: 0.98, d: 0.52, h: 0.1, c: '#bdb6a8' });
      const wall = [...row(11, 0.084, 0.03, 0.045, 0.1, '#7f8794'), ...row(11, 0.084, 0.17, 0.045, 0.1, '#7f8794')];
      m.box({ y: -0.08, z: 0.1, w: 0.96, d: 0.4, h: 0.32, c, front: wall, side: [...row(4, 0.09, 0.03, 0.045, 0.1, '#7f8794'), ...row(4, 0.09, 0.17, 0.045, 0.1, '#7f8794')] });
      // The porch: tall columns under a gable.
      for (let k = 0; k < 7; k++) m.turn({ x: (k - 3) * 0.062, y: 0.19, z: 0.1, n: 8, c: '#f3efe6', p: [[0.018, 0], [0.016, 0.3]], bias: 0.03 });
      m.box({ y: 0.14, z: 0.4, w: 0.44, d: 0.18, h: 0.04, c: '#efeade', bias: 0.03 });
      m.box({ y: 0.08, z: 0.1, w: 0.4, d: 0.05, h: 0.3, c: '#a39c8f' });
      m.box({ y: -0.04, z: 0.44, w: 0.3, d: 0.28, h: 0.09, c });
      m.turn({ y: -0.04, z: 0.53, n: 14, c: '#e8e3d8', c2: '#b5ae9f', p: [[0.12, 0], [0.12, 0.11]] });
      dome(m, 0, -0.04, 0.64, 0.135, '#e9e4d8', 1.05, 16);
      m.turn({ y: -0.04, z: 0.77, n: 8, c: GOLD, p: [[0.035, 0], [0.03, 0.07], [0.045, 0.09], [0.02, 0.15], [0, 0.17]] });
      for (const x of [-0.41, 0.41]) {
        m.box({ x, y: -0.08, z: 0.42, w: 0.12, d: 0.14, h: 0.06, c });
        dome(m, x, -0.08, 0.48, 0.065, '#e9e4d8', 1.15, 10);
      }
    },
  },
  Delhi: {
    name: 'Qutub Minar',
    build(m) {
      m.box({ w: 0.86, d: 0.8, h: 0.05, c: '#a89f8c', top: '#8fae6c' });
      // Five storeys: red sandstone, the last two with marble; a balcony round each.
      const storeys = [[0.2, 0.17, 0.42, '#c9623f', '#a94a2c'], [0.16, 0.14, 0.27, '#d0704b', '#b25434'], [0.13, 0.112, 0.21, '#c9623f', '#a94a2c'], [0.103, 0.088, 0.17, MARBLE, '#d98a66'], [0.08, 0.062, 0.15, '#d0704b', MARBLE]] as const;
      let z = 0.05;
      storeys.forEach(([r0, r1, h, c, c2], i) => {
        m.turn({ x: -0.1, y: -0.05, z, n: 24, c, c2, p: [[r0, 0], [r1, h]], bias: i * 0.02 });
        z += h;
        m.turn({ x: -0.1, y: -0.05, z: z - 0.035, n: 20, c: '#e8b48f', p: [[r1 * 0.98, 0], [r1 * 1.3, 0.03], [r1 * 1.3, 0.055], [r1, 0.057]], bias: i * 0.02 + 0.015 });
      });
      dome(m, -0.1, -0.05, z + 0.015, 0.055, '#e8d9b8', 0.9, 12);
      // The ruined arch and the iron pillar beside it.
      m.box({ x: 0.27, y: 0.14, z: 0.05, w: 0.28, d: 0.09, h: 0.34, c: '#c7805a', front: [[0, 0, 0.15, 0.26, '#8fae6c', 'point']] });
      m.box({ x: 0.17, y: 0.14, z: 0.39, w: 0.08, d: 0.09, h: 0.06, c: '#c7805a' });
      m.turn({ x: 0.3, y: 0.32, z: 0.05, n: 8, c: '#4b5563', p: [[0.022, 0], [0.018, 0.24], [0.032, 0.27], [0.02, 0.3]] });
      tree(m, 0.3, -0.24, 1);
    },
  },
  Mumbai: {
    name: 'Gateway of India',
    build(m) {
      const c = '#e0b878';
      const deep = '#b98d52';
      m.box({ y: 0.42, w: 0.98, d: 0.16, h: 0.03, c: '#3f9fd1', top: '#5ec0ea', bias: -0.2 });
      m.box({ y: -0.04, w: 0.96, d: 0.76, h: 0.06, c: '#c9b48c' });
      m.box({ z: 0.06, w: 0.8, d: 0.34, h: 0.5, c, front: [[0, 0, 0.3, 0.44, '#f0d2a0'], [0, 0, 0.23, 0.38, '#6e4d2a', 'point'], ...row(2, 0.56, 0, 0.13, 0.25, '#7d5a33', 'point'), ...row(2, 0.56, 0.3, 0.12, 0.09, deep)], side: [[0, 0, 0.14, 0.28, '#7d5a33', 'point'], [0, 0.33, 0.2, 0.06, deep]] });
      m.box({ z: 0.56, w: 0.84, d: 0.38, h: 0.03, c: '#f0d2a0' });
      m.box({ z: 0.59, w: 0.44, d: 0.32, h: 0.12, c, front: row(5, 0.08, 0.02, 0.05, 0.07, deep, 'arch'), side: row(3, 0.08, 0.02, 0.05, 0.07, deep, 'arch') });
      dome(m, 0, 0, 0.71, 0.12, '#ecca90', 0.8);
      // Its four turrets.
      four(0.23, 0.15, (x, y) => {
        m.turn({ x, y, z: 0.06, n: 8, c: '#e9c58a', p: [[0.055, 0], [0.05, 0.66]] });
        pavilion(m, x, y, 0.72, 0.05, '#f0d2a0');
      });
      m.box({ x: 0.3, y: 0.42, z: 0.03, w: 0.2, d: 0.08, h: 0.05, c: '#ffffff', top: '#d9482b', taper: -0.012 });
    },
  },
};
const OTHER: Record<string, Landmark> = {
  Railway: {
    name: 'Railway station',
    build(m) {
      m.box({ w: 0.98, d: 0.8, h: 0.03, c: '#8b7a66' });
      m.box({ y: -0.24, z: 0.03, w: 0.94, d: 0.24, h: 0.26, c: '#b94a36', front: row(6, 0.15, 0.03, 0.08, 0.16, '#fbe3b9', 'arch'), top: '#d9c4a0' });
      m.box({ y: -0.24, z: 0.29, w: 0.2, d: 0.22, h: 0.34, c: '#c95a44', front: [[0, 0.15, 0.13, 0.13, '#ffffff', 'round'], [0, 0.17, 0.012, 0.05, DARK]] });
      m.turn({ y: -0.24, z: 0.63, n: 4, c: '#5b6472', p: [[0.15, 0], [0, 0.19]] });
      for (const y of [0.14, 0.32]) m.box({ y, z: 0.03, w: 0.98, d: 0.02, h: 0.02, c: '#cbd5e1' });
      // The engine under steam.
      m.box({ x: 0.02, y: 0.23, z: 0.07, w: 0.62, d: 0.17, h: 0.06, c: '#2b303b' });
      m.turn({ y: 0.23, z: 0.2, axis: 'x', n: 14, c: '#2f8f52', p: [[0, -0.3], [0.05, -0.295], [0.08, -0.27], [0.08, 0.12]] });
      m.turn({ y: 0.23, z: 0.2, axis: 'x', n: 14, c: '#f2b632', p: [[0, -0.31], [0.035, -0.305], [0.035, -0.29]] });
      for (const x of [-0.18, -0.02]) m.turn({ y: 0.23, z: 0.2, axis: 'x', n: 14, c: '#f2b632', p: [[0.084, x], [0.084, x + 0.018]] });
      m.turn({ x: -0.2, y: 0.23, z: 0.27, n: 8, c: '#23262e', p: [[0.025, 0], [0.025, 0.09], [0.045, 0.13]], bias: 0.05 });
      for (const [x, z, r] of [[-0.16, 0.46, 0.05], [-0.08, 0.55, 0.065], [0.03, 0.62, 0.08]]) ball(m, x, 0.23, z + r, r, '#f4f7fa', true);
      m.box({ x: 0.2, y: 0.23, z: 0.13, w: 0.19, d: 0.18, h: 0.21, c: '#2f8f52', top: '#23262e', front: [[0, 0.09, 0.11, 0.08, GLASS]], side: [[0, 0.09, 0.1, 0.08, GLASS]], bias: 0.04 });
      m.at(0, 0.23, 0.03, (k) => wheels(k, [-0.22, -0.06, 0.1, 0.24], 0.085, 0.055));
    },
  },
  Metro: {
    name: 'Metro line',
    build(m) {
      m.box({ w: 0.98, d: 0.7, h: 0.03, c: '#7f8a99' });
      for (const x of [-0.32, 0.32]) {
        m.turn({ x, z: 0.03, n: 10, c: '#c2c8d1', p: [[0.09, 0], [0.07, 0.36]] });
        m.box({ x, z: 0.37, w: 0.22, d: 0.34, h: 0.06, c: '#d4d9e0', taper: -0.03 });
      }
      m.box({ z: 0.43, w: 0.98, d: 0.4, h: 0.05, c: '#dfe3e9', top: '#8b95a3' });
      m.box({ z: 0.5, w: 0.92, d: 0.24, h: 0.24, c: '#eef2f6', top: '#cfd6de', front: [[0, 0.02, 0.92, 0.045, '#e23b3b'], ...row(7, 0.125, 0.1, 0.085, 0.09, '#28405e')], side: [[0, 0.09, 0.19, 0.11, '#28405e'], [0, 0.02, 0.24, 0.045, '#e23b3b']], bias: 0.04 });
      m.box({ x: -0.28, y: 0.27, z: 0.03, w: 0.18, d: 0.04, h: 0.26, c: '#e23b3b', front: [[0, 0.07, 0.12, 0.12, '#ffffff', 'round']] });
    },
  },
  Airport: {
    name: 'Airport',
    build(m) {
      m.box({ w: 0.98, d: 0.86, h: 0.03, c: '#6b7583', top: '#79869a' });
      for (const x of [-0.36, -0.12, 0.12, 0.36]) m.box({ x, y: 0.2, z: 0.03, w: 0.13, d: 0.03, h: 0.004, c: '#ffffff' });
      m.turn({ x: -0.3, y: -0.28, z: 0.03, n: 10, c: '#d6dce4', p: [[0.075, 0], [0.055, 0.52]] });
      m.turn({ x: -0.3, y: -0.28, z: 0.55, n: 10, c: '#28405e', c2: '#3c6a96', p: [[0.08, 0], [0.14, 0.13]] });
      m.turn({ x: -0.3, y: -0.28, z: 0.68, n: 10, c: '#eef2f6', p: [[0.15, 0], [0.12, 0.05], [0, 0.07]] });
      m.line([-0.3, -0.28, 0.75], [-0.3, -0.28, 0.92], 0.014, '#e23b3b');
      m.box({ x: 0.18, y: -0.3, z: 0.03, w: 0.6, d: 0.2, h: 0.17, c: '#cfd8e2', front: [[0, 0.03, 0.54, 0.1, '#3c6a96']] });
      // A plane that has just left the ground.
      m.at(0.08, 0.1, 0.36, (k) => {
        k.turn({ axis: 'x', n: 14, c: '#ffffff', p: [[0, -0.4], [0.028, -0.385], [0.05, -0.33], [0.06, -0.24], [0.06, 0.14], [0.045, 0.27], [0.018, 0.4], [0, 0.41]] });
        // Wings, engines, the tail.
        for (const s of [-1, 1]) {
          k.sheet([[-0.1, s * 0.05, -0.02], [0.09, s * 0.05, -0.02], [0.24, s * 0.42, 0.03], [0.15, s * 0.42, 0.03]], '#dfe7ef', { bias: s * 0.1 });
          k.sheet([[-0.1, s * 0.05, -0.035], [0.09, s * 0.05, -0.035], [0.24, s * 0.42, 0.025], [0.15, s * 0.42, 0.025]], '#b9c6d4', { bias: s * 0.09 });
          k.turn({ x: 0.0, y: s * 0.2, z: -0.045, axis: 'x', n: 10, c: '#e23b3b', p: [[0, -0.08], [0.026, -0.078], [0.03, -0.03], [0.018, 0.06], [0, 0.065]] });
          k.sheet([[0.27, s * 0.02, 0.02], [0.37, s * 0.02, 0.02], [0.43, s * 0.16, 0.035], [0.37, s * 0.16, 0.035]], '#e23b3b', { bias: s * 0.08 });
          for (let i = 0; i < 6; i++) k.box({ x: -0.2 + i * 0.07, y: s * 0.056, z: 0.004, w: 0.032, d: 0.012, h: 0.026, c: '#28405e', bias: s * 0.14 });
        }
        k.box({ x: 0.335, z: 0.04, w: 0.12, d: 0.014, h: 0.2, c: '#e23b3b', bias: 0.02 });
        k.box({ x: -0.345, z: 0.012, w: 0.03, d: 0.06, h: 0.03, c: '#28405e', bias: 0.05 });
      }, 1, 0, 12);
    },
  },
  Harbour: {
    name: 'Harbour',
    build(m) {
      m.box({ y: 0.08, w: 0.98, d: 0.8, h: 0.03, c: '#3f9fd1', top: '#58bbe6' });
      m.box({ y: -0.36, w: 0.98, d: 0.24, h: 0.1, c: '#9aa3b0' });
      // The ship, loaded.
      m.box({ x: 0.02, y: 0.14, z: 0.03, w: 0.74, d: 0.22, h: 0.15, c: '#c0392b', top: '#8a5a3a', taper: -0.03 });
      m.box({ x: 0.02, y: 0.14, z: 0.14, w: 0.8, d: 0.28, h: 0.05, c: '#22324a', top: '#8a5a3a' });
      ['#f2b632', '#2f8fd1', '#3fa65a', '#e2574c', '#e8eef4', '#f08a3c'].forEach((c, i) => m.box({ x: -0.27 + (i % 3) * 0.155, y: 0.14, z: 0.19 + Math.floor(i / 3) * 0.1, w: 0.145, d: 0.2, h: 0.095, c, bias: 0.05 }));
      m.box({ x: 0.27, y: 0.14, z: 0.19, w: 0.17, d: 0.22, h: 0.26, c: '#f7f9fb', front: [...row(3, 0.05, 0.05, 0.03, 0.05, '#28405e'), [0, 0.16, 0.15, 0.05, '#28405e']], side: [[0, 0.16, 0.18, 0.05, '#28405e']], bias: 0.05 });
      m.turn({ x: 0.27, y: 0.14, z: 0.45, n: 8, c: '#e2574c', p: [[0.04, 0], [0.04, 0.12]], bias: 0.08 });
      // And the crane that loads it.
      for (const x of [-0.38, -0.22]) for (const y of [-0.42, -0.3]) m.line([x, y, 0.1], [-0.3, -0.36, 0.72], 0.022, '#f08a3c');
      m.line([-0.44, -0.4, 0.74], [0.2, 0.06, 0.94], 0.035, '#f08a3c');
      m.line([-0.3, -0.36, 0.72], [-0.3, -0.36, 0.98], 0.03, '#f08a3c');
      m.line([-0.3, -0.36, 0.98], [0.2, 0.06, 0.94], 0.012, '#5b6472');
      m.line([0.12, 0.02, 0.91], [0.12, 0.08, 0.5], 0.01, '#5b6472');
      m.box({ x: 0.12, y: 0.08, z: 0.42, w: 0.14, d: 0.09, h: 0.08, c: '#a855f7', bias: 0.12 });
    },
  },
  'Power grid': {
    name: 'Power grid',
    build(m) {
      m.box({ w: 0.92, d: 0.76, h: 0.04, c: '#9aa3b0', top: '#86b36b' });
      const c = '#7b8696';
      const pylon = (x: number, y: number, s: number): void => {
        const leg = (h: number) => 0.15 * s * (1 - h * 0.82);
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.line([x + a * leg(0), y + b * leg(0), 0.04], [x + a * leg(1), y + b * leg(1), 0.04 + 1.02 * s], 0.02 * s, c);
        for (let i = 0; i < 5; i++) {
          const [h0, h1] = [i / 5, (i + 1) / 5];
          for (const b of [-1, 1]) for (const a of [-1, 1]) m.line([x + a * leg(h0), y + b * leg(h0), 0.04 + 1.02 * s * h0], [x - a * leg(h1), y + b * leg(h1), 0.04 + 1.02 * s * h1], 0.011 * s, '#98a3b3');
        }
        for (const h of [0.72, 0.9]) {
          m.line([x - 0.25 * s, y, 0.04 + 1.02 * s * h], [x + 0.25 * s, y, 0.04 + 1.02 * s * h], 0.02 * s, c);
          for (const a of [-0.24, 0.24]) m.line([x + a * s, y, 0.04 + 1.02 * s * h], [x + a * s, y, 1.02 * s * h - 0.03], 0.025 * s, '#5fc7c0');
        }
      };
      pylon(-0.2, -0.1, 1);
      pylon(0.27, -0.2, 0.72);
      for (const [a, h, k] of [[-0.24, 0.72, 0], [0.24, 0.72, 0], [-0.24, 0.9, 0], [0.24, 0.9, 0]]) m.line([-0.2 + a, -0.1, 1.02 * h - 0.03 + k], [0.27 + a * 0.72, -0.2, 0.72 * h - 0.02], 0.007, '#2b303b');
      // A lamp that is on.
      m.turn({ x: 0.18, y: 0.24, z: 0.04, n: 10, c: '#5b6472', p: [[0.06, 0], [0.07, 0.05], [0.06, 0.09]] });
      m.turn({ x: 0.18, y: 0.24, z: 0.13, n: 14, c: '#ffe27a', p: [[0.055, 0], [0.12, 0.12], [0.135, 0.2], [0.1, 0.3], [0, 0.35]], bright: true });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI;
        m.line([0.18 + Math.cos(a) * 0.17, 0.26, 0.33 + Math.sin(a) * 0.17], [0.18 + Math.cos(a) * 0.23, 0.26, 0.33 + Math.sin(a) * 0.23], 0.018, GOLD);
      }
    },
  },
  'Water works': {
    name: 'Water works',
    build(m) {
      m.box({ w: 0.92, d: 0.8, h: 0.04, c: '#9aa3b0', top: '#86b36b' });
      // The tank on its legs.
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 2 * Math.PI + 0.3;
        const [s, c] = [Math.sin(a), Math.cos(a)];
        m.line([-0.12 + s * 0.24, -0.1 + c * 0.24, 0.04], [-0.12 + s * 0.17, -0.1 + c * 0.17, 0.56], 0.028, '#8a96a6');
        const b = a + Math.PI / 3;
        m.line([-0.12 + s * 0.215, -0.1 + c * 0.215, 0.26], [-0.12 + Math.sin(b) * 0.215, -0.1 + Math.cos(b) * 0.215, 0.26], 0.014, '#a8b3c2');
      }
      m.turn({ x: -0.12, y: -0.1, z: 0.04, n: 8, c: '#6aa9d6', p: [[0.035, 0], [0.035, 0.5]] });
      m.turn({ x: -0.12, y: -0.1, z: 0.54, n: 18, c: '#3b8fd0', rings: ['#2f7dbd', '#4aa3e6', '#e8f3fb', '#4aa3e6', '#d7e3ee'], p: [[0.1, 0], [0.25, 0.08], [0.27, 0.16], [0.27, 0.24], [0.27, 0.32], [0, 0.46]], bias: 0.05 });
      m.turn({ x: -0.12, y: -0.1, z: 0.99, n: 6, c: '#e23b3b', p: [[0.02, 0], [0, 0.09]], bias: 0.06 });
      // The tap, and what comes out of it.
      m.box({ x: 0.3, y: 0.16, z: 0.04, w: 0.09, d: 0.09, h: 0.3, c: '#c3ccd6' });
      m.box({ x: 0.3, y: 0.24, z: 0.29, w: 0.09, d: 0.22, h: 0.08, c: '#d9e0e8', bias: 0.05 });
      m.turn({ x: 0.3, y: 0.17, z: 0.37, n: 8, c: '#e23b3b', p: [[0.07, 0], [0.07, 0.03]], bias: 0.08 });
      m.turn({ x: 0.3, y: 0.32, z: 0.06, n: 8, c: '#7fd0f5', p: [[0.03, 0], [0.024, 0.23]], bright: true, bias: 0.1 });
      m.turn({ x: 0.3, y: 0.33, z: 0.04, n: 12, c: WATER, p: [[0.13, 0], [0.12, 0.02]], bright: true });
    },
  },
};

/** What stands beside a square, if it can be bought. */
export function landmarkOf(square: number): Landmark | null {
  const { name, kind } = SQUARES[square];
  return kind === 'city' ? CITY[name] : (OTHER[name] ?? null);
}

/** Built once each: they never change. */
const built = new Map<number, Solid>();
export function landmarkModel(square: number): Solid | null {
  const l = landmarkOf(square);
  if (!l) return null;
  let m = built.get(square);
  if (!m) {
    m = new Solid();
    l.build(m);
    built.set(square, m);
  }
  return m;
}
