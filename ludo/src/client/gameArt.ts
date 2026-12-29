import { GAME_INFO, GAME_KINDS, type GameKind } from '../shared/games.js';
import { landmarkModel } from './board/landmarks.js';
import { paintModel } from './board/sights.js';
import { vehicleModel } from './board/vehicles.js';
import { installPieces, pieceSvg } from './chess/pieces.js';
import { esc } from './ui.js';

/** The screen a game is played on (router.ts). */
export const screenOf = (game: GameKind | undefined): string => (!game || game === 'ludo' ? 'game' : game);

/** Each game's board in small, leaning back like the real ones, with a few pieces standing on it. */
const ART: Record<GameKind, () => string> = {
  ludo: () => {
    const yard = (x: number, y: number, c: string) => `<rect x="${x}" y="${y}" width="40" height="40" rx="7" fill="var(--${c})"/><rect x="${x + 9}" y="${y + 9}" width="22" height="22" rx="6" fill="#fff"/>`;
    return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="9" fill="#fffaf0"/>${yard(0, 0, 'red')}${yard(60, 0, 'green')}${yard(0, 60, 'blue')}${yard(60, 60, 'yellow')}
      <path d="M40 0V100M50 0V100M60 0V100M0 40H100M0 50H100M0 60H100" stroke="#c9bda6" stroke-width="1"/><path d="M40 40L50 50L60 40Z" fill="var(--green)"/><path d="M60 40L50 50L60 60Z" fill="var(--yellow)"/><path d="M60 60L50 50L40 60Z" fill="var(--blue)"/><path d="M40 60L50 50L40 40Z" fill="var(--red)"/></svg>
      ${pawn(18, 24, 'red')}${pawn(80, 26, 'green')}${pawn(49, 88, 'blue')}<span class="ga-up ga-em" style="--x:72%;--y:78%">🎲</span>`;
  },
  snakes: () => {
    const fills = ['#ffe08a', '#a9d3ff', '#ffb8b3', '#ffffff', '#b2f0c6'];
    let cells = '';
    for (let n = 1; n <= 25; n++) {
      const [c, r] = [(n - 1) % 5, Math.floor((n - 1) / 5)];
      cells += `<rect x="${c * 20}" y="${r * 20}" width="20" height="20" fill="${fills[(c + r * 3) % 5]}"/>`;
    }
    return `<svg viewBox="0 0 100 100"><clipPath id="ga-c"><rect width="100" height="100" rx="9"/></clipPath><g clip-path="url(#ga-c)">${cells}</g>
      <g stroke="#a4662a" stroke-width="3" stroke-linecap="round"><path d="M18 92L34 30M28 95L44 33"/><path d="M21 84L30 87M24 73L33 76M27 62L36 65M30 51L39 54M33 40L42 43" stroke="#d9954d"/></g>
      <path d="M78 22C50 34,96 46,70 60S62 84,54 88" fill="none" stroke="#14532d" stroke-width="13" stroke-linecap="round"/><path d="M78 22C50 34,96 46,70 60S62 84,54 88" fill="none" stroke="#22c55e" stroke-width="9" stroke-linecap="round"/></svg>
      <span class="ga-up ga-em" style="--x:78%;--y:28%">🐍</span>${pawn(22, 92, 'purple')}<span class="ga-up ga-em" style="--x:14%;--y:26%">🏆</span>`;
  },
  business: () => {
    const g = ['#b5653a', '#38bdf8', '#ec4899', '#fb923c', '#e11d2e', '#facc15', '#16a34a', '#2f55d4'];
    let tiles = '';
    for (let i = 0; i < 5; i++) {
      tiles += `<rect x="${i * 20}" y="0" width="20" height="18" fill="#fffdf7" stroke="#8a8f9c"/><rect x="${i * 20}" y="13" width="20" height="5" fill="${g[i]}"/><rect x="${i * 20}" y="82" width="20" height="18" fill="#fffdf7" stroke="#8a8f9c"/><rect x="${i * 20}" y="82" width="20" height="5" fill="${g[(i + 3) % 8]}"/>`;
      if (i) tiles += `<rect x="0" y="${2 + i * 16}" width="18" height="16" fill="#fffdf7" stroke="#8a8f9c"/><rect x="13" y="${2 + i * 16}" width="5" height="16" fill="${g[(i + 5) % 8]}"/><rect x="82" y="${2 + i * 16}" width="18" height="16" fill="#fffdf7" stroke="#8a8f9c"/><rect x="82" y="${2 + i * 16}" width="5" height="16" fill="${g[(i + 2) % 8]}"/>`;
    }
    const model = (x: number, y: number, name: string) => `<span class="ga-up ga-model" style="--x:${x}%;--y:${y}%"><canvas data-model="${name}"></canvas></span>`;
    return `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="8" fill="#48a868"/>${tiles}</svg>
      ${model(34, 50, '37')}${model(68, 52, '18')}${model(38, 84, '39')}${model(72, 86, 'taxi')}`;
  },
  chess: () => {
    installPieces();
    let cells = '';
    for (let i = 0; i < 25; i++) cells += `<rect x="${(i % 5) * 20}" y="${Math.floor(i / 5) * 20}" width="20" height="20" fill="${i % 2 ? '#b98a5b' : '#f3e3c3'}"/>`;
    const man = (x: number, y: number, side: 'w' | 'b', role: 'k' | 'q' | 'n' | 'p') => `<span class="ga-up ga-man" style="--x:${x}%;--y:${y}%">${pieceSvg(side, role)}</span>`;
    return `<svg viewBox="0 0 100 100"><clipPath id="ga-h"><rect width="100" height="100" rx="8"/></clipPath><g clip-path="url(#ga-h)">${cells}</g></svg>
      ${man(30, 28, 'b', 'k')}${man(70, 34, 'b', 'p')}${man(32, 80, 'w', 'n')}${man(68, 84, 'w', 'q')}`;
  },
};

function pawn(x: number, y: number, color: string): string {
  return `<span class="ga-up ga-pawn" style="--x:${x}%;--y:${y}%"><svg viewBox="0 0 40 60"><ellipse cx="20" cy="54" rx="15" ry="5.5" fill="var(--${color})" stroke="rgba(0,0,0,.35)"/><path d="M9 53C14 44,15 34,15 26H25C25 34,26 44,31 53Z" fill="var(--${color})"/><circle cx="20" cy="16" r="13" fill="var(--${color})" stroke="#fff" stroke-width="2"/><circle cx="15" cy="11" r="4" fill="#fff" fill-opacity=".7"/></svg></span>`;
}

export const gameArt = (kind: GameKind): string => `<span class="game-art ga-${kind}" aria-hidden="true"><span class="ga-board">${ART[kind]()}</span></span>`;

/** Draws the models on the cards in `box`, as soon as they can be seen: some of the landmarks of Business, by square, and a taxi. */
export function paintGameArt(box: Element): void {
  const paint = (): void => {
    if (!box.isConnected) return seen.disconnect();
    for (const c of box.querySelectorAll<HTMLCanvasElement>('canvas[data-model]')) {
      const { clientWidth: w, clientHeight: h } = c;
      if (!w) continue;
      const car = c.dataset.model === 'taxi';
      const model = car ? vehicleModel('yellow')! : landmarkModel(Number(c.dataset.model))!;
      const unit = Math.min(w / (car ? 1.05 : 1.35), h / (car ? 0.9 : model.extent.high * 0.9 + 0.62));
      paintModel(c, [model], { w, h, unit, foot: unit * 0.3, yaw: car ? 28 : -24, up: 26 });
    }
  };
  const seen = new ResizeObserver(paint);
  seen.observe(box);
}

/** The games to choose from, as cards. After putting them on the page: `paintGameArt`. `cls`: extra classes; `on`: the chosen one, for a radio group. */
export function gameCards(opts: { on?: GameKind; disabled?: boolean; radio?: boolean; small?: boolean }): string {
  return GAME_KINDS.map((k) => {
    const g = GAME_INFO[k];
    const on = k === opts.on;
    return `<button type="button" class="game-card gc-${k}${on ? ' on' : ''}${opts.small ? ' small' : ''}" data-game="${k}"${opts.radio ? ` role="radio" aria-checked="${on}"` : ''}${opts.disabled ? ' disabled' : ''}>${gameArt(k)}<b>${esc(g.name)}</b>${opts.small ? '' : `<small>${esc(g.tagline)}</small>`}</button>`;
  }).join('');
}
