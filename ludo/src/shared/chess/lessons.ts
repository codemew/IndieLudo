import { START_FEN, parseFen, playLine, type Pos } from './rules.js';
import type { SkillId, StageN } from './skills.js';

/**
 * The teacher's book: short lessons to be played rather than read. A position is a FEN, or a line
 * of moves from the start ("e4 e5 Nf3"). Every solution is checked by the engine
 * (tests/chess.content.test.ts).
 */
export type Step =
  /** Something to look at. `marks`: squares, `arrows`: "h5f7". */
  | { kind: 'show'; at: string; text: string; marks?: string; arrows?: string; flip?: true }
  /** The player finds the move; `line` goes on with the answers (played for them) and their next moves. */
  | { kind: 'find'; at: string; text: string; line: string; also?: readonly string[]; hint: string; why: string }
  | { kind: 'quiz'; at?: string; text: string; options: readonly string[]; right: number; why: string; marks?: string }
  /** Puzzles from real games, at the player's own level. */
  | { kind: 'puzzles'; skill: SkillId; count: number }
  /** Play it out against the computer. */
  | { kind: 'play'; at: string; goal: 'mate' | 'win' | 'draw'; text: string };

export interface Lesson {
  id: string;
  stage: StageN;
  title: string;
  icon: string;
  /** What you can do afterwards. */
  gives: string;
  skills: readonly SkillId[];
  steps: readonly Step[];
  /** A classic game to go with it (games.ts). */
  game?: string;
}

/** The position a step starts from. */
export const positionOf = (at: string): Pos => (at === 'start' ? parseFen(START_FEN) : at.includes('/') ? parseFen(at) : playLine(START_FEN, at).end);

const MORPHY = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7';
const ADAMS = 'e4 e5 Nf3 d6 d4 exd4 Qxd4 Nc6 Bb5 Bd7 Bxc6 Bxc6 Nc3 Nf6 O-O Be7 Nd5 Bxd5 exd5 O-O Bg5 c6 c4 cxd5 cxd5 Re8 Rfe1 a5 Re2 Rc8 Rae1 Qd7 Bxf6 Bxf6';
const CAPABLANCA = 'd4 e6 Nf3 f5 c4 Nf6 Bg5 Be7 Nc3 O-O e3 b6 Bd3 Bb7 O-O Qe8 Qe2 Ne4 Bxe7 Nxc3 bxc3 Qxe7 a4 Bxf3 Qxf3 Nc6 Rfb1 Rae8 Qh3 Rf6 f4 Na5 Qf3 d6 Re1 Qd7 e4 fxe4 Qxe4 g6 g3 Kf8 Kg2 Rf7 h4 d5 cxd5 exd5 Qxe8+ Qxe8 Rxe8+ Kxe8 h5 Rf6 hxg6 hxg6 Rh1 Kf8 Rh7 Rc6 g4 Nc4 g5 Ne3+ Kf3 Nf5 Bxf5 gxf5';

export const LESSONS: readonly Lesson[] = [
  // ---------- 1. First steps ----------
  {
    id: 'values', stage: 1, title: 'What the pieces are worth', icon: '⚖️', gives: 'You know at once whether a trade is good.', skills: ['count', 'hanging'],
    steps: [
      { kind: 'show', at: 'start', text: 'Count in pawns. A pawn is 1, a knight and a bishop 3 each, a rook 5, the queen 9. The king has no price: lose him and the game is over. These numbers aren’t the whole truth, but they are right nine times out of ten.' },
      { kind: 'find', at: '4k3/5p2/2r3b1/4N3/8/8/5PP1/4K3 w - - 0 1', text: 'Your knight attacks two pieces, and both are free. Take the right one.', line: 'Nxc6', hint: 'Which of the two costs more?', why: 'A rook is worth 5, the bishop 3. When you can choose, take the dearer one.' },
      { kind: 'find', at: '4k3/5ppp/4p3/3n4/8/8/1K3PPP/3R3b w - - 0 1', text: 'Your rook can take the knight or the bishop. Only one of them is free.', line: 'Rxh1', hint: 'Look at what guards each of them.', why: 'The knight on d5 is guarded by the pawn on e6: rook for knight would cost you two points. The bishop has no guard.' },
      { kind: 'quiz', text: 'Your bishop can take a knight, and then a pawn takes your bishop. What happened?', options: ['You won a piece', 'An even trade: 3 for 3', 'You lost a piece'], right: 1, why: 'Three for three. Whether you want it depends on the position, not on the numbers.' },
      { kind: 'quiz', text: 'A rook for a bishop and a pawn: who made the better deal?', options: ['Whoever got the rook', 'Whoever got the bishop and the pawn', 'Nobody, it is even'], right: 0, why: 'Five against four. This is called winning the exchange, less a pawn.' },
      { kind: 'puzzles', skill: 'hanging', count: 3 },
    ],
  },
  {
    id: 'loose', stage: 1, title: 'Nothing left alone', icon: '🎁', gives: 'You stop giving pieces away, and start taking presents.', skills: ['hanging'],
    steps: [
      { kind: 'show', at: 'e4 e5 Nf3 d6 Bc4 Bg4 h3 Nc6', text: 'Most games between new players are decided by one thing: a piece stands where it can be taken, and nobody guards it. Look at the bishop on g4. A pawn attacks it, and Black forgot about it.', marks: 'g4', arrows: 'h3g4' },
      { kind: 'find', at: 'e4 e5 Nf3 d6 Bc4 Bg4 h3 Nc6', text: 'So take it.', line: 'hxg4', hint: 'The pawn on h3 does the work.', why: 'A bishop for nothing. You will win most games just by seeing these.' },
      { kind: 'find', at: 'e4 e5 Nf3 Nc6 Bb5 a6 d3', text: 'You are Black, and White has just played d3. What did White forget?', line: 'axb5', hint: 'Which white piece is attacked by a pawn?', why: 'The bishop on b5 was attacked. White should have moved it away or taken on c6.' },
      { kind: 'find', at: 'e4 e5 Nf3', text: 'White’s knight attacks your pawn on e5. Guard it, and bring out a piece while you are at it.', line: 'Nc6', also: ['d6', 'Nf6'], hint: 'A knight move does both.', why: 'Guarding and developing in one move: that is how good moves look.' },
      { kind: 'quiz', text: 'Before every move of yours you ask one question about the square your piece goes to. Which?', options: ['Is it a pretty square?', 'Can it be taken there, and would I mind?', 'Is it far forward enough?'], right: 1, why: 'Ask it for a week, every single move, and it becomes a habit for life.' },
      { kind: 'puzzles', skill: 'hanging', count: 4 },
    ],
  },
  {
    id: 'threats', stage: 1, title: 'What does your opponent want?', icon: '👁️', gives: 'No more nasty surprises.', skills: ['threats', 'f7'],
    steps: [
      { kind: 'show', at: 'e4 e5 Qh5', text: 'White’s queen came out. Before you think of your own plans, ask: what does she want? She attacks e5, and she looks at f7 next to your king. That is two things.', marks: 'e5 f7', arrows: 'h5e5 h5f7', flip: true },
      { kind: 'find', at: 'e4 e5 Qh5', text: 'You are Black. e5 is in danger. Guard it and develop.', line: 'Nc6', also: ['d6', 'Qe7', 'Nf6'], hint: 'The same good move as always.', why: 'e5 is safe, and a piece is out.' },
      { kind: 'find', at: 'e4 e5 Qh5 Nc6 Bc4', text: 'Now the bishop has come too. What is the threat, and how do you stop it?', line: 'g6', also: ['Qe7', 'Qf6'], hint: 'Queen and bishop both look at f7. Your king alone can’t hold it.', why: 'Mate on f7 was the threat. …g6 shuts the queen’s way and attacks her too.' },
      { kind: 'find', at: '6k1/5ppp/8/8/8/1R6/r4PPP/6K1 w - - 0 1', text: 'Black’s rook wants to come to a1 and mate you. Do you have to defend?', line: 'Rb8#', hint: 'Look at your own checks first.', why: 'It was your move, and you were faster. A threat only counts if they get to carry it out.' },
      { kind: 'quiz', text: 'Your opponent moves. What is your first thought?', options: ['My plan', 'What does this move attack, and what comes next?', 'How much time do I have?'], right: 1, why: 'Every move, even the boring ones. Most blunders are answers to a question nobody asked.' },
      { kind: 'puzzles', skill: 'mate1', count: 2 },
    ],
  },
  {
    id: 'count', stage: 1, title: 'Counting a fight', icon: '🧮', gives: 'You know before the first capture how a series of trades ends.', skills: ['count'],
    steps: [
      { kind: 'show', at: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7', text: 'Everybody looks at d5. White has two attackers: the pawn on c4 and the knight on c3. Black has three guards: the pawn on e6, the knight and the queen. More guards than attackers: it holds.', marks: 'd5', arrows: 'c4d5 c3d5 e6d5 f6d5 d8d5' },
      { kind: 'find', at: '3qk3/5ppp/2p2n2/3p4/4P3/2N5/3R1PPP/3QK3 w - - 0 1', text: 'You have four attackers on d5, Black has three guards: enough for you. But which piece takes first?', line: 'exd5', hint: 'The cheapest goes first.', why: 'Start with the pawn. If they take back, you have only spent a pawn, and the others are still waiting.' },
      { kind: 'quiz', text: 'Two attackers, two guards, all worth the same. Can you win the pawn?', options: ['Yes', 'No, you need one attacker more than they have guards'], right: 1, why: 'You take, they take, you take, they take: at the end they stand there.' },
      { kind: 'quiz', text: 'A rook of yours can take a knight that a pawn guards. Good idea?', options: ['Yes, a knight is a knight', 'No: five for three'], right: 1, why: 'Count what you give as well as what you get.' },
      { kind: 'puzzles', skill: 'hanging', count: 3 },
    ],
  },
  {
    id: 'mateone', stage: 1, title: 'Checkmate in one', icon: '🎯', gives: 'You see the end of the game when it is there.', skills: ['mate1'],
    steps: [
      { kind: 'show', at: '7k/6Q1/5K2/8/8/8/8/8 b - - 0 1', text: 'Checkmate has three parts. The king is attacked. He can’t step away. And nobody can take the attacker or stand in between. Here the queen is right next to the king, and he can’t take her because your king guards her.', marks: 'g7' },
      { kind: 'find', at: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', text: 'Black’s king hides behind his pawns. Use that.', line: 'Rd8#', hint: 'His own pawns block his way out.', why: 'The back-rank mate. You will see it hundreds of times, from both sides.' },
      { kind: 'find', at: '7k/R7/8/8/8/8/1R6/4K3 w - - 0 1', text: 'One rook has shut the king in. The other one gives the check.', line: 'Rb8#', hint: 'The rook on a7 guards the whole seventh rank.', why: 'Two rooks like the rungs of a ladder.' },
      { kind: 'find', at: '6k1/8/6K1/8/8/8/8/3Q4 w - - 0 1', text: 'Your king stands opposite his. Finish it.', line: 'Qd8#', hint: 'Which squares does your king take away?', why: 'Your king guards f7, g7 and h7, the queen the whole last rank.' },
      { kind: 'find', at: 'e4 e5 Qh5 Nc6 Bc4 Nf6', text: 'Black attacked your queen and forgot something. Do you see it?', line: 'Qxf7#', hint: 'Two of your pieces look at the same square.', why: 'Scholar’s mate. It works once against everybody. Now nobody can do it to you.' },
      { kind: 'puzzles', skill: 'mate1', count: 5 },
    ],
  },
  {
    id: 'start', stage: 1, title: 'How to begin a game', icon: '🚀', gives: 'Good positions after ten moves, without learning anything by heart.', skills: ['center', 'develop', 'castle'],
    steps: [
      { kind: 'show', at: 'start', text: 'Three things in the opening. One: a pawn in the middle. Two: knights and bishops out. Three: castle. Everything else can wait.', marks: 'e4 d4 e5 d5', arrows: 'e2e4 d2d4' },
      { kind: 'find', at: 'start', text: 'Play the first move of a good game.', line: 'e4', also: ['d4', 'c4', 'Nf3', 'e3', 'Nc3', 'd3', 'g3', 'c3'], hint: 'A pawn to the middle opens the way for your pieces.', why: '1.e4 opens lines for the bishop and the queen. 1.d4 is just as good.' },
      { kind: 'quiz', at: 'e4 e5 Nf3 Nc6 Bc4 Bc5', text: 'Three moves each. What has White done with them?', options: ['A pawn in the centre, two pieces out', 'Attacked the king', 'Wasted time'], right: 0, why: 'And next comes castling. Then you are ready, and you still know everything you need.' },
      { kind: 'quiz', text: 'Your knight is out and well placed. Should you move it again?', options: ['Yes, closer to the king', 'Only if it wins something or is attacked. Otherwise bring out another piece'], right: 1, why: 'A new piece with every move. An army beats a hero.' },
      { kind: 'quiz', text: 'Where does a knight have the most moves?', options: ['On the edge', 'In the corner', 'In the middle'], right: 2, why: 'Eight squares in the middle, four on the edge, two in the corner. “A knight on the rim is dim.”' },
      { kind: 'quiz', text: 'How do you know that your opening is finished?', options: ['When the queen has moved', 'When the king is safe and the two rooks see each other', 'After ten moves'], right: 1, why: 'Connected rooks mean that every piece has left home.' },
    ],
    game: 'opera',
  },
  {
    id: 'f7', stage: 1, title: 'The weakest square', icon: '🔥', gives: 'Scholar’s mate and its relatives never catch you again.', skills: ['f7', 'threats', 'queenout'],
    steps: [
      { kind: 'show', at: 'e4 e5 Qh5 Nc6 Bc4', text: 'At the start of the game f7 is guarded by the king alone (for White it is f2). That is why early attacks aim there.', marks: 'f7', arrows: 'h5f7 c4f7', flip: true },
      { kind: 'find', at: 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3', text: 'You played …g6, and the queen went to f3: she attacks f7 again. Answer and develop.', line: 'Nf6', also: ['Qf6', 'Qe7', 'f5', 'Nh6'], hint: 'A knight blocks the file and comes into play.', why: 'Look at the board: Black has two pieces out and White’s queen stands where a knight belongs. You are better already.' },
      { kind: 'find', at: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', text: 'Another way to attack f7: knight and bishop. You can’t guard it twice. So what do you do?', line: 'd5', also: ['Bc5'], hint: 'Close the bishop’s diagonal.', why: '…d5 shuts the bishop out and opens the way for your own. That is the main line.' },
      { kind: 'find', at: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5', text: 'Don’t take back with the knight: that is the fried liver. What is better?', line: 'Na5', also: ['b5', 'Nd4'], hint: 'Bother the bishop.', why: 'The bishop has to move, and you get your pieces out with threats. The pawn is well spent.' },
      { kind: 'puzzles', skill: 'f7', count: 3 },
    ],
    game: 'legal',
  },
  {
    id: 'queen', stage: 1, title: 'Leave the queen at home', icon: '👸', gives: 'You gain time instead of losing it.', skills: ['queenout', 'develop', 'repeat'],
    steps: [
      { kind: 'show', at: 'e4 d5 exd5 Qxd5', text: 'The queen is so valuable that she has to run from everything. Every time you attack her with a developing move, you move for free.', marks: 'd5' },
      { kind: 'find', at: 'e4 d5 exd5 Qxd5', text: 'Gain a move.', line: 'Nc3', also: ['Nf3', 'd4', 'Be2'], hint: 'A piece out, and the queen has to go.', why: 'You developed, she ran: that is a move ahead.' },
      { kind: 'find', at: 'e4 e5 d4 exd4 Qxd4', text: 'You are Black. The same trick.', line: 'Nc6', hint: 'Which knight attacks d4?', why: 'And again a free move.' },
      { kind: 'quiz', text: 'When may the queen come out?', options: ['Never', 'On move two', 'When nothing can chase her, or she wins something for real'], right: 2, why: 'Usually after the knights and bishops, and after castling.' },
      { kind: 'puzzles', skill: 'trapped', count: 2 },
    ],
  },
  {
    id: 'castle', stage: 1, title: 'Castling', icon: '🏰', gives: 'Your king sits safely, and the rook joins the game.', skills: ['castle', 'kingsafety'],
    steps: [
      { kind: 'show', at: 'r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1', text: 'The king goes two squares towards a rook, and the rook jumps over him. Neither of them may have moved before, nothing may stand between them, and the king may not be in check, land in check or pass through a square that is attacked.', arrows: 'e1g1 e1c1' },
      { kind: 'quiz', text: 'Your rook is attacked. May you castle with it?', options: ['Yes: only the king mustn’t be in danger', 'No'], right: 0, why: 'The rook may be attacked, and it may even pass over an attacked square (b1) when castling long.' },
      { kind: 'quiz', text: 'Your king was in check, and you moved him away and back again. May you castle now?', options: ['Yes', 'No, he has moved'], right: 1, why: 'Once he has moved, it is gone for the whole game. So block a check rather than move the king, if you can.' },
      { kind: 'find', at: 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6', text: 'Here is what happens to a king in the middle with the e-file open. White to move.', line: 'Nc6+ Be7 Nxd8', hint: 'Your queen looks at his king through your own knight.', why: 'A discovered check, and the queen is gone. A castled king would have laughed about it.' },
      { kind: 'quiz', text: 'Which side do you castle to?', options: ['Always the king’s side', 'Where my pawns are whole and their pieces are few'], right: 1, why: 'It is mostly the king’s side, because it is faster. But look first.' },
    ],
    game: 'opera',
  },
  {
    id: 'ladder', stage: 1, title: 'The ladder', icon: '🪜', gives: 'With two rooks (or queen and rook) you always mate.', skills: ['basicmates', 'mate1'],
    steps: [
      { kind: 'show', at: '8/8/3k4/8/8/8/R7/1R2K3 w - - 0 1', text: 'Two rooks don’t need the king’s help. One guards a rank, the other gives check on the next, and so on, like climbing a ladder, until the king is on the edge.' },
      { kind: 'find', at: '8/4k3/R7/8/8/8/1R6/4K3 w - - 0 1', text: 'The rook on a6 guards the sixth rank. Push the king to the edge, then mate.', line: 'Rb7+ Kd8 Ra8#', hint: 'The other rook gives check on the seventh.', why: 'Rung by rung.' },
      { kind: 'quiz', text: 'The king comes near your rook and attacks it. What do you do?', options: ['Guard it with the king', 'Swing it to the far side of the same rank', 'Give another check'], right: 1, why: 'On the same rank, far away: it guards as before, and the king has to walk all the way back.' },
      { kind: 'play', at: '8/8/3k4/8/8/8/R7/1R2K3 w - - 0 1', goal: 'mate', text: 'Now you: mate with the two rooks.' },
    ],
  },
  {
    id: 'kqk', stage: 1, title: 'Queen against king', icon: '👑', gives: 'You win the most common ending in chess every time.', skills: ['basicmates'],
    steps: [
      { kind: 'show', at: '8/8/8/3k4/8/8/2Q5/4K3 w - - 0 1', text: 'The queen alone can’t mate, but she can build a box. Put her a knight’s jump away from the king, and wherever he goes, follow him like a shadow. The box shrinks until he is in the corner. Then stop, and bring your own king.' },
      { kind: 'find', at: 'k7/8/1K6/8/8/8/2Q5/8 w - - 0 1', text: 'Careful! One queen move is mate, another one is stalemate: no check, no move, a draw.', line: 'Qc8#', hint: 'You need a check on the last rank.', why: 'Qc7 would have been stalemate. Before each move ask: has he got a move left?' },
      { kind: 'find', at: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', text: 'Mate in one.', line: 'Qg7#', hint: 'Right next to him, guarded by your king.', why: 'The guarded queen beside the king: the mate you will use most.' },
      { kind: 'quiz', at: 'k7/2Q5/1K6/8/8/8/8/8 b - - 0 1', text: 'Black to move. What is this?', options: ['Checkmate', 'Stalemate: a draw', 'Black is lost but can move'], right: 1, why: 'The king isn’t attacked and has no square. All that work for half a point.' },
      { kind: 'play', at: '8/8/8/3k4/8/8/8/2Q1K3 w - - 0 1', goal: 'mate', text: 'Now you: queen and king against king.' },
    ],
  },
  {
    id: 'routine', stage: 1, title: 'Three questions, every move', icon: '🧘', gives: 'A way of thinking that strong players use all their lives.', skills: ['threats', 'hanging'],
    steps: [
      { kind: 'show', at: 'start', text: 'One: what does my opponent want? Two: do I have a check, a capture or a threat that works? Three: the move I want to play, is it safe there? That is all. It takes ten seconds, and it is worth more than any opening.' },
      { kind: 'quiz', text: 'Why look at checks first?', options: ['They look good', 'They leave the fewest answers, so they are the easiest to calculate', 'They always win'], right: 1, why: 'Checks, captures, threats: from the most forcing to the least.' },
      { kind: 'quiz', text: 'You have found a good move. And now?', options: ['Play it at once', 'Look for a better one, then check that it is safe'], right: 1, why: 'And keep your hand off the piece until you have looked once more at what they can take.' },
      { kind: 'puzzles', skill: 'mate1', count: 2 },
      { kind: 'puzzles', skill: 'hanging', count: 2 },
      { kind: 'puzzles', skill: 'fork', count: 2 },
    ],
  },

  // ---------- 2. Tactics ----------
  {
    id: 'fork', stage: 2, title: 'The fork', icon: '🍴', gives: 'You win pieces by attacking two at once.', skills: ['fork'],
    steps: [
      { kind: 'find', at: 'r3k3/5ppp/8/3N4/8/8/5PPP/4K3 w - - 0 1', text: 'Your knight can attack king and rook at the same time.', line: 'Nc7+ Kd7 Nxa8', hint: 'Look at the squares from which a knight hits both a8 and e8.', why: 'The king has to move, and the rook stays behind. That is why checks make the best forks.' },
      { kind: 'find', at: '4k3/5ppp/8/2n1n3/8/8/3P1PPP/3RK3 w - - 0 1', text: 'Even a pawn can do it.', line: 'd4', hint: 'A pawn attacks two squares, left and right.', why: 'Two knights, one pawn, and only one of them can run.' },
      { kind: 'find', at: '4k3/5ppp/8/8/7n/8/5PP1/3QK3 w - - 0 1', text: 'The queen sees in eight directions. Find the square from which she hits king and knight.', line: 'Qa4+ Kf8 Qxh4', hint: 'A diagonal to the king, a rank to the rook.', why: 'A diagonal and a rank at once: the hardest queen fork to see. (Don’t try it on a rook along a rank: it would take her.)' },
      { kind: 'find', at: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Nc3 Nxe4 Nxe4', text: 'A trick worth knowing. You are Black, and you have just given up a knight for a pawn. Why?', line: 'd5', hint: 'Two white pieces stand side by side in the middle.', why: 'The pawn forks bishop and knight. You get the piece back, and your centre is strong.' },
      { kind: 'quiz', text: 'How do you protect yourself from forks?', options: ['Keep pieces off squares a knight’s jump apart, and guard the loose ones', 'Trade everything', 'Never use the king'], right: 0, why: 'A guarded piece can be attacked as often as they like.' },
      { kind: 'puzzles', skill: 'fork', count: 5 },
    ],
  },
  {
    id: 'pin', stage: 2, title: 'The pin', icon: '📌', gives: 'You nail their pieces down, and get out of pins yourself.', skills: ['pin'],
    steps: [
      { kind: 'show', at: 'e4 e5 Nf3 d6 Bc4 Bg4', text: 'The knight on f3 can’t move well: behind it stands the queen. That is a pin. If the king stood behind it, moving would even be forbidden.', arrows: 'g4d1', marks: 'f3' },
      { kind: 'find', at: '4k3/1p3ppp/2n5/1B6/3P4/8/5PPP/4K3 w - - 0 1', text: 'The knight is pinned to its king. It can’t run away. So?', line: 'd5', hint: 'Attack it with something cheap.', why: 'Attack a pinned piece again, best with a pawn. Taking it at once would only be a trade.' },
      { kind: 'find', at: '5rk1/5ppp/7p/8/8/7Q/8/K5R1 w - - 0 1', text: 'h6 is guarded by the pawn on g7. Is it really?', line: 'Qxh6', hint: 'Which piece looks at g7, and what stands behind that pawn?', why: 'The g-pawn is pinned by your rook: it guards nothing. And mate on g7 is threatened.' },
      { kind: 'quiz', text: 'Your knight on f6 is pinned to the queen by a bishop on g5. The simplest answer?', options: ['…Be7: put something in between', 'Move the queen somewhere', 'Nothing, it’s fine for ever'], right: 0, why: 'The bishop develops and breaks the pin. …h6 to ask the bishop is the other good one.' },
      { kind: 'puzzles', skill: 'pin', count: 5 },
    ],
  },
  {
    id: 'skewer', stage: 2, title: 'The skewer', icon: '🍢', gives: 'You win the piece behind the piece.', skills: ['skewer'],
    steps: [
      { kind: 'find', at: '8/8/8/3k3q/8/8/8/R3K3 w - - 0 1', text: 'A pin the other way round: the dearer piece stands in front.', line: 'Ra5+ Kc4 Rxh5', hint: 'King and queen stand on one rank.', why: 'The king must step aside, and the queen behind him falls.' },
      { kind: 'find', at: '8/1q6/8/3k4/8/8/4B3/6K1 w - - 0 1', text: 'The same on a diagonal.', line: 'Bf3+ Kc4 Bxb7', hint: 'Which diagonal runs through both?', why: 'Look at lines, not at pieces. When two of theirs stand on one, there is a trick in the air.' },
      { kind: 'puzzles', skill: 'skewer', count: 5 },
    ],
  },
  {
    id: 'discovered', stage: 2, title: 'The hidden attack', icon: '🎭', gives: 'One move, two attackers.', skills: ['discovered'],
    steps: [
      { kind: 'find', at: '3qk3/5ppp/8/8/8/3B4/5PPP/3RK3 w - - 0 1', text: 'Your bishop stands in front of your rook. What if it steps aside, with check?', line: 'Bb5+ Ke7 Rxd8', hint: 'What does the rook see once the bishop is gone?', why: 'The check has to be answered, and meanwhile your rook takes the queen.' },
      { kind: 'find', at: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4', text: 'Réti against Tartakower, Vienna 1910. White is a piece down, and mates in three. Double check is a discovered check in which both pieces give check: only the king may move.', line: 'Qd8+ Kxd8 Bg5+ Kc7 Bd8#', hint: 'Give the queen to pull the king onto the d-file.', why: 'Bishop and rook check together. Nothing can be taken, nothing blocked. One of the most beautiful short games there is.' },
      { kind: 'puzzles', skill: 'discovered', count: 5 },
    ],
  },
  {
    id: 'defender', stage: 2, title: 'Take away the guard', icon: '💂', gives: 'What looks protected isn’t.', skills: ['defender'],
    steps: [
      { kind: 'find', at: '5rk1/5ppp/5n2/6B1/8/3Q4/2B2PPP/6K1 w - - 0 1', text: 'Queen and bishop aim at h7. Only one thing is in the way.', line: 'Bxf6 gxf6 Qxh7#', hint: 'Which piece guards h7, besides the king?', why: 'The knight on f6 is the best guard of a castled king. Without it h7 falls.' },
      { kind: 'find', at: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4 h3', text: 'You are Black. Mate on h2 would be nice, but the knight on f3 guards it.', line: 'Nd4', hint: 'Attack the guard with something that hits the queen too.', why: 'If the knight takes on d4, it no longer guards h2. If it doesn’t, the queen falls.' },
      { kind: 'quiz', text: 'Their rook on d8 is guarded by one knight only. What do you look for?', options: ['A way to take, trade or chase that knight', 'A way to attack the rook a second time', 'Both'], right: 2, why: 'One attacker more or one guard less: it is the same sum.' },
      { kind: 'puzzles', skill: 'defender', count: 5 },
    ],
  },
  {
    id: 'trapped', stage: 2, title: 'Nowhere to run', icon: '🪤', gives: 'You catch pieces that went too far, and yours find home.', skills: ['trapped'],
    steps: [
      { kind: 'find', at: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4', text: 'Noah’s ark: older than anybody can remember. You are Black. Which white piece has no way out?', line: 'c5 Qd5 Be6 Qc6+ Bd7 Qd5 c4', hint: 'Win time on the queen with a pawn.', why: 'Three pawns shut the bishop in on b3.' },
      { kind: 'find', at: '5k2/5ppB/4p3/8/8/8/5PPP/6K1 b - - 0 1', text: 'A bishop has eaten the pawn on h7. Shut the door.', line: 'g6', hint: 'A pawn move.', why: 'And next the king comes to g7 and picks it up.' },
      { kind: 'quiz', text: 'Before you send a piece deep into their camp, you look for…', options: ['its way back', 'the prettiest square', 'the queen'], right: 0, why: 'Particularly the queen: she looks as if she always gets out, and then she doesn’t.' },
      { kind: 'puzzles', skill: 'trapped', count: 5 },
    ],
  },
  {
    id: 'promotion', stage: 2, title: 'From pawn to queen', icon: '🏃', gives: 'You see when a pawn is unstoppable.', skills: ['promotion', 'passed'],
    steps: [
      { kind: 'find', at: '8/ppp5/8/PPP5/8/8/8/K6k w - - 0 1', text: 'Three pawns against three. One of yours can get through, if you are willing to give two.', line: 'b6 axb6 c6 bxc6 a6', hint: 'The middle pawn goes first.', why: 'The breakthrough. Whichever way they take, another pawn runs free. Learn it: it decides endgames.' },
      { kind: 'find', at: '8/q1P1k3/8/8/8/8/7P/7K w - - 0 1', text: 'A queen isn’t always the best. What should this pawn become?', line: 'c8=N+ Kd7 Nxa7', hint: 'Which piece would hit king and queen from c8?', why: 'A knight, with a fork. It is called underpromotion, and it is rare enough that they won’t see it coming.' },
      { kind: 'quiz', text: 'You have a pawn on the seventh rank, and their rook guards the last square. What is the pawn doing for you?', options: ['Nothing', 'It ties the rook down: play on somewhere else'], right: 1, why: 'A pawn that threatens to queen is worth a piece, even when it doesn’t move.' },
      { kind: 'puzzles', skill: 'promotion', count: 4 },
    ],
  },
  {
    id: 'matetwo', stage: 2, title: 'Mate in two', icon: '🏹', gives: 'You think one move further than your opponent.', skills: ['mate2'],
    steps: [
      { kind: 'find', at: '7k/8/5K2/8/8/8/8/6R1 w - - 0 1', text: 'Not every first move is a check. Take away his last squares.', line: 'Kf7 Kh7 Rh1#', hint: 'Your king takes g8 and g7 away.', why: 'A quiet move, and he has only one answer.' },
      { kind: 'find', at: MORPHY, text: 'Morphy in the Paris opera, 1858, against a duke and a count. White has a rook and a bishop left, and mates in two.', line: 'Qb8+ Nxb8 Rd8#', hint: 'Give up the last big piece to open the last line.', why: 'Every black piece stands at home and watches. Development is what won this game.' },
      { kind: 'quiz', text: 'You look for a mate and there are five checks. In which order do you try them?', options: ['The one that leaves him the fewest answers first', 'The queen checks last', 'At random'], right: 0, why: 'One answer means one line to calculate. That is easy, even three moves deep.' },
      { kind: 'puzzles', skill: 'mate2', count: 5 },
    ],
    game: 'opera',
  },
  {
    id: 'backrank', stage: 2, title: 'The back rank', icon: '🧱', gives: 'You win games on the last rank, and never lose them there.', skills: ['backrank'],
    steps: [
      { kind: 'find', at: '1rr3k1/5ppp/8/8/8/1Q6/5PPP/1R4K1 w - - 0 1', text: 'Two rooks guard the last rank. Count.', line: 'Qxb8 Rxb8 Rxb8#', hint: 'You have two pieces on the b-file.', why: 'Queen for two rooks, and a king with no air: mate.' },
      { kind: 'quiz', at: '3r2k1/5ppp/8/8/8/1P6/P1R2PPP/6K1 w - - 0 1', text: 'You are White, and it is your move. What does Black threaten?', options: ['…Rd1, mate', 'Nothing', 'The pawn on a2'], right: 0, why: 'So make air for your king now: h3 or g3. One pawn move, and it is never a problem again.' },
      { kind: 'find', at: ADAMS, text: 'Adams against Torre, 1920. Black’s queen and rook guard e8, and they may not leave. Offer the queen, again and again, where she can’t be taken.', line: 'Qg4 Qb5 Qc4 Qd7 Qc7 Qb5 a4 Qxa4 Re4 Qb5 Qxb7', hint: 'The black queen may not leave e8 unguarded.', why: 'Five offers in a row, and not one could be accepted. That is what a weak last rank does.' },
      { kind: 'puzzles', skill: 'backrank', count: 5 },
    ],
  },
  {
    id: 'kingwalls', stage: 2, title: 'The walls of the king', icon: '🛡️', gives: 'You know which pawns to leave alone.', skills: ['kingsafety', 'kingattack'],
    steps: [
      { kind: 'show', at: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1', text: 'Three pawns on their first squares and a knight on f3: that is a good house. Each pawn move opens a window. One can be healthy (h3), two let the rain in, and g4 takes the roof off.', marks: 'f2 g2 h2 f3' },
      { kind: 'find', at: '5rk1/5p1p/5QpB/8/8/8/5PPP/6K1 w - - 0 1', text: 'Black pushed the g-pawn, and the bishop that should guard the dark squares is gone.', line: 'Qg7#', hint: 'Which square next to the king is guarded by nobody?', why: 'After …g6 the squares f6, g7 and h6 are holes. Without a bishop on g7 they are doors.' },
      { kind: 'quiz', text: 'A bishop pins your knight on f3. You think of h3 and g4 to chase it. What do you ask first?', options: ['Whether it looks strong', 'What happens to my king after g4', 'Whether I have time'], right: 1, why: 'Before castling, or with the king on the other side, it is often good. In front of your own king, rarely.' },
      { kind: 'puzzles', skill: 'kingattack', count: 4 },
    ],
  },
  {
    id: 'trading', stage: 2, title: 'To trade or not to trade', icon: '🤝', gives: 'Your trades work for you.', skills: ['trades', 'convert'],
    steps: [
      { kind: 'quiz', text: 'You are a knight ahead. Your opponent offers to trade queens. Do you want it?', options: ['Yes', 'No, I need my queen to win'], right: 0, why: 'Fifteen against twelve is a little more; six against three is twice as much. Trade pieces when you are ahead, and keep the pawns: you need one to make a queen.' },
      { kind: 'quiz', text: 'You are a pawn behind in an endgame. What do you trade?', options: ['Pieces', 'Pawns'], right: 1, why: 'With all pawns gone, a bishop or a knight more doesn’t even win. The defender trades pawns.' },
      { kind: 'quiz', text: 'Your pieces stand on each other’s toes, theirs have all the room. A trade?', options: ['Yes, it gives you air', 'No'], right: 0, why: 'And the other way round: if you have more space, keep them cramped and don’t trade.' },
      { kind: 'quiz', text: 'They attack your bishop with a knight. Must you take first?', options: ['Yes, before they do', 'No: ask who is better off once both are gone'], right: 1, why: 'Trading out of fear gives your opponent the good version of each trade.' },
      { kind: 'play', at: '4k3/pp3ppp/8/8/8/2N5/PP3PPP/4K3 w - - 0 1', goal: 'win', text: 'A knight ahead. Bring the king, trade what you can, and win it.' },
    ],
  },
  {
    id: 'krk', stage: 2, title: 'Rook against king', icon: '🗼', gives: 'You can win with a single rook.', skills: ['basicmates', 'kingend'],
    steps: [
      { kind: 'show', at: '8/8/8/3k4/8/4R3/8/4K3 w - - 0 1', text: 'The rook draws a line the king can’t cross. Your king walks up. When the two kings face each other with one square between them, the rook gives check, and he has to step back a rank. Repeat.', arrows: 'e3e8 e3a3' },
      { kind: 'find', at: '4k3/8/4K3/8/8/8/8/7R w - - 0 1', text: 'The kings face each other. That is the moment.', line: 'Rh8#', hint: 'Your king takes three squares away from him.', why: 'And on the edge of the board that same check is mate.' },
      { kind: 'quiz', text: 'The kings aren’t facing each other, and it is your move. What do you do?', options: ['Give a check anyway', 'Wait: move the rook along its line until he steps in front of you'], right: 1, why: 'A waiting move. He has to move, and sooner or later he walks into it.' },
      { kind: 'play', at: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', goal: 'mate', text: 'Now you. Under fifty moves, please: then it would be a draw.' },
    ],
  },
  {
    id: 'activeking', stage: 2, title: 'The king wakes up', icon: '🚶', gives: 'Your endgames start with a move ahead.', skills: ['kingend', 'opposition'],
    steps: [
      { kind: 'show', at: '8/pp3kpp/5p2/8/4K3/8/PP3PPP/8 w - - 0 1', text: 'The queens are gone, and nobody can mate your king any more. Now he is a strong piece: worth about four pawns. White’s king is in the middle and can walk to either side. That alone is an advantage.', marks: 'e4' },
      { kind: 'quiz', text: 'The last pair of queens has just been traded. Your first thought?', options: ['Push a pawn', 'Which way to the middle for my king?', 'Offer a draw'], right: 1, why: 'Every move counts. The king that arrives first eats the pawns.' },
      { kind: 'quiz', at: '4k3/8/8/4K3/8/4P3/8/8 w - - 0 1', text: 'King and pawn against king, and it is your move. Who goes first?', options: ['The pawn: e4', 'The king: Ke6'], right: 1, why: 'Lead with the king. Two squares in front of his pawn he wins, whoever is to move. After e4 Black answers …Ke7, and it is only a draw.' },
      { kind: 'play', at: '4k3/8/8/4K3/8/4P3/8/8 w - - 0 1', goal: 'win', text: 'Bring the pawn home: king first, pawn second.' },
    ],
  },
  {
    id: 'greed', stage: 2, title: 'Poisoned pawns', icon: '🍯', gives: 'You know which free pawns are free.', skills: ['grab', 'develop'],
    steps: [
      { kind: 'show', at: 'e4 e5 Nf3 Nc6 Bc4 Nd4', text: 'The pawn on e5 isn’t guarded any more. A present? Ask who gets the next move, and what the queen would do with it: from g5 she hits your knight and the pawn on g2 at the same time.', marks: 'e5 g2' },
      { kind: 'find', at: 'e4 e5 Nf3 Nc6 Bc4 Nd4', text: 'So leave the pawn alone. What is good?', line: 'Nxd4', also: ['O-O', 'c3', 'Nc3', 'd3'], hint: 'His knight moved twice. Trade it, or simply castle.', why: 'You are ahead in development, and the trick is gone.' },
      { kind: 'find', at: 'd4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2', text: 'The other way round: Black’s queen went shopping on b2 and attacks your rook. How do you answer?', line: 'Nc3', hint: 'Block with something that can’t be pinned to death.', why: 'Now you threaten to trap the queen with Rb1, and all your pieces come out with threats. Bc3 would have lost to …Bb4.' },
      { kind: 'quiz', text: 'Somebody offers you a pawn in the opening. What do you count?', options: ['The pawns', 'The moves it costs me, and how many of my pieces are out'], right: 1, why: 'Three moves of development are worth about a pawn.' },
    ],
  },

  // ---------- 3. Club player ----------
  {
    id: 'deflection', stage: 3, title: 'Called away', icon: '🧲', gives: 'You see which piece has too many jobs.', skills: ['deflection'],
    steps: [
      { kind: 'find', at: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 d6 Bc4 Nf6 e5 dxe5', text: 'Two queens face each other, and only the king guards the black one. Call him away.', line: 'Bxf7+ Kxf7 Qxd8', hint: 'A check he has to answer.', why: 'The king can’t guard d8 and take on f7.' },
      { kind: 'show', at: ADAMS, text: 'Look at this position again (Adams against Torre). The black queen and the rook on c8 both have to watch e8. Pieces with a duty can’t take presents: that is the whole secret of deflection.', marks: 'e8', arrows: 'd7e8 c8e8 e2e8' },
      { kind: 'quiz', text: 'How do you find a deflection?', options: ['Try sacrifices until one works', 'Ask of each of their pieces: what is your job? Then give one of them a second one'], right: 1, why: 'Look for the overworked piece first, the sacrifice comes by itself.' },
      { kind: 'puzzles', skill: 'deflection', count: 5 },
    ],
  },
  {
    id: 'decoy', stage: 3, title: 'The bait', icon: '🎣', gives: 'You put their pieces where you want them.', skills: ['decoy', 'fork'],
    steps: [
      { kind: 'find', at: '3R2rk/6pp/2q5/3N4/8/8/5PPP/6K1 w - - 0 1', text: 'A knight fork from e7 would be lovely, but his king stands on the wrong square. Bring him to the right one.', line: 'Rxg8+ Kxg8 Ne7+ Kf7 Nxc6', hint: 'What must he take back with?', why: 'He has to take, and lands on the very square you need.' },
      { kind: 'quiz', text: 'You calculate a decoy. Where do you start?', options: ['With the sacrifice', 'With the picture at the end: where would their king have to stand?'], right: 1, why: 'Picture first, then the road to it.' },
      { kind: 'puzzles', skill: 'decoy', count: 5 },
    ],
  },
  {
    id: 'between', stage: 3, title: 'Not so fast', icon: '⏱️', gives: 'You no longer take back automatically.', skills: ['between'],
    steps: [
      { kind: 'find', at: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8', text: 'White has just taken your queen. Your king could take the bishop. Is there something better first?', line: 'Bb4+ Qd2 Bxd2+ Kxd2 Kxd8', hint: 'Which check leaves only one answer?', why: 'The check forces the queen in between. You get her back, then the bishop: a piece ahead.' },
      { kind: 'quiz', text: 'In your calculation you write “takes, takes, takes”. What do you ask at each one?', options: ['Is there a check or something bigger before taking back?', 'Is it still my move?', 'Nothing, takes means takes'], right: 0, why: 'Half of all miscalculations are an in-between move that nobody looked for.' },
      { kind: 'puzzles', skill: 'between', count: 5 },
    ],
  },
  {
    id: 'greekgift', stage: 3, title: 'The Greek gift', icon: '🏺', gives: 'You know when bishop takes h7 works.', skills: ['sacrifice', 'kingattack'],
    steps: [
      { kind: 'show', at: 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 Nf3 Bb4 Bd3 O-O', text: 'Four hundred years old, and it still wins games every day. The signs: your bishop looks at h7, your knight can reach g5, your queen h5, and no black piece can come to f6 or guard h7.', arrows: 'd3h7 f3g5 d1h5', marks: 'h7' },
      { kind: 'find', at: 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 Nf3 Bb4 Bd3 O-O', text: 'All the signs are there.', line: 'Bxh7+ Kxh7 Ng5+ Kg8 Qh5 Re8 Qxf7+ Kh8 Qh5+ Kg8 Qh7+ Kf8 Qh8+ Ke7 Qxg7#', hint: 'Check with the bishop, check with the knight, then the queen.', why: 'If the king goes to g6 instead, the queen comes to g4 and he is hunted down. Look at …Kg6 whenever you try this.' },
      { kind: 'quiz', text: 'When does it fail?', options: ['When their knight stands on f6', 'When a bishop can take on g5 or guard h7', 'Both of these'], right: 2, why: 'Then you have given a piece for a pawn and a check. Check the signs, all of them, every time.' },
      { kind: 'puzzles', skill: 'sacrifice', count: 4 },
    ],
  },
  {
    id: 'smothered', stage: 3, title: 'Smothered', icon: '🐴', gives: 'The most famous mate of all is in your hands.', skills: ['smothered', 'mate3'],
    steps: [
      { kind: 'find', at: '3r3k/6pp/8/6N1/2Q5/8/5PPP/6K1 w - - 0 1', text: 'Philidor’s legacy. It starts with a check and ends with the king buried alive.', line: 'Nf7+ Kg8 Nh6+ Kh8 Qg8+ Rxg8 Nf7#', hint: 'A double check drives him into the corner, then give the queen.', why: 'The rook has to take on g8, and shuts the last door from inside.' },
      { kind: 'find', at: 'd4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7 a3 Ngxe5 axb4', text: 'You are Black, eight moves into a game. White has just taken your bishop.', line: 'Nd3#', hint: 'The e-pawn can’t take: what is behind it?', why: 'Pinned pawn, king with no air, knight check. It happens to grown-ups too.' },
      { kind: 'puzzles', skill: 'smothered', count: 4 },
    ],
  },
  {
    id: 'storm', stage: 3, title: 'Storming the king', icon: '🗡️', gives: 'Your attacks have enough people in them.', skills: ['kingattack', 'castle'],
    steps: [
      { kind: 'show', at: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7 O-O-O Rc8', text: 'Kings on opposite sides: now it is a race. White will push h4 and h5, trade the bishop with Bh6, and open the h-file. Black opens the c-file. Whoever gets there first wins. No time for anything else.', arrows: 'h2h5 e3h6 c8c3' },
      { kind: 'quiz', text: 'How many attackers do you need?', options: ['The queen is enough', 'One more than they have defenders', 'All of them, always'], right: 1, why: 'Count the pieces that can get there in two moves, on both sides.' },
      { kind: 'quiz', text: 'Both kings have castled short. Do you push your g- and h-pawns to attack?', options: ['Yes, why not', 'Only if the centre is closed or held: otherwise attack with pieces'], right: 1, why: 'With an open centre your own king is the one who gets hit.' },
      { kind: 'quiz', text: 'They attack you on the wing. What is the classic answer?', options: ['A strike in the centre', 'Guard everything', 'Run with the king'], right: 0, why: 'When the middle opens, the attackers on the wing are in the wrong place.' },
      { kind: 'puzzles', skill: 'kingattack', count: 5 },
    ],
    game: 'evergreen',
  },
  {
    id: 'structure', stage: 3, title: 'The skeleton', icon: '⛓️', gives: 'You see which pawns are strong and which are ill.', skills: ['pawns', 'plan'],
    steps: [
      { kind: 'show', at: 'r4rk1/pp3ppp/2p5/8/3P4/5N2/PP3PPP/R4RK1 w - - 0 1', text: 'The pawn on d4 is isolated: no pawn on the files next to it, so only pieces can guard it. The square in front of it, d5, belongs to Black for ever. But the files next to it are open for you.', marks: 'd4 d5' },
      { kind: 'show', at: 'r4rk1/ppp2ppp/3p4/8/8/2P5/P1P2PPP/R4RK1 w - - 0 1', text: 'Doubled pawns on c2 and c3: they can’t guard each other. In return the b-file is open for your rook. Ill, but useful.', marks: 'c2 c3', arrows: 'a1b1 b1b7' },
      { kind: 'show', at: 'r4rk1/pp3ppp/3p4/4p3/4P3/2N5/PPP2PPP/R4RK1 w - - 0 1', text: 'The pawn on d6 is backward: it has been left behind and can’t move forward safely. The square in front of it, d5, is a hole, and your knight has seen it.', marks: 'd6 d5', arrows: 'c3d5' },
      { kind: 'quiz', text: 'You play against an isolated pawn. What do you trade?', options: ['Pieces: then it gets weak', 'Pawns', 'Nothing'], right: 0, why: 'It lives from active pieces. In the endgame it is only something to guard.' },
      { kind: 'quiz', text: 'Why look at the pawns before you make a plan?', options: ['They are the only pieces that can’t change their mind', 'They are the most valuable'], right: 0, why: 'Pieces come and go. The pawns tell you where the game will be played.' },
    ],
  },
  {
    id: 'outposts', stage: 3, title: 'Holes and homes', icon: '🕳️', gives: 'Your knights stand where they can’t be chased.', skills: ['outpost', 'activity'],
    steps: [
      { kind: 'show', at: 'r1bq1rk1/pp2bppp/2np4/4p3/4P3/2NB4/PPP2PPP/R2Q1RK1 w - - 0 1', text: 'Can a black pawn ever attack d5 again? The c-pawn is gone, the e-pawn has passed it. So d5 is a hole. A knight there can’t be chased by a pawn, and sees eight squares.', marks: 'd5', arrows: 'c3d5' },
      { kind: 'quiz', text: 'A knight on the sixth rank, guarded by a pawn, that nobody can chase. About how strong is it?', options: ['Like any knight', 'About like a rook'], right: 1, why: 'Some strong players give a rook for it without a second thought.' },
      { kind: 'quiz', text: 'They have a bishop that covers your outpost. What do you do first?', options: ['Trade that bishop', 'Put the knight there anyway'], right: 0, why: 'After that nobody can argue with your knight.' },
      { kind: 'quiz', text: 'How do you avoid giving them holes?', options: ['Think twice before each pawn move: what does this pawn stop guarding?', 'Never move pawns'], right: 0, why: 'Pawns don’t go backwards. Each step gives up two squares.' },
    ],
  },
  {
    id: 'rooks', stage: 3, title: 'Roads for rooks', icon: '🛣️', gives: 'Your rooks work from move fifteen on.', skills: ['files'],
    steps: [
      { kind: 'show', at: 'r4rk1/pp3ppp/2n5/8/8/2N5/PP3PPP/R4RK1 w - - 0 1', text: 'Two open files, d and e, and four rooks at home. Whoever gets a rook on them first asks the questions. And the best square at the end of the road is the seventh rank.', arrows: 'f1d1 a1c1' },
      { kind: 'find', at: 'r5k1/pp3ppp/8/8/8/7P/PP3PP1/3R2K1 w - - 0 1', text: 'You have the open file. Use it.', line: 'Rd7', hint: 'Go where the pawns are.', why: 'On the seventh the rook attacks b7 and f7 from the side and shuts the king in. Black’s rook has to stay at home and guard.' },
      { kind: 'quiz', text: 'No file is open. Where do the rooks go?', options: ['They wait in the corner', 'Behind the pawns that will be pushed or traded soon'], right: 1, why: 'Open the file when your rook is already there.' },
      { kind: 'quiz', text: 'Both sides have a rook on the only open file. What often wins it?', options: ['Taking at once', 'Doubling: a second piece behind the first'], right: 1, why: 'And whoever takes first usually lets the other one take back with the second rook, and own the file.' },
      { kind: 'puzzles', skill: 'rookend', count: 2 },
    ],
  },
  {
    id: 'bishops', stage: 3, title: 'Good bishop, bad bishop', icon: '⛪', gives: 'You put your pawns on the right colour.', skills: ['bishops', 'trades'],
    steps: [
      { kind: 'show', at: '6k1/pp1b1ppp/4p3/3pP3/3P4/3B4/PP3PPP/6K1 w - - 0 1', text: 'Black’s pawns stand on light squares, and so does the bishop: it can only look at its own pawns. White’s pawns in the middle stand on dark squares, and the light bishop has the whole board.', marks: 'd7 d3' },
      { kind: 'quiz', text: 'You have a bishop on light squares. Where do your pawns belong?', options: ['On light squares, so it guards them', 'On dark squares, so it can move'], right: 1, why: 'Bishop and pawns share the work: each covers one colour.' },
      { kind: 'quiz', text: 'Two bishops against bishop and knight. Do you open or close the game?', options: ['Open it', 'Close it'], right: 0, why: 'Bishops see far. With the knight, you do the opposite.' },
      { kind: 'quiz', text: 'Each side has one bishop, on different colours, and a few pawns. You are a pawn behind. Good news?', options: ['Yes: such endings are often a draw', 'No'], right: 0, why: 'Your bishop holds squares that theirs can never reach. But with queens on the board the same bishops help the attacker.' },
    ],
  },
  {
    id: 'worst', stage: 3, title: 'When nothing is going on', icon: '🐌', gives: 'You always have a useful move.', skills: ['activity', 'plan'],
    steps: [
      { kind: 'show', at: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3', text: 'A quiet position. No tricks, no threats. What now? Look at your pieces one by one and ask which of them does the least. Here it is the knight on b1. White takes it over d2 and f1 to g3 or e3: three moves, and it is the best piece on the board.', arrows: 'b1d2 d2f1 f1g3', marks: 'b1' },
      { kind: 'quiz', text: 'Three moves for one knight: isn’t that slow?', options: ['Yes, always', 'Not when the position is closed: nobody can use the time'], right: 1, why: 'In open positions count tempi, in closed ones count good squares.' },
      { kind: 'quiz', text: 'All your pieces stand well. And now?', options: ['Shuffle and wait', 'That is the moment for the pawn break'], right: 1, why: 'First improve, then open. Never the other way round.' },
    ],
    game: 'karpov',
  },
  {
    id: 'opposition', stage: 3, title: 'King and pawn', icon: '♟️', gives: 'You know which pawn endings are won, without counting.', skills: ['opposition', 'kingend'],
    steps: [
      { kind: 'show', at: '4k3/8/4K3/4P3/8/8/8/8 b - - 0 1', text: 'Two kings with one square between them: that is the opposition. Whoever has to move must give way. Here it is Black’s move, and White’s king gets through on one side or the other.', marks: 'e6 e8' },
      { kind: 'find', at: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', text: 'With the king on the sixth rank in front of the pawn you win even with White to move.', line: 'Kd6 Kd8 e6 Ke8 e7 Kf7 Kd7', also: ['Kf6'], hint: 'Step aside and forward, then let the pawn follow.', why: 'The pawn arrives on e7 without check: that is the sign that it is won.' },
      { kind: 'find', at: '8/4k3/4P3/4K3/8/8/8/8 b - - 0 1', text: 'Now you defend. You are Black, there is one move that draws, and all others lose.', line: 'Ke8', hint: 'You want to face his king when he comes forward.', why: 'Straight back! Then Kd6 is met by …Kd8, and Kf6 by …Kf8. Remember it: straight back.' },
      { kind: 'quiz', text: 'A pawn on the edge of the board, and their king reaches the corner in front of it. The result?', options: ['Won', 'A draw'], right: 1, why: 'Rook’s pawns are drawn nearly always: the king can’t be driven out of the corner without stalemate.' },
      { kind: 'play', at: '8/4k3/8/4K3/8/4P3/8/8 b - - 0 1', goal: 'win', text: 'You are White, and Black has to move first. Show that you have understood it.' },
      { kind: 'puzzles', skill: 'opposition', count: 4 },
    ],
  },
  {
    id: 'passed', stage: 3, title: 'Runners', icon: '🏃', gives: 'You make passed pawns and know what they are worth.', skills: ['passed', 'promotion'],
    steps: [
      { kind: 'show', at: '8/8/8/5k2/P7/8/8/7K w - - 0 1', text: 'Can the king catch the pawn? Don’t count moves, draw a square: from the pawn to its last rank, and as wide as it is high. If the king can step into the square, he catches it.', marks: 'a4 a8 e8 e4' },
      { kind: 'find', at: '8/8/8/5k2/P7/8/8/7K w - - 0 1', text: 'He stands outside. So?', line: 'a5', hint: 'Just run.', why: 'The square got smaller, and he is still not in it.' },
      { kind: 'quiz', text: 'Your rook and your passed pawn. Where does the rook stand best?', options: ['In front of it', 'Behind it', 'Next to it'], right: 1, why: 'With each step of the pawn it gets more room. In front it gets less. The same goes for theirs: get behind it.' },
      { kind: 'quiz', text: 'You have a passed pawn far away on the a-file, everything else is on the king’s side. What is it for?', options: ['To become a queen', 'To pull their king away, so yours eats the rest'], right: 1, why: 'The outside passed pawn is a decoy. Give it at the right moment and go to the other side.' },
      { kind: 'puzzles', skill: 'passed', count: 4 },
    ],
  },
  {
    id: 'winwon', stage: 3, title: 'Winning won games', icon: '🏁', gives: 'Your advantages turn into points.', skills: ['convert', 'trades'],
    steps: [
      { kind: 'show', at: 'r4rk1/pp3ppp/2n5/8/8/2N1B3/PP3PPP/R4RK1 w - - 0 1', text: 'A bishop ahead. Most games are thrown away right here: people relax. A recipe: one, is anything of mine loose? Two, what is their only trick? Three, trade a piece, or improve one. In that order, every move.' },
      { kind: 'quiz', text: 'You can win a second pawn, but their rook gets active. Or you keep them locked in. Which?', options: ['The pawn', 'Keep them locked in'], right: 1, why: 'No counterplay is worth more than one more pawn. They can’t even hope any more.' },
      { kind: 'quiz', text: 'You are a rook ahead, and see a long mate, and a simple trade of the last rooks. Which?', options: ['The mate, it is more beautiful', 'The trade, it can’t go wrong'], right: 1, why: 'Beauty is for level positions.' },
      { kind: 'play', at: 'r4rk1/pp3ppp/2n5/8/8/2N1B3/PP3PPP/R4RK1 w - - 0 1', goal: 'win', text: 'Bring it home against a stubborn defender.' },
    ],
    game: 'capablanca',
  },

  // ---------- 4. Strong player ----------
  {
    id: 'quiet', stage: 4, title: 'The quiet killer', icon: '🤫', gives: 'You see the strong moves that make no noise.', skills: ['quiet', 'mate3'],
    steps: [
      { kind: 'show', at: '7k/8/5K2/8/8/8/8/6R1 w - - 0 1', text: 'Remember this one: the winning move was with the king, and gave no check at all. In attacks it is the same. After you have looked at checks and captures, ask: which square does he still have, and can I take it away?' },
      { kind: 'quiz', text: 'Every check lets the king slip away. What do you look for?', options: ['Another check', 'A move that threatens mate and can’t be parried'], right: 1, why: 'Strong players miss these as well, because the eye goes to the loud moves.' },
      { kind: 'puzzles', skill: 'quiet', count: 5 },
    ],
  },
  {
    id: 'clearing', stage: 4, title: 'Lines and crossings', icon: '🧹', gives: 'You open your lines and cut theirs.', skills: ['clearance'],
    steps: [
      { kind: 'show', at: '3qk3/8/8/8/8/3B4/8/3RK3 w - - 0 1', text: 'You know this picture: the bishop is in the way of its own rook. Clearing a line is a discovered attack in slow motion: something of yours goes, no matter what it costs, because the line is worth more.' },
      { kind: 'quiz', text: 'And interference?', options: ['Putting something between their piece and what it guards', 'Attacking two pieces'], right: 0, why: 'Often a piece simply lands on the crossing of two lines, and whatever takes it blocks the other one.' },
      { kind: 'puzzles', skill: 'clearance', count: 5 },
    ],
  },
  {
    id: 'calculate', stage: 4, title: 'How to calculate', icon: '🌳', gives: 'You think in lines, not in hopes.', skills: ['mate3', 'plan'],
    steps: [
      { kind: 'show', at: MORPHY, text: 'One: write down (in your head) two or three candidate moves before you calculate any. Two: calculate the most forcing one first, to a quiet position. Three: judge that position in one word. Four: only then go to the next candidate, and never go through the same line twice.' },
      { kind: 'quiz', text: 'When do you stop calculating a line?', options: ['When there are no more checks, captures and threats', 'After three moves', 'When it looks good'], right: 0, why: 'A line that ends in the middle of a fight tells you nothing.' },
      { kind: 'quiz', text: 'You found a move that wins. How do you check it?', options: ['Play it before they see it', 'Look for the most annoying answer, as if you were your opponent'], right: 1, why: 'Turn the board round in your head. What would hurt most?' },
      { kind: 'puzzles', skill: 'mate3', count: 4 },
      { kind: 'puzzles', skill: 'sacrifice', count: 2 },
    ],
  },
  {
    id: 'iqp', stage: 4, title: 'The isolated queen’s pawn', icon: '🏝️', gives: 'You can play it from both sides.', skills: ['pawns', 'plan', 'outpost'],
    steps: [
      { kind: 'show', at: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 1', text: 'White’s d-pawn stands alone. In return: open c- and e-files, the square e5 for a knight, and more room. White’s dream is an attack, or the push d4-d5 at the moment when it opens everything.', marks: 'd4 e5', arrows: 'd4d5 f3e5' },
      { kind: 'show', at: 'r1bq1rk1/pp2bppp/2n1p3/3n4/3P4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 1', text: 'Black’s dream looks like this: a knight on d5, so that the pawn never moves. Then trade pieces, and win the pawn in the endgame.', marks: 'd5', flip: true },
      { kind: 'quiz', text: 'You have the isolated pawn. A pair of rooks could be traded. Do you want it?', options: ['Yes', 'No: keep the pieces'], right: 1, why: 'With each trade the pawn gets weaker, and your attack smaller.' },
      { kind: 'quiz', text: 'When is d4-d5 good?', options: ['When all your pieces are behind it and theirs aren’t ready', 'As soon as possible'], right: 0, why: 'It trades your weakness for open lines. That is worth it only if you use them first.' },
    ],
  },
  {
    id: 'minority', stage: 4, title: 'Two against three', icon: '🪓', gives: 'A plan for all your Queen’s Gambits.', skills: ['plan', 'pawns'],
    steps: [
      { kind: 'show', at: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 O-O Bd3 Nbd7 Qc2 Re8 Nge2 c6 O-O Nf8', text: 'The Carlsbad structure. On the queen’s side White has two pawns, Black three. And White attacks there anyway! b4, b5, take on c6, and Black is left with a weak pawn on c6 or d5.', arrows: 'b2b4 b4b5 b5c6', marks: 'c6' },
      { kind: 'quiz', text: 'What does White get for it?', options: ['A passed pawn', 'A weakness to press on, on a half-open file'], right: 1, why: 'The minority attack doesn’t win pawns. It makes targets.' },
      { kind: 'quiz', text: 'And what does Black do meanwhile?', options: ['Waits', 'Plays on the king’s side, with a knight on e4'], right: 1, why: 'You play where you are stronger, they play where they are. The faster one is right.' },
    ],
  },
  {
    id: 'chains', stage: 4, title: 'Chains and storms', icon: '🌋', gives: 'You know which side is yours in a closed centre.', skills: ['space', 'plan', 'kingattack'],
    steps: [
      { kind: 'show', at: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7', text: 'The centre is locked. Look where the chains point: White’s from e4 to d5, towards the queen’s side; Black’s from d6 to e5, towards the king’s side. Each plays where his chain points. White: c5. Black: …f5, …f4, …g5.', arrows: 'c4c5 f7f5 f5f4 g6g5', marks: 'd5 e5' },
      { kind: 'quiz', text: 'Where do you attack a pawn chain?', options: ['At its head', 'At its base'], right: 1, why: 'Take away the foot and the rest falls over. Nimzowitsch wrote a whole chapter about it.' },
      { kind: 'quiz', text: 'In this position Black would love to keep one piece for the final attack. Which?', options: ['The bishop on c8', 'The knight on e7', 'The rook on a8'], right: 0, why: 'It never moves, and at the end it sacrifices itself on h3 or g4. So White tries to trade it.' },
    ],
  },
  {
    id: 'twoweak', stage: 4, title: 'The second weakness', icon: '⚖️', gives: 'You break positions that hold on one side.', skills: ['plan', 'activity'],
    steps: [
      { kind: 'show', at: '6k1/5p2/p5p1/1p5p/1P1N3P/P5P1/5PK1/8 w - - 0 1', text: 'One weakness can be guarded. So you tie them down there, and open a second front as far away as possible. Your pieces switch sides in one move, theirs need three. That is how “nothing” becomes a win.', marks: 'a6 f7 g6' },
      { kind: 'quiz', text: 'They guard their weak pawn with everything. What do you do?', options: ['Attack it once more', 'Make a second weakness on the other side'], right: 1, why: 'Defenders can’t be in two places.' },
      { kind: 'quiz', text: 'And how much hurry is there?', options: ['None, as long as they can do nothing', 'A lot'], right: 0, why: '“Do not hurry”: the most repeated advice in books about endgames, and the hardest to follow.' },
    ],
    game: 'zugzwang',
  },
  {
    id: 'lucena', stage: 4, title: 'Building the bridge', icon: '🌉', gives: 'You win the most important rook ending.', skills: ['rookend', 'convert'],
    steps: [
      { kind: 'show', at: '3K4/3P2k1/8/8/8/8/2r5/5R2 w - - 0 1', text: 'The Lucena position. Your pawn is one step from glory, your king is in its way, and when he comes out, their rook checks him. You need a roof over your head.', marks: 'd7 d8' },
      { kind: 'find', at: '3K4/3P2k1/8/8/8/8/2r5/5R2 w - - 0 1', text: 'Build the bridge: which rank does the rook go to?', line: 'Rf4 Rc1 Ke7 Re1+ Kd6 Rd1+ Ke6 Re1+ Kd5 Rd1+ Rd4', also: ['Rg1+', 'Rf5'], hint: 'The fourth. You will see why four moves later.', why: 'The king walks towards the checks, and at the end your rook steps in between. That is the bridge.' },
      { kind: 'play', at: '3K4/3P2k1/8/8/8/8/2r5/5R2 w - - 0 1', goal: 'win', text: 'Once more, on your own.' },
    ],
  },
  {
    id: 'philidor', stage: 4, title: 'Holding the draw', icon: '🧊', gives: 'A pawn down, and you don’t lose.', skills: ['rookend'],
    steps: [
      { kind: 'show', at: '4k3/7R/r7/3KP3/8/8/8/8 w - - 0 1', text: 'Philidor’s position. You are Black, a pawn behind. The rook stands on its third rank, so the white king can’t come forward. As long as the pawn doesn’t move, you just go back and forth on that rank.', marks: 'a6 h6', arrows: 'a6h6', flip: true },
      { kind: 'find', at: '4k3/7R/8/3KP3/8/8/8/r7 b - - 0 1', text: 'Set it up.', line: 'Ra6', hint: 'Which rank must the white king not reach?', why: 'If the pawn now steps to e6, his king has no shelter any more: go down to a1 and check from behind, for ever.' },
      { kind: 'quiz', text: 'The pawn has just gone to e6. And now?', options: ['Stay on the rank', 'Down to the first rank, and give checks from behind'], right: 1, why: 'That is the whole trick: first the rank, then the checks.' },
      { kind: 'play', at: '4k3/7R/8/3KP3/8/8/8/r7 b - - 0 1', goal: 'draw', text: 'Hold it. You are Black.' },
    ],
  },
  {
    id: 'activerook', stage: 4, title: 'The active rook', icon: '🗼', gives: 'You give pawns for activity, and win anyway.', skills: ['rookend', 'activity', 'kingend'],
    steps: [
      { kind: 'show', at: CAPABLANCA, text: 'Capablanca against Tartakower, New York 1924. Pawns are hanging on c3 and a4. Everybody would guard them. Capablanca saw something else: his rook on h7 shuts the king in, and his own king could walk to f6.', arrows: 'f3g3 g3h4 h4g5 g5f6', marks: 'c3 h7' },
      { kind: 'find', at: CAPABLANCA, text: 'So what does he play, and give away a pawn with check?', line: 'Kg3', hint: 'The king starts his march.', why: 'Two pawns down a few moves later, and completely winning. King, rook and passed pawn work together: activity is worth more than counting.' },
      { kind: 'quiz', text: 'Your rook ends up guarding a pawn from in front, doing nothing else. What do masters do?', options: ['Guard it', 'Give the pawn and get the rook active'], right: 1, why: 'A passive rook loses slowly. An active one often holds, or wins.' },
      { kind: 'puzzles', skill: 'rookend', count: 4 },
    ],
    game: 'capablanca',
  },
  {
    id: 'zugzwang', stage: 4, title: 'Your move, unfortunately', icon: '🧊', gives: 'You know when having to move is a curse.', skills: ['zugzwang', 'opposition'],
    steps: [
      { kind: 'show', at: '8/8/8/3pK3/2kP4/8/8/8 w - - 0 1', text: 'Both kings guard and attack. If it is White’s move, he must let go of d4 and loses. If it is Black’s move, the same happens to him. Both would like to pass. Nobody may.', marks: 'd4 d5' },
      { kind: 'quiz', text: 'How do you give the move to your opponent?', options: ['With a spare pawn move, or by walking a triangle with the king', 'You can’t'], right: 0, why: 'That is why you save quiet pawn moves in the endgame: one of them may decide.' },
      { kind: 'puzzles', skill: 'zugzwang', count: 4 },
    ],
    game: 'zugzwang',
  },
  {
    id: 'space', stage: 4, title: 'Room to breathe', icon: '🗺️', gives: 'You use more space, and live with less.', skills: ['space', 'trades', 'center'],
    steps: [
      { kind: 'show', at: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4', text: 'White has the king’s side: the pawn on e5 takes f6 away from the knight. Black has the queen’s side: c4 cramps White there. Each will play where he has room.', marks: 'e5 c4' },
      { kind: 'quiz', text: 'You have less space. The two things to look for?', options: ['A pawn break, and a trade or two', 'An attack on the king'], right: 0, why: 'Without the break you suffocate. Prepare it with every move.' },
      { kind: 'quiz', text: 'You have more space. Your opponent offers a trade.', options: ['Take it', 'Walk away: let them step on each other'], right: 1, why: 'And bring your pieces from side to side. They can’t follow.' },
    ],
    game: 'karpov',
  },

  // ---------- 5. Master class ----------
  {
    id: 'prophylaxis', stage: 5, title: 'Stop them first', icon: '🔮', gives: 'You play two games at once: yours and theirs.', skills: ['prophylaxis'],
    steps: [
      { kind: 'show', at: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7 Nbd2 Nc6 d5 Nd8 a4 Rb8 axb5 axb5 b4 Nb7 Nf1 Bd7 Be3 Ra8 Qd2 Rfc8 Bd3 g6 Ng3 Bf8 Ra2 c4 Bb1 Qd8', text: 'Karpov against Unzicker, Nice 1974. Black wants to trade the rooks on the a-file and be fine. What would you do about it? Karpov put his bishop on a7, right into the file, where it looks silly. Behind it he doubled his rooks, and whenever he liked he could step aside with a gain of time. Black never got his trade.', arrows: 'e3a7', marks: 'a7' },
      { kind: 'quiz', text: 'What did the bishop do on a7?', options: ['Attacked something', 'Nothing. It took away Black’s only plan'], right: 1, why: 'That is prophylaxis: ask what they would play, and make it impossible.' },
      { kind: 'quiz', text: 'How do you train it?', options: ['Before each move, name the move your opponent would like best', 'Always defend'], right: 0, why: 'After a while you can’t stop seeing it. And half your blunders disappear along the way.' },
      { kind: 'puzzles', skill: 'threats', count: 4 },
    ],
    game: 'karpov',
  },
  {
    id: 'exchangesac', stage: 5, title: 'A rook for a dream', icon: '💎', gives: 'You see when a minor piece is better than a rook.', skills: ['sacrifice', 'outpost', 'bishops'],
    steps: [
      { kind: 'show', at: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6 a3 Bxc3 bxc3 b6 cxd5 exd5 Bb2 c4 Bc2 Bg4 Qe1 Ne4 Nd2 Nxd2 Qxd2 Bh5 f3 Bg6 e4 Qd7 Rae1 dxe4 fxe4 Rfe8 Qf4 b5 Bd1 Re7 Bg4 Qe8 e5 a5 Re3 Rd8 Rfe1', text: 'Reshevsky against Petrosian, Zürich 1953. White’s centre is about to roll. Petrosian played …Re6, and simply left the rook there to be taken by the bishop. After that his knight came to d5, a square nobody could take from him, and White’s centre never moved again.', arrows: 'e7e6 c6e7 e7d5', marks: 'd5 e6', flip: true },
      { kind: 'quiz', text: 'What did Black get for the exchange?', options: ['An attack', 'A blocked centre, and a knight that can’t be chased', 'Two pawns'], right: 1, why: 'Rooks need open files. If there are none, a knight in the middle is just as good.' },
      { kind: 'quiz', text: 'When do you think of it?', options: ['When a rook has nothing to do and a square cries out for a piece', 'When you are losing anyway'], right: 0, why: 'Also in the Sicilian: rook takes c3, and White’s king has no walls left.' },
    ],
    game: 'petrosian',
  },
  {
    id: 'dynamics', stage: 5, title: 'Lasting and fading', icon: '⚡', gives: 'You know when to hurry and when to wait.', skills: ['plan', 'kingattack', 'develop'],
    steps: [
      { kind: 'show', at: 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3', text: 'The immortal game, 1851. White gave a bishop, and will give both rooks and the queen. He has something else: every white piece plays, and Black’s sit at home. That advantage fades with each move Black develops. So White may not lose a single tempo.' },
      { kind: 'quiz', text: 'Which advantage lasts?', options: ['A lead in development', 'A better pawn structure', 'The attack'], right: 1, why: 'Structure, a good minor piece, a safe king: those stay. Time and initiative melt.' },
      { kind: 'quiz', text: 'You have the lasting advantage, they have the initiative. What do you want?', options: ['Quiet: trade, defend, survive', 'Open lines'], right: 0, why: 'When the storm is over, you still have what you had.' },
      { kind: 'puzzles', skill: 'kingattack', count: 3 },
    ],
    game: 'immortal',
  },
  {
    id: 'fortress', stage: 5, title: 'Fortresses and dead ends', icon: '🏯', gives: 'You save games that look lost.', skills: ['rookend', 'bishops', 'convert'],
    steps: [
      { kind: 'quiz', at: '7k/8/7P/6K1/8/3B4/8/8 w - - 0 1', text: 'A bishop and a pawn ahead. Is it won?', options: ['Of course', 'No: a draw'], right: 1, why: 'The pawn queens on h8, a dark square, and the bishop runs on light ones. The king sits in the corner and laughs. The “wrong bishop”: head for it when you are losing, avoid it when you are winning.' },
      { kind: 'show', at: '8/3k4/3p4/3Pb3/4P3/3KB3/8/8 b - - 0 1', text: 'Bishops of opposite colours would hold this even two pawns down: the defender puts his king and bishop on squares the other bishop can’t touch, and shuffles.', marks: 'e5' },
      { kind: 'quiz', text: 'Worse, but not lost yet. What are you looking for?', options: ['A trick', 'A position they can’t get into, even with more material'], right: 1, why: 'Know five fortresses by heart and you will save ten half points a year.' },
      { kind: 'puzzles', skill: 'threats', count: 3 },
    ],
  },
  {
    id: 'queenpawn', stage: 5, title: 'Queen against a pawn', icon: '🏃', gives: 'You win (and hold) the end of every pawn race.', skills: ['basicmates', 'promotion', 'convert'],
    steps: [
      { kind: 'show', at: '8/8/8/8/8/2K5/3pk3/7Q w - - 0 1', text: 'A pawn on the second rank, guarded by its king. The queen wins against it, unless it is on the a-, c-, f- or h-file and your king is far away. The method: checks that force the king in front of his own pawn. Each time he steps there, your king gets a free move nearer.', marks: 'd2 d1' },
      { kind: 'quiz', text: 'Why do the c- and f-pawns draw?', options: ['The king hides in the corner, and taking the pawn is stalemate', 'They are faster'], right: 0, why: 'With the rook’s pawns the king is simply stalemated in the corner.' },
      { kind: 'play', at: '8/8/8/8/1K6/8/3pk3/7Q w - - 0 1', goal: 'win', text: 'Win it. Use the checks to bring your king.' },
    ],
  },
  {
    id: 'study', stage: 5, title: 'Your own best teacher', icon: '📓', gives: 'A way to go on getting better without limits.', skills: ['theory', 'plan'],
    steps: [
      { kind: 'show', at: 'start', text: 'How masters work. After each game: first alone, without a computer. Where did I feel unsure? What did I expect, and what came? Only then with the engine. And write down one sentence per game: “I stopped looking at threats when I was winning.” That sentence is worth more than the whole analysis.' },
      { kind: 'quiz', text: 'What helps most, if you have one hour?', options: ['Ten blitz games', 'One slow game and a look at it afterwards', 'An opening video'], right: 1, why: 'Half playing, half thinking about it. Your mistakes come back here as exercises, so you don’t have to look for them.' },
      { kind: 'quiz', text: 'You play someone three hundred points stronger. How?', options: ['Trade everything for a draw', 'Your normal game: they go wrong too, but only if you ask questions', 'Attack at any price'], right: 1, why: 'Playing for a draw means playing worse moves. Choose positions you know, and spend your time on the critical moments.' },
      { kind: 'puzzles', skill: 'zugzwang', count: 2 },
      { kind: 'puzzles', skill: 'quiet', count: 2 },
    ],
    game: 'kasparov',
  },
];

const BY_ID = new Map(LESSONS.map((l) => [l.id, l]));
export const lessonOf = (id: string): Lesson | undefined => BY_ID.get(id);

/** The lessons that teach a skill, the best fitting first. */
export const lessonsFor = (skill: SkillId): Lesson[] => LESSONS.filter((l) => l.skills.includes(skill)).sort((a, b) => a.skills.indexOf(skill) - b.skills.indexOf(skill) || a.stage - b.stage);
