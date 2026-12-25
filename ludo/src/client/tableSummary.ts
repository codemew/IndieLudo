import { HOTEL, SQUARES, rupees } from '../shared/businessBoard.js';
import { netWorth, ownedBy } from '../shared/business.js';
import { END_TEXT } from '../shared/chess/duel.js';
import type { TableAward } from '../shared/games.js';
import { tableAwards, type TableState } from '../shared/tables.js';
import type { Color } from '../shared/types.js';
import { esc } from './ui.js';

/** What the results screen and the match history say about a finished table game. */

export interface StatColumn {
  icon: string;
  label: string;
  value: (c: Color) => number;
  /** How to write it (default: as it is). */
  text?: (n: number) => string;
}

/** "4:05": minutes and seconds. */
export const clockText = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** ₹12.4k: money in a narrow column. */
export const shortMoney = (n: number): string => (Math.abs(n) >= 1000 ? `₹${(n / 1000).toFixed(Math.abs(n) >= 9950 ? 0 : 1).replace(/\.0$/, '')}k` : `₹${n}`);

export function tableColumns(s: TableState): StatColumn[] {
  if (s.kind === 'snakes') {
    const of = (key: 'climbs' | 'bites' | 'fallen' | 'bumps' | 'surprises') => (c: Color) => s.stats[c]?.[key] ?? 0;
    return [
      { icon: '🏁', label: 'Square', value: (c) => s.pos[c] ?? 0 },
      { icon: '🪜', label: 'Ladders', value: of('climbs') },
      { icon: '🐍', label: 'Snakes', value: of('bites') },
      { icon: '🪂', label: 'Fallen', value: of('fallen') },
      ...(s.rules.surprises ? [{ icon: '🎁', label: 'Boxes', value: of('surprises') }] : []),
      ...(s.rules.bumps ? [{ icon: '👊', label: 'Bumps', value: of('bumps') }] : []),
    ];
  }
  if (s.kind === 'chess') {
    const of = (key: 'captures' | 'checks' | 'seconds') => (c: Color) => s.stats[c]?.[key] ?? 0;
    return [
      { icon: '⚔️', label: 'Captures', value: of('captures') },
      { icon: '❗', label: 'Checks', value: of('checks') },
      { icon: '⏱', label: 'Time', value: of('seconds'), text: clockText },
    ];
  }
  const of = (key: 'rent' | 'paid' | 'built' | 'bought' | 'deals') => (c: Color) => s.stats[c]?.[key] ?? 0;
  return [
    { icon: '👑', label: 'Worth', value: (c) => netWorth(s, c), text: shortMoney },
    { icon: '💰', label: 'Rent', value: of('rent'), text: shortMoney },
    { icon: '💸', label: 'Paid', value: of('paid'), text: shortMoney },
    { icon: '🗝️', label: 'Bought', value: of('bought') },
    { icon: '🏗️', label: 'Built', value: of('built') },
    { icon: '🤝', label: 'Deals', value: of('deals') },
  ];
}

const MONEY_AWARDS = new Set(['rent', 'paid']);
export const awardText = (s: TableState, a: TableAward): string => (s.kind === 'business' && MONEY_AWARDS.has(a.key) ? rupees(a.value) : String(a.value));
export { tableAwards };

/** The line under a player's name on the podium: how far they got, or what they were worth. */
export function podiumLine(s: TableState, c: Color): string {
  if (s.kind === 'snakes') return `Square ${s.pos[c] ?? 0}`;
  if (s.kind === 'chess') return `${c === 'white' ? 'White' : 'Black'} · ${Math.ceil(s.moves.length / 2)} moves${s.end ? ` · ${s.end.winner ? (s.end.winner === c ? 'won' : 'lost') : 'draw'} ${END_TEXT[s.end.how]}` : ''}`;
  if (s.surrendered?.includes(c)) return 'Bankrupt';
  const mine = ownedBy(s, c);
  const best = mine.filter((i) => s.level[i] === HOTEL).length;
  return `${esc(rupees(netWorth(s, c)))} · ${mine.length} ${mine.length === 1 ? 'square' : 'squares'}${best ? ` · 🏨 ×${best}` : ''}${mine.length === 1 ? ` (${esc(SQUARES[mine[0]].name)})` : ''}`;
}
