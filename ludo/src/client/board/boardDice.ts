import { diceFaces, SHOW } from '../dice.js';
import { el } from '../ui.js';
import { atTempo, reducedMotion } from './animate.js';

/**
 * Dice thrown onto the board itself (the table games): real cubes in the board's own space, that fly
 * in from the near edge, bounce twice, and lie there with the server's number on top. On the flat
 * board you see them from straight above.
 */
export class BoardDice {
  private dice: { box: HTMLElement; cube: HTMLElement; shadow: HTMLElement }[] = [];
  private group: HTMLElement;

  /** `at`: where they come to rest, and their size, in squares. */
  constructor(layer: HTMLElement, private at: { x: number; y: number; size: number }) {
    this.group = el(`<div class="board-dice" style="--ds:${at.size}" aria-hidden="true"></div>`);
    layer.appendChild(this.group);
  }

  private build(n: number): void {
    while (this.dice.length < n) {
      const box = el(`<div class="bd"><div class="bd-shadow"></div><div class="bd-lift"><div class="cube">${diceFaces()}</div></div></div>`);
      this.group.appendChild(box);
      this.dice.push({ box, cube: box.querySelector('.cube')!, shadow: box.querySelector('.bd-shadow')! });
    }
    this.dice.forEach((d, i) => (d.box.hidden = i >= n));
  }

  /** Lying on the board, showing these numbers (after a reload, or without animation). */
  show(values: readonly number[]): void {
    this.build(values.length);
    this.group.hidden = values.length === 0;
    values.forEach((v, i) => {
      const { box, cube } = this.dice[i];
      box.style.transform = this.rest(i, values.length, ((v * 37 + i * 53) % 36) - 18);
      cube.style.transform = `rotateX(${SHOW[v][0]}deg) rotateY(${SHOW[v][1]}deg)`;
    });
  }

  hide(): void {
    this.group.hidden = true;
  }

  private rest(i: number, n: number, turn: number): string {
    const x = this.at.x + (i - (n - 1) / 2) * this.at.size * 1.45;
    const y = this.at.y + (n > 1 ? (i ? 0.1 : -0.06) * this.at.size : 0);
    return `translate3d(calc(var(--cell-px) * ${x.toFixed(2)}), calc(var(--cell-px) * ${y.toFixed(2)}), 0) rotateZ(${turn}deg)`;
  }

  /** Throws them; resolves when they lie still. */
  async throw(values: readonly number[], ms: number): Promise<void> {
    this.show(values);
    if (reducedMotion()) return;
    const duration = atTempo(ms);
    await Promise.all(
      values.map(async (v, i) => {
        const { box, cube, shadow } = this.dice[i];
        const end = box.style.transform;
        const from = `translate3d(calc(var(--cell-px) * ${(this.at.x + (i ? 4.4 : 2.6)).toFixed(2)}), calc(var(--cell-px) * ${(this.at.y + 5).toFixed(2)}), 0) rotateZ(${i ? 160 : -140}deg)`;
        const lift = box.querySelector<HTMLElement>('.bd-lift')!;
        const z = (n: number) => ({ transform: `translateZ(calc(var(--cell-px) * ${n}))` });
        const late = i * 0.05;
        const slide = box.animate([{ transform: from }, { transform: end }], { duration, easing: 'cubic-bezier(.15,.65,.35,1)' });
        lift.animate([{ ...z(4.5), easing: 'ease-in' }, { ...z(0), offset: 0.3 + late, easing: 'ease-out' }, { ...z(2), offset: 0.46 + late, easing: 'ease-in' }, { ...z(0), offset: 0.62 + late, easing: 'ease-out' }, { ...z(0.6), offset: 0.72 + late, easing: 'ease-in' }, { ...z(0), offset: 0.82 + late }, z(0)], { duration });
        shadow.animate([{ opacity: 0.1, transform: 'scale(2)' }, { opacity: 0.6, transform: 'scale(1)', offset: 0.3 + late }, { opacity: 0.25, transform: 'scale(1.5)', offset: 0.46 + late }, { opacity: 0.6, transform: 'scale(1)', offset: 0.62 + late }, { opacity: 0.6, transform: 'scale(1)' }], { duration });
        const [x, y] = SHOW[v];
        cube.animate(
          [{ transform: `rotateX(${x + 900 + i * 180}deg) rotateY(${y - 720}deg) rotateZ(${i ? -70 : 50}deg)` }, { transform: `rotateX(${x + 180}deg) rotateY(${y - 90}deg) rotateZ(20deg)`, offset: 0.62 + late }, { transform: `rotateX(${x}deg) rotateY(${y}deg) rotateZ(0deg)`, offset: 0.86 + late }, { transform: `rotateX(${x}deg) rotateY(${y}deg) rotateZ(0deg)` }],
          { duration, easing: 'linear' },
        );
        await slide.finished.catch(() => {});
      }),
    );
  }
}
