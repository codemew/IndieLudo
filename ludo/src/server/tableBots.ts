import type { Color } from '../shared/types.js';
import { isOut } from '../shared/games.js';
import { outcomeOf, snakesActor, type SnakesAction, type SnakesState } from '../shared/snakes.js';
import { DEEDS, JAIL_FINE, SQUARES, deedAt, siblings } from '../shared/businessBoard.js';
import {
  BID_STEP,
  buildCost,
  businessActor,
  canBuild,
  canMortgage,
  canRedeem,
  canSell,
  canTrade,
  hasSet,
  mortgageValue,
  nextBid,
  offerProblem,
  ownedBy,
  redeemCost,
  rentFor,
  type BusinessAction,
  type BusinessState,
  type Offer,
} from '../shared/business.js';

/** Snakes & Ladders: with two dice, the one that ends up highest (a six also rolls again; a third six loses the turn). */
export function chooseSnakes(s: SnakesState): SnakesAction {
  if (s.turn.phase === 'rolling') return { act: 'roll' };
  const me = snakesActor(s);
  const worth = (die: number) => {
    if (die === 6 && s.turn.sixes >= 2) return -1;
    return outcomeOf(s, me, die) + (die === 6 ? 3.5 : 0) + (s.boxes.includes((s.pos[me] ?? 0) + die) ? 1.5 : 0);
  };
  const [a, b] = s.turn.dice.map(worth);
  return { act: 'pick', index: b > a ? 1 : 0 };
}

/** What a square is worth to a player: its price, and a lot more when it completes a set (theirs or one they would break up). */
export function worthTo(s: BusinessState, c: Color, i: number): number {
  const d = deedAt(i)!;
  const base = s.mortgaged[i] ? d.price / 2 : d.price;
  const others = siblings(i).filter((j) => j !== i);
  const mine = others.filter((j) => s.owner[j] === c).length;
  if (d.kind !== 'city') return base * (1 + 0.25 * mine);
  if (mine === others.length) return base * 2.2;
  // Nobody else can ever complete it while it is ours.
  const rival = s.owner[others[0]];
  if (rival && rival !== c && others.every((j) => s.owner[j] === rival)) return base * 1.5;
  return base * (1 + 0.2 * mine);
}

/** The money a careful player keeps back: more when the board has turned dangerous. */
export function reserve(s: BusinessState, c: Color): number {
  const worst = Math.max(0, ...DEEDS.filter((i) => s.owner[i] !== null && s.owner[i] !== c).map((i) => rentFor(s, i, 7)));
  return Math.min(4000, 500 + worst * 0.4);
}

/** Whether taking this offer leaves the one who was asked better off. */
export function likesOffer(s: BusinessState, o: Offer): boolean {
  const me = o.to;
  const gain = o.give.reduce((n, i) => n + worthTo(s, me, i), 0) + o.giveCash;
  let loss = o.want.reduce((n, i) => n + worthTo(s, me, i), 0) + o.wantCash;
  // Handing a rival a full set is worth making them pay for (more than the grudge already in worthTo).
  for (const i of o.want) if (SQUARES[i].kind === 'city' && siblings(i).every((j) => o.want.includes(j) || s.owner[j] === o.from)) loss += deedAt(i)!.price * 0.3;
  return gain >= loss * 1.05 && (s.cash[me] ?? 0) + o.giveCash - o.wantCash >= 300;
}

/** The offer a bot makes for the one square that completes a set: one the owner needs just as much, or money. */
function dream(s: BusinessState, me: Color): Offer | null {
  const cash = s.cash[me] ?? 0;
  for (const i of DEEDS) {
    const owner = s.owner[i];
    if (SQUARES[i].kind !== 'city' || owner === null || owner === me || isOut(s, owner)) continue;
    if (!siblings(i).every((j) => j === i || s.owner[j] === me) || !canTrade(s, owner, i)) continue;
    const swap = ownedBy(s, me).find((g) => SQUARES[g].kind === 'city' && !siblings(g).includes(i) && canTrade(s, me, g) && siblings(g).every((j) => j === g || s.owner[j] === owner));
    const spare = cash - reserve(s, me) * 0.6;
    for (const give of swap === undefined ? [[]] : [[swap], []]) {
      // From a modest offer to a generous one: whatever it takes that it can afford.
      for (const times of give.length ? [0, 0.4, 0.8] : [1.6, 1.9, 2.2]) {
        const offer: Offer = { from: me, to: owner, give, want: [i], giveCash: Math.round((deedAt(i)!.price * times) / 50) * 50, wantCash: 0 };
        if (offer.giveCash <= spare && !offerProblem(s, offer) && likesOffer(s, offer)) return offer;
      }
    }
    const last: Offer = { from: me, to: owner, give: [], want: [i], giveCash: Math.round((deedAt(i)!.price * 1.7) / 50) * 50, wantCash: 0 };
    if (last.giveCash <= spare && s.seats.some((x) => x.color === owner && x.controller === 'human')) return last;
  }
  return null;
}

/** Raises money the least painful way: loose squares first, then buildings, then what is left. */
function raise(s: BusinessState, me: Color): BusinessAction {
  const own = ownedBy(s, me);
  const loose = own.filter((i) => canMortgage(s, me, i) && !hasSet(s, i)).sort((a, b) => mortgageValue(a) - mortgageValue(b));
  if (loose.length) return { act: 'mortgage', square: loose[0] };
  const built = own.filter((i) => canSell(s, me, i)).sort((a, b) => buildCost(a) - buildCost(b));
  if (built.length) return { act: 'sell', square: built[0] };
  const rest = own.filter((i) => canMortgage(s, me, i)).sort((a, b) => mortgageValue(a) - mortgageValue(b));
  return rest.length ? { act: 'mortgage', square: rest[0] } : { act: 'bankrupt' };
}

/** The best square to build on: the dearest set it can afford to grow, evenly. */
function plan(s: BusinessState, me: Color): number | undefined {
  const spare = (s.cash[me] ?? 0) - reserve(s, me);
  return DEEDS.filter((i) => canBuild(s, me, i) && buildCost(i) <= spare).sort((a, b) => s.level[a] - s.level[b] || deedAt(b)!.price - deedAt(a)!.price)[0];
}

/**
 * What the server does for whoever is to act. `idle`: a person whose time ran out rather than a bot.
 * Then only what the rules make them do is done in their name: no bids, trades or building.
 */
export function chooseBusiness(s: BusinessState, idle = false): BusinessAction {
  const me = businessActor(s);
  const cash = s.cash[me] ?? 0;
  switch (s.turn.phase) {
    case 'auction': {
      const bid = nextBid(s);
      const worth = worthTo(s, me, s.auction!.square) * 0.9;
      const most = Math.min(worth, cash - reserve(s, me) * 0.5);
      if (idle || bid > most) return { act: 'drop' };
      // In bigger steps while it is cheap, so an auction doesn't take all evening.
      const jump = Math.round((bid + (most - bid) * 0.4) / BID_STEP) * BID_STEP;
      return { act: 'bid', amount: Math.max(bid, Math.min(jump, Math.floor(most / BID_STEP) * BID_STEP)) };
    }
    case 'trade':
      return { act: !idle && likesOffer(s, s.offer!) ? 'accept' : 'reject' };
    case 'debt':
      return raise(s, me);
    case 'buy': {
      const i = s.pos[me]!;
      const { price } = deedAt(i)!;
      const keep = worthTo(s, me, i) > price * 1.4 ? 0 : reserve(s, me) * 0.6;
      return { act: cash - price >= keep ? 'buy' : 'decline' };
    }
    case 'roll': {
      if (s.jail[me]) {
        if ((s.passes[me] ?? 0) > 0) return { act: 'pass' };
        // Early on there are squares to buy; later on jail is the safest place on the board.
        const free = DEEDS.filter((i) => s.owner[i] === null).length;
        if (!idle && free > 8 && cash >= JAIL_FINE + 2000) return { act: 'fine' };
        return { act: 'roll' };
      }
      if (idle) return { act: 'roll' };
      const build = plan(s, me);
      if (build !== undefined) return { act: 'build', square: build };
      // Now and then, so nobody is asked every turn.
      if (!s.turn.offers && (s.round + s.turn.seat) % 3 === 0) {
        const o = dream(s, me);
        if (o) return { act: 'offer', to: o.to, give: o.give, want: o.want, giveCash: o.giveCash, wantCash: o.wantCash };
      }
      return { act: 'roll' };
    }
    case 'manage': {
      if (idle) return { act: 'end' };
      const build = plan(s, me);
      if (build !== undefined) return { act: 'build', square: build };
      const back = DEEDS.filter((i) => canRedeem(s, me, i) && cash - redeemCost(i) >= reserve(s, me) + 1500).sort((a, b) => Number(hasSet(s, b)) - Number(hasSet(s, a)) || deedAt(b)!.price - deedAt(a)!.price)[0];
      return back !== undefined ? { act: 'redeem', square: back } : { act: 'end' };
    }
  }
}

