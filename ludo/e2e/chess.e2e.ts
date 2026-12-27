/**
 * Browser tests for chess (v6.0): the school with its teacher and the real engine, the board under
 * a finger, every window shape, and a game between two phones. Run with `npm run test:e2e`.
 */
import type { Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ChessState } from '../src/shared/chess/duel.js';
import { trapOf } from '../src/shared/chess/traps.js';
import { START_FEN, moveFromSan, playLine, uciOf } from '../src/shared/chess/rules.js';
import { BUILT, CHROME, setup, shot, sleep, tap, until } from './helpers.js';

const text = (p: Page, sel: string) => p.$eval(sel, (e) => (e as HTMLElement).innerText.replace(/\s+/g, ' ').trim());
/** Where to put a finger: the middle of a square, or a part of the figure standing on it (0 is its top). */
const spot = (p: Page, name: string, figure?: number) =>
  p.evaluate(
    ([name, figure]) => {
      const c = document.querySelector<HTMLElement>(`.csq[data-name="${name}"]`)!;
      const man = figure === null ? null : document.querySelector(`.cman[data-p="${c.dataset.s}"] .chessman`);
      const r = (man ?? c).getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height * (man ? figure! : 0.5) };
    },
    [name, figure ?? null] as const,
  );
const touch = async (p: Page, name: string, figure?: number) => {
  const { x, y } = await spot(p, name, figure);
  await p.touchscreen.tap(x, y);
  await sleep(60);
};
const move = async (p: Page, uci: string) => {
  await touch(p, uci.slice(0, 2), 0.5);
  await touch(p, uci.slice(2, 4));
  await sleep(450);
};
/** The square a piece was picked up from. */
const picked = (p: Page) => p.evaluate(() => document.querySelector<HTMLElement>('.cman.picked')?.dataset.p ?? null);
const phase = (p: Page) => p.$eval('.screen-training', (e) => (e as HTMLElement).dataset.phase);
/** The dialog that is open; one that closes stays in the page while it fades. */
const OPEN = '.modal-backdrop:not(.out)';
const SHAPES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'small', width: 360, height: 640 },
  { name: 'fold-inner', width: 840, height: 1000 },
  { name: 'landscape', width: 844, height: 390 },
  { name: 'tablet', width: 1180, height: 820 },
];
/** The board with its men, the cards and the buttons: in the window, not on top of each other, and nothing scrolls sideways. */
const fits = (p: Page) =>
  p.evaluate(() => {
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const men = [...document.querySelectorAll('.cman .chessman')].map((e) => e.getBoundingClientRect());
    const board = box('.board-slab');
    const [foot, them, talk] = [box('.ct-foot'), box('.ct-them'), box('.ct-talk')];
    const inside = [board, foot, them, talk, ...men].every((r) => r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1);
    const over = (a: DOMRect, b: DOMRect) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
    return { inside, apart: !over(board, foot) && !over(board, talk), wide: document.documentElement.scrollWidth > innerWidth, big: board.width >= Math.min(innerWidth, innerHeight) * 0.45 };
  });

describe.skipIf(!CHROME || !BUILT)('chess', () => {
  let t: Awaited<ReturnType<typeof setup>>;
  let p: Page;
  beforeAll(async () => {
    t = await setup();
    p = await t.phone('alice');
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await sleep(300);
  });
  afterAll(() => t?.close());
  /** An item of the home screen's menu. */
  const menu = async (x: Page, label: string) => {
    await tap(x, '#menu');
    await x.waitForSelector(`${OPEN} .menu-item`);
    await x.evaluate(([open, x]) => [...document.querySelectorAll<HTMLElement>(`${open} .menu-item`)].find((b) => b.innerText.includes(x))!.click(), [OPEN, label] as const);
  };
  let boss: Page;

  it('the school asks for the learning code, which an admin finds in the panel', async () => {
    await tap(p, '#games [data-game=chess]');
    expect(await text(p, `${OPEN} [data-way=school]`)).toContain('Needs the learning code');
    await sleep(300);
    await shot(p, 'chess-locked');
    await tap(p, '[data-way=school]');
    await p.waitForSelector(`${OPEN} #learning-code`);
    await sleep(400);
    await shot(p, 'chess-code');

    boss = await t.phone('boss');
    await menu(boss, 'Admin login');
    await boss.waitForSelector(`${OPEN} [placeholder="Admin password"]`);
    await boss.type(`${OPEN} [placeholder="Admin password"]`, 'admin');
    await tap(boss, `${OPEN} .btn-primary`);
    await tap(boss, '[data-tab=code]');
    await boss.waitForSelector('#learning-code');
    await sleep(500);
    await shot(boss, 'admin-codes');
    // A new one of each, with the buttons an admin sees.
    for (const [button, gate] of [['#new-code', 'gate'], ['#new-learning-code', 'learningGate']] as const) {
      const before = t.server.ctx[gate].current;
      const { width, height } = await boss.$eval(button, (b) => b.getBoundingClientRect().toJSON());
      expect(width * height).toBeGreaterThan(2000);
      await (await boss.$(button))!.tap();
      await until(`a new code (${button})`, () => t.server.ctx[gate].current !== before);
    }
    await until('it is shown', async () => (await text(boss, '#learning-code')).replace(/\D/g, '') === t.server.ctx.learningGate.current);
    const code = t.server.ctx.learningGate.current;

    await p.type(`${OPEN} #learning-code`, code === '000000' ? '000001' : '000000');
    await until('no', async () => (await text(p, '#learning-error')) === 'That code is not right.');
    await p.type(`${OPEN} #learning-code`, code);
    await tap(p, '[data-level="1"]');
    await p.waitForSelector('.step');
    expect(await text(p, '.hero-rating b')).toBe('700');
    await shot(p, 'chess-school');
  });

  it('a trap: warned, caught, a second try, avoided', async () => {
    const legal = trapOf('legal')!;
    const { end } = playLine(START_FEN, legal.line);
    const uci = (san: string) => uciOf(moveFromSan(end, san)!);
    await tap(p, '[data-tab=traps]');
    await tap(p, '[data-trap=legal]');
    await p.waitForSelector('.screen-training .cman');
    await until('the warning', async () => (await phase(p)) === 'you' && (await text(p, '#talk')).includes('Something is wrong here'));
    await sleep(900);
    await move(p, uci(legal.bait[0].move));
    await until('caught', async () => (await phase(p)) === 'wrong');
    expect(await text(p, '#talk')).toContain('Légal');
    await shot(p, 'chess-trap');
    await tap(p, '#act-again');
    await until('my move again', async () => (await phase(p)) === 'you' && (await p.$('.my-move')) !== null);
    await sleep(500);
    await move(p, uci(legal.answer[0]));
    await until('the star', async () => (await text(p, '#talk')).includes('Trap avoided'), 20_000);
    await tap(p, '#act-stop');
    await until('the next one', async () => (await text(p, '#talk')).includes('Something is wrong here'), 20_000);
    await tap(p, '#back');
    await p.waitForSelector('.trap.weak');
  });

  it('a finger picks up what it touches: every piece, in 3D and in 2D', async () => {
    await tap(p, '#play');
    await tap(p, '[data-side=w]');
    await tap(p, '.modal .btn-primary');
    await p.waitForSelector('.screen-training .cman');
    await until('my turn', async () => (await phase(p)) === 'you');
    await sleep(900);
    const at = (name: string) => String((Number(name[1]) - 1) * 8 + 'abcdefgh'.indexOf(name[0]));
    for (const view of ['3D', '2D']) {
      // The upper part of each figure, and its foot.
      for (const name of ['a2', 'c2', 'e2', 'h2', 'b1', 'g1']) {
        for (const part of [0.25, 0.85]) {
          await touch(p, name, part);
          expect([view, name, part, await picked(p)]).toEqual([view, name, part, at(name)]);
          await touch(p, name, part);
          expect(await picked(p)).toBeNull();
        }
      }
      await tap(p, '#view');
      await sleep(500);
    }
  });

  it('a hint, a move, an answer; and it all fits every window', async () => {
    await tap(p, '#act-hint');
    await until('the hint', async () => (await text(p, '#talk')).includes('Hint 1 of'));
    // The teacher's corner has grown, and the board made room.
    await sleep(600);
    await move(p, 'e2e4');
    await until('the answer', async () => (await phase(p)) === 'you' && (await p.$$('.mv')).length === 2, 20_000);
    for (const s of SHAPES) {
      await p.setViewport({ width: s.width, height: s.height, isMobile: true, hasTouch: true });
      await sleep(500);
      expect([s.name, await fits(p)]).toEqual([s.name, { inside: true, apart: true, wide: false, big: true }]);
      await shot(p, `chess-${s.name}`);
    }
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await sleep(300);
    // It waits for you: from the school, after a reload.
    await p.reload();
    await tap(p, '#play');
    await p.waitForSelector('.screen-home');
    await tap(p, '#games [data-game=chess]');
    await tap(p, '[data-way=school]');
    await tap(p, '#resume');
    await until('the same game', async () => (await p.$$('.mv')).length === 2);
    await tap(p, '#back');
  });

  it('a lesson: look, find, answer', async () => {
    await tap(p, '[data-tab=lessons]');
    await tap(p, '[data-lesson=loose]');
    await p.waitForSelector('.screen-lesson .carrow');
    await tap(p, '#act-next');
    await sleep(500);
    await move(p, 'h3g4');
    await until('right', async () => (await text(p, '#talk')).includes('hxg4'));
    await tap(p, '#back');
    await p.waitForSelector('.lesson-row');
  });

  it('an admin can close it on this device: the code is asked for again', async () => {
    await tap(p, '.screen-school #back');
    await tap(boss, '[data-tab=devices]');
    await tap(boss, '[data-act=learning]');
    await tap(boss, `${OPEN} .btn-danger`);
    await until('closed', () => !t.server.ctx.devices.list().some((d) => d.learning_at));
    // The phone finds out when it goes there.
    await tap(p, '#games [data-game=chess]');
    await tap(p, '[data-way=school]');
    await until('sent home', async () => (await text(p, '#toasts')).includes('learning code'));
    await tap(p, '#games [data-game=chess]');
    await tap(p, '[data-way=school]');
    await p.waitForSelector(`${OPEN} #learning-code`);
    await tap(p, `${OPEN} .modal-actions .btn:first-child`);
  });

  it('two phones: clocks, a draw refused, mate, the results, and a pawn that gets to the end', { timeout: 90_000 }, async () => {
    const [a, b] = await t.lobby(['bea', 'carl']);
    await tap(a, '#game-pick [data-game=chess]');
    await b.waitForSelector('#clock:not([hidden])');
    expect(await a.$$eval('.seat', (s) => s.length)).toBe(2);
    await tap(b, '.bottom-bar .btn');
    await a.waitForSelector('#start:not(:disabled)');
    await tap(a, '#start');
    for (const x of [a, b]) {
      await x.waitForSelector('.screen-chess .cman');
      await x.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    }
    await sleep(700);
    const mine = await a.$eval('.players-bottom .pchip', (e) => (e as HTMLElement).dataset.color);
    const [w, bl] = mine === 'white' ? [a, b] : [b, a];
    const state = () => t.server.ctx.tables.get(t.server.ctx.lobbies.all().find((l) => l.game === 'chess')!.gameId!) as unknown as ChessState;
    const game = state();
    for (const [i, uci] of ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4'].entries()) {
      await move(i % 2 ? bl : w, uci);
      await until(uci, () => game.moves.length === i + 1);
      await sleep(350);
    }
    await tap(bl, '[data-say=offer]');
    await w.waitForSelector('[data-say=refuse]');
    await tap(w, '[data-say=refuse]');
    await until('no draw', () => game.offer === undefined);
    // No teacher in a game between people.
    expect(await w.$('#act-hint, .cnote')).toBeNull();
    await shot(w, 'chess-duel');
    await move(bl, 'g8f6');
    await until('g8f6', () => game.moves.length === 6);
    await sleep(400);
    await move(w, 'h5f7');
    await until('mate', () => game.finished);
    await w.waitForSelector('.screen-results', { timeout: 15_000 });
    expect(await text(w, '.screen-results')).toMatch(/won by checkmate/);
    await shot(w, 'chess-results');

    // Once more, to a pawn that can become a queen: asked, not answered, and another piece moved instead.
    for (const x of [a, b]) {
      await tap(x, '#lobby');
      await x.waitForSelector('.screen-lobby:not(.screen-out)');
    }
    await tap(b, '.bottom-bar .btn');
    await tap(a, '#start:not(:disabled)');
    for (const x of [a, b]) await x.waitForSelector('.screen-chess:not(.screen-out) .cman');
    await sleep(700);
    const again = state();
    const [w2, b2] = (await a.$eval('.players-bottom .pchip', (e) => (e as HTMLElement).dataset.color)) === 'white' ? [a, b] : [b, a];
    const play = async (moves: string[]) => {
      for (const uci of moves) {
        const n = again.moves.length;
        await move(n % 2 ? b2 : w2, uci);
        await until(uci, () => again.moves.length === n + 1);
        await sleep(350);
      }
    };
    await play(['a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'c8b7', 'a6b7', 'h7h6']);
    await move(w2, 'b7a8');
    await w2.waitForSelector('.promo');
    await shot(w2, 'chess-promotion');
    expect(again.moves).toHaveLength(8);
    await play(['g1f3']);
    expect(await w2.$('.promo')).toBeNull();
    await play(['h6h5']);
    expect(await w2.$('.promo')).toBeNull();
    await move(w2, 'b7a8');
    await tap(w2, '.promo button[aria-label=queen]');
    await until('the queen', () => again.moves.length === 11);
    expect(again.moves.map((m) => m.san).slice(8)).toEqual(['Nf3', 'h5', 'bxa8=Q']);
    expect(t.errors).toEqual([]);
  });
});
