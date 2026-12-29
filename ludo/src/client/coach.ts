import { play } from './sound.js';
import { KEYS, storage } from './storage.js';
import { el, esc } from './ui.js';

/** A hint for someone new to a game. */
export interface Tip {
  id: string;
  icon: string;
  title: string;
  text: string;
  /** The button it is about (a selector in the dock): it glows. */
  press?: string;
}

/**
 * Helps new players: a small card over the buttons explains something the first time it comes up, and
 * 💡 gives advice on the decision at hand. Nothing waits for it, and it can be turned off for good.
 */
export class Coach {
  private card: HTMLElement | null = null;
  private shown: Tip | null = null;
  readonly button: HTMLButtonElement;

  constructor(private dock: HTMLElement, private advice: () => Tip) {
    this.button = el<HTMLButtonElement>('<button class="tip-btn" aria-label="What should I do?" hidden>💡</button>');
    this.button.onclick = () => {
      play('tap');
      if (this.shown?.id === 'advice') this.close();
      else this.show(this.advice());
    };
    dock.querySelector('.hint-row')!.appendChild(this.button);
  }

  static get on(): boolean {
    return storage.get(KEYS.tips) !== 'off';
  }

  /** The lessons read on this device. */
  static get read(): Set<string> {
    return new Set((storage.get(KEYS.tipsRead) ?? '').split(',').filter(Boolean));
  }

  /** Off for good, or on again from the first one. */
  static set(on: boolean): void {
    if (on) {
      storage.remove(KEYS.tips);
      storage.remove(KEYS.tipsRead);
    } else storage.set(KEYS.tips, 'off');
  }

  /** The game stands still at this point: `lesson` is what a new player should hear about it, if anything; `asks`: they are to decide, and may ask. */
  update(lesson: (read: ReadonlySet<string>) => Tip | null, asks: boolean): void {
    this.button.hidden = !asks || !Coach.on;
    if (!Coach.on) return this.close();
    const read = Coach.read;
    // What it was about is over: it has done its work.
    const next = lesson(new Set([...read].filter((id) => id !== this.shown?.id)));
    if (this.shown && next?.id !== this.shown.id && (this.shown.id !== 'advice' || !asks)) this.close();
    if (!this.shown && next && !read.has(next.id)) this.show(next);
    else this.glow();
  }

  private show(tip: Tip): void {
    this.close();
    this.shown = tip;
    // Read once is enough, whether it is tapped away or the game goes on.
    if (tip.id !== 'advice') storage.set(KEYS.tipsRead, [...Coach.read.add(tip.id)].join());
    this.card = el(`<div class="coach" role="status"><span class="coach-icon" aria-hidden="true">${tip.icon}</span><div><b>${esc(tip.title)}</b><p>${esc(tip.text)}</p><div class="coach-acts"><button class="chip coach-ok">Got it</button><button class="coach-off">Turn tips off</button></div></div></div>`);
    this.card.querySelector<HTMLElement>('.coach-ok')!.onclick = () => this.close();
    this.card.querySelector<HTMLElement>('.coach-off')!.onclick = () => {
      Coach.set(false);
      this.button.hidden = true;
      this.close();
    };
    this.dock.appendChild(this.card);
    this.glow();
  }

  private glow(): void {
    this.dock.querySelectorAll('.nudge').forEach((b) => b.classList.remove('nudge'));
    if (this.shown?.press) this.dock.querySelector(this.shown.press)?.classList.add('nudge');
  }

  close(): void {
    this.card?.remove();
    this.card = null;
    this.shown = null;
    this.glow();
  }
}
