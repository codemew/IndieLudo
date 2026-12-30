/**
 * Turns a large SVG on the page into one finished picture on a canvas.
 *
 * A browser keeps a large drawing in tiles, and when a phone's graphics memory runs short it drops
 * some of them for a moment, the lower ones first: the lower part of the Business board blinked. A
 * canvas is a single picture; it is there or it isn't.
 */

/** What the page's style sheets say about the drawing, which a picture on its own wouldn't know. */
const LOOKS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor'] as const;
/** A picture has at most this many pixels (4 bytes each). */
const LARGEST = 4_200_000;

/** The drawing as an image of its own, as it looks now. */
async function imageOf(svg: SVGSVGElement, w: number, h: number): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const [from, to] = [svg.querySelectorAll<SVGElement>('*'), copy.querySelectorAll<SVGElement>('*')];
  from.forEach((e, i) => {
    if (e.closest('defs')) return;
    const s = getComputedStyle(e);
    to[i].setAttribute('style', LOOKS.map((p) => `${p}:${s.getPropertyValue(p)}`).join(';'));
    to[i].removeAttribute('class');
  });
  copy.removeAttribute('class');
  copy.removeAttribute('style');
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(w));
  copy.setAttribute('height', String(h));
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();
  return img;
}

/**
 * Keeps `canvas` a picture of `svg`. `paint` draws it again, `w` × `h` of the page's pixels large and
 * `fine` pixels for each of them; the last picture stays until the new one is ready. If the browser
 * can't, the SVG itself stays visible: the canvas has the class `is-ready` only while it shows the drawing.
 */
export function pictureOf(svg: SVGSVGElement, canvas: HTMLCanvasElement): { paint: (w: number, h: number, fine: number) => Promise<void> } {
  let turn = 0;
  return {
    async paint(w, h, fine) {
      const mine = ++turn;
      if (!w || !h) return;
      const k = Math.min(fine, Math.sqrt(LARGEST / (w * h)));
      const [pw, ph] = [Math.round(w * k), Math.round(h * k)];
      try {
        const img = await imageOf(svg, pw, ph);
        // Something changed meanwhile: a newer one is on its way.
        if (mine !== turn) return;
        const g = canvas.getContext('2d');
        if (!g) return;
        [canvas.width, canvas.height] = [pw, ph];
        g.drawImage(img, 0, 0, pw, ph);
        canvas.classList.add('is-ready');
      } catch {
        if (mine === turn) canvas.classList.remove('is-ready');
      }
    },
  };
}
