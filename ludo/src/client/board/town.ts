import type { Cell } from '../../shared/board.js';
import { BOARD_COLS, BOARD_ROWS, HOTEL, SQUARES, deedAt, rupees, squareCell } from '../../shared/businessBoard.js';
import { esc } from '../ui.js';
import { boxHtml } from './props.js';
import { SPOTS, type Spot } from './sights.js';

/** The drawing of the Business board: its squares, the houses on them, the landmarks' plots, and the town in the middle. */

export type Side = 'bottom' | 'left' | 'top' | 'right' | 'corner';

/** Which side of the board a square is on: its colour band faces the middle. */
export function sideOf(i: number): Side {
  const [c, r] = squareCell(i);
  const edgeX = c === 0 || c === BOARD_COLS - 1;
  const edgeY = r === 0 || r === BOARD_ROWS - 1;
  if (edgeX && edgeY) return 'corner';
  return edgeY ? (r === 0 ? 'top' : 'bottom') : c === 0 ? 'left' : 'right';
}

/** How deep the colour band is, and the owner's strip on the other side, in squares. */
const BAND = 0.22;
const STRIP = 0.09;

/** The box of a square's band, in squares. */
function band(i: number): [x: number, y: number, w: number, h: number] {
  const [c, r] = squareCell(i);
  const side = sideOf(i);
  if (side === 'bottom') return [c, r, 1, BAND];
  if (side === 'top') return [c, r + 1 - BAND, 1, BAND];
  if (side === 'left') return [c + 1 - BAND, r, BAND, 1];
  return [c, r, BAND, 1];
}

const px = (n: number): string => (n * 100).toFixed(1);

/** The ground a landmark stands on, in the colour of its group, with a path to its square. Tapping it (`data-near`) is tapping the square. */
function plot(i: number, { x, y, size }: Spot): string {
  const [c, r] = squareCell(i);
  const [w, h] = [size * 1.08, size * 0.92];
  // The middle of the square's inner edge.
  const [ex, ey] = { left: [1, r + 0.5], right: [BOARD_COLS - 1, r + 0.5], top: [c + 0.5, 1], bottom: [c + 0.5, BOARD_ROWS - 1], corner: [x, y] }[sideOf(i)];
  const sq = SQUARES[i];
  return `<g class="bz-plot ${sq.kind === 'city' ? `g-${sq.group}` : `g-${sq.kind}`}" data-near="${i}"><path d="M${px(ex)} ${px(ey)}L${px(x)} ${px(y)}"/><rect x="${px(x - w / 2)}" y="${px(y - h / 2)}" width="${px(w)}" height="${px(h)}" rx="9"/></g>`;
}

/** "Go to jail" and "Lucky dip" break over two lines; one word shrinks to fit. */
function nameLines(name: string, x: number, y: number, room: number, lift: boolean): string {
  const words = name.split(' ');
  const lines = words.length > 2 ? [words.slice(0, -1).join(' '), words.at(-1)!] : words;
  const size = Math.min(18, (room * 100) / (Math.max(...lines.map((l) => l.length)) * 0.62));
  return lines.map((l, i) => `<text class="bz-name" x="${px(x)}" y="${(y * 100 + (i - (lift ? lines.length - 1 : 0)) * size * 0.98).toFixed(1)}" font-size="${size.toFixed(1)}">${esc(l)}</text>`).join('');
}

export function businessBoardSvg(): string {
  let out = '';
  SQUARES.forEach((sq, i) => {
    const [c, r] = squareCell(i);
    const side = sideOf(i);
    const deed = deedAt(i);
    // The part of the square beside the band, where the writing goes.
    let [x, y, w, h] = [c, r, 1, 1];
    if (sq.kind === 'city') {
      if (side === 'bottom') [y, h] = [r + BAND, 1 - BAND];
      if (side === 'top') h = 1 - BAND;
      if (side === 'left') w = 1 - BAND;
      if (side === 'right') [x, w] = [c + BAND, 1 - BAND];
    }
    // Clear of the owner's strip along the outer edge.
    if (deed) {
      if (side === 'bottom') h -= STRIP;
      if (side === 'top') [y, h] = [y + STRIP * 0.7, h - STRIP * 0.7];
      if (side === 'left') [x, w] = [x + STRIP, w - STRIP];
      if (side === 'right') w -= STRIP;
    }
    const mx = x + w / 2;
    let body = `<rect class="bz-sq" x="${px(c)}" y="${px(r)}" width="100" height="100"/>`;
    if (sq.kind === 'city') {
      const [bx, by, bw, bh] = band(i);
      body += `<rect class="bz-band" x="${px(bx)}" y="${px(by)}" width="${px(bw)}" height="${px(bh)}"/>`;
    }
    const corner = side === 'corner';
    const size = corner ? 50 : sq.kind === 'city' ? 31 : 36;
    body += `<text class="bz-icon" x="${px(mx)}" y="${(y * 100 + (corner ? 52 : size)).toFixed(1)}" font-size="${size}">${sq.icon}</text>`;
    const foot = deed ? rupees(deed.price) : sq.kind === 'tax' ? `Pay ${rupees(sq.amount)}` : '';
    const under = y + h - (foot ? 0.19 : 0.1);
    body += nameLines(sq.name, mx, corner ? r + 0.72 : under, w - 0.03, !corner);
    if (foot) body += `<text class="bz-price" x="${px(mx)}" y="${((y + h) * 100 - 4).toFixed(1)}" font-size="${foot.length > 7 ? 13 : 15.5}">${foot}</text>`;
    out += `<g class="bz-tile k-${sq.kind}${sq.kind === 'city' ? ` g-${sq.group}` : ''}" data-sq="${i}">${body}</g>`;
  });
  return `<svg class="board-svg town-svg" viewBox="0 0 ${BOARD_COLS * 100} ${BOARD_ROWS * 100}" aria-hidden="true">
    <rect class="bz-bg" width="900" height="1300" rx="24"/>
    <rect class="bz-green" x="100" y="100" width="700" height="1100"/>
    <g class="bz-streets"><rect x="236" y="250" width="428" height="352" rx="46"/><path d="M450 250V600"/><rect class="bz-dash" x="236" y="250" width="428" height="352" rx="46"/></g>
    ${[...SPOTS].map(([i, s]) => plot(i, s)).join('')}
    <circle class="bz-rug" cx="450" cy="770" r="150"/><circle class="bz-rug-in" cx="450" cy="770" r="134"/>
    ${out}</svg>`;
}

/** The houses on a square (or its hotel), standing on its colour band. */
export function housesHtml(i: number, level: number): string {
  if (!level) return '';
  const [x, y] = band(i);
  const flat = sideOf(i) === 'top' || sideOf(i) === 'bottom';
  if (level === HOTEL) {
    const [w, d] = flat ? [0.56, 0.2] : [0.2, 0.56];
    return boxHtml({ x: x + (flat ? 0.22 : 0.01), y: y + (flat ? 0.01 : 0.22), w, d, h: 0.36, roof: 0.1, cls: 'hotel' });
  }
  return Array.from({ length: level }, (_, k) => boxHtml({ x: x + (flat ? 0.045 + k * 0.235 : 0.02), y: y + (flat ? 0.025 : 0.045 + k * 0.235), w: 0.18, d: 0.17, h: 0.13, roof: 0.1, cls: 'house' })).join('');
}

/** The strip along a square's outer edge that says whose it is. */
export function ownStyle(i: number): string {
  const [c, r] = squareCell(i);
  const t = STRIP;
  const side = sideOf(i);
  const [x, y, w, h] = side === 'bottom' ? [c, r + 1 - t, 1, t] : side === 'top' ? [c, r, 1, t] : side === 'left' ? [c, r, t, 1] : [c + 1 - t, r, t, 1];
  return `left:${((x / BOARD_COLS) * 100).toFixed(3)}%;top:${((y / BOARD_ROWS) * 100).toFixed(3)}%;width:${((w / BOARD_COLS) * 100).toFixed(3)}%;height:${((h / BOARD_ROWS) * 100).toFixed(3)}%`;
}

/** The town in the middle: blocks of buildings inside its ring road. The more is built on the board, the higher they get. */
const BLOCKS: readonly (readonly [x: number, y: number, w: number, d: number, h: number, look: number])[] = [
  [2.68, 2.78, 0.62, 0.56, 0.7, 1],
  [3.52, 2.76, 0.62, 0.6, 1.0, 0],
  [4.84, 2.76, 0.64, 0.6, 1.1, 2],
  [5.7, 2.78, 0.62, 0.56, 0.65, 3],
  [2.68, 3.75, 0.55, 0.6, 0.55, 3],
  [5.76, 3.75, 0.55, 0.6, 0.6, 1],
];
const TREES: readonly (readonly [x: number, y: number])[] = [[2.62, 4.78], [5.82, 4.78], [3.36, 3.5], [5.08, 3.5], [2.05, 6.3], [6.35, 6.3], [2.1, 8.25], [6.3, 8.25]];

/** Two cars that drive round the ring road all day. */
const CARS = ['#f43f5e', '#38bdf8'].map((c, i) => `<span class="ring-car rc-${i}" style="--b-top:${c}">${boxHtml({ x: -0.16, y: -0.09, w: 0.32, d: 0.18, h: 0.09, cls: 'car-body' })}${boxHtml({ x: -0.1, y: -0.075, w: 0.17, d: 0.15, h: 0.17, cls: 'car-cabin' })}</span>`).join('');

export const townHtml = (): string =>
  `<div class="town">${BLOCKS.map(([x, y, w, d, h, look]) => boxHtml({ x, y, w, d, h, cls: `tower tw-${look}` })).join('')}
    ${TREES.map(([x, y]) => `<span class="stand tree" style="--x:${x};--y:${y}">🌳</span>`).join('')}
    <span class="stand sign"><b>BUSINESS</b></span>${CARS}
  </div>`;

/** The two piles of cards. */
export const decksHtml = (): string =>
  boxHtml({ x: 2.12, y: 9.22, w: 1.34, d: 0.95, h: 0.26, cls: 'deck deck-luck', top: '<b>🎁</b><small>Lucky dip</small>' }) + boxHtml({ x: 5.54, y: 9.22, w: 1.34, d: 0.95, h: 0.26, cls: 'deck deck-news', top: '<b>📰</b><small>News flash</small>' });

/** Every square a piece passes on its way, in order. */
export function route(from: number, steps: number, back = false): Cell[] {
  return Array.from({ length: steps }, (_, k) => squareCell(from + (back ? -(k + 1) : k + 1)));
}
