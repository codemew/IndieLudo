/**
 * Browser tests for screen shapes other than a tall phone: a foldable's cover screen (Galaxy Z
 * Fold8: 10:16), its inner screen upright (3:4) and turned (4:3), each in the browser (shorter, for
 * the address bar) and fullscreen; and a phone, which must not change. Run with `npm run test:e2e`.
 */
import type { Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BUILT, CHROME, setup, shot, sleep, tap } from './helpers.js';

interface View {
  name: string;
  w: number;
  h: number;
  dpr: number;
  /** The board must be at least this big (its shorter side, CSS px). */
  board4: number;
  board6: number;
  /** The bars beside the board rather than above and below it. */
  side?: true;
}
const VIEWS: View[] = [
  { name: 'fold8-cover', w: 416, h: 657, dpr: 3, board4: 400, board6: 340 },
  { name: 'fold8-cover-browser', w: 416, h: 560, dpr: 3, board4: 340, board6: 250 },
  { name: 'fold8-inner', w: 840, h: 1113, dpr: 2.2, board4: 820, board6: 700 },
  { name: 'fold8-inner-browser', w: 840, h: 1000, dpr: 2.2, board4: 770, board6: 620 },
  { name: 'fold8-inner-landscape', w: 1113, h: 840, dpr: 2.2, board4: 700, board6: 600, side: true },
  { name: 'fold8-inner-landscape-browser', w: 1113, h: 730, dpr: 2.2, board4: 690, board6: 600, side: true },
  { name: 'phone', w: 390, h: 844, dpr: 3, board4: 380, board6: 380 },
];

async function view(p: Page, v: View) {
  await p.setViewport({ width: v.w, height: v.h, deviceScaleFactor: v.dpr, isMobile: true, hasTouch: true });
  await sleep(600);
}

/** Sizes on the game screen: everything must fit in the window, with no sideways scrolling. */
const gameBox = (p: Page) =>
  p.evaluate(() => {
    const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const board = r('#board');
    const top = r('.game-top');
    const dock = r('.dock');
    const chips = [...document.querySelectorAll('.pchip:not(.pchip-empty)')].map((c) => c.getBoundingClientRect());
    return {
      board: Math.min(board.width, board.height),
      inside:
        board.top >= 0 &&
        board.bottom <= innerHeight + 1 &&
        dock.bottom <= innerHeight + 1 &&
        chips.every((c) => c.bottom <= innerHeight + 1 && c.right <= innerWidth + 1),
      side: top.left >= board.right - 1,
      overlap: chips.some((c) => c.left < board.right && c.right > board.left && c.top < board.bottom && c.bottom > board.top),
      scroll: document.documentElement.scrollWidth > innerWidth,
    };
  });

describe.skipIf(!CHROME || !BUILT)('foldables, tablets and wide screens', () => {
  let t: Awaited<ReturnType<typeof setup>>;
  let alice: Page;
  let bob: Page;
  beforeAll(async () => {
    t = await setup();
    [alice, bob] = await t.lobby(['alice', 'bob']);
  });
  afterAll(() => t?.close());

  it('the lobby: rules beside the seats on a wide screen, one column otherwise', async () => {
    for (const v of VIEWS) {
      await view(alice, v);
      const cols = await alice.evaluate(() => {
        const a = document.querySelector('.lobby-rules')!.getBoundingClientRect();
        const b = document.querySelector('.lobby-people')!.getBoundingClientRect();
        return { beside: b.left >= a.right, scroll: document.documentElement.scrollWidth > innerWidth };
      });
      expect(cols, v.name).toEqual({ beside: Boolean(v.side), scroll: false });
      await shot(alice, `layout-lobby-${v.name}`);
    }
  });

  it('a 4-player board: as big as the screen allows, and everything fits', async () => {
    await tap(bob, '.bottom-bar .btn');
    await alice.waitForSelector('.bottom-bar .btn-primary:not(:disabled)', { timeout: 10_000 });
    await tap(alice, '.bottom-bar .btn-primary');
    await alice.waitForSelector('.screen-game');
    await sleep(3000);
    for (const v of VIEWS) {
      await view(alice, v);
      const g = await gameBox(alice);
      expect(g.board, v.name).toBeGreaterThanOrEqual(v.board4);
      expect({ inside: g.inside, side: g.side, overlap: g.overlap, scroll: g.scroll }, v.name).toEqual({
        inside: true,
        side: Boolean(v.side),
        overlap: false,
        scroll: false,
      });
      await shot(alice, `layout-game4-${v.name}`);
    }
    expect(t.errors).toEqual([]);
  });

  it('a 6-player board too', async () => {
    // Everyone agrees to drop this game: back in the lobby.
    const game = t.server.ctx.games.get(t.server.ctx.lobbies.all()[0].gameId!)!;
    const voters = game.seats.filter((s) => s.userId !== null).map((s) => ({ userId: s.userId!, username: s.username }));
    t.server.ctx.votes.start(game.id, voters[0], voters);
    for (const v of voters.slice(1)) t.server.ctx.votes.answer(game.id, v.userId, true);
    await view(alice, VIEWS.at(-1)!);
    await alice.waitForSelector('.screen-lobby');
    await tap(alice, '.size-opt[data-size="6"]');
    await sleep(500);
    await tap(alice, '#fill-bots');
    await sleep(500);
    await tap(bob, '.bottom-bar .btn');
    await alice.waitForSelector('.bottom-bar .btn-primary:not(:disabled)', { timeout: 10_000 });
    await tap(alice, '.bottom-bar .btn-primary');
    await alice.waitForSelector('.screen-game');
    await sleep(3000);
    for (const v of [...VIEWS, { name: 'short-landscape', w: 933, h: 500, dpr: 2, board4: 0, board6: 400, side: true as const }]) {
      await view(alice, v);
      const g = await gameBox(alice);
      expect(g.board, v.name).toBeGreaterThanOrEqual(v.board6);
      expect({ inside: g.inside, side: g.side, overlap: g.overlap, scroll: g.scroll }, v.name).toEqual({
        inside: true,
        side: Boolean(v.side),
        overlap: false,
        scroll: false,
      });
      await shot(alice, `layout-game6-${v.name}`);
    }
    expect(t.errors).toEqual([]);
  });
});
