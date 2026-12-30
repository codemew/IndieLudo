// @vitest-environment happy-dom
/** What keeps the boards from flickering: finished pictures instead of large drawings, drawn only when something changed. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flush } from './harness.js';

/** Notes what is drawn on canvases, which happy-dom can't do itself. */
const drawn: { canvas: HTMLCanvasElement; what: string }[] = [];
const real = HTMLCanvasElement.prototype.getContext;
beforeEach(() => {
  drawn.length = 0;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string) {
    if (kind !== '2d') return null;
    const note = (what: string) => () => void drawn.push({ canvas: this, what });
    return new Proxy({}, { get: (t: Record<string, unknown>, k: string) => t[k] ?? (k === 'createLinearGradient' ? () => ({ addColorStop: () => {} }) : ['fill', 'drawImage', 'clearRect'].includes(k) ? note(k) : () => {}), set: (t: Record<string, unknown>, k: string, v) => ((t[k] = v), true) });
  } as never;
});
afterEach(() => {
  HTMLCanvasElement.prototype.getContext = real;
});

/** How the browser gets an image ready. */
const decoding = (fn: (this: HTMLImageElement) => Promise<void>): void => void Object.defineProperty(HTMLImageElement.prototype, 'decode', { value: fn, configurable: true, writable: true });

describe('a large drawing as one picture', () => {
  const setup = () => {
    document.body.innerHTML = '<svg viewBox="0 0 10 10"><rect class="a" width="10" height="10"/></svg><canvas></canvas>';
    return { svg: document.querySelector('svg') as unknown as SVGSVGElement, canvas: document.querySelector('canvas')! };
  };

  it('is as fine as asked, but never larger than a phone can hold; the drawing goes with its colours', async () => {
    const { pictureOf } = await import('../../../src/client/board/flatten.js');
    const { svg, canvas } = setup();
    let src = '';
    decoding(async function (this: HTMLImageElement) {
      src = this.src;
    });
    const pic = pictureOf(svg, canvas);
    await pic.paint(300, 400, 2);
    expect([canvas.width, canvas.height]).toEqual([600, 800]);
    expect(canvas.classList.contains('is-ready')).toBe(true);
    expect(decodeURIComponent(src)).toMatch(/<rect[^>]*style="fill:/);
    await pic.paint(3000, 4000, 3);
    expect(canvas.width * canvas.height).toBeLessThanOrEqual(4_210_000);
    // No room yet: nothing happens.
    await pic.paint(0, 0, 3);
    expect(canvas.width * canvas.height).toBeGreaterThan(4_000_000);
  });

  it('of two at once only the later one counts; without help from the browser the drawing stays', async () => {
    const { pictureOf } = await import('../../../src/client/board/flatten.js');
    const { svg, canvas } = setup();
    const waiting: (() => void)[] = [];
    decoding(() => new Promise<void>((r) => waiting.push(r)));
    const pic = pictureOf(svg, canvas);
    const both = [pic.paint(100, 100, 1), pic.paint(200, 200, 1)];
    waiting[1]();
    await both[1];
    waiting[0]();
    await both[0];
    expect(canvas.width).toBe(200);
    decoding(() => Promise.reject(new Error('no')));
    await pic.paint(300, 300, 1);
    expect(canvas.classList.contains('is-ready')).toBe(false);
  });
});

describe('what stands on the board', () => {
  it('is drawn when it changes, and only then', async () => {
    const { SightLayer } = await import('../../../src/client/board/sights.js');
    const { townSprites } = await import('../../../src/client/board/town.js');
    let layout = () => {};
    const stage = { size: { cols: 9, rows: 13 }, cellPx: 40, zoomed: 1, onLayout: (fn: () => void) => (layout = fn) };
    const layer = document.createElement('div');
    const sights = new SightLayer(layer, stage as never);
    const put = (built: number) => townSprites(built).forEach((s, k) => sights.put(k, s));
    const times = async () => {
      drawn.length = 0;
      for (let i = 0; i < 100; i++) await flush(4);
      return drawn.filter((d) => d.what === 'clearRect').length;
    };
    put(0);
    const all = await times();
    expect(all).toBe(layer.children.length);
    // The same town again: nothing to do.
    put(0);
    expect(await times()).toBe(0);
    // Taller buildings: only those.
    put(40);
    const taller = await times();
    expect(taller).toBeGreaterThan(0);
    expect(taller).toBeLessThanOrEqual(6);
    sights.mark(37, 'red', false);
    expect(await times()).toBe(1);
    // Another size of the board: everything.
    layout();
    expect(await times()).toBe(all);
    sights.drop('tree0');
    expect(layer.children.length).toBe(all - 1);
    sights.destroy();
  });
});
