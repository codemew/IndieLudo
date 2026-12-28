import type { Color } from '../../shared/types.js';
import { Solid } from './solid.js';

/** The players' vehicles in Business: everyone drives their own, painted in their colour. Each looks to the right (+x) and is about a square long. */
export interface Vehicle {
  name: string;
  /** The same as an emoji, for lists and for the flat board. */
  icon: string;
  build: (m: Solid) => void;
}

const TYRE = '#1f2430';
const GLASS = '#bfe6f7';
const LAMP = '#fff3b0';

const wheels = (m: Solid, xs: readonly number[], w: number, r: number): void => {
  for (const x of xs) for (const s of [-1, 1]) m.wheel(x, s * w, r, r, 0.07, TYRE, '#e2e8f0', true);
};

export const VEHICLES: Partial<Record<Color, Vehicle>> = {
  red: {
    name: 'auto-rickshaw',
    icon: '🛺',
    build(m) {
      const [c, dark] = ['#ef3340', '#a3121f'];
      wheels(m, [-0.22], 0.2, 0.1);
      m.wheel(0.3, 0, 0.09, 0.09, 0.07, TYRE, '#e2e8f0', true);
      m.box({ x: -0.06, z: 0.09, w: 0.62, d: 0.42, h: 0.17, c, side: [[0, 0.03, 0.3, 0.08, dark]] });
      m.box({ x: 0.3, z: 0.09, w: 0.14, d: 0.3, h: 0.24, c, side: [[0, 0.12, 0.09, 0.09, LAMP, 'round']], taper: 0.02 });
      // Open sides, a windscreen, a round canopy.
      m.box({ x: -0.22, z: 0.26, w: 0.24, d: 0.36, h: 0.12, c: '#374151' });
      for (const y of [-0.19, 0.19]) for (const x of [-0.32, 0.03]) m.line([x, y, 0.24], [x, y, 0.55], 0.025, '#374151');
      m.sheet([[0.24, -0.18, 0.32], [0.24, 0.18, 0.32], [0.14, 0.18, 0.56], [0.14, -0.18, 0.56]], GLASS, { bright: true, bias: 0.05 });
      m.box({ x: -0.09, z: 0.55, w: 0.52, d: 0.44, h: 0.07, c: '#ffd23f', taper: 0.03, bias: 0.1 });
      m.box({ x: -0.09, z: 0.62, w: 0.42, d: 0.36, h: 0.04, c: '#ffdf73', taper: 0.05, bias: 0.12 });
    },
  },
  green: {
    name: 'bus',
    icon: '🚌',
    build(m) {
      const [c, dark] = ['#1faa59', '#0f7a3c'];
      wheels(m, [-0.27, 0.27], 0.19, 0.09);
      const windows = (z: number) => Array.from({ length: 5 }, (_, i) => [(i - 2) * 0.16, z, 0.12, 0.11, GLASS] as const);
      m.box({ z: 0.08, w: 0.88, d: 0.38, h: 0.52, c, top: '#e9f7ee', front: [...windows(0.13), ...windows(0.36), [0, 0.28, 0.88, 0.05, '#fdf3d0']], side: [[0, 0.12, 0.3, 0.13, GLASS], [0, 0.35, 0.3, 0.12, GLASS], [-0.12, 0.03, 0.06, 0.05, LAMP, 'round'], [0.12, 0.03, 0.06, 0.05, LAMP, 'round']] });
      m.box({ x: 0.0, z: 0.6, w: 0.5, d: 0.2, h: 0.04, c: dark, bias: 0.05 });
    },
  },
  yellow: {
    name: 'taxi',
    icon: '🚕',
    build(m) {
      const [c, dark] = ['#f7b500', '#1f2430'];
      wheels(m, [-0.25, 0.25], 0.19, 0.09);
      m.box({ z: 0.08, w: 0.86, d: 0.38, h: 0.17, c, front: [[0, 0.06, 0.86, 0.035, dark], [0, 0.1, 0.012, 0.07, dark]], side: [[-0.12, 0.06, 0.08, 0.07, LAMP, 'round'], [0.12, 0.06, 0.08, 0.07, LAMP, 'round'], [0, 0.04, 0.13, 0.06, dark]] });
      m.box({ x: -0.04, z: 0.25, w: 0.52, d: 0.35, h: 0.18, c, top: dark, taper: 0.05, front: [[-0.11, 0.03, 0.19, 0.12, GLASS], [0.11, 0.03, 0.19, 0.12, GLASS]], side: [[0, 0.03, 0.28, 0.12, GLASS]], bias: 0.05 });
      m.box({ x: -0.04, z: 0.43, w: 0.1, d: 0.2, h: 0.07, c: '#fff7d6', side: [[0, 0.015, 0.15, 0.04, '#e23b3b']], bias: 0.1 });
    },
  },
  blue: {
    name: 'steam engine',
    icon: '🚂',
    build(m) {
      const [c, dark] = ['#2563eb', '#173a9c'];
      wheels(m, [-0.27, -0.08, 0.1], 0.17, 0.09);
      wheels(m, [0.29], 0.15, 0.06);
      m.box({ z: 0.1, w: 0.84, d: 0.32, h: 0.07, c: '#23262e' });
      m.at(0.1, 0, 0.31, (k) => {
        const at = (t: number, x: number): readonly [number, number, number] => [x, Math.cos(t) * 0.14, Math.sin(t) * 0.14];
        for (let i = 0; i < 14; i++) {
          const [a, b] = [(i / 14) * 2 * Math.PI, ((i + 1) / 14) * 2 * Math.PI];
          k.sheet([at(a, -0.22), at(b, -0.22), at(b, 0.24), at(a, 0.24)], c);
        }
        k.wheel(0.245, 0, 0, 0.145, 0.03, dark, '#f2b632');
      });
      m.box({ x: -0.26, z: 0.17, w: 0.26, d: 0.36, h: 0.36, c, front: [[0, 0.17, 0.15, 0.13, GLASS]], side: [[0, 0.17, 0.2, 0.13, GLASS]] });
      m.box({ x: -0.26, z: 0.53, w: 0.34, d: 0.42, h: 0.04, c: dark, bias: 0.06 });
      m.turn({ x: 0.24, z: 0.42, n: 10, c: '#23262e', p: [[0.045, 0], [0.045, 0.11], [0.08, 0.19], [0.08, 0.21]], bias: 0.08 });
      m.turn({ x: 0.04, z: 0.43, n: 10, c: '#f2b632', p: [[0.05, 0], [0.05, 0.05], [0, 0.09]], bias: 0.08 });
      m.box({ x: 0.45, z: 0.05, w: 0.06, d: 0.3, h: 0.1, c: '#e23b3b', taper: 0.02 });
    },
  },
  purple: {
    name: 'scooter',
    icon: '🛵',
    build(m) {
      const [c, dark] = ['#a13be0', '#6d1fa3'];
      m.wheel(-0.27, 0, 0.12, 0.12, 0.09, TYRE, '#e2e8f0', true);
      m.wheel(0.33, 0, 0.12, 0.12, 0.09, TYRE, '#e2e8f0', true);
      m.box({ x: -0.22, z: 0.16, w: 0.34, d: 0.24, h: 0.2, c, taper: 0.035, front: [[-0.04, 0.05, 0.13, 0.07, dark, 'round']] });
      m.box({ x: 0.05, z: 0.12, w: 0.3, d: 0.18, h: 0.05, c: dark });
      m.box({ x: 0.24, z: 0.14, w: 0.07, d: 0.26, h: 0.36, c, taper: 0.015 });
      m.box({ x: -0.2, z: 0.36, w: 0.36, d: 0.2, h: 0.07, c: '#3b2a24', bias: 0.04 });
      m.line([0.24, -0.17, 0.57], [0.24, 0.17, 0.57], 0.035, '#374151');
      m.line([0.27, 0, 0.5], [0.33, 0, 0.13], 0.035, '#94a3b8');
      m.box({ x: 0.29, z: 0.47, w: 0.08, d: 0.14, h: 0.12, c, side: [[0, 0.02, 0.09, 0.08, LAMP, 'round']], bias: 0.05 });
      m.sheet([[0.3, -0.1, 0.59], [0.3, 0.1, 0.59], [0.24, 0.08, 0.76], [0.24, -0.08, 0.76]], GLASS, { bright: true, bias: 0.06 });
      // A box for the shopping.
      m.box({ x: -0.36, z: 0.43, w: 0.18, d: 0.2, h: 0.16, c: '#ffd23f', top: '#ffe58a', bias: 0.03 });
    },
  },
  orange: {
    name: 'truck',
    icon: '🚚',
    build(m) {
      const [c, dark] = ['#f97316', '#b44a06'];
      wheels(m, [-0.3, -0.12, 0.29], 0.19, 0.095);
      m.box({ z: 0.09, w: 0.88, d: 0.3, h: 0.06, c: '#23262e' });
      // Painted all over, as trucks here are.
      m.box({ x: -0.16, z: 0.15, w: 0.56, d: 0.4, h: 0.36, c, top: '#fdba74', front: [[0, 0.03, 0.5, 0.05, '#ffd23f'], [0, 0.29, 0.5, 0.04, '#1faa59'], [-0.15, 0.11, 0.12, 0.15, '#ffd23f', 'round'], [0, 0.11, 0.12, 0.15, '#ffffff', 'round'], [0.15, 0.11, 0.12, 0.15, '#ffd23f', 'round']], side: [[0, 0.06, 0.3, 0.24, dark]] });
      m.box({ x: 0.28, z: 0.12, w: 0.26, d: 0.38, h: 0.34, c, front: [[0.02, 0.17, 0.15, 0.12, GLASS]], side: [[0, 0.17, 0.3, 0.13, GLASS], [-0.12, 0.05, 0.07, 0.07, LAMP, 'round'], [0.12, 0.05, 0.07, 0.07, LAMP, 'round']] });
      m.box({ x: 0.3, z: 0.46, w: 0.24, d: 0.42, h: 0.09, c: '#1faa59', side: [[0, 0.015, 0.34, 0.055, '#ffd23f']], bias: 0.05 });
    },
  },
};

const built = new Map<Color, Solid>();
export function vehicleModel(color: Color): Solid | null {
  const v = VEHICLES[color];
  if (!v) return null;
  let m = built.get(color);
  if (!m) {
    m = new Solid();
    v.build(m);
    built.set(color, m);
  }
  return m;
}
