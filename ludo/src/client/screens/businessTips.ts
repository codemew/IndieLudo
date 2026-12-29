import { DEEDS, JAIL_FINE, SQUARES, deedAt, rupees, siblings } from '../../shared/businessBoard.js';
import { businessActor, canBuild, canTrade, mortgageValue, ownedBy, rentFor, type BusinessState } from '../../shared/business.js';
import { chooseBusiness, dream, mostFor } from '../../shared/businessMind.js';
import { isOut } from '../../shared/games.js';
import type { Color } from '../../shared/types.js';
import type { Tip } from '../coach.js';

/**
 * The hints for new players of Business: a lesson the first time something comes up, and advice on
 * the decision at hand whenever they ask for it. Both only use what everyone at the table can see.
 */

const named = (i: number): string => SQUARES[i].name;
/** The dearest rent someone else could ask for now, and where. */
function dearest(s: BusinessState, me: Color, among: readonly number[] = DEEDS): { at: number; rent: number } | null {
  let worst: { at: number; rent: number } | null = null;
  for (const at of among) {
    if (!deedAt(at) || s.owner[at] === null || s.owner[at] === me) continue;
    const rent = rentFor(s, at, 7);
    if (rent > (worst?.rent ?? 0)) worst = { at, rent };
  }
  return worst;
}
/** The colours of which exactly one city is missing, and who has it. */
const almost = (s: BusinessState, me: Color): number[] =>
  DEEDS.filter((i) => SQUARES[i].kind === 'city' && s.owner[i] !== null && s.owner[i] !== me && !isOut(s, s.owner[i]!) && canTrade(s, s.owner[i]!, i) && siblings(i).every((j) => j === i || s.owner[j] === me));

/** Every lesson, in the order a new player meets them; only the first that fits and wasn't read yet is shown. `mine`: I am to decide. */
const LESSONS: readonly { id: string; when: (s: BusinessState, me: Color, mine: boolean) => boolean; tip: (s: BusinessState, me: Color, nameOf: (c: Color) => string) => Omit<Tip, 'id'> }[] = [
  {
    id: 'welcome',
    when: (s, me, mine) => mine && s.turn.phase === 'roll' && !s.jail[me] && ownedBy(s, me).length === 0,
    tip: () => ({ icon: '👋', title: 'Welcome to Business!', text: 'You drive round India and buy cities. Whoever lands on one of yours pays you rent, and the richest player wins. Roll the dice to set off.', press: '#roll' }),
  },
  {
    id: 'buy',
    when: (s, _, mine) => mine && s.turn.phase === 'buy',
    tip: (s, me) => ({ icon: '🔑', title: `${named(s.pos[me]!)} is still free`, text: `Buy it, and everyone who lands here pays you. At the start it is good to buy nearly everything you can.${s.rules.auctions ? ' If you say no, it goes to the highest bidder.' : ''}`, press: '[data-act=buy]' }),
  },
  {
    id: 'debt',
    when: (s, _, mine) => mine && s.turn.phase === 'debt',
    tip: () => ({ icon: '💸', title: 'You are short of money', text: 'Tap “Raise money”. Pledge single cities first: they earn no rent then, but you can pay them back later. Sell houses only after that, they bring half of what they cost.', press: '[data-act=deeds].btn-act' }),
  },
  {
    id: 'jail',
    when: (s, me, mine) => mine && s.turn.phase === 'roll' && Boolean(s.jail[me]),
    tip: () => ({ icon: '🚔', title: 'You are in jail', text: `Roll a double or pay ${rupees(JAIL_FINE)} to get out. Early in the game, pay and go on buying. Later it is not a bad place: in here you pay nobody rent.` }),
  },
  {
    id: 'auction',
    when: (s, _, mine) => mine && s.turn.phase === 'auction',
    tip: (s) => ({ icon: '🔨', title: 'An auction', text: `The highest bid gets ${named(s.auction!.square)}. Its normal price is ${rupees(deedAt(s.auction!.square)!.price)}: anything below that is a bargain. “Out” leaves it to the others.` }),
  },
  {
    id: 'offer',
    when: (s, me, mine) => mine && s.turn.phase === 'trade' && s.offer?.to === me,
    tip: (s, _, nameOf) => ({ icon: '🤝', title: 'Someone wants to trade', text: `See what ${nameOf(s.offer!.from)} would have afterwards: a whole colour doubles the rent, so that last city is worth more than its price. You can say no.` }),
  },
  {
    id: 'build',
    when: (s, me, mine) => mine && (s.turn.phase === 'manage' || s.turn.phase === 'roll') && DEEDS.some((i) => canBuild(s, me, i)),
    tip: (s, me) => ({ icon: '🏗️', title: 'You can build now', text: `You own a whole colour, so its rent is doubled. Houses raise it much more: ${rupees(deedAt(DEEDS.find((i) => canBuild(s, me, i))!)!.kind === 'city' ? rentWith(DEEDS.find((i) => canBuild(s, me, i))!, 3) : 0)} with three on ${named(DEEDS.find((i) => canBuild(s, me, i))!)}. Tap 🏘️ to put them up, evenly.`, press: s.turn.phase === 'manage' ? '[data-act=deeds].btn-act' : '#deeds' }),
  },
  {
    id: 'trade',
    when: (s, me, mine) => mine && (s.turn.phase === 'manage' || s.turn.phase === 'roll') && almost(s, me).length > 0,
    tip: (s, me, nameOf) => ({ icon: '🤝', title: 'One city short', text: `${nameOf(s.owner[almost(s, me)[0]]!)} has ${named(almost(s, me)[0])}, the last one of your colour. Tap 🤝 and offer money or another city for it.`, press: '#trade' }),
  },
  {
    id: 'flags',
    when: (s, me, mine) => mine && s.turn.phase === 'roll' && !s.jail[me] && DEEDS.some((i) => s.owner[i] !== null && s.owner[i] !== me),
    tip: () => ({ icon: '🚩', title: 'Whose city is it?', text: 'The flag at each landmark and the strip on its square have the owner’s colour. Tap any of them to read what landing there costs.' }),
  },
  {
    id: 'end',
    when: (s, _, mine) => mine && Boolean(s.rules.rounds) && s.round >= s.rules.rounds! - 2,
    tip: () => ({ icon: '⏳', title: 'The end is near', text: 'After the last round the richest player wins. Your cash, your cities and your houses count at full price, pledged cities at half.' }),
  },
  {
    id: 'look',
    when: (s, me, mine) => !mine && businessActor(s) !== me && s.round >= 2,
    tip: () => ({ icon: '👀', title: 'While the others play', text: 'Drag the board to look at it from the side, or switch to 2D at the top. The line above the buttons tells what happened; tap it to read back.' }),
  },
];
function rentWith(i: number, houses: number): number {
  const d = deedAt(i)!;
  return d.kind === 'city' ? d.rent[houses] : 0;
}

export function lessonFor(s: BusinessState, me: Color, mine: boolean, read: ReadonlySet<string>, nameOf: (c: Color) => string): Tip | null {
  if (s.finished || isOut(s, me)) return null;
  const l = LESSONS.find((x) => !read.has(x.id) && x.when(s, me, mine));
  return l ? { id: l.id, ...l.tip(s, me, nameOf) } : null;
}
export const LESSON_IDS: readonly string[] = LESSONS.map((l) => l.id);

/** What a careful player would do now, and why. Only for whoever is to act. */
export function adviceFor(s: BusinessState, nameOf: (c: Color) => string): Tip {
  const me = businessActor(s);
  const a = chooseBusiness(s);
  const cash = s.cash[me] ?? 0;
  const tip = (title: string, text: string, press?: string): Tip => ({ id: 'advice', icon: '💡', title, text, ...(press && { press }) });
  const danger = dearest(s, me);
  switch (a.act) {
    case 'buy': {
      const i = s.pos[me]!;
      const rest = siblings(i).filter((j) => j !== i);
      const { kind, price } = deedAt(i)!;
      const left = `You keep ${rupees(cash - price)}.`;
      if (kind === 'city' && rest.every((j) => s.owner[j] === me)) return tip(`Buy ${named(i)}!`, `It completes your colour: the rent doubles, and you can build houses. ${left}`, '[data-act=buy]');
      const rival = s.owner[rest[0]];
      if (kind === 'city' && rival && rival !== me && rest.every((j) => s.owner[j] === rival)) return tip(`Buy ${named(i)}`, `${nameOf(rival)} has the rest of this colour. As long as this one is yours, nobody can build there. ${left}`, '[data-act=buy]');
      if (kind !== 'city') return tip(`Buy ${named(i)}`, `The more of these you have, the more each of them earns. ${left}`, '[data-act=buy]');
      return tip(`Buy ${named(i)}`, `It earns rent for the rest of the game, and later you can trade it for one you need. ${left}`, '[data-act=buy]');
    }
    case 'decline': {
      const i = s.pos[me]!;
      const { price } = deedAt(i)!;
      const after = s.rules.auctions ? ' It is auctioned then, and you may get it for less.' : '';
      if (cash < price) return tip(`Leave ${named(i)}`, `You are ${rupees(price - cash)} short, and it isn’t worth pledging something for.${after}`, '[data-act=decline]');
      return tip(`Better leave ${named(i)}`, `You would keep only ${rupees(cash - price)}${danger ? `, and landing on ${named(danger.at)} costs ${rupees(danger.rent)}` : ''}.${after}`, '[data-act=decline]');
    }
    case 'bid': {
      const i = s.auction!.square;
      return tip(`Bid, up to about ${rupees(Math.max(a.amount, Math.floor(mostFor(s, me, i) / 100) * 100))}`, `More than that ${named(i)} isn’t worth to you now, or you’d have too little left for rents. Small steps are enough.`, '[data-act=bid]');
    }
    case 'drop':
      return tip('Let it go', `The next bid would be more than ${named(s.auction!.square)} is worth to you, or leave you too little for rents.`, '[data-act=drop]');
    case 'accept':
      return tip('Accept', 'What you get is worth more to you than what you give.', '[data-act=accept]');
    case 'reject': {
      const o = s.offer!;
      const whole = o.want.find((i) => SQUARES[i].kind === 'city' && siblings(i).every((j) => o.want.includes(j) || s.owner[j] === o.from));
      return tip('Say no', whole === undefined ? 'You would give more than you get.' : `With ${named(whole)}, ${nameOf(o.from)} would have a whole colour and could build. That is worth more than this offer.`, '[data-act=reject]');
    }
    case 'mortgage':
      return tip(`Pledge ${named(a.square)}`, `It brings ${rupees(mortgageValue(a.square))} and costs you the least rent. You can pay it back when things are better.`, '[data-act=deeds].btn-act');
    case 'sell':
      return tip(`Sell a building in ${named(a.square)}`, 'You have no single city left to pledge, and this one hurts the least.', '[data-act=deeds].btn-act');
    case 'bankrupt':
      return tip('Nothing left to sell', 'Even everything you own wouldn’t pay this.');
    case 'build':
      return tip(`Build in ${named(a.square)}`, `You have the whole colour and can afford it. The big step in rent is the third house: ${rupees(rentWith(a.square, 3))} there.`, s.turn.phase === 'manage' ? '[data-act=deeds].btn-act' : '#deeds');
    case 'redeem':
      return tip(`Pay off ${named(a.square)}`, 'You have money to spare, and it earns rent again.', '[data-act=deeds].btn-act');
    case 'offer':
      return tip(`Ask ${nameOf(a.to)} for ${named(a.want[0])}`, `It is the last one of your colour. A fair offer: ${[...a.give.map(named), ...(a.giveCash ? [rupees(a.giveCash)] : [])].join(' and ')}.`, '#trade');
    case 'pass':
      return tip('Use your pass', 'It gets you out of jail for nothing.', '[data-act=pass]');
    case 'fine':
      return tip(`Pay the ${rupees(JAIL_FINE)}`, 'There are still cities to buy, and every turn in here is one without buying.', '[data-act=fine]');
    case 'end':
      return tip('End your turn', 'There is nothing worth building or paying back now. Keep your money for rents.', '#end');
    default: {
      if (s.jail[me]) return tip('Try for a double', 'Nearly everything is sold, and in here you pay nobody rent. There is no hurry.', '#roll');
      const deal = !s.turn.offers && dream(s, me);
      if (deal) return tip(`Ask ${nameOf(deal.to)} for ${named(deal.want[0])}`, `It is the last one of your colour. A fair offer: ${[...deal.give.map(named), ...(deal.giveCash ? [rupees(deal.giveCash)] : [])].join(' and ')}. Or just roll.`, '#trade');
      const ahead = dearest(s, me, Array.from({ length: 11 }, (_, k) => (s.pos[me]! + k + 2) % SQUARES.length));
      return tip('Roll the dice', ahead && ahead.rent >= 500 ? `Within reach of this throw the dearest is ${named(ahead.at)}: ${rupees(ahead.rent)} rent${ahead.rent > cash ? ', more than you have in cash. You could sell or pledge something first, but you don’t have to' : ''}.` : 'Nothing dangerous is within reach of this throw.', '#roll');
    }
  }
}
