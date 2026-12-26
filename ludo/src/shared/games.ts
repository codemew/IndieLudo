import type { ThemeId } from './themes.js';
import type { Color, Seat } from './types.js';

/** The games a lobby can play. The host picks one; the seats, bots, voice chat and spectators work the same in all of them. */
export type GameKind = 'ludo' | 'snakes' | 'business' | 'chess';
export const GAME_KINDS: readonly GameKind[] = ['ludo', 'snakes', 'business', 'chess'];

export const isGameKind = (v: unknown): v is GameKind => GAME_KINDS.includes(v as GameKind);

export const GAME_INFO: Record<GameKind, { name: string; icon: string; tagline: string; minutes: string }> = {
  ludo: { name: 'Ludo', icon: '🎲', tagline: 'Race home, capture, grow a moustache', minutes: '20–40 min' },
  snakes: { name: 'Snakes & Ladders', icon: '🐍', tagline: 'Climb fast, mind the snakes', minutes: '5–15 min' },
  business: { name: 'Business', icon: '🏙️', tagline: 'Buy cities, build, trade, bankrupt your friends', minutes: '20–45 min' },
  chess: { name: 'Chess', icon: '♟️', tagline: 'Play a friend, or learn with a teacher', minutes: '10–40 min' },
};

/** The games other than Ludo: they share one manager on the server and one kind of update to the phones. */
export type TableKind = Exclude<GameKind, 'ludo'>;

/**
 * What every seated game has in common, whatever is played: who sits where, who controls each
 * seat, and how it ended. Ludo's GameState has all of it too.
 */
export interface SeatedState {
  id: string;
  lobbyId: string;
  version: number;
  seats: Seat[];
  /** Colours in finishing order (every seat, once the game is over). */
  ranks: Color[];
  finished: boolean;
  createdAt: number;
  /** Every seat was a bot when it started: it plays at BOT_BATTLE_TEMPO. */
  botBattle?: boolean;
  surrendered?: Color[];
  /** The board's colours, for everyone (themes.ts). */
  theme?: ThemeId;
}

/** The state shared by the table games (Snakes & Ladders, Business and chess). */
export interface TableBase extends SeatedState {
  kind: TableKind;
  /** Epoch ms when the server acts for whoever is to act; 0 while it is already playing for them. */
  deadline: number;
  /** The player's timer ran out: the server plays the rest of their turn. */
  auto: boolean;
}

/** Where the rules get their randomness from: the server's crypto dice, or a script in the tests. */
export interface Rng {
  /** A die, 1 to 6. */
  die(): number;
  /** An integer from `min` (included) to `max` (excluded). */
  int(min: number, max: number): number;
}

export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** An award for the results screen and the match history (tableAwards in snakes.ts and business.ts). */
export interface TableAward {
  key: string;
  icon: string;
  title: string;
  colors: Color[];
  value: number;
}

/** The best score in each stat, if anyone scored at all; ties are shared. */
export function bestOf<S>(colors: readonly Color[], stats: (c: Color) => S, list: readonly { key: keyof S & string; icon: string; title: string }[]): TableAward[] {
  return list.flatMap((a) => {
    const of = (c: Color) => Number(stats(c)[a.key] ?? 0);
    const best = Math.max(0, ...colors.map(of));
    return best > 0 ? [{ ...a, value: best, colors: colors.filter((c) => of(c) === best) }] : [];
  });
}

/** How many can sit down for a game: chess is for two, the others for as many as the board has seats. */
export const seatsFor = (l: { game?: GameKind; size?: number }): number => (l.game === 'chess' ? 2 : (l.size ?? 4));

/** Out of the running: finished, or gave up (or went bankrupt). */
export const isOut = (s: Pick<SeatedState, 'ranks' | 'surrendered'>, c: Color): boolean => s.ranks.includes(c) || Boolean(s.surrendered?.includes(c));
