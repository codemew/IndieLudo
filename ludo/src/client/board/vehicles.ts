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
      wheels(m, [-0.24], 0.19, 0.1);
      m.wheel(0.32, 0, 0.09, 0.09, 0.07, TYRE, '#e2e8f0', true);
      m.box({ x: -0.1, z: 0.08, w: 0.58, d: 0.4, h: 0.17, c, side: [[0, 0.03, 0.3, 0.08, dark]] });
      // The nose, round and low, with its lamp.
      m.box({ x: 0.22, z: 0.09, w: 0.16, d: 0.36, h: 0.24, c, taper: 0.02 });
      m.turn({ x: 0.3, z: 0.1, n: 14, c, p: [[0.13, 0], [0.135, 0.1], [0.12, 0.2], [0.07, 0.25], [0, 0.265]] });
      m.turn({ x: 0.41, z: 0.24, axis: 'x', n: 10, c: LAMP, p: [[0.045, 0], [0.04, 0.025], [0, 0.035]], bright: true });
      // Open sides, a bench, a windscreen, and the round canopy.
      m.box({ x: -0.27, z: 0.25, w: 0.12, d: 0.34, h: 0.17, c: '#374151', taper: 0.015 });
      m.box({ x: -0.16, z: 0.25, w: 0.18, d: 0.34, h: 0.06, c: '#4b5563' });
      for (const y of [-0.175, 0.175]) {
        m.line([-0.34, y, 0.24], [-0.33, y, 0.56], 0.026, '#1f2937');
        m.line([0.0, y, 0.24], [0.02, y, 0.56], 0.022, '#1f2937');
        m.line([0.25, y * 0.9, 0.32], [0.15, y, 0.57], 0.024, '#1f2937');
      }
      m.sheet([[0.25, -0.15, 0.33], [0.25, 0.15, 0.33], [0.155, 0.165, 0.56], [0.155, -0.165, 0.56]], GLASS, { bright: true, bias: 0.05 });
      m.box({ x: -0.09, z: 0.55, w: 0.54, d: 0.42, h: 0.05, c: '#ffd23f', taper: 0.015, bias: 0.1 });
      m.box({ x: -0.09, z: 0.6, w: 0.5, d: 0.38, h: 0.045, c: '#ffd23f', taper: 0.05, bias: 0.12 });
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
      // The good old round one: a belly, a bonnet and a boot, chrome at both ends.
      m.box({ z: 0.08, w: 0.88, d: 0.38, h: 0.1, c, front: [[0, 0.055, 0.88, 0.03, dark], [0.02, 0.0, 0.01, 0.1, dark]] });
      m.box({ x: 0.27, z: 0.17, w: 0.32, d: 0.34, h: 0.09, c, taper: 0.035 });
      m.box({ x: -0.32, z: 0.17, w: 0.22, d: 0.34, h: 0.08, c, taper: 0.035 });
      m.box({ x: -0.04, z: 0.17, w: 0.54, d: 0.37, h: 0.09, c, front: [[0.02, 0, 0.01, 0.09, dark], [0.08, 0.055, 0.045, 0.014, '#e2e8f0']] });
      m.box({ x: -0.05, z: 0.255, w: 0.5, d: 0.35, h: 0.16, c, top: dark, taper: 0.055, front: [[-0.1, 0.02, 0.17, 0.11, GLASS], [0.1, 0.02, 0.17, 0.11, GLASS]], side: [[0, 0.02, 0.26, 0.11, GLASS]], bias: 0.05 });
      for (const y of [-0.13, 0.13]) {
        m.turn({ x: 0.43, y, z: 0.165, axis: 'x', n: 12, c: '#e2e8f0', p: [[0.05, 0], [0.045, 0.02]] });
        m.turn({ x: 0.445, y, z: 0.165, axis: 'x', n: 12, c: LAMP, p: [[0.036, 0], [0.03, 0.02], [0, 0.028]], bright: true });
        m.box({ x: -0.442, y, z: 0.15, w: 0.012, d: 0.06, h: 0.04, c: '#e23b3b' });
      }
      for (const x of [-0.45, 0.45]) m.box({ x, z: 0.075, w: 0.03, d: 0.4, h: 0.04, c: '#cbd5e1' });
      m.box({ x: -0.05, z: 0.415, w: 0.09, d: 0.19, h: 0.065, c: '#fff7d6', side: [[0, 0.015, 0.14, 0.035, '#e23b3b']], bias: 0.1 });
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
      m.turn({ x: 0.1, z: 0.31, axis: 'x', n: 18, c, p: [[0.145, -0.24], [0.145, 0.22], [0.125, 0.25], [0.06, 0.275], [0, 0.28]] });
      m.turn({ x: 0.1, z: 0.31, axis: 'x', n: 16, c: '#f2b632', p: [[0.05, 0.27], [0.045, 0.29], [0, 0.295]], bias: 0.05 });
      for (const x of [-0.06, 0.12]) m.turn({ x: 0.1, z: 0.31, axis: 'x', n: 18, c: '#f2b632', p: [[0.15, x], [0.15, x + 0.022]], bias: 0.02 });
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
