import { MAX_SPECTATORS, type Color } from '../shared/types.js';
import { play } from './sound.js';

export function esc(s: unknown): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const lastHtml = new WeakMap<Element, string>();

/**
 * Sets innerHTML only when it differs from what was last set here. Screens that redraw on every
 * update (pings every few seconds, voice changes, game updates) then leave unchanged parts
 * alone: no replayed animations, no buttons swapped out mid-tap.
 */
export function setHtml(target: Element, html: string): void {
  if (lastHtml.get(target) === html) return;
  lastHtml.set(target, html);
  target.innerHTML = html;
}

export function el<T extends HTMLElement = HTMLElement>(html: string): T {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as T;
}

export function $<T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T {
  return root.querySelector(sel) as T;
}

/** Inline SVG icons (emoji like ⛶ are missing from many phone fonts). */
export const ICONS = {
  expand:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  collapse:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  micOff:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 9.3V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.6 2.5M5 11a7 7 0 0 0 11.3 5.5M19 11a7 7 0 0 1-.5 2.6M12 18v3M3 3l18 18"/></svg>',
  headset:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/></svg>',
  headsetOff:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 12.5-6.6M19.5 9.5A8 8 0 0 1 20 12v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><path d="M3 3l18 18"/></svg>',
  /** A speaker: loud, medium, quiet and off (the volume of a player, volumeBubble.ts). */
  speakerHigh:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.4a8 8 0 0 1 0 11.2"/></svg>',
  speakerMid:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6"/></svg>',
  speakerLow:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/></svg>',
  speakerOff:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  rejoin:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>',
};

export const COLOR_NAME: Record<Color, string> = { red: 'Red', green: 'Green', yellow: 'Yellow', blue: 'Blue', purple: 'Purple', orange: 'Orange', white: 'White', black: 'Black' };

const ERRORS: Record<string, string> = {
  NETWORK: 'No connection. Check your internet.',
  TIMEOUT: 'The server did not answer. Try again.',
  INVALID_CODE: 'That code is not right.',
  INVALID_USERNAME: 'Use 3–16 letters, numbers or _.',
  USERNAME_RESERVED: 'That name is reserved. Pick another.',
  USERNAME_TAKEN: 'That name is taken.',
  INVALID_AVATAR: 'That avatar is not available.',
  NOTHING_TO_CHANGE: 'Nothing to change.',
  DEVICE_NOT_VERIFIED: 'This device needs the access code first.',
  WRONG_PASSWORD: 'Wrong admin password.',
  WRONG_CREATE_PASSWORD: 'Wrong lobby creation password.',
  VOTE_RUNNING: 'A vote is already running.',
  NO_VOTE: 'That vote is over.',
  NOT_A_VOTER: "You're not playing in this game.",
  ALREADY_VOTED: 'You already answered.',
  WRONG_LOBBY_PASSWORD: 'Wrong lobby password.',
  LOBBY_NOT_FOUND: 'That lobby no longer exists.',
  LOBBY_FULL: 'The lobby is full.',
  TOO_MANY_WATCHING: `Already ${MAX_SPECTATORS} people watching.`,
  NOT_SEATED: 'Take a seat first.',
  ALREADY_OUT: "You're already out of this game.",
  NOT_WATCHING: 'You already have a seat.',
  GAME_IN_PROGRESS: 'The game has already started.',
  ALREADY_IN_GAME: 'Finish or leave your current game first.',
  TOO_MANY_LOBBIES: 'Too many lobbies right now. Try later.',
  COLOR_TAKEN: 'That colour is taken.',
  NOT_HOST: 'Only the host can do that.',
  NOT_ENOUGH_PLAYERS: 'Need at least 2 players.',
  NOT_ALL_READY: 'Everyone must be ready.',
  NOT_YOUR_TURN: 'Not your turn.',
  WRONG_PHASE: 'Not now.',
  ILLEGAL_MOVE: 'That move is not allowed.',
  RATE_LIMITED: 'Slow down a little.',
  INVALID_NAME: 'Give the lobby a name.',
  PASSWORD_REQUIRED: 'Set a lobby password.',
  PASSWORD_TOO_SHORT: 'Use at least 4 characters.',
  PASSWORD_TOO_LONG: 'That password is too long.',
  MIC_DENIED: 'Microphone access is blocked. Allow it for this site in your browser settings.',
  NO_MIC_SUPPORT: "This browser can't do voice chat.",
  NOT_IN_VOICE: 'Join the voice chat first.',
  NOT_IN_GAME: 'Only players in this game can use its voice chat.',
  INVALID_BITRATE: 'Pick 6, 12, 24 or 48 kbps.',
  VOICE_DISABLED: 'The host turned voice chat off.',
  SEAT_EMPTY: 'That seat is free now: just tap it to move there.',
  SAME_SEAT: "That's your own seat.",
  SWAP_EXPIRED: 'That swap request is no longer valid.',
  TEAMS_NEED_FOUR: 'Team-up needs the 4-player board with all 4 seats filled: add bots to the open ones.',
  CHESS_FOR_TWO: 'Chess is for two. The others can watch: ask them to tap 👀 Watch instead first.',
  FORBIDDEN: 'Only an admin can do that.',
  LEARNING_LOCKED: 'This needs the learning code. Ask an admin for it.',
  NO_MORE_HINTS: 'No more hints here. You can do it!',
  PLAYING_A_PERSON: 'You are playing a person right now. No teacher until that game is over!',
  TOO_MANY_PLAYERS: 'Too many players for that board: someone has to watch or leave first.',
  NOT_HOME: 'Only tokens that are home can make a wildcard entry.',
  NO_LAPS_LEFT: 'That token has had its extra lap already.',
  SURRENDERED: "You've surrendered.",
  GAME_OVER: 'The game is over.',
  BAD_TOKENS: 'Pick at least one token.',
  NOT_ENOUGH_MONEY: 'Not enough money for that.',
  BID_TOO_LOW: 'Someone has already bid that much.',
  TOO_MANY_OFFERS: 'No more offers this turn.',
  EMPTY_OFFER: 'Both sides have to give something.',
  BAD_OFFER: 'That trade is no longer possible.',
  SLOW_DOWN: 'Easy! Wait a moment before the next one.',
};

export function errorText(code: string): string {
  return ERRORS[code] ?? `Something went wrong (${code}).`;
}

/** Toasts on screen, by kind and text, and when each goes: the same one again restarts it instead of stacking a copy. */
const showing = new Map<string, { node: HTMLElement; timer: ReturnType<typeof setTimeout> }>();

export function toast(msg: string, kind: 'info' | 'error' | 'success' = 'info', ms = 2200): void {
  const root = document.getElementById('toasts')!;
  const key = `${kind}:${msg}`;
  const had = showing.get(key);
  if (kind === 'error') play('error');
  let t: HTMLElement;
  if (had?.node.isConnected && !had.node.classList.contains('out')) {
    // Already up (a button tapped twice, the same refusal again): it nods and stays for its full time.
    t = had.node;
    clearTimeout(had.timer);
    t.classList.remove('again');
    void t.offsetWidth;
    t.classList.add('again');
  } else {
    t = el(`<div class="toast toast-${kind}">${esc(msg)}</div>`);
    root.appendChild(t);
  }
  const timer = setTimeout(() => {
    if (showing.get(key)?.node === t) showing.delete(key);
    t.classList.add('out');
    setTimeout(() => t.remove(), 300);
  }, ms);
  showing.set(key, { node: t, timer });
}

export interface ModalAction {
  label: string;
  kind?: 'primary' | 'danger' | 'ghost';
  /** Return false to keep the modal open. */
  onClick?: () => boolean | void | Promise<boolean | void>;
}

export function modal(opts: { title: string; body: string | HTMLElement; actions: ModalAction[]; onDismiss?: () => void }): {
  close: () => void;
  root: HTMLElement;
} {
  const root = document.getElementById('modal-root')!;
  const wrap = el(`
    <div class="modal-backdrop">
      <div class="modal" role="dialog" aria-modal="true">
        <h2>${esc(opts.title)}</h2>
        <div class="modal-body"></div>
        <div class="modal-actions"></div>
      </div>
    </div>`);
  const body = $(wrap, '.modal-body');
  if (typeof opts.body === 'string') body.innerHTML = opts.body;
  else body.appendChild(opts.body);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    wrap.classList.add('out');
    setTimeout(() => wrap.remove(), 200);
  };
  // Escape dismisses the dialog on top, like a tap beside it.
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const open = root.querySelectorAll('.modal-backdrop:not(.out)');
    if (open[open.length - 1] !== wrap) return;
    e.preventDefault();
    close();
    opts.onDismiss?.();
  };
  document.addEventListener('keydown', onKey);
  const actions = $(wrap, '.modal-actions');
  for (const a of opts.actions) {
    const b = el<HTMLButtonElement>(`<button class="btn btn-${a.kind ?? 'ghost'}">${esc(a.label)}</button>`);
    b.onclick = async () => {
      b.disabled = true;
      try {
        const keep = (await a.onClick?.()) === false;
        if (!keep) close();
      } finally {
        b.disabled = false;
      }
    };
    actions.appendChild(b);
  }
  wrap.addEventListener('pointerdown', (e) => {
    if (e.target === wrap) {
      close();
      opts.onDismiss?.();
    }
  });
  root.appendChild(wrap);
  ($(wrap, 'input:not([type=range])') as HTMLInputElement | null)?.focus();
  return { close, root: wrap };
}

export function confirmDialog(title: string, text: string, confirmLabel = 'Confirm', danger = false): Promise<boolean> {
  return new Promise((resolve) => {
    modal({
      title,
      body: `<p>${esc(text)}</p>`,
      actions: [
        { label: 'Cancel', onClick: () => resolve(false) },
        { label: confirmLabel, kind: danger ? 'danger' : 'primary', onClick: () => resolve(true) },
      ],
      onDismiss: () => resolve(false),
    });
  });
}

/** Scrolls a row sideways so that `node` is in its middle. (scrollIntoView would move the page round it as well.) */
export function centreIn(row: HTMLElement, node: HTMLElement | null): void {
  if (node) row.scrollLeft = node.offsetLeft - (row.clientWidth - node.offsetWidth) / 2;
}

export function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
