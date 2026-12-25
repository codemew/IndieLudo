import type { Cell } from '../../shared/board.js';
import { BOARD_COLS, BOARD_ROWS, HOTEL, SQUARES, deedAt, rupees, squareCell } from '../../shared/businessBoard.js';
import { esc } from '../ui.js';
import { boxHtml } from './props.js';

/** The drawing of the Business board: its squares, the houses on them, and the town in the middle. */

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
    <g class="bz-streets"><path d="M100 600H800M330 100V600M570 100V600M100 350H800"/><path class="bz-dash" d="M110 600H790M330 110V595M570 110V595M110 350H790"/></g>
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

/** The town in the middle: blocks of buildings between its streets. The more is built on the board, the higher they get. */
const BLOCKS: readonly (readonly [x: number, y: number, w: number, d: number, h: number, look: number])[] = [
  [1.35, 1.35, 0.75, 0.7, 1.1, 0],
  [2.25, 1.6, 0.7, 0.6, 0.7, 1],
  [1.3, 2.4, 0.6, 0.65, 0.55, 2],
  [2.2, 2.45, 0.75, 0.65, 0.95, 3],
  [3.65, 1.4, 0.7, 0.75, 0.8, 2],
  [4.6, 1.35, 0.85, 0.85, 1.5, 0],
  [3.6, 2.45, 0.85, 0.65, 0.6, 1],
  [4.75, 2.55, 0.6, 0.55, 0.85, 3],
  [6.0, 1.4, 0.75, 0.65, 0.75, 3],
  [6.95, 1.45, 0.65, 0.75, 1.2, 2],
  [6.0, 2.4, 0.65, 0.7, 1.0, 0],
  [6.95, 2.5, 0.7, 0.6, 0.5, 1],
  [1.4, 3.9, 0.7, 0.7, 0.6, 3],
  [2.3, 4.7, 0.65, 0.7, 0.5, 0],
  [6.0, 4.6, 0.65, 0.75, 0.6, 1],
  [6.9, 3.85, 0.75, 0.75, 0.7, 2],
];

export const townHtml = (): string =>
  `<div class="town">${BLOCKS.map(([x, y, w, d, h, look]) => boxHtml({ x, y, w, d, h, cls: `tower tw-${look}` })).join('')}
    ${[[1.55, 4.95], [2.75, 3.95], [6.2, 3.75], [7.2, 5.0], [3.75, 3.75], [5.1, 3.75]].map(([x, y]) => `<span class="stand tree" style="--x:${x};--y:${y}">🌳</span>`).join('')}
    <span class="stand sign"><b>BUSINESS</b></span>
  </div>`;

/** The two piles of cards. */
export const decksHtml = (): string =>
  boxHtml({ x: 1.35, y: 9.35, w: 1.55, d: 1.05, h: 0.26, cls: 'deck deck-luck', top: '<b>🎁</b><small>Lucky dip</small>' }) + boxHtml({ x: 6.1, y: 9.35, w: 1.55, d: 1.05, h: 0.26, cls: 'deck deck-news', top: '<b>📰</b><small>News flash</small>' });

/** Every square a piece passes on its way, in order. */
export function route(from: number, steps: number, back = false): Cell[] {
  return Array.from({ length: steps }, (_, k) => squareCell(from + (back ? -(k + 1) : k + 1)));
}
