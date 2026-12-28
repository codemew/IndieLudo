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
  private tags = new Map<Color, HTMLElement>();

  constructor(private layer: HTMLElement, private cols = 0) {}

  /**
   * Puts a player's piece on the board. `face`: what its head shows; `canvas`: a picture standing on a
   * foot instead of a pawn; `name`: a tag over it (`mine`: it is yours).
   */
  add(color: Color, opts: { label: string; face?: string; canvas?: HTMLCanvasElement; name?: string; mine?: boolean }): void {
    let b = this.els.get(color);
    if (!b) {
      b = document.createElement('div');
      b.className = `token piece t-${color}${opts.canvas ? ' has-figure' : ''}`;
      b.innerHTML = `<span class="tok-shadow"></span><span class="tok-stand"><span class="tok-squash">${opts.canvas ? '<span class="fig-base"></span><span class="tok-body fig"></span>' : `${PAWN_FOOT}<span class="tok-body"></span>`}</span></span>`;
      b.setAttribute('role', 'img');
      this.layer.appendChild(b);
      this.els.set(color, b);
    }
    b.setAttribute('aria-label', opts.label);
    const face = opts.face ?? '';
    const body = b.querySelector<HTMLElement>('.tok-body')!;
    if (opts.canvas) body.replaceChildren(opts.canvas);
    else if (body.textContent !== face) body.innerHTML = esc(face);
    if (opts.name !== undefined && !this.tags.has(color)) {
      const tag = document.createElement('span');
      tag.className = `name-tag${opts.mine ? ' mine' : ''}`;
      tag.setAttribute('aria-hidden', 'true');
      tag.innerHTML = `<b>${esc(opts.name)}</b>`;
      b.appendChild(tag);
      this.tags.set(color, tag);
    }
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
    this.arrangeTags();
  }

  /** Names never cover each other: where pieces stand close together, their tags go one above the other. */
  arrangeTags(): void {
    const cell = this.layer.clientWidth / this.cols;
    if (!this.tags.size || !cell) return;
    const all = [...this.tags].filter(([c]) => this.spots.has(c)).map(([c, tag]) => ({ c, tag, x: this.spots.get(c)!.x + 0.5, y: this.spots.get(c)!.y, w: tag.offsetWidth / cell }));
    const rows = tagRows(all, this.cols);
    all.forEach(({ c, tag }, i) => {
      tag.style.setProperty('--k', (1 / this.spots.get(c)!.scale).toFixed(3));
      tag.style.setProperty('--row', String(rows[i].row));
      tag.style.setProperty('--aside', rows[i].aside.toFixed(3));
    });
  }
}

/** How high a name tag is, in squares, with the gap above it. */
const TAG_HIGH = 0.36;

/**
 * Which row each name tag goes in (0: right over its piece), and how far it moves to the side to stay on
 * the board. `x`,`y`: where the piece is, `w`: how wide its tag is, all in squares.
 */
export function tagRows(tags: readonly { x: number; y: number; w: number }[], cols: number): { row: number; aside: number }[] {
  const out = tags.map(({ x, w }) => ({ row: 0, aside: Math.max(0, w / 2 - x) - Math.max(0, x + w / 2 - cols) }));
  const done: { left: number; right: number; y: number }[] = [];
  // The nearest piece first: its name stays closest to it.
  for (const i of tags.map((_, k) => k).sort((a, b) => tags[b].y - tags[a].y || a - b)) {
    const { x, y, w } = tags[i];
    const [left, right] = [x + out[i].aside - w / 2, x + out[i].aside + w / 2];
    const free = (row: number) => done.every((d) => right <= d.left + 0.02 || left >= d.right - 0.02 || Math.abs(y - row * TAG_HIGH - d.y) >= TAG_HIGH - 0.01);
    while (out[i].row < tags.length && !free(out[i].row)) out[i].row++;
    done.push({ left, right, y: y - out[i].row * TAG_HIGH });
  }
  return out;
}
