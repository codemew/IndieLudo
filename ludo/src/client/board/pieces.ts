import type { Cell } from '../../shared/board.js';
import type { Color } from '../../shared/types.js';
import { esc } from '../ui.js';
import { PAWN_FOOT, fanOut, tf, type Placement } from './render.js';

/**
 * The players' pieces in the table games: one each, standing on the board like Ludo's pawns (the
 * same markup, so they hop, tumble and get squashed the same way: animate.ts).
 */
export class PieceLayer {
  private els = new Map<Color, HTMLElement>();
  private spots = new Map<Color, Placement>();

  constructor(private layer: HTMLElement) {}

  /** Puts a player's piece on the board. `face`: what its head shows; `figure`: an emoji standing on a foot instead of a pawn. */
  add(color: Color, opts: { label: string; face?: string; figure?: string }): void {
    let b = this.els.get(color);
    if (!b) {
      b = document.createElement('div');
      b.className = `token piece t-${color}${opts.figure ? ' has-figure' : ''}`;
      b.innerHTML = `<span class="tok-shadow"></span><span class="tok-stand"><span class="tok-squash">${opts.figure ? '<span class="fig-base"></span><span class="tok-body fig"></span>' : `${PAWN_FOOT}<span class="tok-body"></span>`}</span></span>`;
      b.setAttribute('role', 'img');
      this.layer.appendChild(b);
      this.els.set(color, b);
    }
    b.setAttribute('aria-label', opts.label);
    const face = opts.figure ?? opts.face ?? '';
    const body = b.querySelector<HTMLElement>('.tok-body')!;
    if (body.textContent !== face) body.innerHTML = esc(face);
  }

  get(color: Color): HTMLElement | undefined {
    return this.els.get(color);
  }

  /** Where a piece is drawn now. */
  spot(color: Color): Placement | undefined {
    return this.spots.get(color);
  }

  /** Every piece to its square, at once; the ones sharing a square stand side by side. Pieces not named are off the board. */
  place(cells: Map<Color, Cell>, active: Color | null): void {
    const groups = new Map<string, Color[]>();
    for (const [c, cell] of cells) groups.set(cell.join(), [...(groups.get(cell.join()) ?? []), c]);
    this.spots.clear();
    for (const members of groups.values()) members.forEach((c, i) => this.spots.set(c, fanOut(cells.get(c)!, i, members.length)));
    for (const [c, b] of this.els) {
      const p = this.spots.get(c);
      b.hidden = !p;
      b.classList.toggle('active', c === active);
      if (!p) continue;
      b.getAnimations().forEach((a) => a.cancel());
      b.style.transform = tf(p.x, p.y, p.scale);
    }
  }
}
