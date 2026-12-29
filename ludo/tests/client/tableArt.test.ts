import { describe, expect, it } from 'vitest';
import { fitBoard, TILT } from '../../src/client/board/stage.js';
import { ladderLine, snakeBody, snakeCurve, snakesBoardSvg, snakesSlices } from '../../src/client/board/serpents.js';
import { businessBoardSvg, ownStyle, route, sideOf, townHtml, homesSprite, townSprites } from '../../src/client/board/town.js';
import { chipRows } from '../../src/client/tableShell.js';
import { BOARD_COLS, BOARD_ROWS, HOTEL, SQUARES, squareCell } from '../../src/shared/businessBoard.js';
import { CLASSIC_LADDERS, CLASSIC_SNAKES, freshBoard, squareAt } from '../../src/shared/snakes.js';

/** A repeatable stand-in for the server's dice. */
const rng = (seed: number) => {
  const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  return { die: () => 1 + Math.floor(next() * 6), int: (a: number, b: number) => a + Math.floor(next() * (b - a)) };
};

describe('fitting a board into its space', () => {
  it('lying flat, it is as large as its shape allows', () => {
    expect(fitBoard(390, 600, 15, 15)).toMatchObject({ width: 390, height: 390, scale: 1, shift: 0 });
    expect(fitBoard(600, 300, 10, 11)).toMatchObject({ width: 272, height: 300 });
    expect(fitBoard(0, 0, 15, 15)).toMatchObject({ width: 0, height: 0, scale: 1 });
  });

  it('leaning back, everything stays inside the space: its wide near edge, what stands at the far one, and its thickness', () => {
    const rad = (TILT * Math.PI) / 180;
    for (const [cols, rows] of [[15, 15], [17, 17], [10, 11], [9, 13]] as const) {
      for (const [w, h] of [[390, 500], [412, 330], [1000, 700], [360, 800], [840, 780]] as const) {
        const f = fitBoard(w, h, cols, rows, TILT, 1);
        const [bw, bh] = [f.width * f.scale, f.height * f.scale];
        const near = f.distance / (f.distance - (bh / 2) * Math.sin(rad));
        const far = f.distance / (f.distance + (bh / 2) * Math.sin(rad));
        expect(bw * near, `${cols}x${rows} in ${w}x${h}: width`).toBeLessThanOrEqual(w + 1);
        const top = (bh / 2) * Math.cos(rad) * far + (bh / rows);
        const bottom = (bh / 2) * Math.cos(rad) * near + (bh / rows) * 0.5;
        expect(top - f.shift, `${cols}x${rows} in ${w}x${h}: above`).toBeLessThanOrEqual(h / 2 + 1);
        expect(bottom + f.shift, `${cols}x${rows} in ${w}x${h}: below`).toBeLessThanOrEqual(h / 2 + 1);
        // And one of the two is used up: the board is no smaller than it has to be.
        expect(Math.max((bw * near * (1 + 0.48 / cols)) / w, (top + bottom) / h)).toBeGreaterThan(0.95);
      }
    }
  });
});

describe('the Snakes & Ladders board', () => {
  const near = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  it('a snake runs from its head to its tail, and stays on the board on its way', () => {
    const boards = [{ snakes: CLASSIC_SNAKES, ladders: CLASSIC_LADDERS }, ...Array.from({ length: 30 }, (_, i) => freshBoard(rng(i + 1)))];
    for (const { snakes, ladders } of boards) {
      for (const j of snakes) {
        const pts = snakeCurve(j);
        expect(near(pts[0], squareAt(j[0]))).toBeLessThan(0.01);
        expect(near(pts.at(-1)!, squareAt(j[1]))).toBeLessThan(0.01);
        for (const [x, y] of pts) {
          expect(x).toBeGreaterThan(-0.6);
          expect(x).toBeLessThan(9.6);
          expect(y).toBeGreaterThan(-0.6);
          expect(y).toBeLessThan(9.6);
        }
      }
      for (const j of ladders) {
        const pts = ladderLine(j);
        expect(near(pts[0], squareAt(j[0]))).toBeLessThan(0.01);
        expect(near(pts.at(-1)!, squareAt(j[1]))).toBeLessThan(0.01);
      }
    }
  });

  it('draws every square with its number, and every snake and ladder in each slice', () => {
    const svg = snakesBoardSvg(CLASSIC_SNAKES, CLASSIC_LADDERS);
    for (const n of [1, 10, 11, 57, 100]) expect(svg).toContain(`>${n}</text>`);
    expect(svg.match(/class="sq-bg"/g)).toHaveLength(100);
    const slices = snakesSlices(CLASSIC_SNAKES, CLASSIC_LADDERS);
    expect(slices.length).toBeGreaterThan(3);
    for (const s of slices.slice(0, 3)) expect(s.match(/<path/g)!.length).toBeGreaterThanOrEqual(CLASSIC_SNAKES.length + CLASSIC_LADDERS.length);
    for (const j of CLASSIC_SNAKES) expect(snakeBody(j)).not.toMatch(/NaN|undefined/);
  });
});

describe('the Business board', () => {
  it('has all its squares on it, each one once, with its name and price', () => {
    const svg = businessBoardSvg();
    expect(svg).not.toMatch(/NaN|undefined/);
    SQUARES.forEach((sq, i) => {
      expect(svg.match(new RegExp(`data-sq="${i}"`, 'g')), sq.name).toHaveLength(1);
      if (sq.kind === 'city') for (const word of sq.name.split(' ')) expect(svg).toContain(word);
    });
  });

  it('its edges: the squares follow each other round the board', () => {
    const sides = new Set(SQUARES.map((_, i) => sideOf(i)));
    expect(sides).toEqual(new Set(['corner', 'bottom', 'left', 'top', 'right']));
    const way = route(SQUARES.length - 3, 5);
    expect(way).toHaveLength(5);
    expect(way[2]).toEqual(squareCell(0));
    expect(route(2, 3, true).at(-1)).toEqual(squareCell(SQUARES.length - 1));
    for (const [c, r] of route(0, SQUARES.length)) expect(c === 0 || r === 0 || c === BOARD_COLS - 1 || r === BOARD_ROWS - 1).toBe(true);
  });

  it('buildings stand on the colour band of their square; owners have a strip', () => {
    SQUARES.forEach((sq, i) => {
      expect(ownStyle(i)).not.toMatch(/NaN|undefined/);
      if (sq.kind !== 'city') return;
      const [c, r] = squareCell(i);
      const at = homesSprite(i, 3);
      expect(at.x > c && at.x < c + 1 && at.y > r && at.y < r + 1, sq.name).toBe(true);
      // The band is on the side of the middle.
      expect(Math.hypot(at.x - 4.5, at.y - 6.5)).toBeLessThan(Math.hypot(c + 0.5 - 4.5, r + 0.5 - 6.5));
    });
    const city = SQUARES.findIndex((s) => s.kind === 'city');
    const wide = (level: number) => homesSprite(city, level).models()[0].extent.wide;
    expect(wide(4)).toBeLessThan(0.62);
    expect(homesSprite(city, 1).models()[0].size).toBeLessThan(homesSprite(city, 2).models()[0].size);
    expect(homesSprite(city, HOTEL).models()[0].extent.high).toBeGreaterThan(homesSprite(city, 4).models()[0].extent.high);
  });

  it('the town grows with what is built, and leaves the squares and the dice alone', () => {
    const high = (built: number) => [...townSprites(built)].filter(([k]) => k.startsWith('block')).reduce((n, [, s]) => n + s.models()[0].extent.high, 0);
    expect(high(12)).toBeGreaterThan(high(0));
    expect(high(40)).toBeGreaterThan(high(12));
    for (const [name, s] of townSprites(100)) {
      expect(s.x > 1.5 && s.x < 7.5 && s.y > 2 && s.y < 12, name).toBe(true);
      expect(Math.hypot(s.x - 4.5, s.y - 7.7), name).toBeGreaterThan(1.5);
    }
    expect(townHtml()).toContain('BUSINESS');
  });
});

it('the players sit round the board in the order of play', () => {
  expect(chipRows(['red', 'green', 'yellow', 'blue'])).toEqual([['red', 'green'], ['blue', 'yellow']]);
  expect(chipRows(['red', 'green', 'yellow'])).toEqual([['red', 'green'], ['yellow']]);
  expect(chipRows(['red', 'green', 'yellow', 'blue', 'orange', 'purple'])).toEqual([['red', 'green', 'yellow'], ['purple', 'orange', 'blue']]);
});
