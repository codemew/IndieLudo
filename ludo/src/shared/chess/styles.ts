import type { SkillId } from './skills.js';

export type StyleId = 'chick' | 'fox' | 'boar' | 'turtle' | 'snake' | 'crab' | 'elephant' | 'chameleon' | 'wolf' | 'lion' | 'owl';

/** What a way of playing likes, for choosing between moves that are about as good (server/chess/cpu.ts). */
export interface Taste {
  /** Pieces and pawns near the other king, checks. */
  attack?: number;
  /** Giving something up for the attack. */
  sacrifice?: number;
  /** Even trades (negative: avoids them). */
  trade?: number;
  /** Everything guarded, nothing loose, the king's pawns whole. */
  solid?: number;
  /** Pawns and pieces beyond the middle. */
  space?: number;
  /** Moves after which the obvious answers are wrong. */
  tricks?: number;
  /** The queen out early. */
  queen?: number;
  /** Quiet moves. */
  quiet?: number;
}

export interface Style {
  id: StyleId;
  name: string;
  face: string;
  /** The way it plays, in a word or two. */
  title: string;
  about: string;
  /** What playing it teaches. */
  teaches: readonly SkillId[];
  /** How to play against this style: for a beginner, an improver, and a strong player. */
  beat: readonly [readonly string[], readonly string[], readonly string[]];
  taste: Taste;
  /** The openings it plays, by the start of their name in content/chess/openings.tsv. */
  book: { white: readonly string[]; e4: readonly string[]; d4: readonly string[] };
  /** How often it plays for a trap the player hasn't learned yet (0 to 1). */
  traps: number;
  /** A classic game in this style (games.ts). */
  game: string;
  /** What it says: at the start, when the player falls for something, when the player finds something, when it wins and loses. */
  says: { hello: string; gotcha: string; ouch: string; win: string; lose: string };
}

/** Met one after the other, from the one who gives you presents to your own teacher. */
export const STYLES: readonly Style[] = [
  {
    id: 'chick',
    name: 'Pip',
    face: '🐣',
    title: 'The beginner',
    about: 'Just out of the egg. Develops nicely, forgets to guard things, and is cheerful about it.',
    teaches: ['hanging', 'develop', 'mate1'],
    beat: [
      ['Pip leaves pieces unguarded. Look for one every move, and check it isn’t bait.', 'Bring out your knights and bishops, castle, and the win comes by itself.'],
      ['Against a weaker player, play your normal good moves. Traps that only work if they fail teach you nothing.', 'Once you are a piece ahead, trade pieces and keep it simple.'],
      ['Use the easy games to practise technique: how few moves do you need from “winning” to mate?'],
    ],
    taste: { quiet: 0.2 },
    book: { white: ['Italian Game', 'Four Knights Game', "Bishop's Opening"], e4: ["King's Knight Opening", 'Italian Game', 'Four Knights Game', 'Philidor Defense'], d4: ["Queen's Gambit Declined", "Queen's Pawn Game"] },
    traps: 0,
    game: 'opera',
    says: { hello: 'Hi! I just learned how the horse jumps. Be nice!', gotcha: 'Ooh, is that for me? Thank you!', ouch: 'Oops. I forgot about that one.', win: 'I won? I WON! Mama!', lose: 'Good game! Can we play again?' },
  },
  {
    id: 'fox',
    name: 'Reynard',
    face: '🦊',
    title: 'The trickster',
    about: 'Never plays a move without a trap in it. If something looks free, it is probably glued to a string.',
    teaches: ['threats', 'f7', 'grab', 'queenout'],
    beat: [
      ['Something is free? Ask first: what does Reynard do if I take it?', 'After each of his moves, look at f7 (or f2) and your queen.'],
      ['Tricks cost time. If you simply answer them with good developing moves, you come out ahead.', 'Know his favourites: Scholar’s mate, Légal’s mate, the Stafford and the Englund. All of them die to calm moves.'],
      ['A trap works by making you want something. Notice the wish, then calculate two moves beyond it.', 'Gambits like his are often unsound: take the pawn, return it for development, and enjoy the better position.'],
    ],
    taste: { tricks: 1.2, queen: 0.4, attack: 0.3 },
    book: { white: ["King's Pawn Game: Wayward Queen", 'Italian Game: Blackburne', 'Vienna Game', 'Scotch Game: Scotch Gambit', 'Danish Gambit', 'Zukertort Opening: Tennison'], e4: ["Petrov's Defense: Stafford", "Petrov's Defense", 'Italian Game: Blackburne', 'Scandinavian Defense: Icelandic', "King's Knight Opening"], d4: ['Englund Gambit', "Queen's Gambit Declined: Albin", 'Indian Defense: Budapest'] },
    traps: 0.9,
    game: 'legal',
    says: { hello: 'Welcome, my friend. Help yourself to anything that lies around.', gotcha: 'I did say: help yourself.', ouch: 'Hm. You smelled it.', win: 'Never trust a free lunch.', lose: 'You looked before you ate. I hate that.' },
  },
  {
    id: 'boar',
    name: 'Tusker',
    face: '🐗',
    title: 'The attacker',
    about: 'Charges at your king from move three. Pawns are fuel, pieces are optional.',
    teaches: ['kingattack', 'kingsafety', 'castle', 'sacrifice'],
    beat: [
      ['Castle early, and keep the pawns in front of your king where they are.', 'He gives a pawn away? Take it if it is safe, then get your pieces out.'],
      ['Trade his attackers. An attack with two pieces left isn’t one.', 'Strike in the centre: an attack on the wing can’t go on while the middle burns.'],
      ['Give back what he sacrificed as soon as it stops the attack. A calm extra pawn is all you need.', 'Defend with moves that also attack something. Passive defence is what attackers hope for.'],
    ],
    taste: { attack: 1.2, sacrifice: 0.9, trade: -0.5, solid: -0.3 },
    book: { white: ["King's Gambit", 'Italian Game: Evans Gambit', 'Danish Gambit', 'Vienna Game: Vienna Gambit', 'Sicilian Defense: Smith-Morra', 'Scotch Game: Göring'], e4: ['Sicilian Defense: Dragon', "King's Knight Opening", 'Italian Game: Two Knights'], d4: ["King's Indian Defense", 'Benoni Defense', 'Dutch Defense'] },
    traps: 0.35,
    game: 'immortal',
    says: { hello: 'I see a king. I run at it. That is my whole plan!', gotcha: 'CHARGE!', ouch: 'Ow! There was a wall there.', win: 'Flat as a pancake!', lose: 'My head hurts. Good defence.' },
  },
  {
    id: 'turtle',
    name: 'Shelly',
    face: '🐢',
    title: 'The wall',
    about: 'Slow, solid, and everything guarded twice. Waits for you to lose patience.',
    teaches: ['plan', 'space', 'activity', 'trades'],
    beat: [
      ['Don’t rush at a wall. Bring all your pieces to good squares first.', 'She gives you the centre: take it, and enjoy the room.'],
      ['With more space, keep the pieces on. Every trade gives her air.', 'Choose one pawn break, prepare it with every piece, then play it.'],
      ['Attack on two sides. A wall can’t move, and your pieces can.', 'Fix a weakness before you attack it: a pawn that can still move isn’t a target yet.'],
    ],
    taste: { solid: 1.3, quiet: 0.4, attack: -0.4, sacrifice: -1 },
    book: { white: ["Queen's Pawn Game: London", 'Colle', "Queen's Pawn Game"], e4: ['Caro-Kann Defense', 'French Defense', 'Philidor Defense'], d4: ['Slav Defense', "Queen's Gambit Declined"] },
    traps: 0.1,
    game: 'petrosian',
    says: { hello: 'No hurry. I have two hundred years.', gotcha: 'Patience is a weapon, dear.', ouch: 'Oh. A crack in my shell.', win: 'You ran, I waited.', lose: 'You took your time. Now that is chess.' },
  },
  {
    id: 'snake',
    name: 'Kaa-li',
    face: '🐍',
    title: 'The counter-puncher',
    about: 'Lets you come closer, and closer, and then bites. Sicilians and King’s Indians.',
    teaches: ['prophylaxis', 'discovered', 'center', 'threats'],
    beat: [
      ['She lets you attack on purpose. Before you push, look what your move leaves behind.', 'Watch the long diagonal: her bishop on g7 looks at b2 all game.'],
      ['Finish your development before you attack, or the counter hits an empty house.', 'Expect …d5 or …b5 at the worst moment. If you can stop it, do.'],
      ['Make her come out: with a small safe advantage there is nothing to counter.', 'When she breaks in the centre, calculate the open lines first. That is what she has been waiting for.'],
    ],
    taste: { tricks: 0.5, attack: 0.5, trade: -0.3, solid: 0.2 },
    book: { white: ['English Opening', 'Réti Opening', 'Zukertort'], e4: ['Sicilian Defense: Najdorf', 'Sicilian Defense: Dragon', 'Sicilian Defense: Accelerated Dragon', 'Sicilian Defense', 'Pirc Defense'], d4: ["King's Indian Defense", 'Grünfeld Defense', 'Benoni Defense'] },
    traps: 0.35,
    game: 'fischer',
    says: { hello: 'Come closer. Closer. That’s it.', gotcha: 'You came a little too close.', ouch: 'You didn’t come. Ssmart.', win: 'I only needed one bite.', lose: 'You never let me out of my basket.' },
  },
  {
    id: 'crab',
    name: 'Pinch',
    face: '🦀',
    title: 'The trader',
    about: 'Swaps everything off the board and scuttles into the endgame, where he feels at home.',
    teaches: ['trades', 'kingend', 'opposition', 'passed'],
    beat: [
      ['You don’t have to take back at once, and you don’t have to trade at all. Ask who gains.', 'When the queens go, bring your king to the middle straight away.'],
      ['Keep pieces that are better than his. Trade only what is bad on your side.', 'Look at the pawns before each trade: whose structure is better when the pieces are gone?'],
      ['Know your endgames and you will be glad of every trade. Play ten king-and-pawn endings against him.', 'The transition is the moment to calculate: once the last pieces leave, nothing can be repaired.'],
    ],
    taste: { trade: 1.4, solid: 0.4, attack: -0.5, sacrifice: -1 },
    book: { white: ['Ruy Lopez: Exchange', 'Scotch Game', 'Caro-Kann Defense: Exchange', 'French Defense: Exchange', 'Four Knights Game'], e4: ['Ruy Lopez: Berlin', 'Scandinavian Defense', "Petrov's Defense", "King's Knight Opening"], d4: ["Queen's Gambit Accepted", "Queen's Gambit Declined: Exchange", "Queen's Gambit Declined"] },
    traps: 0.1,
    game: 'capablanca',
    says: { hello: 'Snip, snap. Let’s have less of everything.', gotcha: 'One for you, one for me. And one for me.', ouch: 'That trade was yours.', win: 'Endgames are my beach.', lose: 'You know your endgames. I’m impressed.' },
  },
  {
    id: 'elephant',
    name: 'Gaja',
    face: '🐘',
    title: 'The squeezer',
    about: 'Takes a little space, then a little more. After thirty moves you have no moves left.',
    teaches: ['space', 'outpost', 'pawns', 'files', 'bishops'],
    beat: [
      ['Don’t let her have everything. When she takes space, hit it with a pawn: …c5 or …e5.', 'Look for your worst piece and give it air before it is too late.'],
      ['Trade a pair of pieces when you are cramped: two pieces can’t share one good square.', 'Watch your pawn moves. Each hole you leave becomes a home for her knight.'],
      ['Sacrifice a pawn for activity in time. A squeezed position only gets worse.', 'Know the freeing break of your structure by heart and spend every move on it.'],
    ],
    taste: { space: 1.2, solid: 0.6, quiet: 0.6, trade: -0.4 },
    book: { white: ["Queen's Gambit", "Queen's Gambit Declined", 'Catalan Opening', "King's Indian Defense: Orthodox", 'Nimzo-Indian Defense: Rubinstein', 'Slav Defense'], e4: ['French Defense', 'Ruy Lopez: Closed', 'Ruy Lopez', "King's Knight Opening"], d4: ['Nimzo-Indian Defense', "Queen's Indian Defense", "Queen's Gambit Declined"] },
    traps: 0.15,
    game: 'zugzwang',
    says: { hello: 'I’ll just stand here. And here. And here.', gotcha: 'Getting a bit tight, isn’t it?', ouch: 'You found some air. Well done.', win: 'Nobody ever has room next to me.', lose: 'You pushed back in time.' },
  },
  {
    id: 'chameleon',
    name: 'Cam',
    face: '🦎',
    title: 'The hypermodern',
    about: 'Gives you the whole centre as a present, and then takes it apart from the wings.',
    teaches: ['center', 'theory', 'pawns', 'clearance'],
    beat: [
      ['Take the centre with pawns when it is offered, and develop behind it.', 'Guard the centre before you push it on.'],
      ['Don’t rush forward: each pawn move gives him something to hit. Support d4 and e4, castle, then decide.', 'Trade his fianchettoed bishop and the holes round his king appear.'],
      ['When he strikes with …c5 or …d5, choose between advancing and holding by looking at your pieces, not your pawns.', 'A calm set-up with c3 takes the point out of his big bishop.'],
    ],
    taste: { quiet: 0.5, space: -0.5, tricks: 0.4, solid: 0.3 },
    book: { white: ['Réti Opening', "King's Indian Attack", 'Nimzo-Larsen Attack', 'English Opening', 'Zukertort'], e4: ['Alekhine Defense', 'Modern Defense', 'Pirc Defense'], d4: ['Grünfeld Defense', "Queen's Indian Defense", 'Modern Defense', "King's Indian Defense"] },
    traps: 0.2,
    game: 'reti',
    says: { hello: 'The centre? Take it, take it. I insist.', gotcha: 'Big centre. Big target.', ouch: 'You didn’t overreach. How unusual.', win: 'Now you see it, now you don’t.', lose: 'You held it together. Bravo.' },
  },
  {
    id: 'wolf',
    name: 'Greta',
    face: '🐺',
    title: 'The grinder',
    about: 'Wins with nothing. A slightly better pawn, a slightly better king, and all evening.',
    teaches: ['rookend', 'convert', 'zugzwang', 'plan'],
    beat: [
      ['Stay awake: she never threatens much, but she never stops. Check each move for loose pieces.', 'In a quiet position improve your pieces too. Waiting is what loses.'],
      ['Hold small weaknesses early, while it is cheap: one pawn move now saves twenty moves of defence.', 'Look for activity. An active position a pawn down is easier than a passive equal one.'],
      ['Know which endgames are drawn, and head for them on purpose: rook endings, opposite bishops, all pawns on one side.', 'Change the character of the game when nothing happens: grinders hate a mess.'],
    ],
    taste: { trade: 0.4, solid: 0.9, quiet: 0.7, sacrifice: -0.6 },
    book: { white: ['Ruy Lopez: Closed', 'Ruy Lopez', 'Italian Game: Giuoco Pianissimo', 'Catalan Opening', "Queen's Gambit Declined"], e4: ['Ruy Lopez: Berlin', 'Caro-Kann Defense', "King's Knight Opening", 'French Defense'], d4: ["Queen's Gambit Declined", 'Slav Defense', 'Nimzo-Indian Defense'] },
    traps: 0.1,
    game: 'capablanca',
    says: { hello: 'I have the whole evening. You?', gotcha: 'A small thing. I like small things.', ouch: 'Hm. Nothing to chew on.', win: 'Drop by drop.', lose: 'You didn’t give me anything. Not even a crumb.' },
  },
  {
    id: 'lion',
    name: 'Leo',
    face: '🦁',
    title: 'The all-rounder',
    about: 'Attacks when it is right to attack, waits when it is right to wait. You can’t prepare for him.',
    teaches: ['plan', 'prophylaxis', 'quiet', 'activity'],
    beat: [
      ['Play good moves and ask your three questions. That is all anyone can do.', 'Keep your king safe before you look for more.'],
      ['Choose positions you know: your openings, your structures.', 'Every critical moment deserves your time: after a trade, after a pawn break, before a sacrifice.'],
      ['Against an equal, the better decision at two or three moments wins. Find those moments, and move fast in between.', 'Set him problems. Even strong players go wrong when every move has a question in it.'],
    ],
    taste: { attack: 0.4, space: 0.3, tricks: 0.3 },
    book: { white: ['Ruy Lopez', "Queen's Gambit", 'English Opening', 'Italian Game', 'Catalan Opening'], e4: ['Sicilian Defense', "King's Knight Opening", 'Caro-Kann Defense', 'Ruy Lopez'], d4: ['Nimzo-Indian Defense', "Queen's Gambit Declined", "King's Indian Defense", 'Slav Defense'] },
    traps: 0.35,
    game: 'kasparov',
    says: { hello: 'Let’s have a proper game.', gotcha: 'A mistake like that I don’t forgive.', ouch: 'A fine move. I mean it.', win: 'Well fought.', lose: 'Today the better player won. That was you.' },
  },
  {
    id: 'owl',
    name: 'Professor Hoot',
    face: '🦉',
    title: 'Your teacher',
    about: 'He has watched every one of your games. Now he sits down on the other side of the board.',
    teaches: ['prophylaxis', 'convert', 'quiet', 'plan'],
    beat: [
      ['The Professor makes no presents. Aim for a position you understand, and hold it as long as you can.', 'Each game against him, try to last five moves longer.'],
      ['Play for solid, clear positions. Complications are where he sees more than you.', 'Afterwards, look at the first moment where the game turned: that is your next lesson.'],
      ['Trust your calculation at the critical moment, and check it twice. Then play it.', 'A draw against him is a master’s result.'],
    ],
    taste: {},
    book: { white: ['Ruy Lopez', "Queen's Gambit", 'Catalan Opening', 'Italian Game', 'English Opening', 'Nimzo-Indian Defense'], e4: ['Sicilian Defense: Najdorf', 'Ruy Lopez', 'Caro-Kann Defense', 'Ruy Lopez: Berlin', "King's Knight Opening"], d4: ['Nimzo-Indian Defense', "Queen's Gambit Declined", 'Slav Defense', 'Grünfeld Defense'] },
    traps: 0.25,
    game: 'kasparov',
    says: { hello: 'So. You have come a long way. Show me.', gotcha: 'We talked about this one.', ouch: 'I taught you that, didn’t I?', win: 'One more lesson for both of us.', lose: 'This is the best day of a teacher’s life.' },
  },
];

const BY_ID = new Map(STYLES.map((s) => [s.id, s]));
export const styleOf = (id: StyleId): Style => BY_ID.get(id)!;
export const isStyle = (id: unknown): id is StyleId => BY_ID.has(id as StyleId);

/** The strengths an opponent can play at. The top one is far beyond any person. */
export const STRENGTH_MIN = 400;
export const STRENGTH_MAX = 2800;
