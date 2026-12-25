import { REACTIONS, THROWS, isThrow, type EmoteId, type ThrowId } from '../shared/emotes.js';
import { avatarFace } from '../shared/avatars.js';
import type { Emote } from '../shared/protocol.js';
import type { Color, Seat } from '../shared/types.js';
import { showError } from './app.js';
import { reducedMotion } from './board/animate.js';
import { vibrate } from './haptics.js';
import { emit } from './net.js';
import { play } from './sound.js';
import { $, el, esc } from './ui.js';

/** How long something thrown is in the air. */
const FLIGHT_MS = 780;

export interface EmoteHost {
  root: HTMLElement;
  gameId: () => string;
  seats: () => Seat[];
  mine: () => Color | undefined;
  /** The player's card beside the board, where their reactions appear and things land. */
  chip: (color: Color) => HTMLElement | null;
}

/**
 * Reactions and things to throw, in any game: a tray to pick from, and how they look when the
 * server passes one on. A reaction pops out of its sender's card; a tomato flies from one card to
 * another, spinning, and splats.
 */
export class Emotes {
  private layer: HTMLElement;
  private tray: HTMLElement | null = null;
  private outside: ((e: Event) => void) | null = null;

  constructor(private host: EmoteHost) {
    this.layer = el('<div class="emote-layer" aria-hidden="true"></div>');
    host.root.appendChild(this.layer);
  }

  /** Opens the tray (or closes it). `at`: throw at this player, without asking who. */
  toggle(at?: Color): void {
    if (this.tray) return this.close();
    const { host } = this;
    const others = host.seats().filter((s) => s.color !== host.mine());
    const tray = el(`
      <div class="emote-tray no-orbit" role="dialog" aria-label="Reactions">
        <div class="emote-row">${REACTIONS.map((r) => `<button class="emote-btn" data-emote="${r.id}" aria-label="${r.name}" title="${r.name}">${r.icon}</button>`).join('')}</div>
        <div class="emote-cap">${at ? `Throw at ${esc(this.nameOf(at))}` : 'Throw at someone'}</div>
        <div class="emote-row">${THROWS.map((t) => `<button class="emote-btn throw" data-emote="${t.id}" aria-label="Throw: ${t.name}" title="${t.name}">${t.icon}</button>`).join('')}</div>
        <div class="emote-who" hidden></div>
      </div>`);
    host.root.appendChild(tray);
    this.tray = tray;
    tray.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.emote-btn');
      if (!b) return;
      const id = b.dataset.emote as EmoteId;
      if (!isThrow(id)) return void this.send(id);
      const target = at ?? (others.length === 1 ? others[0].color : null);
      if (target) return void this.send(id, target);
      this.askWho(id, others);
    });
    this.outside = (e: Event) => {
      const t = e.target as Element;
      if (!tray.contains(t) && !t.closest('#emote')) this.close();
    };
    document.addEventListener('pointerdown', this.outside, true);
  }

  private askWho(id: ThrowId, others: Seat[]): void {
    const who = $(this.tray!, '.emote-who');
    play('tap');
    who.hidden = false;
    who.innerHTML = `<span class="emote-item" aria-hidden="true">${THROWS.find((t) => t.id === id)!.icon} ➜</span>${others
      .map((s) => `<button class="who-btn p-${s.color}" data-color="${s.color}"><span class="pchip-dot">${s.controller !== 'human' ? '🤖' : esc(avatarFace(s.avatar, s.username))}</span>${esc(s.username)}</button>`)
      .join('')}`;
    who.querySelectorAll<HTMLButtonElement>('.who-btn').forEach((b) => (b.onclick = () => void this.send(id, b.dataset.color as Color)));
  }

  close(): void {
    this.tray?.remove();
    this.tray = null;
    if (this.outside) document.removeEventListener('pointerdown', this.outside, true);
    this.outside = null;
  }

  private async send(emote: EmoteId, to?: Color): Promise<void> {
    this.close();
    vibrate(8);
    const r = await emit('game:emote', { gameId: this.host.gameId(), emote, ...(to && { to }) });
    if (!r.ok) showError(r.error);
  }

  private nameOf(color: Color): string {
    return this.host.seats().find((s) => s.color === color)?.username ?? color;
  }

  /** The middle of a player's card in the layer; of the bottom of the screen for someone watching. */
  private spot(color: Color | null): { x: number; y: number } {
    const box = this.layer.getBoundingClientRect();
    const chip = color && this.host.chip(color);
    if (!chip) return { x: box.width / 2, y: box.height - 30 };
    const r = chip.getBoundingClientRect();
    return { x: r.left - box.left + Math.min(r.width / 2, 60), y: r.top - box.top + r.height / 2 };
  }

  private add(html: string, at: { x: number; y: number }, ms: number): HTMLElement {
    const node = el(html);
    node.style.left = `${at.x}px`;
    node.style.top = `${at.y}px`;
    this.layer.appendChild(node);
    setTimeout(() => node.remove(), ms);
    return node;
  }

  /** Someone reacted or threw something. */
  show(e: Emote): void {
    const from = this.spot(e.color);
    if (isThrow(e.emote) && e.to) return this.fly(e.emote, from, e.to, e.name, e.color === null);
    const r = REACTIONS.find((x) => x.id === e.emote);
    if (!r) return;
    play('emote');
    // Towards the middle of the screen, so it isn't cut off at an edge.
    const up = from.y > this.layer.clientHeight / 2;
    this.add(`<div class="emote-pop ${up ? 'up' : 'down'}"><b>${r.icon}</b>${e.color === null ? `<small>${esc(e.name)}</small>` : ''}</div>`, from, 2400);
    if (!reducedMotion()) for (let i = 0; i < 5; i++) this.add(`<span class="emote-mini ${up ? 'up' : 'down'}" style="--dx:${Math.round((Math.random() - 0.5) * 120)}px;--d:${(i * 0.09).toFixed(2)}s">${r.icon}</span>`, from, 1900);
  }

  private fly(id: ThrowId, from: { x: number; y: number }, to: Color, name: string, watcher: boolean): void {
    const t = THROWS.find((x) => x.id === id)!;
    const end = this.spot(to);
    const land = () => {
      play(id === 'flowers' || id === 'heart' ? 'love' : 'splat');
      if (to === this.host.mine()) vibrate(40);
      const n = reducedMotion() ? 1 : 7;
      this.add(`<div class="emote-splat">${t.splat}</div>`, end, 1300);
      for (let i = 0; i < n; i++) this.add(`<span class="emote-bit" style="--a:${Math.round((360 / n) * i + Math.random() * 30)}deg">${t.splat}</span>`, end, 800);
      this.host.chip(to)?.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(-4deg) scale(0.93)' }, { transform: 'rotate(3deg) scale(1.03)' }, { transform: 'rotate(0) scale(1)' }], { duration: 420 });
    };
    if (reducedMotion()) return land();
    play('throw');
    const node = this.add(`<div class="emote-throw">${t.icon}${watcher ? `<small>${esc(name)}</small>` : ''}</div>`, from, FLIGHT_MS + 40);
    const dx = end.x - from.x;
    const dy = end.y - from.y;
    // An arc towards the viewer: it grows as it comes over the board and shrinks as it lands. Between
    // two cards at the top it hangs down instead, or it would leave the screen.
    const arc = Math.min(from.y, end.y) < 190 && Math.abs(dy) < 120 ? -120 : 120;
    const frames: Keyframe[] = [0, 0.2, 0.4, 0.6, 0.8, 1].map((p) => ({
      offset: p,
      transform: `translate(-50%, -50%) translate(${dx * p}px, ${dy * p - Math.sin(Math.PI * p) * arc}px) scale(${1 + Math.sin(Math.PI * p) * 1.7}) rotate(${p * 900}deg)`,
    }));
    node.animate(frames, { duration: FLIGHT_MS, easing: 'linear', fill: 'forwards' });
    setTimeout(land, FLIGHT_MS);
  }

  destroy(): void {
    this.close();
    this.layer.remove();
  }
}
