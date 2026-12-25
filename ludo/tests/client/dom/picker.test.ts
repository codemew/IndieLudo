// @vitest-environment happy-dom
/** Choosing a game (home, create dialog, lobby), how the boards look, and the table games' results and history. */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBusiness, type BusinessState } from '../../../src/shared/business.js';
import { GAME_KINDS, type GameKind } from '../../../src/shared/games.js';
import { createGameState } from '../../../src/shared/rules.js';
import { createSnakes, type SnakesState } from '../../../src/shared/snakes.js';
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
  for (const n of ['game', 'snakes', 'business', 'blank']) router.register(n, () => void shown.push(n));
});
beforeEach(() => {
  resetNet();
  shown.length = 0;
  document.getElementById('modal-root')!.innerHTML = '';
  store.update({ user: { id: 1, username: 'alice' }, lobby: null, game: null, table: null });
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
  it('home: three cards, and tapping one creates a lobby for it', async () => {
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
  it('a theme and the 2D board are chosen in the sheet, told to every board, and remembered', () => {
    const heard: string[] = [];
    const off = look.onLookChange(() => heard.push(`${look.theme()} ${look.is3d()}`));
    expect([look.theme(), look.is3d()]).toEqual(['classic', true]);
    look.openLookSheet();
    expect(topModal().querySelectorAll('.theme-opt')).toHaveLength(look.THEMES.length);
    click('[data-theme-id=candy]', topModal());
    click('[data-view="2d"]', topModal());
    expect(topModal().querySelector('[data-theme-id=candy]')!.getAttribute('aria-checked')).toBe('true');
    expect(topModal().querySelector('[data-view="2d"]')!.classList.contains('on')).toBe(true);
    expect(heard).toEqual(['candy true', 'candy false']);
    off();
    look.set3d(true);
    expect(heard).toHaveLength(2);
    // Something else in the storage: the classic one.
    localStorage.setItem('ludo.boardTheme', 'nonsense');
    expect(look.theme()).toBe('classic');
    look.setTheme('classic');
  });

  it('2D or 3D: a switch at hand on the home screen, in the lobby and in the game menu, each showing the same choice', () => {
    const on = (root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>('.view-switch .on')].map((b) => b.dataset.view);
    show('home');
    expect(on()).toEqual(['3d']);
    click('#panel-lobbies [data-view="2d"]');
    expect([on(), look.is3d(), document.documentElement.dataset.view]).toEqual([['2d'], false, '2d']);
    // Remembered: the lobby shows it, for a guest too, who can change it without asking the host.
    store.update({ user: { id: 2, username: 'bob' }, lobby: lobby() });
    show('lobby');
    expect(on()).toEqual(['2d']);
    expect([...document.querySelectorAll<HTMLButtonElement>('.view-switch button')].some((b) => b.disabled)).toBe(false);
    // The game menu's switch and the one behind it agree.
    openGameMenu({ game: 'ludo', gameId: 'G', finished: false, seats: [], mine: undefined, surrender: null });
    expect(on(topModal())).toEqual(['2d']);
    click('[data-view="3d"]', topModal());
    expect([on(), look.is3d()]).toEqual([['3d', '3d'], true]);
    expect(sentOf('lobby:rules')).toEqual([]);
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
