import type { StageN, SkillId } from './skills.js';
import type { Side } from './rules.js';

/**
 * Opening traps the computer sets for the player, so they fall in once here and never again
 * anywhere else. Each line runs up to the moment of choice, with the player to move. Every one is
 * checked by the engine (tests/chess.content.test.ts): the bait really loses, the answer really holds.
 */
export interface Trap {
  id: string;
  name: string;
  stage: StageN;
  /** Who sets it (the computer's colour). */
  by: Side;
  line: string;
  /** The natural moves that lose, each with what follows. */
  bait: readonly { move: string; then: string; why: string }[];
  /** Good answers, the best to learn first. */
  answer: readonly string[];
  /** For whoever sees it for the first time: something to think about, without giving it away. */
  warn: string;
  /** What to remember. */
  learn: string;
  skills: readonly SkillId[];
}

export const TRAPS: readonly Trap[] = [
  {
    id: 'scholar', name: 'Scholar’s mate', stage: 1, by: 'w',
    line: 'e4 e5 Qh5 Nc6 Bc4',
    bait: [
      { move: 'Nf6', then: 'Qxf7#', why: 'The queen takes on f7, guarded by the bishop on c4, and it is mate.' },
      { move: 'd6', then: 'Qxf7#', why: 'f7 is hit by the queen and the bishop, and only your king guards it: mate.' },
    ],
    answer: ['g6', 'Qe7', 'Qf6'],
    warn: 'Queen and bishop look at the same square. Which one is it, and who guards it?',
    learn: 'Two attackers on f7 and one guard, the king: guard it at once. …g6 also chases the queen, and then …Nf6 comes with a gain of time.',
    skills: ['f7', 'threats', 'queenout'],
  },
  {
    id: 'damiano', name: 'The Damiano mistake', stage: 1, by: 'w',
    line: 'e4 e5 Nf3',
    bait: [{ move: 'f6', then: 'Nxe5 fxe5 Qh5+ Ke7 Qxe5+ Kf7 Bc4+', why: 'White takes on e5 anyway: after fxe5 the queen comes to h5 with check and your king is hunted through the middle.' }],
    answer: ['Nc6', 'd6', 'Nf6'],
    warn: 'Your e5 pawn is attacked. Guard it with a move that helps you, and leave the pawns near your king alone.',
    learn: 'Never guard e5 with the f-pawn. …Nc6 guards it and develops a piece.',
    skills: ['kingsafety', 'develop'],
  },
  {
    id: 'legal', name: 'Légal’s mate', stage: 1, by: 'w',
    line: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5',
    bait: [{ move: 'Bxd1', then: 'Bxf7+ Ke7 Nd5#', why: 'The queen was the bait: bishop takes f7 check, and the knight mates from d5.' }],
    answer: ['dxe5', 'Be6'],
    warn: 'White has just given you the queen. Has White made a mistake? Look at every check White has after you take her.',
    learn: 'A pinned knight can still move if what follows is mate. When someone gives you a queen, look at their checks first.',
    skills: ['discovered', 'threats', 'pin'],
  },
  {
    id: 'shilling', name: 'The Blackburne trap', stage: 1, by: 'b',
    line: 'e4 e5 Nf3 Nc6 Bc4 Nd4',
    bait: [{ move: 'Nxe5', then: 'Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#', why: 'The queen hits the knight and g2 at once, and it can end in a smothered mate.' }],
    answer: ['Nxd4', 'O-O', 'c3'],
    warn: 'The pawn on e5 looks free. What would the black queen like to do about it?',
    learn: 'A knight that comes out twice instead of guarding a pawn wants something. Trade it or simply castle, and you are better.',
    skills: ['grab', 'smothered'],
  },
  {
    id: 'petrov', name: 'The copycat’s mistake', stage: 1, by: 'w',
    line: 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2',
    bait: [{ move: 'Nf6', then: 'Nc6+ Be7 Nxd8', why: 'Your knight was the only thing between the white queen and your king. Now the knight on e5 steps aside with check, and takes your queen.' }],
    answer: ['Qe7', 'd5'],
    warn: 'You copied White, and now your knight is attacked. Before it runs: what stands behind it on the e-file?',
    learn: 'On an open file with your king at the end of it, no piece just walks away: …Qe7 or …d5. Easier still: play …d6 first, and take on e4 when the white knight has gone back.',
    skills: ['discovered', 'theory'],
  },
  {
    id: 'englund', name: 'The Englund trap', stage: 1, by: 'b',
    line: 'd4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2',
    bait: [{ move: 'Bc3', then: 'Bb4 Qd2 Bxc3 Qxc3 Qc1#', why: 'The bishop on c3 gets pinned, everything is traded there, and the queen mates on c1.' }],
    answer: ['Nc3'],
    warn: 'The queen attacks your rook. If you put something in between, can it be pinned?',
    learn: 'Block with the knight, not the bishop: Nc3, and it is her queen that is in trouble.',
    skills: ['pin', 'queenout', 'backrank'],
  },
  {
    id: 'fried', name: 'The fried liver attack', stage: 2, by: 'w',
    line: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5',
    bait: [{ move: 'Nxd5', then: 'Nxf7 Kxf7 Qf3+ Ke6 Nc3', why: 'The knight takes on f7. Your king has to come out to guard your own knight, and gets attacked from all sides.' }],
    answer: ['Na5', 'b5'],
    warn: 'Taking back looks natural. But the knight on g5 and the bishop on c4 still look at the same square.',
    learn: 'Chase the bishop with …Na5 first. A pawn less, but you develop with threats.',
    skills: ['f7', 'theory', 'sacrifice'],
  },
  {
    id: 'budapest', name: 'The Budapest smothered mate', stage: 2, by: 'b',
    line: 'd4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7 a3 Ngxe5',
    bait: [{ move: 'axb4', then: 'Nd3#', why: 'Your e-pawn is pinned to the king by the queen on e7, so nobody can take the knight on d3: mate.' }],
    answer: ['Nxe5', 'e3'],
    warn: 'The bishop on b4 is hanging. What does the queen on e7 look at, right through the e-file?',
    learn: 'Look where your king can go before you take something. Shut in by its own pieces, one knight check is enough.',
    skills: ['smothered', 'pin', 'threats'],
  },
  {
    id: 'elephant', name: 'The elephant trap', stage: 2, by: 'b',
    line: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5',
    bait: [{ move: 'Nxd5', then: 'Nxd5 Bxd8 Bb4+ Qd2 Bxd2+ Kxd2 Kxd8', why: 'The knight wasn’t really pinned: Black gives the queen, checks on b4, and gets her back with a piece on top.' }],
    answer: ['e3', 'Nf3'],
    warn: 'The knight on f6 is pinned to the queen, so d5 looks free. What if it moves anyway?',
    learn: 'A pin against the queen can break. Before you rely on one, look at the checks your opponent would have.',
    skills: ['pin', 'between', 'grab'],
  },
  {
    id: 'lasker', name: 'The Lasker trap', stage: 2, by: 'b',
    line: 'd4 d5 c4 e5 dxe5 d4',
    bait: [{ move: 'e3', then: 'Bb4+ Bd2 dxe3 Bxb4 exf2+ Ke2 fxg1=N+', why: 'The pawn eats its way to g1 and becomes a knight, with check: a queen would lose, a knight wins.' }],
    answer: ['Nf3', 'g3'],
    warn: 'The pawn on d4 is annoying. Is this the moment to attack it, with your king still in the middle?',
    learn: 'Against the Albin, develop with Nf3. The d4 pawn runs nowhere, and your extra pawn stays.',
    skills: ['promotion', 'between', 'theory'],
  },
  {
    id: 'carosmother', name: 'The Caro-Kann knight mate', stage: 2, by: 'w',
    line: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2',
    bait: [{ move: 'Ngf6', then: 'Nd6#', why: 'Your e-pawn is pinned by the queen on e2, so it can’t take on d6. Your own pieces shut the king in: mate.' }],
    answer: ['Ndf6', 'e6'],
    warn: 'A strange square for the queen: she stands in the way of her own bishop. What does she see on the e-file?',
    learn: 'When a queen goes to e2 or e7 early, your e-pawn may be pinned. Check the knight’s jump to d6 (or d3).',
    skills: ['smothered', 'pin', 'threats'],
  },
  {
    id: 'stafford', name: 'The Stafford trap', stage: 2, by: 'b',
    line: 'e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5',
    bait: [{ move: 'Bg5', then: 'Nxe4 Bxd8 Bxf2+ Ke2 Bg4#', why: 'The knight takes on e4, and if you grab the queen, two bishops and a knight mate your king in the middle.' }],
    answer: ['Be2', 'c3'],
    warn: 'You are a pawn up, and pinning the knight looks strong. Look at f2 first.',
    learn: 'A pawn up against open lines: Be2, castle, and only then attack. The Stafford lives from moves like Bg5.',
    skills: ['f7', 'pin', 'develop'],
  },
  {
    id: 'fishing', name: 'The fishing pole', stage: 2, by: 'b',
    line: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Ng4 h3 h5',
    bait: [{ move: 'hxg4', then: 'hxg4 Ne1 Qh4 f3 g3', why: 'Taking the knight opens the h-file for Black’s rook, the queen lands on h4, and there is no way to stop mate on h1.' }],
    answer: ['d4', 'Nc3', 'c3', 'd3', 'Re1'],
    warn: 'Black leaves the knight there to be taken. What opens up if you take it?',
    learn: 'Don’t open a file against your own king for a piece. Strike in the centre with d4 instead.',
    skills: ['kingsafety', 'kingattack', 'files'],
  },
  {
    id: 'milner', name: 'The Milner-Barry pawn', stage: 2, by: 'w',
    line: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4',
    bait: [{ move: 'Nxd4', then: 'Nxd4 Qxd4 Bb5+', why: 'The bishop steps aside with check, and the queen on d1 takes yours on d4.' }],
    answer: ['Bd7'],
    warn: 'd4 is attacked twice and guarded once, it seems. Who stands behind the bishop on d3?',
    learn: 'Play …Bd7 first: then there is no check on b5, and d4 is really hanging.',
    skills: ['discovered', 'grab', 'theory'],
  },
  {
    id: 'morra', name: 'The Morra bishop shot', stage: 2, by: 'w',
    line: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 d6 Bc4 Nf6 e5',
    bait: [{ move: 'dxe5', then: 'Bxf7+ Kxf7 Qxd8', why: 'Taking opened the d-file: the bishop pulls your king away from the queen, and she is lost.' }],
    answer: ['d5', 'Nfd7'],
    warn: 'Two queens face each other on a file with one pawn in between. What if that pawn goes?',
    learn: 'With both queens on one file, look at every check that could pull the king away from yours.',
    skills: ['deflection', 'f7'],
  },
  {
    id: 'icbm', name: 'The Tennison rocket', stage: 2, by: 'w',
    line: 'e4 d5 Nf3 dxe4 Ng5 Nf6 d3 exd3 Bxd3',
    bait: [{ move: 'h6', then: 'Nxf7 Kxf7 Bg6+', why: 'The knight pulls your king to f7, the bishop checks from g6, and behind it your queen hangs on d8.' }],
    answer: ['Nc6', 'e6', 'Bd7'],
    warn: 'You would like to chase the knight away. What would it take on its way out?',
    learn: 'Before you chase a piece, look at where it may go with force. Here f7 is a square too weak to invite it.',
    skills: ['discovered', 'f7', 'decoy'],
  },
  {
    id: 'dutch', name: 'The locked-in bishop', stage: 2, by: 'w',
    line: 'd4 f5 Bg5 h6 Bh4 g5 Bg3',
    bait: [{ move: 'f4', then: 'e3 fxg3 Qh5#', why: 'You were trapping the bishop, but the diagonal from h5 to your king is wide open: mate.' }],
    answer: ['Nf6', 'Bg7', 'd6'],
    warn: 'You can trap the bishop with one more pawn move. What do all these pawn moves do to your own king?',
    learn: 'Three pawn moves in front of the king open the road to e8. Develop before you hunt.',
    skills: ['kingsafety', 'mate1', 'trapped'],
  },
  {
    id: 'vienna', name: 'The Vienna push', stage: 2, by: 'w',
    line: 'e4 e5 Nc3 Nf6 f4',
    bait: [{ move: 'exf4', then: 'e5 Ng8 Nf3', why: 'The pawn chases your knight, and the only good square is where it came from: you have lost two moves.' }],
    answer: ['d5'],
    warn: 'A free pawn on f4. What does White’s e-pawn do next, and where does your knight go?',
    learn: 'Against a gambit on the wing, hit back in the centre: …d5.',
    skills: ['center', 'grab', 'theory'],
  },
  {
    id: 'noah', name: 'Noah’s ark', stage: 3, by: 'b',
    line: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4',
    bait: [{ move: 'Qxd4', then: 'c5 Qd5 Be6 Qc6+ Bd7 Qd5 c4', why: 'The pawns win time on your queen and then shut the bishop in on b3.' }],
    answer: ['c3', 'Bd5'],
    warn: 'You can take back on d4 with the queen. Which of your pieces has the fewest squares?',
    learn: 'A bishop on b3 against pawns on a6, b5 and c5 is short of air. Play c3 and give it c2.',
    skills: ['trapped', 'theory'],
  },
  {
    id: 'siberian', name: 'The Siberian trap', stage: 3, by: 'b',
    line: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4',
    bait: [{ move: 'h3', then: 'Nd4 Nxd4 Qh2#', why: 'The other knight jumps to d4: it hits your queen and the guard of h2 at once. Take it, and it is mate.' }],
    answer: ['Nb5', 'g3', 'Rd1'],
    warn: 'You want to chase the knight. What does the queen on c7 look at, and who guards it?',
    learn: 'One piece guards the mating square, your knight on f3. Before chasing anything, ask what could remove it.',
    skills: ['defender', 'mate1', 'threats'],
  },
  {
    id: 'rubinstein', name: 'The Rubinstein trap', stage: 3, by: 'w',
    line: 'd4 d5 Nf3 Nf6 c4 e6 Bg5 Nbd7 e3 Be7 Nc3 O-O Rc1 Re8 Qc2 a6 cxd5 exd5 Bd3 c6 O-O Ne4 Bf4',
    bait: [{ move: 'f5', then: 'Nxd5 cxd5 Bc7', why: 'The knight opens the c-file, and the bishop traps your queen on d8 among her own pieces.' }],
    answer: ['Ndf6'],
    warn: 'Your knight on e4 wants support. Where could your queen go if she were attacked right now?',
    learn: 'A queen with no squares is a target. Look at the diagonal to c7 whenever she still stands on d8, and guard the knight with a piece: …Ndf6.',
    skills: ['trapped', 'clearance'],
  },
  {
    id: 'greco', name: 'Greco’s greedy bishop', stage: 3, by: 'w',
    line: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Nxc3 bxc3 Bxc3 Ba3',
    bait: [
      { move: 'Bxa1', then: 'Re1+ Ne7 Bxe7', why: 'A rook, but your king pays for it: rook e1 check, everything piles up on e7, and he never gets out of the middle.' },
      { move: 'd6', then: 'Rc1 Ba5 Qa4', why: 'It shuts one bishop out, but the c-file is open: the rook chases your bishop, and the queen on a4 attacks everything at once.' },
    ],
    answer: ['d5'],
    warn: 'There is a rook to take. But the bishop on a3 holds your king in the middle: what does White do with the time you spend?',
    learn: 'With the lines open and your king in the middle, close them: …d5 shuts out the bishop on c4 and lets your pieces out.',
    skills: ['grab', 'castle', 'develop'],
  },
  {
    id: 'qga', name: 'Holding on to c4', stage: 3, by: 'w',
    line: 'd4 d5 c4 dxc4 e3 b5 a4 c6 axb5',
    bait: [{ move: 'cxb5', then: 'Qf3 Nc6 Qxc6+ Bd7', why: 'The queen on f3 looks through to a8: the rook has nowhere to go, and the best you can do is give up a knight for it.' }],
    answer: ['e6', 'Nf6'],
    warn: 'You can take back and keep the extra pawn. What then stands open, on the long diagonal?',
    learn: 'In the Queen’s Gambit Accepted, let the c4 pawn go and develop. It was only borrowed.',
    skills: ['grab', 'skewer', 'theory'],
  },
  {
    id: 'smithsozin', name: 'The Magnus Smith trap', stage: 3, by: 'w',
    line: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bc4 g6 Nxc6 bxc6 e5',
    bait: [{ move: 'dxe5', then: 'Bxf7+ Kxf7 Qxd8', why: 'The d-file opens, the bishop pulls your king away, and your queen falls.' }],
    answer: ['Ng4', 'Nd7'],
    warn: 'The pawn on e5 attacks your knight, and you can take it. What stood between the two queens?',
    learn: 'Queens facing each other, a bishop aiming at f7: never open the d-file yourself.',
    skills: ['deflection', 'f7', 'theory'],
  },
  {
    id: 'monticelli', name: 'The Monticelli trap', stage: 4, by: 'w',
    line: 'd4 Nf6 c4 e6 Nf3 Bb4+ Bd2 Bxd2+ Qxd2 b6 g3 Bb7 Bg2 O-O Nc3 Ne4 Qc2 Nxc3 Ng5',
    bait: [
      { move: 'Bxg2', then: 'Qxh7#', why: 'You took the bishop, and White’s queen mates on h7.' },
    ],
    answer: ['Ne4'],
    warn: 'White left the knight on c3 standing and jumped to g5. Count White’s threats: there is more than one.',
    learn: 'One move, two threats: mate on h7 and the bishop on b7. Look for the answer that meets both: …Ne4.',
    skills: ['discovered', 'threats', 'between'],
  },
  {
    id: 'halosar', name: 'The Halosar trap', stage: 4, by: 'w',
    line: 'd4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Qxf3 Qxd4 Be3 Qb4 O-O-O',
    bait: [{ move: 'Bg4', then: 'Nb5 Bxf3 Nxc7#', why: 'You attack the queen and the rook, and White doesn’t care: the knight comes to b5 and mates on c7.' }],
    answer: ['c6', 'e6'],
    warn: 'You could attack queen and rook at once. Look at White’s fastest check first, two moves deep.',
    learn: 'Two pawns up with your king in the middle: every move has to be about safety. …c6 takes b5 away.',
    skills: ['threats', 'develop', 'grab'],
  },
  {
    id: 'slavqueen', name: 'The Slav queen raid', stage: 4, by: 'w',
    line: 'd4 d5 c4 c6 Nf3 Bf5 cxd5 cxd5 Qb3',
    bait: [{ move: 'b6', then: 'e4 dxe4 Ne5', why: 'A pawn in the centre opens the diagonals, and the knight on e5 joins the queen against f7.' }],
    answer: ['Qb6', 'Qc7', 'Nc6', 'Qc8'],
    warn: 'Your bishop has left b7 behind. If you guard it with a pawn, what else gets weak?',
    learn: 'When the bishop goes out early, b7 needs a plan. Offer the queen trade with …Qb6.',
    skills: ['f7', 'center', 'theory'],
  },
];

export const trapOf = (id: string): Trap | undefined => TRAPS.find((t) => t.id === id);
