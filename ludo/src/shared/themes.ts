/**
 * The boards' colours. A theme belongs to the game: everyone at the table sees the same one. The
 * server picks it (each new game in a lobby gets the next one), and an admin can change it for
 * everyone while the game is on. Whether a phone shows the board in 2D or 3D is its own business
 * (client/look.ts).
 */
export const THEMES = [
  { id: 'classic', name: 'Classic', icon: '🎲' },
  { id: 'wood', name: 'Wooden', icon: '🪵' },
  { id: 'midnight', name: 'Midnight', icon: '🌌' },
  { id: 'candy', name: 'Candy', icon: '🍭' },
  { id: 'marble', name: 'Marble', icon: '🏛️' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

export const isTheme = (id: unknown): id is ThemeId => THEMES.some((t) => t.id === id);

/** A game's theme; Classic for one saved before games had them. */
export const themeOf = (game: { theme?: string }): (typeof THEMES)[number] => THEMES.find((t) => t.id === game.theme) ?? THEMES[0];

/** The theme of the game after this one: all of them come round before one is seen again. */
export const themeAfter = (id: ThemeId | undefined): ThemeId => THEMES[(THEMES.indexOf(themeOf({ theme: id })) + 1) % THEMES.length].id;
