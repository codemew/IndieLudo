/**
 * Everything the chess teacher can teach, one skill at a time. A player's progress is kept per
 * skill: each time it comes up in a game or an exercise and they handle it or miss it. The teacher
 * talks about what isn't learned yet, and moves on to deeper tips once it is.
 */
export type SkillGroup = 'safety' | 'tactics' | 'mates' | 'opening' | 'strategy' | 'endgame';

export type SkillId =
  | 'hanging' | 'threats' | 'count'
  | 'fork' | 'pin' | 'skewer' | 'discovered' | 'defender' | 'trapped' | 'deflection' | 'decoy' | 'between' | 'promotion' | 'quiet' | 'clearance'
  | 'mate1' | 'mate2' | 'mate3' | 'backrank' | 'smothered' | 'kingattack' | 'sacrifice'
  | 'develop' | 'center' | 'castle' | 'queenout' | 'f7' | 'repeat' | 'grab' | 'theory'
  | 'kingsafety' | 'trades' | 'pawns' | 'outpost' | 'files' | 'bishops' | 'activity' | 'space' | 'prophylaxis' | 'plan'
  | 'basicmates' | 'kingend' | 'opposition' | 'passed' | 'rookend' | 'convert' | 'zugzwang';

export interface Skill {
  id: SkillId;
  group: SkillGroup;
  /** From which stage on it is taught (STAGES). */
  stage: 1 | 2 | 3 | 4 | 5;
  name: string;
  icon: string;
  /** What it is, in one line. */
  what: string;
}

/** The road from the first move to mastery. `from`: about the rating where it starts. */
export const STAGES = [
  { n: 1, name: 'First steps', icon: '🌱', from: 0, goal: 'Keep your pieces safe, take what is free, and mate with a queen' },
  { n: 2, name: 'Tactics', icon: '⚔️', from: 800, goal: 'See forks, pins and mates before your opponent does' },
  { n: 3, name: 'Club player', icon: '🏰', from: 1200, goal: 'Know your openings and their traps, and play with a plan' },
  { n: 4, name: 'Strong player', icon: '🧠', from: 1600, goal: 'Understand pawn structures, weak squares and endgames' },
  { n: 5, name: 'Master class', icon: '👑', from: 2000, goal: 'Out-think anyone: prophylaxis, exchange sacrifices, technique' },
] as const;
export type StageN = 1 | 2 | 3 | 4 | 5;

export const stageOf = (rating: number): StageN => STAGES.findLast((s) => rating >= s.from)!.n;

export const GROUP_NAME: Record<SkillGroup, string> = { safety: 'Safety', tactics: 'Tactics', mates: 'Checkmates', opening: 'Openings', strategy: 'Strategy', endgame: 'Endgames' };

export const SKILLS: readonly Skill[] = [
  { id: 'hanging', group: 'safety', stage: 1, name: 'Loose pieces', icon: '🎁', what: 'Every piece of yours has a guard, and what your opponent leaves unguarded is yours.' },
  { id: 'threats', group: 'safety', stage: 1, name: 'Seeing threats', icon: '👁️', what: 'After every move of your opponent: what does it want?' },
  { id: 'count', group: 'safety', stage: 1, name: 'Counting trades', icon: '🧮', what: 'Attackers against defenders, and what each of them is worth.' },
  { id: 'mate1', group: 'mates', stage: 1, name: 'Mate in one', icon: '🎯', what: 'Look at every check: one of them may end the game.' },
  { id: 'develop', group: 'opening', stage: 1, name: 'Developing', icon: '🚀', what: 'Knights and bishops out first, a new piece with every move.' },
  { id: 'center', group: 'opening', stage: 1, name: 'The centre', icon: '🎪', what: 'Whoever holds e4, d4, e5 and d5 has room to play.' },
  { id: 'castle', group: 'opening', stage: 1, name: 'Castling', icon: '🏰', what: 'The king to safety, and a rook into the game, in one move.' },
  { id: 'queenout', group: 'opening', stage: 1, name: 'The early queen', icon: '👸', what: 'A queen that comes out too soon gets chased, and you lose time.' },
  { id: 'f7', group: 'opening', stage: 1, name: 'The f7 square', icon: '🔥', what: 'Beside the king, guarded by the king alone: the weakest point at the start.' },
  { id: 'repeat', group: 'opening', stage: 1, name: 'One move per piece', icon: '🔁', what: 'Moving the same piece again and again leaves the others asleep.' },
  { id: 'fork', group: 'tactics', stage: 2, name: 'Fork', icon: '🍴', what: 'One piece attacks two at once.' },
  { id: 'pin', group: 'tactics', stage: 2, name: 'Pin', icon: '📌', what: 'A piece that can’t move because of what stands behind it.' },
  { id: 'skewer', group: 'tactics', stage: 2, name: 'Skewer', icon: '🍢', what: 'The dear piece in front has to move, and the one behind it falls.' },
  { id: 'discovered', group: 'tactics', stage: 2, name: 'Discovered attack', icon: '🎭', what: 'One piece steps aside and another one behind it strikes.' },
  { id: 'defender', group: 'tactics', stage: 2, name: 'Removing the guard', icon: '💂', what: 'Take the piece that protects, then what it protected.' },
  { id: 'trapped', group: 'tactics', stage: 2, name: 'Trapped piece', icon: '🪤', what: 'Attacked, and nowhere to go.' },
  { id: 'promotion', group: 'tactics', stage: 2, name: 'Promotion', icon: '👑', what: 'A pawn near the end of the board is worth more than a piece.' },
  { id: 'mate2', group: 'mates', stage: 2, name: 'Mate in two', icon: '🏹', what: 'A forcing move first, then the mate.' },
  { id: 'backrank', group: 'mates', stage: 2, name: 'Back-rank mate', icon: '🧱', what: 'A king shut in by its own pawns, and a rook or queen on the last rank.' },
  { id: 'kingsafety', group: 'strategy', stage: 2, name: 'King safety', icon: '🛡️', what: 'The pawns in front of your king are its walls: move them only for a good reason.' },
  { id: 'trades', group: 'strategy', stage: 2, name: 'When to trade', icon: '🤝', what: 'Ahead: trade pieces. Behind: keep them. Cramped: trade one.' },
  { id: 'grab', group: 'opening', stage: 2, name: 'Greedy pawns', icon: '🍯', what: 'A free pawn in the opening often costs more than it is worth.' },
  { id: 'basicmates', group: 'endgame', stage: 2, name: 'Basic mates', icon: '🔧', what: 'Queen or rook against a bare king: you must win this in your sleep.' },
  { id: 'kingend', group: 'endgame', stage: 2, name: 'The active king', icon: '🚶', what: 'With the queens gone the king is a fighter: bring it to the middle.' },
  { id: 'deflection', group: 'tactics', stage: 3, name: 'Deflection', icon: '🧲', what: 'Force a guard away from its post.' },
  { id: 'decoy', group: 'tactics', stage: 3, name: 'Decoy', icon: '🎣', what: 'Offer something on the very square where you want their king or queen.' },
  { id: 'between', group: 'tactics', stage: 3, name: 'In-between move', icon: '⏱️', what: 'Before you take back: is there something stronger first?' },
  { id: 'sacrifice', group: 'mates', stage: 3, name: 'Sacrifice', icon: '💥', what: 'Giving up a piece for something worth more: the king, time or a square.' },
  { id: 'mate3', group: 'mates', stage: 3, name: 'Longer mates', icon: '🔭', what: 'Three moves and more, check by check.' },
  { id: 'smothered', group: 'mates', stage: 3, name: 'Smothered mate', icon: '🐴', what: 'A knight mates a king shut in by its own pieces.' },
  { id: 'kingattack', group: 'mates', stage: 3, name: 'Attacking the king', icon: '🗡️', what: 'Bring more attackers than they have defenders, then break in.' },
  { id: 'theory', group: 'opening', stage: 3, name: 'Your openings', icon: '📖', what: 'A few openings you know well, with their ideas and traps.' },
  { id: 'pawns', group: 'strategy', stage: 3, name: 'Pawn structure', icon: '⛓️', what: 'Doubled, isolated and backward pawns can’t be repaired: they decide the plan.' },
  { id: 'outpost', group: 'strategy', stage: 3, name: 'Weak squares', icon: '🕳️', what: 'A square no pawn can guard any more is a home for your knight.' },
  { id: 'files', group: 'strategy', stage: 3, name: 'Open files', icon: '🛣️', what: 'Rooks need open files, and dream of the seventh rank.' },
  { id: 'bishops', group: 'strategy', stage: 3, name: 'Bishops', icon: '⛪', what: 'Good ones, bad ones, and what a pair of them can do.' },
  { id: 'activity', group: 'strategy', stage: 3, name: 'Your worst piece', icon: '🐌', what: 'No tactic to be seen? Improve the piece that does the least.' },
  { id: 'opposition', group: 'endgame', stage: 3, name: 'King and pawn', icon: '♟️', what: 'Opposition and key squares decide who gets a queen.' },
  { id: 'passed', group: 'endgame', stage: 3, name: 'Passed pawns', icon: '🏃', what: 'No pawn can stop it any more, so push it, with a rook behind.' },
  { id: 'convert', group: 'endgame', stage: 3, name: 'Winning won games', icon: '🏁', what: 'Ahead is not won yet: trade, stay safe, and leave no tricks.' },
  { id: 'quiet', group: 'tactics', stage: 4, name: 'Quiet moves', icon: '🤫', what: 'No check and no capture, and yet nothing helps against it.' },
  { id: 'clearance', group: 'tactics', stage: 4, name: 'Clearing the way', icon: '🧹', what: 'A piece leaves a line or a square, or cuts one off, so another can strike.' },
  { id: 'space', group: 'strategy', stage: 4, name: 'Space', icon: '🗺️', what: 'With more room your pieces change sides faster than theirs.' },
  { id: 'plan', group: 'strategy', stage: 4, name: 'Making a plan', icon: '🧭', what: 'The pawn structure tells you where to play, and a second weakness wins.' },
  { id: 'rookend', group: 'endgame', stage: 4, name: 'Rook endgames', icon: '🗼', what: 'Lucena wins, Philidor holds, and an active rook is worth a pawn.' },
  { id: 'zugzwang', group: 'endgame', stage: 4, name: 'Zugzwang', icon: '🧊', what: 'Any move makes it worse, and moving is a must.' },
  { id: 'prophylaxis', group: 'strategy', stage: 5, name: 'Prophylaxis', icon: '🔮', what: 'Stop their best idea first, then play your own.' },
];

/** The skills there are exercises for (content/chess/puzzles.csv); the others are learned in lessons and games. */
export const DRILLED: readonly SkillId[] = ['hanging', 'threats', 'count', 'f7', 'fork', 'pin', 'skewer', 'discovered', 'defender', 'trapped', 'deflection', 'decoy', 'between', 'promotion', 'quiet', 'clearance', 'mate1', 'mate2', 'mate3', 'backrank', 'smothered', 'kingattack', 'sacrifice', 'opposition', 'passed', 'rookend', 'zugzwang'];

const BY_ID = new Map(SKILLS.map((s) => [s.id, s]));
export const skillOf = (id: SkillId): Skill => BY_ID.get(id)!;
export const isSkill = (id: unknown): id is SkillId => BY_ID.has(id as SkillId);

/** Handled this often in a row, a skill counts as learned; missing it once puts it back on the list. */
export const LEARNED_STREAK = 3;
/** What comes up in nearly every game takes longer: three good moves don't show much. */
const OFTEN: readonly SkillId[] = ['threats', 'hanging', 'count', 'develop', 'center'];
export const streakFor = (id: SkillId): number => (OFTEN.includes(id) ? 8 : LEARNED_STREAK);
