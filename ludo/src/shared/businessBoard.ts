/**
 * The Business board: 40 squares round a tall board (9 squares wide, 13 high, so it fills a phone
 * held upright), the cities of India on it, and the two decks of cards. All money is in rupees.
 */

export type Group = 'clay' | 'sky' | 'rose' | 'amber' | 'ruby' | 'gold' | 'leaf' | 'royal';
export const GROUPS: readonly Group[] = ['clay', 'sky', 'rose', 'amber', 'ruby', 'gold', 'leaf', 'royal'];

export interface CitySquare {
  kind: 'city';
  name: string;
  icon: string;
  group: Group;
  price: number;
  /** Rent with 0 to 4 houses, then a hotel. */
  rent: readonly number[];
  house: number;
}
export interface StationSquare {
  kind: 'station';
  name: string;
  icon: string;
  price: number;
}
export interface UtilitySquare {
  kind: 'utility';
  name: string;
  icon: string;
  price: number;
}
export type Square =
  | CitySquare
  | StationSquare
  | UtilitySquare
  | { kind: 'start' | 'jail' | 'holiday' | 'gotojail' | 'luck' | 'news'; name: string; icon: string }
  | { kind: 'tax'; name: string; icon: string; amount: number };

export type Deed = CitySquare | StationSquare | UtilitySquare;

const city = (name: string, icon: string, group: Group, price: number, house: number, ...rent: number[]): CitySquare => ({ kind: 'city', name, icon, group, price, rent, house });
const station = (name: string, icon: string): StationSquare => ({ kind: 'station', name, icon, price: 2000 });
const utility = (name: string, icon: string): UtilitySquare => ({ kind: 'utility', name, icon, price: 1500 });
const LUCK: Square = { kind: 'luck', name: 'Lucky dip', icon: '🎁' };
const NEWS: Square = { kind: 'news', name: 'News flash', icon: '📰' };

export const SQUARES: readonly Square[] = [
  { kind: 'start', name: 'Start', icon: '🏁' },
  city('Patna', '📜', 'clay', 600, 500, 40, 200, 600, 1400, 2000, 2800),
  NEWS,
  city('Ranchi', '⛏️', 'clay', 800, 500, 60, 300, 900, 2000, 3000, 4200),
  { kind: 'tax', name: 'Income tax', icon: '🧾', amount: 1500 },
  station('Railway', '🚆'),
  city('Guwahati', '🍵', 'sky', 1000, 500, 80, 400, 1100, 2800, 4000, 5500),
  city('Puri', '🛕', 'sky', 1000, 500, 80, 400, 1100, 2800, 4000, 5500),
  { kind: 'jail', name: 'Jail', icon: '🚔' },
  city('Varanasi', '🪔', 'sky', 1200, 500, 100, 500, 1300, 3200, 4500, 6000),
  LUCK,
  city('Indore', '🥘', 'rose', 1400, 1000, 120, 600, 1700, 4400, 6000, 7500),
  utility('Power grid', '💡'),
  city('Bhopal', '🏞️', 'rose', 1400, 1000, 120, 600, 1700, 4400, 6000, 7500),
  city('Shimla', '🏔️', 'rose', 1600, 1000, 140, 700, 2000, 4800, 6800, 8500),
  station('Metro', '🚇'),
  city('Lucknow', '🍢', 'amber', 1800, 1000, 160, 800, 2200, 5400, 7400, 9400),
  NEWS,
  city('Agra', '🕌', 'amber', 1800, 1000, 160, 800, 2200, 5400, 7400, 9400),
  city('Jaipur', '🏰', 'amber', 2000, 1000, 180, 900, 2500, 5900, 7900, 9900),
  { kind: 'holiday', name: 'Holiday', icon: '🏖️' },
  city('Surat', '💎', 'ruby', 2200, 1500, 200, 1000, 2800, 6500, 8500, 10500),
  LUCK,
  city('Ahmedabad', '🪁', 'ruby', 2200, 1500, 200, 1000, 2800, 6500, 8500, 10500),
  city('Pune', '🎓', 'ruby', 2400, 1500, 220, 1100, 3000, 7000, 9000, 11000),
  station('Airport', '✈️'),
  city('Kochi', '🛶', 'gold', 2600, 1500, 240, 1200, 3400, 7600, 9600, 11500),
  city('Goa', '🌴', 'gold', 2600, 1500, 240, 1200, 3400, 7600, 9600, 11500),
  { kind: 'gotojail', name: 'Go to jail', icon: '👮' },
  city('Kolkata', '🌉', 'gold', 2800, 1500, 260, 1300, 3700, 8000, 10000, 12000),
  utility('Water works', '🚰'),
  city('Hyderabad', '🍛', 'leaf', 3000, 2000, 280, 1400, 4000, 8700, 10700, 12700),
  NEWS,
  city('Chennai', '🏏', 'leaf', 3000, 2000, 280, 1400, 4000, 8700, 10700, 12700),
  city('Bengaluru', '💻', 'leaf', 3200, 2000, 300, 1600, 4500, 9500, 11500, 13500),
  station('Harbour', '🚢'),
  LUCK,
  city('Delhi', '🏛️', 'royal', 3800, 2000, 380, 1900, 5200, 11000, 13000, 15000),
  { kind: 'tax', name: 'Luxury tax', icon: '💍', amount: 1000 },
  city('Mumbai', '🎬', 'royal', 4200, 2000, 480, 2200, 6200, 13500, 16500, 19500),
];

export const BOARD_LENGTH = SQUARES.length;
export const START = 0;
export const JAIL = 8;
export const HOLIDAY = 20;
export const GO_TO_JAIL = 28;
/** The board in squares: the corners are at 0 (bottom right), 8 (bottom left), 20 (top left) and 28 (top right). */
export const BOARD_COLS = 9;
export const BOARD_ROWS = 13;

export const deedAt = (i: number): Deed | null => {
  const s = SQUARES[i];
  return s && (s.kind === 'city' || s.kind === 'station' || s.kind === 'utility') ? s : null;
};
export const DEEDS: readonly number[] = SQUARES.flatMap((_, i) => (deedAt(i) ? [i] : []));
export const groupSquares = (g: Group): number[] => SQUARES.flatMap((s, i) => (s.kind === 'city' && s.group === g ? [i] : []));
/** The squares that go together with this one: its colour, or the other stations or utilities. */
export const siblings = (i: number): number[] => {
  const d = SQUARES[i];
  return d.kind === 'city' ? groupSquares(d.group) : DEEDS.filter((j) => SQUARES[j].kind === d.kind);
};

/** Where a square is drawn, from the top left; play goes clockwise from the bottom right corner. */
export function squareCell(i: number): readonly [col: number, row: number] {
  const n = ((i % BOARD_LENGTH) + BOARD_LENGTH) % BOARD_LENGTH;
  if (n <= 8) return [8 - n, 12];
  if (n <= 20) return [0, 12 - (n - 8)];
  if (n <= 28) return [n - 20, 0];
  return [8, n - 28];
}

export const START_CASH = 15_000;
/** Collected each time you pass (or land on) Start. */
export const SALARY = 2000;
export const JAIL_FINE = 500;
export const MAX_JAIL_TRIES = 3;
export const STATION_RENT = [250, 500, 1000, 2000] as const;
export const UTILITY_RENT = [40, 100] as const;
export const HOTEL = 5;

export type CardEffect =
  | { do: 'money'; amount: number }
  | { do: 'each'; amount: number }
  | { do: 'goto'; square: number }
  | { do: 'station' }
  | { do: 'back'; steps: number }
  | { do: 'jail' }
  | { do: 'pass' }
  | { do: 'repairs'; house: number; hotel: number };

export interface Card {
  icon: string;
  text: string;
  effect: CardEffect;
}

export type Deck = 'luck' | 'news';

export const CARDS: Record<Deck, readonly Card[]> = {
  luck: [
    { icon: '🥟', text: 'Your street-food stall goes viral.', effect: { do: 'money', amount: 1500 } },
    { icon: '🏏', text: 'You bowl the winning over. Prize money!', effect: { do: 'money', amount: 1000 } },
    { icon: '🪔', text: 'Festival bonus from the office.', effect: { do: 'money', amount: 2000 } },
    { icon: '🎂', text: "It's your birthday: everyone gives you a gift.", effect: { do: 'each', amount: 300 } },
    { icon: '🪙', text: 'You find an old gold coin in the garden.', effect: { do: 'money', amount: 600 } },
    { icon: '🏖️', text: 'Long weekend! Go straight to Holiday.', effect: { do: 'goto', square: HOLIDAY } },
    { icon: '💒', text: "Your cousin's wedding: a generous envelope.", effect: { do: 'money', amount: -1000 } },
    { icon: '📱', text: 'You drop your phone. New screen.', effect: { do: 'money', amount: -400 } },
    { icon: '🎟️', text: 'A friend in high places: a way out of jail, to keep.', effect: { do: 'pass' } },
    { icon: '🎬', text: 'Film audition! Take the night train to Mumbai.', effect: { do: 'goto', square: 39 } },
    { icon: '☕', text: 'Chai for the whole table is on you.', effect: { do: 'each', amount: -200 } },
    { icon: '🧳', text: 'You win a trip: go to Start.', effect: { do: 'goto', square: START } },
  ],
  news: [
    { icon: '🚉', text: 'New line opens: ride to the next station. If it is owned, pay double.', effect: { do: 'station' } },
    { icon: '🌧️', text: 'Monsoon damage: repair every house and hotel you own.', effect: { do: 'repairs', house: 250, hotel: 1000 } },
    { icon: '📈', text: 'The markets are up, and so are you.', effect: { do: 'money', amount: 1500 } },
    { icon: '🚧', text: 'Roadworks ahead: go back 3 squares.', effect: { do: 'back', steps: 3 } },
    { icon: '🪖', text: 'Caught riding without a helmet. Go to jail!', effect: { do: 'jail' } },
    { icon: '📸', text: 'Speed camera. Smile!', effect: { do: 'money', amount: -300 } },
    { icon: '🧾', text: 'Tax refund, at last.', effect: { do: 'money', amount: 700 } },
    { icon: '🚀', text: 'Your start-up gets funded.', effect: { do: 'money', amount: 2000 } },
    { icon: '🔌', text: 'Power cuts all week: you buy a generator.', effect: { do: 'money', amount: -800 } },
    { icon: '🌴', text: 'Beach season: off to Goa.', effect: { do: 'goto', square: 27 } },
    { icon: '⚖️', text: 'Your lawyer owes you one: a way out of jail, to keep.', effect: { do: 'pass' } },
    { icon: '🏅', text: 'Citizen of the year. The city pays.', effect: { do: 'money', amount: 1000 } },
  ],
};

/** "₹1,200" */
export const rupees = (n: number): string => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
