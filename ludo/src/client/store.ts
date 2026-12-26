import type { NetStats } from '../shared/net.js';
import type { PublicTable } from '../shared/tables.js';
import type { SchoolHome, TrainingView } from '../shared/chess/school.js';
import type { AbandonVote, Color, LobbySummary, OnlineUser, PublicGameState, PublicLobby, VoiceState } from '../shared/types.js';

export interface AppState {
  /**
   * `canCreate`: this account entered the creation password once and creates lobbies without it.
   * `showDevice`: others see this player's phone, browser and network in the Users tab.
   */
  user: { id: number; username: string; avatar?: string; gamesPlayed?: number; wins?: number; canCreate?: boolean; showDevice?: boolean } | null;
  isAdmin: boolean;
  /** This device has entered the learning code: the chess school is open on it. */
  learning: boolean;
  /** Admins only: the roll set for my next turn (a test aid); null = chance. Only my own phone ever hears of it. */
  forcedRoll: { gameId: string; value: number } | null;
  /** A vote to abandon my game, while it runs. */
  abandonVote: AbandonVote | null;
  lobbies: LobbySummary[];
  /** Everyone online (the home screen's Users tab), live. */
  onlineUsers: OnlineUser[];
  lobby: PublicLobby | null;
  /** The game of Ludo I'm in, or whose results I'm looking at. */
  game: PublicGameState | null;
  /** The same for Snakes & Ladders and Business. */
  table: PublicTable | null;
  /** The chess school: its front page as last seen, and my game against the computer. */
  school: SchoolHome | null;
  training: TrainingView | null;
  /** Voice channel of the current game (who is in it, muted, quality). */
  voice: VoiceState | null;
  /** Ping and signal bars of the current lobby's players, refreshed every few seconds. */
  net: NetStats | null;
  /** The version the server runs (from hello); differs from __APP_VERSION__ when an update is ready. */
  serverVersion: string | null;
  /** Our pending colour-swap request in the lobby, if any. */
  swapOut: { to: number; color: Color } | null;
  online: boolean;
}

export const state: AppState = {
  user: null,
  isAdmin: false,
  learning: false,
  forcedRoll: null,
  abandonVote: null,
  lobbies: [],
  onlineUsers: [],
  lobby: null,
  game: null,
  table: null,
  school: null,
  training: null,
  voice: null,
  net: null,
  swapOut: null,
  serverVersion: null,
  online: false,
};

const listeners = new Set<(changed: (keyof AppState)[]) => void>();

export function update(patch: Partial<AppState>): void {
  Object.assign(state, patch);
  const changed = Object.keys(patch) as (keyof AppState)[];
  for (const fn of listeners) fn(changed);
}

/** Subscribes to store changes; returns the unsubscribe function. */
export function subscribe(fn: (changed: (keyof AppState)[]) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
