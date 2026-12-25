import { absoluteSquare, isSecondLap, laneEntry, raidExitProgress, type Board } from './board.js';
import type { Color, GameState } from './types.js';

/**
 * Portals (an optional Ludo rule): pairs of track squares joined to each other. A token whose move
 * ends on one comes out at its twin, whichever way round the board that is: a shortcut for one
 * colour is a long way back for another. Passing over one does nothing.
 */
export type PortalPair = [number, number];

/** A pair's squares are at least this far apart, and any two portals at least PORTAL_GAP. */
const PAIR_GAP = 10;
const PORTAL_GAP = 3;

const apart = (a: number, b: number, length: number): number => Math.min(Math.abs(a - b), length - Math.abs(a - b));

/** Squares that may be a portal: none that is safe, where a colour turns home, or just before a start. */
export function portalSpots(b: Board): number[] {
  const busy = new Set([...b.safe, ...b.colors.flatMap((c) => [laneEntry(c, b), (laneEntry(c, b) + 1) % b.trackLength])]);
  return Array.from({ length: b.trackLength }, (_, i) => i).filter((i) => !busy.has(i));
}

/** The portals for a new game: two pairs, three on the 6-player board. `int` picks from min (included) to max (excluded). */
export function randomPortals(b: Board, int: (min: number, max: number) => number): PortalPair[] {
  const pairs: PortalPair[] = [];
  const free = (gap: (i: number) => boolean) => portalSpots(b).filter((i) => gap(i) && pairs.flat().every((p) => apart(p, i, b.trackLength) >= PORTAL_GAP));
  while (pairs.length < (b.n === 6 ? 3 : 2)) {
    const first = free(() => true);
    const a = first[int(0, first.length)];
    const second = free((i) => apart(a, i, b.trackLength) >= PAIR_GAP);
    pairs.push([a, second[int(0, second.length)]]);
  }
  return pairs;
}

/** The other end of the portal on this track square, or null if there is none. */
export function twinOf(state: Pick<GameState, 'portals'>, square: number): number | null {
  const pair = state.portals?.find((p) => p.includes(square));
  return pair ? pair[pair[0] === square ? 1 : 0] : null;
}

/** Where a token whose move ends at `to` comes out, as its own progress on the same lap; null when there is no portal there. */
export function portalExit(state: Pick<GameState, 'portals'>, color: Color, to: number, b: Board): number | null {
  if (!state.portals) return null;
  const at = absoluteSquare(color, to, b);
  const twin = at === null ? null : twinOf(state, at);
  if (twin === null) return null;
  const rel = (twin - (b.start[color] ?? 0) + b.trackLength) % b.trackLength;
  return isSecondLap(to, b) ? rel + raidExitProgress(color, color, true, b) : rel;
}
