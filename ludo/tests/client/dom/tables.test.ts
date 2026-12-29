// @vitest-environment happy-dom
/** The Snakes & Ladders and Business screens, fed by the real rules as the server would. */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyBusiness, createBusiness, surrenderBusiness, type BusinessAction, type BusinessState } from '../../../src/shared/business.js';
import { CARDS, JAIL, SQUARES, rupees } from '../../../src/shared/businessBoard.js';
import type { Rng } from '../../../src/shared/games.js';
import type { Emote, TableUpdate } from '../../../src/shared/protocol.js';
import { applySnakes, createSnakes, surrenderSnakes, type SnakesAction, type SnakesRules, type SnakesState } from '../../../src/shared/snakes.js';
import { tableActor, type TableEvent, type TableState } from '../../../src/shared/tables.js';
import type { Color, Seat } from '../../../src/shared/types.js';
import { click, flush, modalButton, setupDom, topModal } from './harness.js';
import { replies, resetNet, sentOf } from './fakeNet.js';

vi.mock('../../../src/client/net.js', () => import('./fakeNet.js'));
const app = vi.hoisted(() => ({ handler: null as null | ((u: any) => void), emote: null as null | ((e: any) => void), errors: [] as string[] }));
vi.mock('../../../src/client/app.js', () => ({
  setTableHandler: (fn: typeof app.handler) => (app.handler = fn),
  setEmoteHandler: (fn: typeof app.emote) => (app.emote = fn),
  showError: (code: string) => app.errors.push(code),
}));
const sounds = vi.hoisted(() => [] as string[]);
vi.mock('../../../src/client/sound.js', () => ({ play: (s: string) => sounds.push(s), playStep: () => sounds.push('step'), isMuted: () => false, setMuted: vi.fn(), unlock: vi.fn(), installUnlockListeners: vi.fn(), audioContext: () => null }));

let go: typeof import('../../../src/client/router.js').go;
let store: typeof import('../../../src/client/store.js');
const shown: string[] = [];
beforeAll(async () => {
  setupDom();
  const router = await import('../../../src/client/router.js');
  go = router.go;
  store = await import('../../../src/client/store.js');
  router.register('snakes', (await import('../../../src/client/screens/snakes.js')).snakesScreen);
  router.register('business', (await import('../../../src/client/screens/business.js')).businessScreen);
  for (const n of ['home', 'results', 'lobby', 'game']) router.register(n, () => void shown.push(n));
});
beforeEach(() => {
  resetNet();
  sounds.length = 0;
  shown.length = 0;
  app.errors.length = 0;
  document.getElementById('modal-root')!.innerHTML = '';
});

const seat = (color: Color, userId: number | null, username: string): Omit<Seat, 'timeouts'> => ({ color, userId, username, controller: userId ? 'human' : 'bot', connected: true });
const SEATS = [seat('red', 1, 'alice'), seat('green', 2, 'bob'), seat('yellow', null, 'Bot Yellow')];

/** Dice and picks from a script. */
const dice: number[] = [];
const ints: number[] = [];
const rng: Rng = { die: () => dice.shift() ?? 1, int: (min) => ints.shift() ?? min };

let current: TableState;
const pub = <S extends TableState>(s: S) => ({ ...structuredClone(s), serverNow: Date.now() });
function mount(s: TableState, me = 1): void {
  current = s;
  store.update({ user: { id: me, username: me === 1 ? 'alice' : 'someone' }, game: null, table: pub(s), lobby: { id: 'L', name: 'Fam', hostId: 1, status: 'playing', members: [], spectators: [], gameId: s.id, teams: false, size: 4, game: s.kind } });
  go('home');
  document.getElementById('app')!.innerHTML = '';
  go(s.kind);
}
/** Changes the game by the rules and sends the result to the screen. */
async function step<S extends TableState>(change: (s: S) => TableEvent[]): Promise<TableEvent[]> {
  const next = structuredClone(current) as S;
  const events = change(next);
  next.version = current.version + 1;
  current = next;
  app.handler!({ state: pub(next), events } as unknown as TableUpdate);
  for (let i = 0; i < 200 && q('#hint').textContent === '…'; i++) await flush(20);
  return events;
}
const q = <E extends HTMLElement = HTMLElement>(sel: string): E => document.querySelector<E>(sel)!;
const hint = () => q('#hint').textContent!;
const acts = () => [...document.querySelectorAll('#acts .btn')].map((b) => b.textContent);
const chip = (c: Color) => q(`.pchip[data-color=${c}]`);
const kinds = (events: TableEvent[]) => events.map((e) => e.type);

describe('Snakes & Ladders', () => {
  const start = (rules: SnakesRules = {}, change?: (s: SnakesState) => void): SnakesState => {
    const s = createSnakes({ id: `s${Math.random()}`, lobbyId: 'L', seats: SEATS, rules: { surprises: false, ...rules }, rng });
    s.boxes = [];
    change?.(s);
    return s;
  };
  const act = (action: SnakesAction = { act: 'roll' }) => step<SnakesState>((s) => applySnakes(s, tableActor(s), action, rng));
  const piece = (c: Color) => q(`#tokens .token.t-${c}`);

  it('shows the board, everyone’s piece at the start, and whose turn it is', () => {
    mount(start());
    expect(document.querySelectorAll('.snakes-svg .sq-bg')).toHaveLength(100);
    expect(document.querySelectorAll('.snake-head')).toHaveLength(10);
    expect(document.querySelectorAll('#tokens .token')).toHaveLength(3);
    expect(q('#banner').textContent).toBe('Your turn');
    expect(chip('red').textContent).toContain('At the start');
    expect(acts()).toEqual(['🎲 Roll']);
  });

  it('a roll: sent once, then walked; the next player’s turn', async () => {
    mount(start());
    replies['table:act'] = () => ({ ok: true });
    click('#roll');
    click('#roll');
    await flush();
    expect(sentOf('table:act')).toHaveLength(1);
    expect(sentOf('table:act')[0]).toMatchObject({ act: 'roll', gameId: current.id, version: current.version });
    dice.push(3);
    expect(kinds(await act())).toEqual(['roll', 'move', 'turn']);
    expect(chip('red').textContent).toContain('3');
    expect(sounds).toContain('dice');
    expect(q('#banner').textContent).toBe("bob's turn");
    expect(q<HTMLButtonElement>('#roll').disabled).toBe(true);
    expect(hint()).toContain('Waiting for bob');
    // Not my turn: tapping does nothing.
    click('#acts .btn');
    expect(sentOf('table:act')).toHaveLength(1);
  });

  it('says so when the server refuses, but not when it was only too late', async () => {
    mount(start());
    replies['table:act'] = () => ({ ok: false, error: 'STALE_VERSION' });
    click('#roll');
    await flush();
    replies['table:act'] = () => ({ ok: false, error: 'SERVER_ERROR' });
    click('#roll');
    await flush();
    expect(app.errors).toEqual(['SERVER_ERROR']);
  });

  it('up a ladder and down a snake', async () => {
    mount(start({}, (s) => void (s.pos = { red: 1, green: 14 })));
    dice.push(1, 2);
    expect(kinds(await act())).toContain('ladder');
    expect(chip('red').textContent).toContain('38');
    expect(sounds).toContain('ladder');
    expect(kinds(await act())).toContain('snake');
    expect(chip('green').textContent).toContain('6');
    expect(sounds).toContain('snake');
  });

  it('a six rolls again; the third one loses the turn', async () => {
    mount(start({}, (s) => void (s.pos = { red: 20 })));
    dice.push(6, 6, 6);
    await act();
    expect(hint()).toContain('Roll again');
    await act();
    expect(hint()).toContain('a third six loses the turn');
    expect(kinds(await act())).toContain('penalty');
    expect(q('#banner').textContent).toBe("bob's turn");
  });

  it('pick a die: both choices are on the buttons and on the board', async () => {
    mount(start({ pickDie: true, bumps: true }, (s) => void (s.pos = { red: 1, green: 4 })));
    expect(acts()).toEqual(['🎲 Roll two dice']);
    dice.push(1, 3);
    await act();
    expect(hint()).toBe('Which die do you want?');
    const [ladder, bump] = [...document.querySelectorAll<HTMLElement>('.pick-die')];
    expect(ladder.textContent).toContain('🪜 38');
    expect(bump.textContent).toContain('👊');
    expect(document.querySelectorAll('.sq-mark')).toHaveLength(2);
    click('.sq-mark[data-index="1"]');
    await flush();
    expect(sentOf('table:act').at(-1)).toMatchObject({ act: 'pick', index: 1 });
    expect(kinds(await act({ act: 'pick', index: 1 }))).toContain('bump');
    expect(document.querySelectorAll('.sq-mark')).toHaveLength(0);
    expect(sounds).toContain('bump');
  });

  it('every surprise box: opened, told, and gone', async () => {
    const names = ['Rocket', 'Banana', 'Antidote', 'Swap', 'Freeze', 'Again'] as const;
    for (const [i, name] of names.entries()) {
      mount(start({ surprises: true }, (s) => ((s.pos = { red: 29, green: 40, yellow: 50 }), (s.boxes = [32]))));
      expect(document.querySelectorAll('.gift')).toHaveLength(1);
      dice.push(3);
      ints.length = 0;
      ints.push(i); // which surprise
      const events = await act();
      const e = events.find((x) => x.type === 'surprise') as { surprise: string };
      expect(e.surprise).toBe(name.toLowerCase());
      expect(q('.gift[data-square="32"]')).toBeNull();
      ints.length = 0;
    }
    expect(sounds.filter((s) => s === 'gift')).toHaveLength(6);
  });

  it('frozen players and antidotes can be seen, and used up', async () => {
    mount(start({}, (s) => ((s.pos = { red: 15, green: 3 }), (s.antidotes = { red: 1 }), (s.frozen = ['green']))));
    expect(piece('green').classList.contains('iced')).toBe(true);
    expect(piece('red').classList.contains('shielded')).toBe(true);
    expect(chip('red').textContent).toContain('🧪');
    dice.push(1);
    expect(kinds(await act())).toEqual(expect.arrayContaining(['antidote', 'skip', 'turn']));
    expect(chip('red').textContent).toContain('16');
    expect(piece('red').classList.contains('shielded')).toBe(false);
    expect(q('#banner').textContent).toBe("Bot Yellow's turn");
    expect(hint()).toContain('(bot) is playing');
  });

  it('reaching 100 is celebrated, and the last place ends the game', async () => {
    mount(start({}, (s) => ((s.pos = { red: 97, green: 98 }), (s.surrendered = ['yellow']))));
    dice.push(3);
    const events = await act();
    expect(kinds(events)).toEqual(expect.arrayContaining(['rank', 'gameOver']));
    expect(sounds).toContain('home');
    await flush(150);
    expect(shown.at(-1)).toBe('results');
  });

  it('someone gives up: their piece leaves the board', async () => {
    mount(start());
    await step<SnakesState>((s) => surrenderSnakes(s, 'green', rng));
    expect(chip('green').textContent).toContain('out');
    expect(chip('green').classList.contains('is-out')).toBe(true);
    click('#menu');
    const items = [...topModal().querySelectorAll('.menu-item')].map((x) => x.textContent);
    expect(items).toEqual(expect.arrayContaining(['📖 How to play', '🏳️ Surrender']));
    [...topModal().querySelectorAll<HTMLElement>('.menu-item')].find((x) => x.textContent === '📖 How to play')!.click();
    await flush(10);
    expect(topModal().querySelector('h2')!.textContent).toContain('How to play Snakes & Ladders');
  });

  it('a gap in the updates (a reconnect) shows the newest state at once; older ones are dropped', async () => {
    mount(start());
    const far = structuredClone(current) as SnakesState;
    far.version += 5;
    far.pos = { red: 44, green: 55 };
    app.handler!({ state: pub(far), events: [] });
    await flush(20);
    expect(chip('red').textContent).toContain('44');
    app.handler!({ state: pub({ ...far, version: far.version - 3, pos: { red: 2 } }), events: [] });
    await flush(20);
    expect(chip('red').textContent).toContain('44');
  });

  it('watching: no buttons that do anything; a bot that plays for me can be sent away', async () => {
    mount(start(), 9);
    expect(hint()).toContain('👀 Watching');
    expect(acts()).toEqual([]);
    mount(start({}, (s) => void (s.seats[0].controller = 'takeover')));
    expect(q('#takeback').hidden).toBe(false);
    click('#takeback');
    await flush();
    expect(sentOf('game:takeback')).toHaveLength(1);
  });

  it('reactions and throws: picked from the tray, and shown when they come in', async () => {
    mount(start());
    click('#emote');
    expect(document.querySelectorAll('.emote-tray .emote-btn').length).toBeGreaterThan(6);
    click('.emote-tray .emote-btn');
    await flush();
    expect(sentOf('game:emote')[0]).toMatchObject({ gameId: current.id });
    expect(q('.emote-tray')).toBeNull();
    // A throw asks at whom.
    click('#emote');
    click('.emote-tray .throw[data-emote="tomato"]');
    expect(q('.emote-who').hidden).toBe(false);
    click('.emote-who [data-color="green"]');
    await flush();
    expect(sentOf('game:emote')[1]).toMatchObject({ emote: 'tomato', to: 'green' });
    const e: Emote = { gameId: current.id, emote: 'laugh', color: 'green', from: 2, name: 'bob' };
    app.emote!(e);
    expect(q('.emote-layer').children.length).toBeGreaterThan(0);
    app.emote!({ ...e, emote: 'tomato', to: 'red' });
    app.emote!({ ...e, emote: 'laugh', color: null, name: 'zed' });
    expect(q('.emote-layer').textContent).toContain('zed');
  });

  it('without that game there is nothing to show: back home', async () => {
    store.update({ table: null });
    go('lobby');
    go('snakes');
    await flush(10);
    expect(shown.at(-1)).toBe('home');
  });
});

describe('Business', () => {
  const start = (change?: (s: BusinessState) => void): BusinessState => {
    const s = createBusiness({ id: `b${Math.random()}`, lobbyId: 'L', seats: SEATS, rules: { auctions: true, jackpot: true, rounds: 20 }, rng });
    change?.(s);
    return s;
  };
  const act = (a: BusinessAction) => step<BusinessState>((s) => applyBusiness(s, tableActor(s), a, rng));
  const sq = (name: string) => SQUARES.findIndex((x) => x.name === name);
  const cityA = SQUARES.findIndex((x) => x.kind === 'city');
  const cityB = SQUARES.findIndex((x, i) => i > cityA && x.kind === 'city');
  const price = (i: number) => (SQUARES[i] as { price: number }).price;
  const panel = () => q('.bz-panel');
  const send = async (sel: string) => {
    click(sel);
    await flush();
    return sentOf('table:act').at(-1);
  };

  it('shows the money, the round and the board', () => {
    mount(start());
    expect(document.querySelectorAll('[data-sq]')).toHaveLength(SQUARES.length);
    expect(chip('red').textContent).toContain('₹15,000');
    expect(q('#bz-round').textContent).toBe('Round 1 of 20');
    expect(q('#bz-pot').textContent).toContain('₹0');
    expect(acts()).toEqual(['🏘️', '🎲 Roll', '🤝']);
    expect(q<HTMLButtonElement>('#trade').disabled).toBe(true); // nobody owns anything yet
  });

  it('every vehicle carries its player’s name, mine marked as mine', () => {
    mount(start());
    expect([...document.querySelectorAll('.name-tag')].map((t) => t.textContent)).toEqual(['alice', 'bob', '🤖 Yellow']);
    expect([...document.querySelectorAll('.name-tag.mine')].map((t) => t.textContent)).toEqual(['alice']);
    expect(q('.piece.t-red').getAttribute('aria-label')).toBe("alice's auto-rickshaw");
    // And a landmark stands at every property.
    expect(document.querySelectorAll('.sight[data-at]')).toHaveLength(SQUARES.filter((s) => ['city', 'station', 'utility'].includes(s.kind)).length);
  });

  it('tells what happened, in a line and as a list', async () => {
    mount(start());
    click('#story');
    expect(topModal().textContent).toContain('Nothing yet');
    modalButton('Close');
    dice.push(1, 2);
    await act({ act: 'roll' });
    const city = SQUARES[3].name;
    expect(q('#story').textContent).toBe(`You land on ${city}`);
    // What buying it would mean.
    expect(q('.deed-tip').textContent).toContain('Leaves you ₹14,200');
    await act({ act: 'buy' });
    click('#story');
    const lines = [...topModal().querySelectorAll('li')].map((l) => l.textContent);
    expect(lines).toEqual([`You buy ${city} for ₹800`, `You land on ${city}`, 'You rolled 1 + 2 = 3']);
    modalButton('Close');
  });

  it('the deed says when buying completes a colour, and who has the rest of it', async () => {
    const deed = (owner: Color) => {
      mount(start((s) => ((s.owner[cityA] = owner), (s.pos.red = cityB), (s.turn.phase = 'buy'))));
      return q('.deed-tip').textContent;
    };
    expect(deed('red')).toContain('Completes the colour: double rent, and you can build');
    expect(deed('green')).toContain(`bob already has ${SQUARES[cityA].name}`);
  });

  describe('hints for new players', () => {
    const card = () => document.querySelector<HTMLElement>('.coach');
    const again = () => (localStorage.removeItem('ludo.tips'), localStorage.removeItem('ludo.tipsRead'));
    beforeEach(again);

    it('explains things the first time they come up, and only then', async () => {
      mount(start());
      expect(card()!.textContent).toContain('Welcome to Business!');
      // The button it is about glows.
      expect(q('#roll').classList.contains('nudge')).toBe(true);
      dice.push(1, 2);
      await act({ act: 'roll' });
      expect(card()!.textContent).toContain(`${SQUARES[3].name} is still free`);
      expect(q('#roll')).toBeNull();
      expect(q('[data-act=buy]').classList.contains('nudge')).toBe(true);
      click('.coach-ok');
      expect(card()).toBeNull();
      expect(document.querySelector('.nudge')).toBeNull();
      // Another game: both are known by now.
      mount(start());
      expect(card()).toBeNull();
      expect(localStorage.getItem('ludo.tipsRead')).toBe('welcome,buy');
    });

    it('💡 says what a careful player would do now; it goes when the decision is made', async () => {
      localStorage.setItem('ludo.tipsRead', 'welcome,buy,flags,look');
      mount(start((s) => ((s.owner[cityA] = 'red'), (s.pos.red = cityB), (s.turn.phase = 'buy'))));
      click('.tip-btn');
      expect(card()!.textContent).toContain(`Buy ${SQUARES[cityB].name}!`);
      expect(card()!.textContent).toContain('It completes your colour');
      // Tapping it again puts it away.
      click('.tip-btn');
      expect(card()).toBeNull();
      click('.tip-btn');
      await act({ act: 'buy' });
      expect(card()?.textContent ?? '').not.toContain('It completes your colour');
      // Someone else's turn: nothing to ask.
      await act({ act: 'end' });
      expect(q('.tip-btn').hidden).toBe(true);
    });

    it('can be turned off for good, and on again from the menu', () => {
      mount(start());
      click('.coach-off');
      expect(card()).toBeNull();
      expect(q('.tip-btn').hidden).toBe(true);
      mount(start());
      expect(card()).toBeNull();
      click('#menu');
      [...topModal().querySelectorAll('button')].find((b) => b.textContent!.includes('Tips for new players'))!.click();
      expect(card()!.textContent).toContain('Welcome');
      expect(q('.tip-btn').hidden).toBe(false);
    });

    it('someone watching gets none', () => {
      mount(start(), 9);
      expect(card()).toBeNull();
      expect(q('.tip-btn').hidden).toBe(true);
    });
  });

  it('landing on a free city: its deed, and buying it', async () => {
    mount(start((s) => void (s.pos.red = (cityA - 3 + SQUARES.length) % SQUARES.length)));
    dice.push(1, 2);
    await act({ act: 'roll' });
    const name = SQUARES[cityA].name;
    expect(panel().textContent).toContain(name);
    expect(hint()).toBe(`Buy ${name}?`);
    expect(acts()[1]).toBe(`Buy${rupees(price(cityA))}`);
    expect(await send('[data-act=buy]')).toMatchObject({ act: 'buy' });
    const before = (current as BusinessState).cash.red!;
    await act({ act: 'buy' });
    expect((current as BusinessState).cash.red).toBe(before - price(cityA));
    expect(q(`[data-own="${cityA}"]`).classList.contains('p-red')).toBe(true);
    expect(sounds).toEqual(expect.arrayContaining(['dice', 'step', 'buy']));
    // Nothing left to do: the turn passes by itself.
    expect(q('#banner').textContent).toBe("bob's turn");
  });

  it('with a whole colour there is something to build: the turn waits for End turn', async () => {
    mount(start((s) => ((s.owner[cityA] = 'red'), (s.pos.red = cityB), (s.turn.phase = 'buy'))));
    await act({ act: 'buy' });
    expect(hint()).toBe(`You can build in ${SQUARES[cityA].name} and ${SQUARES[cityB].name}`);
    expect(acts()).toEqual(['🏘️', '🏗️ Build', 'End turn', '🤝']);
    expect(await send('#end')).toMatchObject({ act: 'end' });
    await act({ act: 'end' });
    expect(q('#banner').textContent).toBe("bob's turn");
  });

  it('an auction: bids, dropping out, and who gets it', async () => {
    mount(start((s) => ((s.pos.red = cityA), (s.turn.phase = 'buy'))));
    await act({ act: 'decline' });
    expect(panel().textContent).toContain('No bid yet');
    for (let i = 0; i < 4 && tableActor(current) !== 'red'; i++) await act({ act: 'bid', amount: i * 50 + 100 });
    expect(hint()).toBe('Your bid?');
    const bids = [...document.querySelectorAll<HTMLElement>('[data-act=bid]')].map((b) => Number(b.dataset.amount));
    expect(bids[1]).toBeGreaterThan(bids[0]);
    expect(await send('[data-act=bid]')).toMatchObject({ act: 'bid', amount: bids[0] });
    await act({ act: 'bid', amount: bids[0] });
    expect(panel().textContent).toContain(rupees(bids[0]));
    let events: TableEvent[] = [];
    for (let i = 0; i < 4 && (current as BusinessState).auction; i++) events = await act({ act: 'drop' });
    expect(kinds(events)).toContain('sold');
    expect(sounds).toContain('gavel');
    expect((current as BusinessState).owner[cityA]).toBe('red');
    expect(panel().hidden).toBe(true);
  });

  it('rent, tax and the jackpot: money moves between the cards and the pot', async () => {
    const tax = SQUARES.findIndex((x) => x.kind === 'tax');
    mount(start((s) => ((s.owner[cityB] = 'green'), (s.pos.red = (cityB - 3 + SQUARES.length) % SQUARES.length))));
    dice.push(1, 2);
    const rent = (await act({ act: 'roll' })).find((e) => e.type === 'rent') as { amount: number };
    expect(chip('green').textContent).toContain(rupees(15000 + rent.amount));
    expect(sounds).toContain('pay');

    mount(start((s) => void (s.pos.red = tax - 3)));
    dice.push(1, 2);
    expect(kinds(await act({ act: 'roll' }))).toContain('money');
    expect((current as BusinessState).pot).toBeGreaterThan(0);
    expect(q('#bz-pot').classList.contains('full')).toBe(true);

    mount(start((s) => ((s.pot = 1700), (s.pos.red = sq('Holiday') - 3))));
    dice.push(1, 2);
    await act({ act: 'roll' });
    expect(chip('red').textContent).toContain('₹16,700');
    expect(q('#bz-pot').textContent).toContain('₹0');
  });

  it('every card of both decks can be drawn and shown', async () => {
    for (const deck of ['luck', 'news'] as const) {
      const at = SQUARES.findIndex((x) => x.kind === deck);
      for (let n = 0; n < CARDS[deck].length; n++) {
        mount(start((s) => ((s.pos.red = (at - 3 + SQUARES.length) % SQUARES.length), (s.pos.green = 11), (s.decks![deck] = [...s.decks![deck].filter((x) => x !== n), n]))));
        dice.push(1, 2, 1, 1);
        const events = await act({ act: 'roll' });
        expect(events.find((e) => e.type === 'card'), `${deck} ${n}`).toMatchObject({ card: n });
        expect(document.querySelector('#hint')!.textContent).not.toBe('…');
        dice.length = 0;
      }
    }
  }, 60_000);

  it('jail: sent there, and the ways out', async () => {
    mount(start((s) => void (s.pos.red = sq('Go to jail') - 3)));
    dice.push(1, 2);
    expect(kinds(await act({ act: 'roll' }))).toContain('jail');
    expect(q('#tokens .token.t-red').classList.contains('jailed')).toBe(true);
    expect(chip('red').textContent).toContain('🚔');

    const inJail = (s: BusinessState) => ((s.pos.red = JAIL), (s.jail.red = 1), (s.passes.red = 1));
    mount(start(inJail));
    expect(hint()).toContain('In jail · try 1 of 3');
    expect(acts()).toEqual(['🏘️', '🎲 Try', 'Pay ₹500', '🎟️ Pass', '🤝']);
    dice.push(1, 2);
    expect(kinds(await act({ act: 'roll' }))).toContain('jailRoll');
    for (const how of ['fine', 'pass'] as const) {
      mount(start(inJail));
      expect(kinds(await act({ act: how }))).toContain('free');
      expect(q('#tokens .token.t-red').classList.contains('jailed')).toBe(false);
    }
    expect(sounds).toEqual(expect.arrayContaining(['jail', 'free']));
  });

  it('building, selling, pledging and paying back, from the property sheet', async () => {
    mount(start((s) => ((s.owner[cityA] = 'red'), (s.owner[cityB] = 'red'), (s.turn.phase = 'manage'))));
    click('#deeds');
    const rows = () => [...topModal().querySelectorAll('.prop-row')];
    expect(rows()).toHaveLength(2);
    const btn = (a: string, i = cityA) => `.pr-btn[data-act="${a}"][data-square="${i}"]`;
    expect(await send(btn('build'))).toMatchObject({ act: 'build', square: cityA });
    await act({ act: 'build', square: cityA });
    expect(q(`[data-homes="${cityA}"]`).dataset.level).toBe('1');
    // Even building: the other one is next, and a colour with houses on it can't be pledged.
    expect(q<HTMLButtonElement>(btn('build')).disabled).toBe(true);
    expect(q(btn('mortgage', cityB))).toBeNull();
    expect(await send(btn('sell'))).toMatchObject({ act: 'sell', square: cityA });
    await act({ act: 'sell', square: cityA });
    expect(q(`[data-homes="${cityA}"]`)).toBeNull();
    expect(await send(btn('mortgage'))).toMatchObject({ act: 'mortgage', square: cityA });
    await act({ act: 'mortgage', square: cityA });
    expect(q(`[data-own="${cityA}"]`).classList.contains('pledged')).toBe(true);
    expect(await send(btn('redeem'))).toMatchObject({ act: 'redeem', square: cityA });
    await act({ act: 'redeem', square: cityA });
    // A hotel, and someone else's (empty) page.
    (current as BusinessState).level[cityA] = 4;
    (current as BusinessState).level[cityB] = 4;
    await act({ act: 'build', square: cityA });
    expect(q(`[data-homes="${cityA}"]`).dataset.level).toBe('5');
    click('[data-tab="green"]', topModal());
    expect(topModal().textContent).toContain('Nothing yet.');
    modalButton('Close');
  });

  it('a trade: put together, offered, and answered', async () => {
    mount(start((s) => ((s.owner[cityA] = 'red'), (s.owner[cityB] = 'green'))));
    click('#trade');
    const sendBtn = () => topModal().querySelector<HTMLButtonElement>('.modal-actions .btn-primary')!;
    expect(sendBtn().disabled).toBe(true); // an empty offer
    click(`.tr-deed[data-square="${cityB}"]`, topModal());
    click('[data-cash="1000"]', topModal());
    click('[data-cash="-100"]', topModal());
    expect(topModal().textContent).toContain('You add ₹900');
    expect(sendBtn().disabled).toBe(false);
    modalButton('Send offer');
    await flush();
    const offer = sentOf('table:act').at(-1);
    expect(offer).toMatchObject({ act: 'offer', to: 'green', give: [], want: [cityB], giveCash: 900, wantCash: 0 });
    await act({ act: 'offer', to: 'green', give: [], want: [cityB], giveCash: 900, wantCash: 0 });
    expect(panel().textContent).toContain('bob gets');
    expect(hint()).toContain('Waiting for bob');
    await act({ act: 'accept' });
    expect(q(`[data-own="${cityB}"]`).classList.contains('p-red')).toBe(true);
    expect(sounds).toContain('deal');

    // The same from the other side, and refused.
    mount(start((s) => ((s.owner[cityA] = 'red'), (s.owner[cityB] = 'green'), (s.turn.seat = 1))));
    await act({ act: 'offer', to: 'red', give: [cityB], want: [cityA], giveCash: 0, wantCash: 200 });
    expect(hint()).toBe('bob offers you a trade');
    expect(panel().textContent).toContain('You get');
    expect(panel().textContent).toContain('₹200');
    expect(acts()).toEqual(['🏘️', '🤝 Accept', 'No thanks', '🤝']);
    expect(await send('[data-act=reject]')).toMatchObject({ act: 'reject' });
    await act({ act: 'reject' });
    expect((current as BusinessState).owner[cityA]).toBe('red');
  });

  it('a debt: raise the money or give in, which is asked first', async () => {
    const big = SQUARES.findLastIndex((x) => x.kind === 'city');
    const debtor = (s: BusinessState) => {
      SQUARES.forEach((x, i) => x.kind === 'city' && x.group === (SQUARES[big] as { group: string }).group && ((s.owner[i] = 'green'), (s.level[i] = 5)));
      s.cash.red = 1000;
      s.owner[cityA] = 'red';
      s.pos.red = big - 3;
    };
    mount(start(debtor));
    dice.push(1, 2);
    const events = await act({ act: 'roll' });
    if (!kinds(events).includes('debt')) {
      // Nothing could have saved them: bankrupt at once.
      expect(kinds(events)).toContain('bankrupt');
      expect(chip('red').textContent).toContain('out');
    }
    mount(start((s) => ((s.cash.red = 1000), (s.owner[big] = 'red'), (s.turn.phase = 'debt'), (s.debt = { to: 'green', amount: 1500 }), (s.pos.red = 5))));
    expect(panel().textContent).toContain('You owe ₹1,500');
    expect(hint()).toBe('Raise ₹500: sell or pledge');
    click('#acts [data-act=deeds].btn-primary');
    expect(topModal().textContent).toContain('You owe ₹1,500 and have ₹1,000');
    modalButton('Close');
    await flush(300);
    click('[data-act=bankrupt]');
    expect(topModal().textContent).toContain('You could still pay this');
    modalButton('Go bankrupt');
    await flush();
    expect(sentOf('table:act').at(-1)).toMatchObject({ act: 'bankrupt' });
    const gone = await act({ act: 'bankrupt' });
    expect(kinds(gone)).toContain('bankrupt');
    expect(chip('red').textContent).toContain('💥 out');
    expect(q(`[data-own="${big}"]`).classList.contains('p-green')).toBe(true);
    expect(hint()).toContain('👋 You are out');
    expect(sounds).toContain('bankrupt');
  });

  it('tapping any square tells what it is', () => {
    mount(start((s) => ((s.owner[cityA] = 'green'), (s.mortgaged[cityA] = true))));
    const tap = (i: number) => q(`[data-sq="${i}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    SQUARES.forEach((x, i) => {
      tap(i);
      expect(panel().hidden).toBe(false);
      expect(panel().textContent, x.name).toContain(x.name);
      expect(panel().textContent).not.toMatch(/undefined|NaN/);
    });
    tap(cityA);
    expect(panel().textContent).toContain('bob · 🔒 pledged, no rent');
    click('[data-look=close]');
    expect(panel().hidden).toBe(true);
  });

  it('the last round is announced; a game without one says how high the rents are', async () => {
    mount(start((s) => ((s.round = 19), (s.turn.seat = 2), (s.turn.phase = 'manage'))));
    const events = await act({ act: 'end' });
    expect(events.find((e) => e.type === 'round')).toMatchObject({ round: 20 });
    expect(q('#bz-round').textContent).toBe('Round 20 of 20');
    expect(sounds).toContain('round');
    mount(start((s) => ((s.rules.rounds = 0), (s.round = 31))));
    expect(q('#bz-round').textContent).toBe('Round 31 · 📈 rents ×2');
  });

  it('giving up leaves everything to the bank; watching shows everyone’s property', async () => {
    mount(start((s) => void (s.owner[cityA] = 'green')));
    await step<BusinessState>((s) => surrenderBusiness(s, 'green', rng));
    expect(q(`[data-own="${cityA}"]`)).toBeNull();
    expect(chip('green').textContent).toContain('💥 out');
    mount(start((s) => void (s.owner[cityA] = 'green')), 9);
    expect(acts()).toEqual(['🏘️ Everyone’s property']);
    click('[data-act=deeds]');
    click('[data-tab="green"]', topModal());
    expect(topModal().querySelectorAll('.prop-row')).toHaveLength(1);
    expect(topModal().querySelectorAll('.pr-btn')).toHaveLength(0);
  });
});
