import { themeOf, type ThemeId } from '../shared/themes.js';
import { play } from './sound.js';
import { KEYS, storage } from './storage.js';

/**
 * How the board looks. In 2D or 3D is only a way of seeing it: every phone chooses for itself with
 * the button in the game's top bar, and keeps the choice. The theme (the colours of the board, its
 * edge and the table under it) belongs to the game (shared/themes.ts): it arrives with the game's
 * state and is the same for everyone.
 */
const listeners = new Set<() => void>();
const tell = () => {
  for (const fn of listeners) fn();
};

export function onLookChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let board: ThemeId = 'classic';

/** The theme of the game on this phone. */
export const theme = (): ThemeId => board;

/** The server said what the board looks like (app.ts). Whether that is something new. */
export function setTheme(id: string | undefined): boolean {
  const next = themeOf({ theme: id }).id;
  if (next === board) return false;
  board = next;
  tell();
  return true;
}

/** The board stands in 3D unless this phone chose the 2D one. */
export function is3d(): boolean {
  return storage.get(KEYS.flatBoard) !== '1';
}

export function set3d(on: boolean): void {
  storage.set(KEYS.flatBoard, on ? '0' : '1');
  tell();
}

/** The 2D / 3D button in a game's top bar. Like on a map, it says what a tap gets you. */
export function bindViewButton(b: HTMLButtonElement): () => void {
  const paint = () => {
    const to = is3d() ? '2D' : '3D';
    b.textContent = to;
    b.setAttribute('aria-label', `Show the board in ${to} (only on this phone)`);
  };
  b.onclick = () => {
    play('tap');
    set3d(!is3d());
  };
  paint();
  return onLookChange(paint);
}
