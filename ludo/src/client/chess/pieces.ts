import type { Role, Side } from '../../shared/chess/rules.js';

/**
 * The chessmen: turned wood, drawn from their outline. Each is a profile (half its width at each
 * height) mirrored round its axis, as on a lathe; only the knight is carved. The same figures lie on
 * the flat board and stand on the 3D one (chess.css), so there is one set to look after.
 */
type Point = readonly [halfWidth: number, height: number];

/** How tall each piece is, in hundredths of a square. */
export const TALL: Record<Role, number> = { p: 104, r: 118, n: 134, b: 146, q: 164, k: 182 };

/** Part of a ball, from the bottom up. */
const ball = (cy: number, r: number, from = -70, to = 90, n = 10): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [Math.max(0, r * Math.cos(a)), cy + r * Math.sin(a)] as const;
  });
/** The foot they all share: a rounded base, a step, and a curve up into the stem. */
const foot = (r: number): Point[] => [[r - 2, 0], [r, 3], [r, 8], [r - 3, 11], [r - 4, 13], [r - 3, 16], [r - 5, 19], [r - 10, 23], [r - 14, 29]];
const collar = (r: number, y: number): Point[] => [[r - 7, y - 3], [r, y], [r + 1, y + 2.5], [r, y + 5], [r - 7, y + 7]];

const PROFILE: Record<Exclude<Role, 'n'>, Point[]> = {
  p: [...foot(33), [15, 38], [12, 48], [11.5, 56], ...collar(19, 62), ...ball(86, 18, -62)],
  r: [...foot(37), [20, 42], [18.5, 56], [18.5, 68], [20, 78], ...collar(26, 84), [27, 93], [29, 96], [29, 112]],
  b: [...foot(36), [17, 42], [13, 56], [11.5, 70], [12, 78], ...collar(22, 84), [13, 93], [18, 99], [20.5, 107], [19.5, 116], [14, 126], [6, 134], ...ball(140, 5.5, -50)],
  q: [...foot(39), [20, 44], [15, 60], [13, 78], [13.5, 92], ...collar(23, 98), [14, 107], [16, 116], [21, 130], [28, 144]],
  k: [...foot(40), [21, 46], [16.5, 62], [14.5, 80], [15, 96], ...collar(25, 102), [16, 111], [18, 120], [23, 134], [25, 142], [22, 149], [13, 154], [6, 157]],
};

const W = 100;
/** The outline as a closed path, right side up and left side down. `h`: the height of the drawing. */
function turned(points: Point[], h: number, top = ''): string {
  const at = ([r, y]: Point, side: 1 | -1) => `${(W / 2 + side * r).toFixed(1)} ${(h - y).toFixed(1)}`;
  // Through the points in soft curves: each middle of two points is on the line, the points pull at it.
  const soft = (list: string[]) =>
    list
      .slice(1)
      .map((p, i) => {
        const [x1, y1] = list[i].split(' ').map(Number);
        const [x2, y2] = p.split(' ').map(Number);
        return `Q${list[i]} ${((x1 + x2) / 2).toFixed(1)} ${((y1 + y2) / 2).toFixed(1)}`;
      })
      .join('');
  const right = points.map((p) => at(p, 1));
  const left = [...points].reverse().map((p) => at(p, -1));
  return `M${at([0, 0], 1)}L${right[0]}${soft(right)}L${right.at(-1)}${top}L${left[0]}${soft(left)}L${left.at(-1)}Z`;
}

/** What sits on top of an outline or lies across it, in the coordinates of the drawing (height `h`). */
const EXTRA: Record<Exclude<Role, 'n'>, (h: number) => { top?: string; over: string }> = {
  p: () => ({ over: '' }),
  // Battlements.
  r: (h) => ({ top: `H68V${h - 103}H58V${h - 112}H42V${h - 103}H32V${h - 112}H21`, over: `<path class="cp-line" d="M22 ${h - 95}H78"/>` }),
  // The cut in the mitre.
  b: (h) => ({ over: `<path class="cp-cut" d="M54 ${h - 124}L61 ${h - 108}"/>` }),
  // A crown with five points and a ball.
  q: (h) => ({ top: `L74 ${h - 152}L66.5 ${h - 142}L62 ${h - 156}L55 ${h - 144}L50 ${h - 158}L45 ${h - 144}L38 ${h - 156}L33.5 ${h - 142}L26 ${h - 152}`, over: `<circle class="cp-gem" cx="50" cy="${h - 159}" r="4.5"/><path class="cp-line" d="M31 ${h - 136}Q50 ${h - 131} 69 ${h - 136}"/>` }),
  // The cross.
  k: (h) => ({ over: `<path class="cp-cross" d="M46.5 ${h - 157}V${h - 166}H39V${h - 173}H46.5V${h - 181}H53.5V${h - 173}H61V${h - 166}H53.5V${h - 157}Z"/><path class="cp-line" d="M27 ${h - 140}Q50 ${h - 135} 73 ${h - 140}"/>` }),
};

/** The knight, looking left. */
const KNIGHT = (h: number): string => {
  const base = turned([...foot(37), [24, 33]], h);
  const head = `M27 ${h - 30}C25 ${h - 48} 40 ${h - 56} 43 ${h - 70}C36 ${h - 64} 30 ${h - 62} 25 ${h - 57}C20 ${h - 52} 13 ${h - 53} 11 ${h - 60}C9 ${h - 66} 13 ${h - 72} 17 ${h - 79}C21 ${h - 88} 22 ${h - 100} 30 ${h - 110}C33 ${h - 115} 35 ${h - 121} 34 ${h - 132}C40 ${h - 130} 45 ${h - 125} 48 ${h - 119}C68 ${h - 116} 82 ${h - 94} 82 ${h - 64}C82 ${h - 50} 77 ${h - 40} 75 ${h - 30}Z`;
  return `<path class="cp-body" d="${base}"/><path class="cp-shine" d="${base}"/><path class="cp-body" d="${head}"/><path class="cp-shine" d="${head}"/>
    <path class="cp-line" d="M52 ${h - 116}C66 ${h - 108} 73 ${h - 92} 72 ${h - 66}M45 ${h - 108}C58 ${h - 100} 64 ${h - 86} 62 ${h - 64}M14 ${h - 60}C18 ${h - 62} 21 ${h - 62} 24 ${h - 65}"/>
    <circle class="cp-eye" cx="33" cy="${h - 96}" r="3.4"/><circle class="cp-eye" cx="16" cy="${h - 67}" r="1.8"/>`;
};

function figure(role: Role): string {
  const h = TALL[role];
  if (role === 'n') return KNIGHT(h);
  const extra = EXTRA[role](h);
  const d = turned(PROFILE[role], h, extra.top);
  const waist = role === 'p' ? 62 : role === 'r' ? 84 : role === 'b' ? 84 : role === 'q' ? 98 : 102;
  return `<path class="cp-body" d="${d}"/><path class="cp-shine" d="${d}"/><path class="cp-line" d="M19 ${h - 11}Q50 ${h - 6} 81 ${h - 11}M${50 - 15} ${h - waist}Q50 ${h - waist + 4} ${50 + 15} ${h - waist}"/>${extra.over}`;
}

/** The gradients and figures every board on the page draws from. */
export function installPieces(): void {
  if (document.getElementById('chessmen')) return;
  const grad = (id: string, stops: string) => `<linearGradient id="${id}" x1="0" x2="1">${stops}</linearGradient>`;
  const stop = (o: number, c: string, a = 1) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
  document.body.insertAdjacentHTML(
    'beforeend',
    `<svg id="chessmen" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      ${grad('cp-white', stop(0, '#c9a56d') + stop(0.22, '#fff6e2') + stop(0.5, '#f4dfb8') + stop(1, '#b38a50'))}
      ${grad('cp-black', stop(0, '#17120f') + stop(0.22, '#75604f') + stop(0.5, '#43342a') + stop(1, '#120e0b'))}
      ${grad('cp-shine', stop(0, '#000', 0.12) + stop(0.27, '#fff', 0.6) + stop(0.4, '#fff', 0.05) + stop(0.8, '#000', 0.05) + stop(1, '#000', 0.3))}
      ${(['p', 'n', 'b', 'r', 'q', 'k'] as Role[]).map((r) => `<symbol id="cp-${r}" viewBox="0 0 ${W} ${TALL[r]}" overflow="visible">${figure(r)}</symbol>`).join('')}
    </defs></svg>`,
  );
}

/** One chessman. Its size and stand are up to the board (chess.css). */
export const pieceSvg = (side: Side, role: Role, cls = ''): string =>
  `<svg class="chessman side-${side} man-${role} ${cls}" viewBox="0 0 ${W} ${TALL[role]}" style="--tall:${TALL[role] / 100}" aria-hidden="true"><use href="#cp-${role}"/></svg>`;
