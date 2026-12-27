// @vitest-environment happy-dom
/** Choosing a game (home, create dialog, lobby), how the boards look, and the table games' results and history. */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBusiness, type BusinessState } from '../../../src/shared/business.js';
import { GAME_KINDS, type GameKind } from '../../../src/shared/games.js';
import { createGameState } from '../../../src/shared/rules.js';
import { createSnakes, type SnakesState } from '../../../src/shared/snakes.js';
import { THEMES } from '../../../src/shared/themes.js';
import type { LobbySummary, PublicLobby, Seat } from '../../../src/shared/types.js';
import { click, flush, modalButton, setupDom, topModal } from './harness.js';
import { replies, resetNet, sentOf } from './fakeNet.js';

vi.mock('../../../src/client/net.js', () => import('./fakeNet.js'));
vi.mock('../../../src/client/app.js', () => ({ showError: vi.fn(), logout: vi.fn(), enterApp: vi.fn(), signOut: vi.fn(), boot: vi.fn() }));

let router: typeof import('../../../src/client/router.js');
let store: typeof import('../../../src/client/store.js');
let look: typeof import('../../../src/client/look.js');
let openGameMenu: typeof import('../../../src/client/gameMenu.js').openGameMenu;
const shown: string[] = [];
beforeAll(async () => {
  setupDom();
  router = await import('../../../src/client/router.js');
  store = await import('../../../src/client/store.js');
  look = await import('../../../src/client/look.js');
  ({ openGameMenu } = await import('../../../src/client/gameMenu.js'));
  router.register('home', (await import('../../../src/client/screens/home.js')).homeScreen);
  router.register('lobby', (await import('../../../src/client/screens/lobby.js')).lobbyScreen);
  router.register('results', (await import('../../../src/client/screens/results.js')).resultsScreen);
  for (const n of ['game', 'snakes', 'business', 'chess', 'school', 'blank']) router.register(n, () => void shown.push(n));
});
beforeEach(() => {
  resetNet();
  shown.length = 0;
  document.getElementById('modal-root')!.innerHTML = '';
  store.update({ user: { id: 1, username: 'alice' }, isAdmin: false, learning: false, lobby: null, game: null, table: null });
});
const show = (name: string) => {
  router.go('blank');
  document.getElementById('app')!.innerHTML = '';
  router.go(name);
};
const lobby = (over: Partial<PublicLobby> = {}): PublicLobby => ({
  id: 'L',
  name: 'Fam',
  hostId: 1,
  status: 'waiting',
  members: [{ color: 'red', userId: 1, username: 'alice', isBot: false, ready: false, connected: true }],
  spectators: [],
  gameId: null,
  teams: false,
  size: 4,
  ...over,
});
const q = <E extends HTMLElement = HTMLElement>(sel: string): E => document.querySelector<E>(sel)!;
const seat = (color: Seat['color'], userId: number | null, username: string): Omit<Seat, 'timeouts'> => ({ color, userId, username, controller: userId ? 'human' : 'bot', connected: true });
const SEATS = [seat('red', 1, 'alice'), seat('green', 2, 'bob'), seat('yellow', null, 'Bot Yellow')];
const rng = { die: () => 1, int: (min: number) => min };

describe('choosing a game', () => {
  it('home: a card for each game, and tapping one creates a lobby for it', async () => {
    show('home');
    expect([...document.querySelectorAll<HTMLElement>('#games .game-card')].map((b) => b.dataset.game)).toEqual([...GAME_KINDS]);
    replies['lobby:create'] = () => ({ ok: true, data: lobby({ game: 'snakes' }) });
    click('#games [data-game=snakes]');
    expect(topModal().querySelector<HTMLElement>('.game-card.on')!.dataset.game).toBe('snakes');
    click('[data-game=business]', topModal());
    expect(topModal().querySelectorAll('.game-card.on')).toHaveLength(1);
    topModal().querySelector<HTMLInputElement>('[name=name]')!.value = 'Fam';
    topModal().querySelector<HTMLInputElement>('[name=password]')!.value = 'pw';
    modalButton('Create');
    await flush(20);
    expect(sentOf('lobby:create')[0]).toMatchObject({ name: 'Fam', game: 'business' });
  });

  it('chess asks first: learn from the computer, or play a friend? The first needs the learning code, once', async () => {
    const asked: string[] = [];
    let answer: [number, unknown] = [403, { error: 'INVALID_CODE' }];
    globalThis.fetch = vi.fn(async (url: string, init: RequestInit) => {
      asked.push(`${init.method} ${url} ${String(init.body)}`);
      return new Response(JSON.stringify(answer[1]), { status: answer[0] });
    }) as never;
    const type = async (code: string) => {
      const input = topModal().querySelector<HTMLInputElement>('#learning-code')!;
      input.value = code;
      input.dispatchEvent(new Event('input'));
      await flush(20);
    };
    show('home');
    click('#games [data-game=chess]');
    expect(topModal().querySelector('[data-way=school]')!.textContent).toContain('Needs the learning code');
    click('[data-way=school]', topModal());
    expect(topModal().querySelector('h2')!.textContent).toBe('Enter learning code');
    expect(shown).not.toContain('school');
    // Not sent before it is complete; a wrong one can be corrected.
    await type('12a34');
    expect(asked).toEqual([]);
    await type('111111');
    expect(asked).toEqual(['POST /api/learning/unlock {"code":"111111"}']);
    expect(topModal().querySelector('#learning-error')!.textContent).toBe('That code is not right.');
    answer = [429, { error: 'INVALID_CODE', retryAfterSec: 60 }];
    await type('222222');
    expect(topModal().querySelector('#learning-error')!.textContent).toContain('Too many attempts. Try again in 1 min');
    expect(topModal().querySelector<HTMLInputElement>('#learning-code')!.disabled).toBe(true);
    modalButton('Cancel');
    await flush(20);
    answer = [200, { ok: true }];
    click('#games [data-game=chess]');
    click('[data-way=school]', topModal());
    await type('123456');
    await flush(500);
    expect(store.state.learning).toBe(true);
    expect(shown.at(-1)).toBe('school');
    // From now on this device just goes there.
    show('home');
    click('#games [data-game=chess]');
    expect(topModal().textContent).not.toContain('Needs the learning code');
    click('[data-way=school]', topModal());
    expect(shown.at(-1)).toBe('school');
    expect(asked).toHaveLength(3);
    show('home');
    click('#games [data-game=chess]');
    click('[data-way=friend]', topModal());
    await flush(300);
    expect(topModal().querySelector<HTMLElement>('.game-card.on')!.dataset.game).toBe('chess');
  });

  it('a chess lobby: two seats, White and Black, the clock, and how strong a bot plays', async () => {
    store.update({ lobby: lobby({ game: 'chess', chess: { clock: 2, level: 1400 }, members: [{ ...lobby().members[0], color: 'black' }] }) });
    show('lobby');
    expect([...document.querySelectorAll('.seat')].map((s) => s.className.match(/s-(white|black)/)?.[1])).toEqual(['white', 'black']);
    expect(q('#size').hidden).toBe(true);
    expect(q('#clock .mode-opt.on').textContent).toBe('10+5');
    click('#clock [data-clock="4"]');
    click('#bot-level [data-level="600"]');
    await flush();
    expect(sentOf('lobby:rules')).toEqual([{ clock: 4 }, { level: 600 }]);
    click('#how');
    expect(topModal().textContent).toContain('White moves first');
    expect(topModal().textContent).not.toMatch(/teacher|school/i);
  });

  it('the list says which game each lobby plays; my own opens the running game’s screen', async () => {
    const row = (id: string, game?: GameKind): LobbySummary => ({ id, name: `n-${id}`, hostName: 'bob', seats: 1, humans: 1, watchers: 0, status: 'waiting', size: 4, ...(game && { game }) }) as unknown as LobbySummary;
    store.update({ lobbies: [row('a'), row('b', 'snakes'), row('c', 'business')] });
    show('home');
    const badges = [...document.querySelectorAll('#lobby-list .lobby-card')].map((c) => c.querySelector('.badge-game')?.textContent ?? '');
    expect(badges[1]).toContain('Snakes');
    expect(badges[2]).toContain('Business');
    const table = { ...createSnakes({ id: 'S', lobbyId: 'L', seats: SEATS, rng }), serverNow: 0 };
    store.update({ lobby: lobby({ status: 'playing', gameId: 'S', game: 'snakes' }), table });
    click('.my-lobby-card');
    await flush();
    expect(shown.at(-1)).toBe('snakes');
  });

  it('the lobby: only the chosen game’s rules, and each of them is sent', async () => {
    store.update({ lobby: lobby() });
    show('lobby');
    const groups = () => [...document.querySelectorAll<HTMLElement>('.rules-of')].filter((g) => !g.hidden).map((g) => g.dataset.for);
    expect(groups()).toEqual(['ludo']);
    click('#game-pick [data-game=snakes]');
    await flush();
    expect(sentOf('lobby:game')).toEqual([{ game: 'snakes' }]);
    store.update({ lobby: lobby({ game: 'snakes', snakes: { surprises: true, bumps: false, pickDie: false, freshBoard: false } }) });
    expect(groups()).toEqual(['snakes']);
    expect(q('#mode').hidden).toBe(true);
    expect(q<HTMLInputElement>('#surprises').checked).toBe(true);
    for (const id of ['surprises', 'bumps', 'pickDie', 'freshBoard']) click(`#${id}`);
    await flush();
    expect(sentOf('lobby:rules')).toEqual([{ surprises: false }, { bumps: true }, { pickDie: true }, { freshBoard: true }]);
    click('#how');
    expect(topModal().querySelector('h2')!.textContent).toContain('Snakes & Ladders');
    expect(topModal().querySelectorAll('li').length).toBeGreaterThan(3);
    modalButton('Got it');

    store.update({ lobby: lobby({ game: 'business', business: { auctions: true, jackpot: false, rounds: 0 } }) });
    expect(groups()).toEqual(['business']);
    expect(q('#rounds .mode-opt.on').textContent).toBe('No limit');
    click('#rounds [data-rounds="40"]');
    click('#auctions');
    click('#jackpot');
    await flush();
    expect(sentOf('lobby:rules').slice(4)).toEqual([{ rounds: 40 }, { auctions: false }, { jackpot: true }]);
    // A Ludo rule of the new kind.
    store.update({ lobby: lobby({ portals: true }) });
    expect(q<HTMLInputElement>('#portals').checked).toBe(true);
  });

  it('a guest sees the choice but can’t change it; the game starting opens its own screen', async () => {
    store.update({ user: { id: 2, username: 'bob' }, lobby: lobby({ game: 'business', members: [...lobby().members, { color: 'green', userId: 2, username: 'bob', isBot: false, ready: false, connected: true }] }) });
    show('lobby');
    expect([...document.querySelectorAll<HTMLButtonElement>('#game-pick .game-card, #rounds .mode-opt')].every((b) => b.disabled)).toBe(true);
    expect([...document.querySelectorAll<HTMLInputElement>('.rules-of[data-for=business] input')].every((b) => b.disabled)).toBe(true);
    const table = { ...createBusiness({ id: 'B', lobbyId: 'L', seats: SEATS, rng }), serverNow: 0 };
    store.update({ table, lobby: lobby({ status: 'playing', gameId: 'B', game: 'business' }) });
    await flush();
    expect(shown.at(-1)).toBe('business');
  });
});

describe('how the boards look', () => {
  const button = () => {
    const b = document.createElement('button');
    document.getElementById('app')!.appendChild(b);
    return { b, off: look.bindViewButton(b) };
  };

  it('2D or 3D is this phone’s own: one button, which says what a tap gets you, and the choice is kept', () => {
    const heard: boolean[] = [];
    const offHeard = look.onLookChange(() => heard.push(look.is3d()));
    const { b, off } = button();
    expect([look.is3d(), b.textContent]).toEqual([true, '2D']);
    b.click();
    expect([look.is3d(), b.textContent, localStorage.getItem('ludo.flatBoard')]).toEqual([false, '3D', '1']);
    expect(b.getAttribute('aria-label')).toContain('Show the board in 3D');
    b.click();
    expect([look.is3d(), b.textContent]).toEqual([true, '2D']);
    expect(heard).toEqual([false, true]);
    offHeard();
    off();
    // It is only a view: nothing about it before a game, and the server never hears of it.
    for (const screen of ['home', 'lobby']) {
      store.update({ lobby: lobby() });
      show(screen);
      expect(document.body.textContent).not.toMatch(/\b[23]D\b/);
    }
    expect(sentOf('game:theme')).toEqual([]);
  });

  it('the theme is the game’s: it follows the server, and an unknown one is Classic', () => {
    const heard: string[] = [];
    const off = look.onLookChange(() => heard.push(look.theme()));
    expect([look.setTheme('candy'), look.setTheme('candy'), look.setTheme('nonsense'), look.setTheme(undefined)]).toEqual([true, false, true, false]);
    expect(heard).toEqual(['candy', 'classic']);
    off();
  });

  it('only an admin’s menu can change it, for everyone, while the game is on', async () => {
    const menu = (finished = false) => {
      document.getElementById('modal-root')!.innerHTML = '';
      openGameMenu({ game: 'ludo', gameId: 'G', finished, seats: [], mine: undefined, surrender: null });
      return [...topModal().querySelectorAll<HTMLElement>('.menu-item')].find((b) => b.textContent!.includes('theme'));
    };
    expect(menu()).toBeUndefined();
    store.update({ isAdmin: true });
    expect(menu(true)).toBeUndefined();
    expect(menu()!.textContent).toBe('🎨 Board theme for everyone: 🎲 Classic');
    menu()!.click();
    const on = () => topModal().querySelector<HTMLElement>('.theme-opt[aria-checked=true]')!.dataset.themeId;
    expect([topModal().querySelectorAll('.theme-opt').length, on()]).toEqual([THEMES.length, 'classic']);
    // The one it already has: nothing to send.
    click('[data-theme-id=classic]', topModal());
    click('[data-theme-id=midnight]', topModal());
    await flush();
    expect(sentOf('game:theme')).toEqual([{ gameId: 'G', theme: 'midnight' }]);
    // The board changes when the server says so, for this phone like for the others.
    expect(on()).toBe('classic');
    look.setTheme('midnight');
    expect(on()).toBe('midnight');
    look.setTheme('classic');
    store.update({ isAdmin: false });
  });
});

describe('the end of a table game', () => {
  const snakes = (): SnakesState & { serverNow: number } => {
    const s = createSnakes({ id: 'S', lobbyId: 'L', seats: SEATS, rules: { surprises: true, bumps: true }, rng });
    s.pos = { red: 100, green: 62, yellow: 31 };
    s.finished = true;
    s.ranks = ['red', 'green', 'yellow'];
    s.surrendered = ['yellow'];
    Object.assign(s.stats.red!, { climbs: 3, rolls: [3, 2, 1, 4, 2, 5] });
    Object.assign(s.stats.green!, { bites: 4 });
    return { ...s, serverNow: 0 };
  };
  const business = (): BusinessState & { serverNow: number } => {
    const s = createBusiness({ id: 'B', lobbyId: 'L', seats: SEATS, rng });
    s.finished = true;
    s.ranks = ['green', 'red', 'yellow'];
    s.surrendered = ['yellow'];
    s.owner[1] = 'green';
    s.owner[3] = 'green';
    s.level[1] = 5;
    s.level[3] = 4;
    s.owner[6] = 'red';
    s.cash = { red: 4200, green: 21500, yellow: 0 };
    Object.assign(s.stats.green!, { rent: 12400, built: 9 });
    return { ...s, serverNow: 0 };
  };

  it('Snakes & Ladders: the podium with squares, the stats of this game, and dice luck', () => {
    store.update({ table: snakes(), lobby: lobby({ game: 'snakes' }) });
    show('results');
    expect([...document.querySelectorAll('.podium-line')].map((x) => x.textContent)).toEqual(['Square 100', 'Square 62', 'Square 31']);
    expect(q('.results h2').textContent).toBe('You won!');
    const heads = [...document.querySelectorAll('#panel-stats thead th')].map((x) => x.textContent);
    expect(heads.join(' ')).toMatch(/Ladders.*Snakes.*Boxes.*Bumps/s);
    expect(q('#panel-stats .best').textContent).toBe('100');
    expect(q('.screen-results, .results').textContent).not.toMatch(/undefined|NaN/);
    expect(document.querySelectorAll('.award').length).toBeGreaterThan(1);
  });

  it('Business: what everyone was worth, in short money; leaving forgets the game', async () => {
    store.update({ table: business(), lobby: lobby({ game: 'business' }) });
    show('results');
    const lines = [...document.querySelectorAll('.podium-line')].map((x) => x.textContent!);
    expect(lines[0]).toMatch(/^₹[\d,]+ · 2 squares · 🏨 ×1$/);
    expect(lines[1]).toMatch(/· 1 square \(.+\)$/);
    expect(lines[2]).toBe('Bankrupt');
    expect(q('.results h2').textContent).toBe('bob wins');
    expect(q('.stats-table').textContent).toContain('₹12k');
    expect(q('.award').textContent).toContain('₹12,400');
    click('#home');
    await flush();
    expect(store.state.table).toBeNull();
    expect(router.currentScreen()).toBe('home');
  });

  it('short money', async () => {
    const { shortMoney } = await import('../../../src/client/tableSummary.js');
    expect([0, 940, 1000, 1500, 9940, 12400, -2300].map(shortMoney)).toEqual(['₹0', '₹940', '₹1k', '₹1.5k', '₹9.9k', '₹12k', '₹-2.3k']);
  });

  it('the history: each game’s tags, and Ludo with portals', async () => {
    const { matchTags } = await import('../../../src/client/history.js');
    expect(matchTags({ game: 'snakes', board: 4, players: 3 })).toEqual(['🐍 Snakes & Ladders', '👥 3 players']);
    expect(matchTags({ game: 'business', board: 4, players: 4, botBattle: true })).toEqual(['🏙️ Business', '👥 4 players', '🤖 Bot battle']);
    expect(matchTags({ board: 4, players: 4, portals: true })).toEqual(['🎲 Classic', '👥 4 players', '🌀 Portals']);
  });

  it('Ludo’s own results are as they were, first blood and all', () => {
    const g = createGameState({ id: 'R', lobbyId: 'L', seats: SEATS, now: 0 });
    g.finished = true;
    g.ranks = ['red', 'green', 'yellow'];
    g.stats = { green: { ...(g.stats?.green as object), cells: 90, captures: 3, firstBlood: true } } as never;
    store.update({ game: { ...g, legalMoves: [], serverNow: 0 }, lobby: lobby() });
    show('results');
    const row = q('.stats-table tr.p-green');
    expect(row.textContent).toContain('🩸');
    expect(row.querySelectorAll('.best').length).toBeGreaterThanOrEqual(2);
    expect(q('.podium-line')).toBeNull();
  });
});
