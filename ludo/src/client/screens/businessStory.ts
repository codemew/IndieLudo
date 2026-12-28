import { CARDS, HOTEL, JAIL_FINE, MAX_JAIL_TRIES, SQUARES, rupees } from '../../shared/businessBoard.js';
import { BOOM_ROUNDS, type BusinessEvent } from '../../shared/business.js';
import type { Color } from '../../shared/types.js';

/** One line about what just happened, and whose doing it was. */
export interface Story {
  text: string;
  color?: Color;
}

/** `who`: "You" ("you" in the middle of a sentence) or their name; `me`: my colour, if I play. */
export function storyOf(e: BusinessEvent, who: (c: Color, mid?: boolean) => string, me?: Color): Story | null {
  /** The player and what they do: "You pay", "bob pays". */
  const does = (c: Color, verb: string): string => `${who(c)} ${c === me ? verb : /(sh|ch|s|x|o)$/.test(verb) ? `${verb}es` : `${verb}s`}`;
  const at = (i: number): string => SQUARES[i].name;
  const by = (color: Color, text: string): Story => ({ color, text });
  switch (e.type) {
    case 'roll':
      return by(e.color, `${who(e.color)} rolled ${e.dice.join(' + ')} = ${e.dice.reduce((a, b) => a + b, 0)}${e.dice[0] === e.dice[1] ? ', a double' : ''}`);
    case 'move':
      return by(e.color, `${does(e.color, 'land')} on ${at(e.to)}`);
    case 'salary':
      return by(e.color, `${does(e.color, 'pass')} Start: +${rupees(e.amount)}`);
    case 'rent':
      return by(e.color, `${does(e.color, 'pay')} ${who(e.to, true)} ${rupees(e.amount)} rent for ${at(e.square)}`);
    case 'money':
      if (e.why === 'jackpot') return by(e.color, `${does(e.color, 'win')} the holiday jackpot: ${rupees(e.amount)}`);
      return by(e.color, `${does(e.color, e.amount > 0 ? 'get' : 'pay')} ${rupees(Math.abs(e.amount))}${{ tax: ' in tax', fine: ' to get out of jail', repairs: ' for repairs', card: '' }[e.why]}`);
    case 'gift':
      return by(e.color, `${does(e.color, 'give')} ${who(e.to, true)} ${rupees(e.amount)}`);
    case 'card':
      return by(e.color, `${does(e.color, 'draw')} a card: ${CARDS[e.deck][e.card].text}`);
    case 'jail':
      return by(e.color, `${does(e.color, 'go')} to jail`);
    case 'jailRoll':
      return by(e.color, `No double: ${e.tries < MAX_JAIL_TRIES ? `${does(e.color, 'stay')} in jail` : 'that was the last try'}`);
    case 'free':
      return by(e.color, `${does(e.color, 'leave')} jail: ${{ double: 'a double', fine: `paid ${rupees(JAIL_FINE)}`, pass: 'used a pass' }[e.how]}`);
    case 'buy':
      return by(e.color, `${does(e.color, 'buy')} ${at(e.square)} for ${rupees(e.price)}`);
    case 'auction':
      return { text: `${at(e.square)} is up for auction` };
    case 'bid':
      return by(e.color, `${does(e.color, 'bid')} ${rupees(e.amount)}`);
    case 'drop':
      return by(e.color, `${does(e.color, 'drop')} out of the auction`);
    case 'sold':
      return by(e.color, `${does(e.color, 'win')} the auction: ${at(e.square)} for ${rupees(e.price)}`);
    case 'unsold':
      return { text: `Nobody buys ${at(e.square)}` };
    case 'build':
      return by(e.color, `${does(e.color, 'build')} ${e.level === HOTEL ? 'a hotel' : 'a house'} in ${at(e.square)}`);
    case 'sell':
      return by(e.color, `${does(e.color, 'sell')} a building in ${at(e.square)}: +${rupees(e.amount)}`);
    case 'mortgage':
      return by(e.color, `${does(e.color, 'pledge')} ${at(e.square)}: +${rupees(e.amount)}, and no rent there`);
    case 'redeem':
      return by(e.color, `${does(e.color, 'pay')} off ${at(e.square)}: rent again`);
    case 'offer':
      return by(e.offer.from, `${does(e.offer.from, 'offer')} ${who(e.offer.to, true)} a trade`);
    case 'deal':
      return by(e.offer.from, `${who(e.offer.from)} and ${who(e.offer.to, true)} made a deal`);
    case 'reject':
      return by(e.offer.to, `${does(e.offer.to, 'turn')} the trade down`);
    case 'debt':
      return by(e.color, `${does(e.color, 'owe')} ${rupees(e.amount)} and can’t pay yet`);
    case 'bankrupt':
      return by(e.color, `${who(e.color)} ${e.color === me ? 'are' : 'is'} bankrupt${e.to ? `: everything goes to ${who(e.to, true)}` : ''}`);
    case 'surrender':
      return by(e.color, `${who(e.color)} gave up`);
    case 'round':
      return { text: e.boom ? `Round ${e.round}: all rents ×${e.boom} for ${BOOM_ROUNDS} rounds` : `Round ${e.round} begins` };
    case 'again':
      return by(e.color, `${does(e.color, 'roll')} again`);
    default:
      return null;
  }
}
