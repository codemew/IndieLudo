import type { Cell } from '../../shared/board.js';
import { BOARD_COLS, BOARD_ROWS, SQUARES, deedAt, rupees, squareCell } from '../../shared/businessBoard.js';
import { esc } from '../ui.js';
import { SPOTS, type Spot, type Sprite } from './sights.js';
import { blockModel, fountainModel, homesModel, signModel, treeModel } from './townModels.js';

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
  const size = Math.min(18, (room * 100) / (Math.max(...lines.map((l) => l.length)) * 0.68));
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
      const box = `x="${px(bx)}" y="${px(by)}" width="${px(bw)}" height="${px(bh)}"`;
      body += `<rect class="bz-band" ${box}/><rect ${box} fill="url(#bz-gloss)"/>`;
    }
    const corner = side === 'corner';
    const size = corner ? 44 : sq.kind === 'city' ? 31 : 36;
    body += `<text class="bz-icon" x="${px(mx)}" y="${(y * 100 + (corner ? 46 : size)).toFixed(1)}" font-size="${size}">${sq.icon}</text>`;
    const foot = deed ? rupees(deed.price) : sq.kind === 'tax' ? `Pay ${rupees(sq.amount)}` : '';
    const under = y + h - (foot ? 0.19 : 0.1);
    body += nameLines(sq.name, mx, corner ? r + (sq.name.includes(' ') ? 0.7 : 0.78) : under, w - 0.03, !corner);
    if (foot) body += `<text class="bz-price" x="${px(mx)}" y="${((y + h) * 100 - 4).toFixed(1)}" font-size="${foot.length > 7 ? 13 : 15.5}">${foot}</text>`;
    out += `<g class="bz-tile k-${sq.kind}${sq.kind === 'city' ? ` g-${sq.group}` : ''}" data-sq="${i}">${body}</g>`;
  });
  const bed = (x: number, y: number) => `<g class="bz-bed" transform="translate(${x} ${y})"><ellipse rx="20" ry="13"/>${[[-10, -2, 0], [-2, 4, 1], [6, -3, 2], [12, 3, 0], [-6, -7, 2], [2, -8, 1]].map(([a, b, c]) => `<circle class="fl-${c}" cx="${a}" cy="${b}" r="3.6"/>`).join('')}</g>`;
  return `<svg class="board-svg town-svg" viewBox="0 0 ${BOARD_COLS * 100} ${BOARD_ROWS * 100}" aria-hidden="true">
    <defs>
      <radialGradient id="bz-light" cx="42%" cy="34%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#062b16" stop-opacity=".26"/></radialGradient>
      <pattern id="bz-mown" width="80" height="80" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="40" height="80" fill="#fff" opacity=".045"/></pattern>
      <radialGradient id="bz-felt" cx="42%" cy="36%" r="72%"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#3b0616" stop-opacity=".34"/></radialGradient>
      <linearGradient id="bz-gloss" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
    </defs>
    <rect class="bz-bg" width="900" height="1300" rx="24"/>
    <rect class="bz-green" x="100" y="100" width="700" height="1100"/>
    <rect x="100" y="100" width="700" height="1100" fill="url(#bz-mown)"/>
    <rect x="100" y="100" width="700" height="1100" fill="url(#bz-light)"/>
    <g class="bz-streets"><rect class="bz-kerb" x="236" y="250" width="428" height="352" rx="46"/><rect class="bz-road" x="236" y="250" width="428" height="352" rx="46"/><rect class="bz-dash" x="236" y="250" width="428" height="352" rx="46"/>
      <path class="bz-walk" d="M450 270V582M259 408H641"/><circle class="bz-plaza" cx="450" cy="408" r="62"/><circle class="bz-plaza-in" cx="450" cy="408" r="52"/>
      ${[[450, 250, 0], [450, 602, 0], [236, 408, 90], [664, 408, 90]].map(([x, y, a]) => `<path class="bz-zebra" transform="translate(${x} ${y}) rotate(${a})" d="M-15 -12V12M-7.5 -12V12M0 -12V12M7.5 -12V12M15 -12V12"/>`).join('')}</g>
    ${[[300, 540], [600, 540], [372, 330], [528, 330], [250, 660], [650, 660], [262, 880], [638, 880], [300, 1075], [610, 1075]].map(([x, y]) => bed(x, y)).join('')}
    ${[...SPOTS].map(([i, s]) => plot(i, s)).join('')}
    <circle class="bz-rug-edge" cx="450" cy="774" r="153"/><circle class="bz-rug" cx="450" cy="770" r="150"/><circle class="bz-rug-in" cx="450" cy="770" r="134"/><circle cx="450" cy="770" r="150" fill="url(#bz-felt)"/>
    ${out}
    <rect class="bz-frame" x="100" y="100" width="700" height="1100"/></svg>`;
}

/** The houses on a square (or its hotel), standing on its colour band. */
export function homesSprite(i: number, level: number): Sprite {
  const [x, y, w, h] = band(i);
  const down = h > w;
  // Seen from as high as the board is, so that the row stays on its band.
  return { x: x + w / 2, y: y + h / 2, size: 1, yaw: 0, data: { homes: String(i), level: String(level) }, up: [58, 72], frame: down ? { w: 0.62, up: 0.72, down: 0.58 } : { w: 1.3, up: 0.5, down: 0.3 }, models: () => [homesModel(level, down)] };
}

/** The strip along a square's outer edge that says whose it is. */
export function ownStyle(i: number): string {
  const [c, r] = squareCell(i);
  const t = STRIP;
  const side = sideOf(i);
  const [x, y, w, h] = side === 'bottom' ? [c, r + 1 - t, 1, t] : side === 'top' ? [c, r, 1, t] : side === 'left' ? [c, r, t, 1] : [c + 1 - t, r, t, 1];
  return `left:${((x / BOARD_COLS) * 100).toFixed(3)}%;top:${((y / BOARD_ROWS) * 100).toFixed(3)}%;width:${((w / BOARD_COLS) * 100).toFixed(3)}%;height:${((h / BOARD_ROWS) * 100).toFixed(3)}%`;
}

/** The town in the middle, inside its ring road: where each building stands, which look it has, and how many floors it starts with. */
const BLOCKS: readonly (readonly [x: number, y: number, look: number, floors: number])[] = [
  [2.95, 3.2, 1, 2],
  [3.72, 3.14, 2, 4],
  [5.28, 3.14, 0, 4],
  [6.05, 3.2, 3, 2],
  [2.95, 4.62, 0, 1],
  [6.05, 4.62, 1, 1],
];
/** Trees: round (0) or pointed (1) ones. */
const TREES: readonly (readonly [x: number, y: number, look: number, size: number])[] = [
  [3.42, 4.42, 0, 0.8],
  [5.58, 4.42, 0, 0.8],
  [2.86, 5.62, 1, 0.85],
  [6.14, 5.62, 1, 0.85],
  [2.42, 6.55, 0, 1],
  [6.58, 6.55, 0, 1],
  [2.36, 7.3, 1, 0.9],
  [6.64, 7.3, 1, 0.9],
  [2.46, 8.6, 0, 0.95],
  [6.54, 8.6, 0, 0.95],
  [4.5, 11.5, 0, 0.95],
  [6.3, 11.62, 1, 0.8],
];

/** Everything that stands in the middle. `built`: how many houses there are on the whole board; the town grows with them. */
export function townSprites(built: number): Map<string, Sprite> {
  const out = new Map<string, Sprite>();
  BLOCKS.forEach(([x, y, look, floors], i) => {
    const high = floors + Math.min(3, Math.floor((built + i * 1.5) / 8));
    out.set(`block${i}`, { x, y, size: 0.78, yaw: (x - 4.5) * 12, frame: { w: 1.5, up: 1.35, down: 0.5 }, models: () => [blockModel(look, high)] });
  });
  TREES.forEach(([x, y, look, size], i) => out.set(`tree${i}`, { x, y, size, yaw: i * 40, frame: { w: 0.95, up: 0.62, down: 0.24 }, models: () => [treeModel(look)] }));
  out.set('fountain', { x: 4.5, y: 4.08, size: 1, yaw: 0, frame: { w: 1.1, up: 0.55, down: 0.34 }, models: () => [fountainModel()] });
  out.set('sign', { x: 4.5, y: 5.62, size: 1, yaw: 0, fixed: true, up: [20, 14], frame: { w: 2.4, up: 1.05, down: 0.16 }, models: () => [signModel()] });
  return out;
}

/** What isn't a picture: the letters on the sign, and two cars that drive round the ring road all day (their pictures lie flat). */
export const CAR_COLORS = ['#f43f5e', '#38bdf8'] as const;
export const townHtml = (): string => `<div class="town"><span class="stand sign"><b>BUSINESS</b></span>${CAR_COLORS.map((c, i) => `<span class="ring-car rc-${i}"><canvas data-car="${c}"></canvas></span>`).join('')}</div>`;

/** The two piles of cards: a stack of thin ones, each a hair above the last. */
const pile = (x: number, cls: string, icon: string, name: string): string => `<div class="pile ${cls}" style="--x:${x};--y:9.22">${[0, 1, 2, 3, 4, 5].map((i) => `<i style="--i:${i}"></i>`).join('')}<div class="pile-top"><b>${icon}</b><small>${name}</small></div></div>`;
export const decksHtml = (): string => pile(2.12, 'pile-luck', '🎁', 'Lucky dip') + pile(5.54, 'pile-news', '📰', 'News flash');

/** Every square a piece passes on its way, in order. */
export function route(from: number, steps: number, back = false): Cell[] {
  return Array.from({ length: steps }, (_, k) => squareCell(from + (back ? -(k + 1) : k + 1)));
}
