import type { Side } from './rules.js';

/**
 * Classic games to play through, each a lesson in one way of playing. At some moments the player is
 * asked to find the move that was played.
 */
export interface ModelGame {
  id: string;
  title: string;
  white: string;
  black: string;
  where: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  /** Whose play is the lesson. */
  hero: Side;
  about: string;
  moves: string;
  /** What to say after a move: "12w" is White's twelfth. */
  notes: Readonly<Record<string, string>>;
  /** Moves for the player to find: the question, and why it is good. */
  ask: Readonly<Record<string, readonly [string, string]>>;
  /** What to take away. */
  moral: string;
}

export const GAMES: readonly ModelGame[] = [
  {
    id: 'opera', title: 'A night at the opera', white: 'Paul Morphy', black: 'Duke Karl and Count Isouard', where: 'Paris, 1858', result: '1-0', hero: 'w',
    about: 'Morphy wanted to see the opera. The duke wanted to play chess in his box. So Morphy won quickly, and gave the world its best lesson in development.',
    moves: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#',
    notes: { '3b': 'Too early: now Black must give the bishop for the knight, or lose a pawn.', '6w': 'Threatens mate on f7.', '7w': 'One move, two targets: f7 and b7.', '8w': 'He could have won the pawn on b7. He develops instead.', '9b': 'Black tries to breathe, and opens a line.', '12w': 'Every white piece plays now. Black’s king’s side is still asleep.', '15b': 'Black has a knight and a queen for nothing much. Look at the last rank.' },
    ask: { '10w': ['Black has pushed a pawn at your bishop. Do you go back?', 'A knight for two pawns and an open road to the king.'], '13w': ['The knight on d7 is pinned. How do you keep up the pressure?', 'The other rook comes right after, so nothing is lost and every piece attacks.'], '16w': ['Mate in two. Give up something big.', 'The knight has to take, and the d-file is open to the end.'] },
    moral: 'Bring all your pieces, open lines, and don’t stop to pick up pawns.',
  },
  {
    id: 'legal', title: 'The queen as bait', white: 'Légal de Kermeur', black: 'Saint Brie', where: 'Paris, 1750', result: '1-0', hero: 'w',
    about: 'Légal was the strongest player of France before his pupil Philidor. This little game made him immortal.',
    moves: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#',
    notes: { '3b': 'A pin on the knight, a little too early.', '4b': 'A wasted move, and the king’s house gets a hole.', '5b': 'He takes her. Taking on e5 would have cost only a pawn.' },
    ask: { '5w': ['The knight is pinned to the queen. Move it anyway?', 'If the queen is taken, three small pieces mate.'], '7w': ['Mate in one.', 'Bishop, knight and knight: the king has no square.'] },
    moral: 'A pin to the queen is only a pin until there is something better than a queen.',
  },
  {
    id: 'immortal', title: 'The immortal game', white: 'Adolf Anderssen', black: 'Lionel Kieseritzky', where: 'London, 1851', result: '1-0', hero: 'w',
    about: 'Played for fun during a tournament break. White gives a bishop, both rooks and the queen, and mates with what is left.',
    moves: 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#',
    notes: { '2w': 'The King’s Gambit: a pawn for open lines.', '3b': 'The check loses White the right to castle, and costs Black many moves with the queen.', '11w': 'A bishop for time: the black queen gets into trouble.', '14b': 'Back home. Black has moved the queen five times, White has an army.', '18b': 'Black takes everything he is offered.', '19w': 'Shuts the queen on b2 off from the defence. Nobody at home is awake.' },
    ask: { '17w': ['Bring the last knight, and don’t mind the pawn on b2.', 'It looks at c7 and f6. Material doesn’t count any more.'], '22w': ['Mate in two, and it costs the queen.', 'The only guard of e7 is pulled away.'] },
    moral: 'Three pieces around the king beat a full board that sleeps.',
  },
  {
    id: 'evergreen', title: 'The evergreen game', white: 'Adolf Anderssen', black: 'Jean Dufresne', where: 'Berlin, 1852', result: '1-0', hero: 'w',
    about: '“An evergreen in the laurel of the old hero”, wrote Steinitz. An Evans Gambit in full bloom.',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#',
    notes: { '4w': 'The Evans Gambit: a wing pawn to get c3 and d4 in with time.', '11w': 'The king is stuck in the middle as long as this bishop looks at e7.', '17w': 'Opens the e-file by force.', '19w': 'A famous quiet move. Black takes the knight and thinks he is winning.', '19b': 'Black threatens mate on g2 himself. So every white move must be a check.' },
    ask: { '20w': ['Black threatens mate. You must hurry: which check starts it?', 'The guard of d7 has to go.'], '21w': ['And now the biggest piece.', 'The king is pulled out, and two bishops do the rest.'], '22w': ['A double check. From where?', 'Rook and bishop check at once. Only the king may move.'] },
    moral: 'Open the file to the king in the middle, then every move with check.',
  },
  {
    id: 'rubinstein', title: 'Rubinstein’s immortal', white: 'Georg Rotlewi', black: 'Akiba Rubinstein', where: 'Łódź, 1907', result: '0-1', hero: 'b',
    about: 'A quiet Queen’s Gambit, small gains of time, and then the most beautiful finish ever played with the black pieces.',
    moves: 'd4 d5 Nf3 e6 e3 c5 c4 Nc6 Nc3 Nf6 dxc5 Bxc5 a3 a6 b4 Bd6 Bb2 O-O Qd2 Qe7 Bd3 dxc4 Bxc4 b5 Bd3 Rd8 Qe2 Bb7 O-O Ne5 Nxe5 Bxe5 f4 Bc7 e4 Rac8 e5 Bb6+ Kh1 Ng4 Be4 Qh4 g3 Rxc3 gxh4 Rd2 Qxd2 Bxe4+ Qg2 Rh3',
    notes: { '10w': 'The queen isn’t happy here: she will have to move again.', '14b': 'Black is two moves ahead in a symmetrical position. That is everything he needs.', '17w': 'White opens the diagonals of the black bishops.', '19b': 'Both bishops look at the white king.', '25b': 'Mate on h2 can’t be stopped.' },
    ask: { '22b': ['Your queen and your rook are attacked. What do you do?', 'It takes the guard of the bishop on e4. The queen may be taken.'], '23b': ['A rook and the queen are hanging. Go on!', 'Calls the queen away from the guard of e4.'], '25b': ['One last quiet move.', 'The pinned queen can’t help: mate on h2.'] },
    moral: 'Two small moves ahead, and all pieces pointing at the king: then look for the great move.',
  },
  {
    id: 'reti', title: 'The new way', white: 'Richard Réti', black: 'Efim Bogoljubov', where: 'New York, 1924', result: '1-0', hero: 'w',
    about: 'The prize for the most brilliant game of the tournament. White lets Black have the centre first, and then takes it from the wings.',
    moves: 'Nf3 d5 c4 e6 g3 Nf6 Bg2 Bd6 O-O O-O b3 Re8 Bb2 Nbd7 d4 c6 Nbd2 Ne4 Nxe4 dxe4 Ne5 f5 f3 exf3 Bxf3 Qc7 Nxd7 Bxd7 e4 e5 c5 Bf8 Qc2 exd4 exf5 Rad8 Bh5 Re5 Bxd4 Rxf5 Rxf5 Bxf5 Qxf5 Rxd4 Rf1 Rd8 Bf7+ Kh8 Be8',
    notes: { '1w': 'Not a single pawn in the centre yet, only pieces that look at it.', '7w': 'Both bishops point at the middle.', '12w': 'Now the centre is attacked, from the side.', '15w': 'At last a pawn in the middle, when it can no longer be stopped.', '19w': 'Gains time on the rook, and every line opens.' },
    ask: { '16w': ['Which pawn move shuts the bishop out and opens the diagonal?', 'c5: the bishop has to go back, and White’s pieces breathe.'], '25w': ['The final point. It gives no check and takes nothing.', 'The bishop cuts the last rank: f8 can’t be guarded any more.'] },
    moral: 'You needn’t occupy the centre to own it.',
  },
  {
    id: 'zugzwang', title: 'The immortal zugzwang', white: 'Fritz Sämisch', black: 'Aron Nimzowitsch', where: 'Copenhagen, 1923', result: '0-1', hero: 'b',
    about: 'After twenty-five moves the board is full of pieces, and White has no move that doesn’t lose something.',
    moves: 'd4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 Nc3 O-O O-O d5 Ne5 c6 cxd5 cxd5 Bf4 a6 Rc1 b5 Qb3 Nc6 Nxc6 Bxc6 h3 Qd7 Kh2 Nh5 Bd2 f5 Qd1 b4 Nb1 Bb5 Rg1 Bd6 e4 fxe4 Qxh5 Rxf2 Qg5 Raf8 Kh1 R8f5 Qe3 Bd3 Rce1 h6',
    notes: { '11b': 'Takes space on the queen’s side, move by move.', '17b': 'The knight has to go back to where it came from.', '19b': 'Everything points at the white king.', '20b': 'Gives a piece for two pawns, the seventh rank, and total control.', '24b': 'The bishop shuts off half the board.' },
    ask: { '25b': ['White has no useful move left. What do you do?', 'Nothing! Any quiet move wins: White has to destroy his own position.'] },
    moral: 'Space and control can be worth a piece. And when they can’t move, don’t disturb them.',
  },
  {
    id: 'capablanca', title: 'The king who walked', white: 'José Raúl Capablanca', black: 'Savielly Tartakower', where: 'New York, 1924', result: '1-0', hero: 'w',
    about: 'The most famous rook ending ever played. Capablanca gives two pawns, with check, so that his king can take part.',
    moves: 'd4 e6 Nf3 f5 c4 Nf6 Bg5 Be7 Nc3 O-O e3 b6 Bd3 Bb7 O-O Qe8 Qe2 Ne4 Bxe7 Nxc3 bxc3 Qxe7 a4 Bxf3 Qxf3 Nc6 Rfb1 Rae8 Qh3 Rf6 f4 Na5 Qf3 d6 Re1 Qd7 e4 fxe4 Qxe4 g6 g3 Kf8 Kg2 Rf7 h4 d5 cxd5 exd5 Qxe8+ Qxe8 Rxe8+ Kxe8 h5 Rf6 hxg6 hxg6 Rh1 Kf8 Rh7 Rc6 g4 Nc4 g5 Ne3+ Kf3 Nf5 Bxf5 gxf5 Kg3 Rxc3+ Kh4 Rf3 g6 Rxf4+ Kg5 Re4 Kf6 Kg8 Rg7+ Kh8 Rxc7 Re8 Kxf5 Re4 Kf6 Rf4+ Ke5 Rg4 g7+ Kg8 Rxa7 Rg1 Kxd5 Rc1 Kd6 Rc2 d5 Rc1 Rc7 Ra1 Kc6 Rxa4 d6',
    notes: { '18w': 'Fights for the e-file with pieces that work together.', '25w': 'Trades into an endgame that he has judged already.', '30w': 'The rook on the seventh shuts the king in. That is worth more than the pawns.', '34w': 'The last knight leaves, so nothing can stop his king.', '39w': 'Threatens mate on h8. The king does it all.' },
    ask: { '29w': ['Your rook has an open file. Where does it go?', 'To the open h-file, and then to the seventh rank.'], '35w': ['Two pawns are attacked. Do you guard them?', 'No! The king marches to f6. Activity is worth more than pawns.'], '37w': ['Another pawn falls, with check soon. And you?', 'The pawn goes on, and the king follows it.'] },
    moral: 'In rook endings, activity comes first, second and third.',
  },
  {
    id: 'petrosian', title: 'The quiet sacrifice', white: 'Samuel Reshevsky', black: 'Tigran Petrosian', where: 'Zürich, 1953', result: '1/2-1/2', hero: 'b',
    about: 'White’s centre is about to roll over Black. Petrosian stops it for good, with a rook that he leaves standing.',
    moves: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6 a3 Bxc3 bxc3 b6 cxd5 exd5 Bb2 c4 Bc2 Bg4 Qe1 Ne4 Nd2 Nxd2 Qxd2 Bh5 f3 Bg6 e4 Qd7 Rae1 dxe4 fxe4 Rfe8 Qf4 b5 Bd1 Re7 Bg4 Qe8 e5 a5 Re3 Rd8 Rfe1 Re6 a4 Ne7 Bxe6 fxe6 Qf1 Nd5 Rf3 Bd3 Rxd3 cxd3 Qxd3 b4 cxb4 axb4 a5 Ra8 Ra1 Qc6 Bc1 Qc7 a6 Qb6 Bd2 b3 Qc4 h6 h3 b2 Rb1 Kh8 Be1',
    notes: { '17w': 'White has the centre and two bishops. If the pawns get going, Black is lost.', '23w': 'e6 will come next, or so White thinks.', '26b': 'The knight goes to its dream square.', '28b': 'Nobody can chase it from here, and the white centre stands still for ever.' },
    ask: { '25b': ['The pawns must be stopped on light squares. How?', 'The rook blocks the pawn. If the bishop takes it, White’s light squares are gone, and the knight comes to d5.'] },
    moral: 'A blocked centre and an eternal knight are worth a rook.',
  },
  {
    id: 'fischer', title: 'The game of the century', white: 'Donald Byrne', black: 'Bobby Fischer', where: 'New York, 1956', result: '0-1', hero: 'b',
    about: 'Fischer was thirteen. White’s king stayed in the middle a little too long.',
    moves: 'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6 Qb4 Ra4 Qxb6 Nxd1 h3 Rxa2 Kh2 Nxf2 Re1 Rxe1 Qd8+ Bf8 Nxe1 Bd5 Nf3 Ne4 Qb8 b5 h4 h5 Ne5 Kg7 Kg1 Bc5+ Kf1 Ng3+ Ke1 Bb4+ Kd1 Bb3+ Kc1 Ne2+ Kb1 Nc3+ Kc1 Rc2#',
    notes: { '12w': 'The queen’s fourth move. Her king hasn’t castled.', '13b': 'Opens the centre while the white king is in it.', '18w': 'He takes the queen. What does Black get?', '19b': 'A windmill: check, take, check, take.', '24b': 'A rook, two bishops and a pawn for the queen, and all of them work.' },
    ask: { '11b': ['A quiet-looking knight move with a big point.', 'If White takes it, …Nxe4 opens everything against the king in the middle.'], '17b': ['Your queen is attacked. And you play…', 'The bishop. If she is taken, the windmill begins.'], '41b': ['Mate in one.', 'Rook, bishop and knight, together to the end.'] },
    moral: 'A king in the middle is worth more than a queen.',
  },
  {
    id: 'karpov', title: 'The bishop on a7', white: 'Anatoly Karpov', black: 'Wolfgang Unzicker', where: 'Nice, 1974', result: '1-0', hero: 'w',
    about: 'Nothing happens, and Black loses. The art of taking away all plans.',
    moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7 Nbd2 Nc6 d5 Nd8 a4 Rb8 axb5 axb5 b4 Nb7 Nf1 Bd7 Be3 Ra8 Qd2 Rfc8 Bd3 g6 Ng3 Bf8 Ra2 c4 Bb1 Qd8 Ba7 Ne8 Bc2 Nc7 Rea1 Qe7 Bb1 Be8 Ne2 Nd8 Nh2 Bg7 f4 f6 f5 g5 Bc2 Bf7 Ng3 Nb7 Bd1 h6 Bh5 Qe8 Qd1 Nd8 Ra3 Kf8 R1a2 Kg8 Ng4 Kf8 Ne3 Kg8 Bxf7+ Nxf7 Qh5 Nd8 Qg6 Kh8 Nh5',
    notes: { '13w': 'Closes the centre. Now it is about space.', '16w': 'Black’s knights have no good squares.', '26w': 'Behind the bishop, White doubles his rooks in peace.', '31w': 'With the queen’s side frozen, he changes sides.', '35w': 'Trades the bishop that holds the light squares.', '44w': 'g7 falls. No sacrifice, no trick.' },
    ask: { '24w': ['Black wants to trade rooks on the a-file. Stop it.', 'Right into the file! Black can never trade, White can open it when he likes.'], '43w': ['The light squares are yours. Walk in.', 'g6: nobody can chase her away.'] },
    moral: 'Ask what they want. Take it away. Then improve your pieces, and take your time.',
  },
  {
    id: 'short', title: 'The king as attacker', white: 'Nigel Short', black: 'Jan Timman', where: 'Tilburg, 1991', result: '1-0', hero: 'w',
    about: 'Queens and rooks are on the board, and White’s king walks across it to help give mate.',
    moves: 'e4 Nf6 e5 Nd5 d4 d6 Nf3 g6 Bc4 Nb6 Bb3 Bg7 Qe2 Nc6 O-O O-O h3 a5 a4 dxe5 dxe5 Nd4 Nxd4 Qxd4 Re1 e6 Nd2 Nd5 Nf3 Qc5 Qe4 Qb4 Bc4 Nb6 b3 Nxc4 bxc4 Re8 Rd1 Qc5 Qh4 b6 Be3 Qc6 Bh6 Bh8 Rd8 Bb7 Rad1 Bg7 R8d7 Rf8 Bxg7 Kxg7 R1d4 Rae8 Qf6+ Kg8 h4 h5 Kh2 Rc8 Kg3 Rce8 Kf4 Bc8 Kg5',
    notes: { '24w': 'The only open file, and he owns it.', '29w': 'Black is tied up completely: every piece guards something.', '32w': 'Where is he going?', '34w': 'To h6, to give mate on g7. Black can’t do anything about it.' },
    ask: { '31w': ['Black can’t move anything. Which piece of yours hasn’t helped yet?', 'The king! He walks to h6 in broad daylight.'] },
    moral: 'When they have no counterplay, every piece can join. Even him.',
  },
  {
    id: 'kasparov', title: 'Kasparov’s immortal', white: 'Garry Kasparov', black: 'Veselin Topalov', where: 'Wijk aan Zee, 1999', result: '1-0', hero: 'w',
    about: 'A king chased from b8 to e1, through the whole board. Many call it the greatest game ever played.',
    moves: 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5 Nge2 Nbd7 Bh6 Bxh6 Qxh6 Bb7 a3 e5 O-O-O Qe7 Kb1 a6 Nc1 O-O-O Nb3 exd4 Rxd4 c5 Rd1 Nb6 g3 Kb8 Na5 Ba8 Bh3 d5 Qf4+ Ka7 Rhe1 d4 Nd5 Nbxd5 exd5 Qd6 Rxd4 cxd4 Re7+ Kb6 Qxd4+ Kxa5 b4+ Ka4 Qc3 Qxd5 Ra7 Bb7 Rxb7 Qc4 Qxf6 Kxa3 Qxa6+ Kxb4 c3+ Kxc3 Qa1+ Kd2 Qb2+ Kd1 Bf1 Rd2 Rd7 Rxd7 Bxc4 bxc4 Qxh8 Rd3 Qa8 c3 Qa4+ Ke1 f4 f5 Kc1 Rd2 Qa7',
    notes: { '14w': 'The knight looks for a square near the king.', '18w': 'Every piece takes aim.', '23b': 'He could have refused the rook.', '26b': 'The king has to go on a journey.', '28w': 'A quiet move in the middle of a storm: mate threatens.', '36w': 'The bishop can’t be taken: the queen would fall, or the king.' },
    ask: { '24w': ['The black king on a7, the knight on a5. Open the way.', 'A rook for the fifth rank and the dark squares.'], '25w': ['And the second rook?', 'It can’t be taken: the queen would mate. The king has to go forward.'], '36w': ['Queen and king hunt him down the first rank. Which piece is still missing?', 'The bishop, from h3 to f1, right in front of his nose.'] },
    moral: 'See the whole board, and calculate to the end. Then dare.',
  },
];

export const gameOf = (id: string): ModelGame | undefined => GAMES.find((g) => g.id === id);
