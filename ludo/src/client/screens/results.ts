import { go } from '../router.js';
import { play } from '../sound.js';
import { state, update } from '../store.js';
import { KEYS, storage } from '../storage.js';
import { gameAwards, playerStats, type Award } from '../../shared/awards.js';
import { avatarFace } from '../../shared/avatars.js';
import { MIN_ROLLS_FOR_LUCK, normalRange, rollCounts, rollOutliers, rollShares } from '../../shared/rolls.js';
import { GAME_INFO } from '../../shared/games.js';
import { winnersOf } from '../../shared/rules.js';
import { tableWinners, type TableState } from '../../shared/tables.js';
import type { Color, GameState } from '../../shared/types.js';
import { awardText, podiumLine, tableAwards, tableColumns, type StatColumn } from '../tableSummary.js';
import { $, esc } from '../ui.js';

const PLACES = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

/** Any finished game. */
export type AnyGame = GameState | TableState;
export const isTable = (g: AnyGame): g is TableState => 'kind' in g;
/** Who won: one player, or in Team-up both partners. */
export const winnersIn = (g: AnyGame): Color[] => (isTable(g) ? tableWinners(g) : winnersOf(g));
/** Nobody won: a draw in chess. */
export const isDraw = (g: AnyGame): boolean => isTable(g) && g.finished && !winnersIn(g).length;
export const isTeams = (g: AnyGame): boolean => !isTable(g) && Boolean(g.teams);

export function resultsScreen(root: HTMLElement): void {
  // The one that just ended (only one of them is ever running).
  const g: AnyGame | null = state.table?.finished ? state.table : state.game;
  if (!g) {
    queueMicrotask(() => go('home'));
    return;
  }
  const myColor = myColorIn(g, state.user?.id);
  const winners = winnersIn(g);
  const teams = isTeams(g);
  const icon = isTable(g) ? GAME_INFO[g.kind].icon : '🎲';
  const iWon = Boolean(myColor && winners.includes(myColor));
  const names = winners.map((c) => esc(g.seats.find((s) => s.color === c)?.username ?? 'Someone'));
  const draw = isDraw(g);
  const heading = draw ? 'A draw' : teams ? (iWon ? 'Your team won!' : `${names.join(' & ')} win!`) : iWon ? 'You won!' : `${names[0] ?? 'Someone'} wins${g.botBattle ? ' the bot battle' : ''}`;
  root.innerHTML = `
    <div class="results">
      ${iWon ? `<div class="confetti">${confettiPieces(44)}</div>` : ''}
      <div class="big-emoji">${iWon ? '🏆' : draw ? '🤝' : g.botBattle ? '🤖' : icon}</div>
      <h2>${heading}</h2>
      ${matchSummary(g, myColor)}
      <div class="results-actions">
        ${state.lobby ? '<button class="btn btn-primary btn-xl" id="lobby">Back to lobby</button>' : ''}
        <button class="btn btn-ghost btn-xl" id="home">Home</button>
      </div>
    </div>`;
  if (iWon) play('win');
  const leave = (to: 'lobby' | 'home') => {
    storage.remove(KEYS.lastGame);
    storage.remove(KEYS.lastTable);
    update({ game: null, table: null });
    go(to);
  };
  root.querySelector<HTMLButtonElement>('#lobby')?.addEventListener('click', () => leave('lobby'));
  $(root, '#home').onclick = () => leave('home');
  bindStatTabs(root);
}

/** My seat's colour in a game: the seat I played, also one I left before the end. */
export function myColorIn(g: AnyGame, userId: number | undefined): Color | undefined {
  return userId === undefined ? undefined : g.seats.find((s) => s.userId === userId || s.leftBy === userId)?.color;
}

/**
 * A finished game's podium (places, avatars, awards, crowns), its awards, and its numbers (match
 * stats and dice luck): for the results screen and for a match opened from the match history.
 */
export function matchSummary(g: AnyGame, myColor: Color | undefined): string {
  const winners = winnersIn(g);
  const draw = isDraw(g);
  const teams = isTeams(g);
  const awards: ShownAward[] = isTable(g)
    ? tableAwards(g).map((a) => ({ ...a, text: awardText(g, a) }))
    : gameAwards(g).map((a) => ({ ...a, sub: AWARD_SUB[a.key], text: a.key === 'firstBlood' ? '' : String(a.value) }));
  const awardsOf = (c: Color) => awards.filter((a) => a.colors.includes(c));
  const nameOf = (c: Color) => {
    const seat = g.seats.find((s) => s.color === c)!;
    return `${esc(seat.username)}${c === myColor ? ' <em>you</em>' : ''}`;
  };
  const rows = g.ranks
    .map((color, i) => {
      const seat = g.seats.find((s) => s.color === color)!;
      // Only a seat that was a bot all along gets the 🤖: one a bot took over for a player who left
      // (the game chips show 🤖 while it plays) is shown as that player here, who finished where.
      const bot = seat.controller === 'bot' && seat.leftBy === undefined;
      return `
        <li class="podium-row p-${color}${teams ? ' team-row' : ''}" style="animation-delay:${200 + i * 140}ms">
          <span class="place">${teams ? (winners.includes(color) ? '1st' : '2nd') : draw ? '½' : PLACES[i]}</span>
          <span class="pchip-dot${seat.avatar && !bot ? ' has-avatar' : ''}">${bot ? '🤖' : esc(avatarFace(seat.avatar, seat.username))}</span>
          <span class="podium-who">
            <span class="podium-name"><span class="pn-text">${esc(seat.username)}</span>${color === myColor ? '<em>you</em>' : ''}${g.surrendered?.includes(color) ? '<span title="Surrendered">🏳️</span>' : ''}${seat.leftBy !== undefined ? '<span title="Left the game; a bot played on">🚪</span>' : ''}</span>
            ${isTable(g) ? `<small class="podium-line">${podiumLine(g, color)}</small>` : ''}
            ${awardsOf(color).length ? `<span class="podium-awards">${awardsOf(color).map((a) => `<span title="${a.title}">${awardIcon(a)}</span>`).join('')}</span>` : ''}
          </span>
          ${winners.includes(color) ? '<span class="crown">👑</span>' : ''}
        </li>`;
    })
    .join('');
  return `<ol class="podium">${rows}</ol>${matchStats(g.ranks, awards, nameOf, isTable(g) ? tableColumns(g) : ludoColumns(g), (c) => (isTable(g) ? ((g.stats[c] as { rolls?: number[] } | undefined)?.rolls ?? [0, 0, 0, 0, 0, 0]) : rollCounts(g, c)))}`;
}

/** The tabs under the awards: a radio-like group (one Tab stop, arrow keys, Home/End) that shows one panel. */
const CONFETTI_COLOURS = ['red', 'green', 'yellow', 'blue', 'purple', 'orange'];

/**
 * Pieces of confetti, each its own: where it starts across the screen, how big, how fast, how far it
 * drifts and spins, and how far into its fall it already is (a random negative delay), so the
 * screen is full of it, at random, from the first frame: not a row that sweeps down in lines.
 */
export function confettiPieces(count: number): string {
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  return Array.from({ length: count }, () => {
    const dur = rnd(2.8, 5.4);
    const style = [
      `--x:${rnd(0, 100).toFixed(1)}%`,
      `--w:${rnd(6, 11).toFixed(1)}px`,
      `--h:${rnd(10, 19).toFixed(1)}px`,
      `--dur:${dur.toFixed(2)}s`,
      `--delay:-${rnd(0, dur).toFixed(2)}s`,
      `--dx:${Math.round(rnd(-70, 70))}px`,
      `--rot:${Math.round(rnd(360, 1260)) * (Math.random() < 0.5 ? -1 : 1)}deg`,
      `--c:var(--${CONFETTI_COLOURS[Math.floor(Math.random() * CONFETTI_COLOURS.length)]})`,
    ].join(';');
    return `<i style="${style}"></i>`;
  }).join('');
}

export function bindStatTabs(root: HTMLElement): void {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('.stat-tab')];
  if (!tabs.length) return;
  const show = (tab: HTMLButtonElement, focus = false) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = root.querySelector<HTMLElement>(`#${t.getAttribute('aria-controls')}`);
      if (panel) panel.hidden = !on;
    }
    if (focus) tab.focus();
  };
  tabs.forEach((t) => (t.onclick = () => show(t)));
  root.querySelector('.stat-tabs')?.addEventListener('keydown', (e) => {
    const at = tabs.findIndex((t) => t === document.activeElement);
    const key = (e as KeyboardEvent).key;
    const to: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 };
    if (at < 0 || !(key in to)) return;
    e.preventDefault();
    show(tabs[(to[key] + tabs.length) % tabs.length], true);
  });
}

/** A line under an award's title for the ones whose name doesn't say what counts. */
const AWARD_SUB: Partial<Record<Award['key'], string>> = {
  machoHome: 'moustached tokens brought home',
  babyFace: 'fewest moustaches grown · smooth as a baby',
  risks: 'extra laps + wildcard entries: the biggest risks taken',
  friendlyFire: 'teammates captured',
  helped: 'squares moved for their teammate',
};

/** An award as it is listed: `text` is the number beside it, `sub` a line explaining it. */
interface ShownAward {
  key: string;
  icon: string;
  title: string;
  colors: Color[];
  text: string;
  sub?: string;
}

/** An award's icon. "Balls of steel" is a drawn steel ball: there is no emoji for one. */
export function awardIcon(a: { key: string; icon: string }): string {
  return a.key === 'risks' ? '<span class="steel-ball" role="img" aria-label="steel ball"></span>' : a.icon;
}

const STAT_COLUMNS = [
  // Every arrival home: a token back from a wildcard entry that made it home again counts twice.
  { key: 'homeRuns', icon: '🏠', label: 'Home' },
  { key: 'cells', icon: '👣', label: 'Cells' },
  { key: 'captures', icon: '⚔️', label: 'Captures' },
  { key: 'sixes', icon: '🎲', label: 'Sixes' },
  { key: 'revenges', icon: '😤', label: 'Revenges' },
  { key: 'machoHome', icon: '🥸', label: 'Macho' },
] as const;

const ludoColumns = (g: GameState): StatColumn[] => STAT_COLUMNS.map(({ key, icon, label }) => ({ icon, label, value: (c) => playerStats(g, c)[key] ?? 0 }));

/** Awards (best in each stat, first blood) and everyone's numbers, best of each column highlighted. */
function matchStats(
  order: Color[],
  awards: ShownAward[],
  nameOf: (c: Color) => string,
  columns: StatColumn[],
  rollsOf: (c: Color) => number[],
): string {
  const awardRows = awards
    .map(
      (a, i) => `
      <li class="award" style="animation-delay:${600 + i * 110}ms">
        <span class="aw-icon">${awardIcon(a)}</span>
        <span class="aw-text"><b>${a.title}</b>${a.sub ? `<small class="aw-sub">${a.sub}</small>` : ''}<span>${a.colors.map((c) => `<span class="aw-who n-${c}">${nameOf(c)}</span>`).join(' ')}</span></span>
        ${a.text ? `<span class="aw-val">${a.text}</span>` : ''}
      </li>`,
    )
    .join('');
  const firstBlood = awards.find((a) => a.key === 'firstBlood')?.colors ?? [];
  const best = columns.map((col) => Math.max(...order.map((c) => col.value(c) ?? 0)));
  const statRows = order
    .map(
      (c) => `
      <tr class="p-${c}">
        <th scope="row"><span class="st-dot"></span><span class="st-name">${nameOf(c)}</span>${firstBlood.includes(c) ? ' <span title="First blood">🩸</span>' : ''}</th>
        ${columns.map((col, i) => {
          const v = col.value(c) ?? 0;
          return `<td class="${v > 0 && v === best[i] ? 'best' : ''}">${col.text ? col.text(v) : v}</td>`;
        }).join('')}
      </tr>`,
    )
    .join('');
  const statsTable = `
      <table class="stats-table">
        <thead><tr><th></th>${columns.map((col) => `<th scope="col" title="${col.label}">${col.icon}<small>${col.label}</small></th>`).join('')}</tr></thead>
        <tbody>${statRows}</tbody>
      </table>`;
  // Dice luck: how each player's rolls split over 1s…6s. Hidden for a game saved before rolls were counted.
  const counts = order.map((c) => rollsOf(c));
  const anyRolls = counts.some((n) => n.some((x) => x > 0));
  const oddsRows = order
    .map((c, i) => {
      const shares = rollShares(counts[i]);
      const total = counts[i].reduce((a, b) => a + b, 0);
      const unusual = rollOutliers(counts[i]);
      return `
      <tr class="p-${c}">
        <th scope="row"><span class="st-dot"></span><span class="st-name">${nameOf(c)}</span><small class="rolls-n">${total} roll${total === 1 ? '' : 's'}</small></th>
        ${shares.map((p, f) => `<td class="odds${unusual[f] ? ` ${unusual[f]}` : ''}" style="--p:${p}">${total ? `<b class="pct">${p}%</b><small class="cnt">${counts[i][f]}<span class="sr-only"> of ${total} rolls${unusual[f] ? `, ${unusual[f] === 'high' ? 'more' : 'less'} often than a fair die almost ever does` : ''}</span></small>` : '<b class="pct">–</b>'}</td>`).join('')}
      </tr>`;
    })
    .join('');
  const oddsTable = `
      <table class="stats-table odds-table">
        <thead><tr><th></th>${[1, 2, 3, 4, 5, 6].map((f) => `<th scope="col">${f}s</th>`).join('')}</tr></thead>
        <tbody>${oddsRows}</tbody>
      </table>
      <p class="odds-note">How each player's rolls split over the numbers: the percent, and under it how many times. A fair die gives about 17% each, but with only a few dozen rolls a game a lopsided row is normal (about ${normalRange(40)[0]}–${normalRange(40)[1]}% for 40 rolls). Only a share further out than that, which a fair die almost never produces, is marked: <b class="hi-key">bold</b> for more often, <i>faded</i> for less${counts.some((c) => c.reduce((a, b) => a + b, 0) < MIN_ROLLS_FOR_LUCK) ? `; under ${MIN_ROLLS_FOR_LUCK} rolls nothing is marked` : ''}.</p>`;
  return `
    <section class="match-stats">
      ${awards.length ? `<h3>Awards</h3><ul class="awards">${awardRows}</ul>` : ''}
      ${
        anyRolls
          ? `<div class="stat-tabs" role="tablist" aria-label="Match numbers">
        <button class="stat-tab" role="tab" id="tab-stats" aria-selected="true" aria-controls="panel-stats">Match stats</button>
        <button class="stat-tab" role="tab" id="tab-odds" aria-selected="false" aria-controls="panel-odds" tabindex="-1">Dice luck</button>
      </div>
      <div role="tabpanel" id="panel-stats" aria-labelledby="tab-stats">${statsTable}</div>
      <div role="tabpanel" id="panel-odds" aria-labelledby="tab-odds" hidden>${oddsTable}</div>`
          : `<h3>Match stats</h3>${statsTable}`
      }
    </section>`;
}
