import { play } from './sound.js';
import { KEYS, storage } from './storage.js';
import { el, modal } from './ui.js';

/**
 * How the boards look on this phone, for every game: which theme (the colours of the board, its
 * edge and the table under it) and whether it stands in 3D or lies flat. Kept on the phone; nobody
 * else sees it.
 */
export type ThemeId = 'classic' | 'wood' | 'midnight' | 'candy' | 'marble';

export const THEMES: readonly { id: ThemeId; name: string; icon: string }[] = [
  { id: 'classic', name: 'Classic', icon: '🎲' },
  { id: 'wood', name: 'Wooden', icon: '🪵' },
  { id: 'midnight', name: 'Midnight', icon: '🌌' },
  { id: 'candy', name: 'Candy', icon: '🍭' },
  { id: 'marble', name: 'Marble', icon: '🏛️' },
];

const listeners = new Set<() => void>();

export function theme(): ThemeId {
  const saved = storage.get(KEYS.theme);
  return THEMES.find((t) => t.id === saved)?.id ?? 'classic';
}

export function setTheme(id: ThemeId): void {
  storage.set(KEYS.theme, id);
  for (const fn of listeners) fn();
}

/** The board stands in 3D unless this phone chose the flat one. */
export function is3d(): boolean {
  return storage.get(KEYS.flatBoard) !== '1';
}

export function set3d(on: boolean): void {
  storage.set(KEYS.flatBoard, on ? '0' : '1');
  for (const fn of listeners) fn();
}

export function onLookChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The sheet to choose them on, from a game's menu: the board behind it changes at once. */
export function openLookSheet(): void {
  const body = el(`
    <div class="look-sheet">
      <div class="mode-switch" role="radiogroup" aria-label="Board view">
        <button class="mode-opt" data-view="3d" role="radio">🧊 3D</button>
        <button class="mode-opt" data-view="flat" role="radio">⬜ Flat</button>
      </div>
      <p class="look-note muted">In 3D, drag the board to look at it from another side.</p>
      <div class="theme-row" role="radiogroup" aria-label="Theme">
        ${THEMES.map((t) => `<button class="theme-opt" data-theme-id="${t.id}" role="radio" data-look="${t.id}"><span class="theme-chip" aria-hidden="true"><i></i><i></i><i></i><i></i></span><b>${t.icon} ${t.name}</b></button>`).join('')}
      </div>
    </div>`);
  const paint = () => {
    const now = theme();
    body.querySelectorAll<HTMLElement>('[data-theme-id]').forEach((b) => {
      b.classList.toggle('on', b.dataset.themeId === now);
      b.setAttribute('aria-checked', String(b.dataset.themeId === now));
    });
    body.querySelectorAll<HTMLElement>('[data-view]').forEach((b) => {
      const on = (b.dataset.view === '3d') === is3d();
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
  };
  body.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-theme-id], [data-view]');
    if (!b) return;
    play('tap');
    if (b.dataset.view) set3d(b.dataset.view === '3d');
    else setTheme(b.dataset.themeId as ThemeId);
    paint();
  });
  paint();
  modal({ title: '🎨 Board look', body, actions: [{ label: 'Done' }] });
}
