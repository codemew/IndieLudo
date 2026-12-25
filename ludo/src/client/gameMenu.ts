import type { GameKind } from '../shared/games.js';
import { THEMES, themeOf } from '../shared/themes.js';
import type { Seat } from '../shared/types.js';
import { showError } from './app.js';
import { canFullscreen, enterFullscreen, isFullscreen } from './fullscreen.js';
import { openHowToPlay } from './howToPlay.js';
import { markLeaving } from './leaving.js';
import { onLookChange, theme } from './look.js';
import { emit } from './net.js';
import { go } from './router.js';
import { state, update } from './store.js';
import { play } from './sound.js';
import { uuid } from './storage.js';
import { $, ICONS, confirmDialog, el, modal } from './ui.js';
import { voice } from './voice.js';
import { voicePanel } from './voiceUi.js';

export interface MenuView {
  game: GameKind;
  gameId: string;
  finished: boolean;
  seats: Seat[];
  /** My seat, if I am playing. */
  mine: Seat | undefined;
  /** The game's own entries, for a player whose game is still on. */
  extra?: [label: string, run: () => void][];
  /** What giving up means here, or null when I can't (any more). */
  surrender: string | null;
}

/** Voice chat's part of the menu (lobby-wide; see voiceUi.ts). */
function voiceMenu(body: HTMLElement, close: () => void): void {
  const section = el(`
    <div class="menu-section">
      <div class="menu-heading">Voice chat</div>
      <div class="menu-row" id="vm-actions"></div>
    </div>`);
  if (voice.enabled && voice.joined && voice.micAvailable) {
    const b = el<HTMLButtonElement>(`<button class="btn btn-small btn-ghost">${voice.muted ? `${ICONS.mic} Unmute myself` : `${ICONS.micOff} Mute myself`}</button>`);
    b.onclick = () => {
      close();
      void voice.setMuted(!voice.muted);
    };
    $(section, '#vm-actions').appendChild(b);
  } else {
    $(section, '#vm-actions').remove();
  }
  section.appendChild(voicePanel().el);
  body.appendChild(section);
}

const leaveLobby = async () => {
  markLeaving();
  const r = await emit('lobby:leave', {});
  if (!r.ok) showError(r.error);
  update({ game: null, table: null });
  go('home');
};

/** For an admin, from the menu of a running game: another theme for everyone in it. The board behind the sheet changes at once. */
function openThemeSheet(gameId: string): void {
  const body = el(`
    <div class="look-sheet">
      <p class="look-note muted">Changes the board for everyone in this game. The next game gets another one by itself.</p>
      <div class="theme-row" role="radiogroup" aria-label="Theme">
        ${THEMES.map((t) => `<button class="theme-opt" data-theme-id="${t.id}" role="radio" data-look="${t.id}"><span class="theme-chip" aria-hidden="true"><i></i><i></i><i></i><i></i></span><b>${t.icon} ${t.name}</b></button>`).join('')}
      </div>
    </div>`);
  const paint = () =>
    body.querySelectorAll<HTMLElement>('[data-theme-id]').forEach((b) => {
      const on = b.dataset.themeId === theme();
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
  body.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-theme-id]');
    if (!b || b.dataset.themeId === theme()) return;
    play('tap');
    const r = await emit('game:theme', { gameId, theme: b.dataset.themeId });
    if (!r.ok) showError(r.error);
  });
  // The server's word comes back to this phone like to every other.
  const off = onLookChange(() => (body.isConnected ? paint() : off()));
  paint();
  modal({ title: '🎨 Board theme', body, actions: [{ label: 'Done' }] });
}

/** The menu of a running game, whichever game it is. */
export function openGameMenu(v: MenuView): void {
  const body = el(`<div class="menu-list"></div>`);
  const m = modal({ title: 'Game menu', body, actions: [{ label: 'Close' }] });
  const item = (label: string, fn: () => void) => {
    const b = el<HTMLButtonElement>(`<button class="menu-item">${label}</button>`);
    b.onclick = () => {
      m.close();
      fn();
    };
    body.appendChild(b);
  };
  if (state.lobby) voiceMenu(body, m.close);
  if (canFullscreen() && !isFullscreen()) item('⛶ Fullscreen', () => void enterFullscreen());
  // The board's colours are everyone's: an admin's to change, and nobody else's menu has it.
  const now = themeOf({ theme: theme() });
  if (state.isAdmin && !v.finished) item(`🎨 Board theme for everyone: ${now.icon} ${now.name}`, () => openThemeSheet(v.gameId));
  item('📖 How to play', () => openHowToPlay(v.game));
  item('🏠 Back to home (game keeps running)', () => go('home'));
  // The host can ask everyone playing to abandon the game.
  if (state.lobby?.hostId === state.user?.id && !v.finished && !state.abandonVote) {
    item('🗳️ Vote to abandon the game', async () => {
      const players = v.seats.filter((s) => s.userId !== null).length;
      const ask = players > 1 ? `Everyone playing is asked. If all ${players} say yes, the game` : 'You are the only person playing, so the game';
      if (!(await confirmDialog('Abandon the game?', `${ask} stops with no winner, nobody's stats change, and it isn't kept in the match history.`, '🗳️ Start the vote'))) return;
      const r = await emit('game:abandonVote', { gameId: v.gameId });
      if (!r.ok) showError(r.error);
    });
  }
  if (!v.mine) {
    item('🚪 Stop watching (leave the lobby)', () => void leaveLobby());
  } else if (!v.finished) {
    for (const [label, run] of v.extra ?? []) item(label, run);
    const what = v.surrender;
    if (what !== null) {
      item('🏳️ Surrender', async () => {
        if (!(await confirmDialog('Surrender?', what, '🏳️ Surrender', true))) return;
        const r = await emit('game:surrender', { gameId: v.gameId, actionId: uuid() });
        if (!r.ok) showError(r.error);
      });
    }
    item('🚪 Leave game for good', async () => {
      if (!(await confirmDialog('Leave the game?', 'A bot will play your seat until the end. You cannot come back to this game.', 'Leave', true))) return;
      await leaveLobby();
    });
  }
}
