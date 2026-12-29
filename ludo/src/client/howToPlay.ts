import { BUMP_SQUARES, SURPRISES } from '../shared/snakes.js';
import { JAIL_FINE, SALARY, START_CASH, rupees } from '../shared/businessBoard.js';
import { GAME_INFO, type GameKind } from '../shared/games.js';
import { SURPRISE_INFO } from './surpriseInfo.js';
import { modal } from './ui.js';

const HOW: Record<GameKind, readonly string[]> = {
  ludo: [
    'Roll a 6 to bring a token out of base. A 6, a capture or a token reaching home gives another roll.',
    'Land on someone to send them back to base. Stars are safe.',
    'Bring all four tokens home first to win.',
    '🌀 Portals: a token that lands on one comes out of the other of its colour.',
  ],
  snakes: [
    'Roll and climb from 1 to 100. You must reach 100 exactly: too many steps bounce back.',
    'A ladder takes you up, a snake’s head takes you down to its tail.',
    'A 6 rolls again, but a third 6 in a row loses the turn.',
    `🎁 Surprise boxes: ${SURPRISES.map((k) => `${SURPRISE_INFO[k].icon} ${SURPRISE_INFO[k].name.replace(/[!]/g, '').toLowerCase()}`).join(', ')}.`,
    `👊 Bumps: land on someone and they fall back ${BUMP_SQUARES} squares.`,
    '🎲 Pick a die: roll two and use the one you like.',
  ],
  business: [
    `Everyone starts with ${rupees(START_CASH)} and collects ${rupees(SALARY)} each time round.`,
    'Land on a free city, station or utility to buy it. If you don’t, it is auctioned to everyone.',
    'Whoever lands on yours pays you rent. Own a whole colour to double it and build houses, evenly, up to a hotel.',
    '🤝 Trade on your turn: any squares and money, for any others.',
    `🚔 In jail, roll a double, pay ${rupees(JAIL_FINE)} or use a pass. Three doubles in a row also land you there.`,
    'Short of money? Sell buildings or pledge squares. If that isn’t enough, you are bankrupt.',
    'The richest player after the last round wins, or the last one standing.',
    '💡 New here? The game explains things as they come up, and the light bulb by the buttons says what a careful player would do.',
  ],
  chess: [
    'White moves first. A lobby’s two seats are White and Black: tap a seat or ⇄ to change sides.',
    'Tap a piece to see where it can go, then tap the square. Dragging works too.',
    'Each of you has a clock, and gets a few seconds back after every move. Out of time is lost.',
    '🤝 You can offer a draw at any time. Three times the same position, or fifty moves without a capture or a pawn move, are a draw as well.',
    'Whoever leaves has given up. If your connection drops, your clock runs on, and nobody plays for you.',
    'No hints for anyone: it is just the two of you.',
  ],
};

/** The rules of a game, in a few lines. */
export function openHowToPlay(kind: GameKind): void {
  modal({
    title: `${GAME_INFO[kind].icon} How to play ${GAME_INFO[kind].name}`,
    body: `<ul class="how-list">${HOW[kind].map((x) => `<li>${x}</li>`).join('')}</ul>`,
    actions: [{ label: 'Got it', kind: 'primary' }],
  });
}
