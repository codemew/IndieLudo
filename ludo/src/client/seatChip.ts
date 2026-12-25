import { avatarFace } from '../shared/avatars.js';
import type { Color, Seat } from '../shared/types.js';
import { reducedMotion } from './board/animate.js';
import { serverTime } from './clock.js';
import { volumeOf, volumeText } from './listenVolume.js';
import { pingText, signalBars } from './netUi.js';
import { $, esc, setHtml } from './ui.js';
import { canAdjust } from './volumeBubble.js';
import { voiceBadge } from './voiceUi.js';

export interface ChipView {
  /** Its turn (or, in an auction, its bid) now. */
  active: boolean;
  /** When the turn runs out, by the server's clock (0: no clock), and the server's time when that was sent. */
  deadline: number;
  serverNow: number;
  /** The line under the name, as HTML. */
  sub: string;
  me: number | undefined;
  /** Team-up: the partner's colour and name. */
  mate?: { color: Color; name: string };
}

/**
 * A player's card beside the board: avatar, name, mic, ping, a line of the game's own, and the
 * turn's timer. Built once; afterwards only the parts that changed are touched, since pings and
 * voice changes redraw the cards every few seconds.
 */
export function paintSeatChip(chip: HTMLElement, color: Color, seat: Seat | undefined, v: ChipView | null): void {
  if (!seat || !v) {
    chip.className = 'pchip pchip-empty';
    setHtml(chip, '');
    return;
  }
  const timed = v.active && v.deadline > 0;
  chip.className = `pchip p-${color}${v.active ? ' active' : ''}${timed ? ' timed' : ''}${seat.connected ? '' : ' offline'}`;
  // Tap and hold on another player's card: their volume, for us only (volumeBubble.ts).
  if (seat.controller === 'human' && canAdjust(seat.userId)) {
    chip.classList.add('holdable');
    chip.tabIndex = 0;
    chip.setAttribute('role', 'button');
    chip.setAttribute('aria-haspopup', 'true');
    // The card keeps reading as its own content (name, homes, ping, turn); the hint is only a description.
    chip.setAttribute('aria-describedby', `pvh-${color}`);
  } else {
    for (const a of ['tabindex', 'role', 'aria-haspopup', 'aria-describedby']) chip.removeAttribute(a);
  }
  setHtml(
    chip,
    '<span class="pchip-icon"><span class="pchip-dot"></span><span class="pchip-mate" hidden></span><span class="pchip-ping"></span></span>' +
      '<span class="pchip-text"><span class="pchip-name"><span class="pn"></span><span class="pchip-sig"></span></span><span class="pchip-sub"></span></span>' +
      '<span class="pchip-timer"><i></i></span>' +
      `<span class="sr-only" id="pvh-${color}" aria-hidden="true"></span>`,
  );
  $(chip, '.sr-only').textContent = chip.classList.contains('holdable') ? `Voice volume ${volumeText(volumeOf(seat.userId))}. Hold or press Enter to change it, for you only.` : '';
  const dot = $(chip, '.pchip-dot');
  setHtml(dot, seat.controller !== 'human' ? '🤖' : esc(avatarFace(seat.avatar, seat.username)));
  dot.classList.toggle('has-avatar', seat.controller === 'human' && Boolean(seat.avatar));
  // Talking rings (talkUi.ts) for anyone in the voice chat.
  if (seat.userId !== null && seat.controller !== 'bot') dot.dataset.talk = String(seat.userId);
  else delete dot.dataset.talk;
  setHtml($(chip, '.pchip-ping'), pingText(seat.userId));
  // Team-up: a small dot in the partner's colour on the avatar.
  const mate = $(chip, '.pchip-mate');
  mate.hidden = !v.mate;
  if (v.mate) {
    mate.className = `pchip-mate m-${v.mate.color}`;
    mate.title = `Teammate: ${v.mate.name}`;
  }
  // Name and mic badge apart from the signal bars, which change with every ping.
  setHtml($(chip, '.pn'), `<span class="pn-name">${esc(seat.username)}</span>${seat.userId === v.me ? ' <em>you</em>' : ''}${voiceBadge(seat.userId)}`);
  setHtml($(chip, '.pchip-sig'), signalBars(seat.userId));
  setHtml($(chip, '.pchip-sub'), v.sub);
  // The timer bar restarts only for a new deadline, not on every redraw.
  const bar = $(chip, '.pchip-timer i');
  const timerKey = timed ? String(v.deadline) : '';
  if (bar.dataset.deadline === timerKey) return;
  bar.dataset.deadline = timerKey;
  bar.getAnimations().forEach((a) => a.cancel());
  if (!timed) return;
  const total = Math.max(1, v.deadline - v.serverNow || 1);
  // By the server's clock as measured when its messages arrived (clock.ts): this state may
  // have waited behind an animation, or in the store while another screen was showing.
  const remaining = Math.max(0, v.deadline - serverTime());
  bar.animate([{ transform: `scaleX(${Math.min(1, remaining / total)})` }, { transform: 'scaleX(0)' }], { duration: remaining, fill: 'forwards' });
  // Running out: the bar blinks for the last stretch (5 s of a long turn, less of a short one).
  const urgent = Math.min(5000, total * 0.3);
  if (!reducedMotion() && remaining > 0) {
    bar.animate([{ opacity: 1 }, { opacity: 0.3 }, { opacity: 1 }], { duration: 500, iterations: Math.max(1, Math.ceil(Math.min(urgent, remaining) / 500)), delay: Math.max(0, remaining - urgent) });
  }
}
