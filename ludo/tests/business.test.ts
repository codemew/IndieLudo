import { describe, expect, it } from 'vitest';
import { chooseBusiness, likesOffer, reserve, worthTo } from '../src/shared/businessMind.js';
import {
  DEFAULT_ROUNDS,
  MAX_OFFERS,
  applyBusiness,
  boomOf,
  businessActor,
  businessAwards,
  canManage,
  createBusiness,
  liquid,
  netWorth,
  offerProblem,
  redeemCost,
  rentFor,
  surrenderBusiness,
  type BusinessAction,
  type BusinessRules,
  type BusinessState,
  type Offer,
} from '../src/shared/business.js';
import { BOARD_LENGTH, CARDS, DEEDS, GROUPS, HOLIDAY, JAIL, SALARY, SQUARES, START_CASH, deedAt, groupSquares, rupees, siblings, squareCell, type Deck } from '../src/shared/businessBoard.js';
import type { Color } from '../src/shared/types.js';
import { scriptedRng, seat, seededRng } from './helpers.js';

const make = (colors: Color[] = ['red', 'green'], rules: BusinessRules = {}): BusinessState =>
  createBusiness({ id: 'b1', lobbyId: 'l1', seats: colors.map((c, i) => seat(c, i + 1)), rules, rng: scriptedRng([]), now: 0 });
const act = (s: BusinessState, a: BusinessAction, dice: number[] = []) => applyBusiness(s, businessActor(s), a, scriptedRng(dice));
const roll = (s: BusinessState, a: number, b: number) => act(s, { act: 'roll' }, [a, b]);
const types = (ev: { type: string }[]) => ev.map((e) => e.type);
const own = (s: BusinessState, c: Color, ...squares: number[]) => squares.forEach((i) => (s.owner[i] = c));
/** The next card of a deck will be the one with this text. */
const stack = (s: BusinessState, deck: Deck, text: string) => {
  const i = CARDS[deck].findIndex((c) => c.text.includes(text));
  expect(i).toBeGreaterThanOrEqual(0);
  s.decks![deck].push(i);
};

describe('the board', () => {
  it('40 squares, corners where the ring turns, every colour with two or three cities', () => {
    expect(BOARD_LENGTH).toBe(40);
    expect([0, 8, 20, 28].map((i) => SQUARES[i].kind)).toEqual(['start', 'jail', 'holiday', 'gotojail']);
    expect(GROUPS.map((g) => groupSquares(g).length)).toEqual([2, 3, 3, 3, 3, 3, 3, 2]);
    expect(siblings(5)).toHaveLength(4);
    expect(siblings(12)).toHaveLength(2);
    expect(DEEDS).toHaveLength(28);
    expect(new Set(SQUARES.flatMap((s) => (s.kind === 'city' ? [s.name] : []))).size).toBe(22);
  });

  it('lies round the edge of a 9 × 13 board, each square next to the last', () => {
    const cells = Array.from({ length: 40 }, (_, i) => squareCell(i));
    expect(new Set(cells.map(String)).size).toBe(40);
    cells.forEach(([c, r], i) => {
      const [c2, r2] = squareCell(i + 1);
      expect(Math.abs(c - c2) + Math.abs(r - r2)).toBe(1);
      expect(c === 0 || c === 8 || r === 0 || r === 12).toBe(true);
    });
  });

  it('writes money the Indian way', () => {
    expect([rupees(1500), rupees(-150_000), rupees(0)]).toEqual(['₹1,500', '−₹1,50,000', '₹0']);
  });
});

describe('moving and buying', () => {
  it('starts everyone on Start with the same money', () => {
    const s = make();
    expect(s.cash).toEqual({ red: START_CASH, green: START_CASH });
    expect(() => make(['red'])).toThrow('BAD_SEAT_COUNT');
    expect(boomOf(s)).toBe(1);
    expect(DEFAULT_ROUNDS).toBe(20);
  });

  it('a free square can be bought; the turn then passes on', () => {
    const s = make();
    expect(types(roll(s, 1, 2))).toEqual(['roll', 'move']);
    expect(s.turn.phase).toBe('buy');
    expect(types(act(s, { act: 'buy' }))).toEqual(['buy', 'turn']);
    expect(s.owner[3]).toBe('red');
    expect(s.cash.red).toBe(START_CASH - 800);
    expect(businessActor(s)).toBe('green');
  });

  it('refuses what is not allowed', () => {
    const s = make();
    expect(() => applyBusiness(s, 'green', { act: 'roll' }, scriptedRng([]))).toThrow('NOT_YOUR_TURN');
    expect(() => act(s, { act: 'buy' })).toThrow('WRONG_PHASE');
    expect(() => act(s, { act: 'fine' })).toThrow('ILLEGAL_MOVE');
    expect(() => act(s, { act: 'pass' })).toThrow('ILLEGAL_MOVE');
    expect(() => act(s, { act: 'zap' } as never)).toThrow('ILLEGAL_MOVE');
    roll(s, 1, 2);
    s.cash.red = 100;
    expect(() => act(s, { act: 'buy' })).toThrow('NOT_ENOUGH_MONEY');
    s.finished = true;
    expect(() => act(s, { act: 'buy' })).toThrow('GAME_OVER');
  });

  it('passing Start pays a salary', () => {
    const s = make();
    s.pos.red = 38;
    own(s, 'red', 3);
    expect(roll(s, 1, 4)).toContainEqual({ type: 'salary', color: 'red', amount: SALARY });
    expect(s.pos.red).toBe(3);
  });

  it('doubles roll again, three in a row go to jail', () => {
    const s = make();
    own(s, 'red', 6, 18);
    s.decks!.luck.push(0);
    expect(types(roll(s, 3, 3)).at(-1)).toBe('again');
    expect(s.turn.phase).toBe('roll');
    roll(s, 6, 6);
    expect(s.pos.red).toBe(18);
    const ev = roll(s, 2, 2);
    expect(types(ev)).toEqual(['roll', 'jail', 'turn']);
    expect(s.pos.red).toBe(JAIL);
    expect(s.jail.red).toBe(1);
    expect(s.stats.red!.jailed).toBe(1);
  });

  it('a double onto a free square: buy it, then roll again', () => {
    const s = make();
    roll(s, 3, 3);
    expect(s.turn.phase).toBe('buy');
    expect(types(act(s, { act: 'decline' }))).toEqual(['unsold', 'again']);
    expect(businessActor(s)).toBe('red');
  });
});

describe('rent', () => {
  it('grows with a full set, houses, stations and utilities; none when mortgaged', () => {
    const s = make();
    own(s, 'green', 1);
    expect(rentFor(s, 1, 7)).toBe(40);
    own(s, 'green', 3);
    expect(rentFor(s, 1, 7)).toBe(80);
    s.level[1] = 1;
    expect(rentFor(s, 1, 7)).toBe(200);
    s.level[1] = 5;
    expect(rentFor(s, 1, 7)).toBe(2800);
    s.mortgaged[3] = true;
    expect(rentFor(s, 3, 7)).toBe(0);
    own(s, 'green', 5);
    expect(rentFor(s, 5, 7)).toBe(250);
    own(s, 'green', 15, 25, 35);
    expect(rentFor(s, 5, 7)).toBe(2000);
    expect(rentFor(s, 5, 7, true)).toBe(4000);
    own(s, 'green', 12);
    expect(rentFor(s, 12, 7)).toBe(280);
    own(s, 'green', 30);
    expect(rentFor(s, 12, 7)).toBe(700);
    expect(rentFor(s, 0, 7)).toBe(0);
    expect(rentFor(s, 39, 7)).toBe(0);
  });

  it('is paid at once', () => {
    const s = make();
    own(s, 'green', 3);
    expect(roll(s, 1, 2)).toContainEqual({ type: 'rent', color: 'red', to: 'green', amount: 60, square: 3 });
    expect(s.cash).toEqual({ red: START_CASH - 60, green: START_CASH + 60 });
    expect(s.stats.green!.rent).toBe(60);
  });

  it('doubles from round 30 in a game without a last round', () => {
    const s = make();
    own(s, 'green', 3);
    s.round = 29;
    s.turn.seat = 1;
    own(s, 'green', 6);
    expect(roll(s, 1, 5)).toContainEqual({ type: 'round', round: 30, boom: 2 });
    expect(rentFor(s, 3, 7)).toBe(120);
    expect(boomOf({ rules: { rounds: 40 }, round: 35 })).toBe(1);
  });
});

describe('tax, holiday and cards', () => {
  it('taxes go to the jackpot when it is on, and Holiday pays it out', () => {
    const s = make(['red', 'green'], { jackpot: true });
    expect(roll(s, 1, 3)).toContainEqual({ type: 'money', color: 'red', amount: -1500, why: 'tax' });
    expect(s.pot).toBe(1500);
    s.pos.green = HOLIDAY - 3;
    expect(roll(s, 1, 2)).toContainEqual({ type: 'money', color: 'green', amount: 1500, why: 'jackpot' });
    expect(s.pot).toBe(0);
    const plain = make();
    roll(plain, 1, 3);
    expect(plain.pot).toBe(0);
  });

  const draw = (deck: Deck, text: string, setup: (s: BusinessState) => void = () => {}) => {
    const s = make(['red', 'green', 'yellow']);
    s.pos.red = deck === 'luck' ? 7 : 14;
    setup(s);
    stack(s, deck, text);
    const ev = roll(s, 1, 2);
    return { s, ev };
  };

  it('money, and gifts from or to everyone', () => {
    expect(draw('luck', 'viral').s.cash.red).toBe(START_CASH + 1500);
    expect(draw('luck', 'wedding').s.cash.red).toBe(START_CASH - 1000);
    const birthday = draw('luck', 'birthday', (s) => (s.cash.green = 100));
    expect(birthday.s.cash).toEqual({ red: START_CASH + 400, green: 0, yellow: START_CASH - 300 });
    expect(birthday.ev.filter((e) => e.type === 'gift')).toHaveLength(2);
    expect(draw('luck', 'Chai').s.cash.green).toBe(START_CASH + 200);
    expect(draw('luck', 'Chai', (s) => (s.cash.red = 0)).s.cash.green).toBe(START_CASH);
  });

  it('trips: to a square, to Start with a salary, to the next station at double rent, back three', () => {
    const goa = draw('news', 'Goa');
    expect(goa.s.pos.red).toBe(27);
    expect(goa.s.turn.phase).toBe('buy');
    const start = draw('luck', 'go to Start');
    expect(start.ev).toContainEqual({ type: 'move', color: 'red', from: 10, to: 0, jump: true });
    expect(start.s.cash.red).toBe(START_CASH + SALARY);
    const train = draw('news', 'New line', (s) => own(s, 'green', 25));
    expect(train.ev).toContainEqual({ type: 'rent', color: 'red', to: 'green', amount: 500, square: 25 });
    const back = draw('news', 'Roadworks');
    expect(back.ev).toContainEqual({ type: 'move', color: 'red', from: 17, to: 14, back: true });
    expect(back.s.turn.phase).toBe('buy');
  });

  it('jail, repairs, and a way out of jail to keep', () => {
    expect(draw('news', 'helmet').s.jail.red).toBe(1);
    const repairs = draw('news', 'Monsoon', (s) => {
      own(s, 'red', 1, 3);
      s.level[1] = 2;
      s.level[3] = 5;
      s.cash.red = 2000;
    });
    expect(repairs.ev).toContainEqual({ type: 'money', color: 'red', amount: -1500, why: 'repairs' });
    expect(draw('news', 'Monsoon').s.cash.red).toBe(START_CASH);
    expect(draw('luck', 'high places').s.passes.red).toBe(1);
  });

  it('an empty deck is shuffled again', () => {
    const s = make();
    s.decks = { luck: [], news: [] };
    roll(s, 1, 1);
    expect(s.decks.news).toHaveLength(CARDS.news.length - 1);
    delete s.decks;
    s.turn = { ...s.turn, phase: 'roll', again: false };
    s.pos[businessActor(s)] = 7;
    roll(s, 1, 2);
    expect(s.decks!.luck).toHaveLength(CARDS.luck.length - 1);
  });
});

describe('jail', () => {
  const jailed = (tries = 1) => {
    const s = make();
    s.pos.red = JAIL;
    s.jail.red = tries;
    return s;
  };

  it('a double gets you out, without another roll', () => {
    const s = jailed();
    const ev = roll(s, 3, 3);
    expect(types(ev)).toEqual(['roll', 'free', 'move']);
    expect(s.turn.again).toBe(false);
    expect(s.pos.red).toBe(14);
  });

  it('misses count; after the third you pay and go', () => {
    const s = jailed();
    expect(types(roll(s, 1, 2))).toEqual(['roll', 'jailRoll', 'turn']);
    expect(s.jail.red).toBe(2);
    const last = jailed(3);
    expect(types(roll(last, 1, 2))).toEqual(['roll', 'money', 'free', 'move']);
    expect(last.pos.red).toBe(11);
    expect(last.cash.red).toBe(START_CASH - 500);
  });

  it('pay the fine or use a pass, then roll', () => {
    const s = jailed();
    expect(types(act(s, { act: 'fine' }))).toEqual(['money', 'free']);
    expect(s.jail.red).toBe(0);
    expect(s.turn.phase).toBe('roll');
    const p = jailed();
    p.passes.red = 1;
    act(p, { act: 'pass' });
    expect(p.passes.red).toBe(0);
    const poor = jailed();
    poor.cash.red = 10;
    expect(() => act(poor, { act: 'fine' })).toThrow('NOT_ENOUGH_MONEY');
  });

  it('the guard takes you there from Go to jail', () => {
    const s = make();
    s.pos.red = 25;
    expect(roll(s, 1, 2)).toContainEqual({ type: 'jail', color: 'red', from: 28 });
  });
});

describe('building and mortgages', () => {
  const landlord = () => {
    const s = make();
    own(s, 'red', 1, 3);
    return s;
  };

  it('needs the whole set and goes up evenly, to a hotel', () => {
    const s = make();
    own(s, 'red', 1);
    expect(() => act(s, { act: 'build', square: 1 })).toThrow('ILLEGAL_MOVE');
    own(s, 'red', 3);
    expect(types(act(s, { act: 'build', square: 1 }))).toEqual(['build']);
    expect(() => act(s, { act: 'build', square: 1 })).toThrow('ILLEGAL_MOVE');
    for (const i of [3, 1, 3, 1, 3, 1, 3, 1, 3]) act(s, { act: 'build', square: i });
    expect([s.level[1], s.level[3]]).toEqual([5, 5]);
    expect(() => act(s, { act: 'build', square: 1 })).toThrow('ILLEGAL_MOVE');
    expect(s.cash.red).toBe(START_CASH - 10 * 500);
    expect(netWorth(s, 'red')).toBe(START_CASH + 1400);
    expect(liquid(s, 'red')).toBe(START_CASH - 5000 + 2500 + 700);
    // Comes down evenly too, at half price.
    act(s, { act: 'sell', square: 1 });
    expect(() => act(s, { act: 'sell', square: 1 })).toThrow('ILLEGAL_MOVE');
    expect(s.cash.red).toBe(START_CASH - 5000 + 250);
    expect(() => act(s, { act: 'mortgage', square: 1 })).toThrow('ILLEGAL_MOVE');
  });

  it('a mortgage pays half, stops the rent, and costs a tenth more to pay back', () => {
    const s = landlord();
    act(s, { act: 'mortgage', square: 3 });
    expect(s.cash.red).toBe(START_CASH + 400);
    expect(() => act(s, { act: 'mortgage', square: 3 })).toThrow('ILLEGAL_MOVE');
    expect(() => act(s, { act: 'build', square: 1 })).toThrow('ILLEGAL_MOVE');
    expect(netWorth(s, 'red')).toBe(START_CASH + 400 + 600 + 400);
    expect(redeemCost(3)).toBe(440);
    act(s, { act: 'redeem', square: 3 });
    expect(s.cash.red).toBe(START_CASH - 40);
    expect(() => act(s, { act: 'redeem', square: 3 })).toThrow('ILLEGAL_MOVE');
  });

  it('after landing, a player with something to build gets a moment for it; without, the turn passes on', () => {
    const s = landlord();
    expect(canManage(s, 'red')).toBe(true);
    s.pos.red = 38;
    roll(s, 1, 2);
    expect(s.pos.red).toBe(1);
    expect(s.turn.phase).toBe('manage');
    expect(types(act(s, { act: 'end' }))).toEqual(['turn']);
  });
});

describe('auctions', () => {
  const declined = (colors: Color[] = ['red', 'green', 'yellow']) => {
    const s = make(colors, { auctions: true });
    roll(s, 1, 2);
    const ev = act(s, { act: 'decline' });
    return { s, ev };
  };

  it('goes round the table until one bidder is left', () => {
    const { s, ev } = declined();
    expect(ev).toEqual([{ type: 'auction', square: 3 }]);
    expect(businessActor(s)).toBe('green');
    expect(() => act(s, { act: 'bid', amount: 50 })).toThrow('BID_TOO_LOW');
    expect(() => act(s, { act: 'bid', amount: 99_999 })).toThrow('NOT_ENOUGH_MONEY');
    act(s, { act: 'bid', amount: 100 });
    expect(businessActor(s)).toBe('yellow');
    act(s, { act: 'bid', amount: 300 });
    expect(businessActor(s)).toBe('red');
    act(s, { act: 'drop' });
    expect(businessActor(s)).toBe('green');
    const end = act(s, { act: 'drop' });
    expect(types(end)).toEqual(['drop', 'sold', 'turn']);
    expect(s.owner[3]).toBe('yellow');
    expect(s.cash.yellow).toBe(START_CASH - 300);
    expect(businessActor(s)).toBe('green');
  });

  it('nobody wants it, or nobody can afford it', () => {
    const { s } = declined(['red', 'green']);
    act(s, { act: 'drop' });
    expect(types(act(s, { act: 'drop' }))).toEqual(['drop', 'unsold', 'turn']);
    const poor = make(['red', 'green'], { auctions: true });
    roll(poor, 1, 2);
    poor.cash = { red: 0, green: 0 };
    expect(types(act(poor, { act: 'decline' }))).toEqual(['unsold', 'turn']);
  });

  it('a bid nobody else can beat wins at once', () => {
    const { s } = declined(['red', 'green']);
    s.cash.red = 120;
    expect(types(act(s, { act: 'bid', amount: 200 }))).toEqual(['bid', 'sold', 'turn']);
    expect(s.owner[3]).toBe('green');
  });
});

describe('trades', () => {
  const ready = () => {
    const s = make(['red', 'green', 'yellow']);
    own(s, 'red', 1, 5);
    own(s, 'green', 3, 6);
    return s;
  };
  const offer = (o: Partial<Offer> = {}): BusinessAction => ({ act: 'offer', to: 'green', give: [5], want: [3], giveCash: 500, wantCash: 0, ...o });

  it('the one asked answers; a deal swaps squares and money', () => {
    const s = ready();
    expect(types(act(s, offer()))).toEqual(['offer']);
    expect(businessActor(s)).toBe('green');
    expect(types(act(s, { act: 'accept' }))).toEqual(['deal']);
    expect([s.owner[5], s.owner[3]]).toEqual(['green', 'red']);
    expect(s.cash).toMatchObject({ red: START_CASH - 500, green: START_CASH + 500 });
    expect(s.turn.phase).toBe('roll');
    expect(businessActor(s)).toBe('red');
  });

  it('a refusal goes back to where they were, a few offers a turn at most', () => {
    const s = ready();
    for (let i = 0; i < MAX_OFFERS; i++) {
      act(s, offer());
      expect(types(act(s, { act: 'reject' }))).toEqual(['reject']);
    }
    expect(() => act(s, offer())).toThrow('TOO_MANY_OFFERS');
  });

  it('refuses offers that make no sense', () => {
    const s = ready();
    for (const o of [{ to: 'red' }, { to: 'blue' }, { give: [3] }, { want: [1] }, { give: [5, 5] }, { giveCash: 100, wantCash: 100 }] as Partial<Offer>[]) expect(() => act(s, offer(o))).toThrow('BAD_OFFER');
    for (const o of [{ give: [], want: [] }, { give: [], giveCash: 0 }, { want: [] }] as Partial<Offer>[]) expect(() => act(s, offer(o))).toThrow('EMPTY_OFFER');
    expect(() => act(s, offer({ giveCash: 99_999 }))).toThrow('NOT_ENOUGH_MONEY');
    // Nothing built on may change hands.
    own(s, 'red', 3);
    s.level[1] = 1;
    expect(offerProblem(s, { from: 'red', to: 'green', give: [3], want: [6], giveCash: 0, wantCash: 0 })).toBe('BAD_OFFER');
  });
});

describe('debts and bankruptcy', () => {
  const inDebt = () => {
    const s = make(['red', 'green', 'yellow']);
    own(s, 'green', 3);
    own(s, 'red', 5, 15);
    s.cash.red = 20;
    const ev = roll(s, 1, 2);
    return { s, ev };
  };

  it('raise the money, and the debt is paid the moment it can be', () => {
    const { s, ev } = inDebt();
    expect(ev.at(-1)).toEqual({ type: 'debt', color: 'red', to: 'green', amount: 60 });
    expect(s.turn.phase).toBe('debt');
    const paid = act(s, { act: 'mortgage', square: 5 });
    expect(types(paid)).toEqual(['mortgage', 'rent', 'turn']);
    expect(s.cash).toMatchObject({ red: 20 + 1000 - 60, green: START_CASH + 60 });
  });

  it('a debt to the bank too', () => {
    const s = make();
    own(s, 'red', 5, 39);
    s.cash.red = 100;
    roll(s, 1, 3);
    expect(types(act(s, { act: 'mortgage', square: 5 }))).toEqual(['mortgage']);
    expect(s.turn.phase).toBe('debt');
    expect(act(s, { act: 'mortgage', square: 39 })).toContainEqual({ type: 'money', color: 'red', amount: -1500, why: 'tax' });
  });

  it('bankrupt: everything goes to whoever they owe', () => {
    const { s } = inDebt();
    s.passes.red = 1;
    s.mortgaged[15] = true;
    const ev = act(s, { act: 'bankrupt' });
    expect(types(ev)).toEqual(['bankrupt', 'turn']);
    expect([s.owner[5], s.owner[15], s.mortgaged[15]]).toEqual(['green', 'green', true]);
    expect(s.cash).toMatchObject({ red: 0, green: START_CASH + 20 });
    expect(s.passes.green).toBe(1);
    expect(s.surrendered).toEqual(['red']);
  });

  it('at once when it can never be raised, and the last one standing wins', () => {
    const s = make();
    own(s, 'green', 37, 39);
    s.level[39] = 5;
    s.pos.red = 36;
    s.cash.red = 1000;
    const ev = roll(s, 1, 2);
    expect(types(ev)).toEqual(['roll', 'move', 'debt', 'bankrupt', 'rank', 'rank', 'gameOver']);
    expect(s.ranks).toEqual(['green', 'red']);
    expect(s.cash.green).toBe(START_CASH + 1000);
  });
});

describe('the end by rounds', () => {
  it('the richest wins after the last round, the bankrupt come last', () => {
    const s = make(['red', 'green', 'yellow'], { rounds: 10 });
    s.round = 10;
    s.turn.seat = 2;
    own(s, 'red', 39);
    own(s, 'yellow', 3);
    s.cash.green = START_CASH + 100;
    const ev = roll(s, 1, 2);
    expect(types(ev).slice(-4)).toEqual(['rank', 'rank', 'rank', 'gameOver']);
    expect(s.ranks).toEqual(['red', 'yellow', 'green']);
  });
});

describe('giving up', () => {
  it('the squares go back to the bank, unmortgaged and empty', () => {
    const s = make(['red', 'green', 'yellow']);
    own(s, 'red', 1, 3);
    s.level[1] = 1;
    s.level[3] = 1;
    expect(types(surrenderBusiness(s, 'red', scriptedRng([])))).toEqual(['surrender', 'bankrupt', 'turn']);
    expect([s.owner[1], s.level[1], s.cash.red]).toEqual([null, 0, 0]);
    expect(businessActor(s)).toBe('green');
    expect(() => surrenderBusiness(s, 'red', scriptedRng([]))).toThrow('ALREADY_OUT');
    expect(() => surrenderBusiness(s, 'blue', scriptedRng([]))).toThrow('NOT_SEATED');
    surrenderBusiness(s, 'yellow', scriptedRng([]));
    expect(s.ranks).toEqual(['green', 'yellow', 'red']);
    expect(() => surrenderBusiness(s, 'green', scriptedRng([]))).toThrow('GAME_OVER');
  });

  it('out of turn: the game goes on where it was', () => {
    const s = make(['red', 'green', 'yellow']);
    expect(types(surrenderBusiness(s, 'yellow', scriptedRng([])))).toEqual(['surrender', 'bankrupt']);
    expect(businessActor(s)).toBe('red');
  });

  it('in the middle of a trade', () => {
    const s = make(['red', 'green', 'yellow']);
    own(s, 'red', 5);
    act(s, { act: 'offer', to: 'green', give: [5], want: [], giveCash: 0, wantCash: 500 });
    surrenderBusiness(s, 'green', scriptedRng([]));
    expect(s.offer).toBeUndefined();
    expect(businessActor(s)).toBe('red');
  });

  it('in the middle of an auction', () => {
    const start = () => {
      const s = make(['red', 'green', 'yellow', 'blue'], { auctions: true });
      roll(s, 1, 2);
      act(s, { act: 'decline' });
      return s;
    };
    // To act: they drop out of it.
    const next = start();
    surrenderBusiness(next, 'green', scriptedRng([]));
    expect(businessActor(next)).toBe('yellow');
    expect(next.auction!.active).not.toContain('green');
    // Waiting for their turn to bid.
    const waiting = start();
    surrenderBusiness(waiting, 'yellow', scriptedRng([]));
    expect(waiting.auction!.active).toEqual(['green', 'blue', 'red']);
    // The highest bidder: nobody gets it.
    const top = start();
    act(top, { act: 'bid', amount: 100 });
    expect(types(surrenderBusiness(top, 'green', scriptedRng([])))).toEqual(['surrender', 'unsold', 'bankrupt', 'turn']);
    expect(businessActor(top)).toBe('yellow');
    // Whose square it was about.
    const seller = start();
    expect(types(surrenderBusiness(seller, 'red', scriptedRng([])))).toEqual(['surrender', 'unsold', 'bankrupt', 'turn']);
    expect(seller.auction).toBeUndefined();
  });

  it('owed money when they gave up: the debt goes to the bank', () => {
    const s = make(['red', 'green', 'yellow']);
    own(s, 'green', 3);
    own(s, 'red', 5);
    s.cash.red = 20;
    roll(s, 1, 2);
    surrenderBusiness(s, 'green', scriptedRng([]));
    expect(s.debt!.to).toBeNull();
    expect(act(s, { act: 'mortgage', square: 5 })).toContainEqual({ type: 'money', color: 'red', amount: -60, why: 'fine' });
  });
});

describe('the bots', () => {
  it('buy what they can afford and go for sets', () => {
    const s = make();
    roll(s, 1, 2);
    expect(chooseBusiness(s)).toEqual({ act: 'buy' });
    s.cash.red = 900;
    expect(chooseBusiness(s)).toEqual({ act: 'decline' });
    own(s, 'red', 1);
    expect(chooseBusiness(s)).toEqual({ act: 'buy' });
    expect(worthTo(s, 'red', 3)).toBeGreaterThan(worthTo(s, 'red', 6));
    expect(worthTo(s, 'green', 3)).toBeGreaterThan(800);
    own(s, 'green', 5);
    expect(worthTo(s, 'green', 15)).toBe(2500);
    s.mortgaged[6] = true;
    expect(worthTo(s, 'red', 6)).toBe(500);
  });

  it('bid up to what it is worth to them; a person whose time ran out never bids, trades or builds', () => {
    const s = make(['red', 'green'], { auctions: true });
    roll(s, 1, 2);
    act(s, { act: 'decline' });
    const bid = chooseBusiness(s);
    expect(bid.act).toBe('bid');
    expect((bid as { amount: number }).amount).toBeGreaterThanOrEqual(100);
    expect(chooseBusiness(s, true)).toEqual({ act: 'drop' });
    s.auction!.bid = 2000;
    s.auction!.bidder = 'red';
    expect(chooseBusiness(s)).toEqual({ act: 'drop' });
    const m = make();
    own(m, 'red', 1, 3);
    expect(chooseBusiness(m)).toEqual({ act: 'build', square: 3 });
    expect(chooseBusiness(m, true)).toEqual({ act: 'roll' });
    m.turn.phase = 'manage';
    expect(chooseBusiness(m)).toEqual({ act: 'build', square: 3 });
    expect(chooseBusiness(m, true)).toEqual({ act: 'end' });
    m.mortgaged[1] = true;
    expect(chooseBusiness(m)).toEqual({ act: 'redeem', square: 1 });
    m.cash.red = 700;
    expect(chooseBusiness(m)).toEqual({ act: 'end' });
  });

  it('know when jail is the place to be', () => {
    const s = make();
    s.jail.red = 1;
    expect(chooseBusiness(s)).toEqual({ act: 'fine' });
    expect(chooseBusiness(s, true)).toEqual({ act: 'roll' });
    s.passes.red = 1;
    expect(chooseBusiness(s)).toEqual({ act: 'pass' });
    s.passes.red = 0;
    DEEDS.forEach((i) => (s.owner[i] = 'green'));
    expect(chooseBusiness(s)).toEqual({ act: 'roll' });
    expect(reserve(s, 'red')).toBeGreaterThan(500);
  });

  it('offer for the square that completes a set, swap when it suits both, and judge offers made to them', () => {
    const s = make(['red', 'green']);
    own(s, 'red', 1);
    own(s, 'green', 3);
    s.round = 3;
    const o = chooseBusiness(s) as Offer & { act: string };
    expect(o).toMatchObject({ act: 'offer', to: 'green', want: [3], give: [] });
    expect(o.giveCash).toBeGreaterThan(800);
    act(s, o as never);
    expect(chooseBusiness(s, true)).toEqual({ act: 'reject' });
    expect(['accept', 'reject']).toContain(chooseBusiness(s).act);
    act(s, { act: 'reject' });
    own(s, 'red', 37);
    own(s, 'green', 39);
    s.turn.offers = 0;
    s.cash.green = 100;
    expect(chooseBusiness(s).act).toBe('offer');
    // A gift is always welcome; a robbery is not.
    expect(likesOffer(s, { from: 'red', to: 'green', give: [1], want: [], giveCash: 500, wantCash: 0 })).toBe(true);
    expect(likesOffer(s, { from: 'red', to: 'green', give: [], want: [39], giveCash: 100, wantCash: 0 })).toBe(false);
  });

  it('raise money: loose squares first, then houses, then the rest, and go bankrupt when there is nothing left', () => {
    const s = make();
    own(s, 'red', 1, 3, 5);
    s.level[1] = 1;
    s.turn.phase = 'debt';
    s.debt = { to: null, amount: 9999 };
    s.cash.red = 0;
    expect(chooseBusiness(s)).toEqual({ act: 'mortgage', square: 5 });
    s.mortgaged[5] = true;
    expect(chooseBusiness(s)).toEqual({ act: 'sell', square: 1 });
    s.level[1] = 0;
    expect(chooseBusiness(s)).toEqual({ act: 'mortgage', square: 1 });
    s.mortgaged[1] = s.mortgaged[3] = true;
    expect(chooseBusiness(s)).toEqual({ act: 'bankrupt' });
  });

  it('play whole games: money always adds up, and every game ends', () => {
    const rules: BusinessRules[] = [{ auctions: true, jackpot: true, rounds: 20 }, { auctions: true }, {}];
    for (const [k, r] of rules.entries()) {
      for (let i = 1; i <= 12; i++) {
        const rng = seededRng(i * 31 + k);
        const colors = (['red', 'green', 'yellow', 'blue', 'purple', 'orange'] as Color[]).slice(0, 2 + (i % 5));
        const s = createBusiness({ id: 'x', lobbyId: 'l', seats: colors.map((c) => seat(c, null, 'bot')), rules: r, rng });
        let n = 0;
        while (!s.finished && n++ < 6000) {
          applyBusiness(s, businessActor(s), chooseBusiness(s), rng);
          for (const c of colors) expect(Number.isInteger(s.cash[c]) && s.cash[c]! >= 0).toBe(true);
          for (const d of DEEDS) if (s.level[d]) expect(siblings(d).every((j) => s.owner[j] === s.owner[d] && !s.mortgaged[j] && Math.abs(s.level[j] - s.level[d]) <= 1)).toBe(true);
        }
        expect(s.finished).toBe(true);
        expect([...s.ranks].sort()).toEqual([...colors].sort());
      }
    }
  });
});

it('awards', () => {
  const s = make();
  s.stats.red!.rent = 500;
  s.stats.green!.jailed = 2;
  expect(businessAwards(s).map((a) => [a.key, a.colors, a.value])).toEqual([
    ['rent', ['red'], 500],
    ['jailed', ['green'], 2],
  ]);
  expect(deedAt(0)).toBeNull();
});
