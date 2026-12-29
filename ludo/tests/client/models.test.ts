/** The solid models on the Business board: the landmarks, the vehicles, where they stand, and the name tags. */
import { describe, expect, it } from 'vitest';
import { landmarkModel, landmarkOf } from '../../src/client/board/landmarks.js';
import { tagRows } from '../../src/client/board/pieces.js';
import { SPOTS, sightHtml } from '../../src/client/board/sights.js';
import { BRIGHT, MESH_STRIDE, SHINE, Solid, THIN } from '../../src/client/board/solid.js';
import { blockModel, carModel, fountainModel, homesModel, signModel, treeModel } from '../../src/client/board/townModels.js';
import { VEHICLES, vehicleModel } from '../../src/client/board/vehicles.js';
import { DEEDS, SQUARES, squareCell } from '../../src/shared/businessBoard.js';
import type { Color } from '../../src/shared/types.js';

const SIX: Color[] = ['red', 'green', 'yellow', 'blue', 'orange', 'purple'];

/** A canvas that notes what is drawn: every shape's corners and its colour. */
function paper() {
  const shapes: { points: [number, number][]; fill: string }[] = [];
  let points: [number, number][] = [];
  const g = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: '',
    lineCap: '',
    beginPath: () => void (points = []),
    moveTo: (x: number, y: number) => void points.push([x, y]),
    lineTo: (x: number, y: number) => void points.push([x, y]),
    closePath: () => {},
    fill: () => void shapes.push({ points, fill: g.fillStyle }),
    stroke: () => {},
  };
  return { g: g as unknown as CanvasRenderingContext2D, shapes };
}
const view = { yaw: 0, up: 30, ox: 0, oy: 0, scale: 1 };

describe('solid models', () => {
  const box = () => new Solid().box({ w: 1, d: 1, h: 1, c: '#808080' });

  it('only what faces you is drawn: of a box seen from the front, its front and its top', () => {
    const p = paper();
    box().draw(p.g, view);
    expect(p.shapes).toHaveLength(2);
    // Turned, one of its sides comes into view.
    const turned = paper();
    box().draw(turned.g, { ...view, yaw: 30 });
    expect(turned.shapes).toHaveLength(3);
  });

  it('what stands behind is drawn first, from whichever side you look', () => {
    const two = new Solid().box({ y: -1, w: 1, d: 0.2, h: 1, c: '#ff0000' }).box({ y: 1, w: 1, d: 0.2, h: 1, c: '#0000ff' });
    const last = (yaw: number) => {
      const p = paper();
      two.draw(p.g, { ...view, yaw });
      const [r, , b] = p.shapes.at(-1)!.fill.match(/\d+/g)!.map(Number);
      return r > b ? 'red' : 'blue';
    };
    expect(last(0)).toBe('blue');
    expect(last(180)).toBe('red');
  });

  it('light comes from the upper left: the top is brightest, the right side darkest', () => {
    const light = (yaw: number) => {
      const p = paper();
      box().draw(p.g, { ...view, yaw });
      return p.shapes.map(({ fill, points }) => ({ v: Number(fill.match(/\d+/)![0]), x: points.reduce((n, q) => n + q[0], 0) / points.length }));
    };
    const shades = light(25).sort((a, b) => a.v - b.v);
    expect(shades[0].x).toBeGreaterThan(0);
    expect(new Set(shades.map((s) => s.v)).size).toBe(3);
  });

  it('a part can be put elsewhere, smaller and turned, and says how large it is', () => {
    const m = new Solid().at(2, 0, 1, (k) => k.box({ x: 1, w: 0.2, d: 0.2, h: 1, c: '#123456' }), 0.5, 90);
    expect(m.extent.high).toBeCloseTo(1.5);
    // One to the right, turned a quarter: towards you.
    expect(m.extent.wide).toBeCloseTo(Math.hypot(2.05, 0.55), 1);
    expect(new Solid().extent).toEqual({ high: 0, wide: 0 });
  });
});

describe('the fine drawing, for the graphics card', () => {
  /** The corners of a mesh: where, which way the surface looks, what it is made of. */
  const corners = (m: Solid) => {
    const mesh = m.mesh();
    expect(mesh.length % (3 * MESH_STRIDE)).toBe(0);
    return Array.from({ length: mesh.length / MESH_STRIDE }, (_, i) => ({ at: [...mesh.slice(i * MESH_STRIDE, i * MESH_STRIDE + 3)], n: [...mesh.slice(i * MESH_STRIDE + 3, i * MESH_STRIDE + 6)], kind: mesh[i * MESH_STRIDE + 9] }));
  };

  it('a box has rounded edges: directions in between, and nothing outside the box', () => {
    const all = corners(new Solid().box({ w: 1, d: 1, h: 1, c: '#808080' }));
    for (const { at, n } of all) {
      expect(Math.max(Math.abs(at[0]), Math.abs(at[1]))).toBeLessThanOrEqual(0.50001);
      expect(at[2]).toBeGreaterThanOrEqual(-1e-6);
      expect(Math.hypot(...n)).toBeCloseTo(1, 4);
      // It looks outwards.
      expect(at[0] * n[0] + at[1] * n[1] + (at[2] - 0.5) * n[2]).toBeGreaterThan(0);
    }
    // The very corners are gone.
    expect(all.some(({ at }) => Math.abs(at[0]) > 0.4999 && Math.abs(at[1]) > 0.4999)).toBe(false);
  });

  it('a turned shape is round and follows its outline; a cut stone keeps its edges', () => {
    const ball = Array.from({ length: 7 }, (_, i) => [Math.max(0, Math.sin((i / 6) * Math.PI)), 1 - Math.cos((i / 6) * Math.PI)] as const);
    for (const { at, n } of corners(new Solid().turn({ c: '#808080', p: ball }))) {
      expect(Math.hypot(at[0], at[1], at[2] - 1)).toBeGreaterThan(0.94);
      expect(Math.hypot(at[0], at[1], at[2] - 1)).toBeLessThan(1.02);
      // On a ball the surface looks away from its middle.
      expect(at[0] * n[0] + at[1] * n[1] + (at[2] - 1) * n[2]).toBeGreaterThan(0.93);
    }
    const looks = (hard: boolean) => new Set(corners(new Solid().turn({ c: '#808080', n: 8, hard, p: [[0.3, 0], [0, 0.5]] })).map(({ n }) => n.map((v) => v.toFixed(2)).join())).size;
    expect(looks(true)).toBe(8);
    expect(looks(false)).toBeGreaterThan(16);
  });

  it('lying down, raised, thin, bright and shiny parts come out as they should', () => {
    const lying = corners(new Solid().turn({ c: '#808080', axis: 'x', p: [[0.1, -1], [0.1, 1]] }));
    expect(Math.max(...lying.map(({ at }) => at[0]))).toBeCloseTo(1);
    expect(Math.max(...lying.map(({ at }) => at[2]))).toBeLessThan(0.11);
    const raised = corners(new Solid().at(0, 0, 0, (m) => m.line([0, 0, 0], [1, 0, 0], 0.01, '#808080'), 1, 0, 90));
    expect(Math.max(...raised.map(({ at }) => at[2]))).toBeCloseTo(1, 1);
    const sheet = corners(new Solid().sheet([[0, 0, 0], [1, 0, 0], [0, 0, 1]], '#f2b632', { bright: true }));
    expect(sheet.map((c) => c.kind)).toEqual(Array(3).fill(BRIGHT + THIN + SHINE));
  });

  it('every model has one, of sound numbers, that a phone can hold', () => {
    const town = [0, 1, 2, 3].map((k) => blockModel(k, 6));
    const all = [...DEEDS.map((i) => landmarkModel(i)!), ...SIX.map((c) => vehicleModel(c)!), ...town, homesModel(4, true), homesModel(5, false), treeModel(0), treeModel(1), carModel('#f43f5e'), fountainModel(), signModel()];
    let triangles = 0;
    for (const m of all) {
      const mesh = m.mesh();
      expect(mesh.every(Number.isFinite)).toBe(true);
      triangles += mesh.length / MESH_STRIDE / 3;
    }
    expect(triangles).toBeLessThan(180_000);
  });
});

describe('landmarks', () => {
  it('every property has its own, and nothing else has one', () => {
    const names = DEEDS.map((i) => landmarkOf(i)?.name);
    expect(names.every(Boolean)).toBe(true);
    expect(new Set(names).size).toBe(DEEDS.length);
    SQUARES.forEach((_, i) => expect(Boolean(landmarkModel(i)), SQUARES[i].name).toBe(DEEDS.includes(i)));
    const of = (city: string) => landmarkOf(SQUARES.findIndex((s) => s.name === city))!.name;
    expect([of('Delhi'), of('Kolkata'), of('Agra'), of('Mumbai')]).toEqual(['Qutub Minar', 'Victoria Memorial', 'Taj Mahal', 'Gateway of India']);
  });

  it('they are built from sound numbers, fit on their plots, and are light enough to draw all at once', () => {
    let faces = 0;
    for (const i of DEEDS) {
      const m = landmarkModel(i)!;
      const p = paper();
      m.draw(p.g, { ...view, yaw: 20 });
      expect(p.shapes.length, SQUARES[i].name).toBeGreaterThan(20);
      expect(p.shapes.every((s) => !/NaN/.test(s.fill) && s.points.flat().every(Number.isFinite)), SQUARES[i].name).toBe(true);
      expect(m.extent.high, SQUARES[i].name).toBeGreaterThan(0.6);
      expect(m.extent.high, SQUARES[i].name).toBeLessThan(1.45);
      expect(m.extent.wide, SQUARES[i].name).toBeLessThan(0.85);
      faces += m.size;
    }
    expect(faces).toBeLessThan(15_000);
  });

  it('their plots lie inside the board, near their squares, and never on each other', () => {
    expect([...SPOTS.keys()].sort((a, b) => a - b)).toEqual([...DEEDS].sort((a, b) => a - b));
    const all = [...SPOTS];
    for (const [i, s] of all) {
      expect(s.x - s.size / 2, SQUARES[i].name).toBeGreaterThanOrEqual(1);
      expect(s.x + s.size / 2, SQUARES[i].name).toBeLessThanOrEqual(8);
      expect(s.y - s.size / 2, SQUARES[i].name).toBeGreaterThanOrEqual(1);
      expect(s.y + s.size / 2, SQUARES[i].name).toBeLessThanOrEqual(12);
      const [c, r] = squareCell(i);
      expect(Math.hypot(c + 0.5 - s.x, r + 0.5 - s.y), SQUARES[i].name).toBeLessThan(1.75);
    }
    for (const [i, a] of all)
      for (const [j, b] of all) if (i < j) expect(Math.abs(a.x - b.x) > 0.66 || Math.abs(a.y - b.y) > 0.66, `${SQUARES[i].name} and ${SQUARES[j].name}`).toBe(true);
  });

  it('a card shows the landmark; a square without one shows its sign', () => {
    expect(sightHtml(37)).toContain('data-sight="37"');
    expect(sightHtml(0)).toContain(SQUARES[0].icon);
  });
});

it('everyone has a vehicle of their own, whatever their colour', () => {
  expect(new Set(SIX.map((c) => VEHICLES[c]?.name)).size).toBe(6);
  for (const c of SIX) {
    const m = vehicleModel(c)!;
    const p = paper();
    m.draw(p.g, { ...view, yaw: 160 });
    expect(p.shapes.length).toBeGreaterThan(20);
    expect(m.extent.wide).toBeLessThan(0.6);
  }
});

describe('name tags', () => {
  it('alone: right over the piece; at the edge they move onto the board', () => {
    expect(tagRows([{ x: 4.5, y: 3, w: 1.4 }], 9)).toEqual([{ row: 0, aside: 0 }]);
    expect(tagRows([{ x: 0.5, y: 3, w: 1.6 }], 9)[0].aside).toBeCloseTo(0.3);
    expect(tagRows([{ x: 8.5, y: 3, w: 1.6 }], 9)[0].aside).toBeCloseTo(-0.3);
  });

  it('six on one square: six rows, and none covers another', () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ x: 8.3 + (i % 3) * 0.2, y: i < 3 ? 11.8 : 12.2, w: 1.5 }));
    const out = tagRows(six, 9);
    const at = out.map(({ row }, i) => six[i].y - row * 0.36);
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) expect(Math.abs(at[i] - at[j])).toBeGreaterThan(0.34);
  });

  it('far enough apart nobody moves; side by side the nearer one stays down', () => {
    expect(tagRows([{ x: 1.5, y: 12, w: 1.2 }, { x: 5.5, y: 12, w: 1.2 }], 9).map((t) => t.row)).toEqual([0, 0]);
    expect(tagRows([{ x: 4.5, y: 11.8, w: 1.2 }, { x: 5, y: 12.2, w: 1.2 }], 9).map((t) => t.row)).toEqual([0, 0]);
    expect(tagRows([{ x: 4.5, y: 12, w: 1.2 }, { x: 5.4, y: 12, w: 1.2 }], 9).map((t) => t.row)).toEqual([0, 1]);
  });
});
