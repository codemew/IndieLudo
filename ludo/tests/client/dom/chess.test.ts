/** The chess screens. The school's are fed by the real school on the server's side, with a quick stand-in for the engine. */
import './withServer.js';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChessSchool } from '../../../src/server/chess/school.js';
import { openDb } from '../../../src/server/db.js';
import { applyChess, createChess, flagChess, type ChessEvent, type ChessState } from '../../../src/shared/chess/duel.js';
import { LESSONS, lessonOf, positionOf } from '../../../src/shared/chess/lessons.js';
import { gameOf } from '../../../src/shared/chess/games.js';
import { START_FEN, moveFromSan, parseFen, playLine, squareOf, uciOf } from '../../../src/shared/chess/rules.js';
import { trapOf } from '../../../src/shared/chess/traps.js';
import type { Drill, TrainingView } from '../../../src/shared/chess/school.js';
import type { TableUpdate } from '../../../src/shared/protocol.js';
import type { Color, Seat } from '../../../src/shared/types.js';
import { fakeEngine, type FakeEngine } from '../../chessHelpers.js';
import { flush, modalButton, setupDom, topModal } from './harness.js';
import { replies, resetNet, sentOf } from './fakeNet.js';

vi.mock('../../../src/client/net.js', () => import('./fakeNet.js'));
const app = vi.hoisted(() => ({ handler: null as null | ((u: any) => void), errors: [] as string[] }));
vi.mock('../../../src/client/app.js', () => ({
  setTableHandler: (fn: typeof app.handler) => (app.handler = fn),
  setEmoteHandler: () => {},
  showError: (code: string) => app.errors.push(code),
}));
const sounds = vi.hoisted(() => [] as string[]);
vi.mock('../../../src/client/sound.js', () => ({ play: (s: string) => sounds.push(s), playStep: () => {}, isMuted: () => false, setMuted: vi.fn(), unlock: vi.fn(), installUnlockListeners: vi.fn(), audioContext: () => null }));

let router: typeof import('../../../src/client/router.js');
let store: typeof import('../../../src/client/store.js');
let school: ChessSchool;
let engine: FakeEngine;
const DAY = 24 * 3600_000;
let now = 100 * DAY;

beforeAll(async () => {
  setupDom();
  router = await import('../../../src/client/router.js');
  store = await import('../../../src/client/store.js');
  const { register } = router;
  register('chess', (await import('../../../src/client/screens/chess.js')).chessScreen);
  register('school', (await import('../../../src/client/screens/school.js')).schoolScreen);
  register('training', (await import('../../../src/client/screens/training.js')).trainingScreen);
  register('lesson', (await import('../../../src/client/screens/lesson.js')).lessonScreen);
  register('drill', (await import('../../../src/client/screens/drill.js')).drillScreen);
  register('classic', (await import('../../../src/client/screens/classic.js')).classicScreen);
  for (const n of ['home', 'results', 'lobby']) register(n, () => {});
}, 30_000);

beforeEach(() => {
  resetNet();
  sounds.length = 0;
  app.errors.length = 0;
  document.getElementById('modal-root')!.innerHTML = '';
  const db = openDb(':memory:');
  db.prepare("INSERT INTO users (id, username, created_at, last_seen) VALUES (1, 'alice', 0, 0)").run();
  engine = fakeEngine();
  now = 100 * DAY;
  school = new ChessSchool({ db, engine, paceMs: 0, random: () => 0.5, now: () => now, send: (_, training) => store.update({ training: structuredClone(training) }) });
  (school as unknown as { bookCache: unknown }).bookCache = { nameOf: () => undefined, has: () => false, moves: () => [] };
  const answer = (fn: (p: any) => unknown) => (p: any) => {
    try {
      return { ok: true as const, data: structuredClone(fn(p)) };
    } catch (err) {
      return { ok: false as const, error: (err as { code?: string }).code ?? String(err) };
    }
  };
  Object.assign(replies, {
    'chess:home': answer(() => school.home(1)),
    'chess:level': answer((p) => school.setLevel(1, p.level)),
    'chess:talk': answer((p) => school.setHelp(1, p.help)),
    'chess:start': answer((p) => school.start(1, p)),
    'chess:open': answer((p) => school.open(1, p.gameId)),
    'chess:move': answer((p) => void school.move(1, p)),
    'chess:again': answer((p) => school.again(1, p)),
    'chess:keep': answer((p) => school.keep(1, p)),
    'chess:hint': answer((p) => void school.help(1, p)),
    'chess:resign': answer((p) => school.resign(1, p.gameId)),
    'chess:drill': answer((p) => school.drill(1, p)),
    'chess:solved': answer((p) => school.solved(1, p)),
    'chess:lesson': answer((p) => school.lessonDone(1, p.id)),
  });
  store.update({ user: { id: 1, username: 'alice' }, training: null, school: null, table: null, game: null });
  router.go('home');
  document.getElementById('app')!.innerHTML = '';
});
afterEach(() => {
  router.go('home');
  school.close();
});

const q = <E extends HTMLElement = HTMLElement>(sel: string): E => document.querySelector<E>(`.screen:not(.screen-out) ${sel}`)!;
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(`.screen:not(.screen-out) ${sel}`)];
/** A click on the screen that is showing (one on its way out stays in the page for a moment). */
const click = (sel: string, root?: ParentNode) => {
  const node = root ? root.querySelector<HTMLElement>(sel) : q(sel);
  if (!node) throw new Error(`nothing matches ${sel}`);
  node.click();
};
const text = (sel: string) => q(sel).textContent!.replace(/\s+/g, ' ').trim();
const until = async (what: string, ok: () => unknown) => {
  for (let i = 0; i < 400 && !ok(); i++) await flush(5);
  if (!ok()) throw new Error(`waiting for ${what}; the teacher says: ${all('.cnote').map((x) => x.textContent!.trim()).join(' | ')}`);
};
/** A tap on a square, as a finger does it. */
const touch = (name: string) => {
  const b = q(`.csq[data-name=${name}]`);
  b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
  b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
};
const man = (name: string) => q(`.cman[data-p="${squareOf(name)}"]`);
const moveMan = (uci: string) => {
  touch(uci.slice(0, 2));
  touch(uci.slice(2, 4));
};
const script = (line: string, side: 'w' | 'b' = 'b') => {
  const { moves, before } = playLine(START_FEN, line);
  engine.replies = moves.flatMap((m, i) => (before[i].turn === side ? [uciOf(m)] : []));
};
const training = () => store.state.training as TrainingView;
const toSchool = async (level = 1) => {
  school.setLevel(1, level);
  router.go('school', { tab: 'plan' });
  await until('the school', () => q('#play'));
};
const play = async (req: object) => {
  const { startTraining } = await import('../../../src/client/screens/training.js');
  if (school.home(1).rating === null) school.setLevel(1, 1);
  await startTraining({ style: 'chick', strength: 400, side: 'w', help: 'full', ...req });
  await until('the first word', () => training().phase === 'you' && all('.cnote').length > 0);
};

describe('the front page', () => {
  it('asks a newcomer how well they play, and makes a plan', async () => {
    router.go('school');
    await until('the question', () => q('.level'));
    expect(all('.level')).toHaveLength(6);
    click('[data-level="1"]');
    await until('the plan', () => q('.step'));
    expect(text('.hero-rating')).toContain('700');
    expect(text('#stage')).toContain('First steps');
    expect(all('.step').length).toBeGreaterThan(1);
    click('#about');
    expect(topModal().textContent).toContain('In games with friends I keep quiet');
    modalButton('Got it');
  });

  it('every tab has something in it, and leads somewhere', async () => {
    await toSchool(3);
    const open = (t: string) => click(`[data-tab=${t}]`);
    open('styles');
    expect(all('.style-card')).toHaveLength(11);
    expect(all('.style-card.next')).toHaveLength(1);
    open('lessons');
    expect(all('.lesson-row')).toHaveLength(LESSONS.length);
    open('skills');
    expect(all('.skill')).toHaveLength(47);
    click('[data-skill=fork]');
    expect(topModal().textContent).toContain('Opens when you handle it reliably');
    expect(topModal().querySelectorAll('.locked')).toHaveLength(2);
    modalButton('Close');
    open('openings');
    click('[data-opening=italian]');
    expect(topModal().textContent).toContain('What White wants');
    modalButton('Close');
    open('traps');
    expect(all('.trap')).toHaveLength(27);
    // Its name would give it away.
    expect(text('[data-trap=legal]')).not.toContain('Légal');
    open('classics');
    expect(all('[data-classic]')).toHaveLength(13);
    open('games');
    expect(text('#panel')).toContain('show up here');
    open('skills');
    click('#mix');
    expect(router.currentScreen()).toBe('drill');
  });

  it('the sheet before a game: opponent, colour, strength, teacher', async () => {
    await toSchool();
    click('#play');
    const m = topModal();
    expect(m.querySelector('#strength-note')!.textContent).toBe('Matched to you');
    click('[data-style=boar]', m);
    click('[data-side=b]', m);
    click('[data-help=some]', m);
    const slider = m.querySelector<HTMLInputElement>('#strength')!;
    slider.value = '1500';
    slider.dispatchEvent(new Event('input'));
    expect(m.querySelector('#strength-note')!.textContent).toBe('Much stronger than you');
    expect(m.querySelector('#about-style')!.textContent).toContain('Tusker');
    modalButton('♟️ Start');
    await until('the game', () => router.currentScreen() === 'training');
    expect(sentOf('chess:start').at(-1)).toEqual({ style: 'boar', strength: 1500, help: 'some', side: 'b' });
    await until('their first move', () => training().moves.length === 1);
    // Black sits at the bottom.
    expect(q('.csq').dataset.name).toBe('h1');
  });
});

describe('a training game', () => {
  it('a mistake, a second try, a hint, giving up, and the look back', async () => {
    script('e4 e5 Qh5 Nc6 Qxe5+ Nxe5 a3 a6');
    await play({});
    expect(text('#title')).toBe('Pip, the beginner');
    expect(q('.ct-chat')).toBeTruthy();
    moveMan('e2e4');
    await until('the pawn on e4', () => man('e4')?.dataset.role === 'p');
    await until('e5', () => training().moves.length === 2 && training().phase === 'you');
    moveMan('d1h5');
    await until('Nc6', () => training().moves.length === 4 && training().phase === 'you');
    moveMan('h5e5');
    await until('the teacher', () => q('#act-again'));
    expect(text('.cnote')).toContain('On e5 your queen can be taken');
    expect(sounds).toContain('oops');
    expect(all('.carrow').length).toBeGreaterThan(0);
    expect(all('.cm-bad').length).toBeGreaterThan(0);
    // The board is still while there is a question to answer.
    touch('a2');
    expect(all('.cm-picked')).toHaveLength(0);
    click('.cnote-more');
    expect(q('.cnote-rest').hidden).toBe(false);
    click('#act-again');
    await until('the move back', () => training().phase === 'you' && man('h5'));
    expect(man('h5').dataset.role).toBe('q');
    click('#act-hint');
    await until('the hint', () => text('#talk').includes('Hint 1 of 4'));
    expect(text('#act-hint')).toContain('3 left');
    moveMan('h5e5');
    await until('the teacher again', () => q('#act-keep'));
    click('#act-keep');
    await until('the capture', () => training().moves.length === 6 && training().phase === 'you');
    expect(text('.ct-them')).toContain('♛');
    expect(all('.mv')).toHaveLength(6);

    click('#menu');
    expect(topModal().textContent).toContain('How much should I talk?');
    ([...topModal().querySelectorAll('.menu-item')].find((x) => x.textContent!.includes('Turn the board')) as HTMLElement).click();
    expect(q('.csq').dataset.name).toBe('h1');
    click('#menu');
    ([...topModal().querySelectorAll('.menu-item')].find((x) => x.textContent!.includes('Give up')) as HTMLElement).click();
    await flush();
    modalButton('Give up');
    await until('the report', () => q('.report'));
    expect(text('.rp-title')).toBe('You gave up');
    expect(text('.rp-row')).toContain('blunders');
    expect(all('.report .step').length).toBeGreaterThan(0);

    click('#act-look');
    expect(q('.chance')).toBeTruthy();
    expect(text('.cnote-title')).toContain('Qxe5+ · Blunder');
    expect(all('.ca-good')).toHaveLength(1);
    click('#act-prev');
    expect(text('.cc-read')).toMatch(/%$/);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(q('.mv.on').dataset.ply).toBe('4');
    q('.chance svg').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 0 }));
    expect(q('.mv.on').dataset.ply).toBe('0');
    click('.mv[data-ply="3"]');
    expect(q('.mv.on').dataset.ply).toBe('3');
    click('#act-done');
    await until('the summary', () => q('.report'));

    // Straight into the next one, with the other colour, on the same screen.
    const before = training().id;
    click('#act-more');
    await until('a new game', () => training().id !== before && router.currentScreen() === 'training' && all('.report').length === 0);
    expect(training().you).toBe('b');
    expect(q('.csq').dataset.name).toBe('h1');
  });

  it('mate, and what comes next', async () => {
    script('e4 e5 Bc4 Nc6 Qh5 Nf6');
    await play({});
    for (const [i, uci] of ['e2e4', 'f1c4', 'd1h5'].entries()) {
      moveMan(uci);
      await until(uci, () => training().moves.length === 2 * i + 2 && training().phase === 'you');
    }
    await until('the hint of a chance', () => text('#talk').includes('A chance'));
    moveMan('h5f7');
    await until('the end', () => q('.report'));
    expect(text('.rp-title')).toBe('Checkmate!');
    expect(sounds).toEqual(expect.arrayContaining(['checkmate', 'win']));
    click('#back');
    await until('the school', () => q('#play'));
    click('[data-tab=games]');
    expect(text('[data-game]')).toContain('Won against Pip');
    click('[data-game]');
    await until('the old game', () => q('.report'));
  });

  it('a refused move goes back, and a game goes on after a reload', async () => {
    await play({});
    replies['chess:move'] = () => ({ ok: false, error: 'STALE_VERSION' });
    moveMan('e2e4');
    await until('the piece back', () => man('e2'));
    expect(app.errors).toEqual(['STALE_VERSION']);
    click('#back');
    await until('the school', () => q('#resume'));
    click('#resume');
    await until('the game', () => router.currentScreen() === 'training');
    expect(all('.cman')).toHaveLength(32);
    // Without a game there is nothing to show.
    router.go('home');
    store.update({ training: null });
    router.go('training');
    await until('the school', () => router.currentScreen() === 'school');
  });

  it('traps: one after the other', async () => {
    await toSchool();
    click('[data-tab=traps]');
    click('[data-trap=legal]');
    await until('the trap', () => training()?.purpose?.kind === 'trap' && training().phase === 'you' && text('#talk').length > 10);
    expect(text('#title')).toBe('A trap');
    expect(text('#act-stop')).toBe('Stop');
    const first = training().id;
    const p = parseFen(training().fen);
    moveMan(uciOf(moveFromSan(p, trapOf('legal')!.answer[0])!));
    await until('the answer', () => training().moves.length >= training().given + 3 && training().phase === 'you');
    expect(text('#act-stop')).toBe('Next');
    click('#act-stop');
    await until('the next trap', () => training().id !== first && training().purpose?.kind === 'trap');
    expect((training().purpose as { id: string }).id).not.toBe('legal');
    click('#back');
    await until('the list', () => all('.trap').length === 27);
    expect(school.home(1).current).toBeNull();
  });
});

describe('the board', () => {
  const mount = async (fen: string, side: 'w' | 'b' = 'w') => {
    const { chessFrame } = await import('../../../src/client/chess/frame.js');
    document.getElementById('app')!.innerHTML = '<main class="screen"></main>';
    const made: string[] = [];
    let mine: 'w' | 'b' | null = side;
    const f = chessFrame(q('').closest?.('.screen') ?? document.querySelector('.screen')!, { eyebrow: 'x', title: 'y', side, back: () => {}, mine: () => mine, onMove: (u) => made.push(u) });
    f.board.set(fen);
    return { f, made, lock: () => (mine = null) };
  };

  it('shows where a piece can go, and lets nothing else through', async () => {
    const { f, made, lock } = await mount(START_FEN);
    touch('g1');
    expect(all('.cm-go')).toHaveLength(2);
    expect(q('.csq[data-name=f3]').getAttribute('aria-label')).toBe('f3, can go here');
    touch('e5');
    expect(all('.cm-picked')).toHaveLength(0);
    // Another piece of one's own is picked up instead; the same one is put down.
    touch('g1');
    touch('e2');
    expect(q('.csq.can').dataset.name).toMatch(/^e[34]$/);
    touch('e2');
    expect(all('.cm-picked')).toHaveLength(0);
    touch('e7');
    expect(all('.cm-picked')).toHaveLength(0);
    moveMan('e2e4');
    expect(made).toEqual(['e2e4']);
    await flush(5);
    expect(sounds).toContain('place');
    lock();
    f.board.refresh();
    touch('d2');
    expect(all('.cm-picked')).toHaveLength(0);
    f.destroy();
  });

  it('can be played by dragging, and with the keyboard', async () => {
    const { f, made } = await mount(START_FEN);
    const at = (type: string, name: string, x: number) => q(`.csq[data-name=${name}]`).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 3, clientX: x, clientY: 0 }));
    at('pointerdown', 'd2', 0);
    at('pointermove', 'd3', 40);
    expect(q('.dragged').dataset.role).toBe('p');
    at('pointermove', 'd4', 80);
    at('pointerup', 'd4', 80);
    await flush(5);
    expect(made).toEqual(['d2d4']);
    f.board.set(START_FEN);
    // Dropped where it can't go: back home.
    at('pointerdown', 'd2', 0);
    at('pointermove', 'd6', 90);
    at('pointerup', 'd6', 90);
    expect(all('.dragged')).toHaveLength(0);
    expect(man('d2')).toBeTruthy();
    const e1 = q('.csq[data-name=e1]');
    expect(e1.tabIndex).toBe(0);
    e1.focus();
    e1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect((document.activeElement as HTMLElement).dataset.name).toBe('e2');
    f.board.set(START_FEN);
    q('.csq[data-name=e2]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
    q('.csq[data-name=e4]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
    await flush(5);
    expect(made).toEqual(['d2d4', 'e2e4']);
    f.destroy();
  });

  it('castles with its rook, takes in passing, and asks what a pawn becomes', async () => {
    const { f, made } = await mount('4k3/P7/8/3pP3/8/8/8/4K2R w K d6 0 1');
    moveMan('e1g1');
    await flush(5);
    expect(man('f1').dataset.role).toBe('r');
    expect(sounds).toContain('castle');
    f.board.set('4k3/P7/8/3pP3/8/8/8/4K2R w K d6 0 1');
    moveMan('e5d6');
    await flush(5);
    expect(all('.cman')).toHaveLength(5);
    f.board.set('4k3/P7/8/3pP3/8/8/8/4K2R w K d6 0 1');
    moveMan('a7a8');
    expect(all('.promo button')).toHaveLength(4);
    q('.promo').click();
    await flush(5);
    expect(all('.promo')).toHaveLength(0);
    expect(man('a7')).toBeTruthy();
    moveMan('a7a8');
    click('.promo button[aria-label=knight]');
    await flush(5);
    expect(made.at(-1)).toBe('a7a8n');
    expect(man('a8').dataset.role).toBe('n');
    f.destroy();
  });

  describe('while it asks what the pawn becomes', () => {
    const FEN = '4k3/P7/8/8/8/8/8/R3K1N1 w - - 0 1';
    const banners = () => all('.promo').length;
    const ask = async () => {
      const x = await mount(FEN);
      moveMan('a7a8');
      expect(banners()).toBe(1);
      return x;
    };

    it('another move closes the question, and only that move is made', async () => {
      const { f, made } = await ask();
      const queen = q('.promo button');
      moveMan('g1f3');
      await flush(5);
      expect(banners()).toBe(0);
      expect(made).toEqual(['g1f3']);
      expect(man('a7').dataset.role).toBe('p');
      // Not even a finger that was quicker than the banner gets a second move out of it.
      queen.click();
      await flush(5);
      expect(made).toEqual(['g1f3']);
      // Nor does it come back later, when it is my turn again.
      await f.board.move('e8d7');
      expect(banners()).toBe(0);
      expect(made).toEqual(['g1f3']);
      // Then the pawn can still be asked again, and answered.
      moveMan('a7a8');
      click('.promo button[aria-label=rook]');
      await flush(5);
      expect(made).toEqual(['g1f3', 'a7a8r']);
      f.destroy();
    });

    it('touching another piece picks that one up; an empty square puts the pawn down', async () => {
      const { f, made } = await ask();
      touch('g1');
      expect(banners()).toBe(0);
      await flush(5);
      expect(q('.cman.picked').dataset.role).toBe('n');
      f.board.set(FEN);
      moveMan('a7a8');
      touch('d5');
      await flush(5);
      expect(banners()).toBe(0);
      expect(all('.cm-picked')).toHaveLength(0);
      expect(made).toEqual([]);
      f.destroy();
    });

    it('Escape, the keyboard, a new position, a turned board or the end of the turn close it as well', async () => {
      const { f, made, lock } = await ask();
      q('.promo button').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(banners()).toBe(0);
      moveMan('a7a8');
      q('.csq[data-name=g1]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
      expect(banners()).toBe(0);
      f.board.set(FEN);
      moveMan('a7a8');
      f.board.set(FEN);
      expect(banners()).toBe(0);
      moveMan('a7a8');
      f.board.turn('b');
      expect(banners()).toBe(0);
      moveMan('a7a8');
      lock();
      f.board.refresh();
      await flush(5);
      expect(banners()).toBe(0);
      expect(made).toEqual([]);
      f.destroy();
    });

    it('a pawn that was carried there goes back to its square', async () => {
      const { f, made } = await mount(FEN);
      const at = (type: string, name: string, x: number) => q(`.csq[data-name=${name}]`).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 3, clientX: x, clientY: 0 }));
      const before = man('a7').style.transform;
      at('pointerdown', 'a7', 0);
      at('pointermove', 'a8', 40);
      at('pointerup', 'a8', 40);
      expect(banners()).toBe(1);
      expect(man('a7').style.transform).not.toBe(before);
      moveMan('g1f3');
      await flush(5);
      expect(man('a7').style.transform).toBe(before);
      expect(all('.dragged')).toHaveLength(0);
      expect(made).toEqual(['g1f3']);
      f.destroy();
    });
  });

  it('Black’s side at the bottom, with everything where it belongs', async () => {
    const { f } = await mount(START_FEN, 'b');
    expect(q('.csq').dataset.name).toBe('h1');
    expect(text('.chess-coords')).toMatch(/^hgfedcba/);
    f.board.turn('w');
    expect(q('.csq').dataset.name).toBe('a8');
    f.board.show({ arrows: [[squareOf('e2'), squareOf('e4')]], marks: [squareOf('e4')], tone: 'bad' });
    expect(all('.ca-bad')).toHaveLength(1);
    expect(all('.cm-bad')).toHaveLength(1);
    f.destroy();
  });
});

describe('lessons', () => {
  /** Finds a lesson's moves on the board as a player would. */
  const solve = async (at: string, line: string) => {
    const { moves } = playLine(positionOf(at), line);
    for (const [i, m] of moves.entries()) {
      if (i % 2) continue;
      // Not before the answer to the move before has landed.
      await until(`move ${i + 1} of ${line}`, () => q('.my-move') && (!i || man(uciOf(moves[i - 1]).slice(2, 4))));
      await flush(10);
      moveMan(uciOf(m));
      if (m.promo) click(`.promo button[aria-label=${{ q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }[m.promo as 'q']}]`);
      await flush(20);
    }
  };

  it('one from beginning to end', async () => {
    const lesson = lessonOf('loose')!;
    await toSchool();
    router.go('lesson', { id: 'loose' });
    for (const [i, s] of lesson.steps.entries()) {
      expect(q('.lesson-dots').getAttribute('aria-valuenow')).toBe(String(i));
      if (s.kind === 'find') {
        // A wrong one first: it goes back, with a word.
        await until('the task', () => q('.my-move'));
        if (i === 1) {
          moveMan('d2d3');
          await until('no', () => text('#talk').includes('Not that one'));
          expect(man('d2')).toBeTruthy();
        }
        if (i > 1 && s.hint) {
          click('#act-hint');
          expect(text('#talk')).toContain('Hint');
        }
        await solve(s.at, s.line);
        await until('the reason', () => q('#act-next'));
        expect(text('#talk')).toContain(s.why.slice(0, 20));
      }
      if (s.kind === 'quiz') {
        const wrong = s.right === 0 ? 1 : 0;
        click(`.quiz-opt[data-i="${wrong}"]`);
        expect(q(`.quiz-opt[data-i="${wrong}"]`).classList.contains('no')).toBe(true);
        click(`.quiz-opt[data-i="${s.right}"]`);
        expect(text('.quiz-why')).toBe(s.why);
      }
      if (s.kind === 'puzzles') {
        await until('the first exercise', () => text('#eyebrow').startsWith('Exercise 1'));
        break;
      }
      click('#act-next');
    }
    expect(sentOf('chess:drill')).toHaveLength(1);
    click('#back');
    await until('the school', () => all('.lesson-row').length > 0);
    // Left in the middle, it goes on from there.
    click('[data-lesson=loose]');
    expect(Number(q('.lesson-dots').getAttribute('aria-valuenow'))).toBeGreaterThan(2);
  });

  it('exercises in a lesson, a position to play out, and the end', async () => {
    const lesson = LESSONS.find((l) => l.steps.at(-1)!.kind === 'play' && l.steps[0].kind === 'show')!;
    replies['chess:drill'] = () => ({ ok: false, error: 'INTERNAL' });
    // Straight to its last step.
    router.go('lesson', { id: lesson.id });
    for (let i = 0; i < lesson.steps.length - 1; i++) {
      const s = lesson.steps[i];
      if (s.kind === 'find') {
        await solve(s.at, s.line);
        await until('next', () => q('#act-next'));
        click('#act-next');
      } else if (s.kind === 'quiz') {
        click(`.quiz-opt[data-i="${s.right}"]`);
        click('#act-next');
      } else if (s.kind === 'puzzles') {
        await until('next', () => q('#act-next'));
        click('#act-next');
      } else click('#act-next');
      await flush(5);
    }
    await until('the task', () => q('#act-play'));
    click('#act-play');
    await until('the game', () => router.currentScreen() === 'training' && training().phase === 'you');
    expect(training().purpose).toMatchObject({ kind: 'lesson', id: lesson.id });
    click('#act-stop');
    await until('the lesson again', () => router.currentScreen() === 'lesson');
    router.go('home');
    router.go('lesson', { id: lesson.id, after: true });
    expect(text('#talk')).toContain('done');
    expect(sentOf('chess:lesson').at(-1)).toEqual({ id: lesson.id });
    click('#act-after');
    expect(text('#title')).toBe(LESSONS[LESSONS.indexOf(lesson) + 1].title);
    router.go('home');
    router.go('lesson', { id: 'nothing' });
    await until('the school', () => router.currentScreen() === 'school');
  });
});

describe('closed again by an admin', () => {
  it('the server refuses, and the way leads home, whatever was still known here', async () => {
    await toSchool();
    router.go('home');
    store.update({ learning: true });
    replies['chess:home'] = () => ({ ok: false, error: 'LEARNING_LOCKED' });
    router.go('school');
    await until('home', () => router.currentScreen() === 'home');
    expect(app.errors).toEqual(['LEARNING_LOCKED']);
    // The next time the code is asked for.
    expect(store.state).toMatchObject({ learning: false, school: null, training: null });
  });
});

describe('exercises', () => {
  const drills: Drill[] = [
    { id: 'a', from: 'puzzle', fen: '6k1/5ppp/8/8/8/8/r4PPP/1R4K1 b - - 0 1', moves: ['a2a8', 'b1a1', 'a8a1'], rating: 600, skill: 'backrank' },
    { id: '7', from: 'card', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 2 3', moves: ['g1f3'], also: ['b1c3'], played: 'h5e5', rating: 0, skill: 'hanging' },
  ];
  it('solved, missed and shown; another good move counts too', async () => {
    replies['chess:drill'] = () => ({ ok: true, data: structuredClone(drills) });
    let n = 0;
    replies['chess:solved'] = () => ({ ok: true, data: n++ ? { rating: 690, learned: 'hanging', tip: 'A tip.' } : { rating: 690, tip: 'Remember this.' } });
    router.go('drill', { skill: 'backrank' });
    await until('their move', () => q('.my-move'));
    for (let i = 0; i < 2; i++) {
      moveMan('h2h3');
      await until('no', () => sounds.filter((s) => s === 'oops').length === i + 1);
      await until('my turn', () => q('.my-move') && man('h2'));
    }
    click('#act-show');
    await until('the solution', () => q('#act-on'));
    expect(text('#talk')).toContain('That was the way');
    expect(text('#talk')).toContain('Remember this.');
    expect(sentOf('chess:solved')[0]).toEqual({ id: 'a', from: 'puzzle', ok: false });
    click('#act-on');
    await until('the card', () => text('#talk').includes('From one of your games'));
    expect(text('#talk')).toContain('You played Qxe5+ here');
    moveMan('b1c3');
    await until('solved', () => q('#act-on'));
    expect(text('#talk')).toContain('Learned: loose pieces');
    expect(sentOf('chess:solved')[1]).toEqual({ id: '7', from: 'card', ok: true });
    click('#act-on');
    await until('the end', () => q('#act-more'));
    expect(text('#talk')).toContain('1 of 2 at the first try');
    replies['chess:drill'] = () => ({ ok: true, data: [] });
    click('#act-more');
    await until('nothing left', () => text('#talk').includes('Nothing to do here'));
    click('#act-home');
    expect(router.currentScreen()).toBe('school');
  });

  it('their own mistakes, and an error', async () => {
    replies['chess:drill'] = () => ({ ok: true, data: [] });
    router.go('drill', { cards: true });
    await until('nothing left', () => text('#talk').includes('All your mistakes are dealt with'));
    router.go('home');
    replies['chess:drill'] = () => ({ ok: false, error: 'INTERNAL' });
    router.go('drill', { opening: 'italian' });
    await until('the school', () => router.currentScreen() === 'school');
    expect(app.errors).toContain('INTERNAL');
  });
});

describe('classic games', () => {
  it('move by move, and at the great moments the reader is asked', async () => {
    const g = gameOf('opera')!;
    router.go('classic', { id: 'opera' });
    expect(text('#talk')).toContain('Paul Morphy');
    const ask = Object.keys(g.ask).map((k) => (parseInt(k, 10) - 1) * 2 + (k.endsWith('b') ? 1 : 0)).sort((a, b) => a - b)[0];
    for (let i = 0; i < ask; i++) {
      click('#act-next');
      await flush(2);
    }
    expect(all('.mv')).toHaveLength(ask);
    click('#act-next');
    await until('the question', () => text('#talk').includes('Your turn'));
    // The moves to come aren't given away.
    expect(all('.mv')).toHaveLength(ask);
    click('.mv[data-ply="0"]');
    expect(q('.mv.on').dataset.ply).toBe(String(ask - 1));
    await until('my move', () => q('.my-move'));
    const { moves } = playLine(START_FEN, g.moves);
    moveMan(uciOf(moves[ask]));
    await until('the answer', () => all('.mv').length === ask + 1);
    click('.mv[data-ply="1"]');
    expect(q('.mv.on').dataset.ply).toBe('1');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(q('.mv.on').dataset.ply).toBe('0');
    click('#act-auto');
    expect(text('#act-auto')).toContain('Pause');
    await flush(20);
    click('#act-auto');
    expect(text('#act-auto')).toContain('Play');
    router.go('home');
    router.go('classic', { id: 'nothing' });
    await until('the school', () => router.currentScreen() === 'school');
  });
});

describe('two at the board', () => {
  const seat = (color: Color, userId: number | null, username: string): Omit<Seat, 'timeouts'> => ({ color, userId, username, controller: userId ? 'human' : 'bot', connected: true });
  let current: ChessState;
  const pub = (s: ChessState) => ({ ...structuredClone(s), serverNow: Date.now() });
  const mount = (o: { me?: number; bot?: boolean } = {}) => {
    current = createChess({ id: `c${Math.random()}`, lobbyId: 'L', seats: [seat('white', 1, 'alice'), seat('black', o.bot ? null : 2, 'bob')], rules: { clock: 1 }, now: Date.now() });
    store.update({ user: { id: o.me ?? 1, username: 'x' }, table: pub(current), lobby: { id: 'L', name: 'Fam', hostId: 1, status: 'playing', members: [], spectators: [], gameId: current.id, teams: false, size: 4, game: 'chess' } as never });
    router.go('chess');
  };
  const step = async (change: (s: ChessState) => ChessEvent[]) => {
    const next = structuredClone(current);
    const events = change(next);
    next.version++;
    current = next;
    app.handler!({ state: pub(next), events } as unknown as TableUpdate);
    await flush(20);
  };
  const act = (san: string) => step((s) => applyChess(s, s.seats[s.turn.seat].color, { act: 'move', uci: uciOf(moveFromSan(parseFen(s.fen), san)!) }));

  it('clocks, moves from both sides, and words about a draw', async () => {
    mount();
    expect(all('.pchip')).toHaveLength(2);
    expect(q('.players-bottom .pchip').dataset.color).toBe('white');
    expect(text('.players-bottom .ck')).toMatch(/^(5:00|4:59)$/);
    replies['table:act'] = () => ({ ok: true });
    moveMan('e2e4');
    expect(sentOf('table:act').at(-1)).toMatchObject({ act: 'move', uci: 'e2e4' });
    await act('e4');
    expect(man('e4')).toBeTruthy();
    touch('d2');
    expect(all('.cm-picked')).toHaveLength(0);
    await act('d5');
    await act('exd5');
    expect(text('.players-bottom .pchip')).toContain('♟');
    await step((s) => applyChess(s, 'black', { act: 'offer' }));
    await until('the offer', () => q('[data-say=accept]'));
    click('[data-say=refuse]');
    expect(sentOf('table:act').at(-1)).toMatchObject({ act: 'refuse' });
    await step((s) => applyChess(s, 'white', { act: 'refuse' }));
    await until('my own offer', () => q('[data-say=offer]'));
    // Nothing of the teacher's is anywhere near.
    expect(document.querySelector('.cnote, #act-hint')).toBeNull();
    expect(sentOf('chess:start')).toEqual([]);
  });

  it('a move the server refuses goes back', async () => {
    mount();
    replies['table:act'] = () => ({ ok: false, error: 'STALE_VERSION' });
    moveMan('e2e4');
    await flush(800);
    expect(man('e2')).toBeTruthy();
  });

  it('time runs out, and it is said how it ended', async () => {
    mount({ me: 2 });
    expect(q('.players-bottom .pchip').dataset.color).toBe('black');
    await step((s) => {
      s.clock.white = 5000;
      return flagChess(s);
    });
    await until('the end', () => q('.screen-chess')?.textContent!.includes('on time') || document.body.textContent!.includes('on time'));
    const { clockFace } = await import('../../../src/client/screens/chess.js');
    expect([605_000, 65_000, 12_340, 4320, -5].map(clockFace)).toEqual(['10:05', '1:05', '0:12.3', '0:04.3', '0:00.0']);
  });

  it('a draw sounds the same for both, and for whoever watches; a lost game only to the loser', async () => {
    const draw = (s: ChessState) => [...applyChess(s, 'black', { act: 'offer' }), ...applyChess(s, 'white', { act: 'accept' })];
    for (const me of [1, 2, 9]) {
      mount({ me });
      sounds.length = 0;
      await step(draw);
      expect(sounds.filter((x) => ['draw', 'win', 'lose'].includes(x)), `player ${me}`).toEqual(['draw']);
      router.go('home');
    }
    for (const [me, heard] of [[1, ['lose']], [2, []]] as const) {
      mount({ me });
      sounds.length = 0;
      await step((s) => ((s.clock.white = 5000), flagChess(s)));
      expect(sounds.filter((x) => ['draw', 'win', 'lose'].includes(x)), `player ${me}`).toEqual(heard);
      router.go('home');
    }
  });

  it('a bot is not asked for a draw, and someone watching only watches', async () => {
    mount({ bot: true });
    expect(q('[data-say]')).toBeNull();
    router.go('home');
    mount({ me: 9 });
    touch('e2');
    expect(all('.cm-picked')).toHaveLength(0);
    expect(text('#acts')).toContain('Blitz · 5 min + 3 s');
  });
});
