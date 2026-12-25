import type { Cell } from '../../shared/board.js';
import { LAST_SQUARE, squareAt, type Jump } from '../../shared/snakes.js';

/**
 * The drawing of a Snakes & Ladders board: the squares, and the snakes and ladders as slices that
 * lie a little above each other, so that on the 3D board they are round and thick. The same curve
 * that draws a snake carries whoever it swallows (snakeCurve).
 */

/** Snakes: outline, body, spots. */
const SKINS: readonly (readonly [dark: string, body: string, light: string])[] = [
  ['#14532d', '#22c55e', '#bbf7d0'],
  ['#7c2d12', '#f97316', '#fed7aa'],
  ['#581c87', '#a855f7', '#e9d5ff'],
  ['#164e63', '#06b6d4', '#cffafe'],
  ['#881337', '#f43f5e', '#fecdd3'],
  ['#713f12', '#eab308', '#fef9c3'],
  ['#1e3a8a', '#3b82f6', '#bfdbfe'],
  ['#831843', '#ec4899', '#fbcfe8'],
  ['#365314', '#84cc16', '#ecfccb'],
  ['#134e4a', '#14b8a6', '#99f6e4'],
];
export const skinOf = (i: number) => SKINS[i % SKINS.length];

const dist = (a: Cell, b: Cell): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/**
 * The way down a snake, from its head to its tail, in squares (a point is where a piece stands, so
 * the middle of a square is the square itself). It winds to both sides, more for a longer snake.
 */
export function snakeCurve([from, to]: Jump, samples = 48): Cell[] {
  const a = squareAt(from);
  const b = squareAt(to);
  const length = dist(a, b) || 1;
  const nx = -(b[1] - a[1]) / length;
  const ny = (b[0] - a[0]) / length;
  const bends = Math.max(2, Math.round(length / 1.7));
  const sway = Math.min(0.52, 0.16 + length * 0.05) * (from % 2 ? 1 : -1);
  return Array.from({ length: samples + 1 }, (_, i) => {
    const t = i / samples;
    const off = sway * Math.sin(Math.PI * bends * t);
    return [a[0] + (b[0] - a[0]) * t + nx * off, a[1] + (b[1] - a[1]) * t + ny * off];
  });
}

/** The way up a ladder, foot to top. */
export function ladderLine([from, to]: Jump, samples = 8): Cell[] {
  const a = squareAt(from);
  const b = squareAt(to);
  return Array.from({ length: samples + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / samples, a[1] + ((b[1] - a[1]) * i) / samples]);
}

const px = (n: number): string => (n * 100).toFixed(1);
const at = ([x, y]: Cell): string => `${px(x + 0.5)} ${px(y + 0.5)}`;

/** Half as wide as the body is at `t` (0 the head, 1 the tip of the tail), in squares. */
const girth = (t: number): number => 0.165 * (t < 0.08 ? 0.72 + (t / 0.08) * 0.28 : t < 0.55 ? 1 : 1 - ((t - 0.55) / 0.45) ** 1.6 * 0.86);

/** The outline of a snake's body, `k` times its full width, as an SVG path. */
export function snakeBody(j: Jump, k = 1): string {
  const pts = snakeCurve(j);
  const left: string[] = [];
  const right: string[] = [];
  pts.forEach((p, i) => {
    const q = pts[Math.min(i + 1, pts.length - 1)];
    const o = pts[Math.max(i - 1, 0)];
    const len = dist(o, q) || 1;
    const w = girth(i / (pts.length - 1)) * k;
    const dx = (-(q[1] - o[1]) / len) * w;
    const dy = ((q[0] - o[0]) / len) * w;
    left.push(at([p[0] + dx, p[1] + dy]));
    right.unshift(at([p[0] - dx, p[1] - dy]));
  });
  return `M${left.join('L')}L${right.join('L')}Z`;
}

/** A row of spots down its back. */
function spots(j: Jump, color: string): string {
  const pts = snakeCurve(j, 200);
  const every = Math.max(6, Math.round(200 / (dist(pts[0], pts[200]) * 3.1)));
  let out = '';
  for (let i = every; i < 186; i += every) {
    const r = girth(i / 200) * 46;
    out += `<circle cx="${px(pts[i][0] + 0.5)}" cy="${px(pts[i][1] + 0.5)}" r="${r.toFixed(1)}" fill="${color}"/>`;
  }
  return out;
}

function rails(j: Jump, width: number, off = 0): string {
  const [a, b] = [squareAt(j[0]), squareAt(j[1])];
  const len = dist(a, b) || 1;
  const nx = (-(b[1] - a[1]) / len) * 0.17;
  const ny = ((b[0] - a[0]) / len) * 0.17;
  // A little past the middle of both squares, like a ladder leaning on them.
  const ex = ((b[0] - a[0]) / len) * 0.18;
  const ey = ((b[1] - a[1]) / len) * 0.18;
  const rail = (s: number) => `M${at([a[0] - ex + nx * s, a[1] - ey + ny * s + off])}L${at([b[0] + ex + nx * s, b[1] + ey + ny * s + off])}`;
  return `<path d="${rail(1)}${rail(-1)}" stroke-width="${width}"/>`;
}

function rungs(j: Jump, width: number, off = 0): string {
  const [a, b] = [squareAt(j[0]), squareAt(j[1])];
  const len = dist(a, b) || 1;
  const nx = (-(b[1] - a[1]) / len) * 0.17;
  const ny = ((b[0] - a[0]) / len) * 0.17;
  const n = Math.max(3, Math.round(len / 0.36));
  let d = '';
  for (let i = 0; i <= n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n;
    const y = a[1] + ((b[1] - a[1]) * i) / n + off;
    d += `M${at([x + nx, y + ny])}L${at([x - nx, y - ny])}`;
  }
  return `<path d="${d}" stroke-width="${width}"/>`;
}

const svg = (cls: string, body: string): string => `<svg class="${cls}" viewBox="0 0 1000 1100" aria-hidden="true">${body}</svg>`;

/** The squares, the start beside them, and the shadows of what lies on them. */
export function snakesBoardSvg(snakes: readonly Jump[], ladders: readonly Jump[]): string {
  let cells = '';
  for (let n = 1; n <= LAST_SQUARE; n++) {
    const [c, r] = squareAt(n);
    const [x, y] = [c * 100, r * 100];
    cells += `<g class="sq sq-${(c + r * 3) % 5}${n === LAST_SQUARE ? ' sq-last' : ''}"><rect class="sq-bg" x="${x}" y="${y}" width="100" height="100"/><text class="sq-n" x="${x + 9}" y="${y + 27}">${n}</text></g>`;
  }
  // Which way the numbers run, at the end of each row.
  for (let r = 0; r < 9; r++) {
    const x = r % 2 === 0 ? 982 : 18;
    const y = 900 - r * 100;
    cells += `<path class="sq-way" d="M${x - 9} ${y + 8}L${x} ${y - 8}L${x + 9} ${y + 8}Z"/>`;
  }
  const shadow = `<g class="lie-shadow" transform="translate(12 16)">${ladders.map((j) => `<g fill="none" stroke="#000" stroke-linecap="round">${rails(j, 13)}${rungs(j, 9)}</g>`).join('')}${snakes.map((j) => `<path d="${snakeBody(j, 1.05)}"/>`).join('')}</g>`;
  return svg(
    'board-svg snakes-svg',
    `<rect class="sn-bg" width="1000" height="1100" rx="26"/>${cells}
    <rect class="sn-start" x="14" y="1012" width="560" height="78" rx="34"/><text class="sn-start-t" x="548" y="1066" text-anchor="end">START</text>
    <rect class="sn-tray" x="600" y="1008" width="386" height="84" rx="30"/>
    ${shadow}`,
  );
}

/** Everything lying on the board, cut into slices from the bottom up; each is drawn a little higher (snakes.css `.lie`). */
export function snakesSlices(snakes: readonly Jump[], ladders: readonly Jump[]): string[] {
  const wood = (color: string, w: number, off = 0) => ladders.map((j) => `<g fill="none" stroke="${color}" stroke-linecap="round">${rungs(j, w * 0.72, off)}${rails(j, w, off)}</g>`).join('');
  const body = (pick: 0 | 1 | 2, k: number, opacity = 1) => snakes.map((j, i) => `<path d="${snakeBody(j, k)}" fill="${skinOf(i)[pick]}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ''}/>`).join('');
  return [
    svg('lie', `${wood('#5b3414', 15)}${body(0, 1.12)}`),
    svg('lie', `${wood('#7a4519', 15)}${body(0, 1.12)}`),
    svg('lie', `${wood('#c07a35', 14)}${body(1, 1)}`),
    svg('lie', `${wood('#f0b469', 7, -0.012)}${body(1, 0.86)}${snakes.map((j, i) => spots(j, skinOf(i)[0])).join('')}`),
    svg('lie', body(2, 0.26, 0.55)),
  ];
}

/** A snake's head, rearing up over its square and looking at you. */
export function snakeHead(i: number): string {
  const [dark, body, light] = skinOf(i);
  return `<svg viewBox="0 0 100 110" aria-hidden="true">
    <path d="M34 110 C30 92,36 84,36 74 L64 74 C64 84,70 92,66 110 Z" fill="${body}" stroke="${dark}" stroke-width="4"/>
    <path d="M42 108 C40 94,44 86,44 78 L56 78 C56 86,60 94,58 108 Z" fill="${light}"/>
    <g class="sh-tongue"><path d="M50 74 V93 M50 92 L44 101 M50 92 L56 101" stroke="#e11d48" stroke-width="4" fill="none" stroke-linecap="round"/></g>
    <path class="sh-skull" d="M50 8 C80 8,92 30,88 50 C85 68,68 80,50 80 C32 80,15 68,12 50 C8 30,20 8,50 8 Z" fill="${body}" stroke="${dark}" stroke-width="5"/>
    <path d="M50 12 C70 12,80 22,83 34 C70 22,30 22,17 34 C20 22,30 12,50 12 Z" fill="#fff" fill-opacity=".32"/>
    <circle cx="31" cy="38" r="13" fill="#fff" stroke="${dark}" stroke-width="3"/><circle cx="69" cy="38" r="13" fill="#fff" stroke="${dark}" stroke-width="3"/>
    <ellipse class="sh-eye" cx="33" cy="40" rx="5" ry="8" fill="#111"/><ellipse class="sh-eye" cx="67" cy="40" rx="5" ry="8" fill="#111"/>
    <path d="M30 63 Q50 74 70 63" stroke="${dark}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="44" cy="54" r="2.4" fill="${dark}"/><circle cx="56" cy="54" r="2.4" fill="${dark}"/>
  </svg>`;
}
