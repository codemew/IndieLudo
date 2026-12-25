/** Small solid things on the boards, made of CSS planes: presents, houses, hotels. */

export interface BoxOptions {
  /** Its near left corner is at `x`,`y`+`d`; all in squares. */
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  cls?: string;
  /** HTML on the top face. */
  top?: string;
  /** A pitched roof this high on top of it. */
  roof?: number;
}

/**
 * A box standing on the board. The walls you can never see (the back one) are left out. On the flat
 * board the walls fold away by themselves and only the top is left, which is what you'd see from above.
 */
export function boxHtml(o: BoxOptions): string {
  const n = (v: number) => v.toFixed(3);
  const roof = o.roof ?? 0;
  const slope = Math.hypot(o.d / 2, roof);
  const lean = (Math.atan2(roof, o.d / 2) * 180) / Math.PI;
  const top = roof
    ? `<i class="b3-r b3-rn" style="height:calc(var(--cell-px)*${n(slope)});--lean:${n(lean)}deg"></i><i class="b3-r b3-rs" style="height:calc(var(--cell-px)*${n(slope)});--lean:${n(lean)}deg"></i>`
    : `<i class="b3-t">${o.top ?? ''}</i>`;
  return `<div class="box3 ${o.cls ?? ''}${roof ? ' has-roof' : ''}" style="--x:${n(o.x)};--y:${n(o.y)};--w:${n(o.w)};--d:${n(o.d)};--h:${n(o.h)};--r:${n(roof)}" aria-hidden="true"><i class="b3-s"></i><i class="b3-e"></i><i class="b3-w"></i>${top}</div>`;
}
