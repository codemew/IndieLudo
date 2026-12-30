/**
 * Browser tests for v5.0: choosing a game, Snakes & Ladders and Business on their 3D boards, the
 * board themes, and reactions. The dice are scripted. Run with `npm run test:e2e`.
 */
import type { Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { BusinessState } from '../src/shared/business.js';
import { SQUARES } from '../src/shared/businessBoard.js';
import type { SnakesState } from '../src/shared/snakes.js';
import { BUILT, CHROME, setup, shot, sleep, tap, until } from './helpers.js';

const text = (p: Page, sel: string) => p.$eval(sel, (e) => (e as HTMLElement).innerText.replace(/\s+/g, ' ').trim());
/** The middle of an element on the screen. */
const mid = (p: Page, sel: string) =>
  p.$eval(sel, (e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
/** The board with everything standing on it, and the cards and buttons round it: all in the window, nothing scrolls. */
const fits = (p: Page) =>
  p.evaluate(() => {
    const box = (s: string) => [...document.querySelectorAll(s)].filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => e.getBoundingClientRect());
    const seen = [...box('.board-slab'), ...box('.pchip'), ...box('.dock .btn'), ...box('.game-top')];
    return {
      inside: seen.every((r) => r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1),
      scroll: document.documentElement.scrollWidth > innerWidth,
    };
  });
const SHAPES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'fold-cover', width: 416, height: 657 },
  { name: 'fold-inner', width: 840, height: 1000 },
  { name: 'landscape', width: 1113, height: 730 },
];

describe.skipIf(!CHROME || !BUILT)('choosing a game, and playing the new ones', () => {
  let t: Awaited<ReturnType<typeof setup>>;
  let alice: Page;
  let bob: Page;
  const lobby = () => t.server.ctx.lobbies.all()[0];
  const table = <S>() => t.server.ctx.tables.get(lobby().gameId!) as unknown as S;
  /** The animation is over and it is this player's turn. */
  const myTurn = (p: Page, sel = '#roll:not(:disabled)') => p.waitForSelector(sel, { timeout: 25_000 });
  /** Back to the lobby: everyone agrees to drop the game. */
  const drop = async () => {
    const id = lobby().gameId!;
    const voters = table<SnakesState>().seats.filter((s) => s.userId !== null).map((s) => ({ userId: s.userId!, username: s.username }));
    t.server.ctx.votes.start(id, voters[0], voters);
    for (const v of voters.slice(1)) t.server.ctx.votes.answer(id, v.userId, true);
    await Promise.all([alice, bob].map((p) => p.waitForSelector('.screen-lobby', { timeout: 10_000 })));
    await sleep(300);
  };
  const start = async (screen: string) => {
    await tap(bob, '.bottom-bar .btn');
    await alice.waitForSelector('#start:not(:disabled)', { timeout: 10_000 });
    await tap(alice, '#start');
    await Promise.all([alice, bob].map((p) => p.waitForSelector(screen)));
    await sleep(400);
  };

  beforeAll(async () => {
    t = await setup();
    [alice, bob] = await t.lobby(['alice', 'bob']);
  });
  afterAll(() => t?.close());

  it('the home screen offers the games, and a new lobby starts with the one tapped', async () => {
    const carol = await t.phone('carol');
    expect(await carol.$$eval('#games .game-card b', (bs) => bs.map((b) => b.textContent))).toEqual(['Ludo', 'Snakes & Ladders', 'Business', 'Chess']);
    await tap(carol, '#games [data-game=business]');
    await carol.waitForSelector('.modal [name=name]');
    expect(await carol.$eval('.modal .game-card.on', (b) => (b as HTMLElement).dataset.game)).toBe('business');
    await shot(carol, 'games-home');
    await carol.close();
  });

  it('the lobby: the host picks the game, everyone sees it and its own rules', async () => {
    await tap(alice, '#game-pick [data-game=snakes]');
    await until('bob sees it', async () => (await bob.$('#game-pick [data-game=snakes].on')) !== null);
    const shown = (p: Page) => p.$$eval('.rules-of', (rs) => rs.filter((r) => !(r as HTMLElement).hidden).map((r) => (r as HTMLElement).dataset.for));
    expect(await shown(alice)).toEqual(['snakes']);
    expect(await shown(bob)).toEqual(['snakes']);
    expect(await bob.$eval('#game-pick [data-game=business]', (b) => (b as HTMLButtonElement).disabled)).toBe(true);
    await tap(alice, '#surprises');
    await until('the rule is off', () => lobby().snakes?.surprises === false);
    await shot(alice, 'games-lobby');
  });

  it('Snakes & Ladders: a ladder up, a snake down, and nothing but the board moves the pieces', async () => {
    await start('.screen-snakes');
    await myTurn(alice);
    for (const v of SHAPES) {
      await alice.setViewport({ width: v.width, height: v.height, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      await sleep(400);
      expect(await fits(alice), v.name).toEqual({ inside: true, scroll: false });
      await shot(alice, `snakes-${v.name}`);
    }
    await alice.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await sleep(300);
    const before = await mid(alice, '.token.t-red .tok-body');
    t.dice.push(2);
    await tap(alice, '#roll');
    await myTurn(bob);
    // 2 is the foot of the ladder to 38: up the board, on both phones.
    expect(table<SnakesState>().pos.red).toBe(38);
    await until('alice’s phone caught up', async () => (await text(alice, '.pchip[data-color=red] .at-sq')) === '38');
    expect((await mid(alice, '.token.t-red .tok-body')).y).toBeLessThan(before.y - 80);
    expect(await text(bob, '.pchip[data-color=red] .at-sq')).toBe('38');
    // And bob onto a snake's head.
    table<SnakesState>().pos.green = 14;
    t.dice.push(2);
    await tap(bob, '#roll');
    await myTurn(alice);
    expect(table<SnakesState>().pos.green).toBe(6);
    await shot(alice, 'snakes-play');
    expect(t.errors).toEqual([]);
  });

  it('reactions: seen by the others, over the whole screen; a throw lands on a card', async () => {
    const layer = await alice.$eval('.emote-layer', (e) => ({ w: e.clientWidth, h: e.clientHeight }));
    expect(layer).toEqual({ w: 390, h: 844 });
    await tap(bob, '#emote');
    await tap(bob, '.emote-tray .emote-btn:not(.throw)');
    await alice.waitForSelector('.emote-pop', { timeout: 5000 });
    await sleep(500);
    const at = await mid(alice, '.emote-pop');
    expect(at.x > 0 && at.x < 390 && at.y > 0 && at.y < 844).toBe(true);
    await sleep(1200); // the server spaces them out
    await tap(bob, '#emote');
    await tap(bob, '.emote-tray .throw');
    await alice.waitForSelector('.emote-splat', { timeout: 5000 });
    const card = await mid(alice, '.pchip[data-color=red]');
    expect(Math.abs((await mid(alice, '.emote-splat')).y - card.y)).toBeLessThan(40);
  });

  it('2D is each phone’s own; the theme is everyone’s, and only an admin changes it', async () => {
    const look = (p: Page) => p.evaluate(() => ({ theme: document.querySelector<HTMLElement>('.screen-table')!.dataset.look, flat: document.querySelector('.is-flat') !== null && document.querySelector('.wrap-3d') === null, button: document.querySelector('#view')!.textContent }));
    const item = (p: Page) => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('.menu-item')].findIndex((b) => b.innerText.includes('Board theme')));
    const back = async (p: Page) => {
      await p.reload({ waitUntil: 'networkidle0' });
      await tap(p, '#play').catch(() => {});
      await p.waitForSelector('.screen-snakes', { timeout: 15_000 });
      await sleep(400);
    };
    await tap(alice, '#view');
    expect(await look(alice)).toEqual({ theme: 'classic', flat: true, button: '3D' });
    expect(await look(bob)).toEqual({ theme: 'classic', flat: false, button: '2D' });
    // Alice is the host, but no admin: her menu has no themes.
    await tap(alice, '#menu');
    await alice.waitForSelector('.menu-item');
    expect(await item(alice)).toBe(-1);
    await tap(alice, '.modal-actions .btn');
    // Bob is one: his choice is on both phones at once.
    const bobs = t.server.ctx.sessions.list().find((x) => x.username === 'bob')!;
    t.server.ctx.sessions.setAdmin(bobs.id, true);
    await back(bob);
    await tap(bob, '#menu');
    await bob.waitForSelector('.menu-item');
    const at = await item(bob);
    await bob.evaluate((i) => document.querySelectorAll<HTMLElement>('.menu-item')[i].click(), at);
    await tap(bob, '[data-theme-id=midnight]');
    for (const p of [alice, bob]) await until('midnight', async () => (await look(p)).theme === 'midnight', 5000);
    await shot(bob, 'theme-sheet');
    await tap(bob, '.modal-actions .btn');
    // After a reload: the game's theme, and the phone's own view.
    await back(alice);
    expect(await look(alice)).toEqual({ theme: 'midnight', flat: true, button: '3D' });
    expect(await fits(alice)).toEqual({ inside: true, scroll: false });
    await shot(alice, 'snakes-flat');
    await tap(alice, '#view');
    await sleep(900);
    expect(await look(alice)).toEqual({ theme: 'midnight', flat: false, button: '2D' });
    expect(t.errors).toEqual([]);
    await drop();
  });

  it('Business: buying a city, paying rent on it, and the property sheet', async () => {
    await tap(alice, '#game-pick [data-game=business]');
    await until('bob sees it', async () => (await bob.$('#game-pick [data-game=business].on')) !== null);
    await start('.screen-business');
    await myTurn(bob, '#hint');
    // The next game changed the board by itself, for both.
    for (const p of [alice, bob]) expect(await p.$eval('.screen-business', (x) => (x as HTMLElement).dataset.look)).toBe('candy');
    const first = table<BusinessState>().turn.seat === 0 ? [alice, bob] : [bob, alice];
    await myTurn(first[0]);
    for (const v of SHAPES) {
      await bob.setViewport({ width: v.width, height: v.height, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      await sleep(400);
      expect(await fits(bob), v.name).toEqual({ inside: true, scroll: false });
      await shot(bob, `business-${v.name}`);
    }
    await bob.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    // A new player is told what to do, by the button it is about; it goes away for good.
    expect(await text(first[0], '.coach')).toContain('Welcome to Business!');
    expect(await first[0].$eval('#roll', (b) => b.classList.contains('nudge'))).toBe(true);
    await tap(first[0], '.coach-ok');
    expect(await first[0].$('.coach')).toBeNull();
    await tap(first[0], '.tip-btn');
    expect(await text(first[0], '.coach')).toContain('Roll the dice');
    await tap(first[0], '.coach-ok');
    // The board is one finished picture (a large drawing lost its lower part for a moment on phones short of
    // memory), and dragging it round draws nothing anew: what stands on it only turns.
    await alice.waitForSelector('.town-pic.is-ready');
    expect(await alice.$eval('.town-svg', (s) => getComputedStyle(s).opacity)).toBe('0');
    expect(await alice.$eval('.town-pic', (c) => {
      const { width: w, height: h } = c as HTMLCanvasElement;
      const g = (c as HTMLCanvasElement).getContext('2d')!;
      // Something is drawn in every part of it, the lowest corners included.
      return [[0.05, 0.03], [0.95, 0.03], [0.5, 0.6], [0.05, 0.97], [0.95, 0.97]].every(([x, y]) => g.getImageData(Math.floor(x * w), Math.floor(y * h), 1, 1).data[3] === 255);
    })).toBe(true);
    await sleep(4000);
    await alice.evaluate(`{ window.__drawn = 0; const p = CanvasRenderingContext2D.prototype; for (const k of ['drawImage', 'clearRect']) { const f = p[k]; p[k] = function (...a) { window.__drawn++; return f.apply(this, a); }; } }`);
    const wrap = await alice.$eval('#board-wrap', (w) => w.getBoundingClientRect().toJSON() as DOMRect);
    await alice.mouse.move(wrap.x + 150, wrap.y + 200);
    await alice.mouse.down();
    for (let i = 1; i <= 8; i++) await alice.mouse.move(wrap.x + 150 + i * 14, wrap.y + 200 + i * 3);
    expect(await alice.$eval('.board-plane', (p) => Math.abs(parseFloat((p as HTMLElement).style.getPropertyValue('--yaw'))))).toBeGreaterThan(8);
    await sleep(500);
    await alice.mouse.up();
    await until('the board to swing back', () => alice.$eval('.board-plane', (p) => parseFloat((p as HTMLElement).style.getPropertyValue('--yaw')) === 0));
    expect(await alice.evaluate('window.__drawn')).toBe(0);
    // Whose vehicle is whose: a name on each, whole and on the screen, and neither covers the other.
    for (const view of ['3D', '2D']) {
      const tags = await alice.$$eval('.name-tag', (all) => all.map((e) => ({ name: e.textContent, ...JSON.parse(JSON.stringify(e.getBoundingClientRect())) })) as { name: string; left: number; right: number; top: number; bottom: number }[]);
      expect(tags.map((x) => x.name).sort(), view).toEqual(['alice', 'bob']);
      for (const x of tags) expect(x.left >= -1 && x.right <= 391, `${view}: ${x.name}`).toBe(true);
      const [a, b] = tags;
      expect(a.bottom <= b.top + 1 || b.bottom <= a.top + 1 || a.right <= b.left + 1 || b.right <= a.left + 1, view).toBe(true);
      // Every landmark is drawn, and touching one opens the deed of its own city.
      expect(await alice.$$eval('.sight[data-at]', (all) => all.filter((c) => (c as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, (c as HTMLCanvasElement).width, (c as HTMLCanvasElement).height).data.some(Boolean)).length), view).toBe(28);
      for (const name of ['Delhi', 'Agra', 'Goa', 'Kolkata']) {
        const at = await alice.$eval(`.sight[data-at="${SQUARES.findIndex((s) => s.name === name)}"]`, (c) => {
          const r = c.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height * 0.62 };
        });
        await alice.touchscreen.tap(at.x, at.y);
        await until(`the deed of ${name} (${view})`, async () => (await text(alice, '.pn-look .deed header')).includes(name));
        await tap(alice, '[data-look=close]');
        await sleep(120);
      }
      await tap(alice, '#view');
      await sleep(700);
    }
    const city = SQUARES.findIndex((s, i) => i >= 3 && s.kind === 'city');
    const dice = [city - 1 > 6 ? 6 : city - 1, city - (city - 1 > 6 ? 6 : city - 1)];
    t.dice.push(...dice);
    await tap(first[0], '#roll');
    await myTurn(first[0], '[data-act=buy]:not(:disabled)');
    expect(await text(first[0], '.bz-panel')).toContain(SQUARES[city].name);
    await shot(first[0], 'business-buy');
    await tap(first[0], '[data-act=buy]');
    await myTurn(first[1]);
    const owner = table<BusinessState>().owner[city]!;
    expect(owner).toBe(first[0] === alice ? 'red' : 'green');
    const cash = table<BusinessState>().cash[owner]!;
    t.dice.push(...dice);
    await tap(first[1], '#roll');
    await myTurn(first[0]);
    expect(table<BusinessState>().cash[owner]).toBeGreaterThan(cash);
    // Both read who paid whom.
    expect(await text(first[1], '#story')).toMatch(new RegExp(`^You pay \\w+ ₹[\\d,]+ rent for ${SQUARES[city].name}$`));
    expect(await text(first[0], '#story')).toMatch(new RegExp(`^\\w+ pays you ₹[\\d,]+ rent for ${SQUARES[city].name}$`));
    await tap(first[1], '#deeds');
    await first[1].waitForSelector('.props-sheet');
    await first[1].$eval(`.who-btn[data-tab=${owner}]`, (b) => (b as HTMLElement).click());
    expect(await text(first[1], '.prop-list')).toContain(SQUARES[city].name);
    await shot(first[1], 'business-deeds');
    expect(t.errors).toEqual([]);
  });

  it('the end: the results of a Business game, and the match in the history', async () => {
    await bob.keyboard.press('Escape'); // the property sheet, if it is still open
    await sleep(400);
    const pick = (label: string) => bob.evaluate((l) => [...document.querySelectorAll<HTMLElement>('.modal-backdrop:not(.out) button')].find((b) => b.innerText.includes(l))!.click(), label);
    await tap(bob, '#menu');
    await bob.waitForSelector('.menu-item');
    await pick('Surrender');
    await sleep(400);
    await pick('Surrender');
    await Promise.all([alice, bob].map((p) => p.waitForSelector('.screen-results', { timeout: 20_000 })));
    await sleep(700);
    const page = await text(alice, '.screen-results');
    expect(page).toContain('alice');
    expect(page).not.toMatch(/undefined|NaN/);
    await shot(alice, 'business-results');
    await tap(alice, '#home');
    await tap(alice, '#tab-history');
    await alice.waitForSelector('.match-card');
    expect(await text(alice, '.match-card')).toMatch(/Business.*2 players/);
    await tap(alice, '.match-card .match-open');
    await alice.waitForSelector('.screen-match .podium-row');
    expect(await alice.$eval('.screen-match h2', (x) => x.textContent)).toBe('You won');
    expect(await text(alice, '.screen-match')).not.toMatch(/undefined|NaN/);
    await sleep(600);
    await shot(alice, 'business-match');
    expect(t.errors).toEqual([]);
  });
});
