import type { SkillId } from './skills.js';

/**
 * What the teacher has to say about each skill, at three depths. The first is for whoever still
 * misses it; once it is learned the second comes up, and then the third: a player who no longer
 * needs to be told that pieces should be guarded hears how strong players use loose ones.
 */
export const TIPS: Record<SkillId, readonly [readonly string[], readonly string[], readonly string[]]> = {
  hanging: [
    ['Before you let go of a piece, look at the square it lands on: can anything take it there?', 'Go round your pieces once a move: which of them has no guard? That one is in danger first.', 'If your opponent leaves a piece unguarded, ask “can I simply take it?” before anything clever.'],
    ['Loose pieces drop off. Two unguarded pieces are an invitation to a fork, even when nothing attacks them yet.', 'A guard that has two jobs is no guard. Check that what protects your piece isn’t busy elsewhere.'],
    ['Strong players look for the loose piece first and the tactic second: every double attack needs a target without a guard.', 'Overprotect the piece your position hangs on. Its guards are then free to jump away with tempo.'],
  ],
  threats: [
    ['After every move of your opponent, stop: what did that move attack, and what can it do next?', 'Imagine your opponent could move twice. What would the second move be? That is the threat.', 'Look at checks, captures and attacks on your queen, in that order.'],
    ['You can answer a threat in five ways: move away, guard, block, take the attacker, or make a bigger threat. Compare before you choose.', 'The best answer to a threat also does something for you. Look for a move that guards and develops.'],
    ['Not every threat is real. Before you defend, check whether carrying it out would really hurt you: ignoring an empty threat wins a move.', 'Look two threats ahead: a quiet move that prepares one is easier to stop now than later.'],
  ],
  count: [
    ['Before a trade, count: how many of my pieces look at that square, and how many of theirs?', 'Knight and bishop are 3, a rook 5, the queen 9. Three pawns are about a piece.', 'Start a series of captures with your cheapest piece.'],
    ['Count to the very end: it is the last capture that decides whether the trade paid.', 'Two pieces for a rook and a pawn is usually good for the side with the pieces, above all in the middlegame.'],
    ['The numbers only start the thought. A strong knight on a central square can be worth a rook; a rook without open files may be worth less than a bishop.', 'In a long series of captures, look for the moment to stop and do something else first: that is where counting goes wrong.'],
  ],
  fork: [
    ['A knight forks best: look at every check it can give and see what else it hits.', 'Pawns fork too: a pawn that attacks two pieces nearly always wins one.', 'The king is the best target of a fork: it must move, and the other piece falls.'],
    ['See two of their pieces on the same colour with a knight’s jump between them? Look for the square that hits both.', 'A fork doesn’t have to be there yet. Force the pieces onto the right squares with a check or a trade first.', 'Before you put two dear pieces a knight’s jump apart, look where their knights are.'],
    ['Queen forks along a rank and a diagonal at once are the easiest to miss: check a loose rook in the corner and a king on the same turn.', 'In time trouble, place your pieces on the colour their knight doesn’t stand on: it needs a move more to fork them.'],
  ],
  pin: [
    ['A pinned piece can’t run: attack it once more, with a pawn if you can.', 'A piece pinned to the king doesn’t guard anything. What it “protects” is free.', 'Pinned yourself? Step the king off the line, or put something in between.'],
    ['Count a pinned defender as missing. Many combinations work only because one guard is nailed down.', 'A pin against the queen can break: before you rely on it, ask what happens if the piece moves with check or a bigger threat.'],
    ['Pile up on the pin before you cash it in: the side that is pinned runs out of useful moves by itself.', 'The best pins are those the other side can’t break with a pawn. Keep the bishop where …h6 and …g5 cost them their king’s shelter.'],
  ],
  skewer: [
    ['King in front of a queen or rook on one line? A check along it wins what is behind.', 'Rooks and bishops skewer: look down the open lines at what stands behind the first piece.'],
    ['In endgames, keep your king and rook off the same line when their rook can reach the end of it.', 'A queen can be skewered by a bishop: look at the long diagonals before you put queen and rook on one.'],
    ['With rook against pawn endings, check from the far side: the king steps away and the skewer appears on the next check.', 'Promoting a pawn often comes with a skewer. Calculate one move past the new queen.'],
  ],
  discovered: [
    ['If one of your pieces stands in front of your own rook, bishop or queen, moving it opens that line. Where does it point?', 'A discovered check is worth a free move: the piece that steps aside may take anything it likes.'],
    ['Line your bishop or rook up with their king or queen even when something stands between: later the thing between can move with force.', 'Is their bishop looking at your queen through a knight? Move the queen before the knight wakes up.'],
    ['Double check can’t be blocked and nothing can be taken: only the king may move. That makes even wild sacrifices work.', 'A battery is a threat that never goes away. Your opponent has to calculate every jump of the front piece, every move.'],
  ],
  defender: [
    ['Ask of each target: who guards it? If it is only one piece, take that piece.', 'Trade off the knight on f6 and h7 often falls.'],
    ['You needn’t take the guard. Chasing it with a pawn does the same, and costs nothing.', 'A piece that guards two things can hold only one. Take the first and see what happens.'],
    ['Before a combination, list the defenders of the key square and remove them one by one, each time with a threat.', 'Give up a rook for the knight that holds a whole position together, and count squares rather than points.'],
  ],
  trapped: [
    ['Before you send a piece forward, look for its way back.', 'A queen that eats a far-away pawn can get locked in: count its escape squares first.'],
    ['Attacked pieces that can’t move are won pieces. Take away the last square before you attack.', 'A bishop on h2 or a7 gets shut in by one pawn move: …g3 or b6. Think of that before you take the pawn there.'],
    ['Dominate: rather than attack a knight, take away the squares it wants. Then it may stand there all game, and it is still lost.', 'A trapped piece should sell itself for as much as it can. Look for the best pawn it can still take.'],
  ],
  promotion: [
    ['Two steps from the end a pawn is a giant. Count: can they stop it in time?', 'Push the pawn that nothing can stop, and let your pieces clear the way.'],
    ['Sacrifice to break through: with three pawns against three, one of them may get by if you give two.', 'A knight is sometimes better than a queen: look for a promotion with check.'],
    ['Connected pawns on the sixth rank beat a rook. Start counting when they are on the fifth.', 'When both sides queen, the one who queens with check, or who then has the first check, usually wins. Count one move beyond.'],
  ],
  quiet: [
    ['After looking at checks and captures, look once more for a move that simply threatens something you can’t be stopped from doing.'],
    ['In an attack, the strongest move is often the one that brings the last piece, or takes the king’s last square.', 'Two forcing moves don’t work? Try to play the point of the second one first.'],
    ['When every check only drives the king to safety, stop checking. Take away a square instead.', 'Look for the move after which your opponent would like to pass: that is a quiet killer.'],
  ],
  clearance: [
    ['Is your own piece in the way? Move it with a check or a threat and use the line.'],
    ['Sacrifice the piece that stands on the square another one needs. Time is worth more than the piece.', 'You can also cut a line: put something between their rook and what it guards.'],
    ['Problem players’ trick, but it wins games: a piece on the crossing of two defending lines blocks whichever takes it.', 'If a move works except for one of your own pawns, look for a way to lose that pawn quickly.'],
  ],
  deflection: [
    ['Find the piece that holds everything together and offer it something it has to take.'],
    ['Back rank, promotion square, mating square: whoever guards one of these can’t also take your bait.', 'A check can deflect as well: the king has to leave what it protects.'],
    ['Overloaded pieces are easier to see from the other side: ask which of your opponent’s pieces would hate to move.', 'Threaten one duty and attack the other: a piece with two jobs fails at the one you choose.'],
  ],
  decoy: [
    ['A sacrifice can pull a king or queen onto the square where your next move hits it.'],
    ['Look for the square on which a fork, a skewer or a mate would work, and then ask how to bring the king there.'],
    ['Calculate decoys backwards: picture the final position first, then find the bait.', 'If they may decline the bait, make sure the position after that is good for you too.'],
  ],
  between: [
    ['They took something? Before you take back, look for a check or a bigger capture. The piece you want won’t run away.'],
    ['Expect surprises of the same kind: in your lines, ask at each capture “do they have to take back at once?”', 'Attacked piece against attacked piece: attack something dearer and both your problems are solved.'],
    ['The end of a combination is where in-between moves hide. Look at the last position in your head once more for a check.', 'Move orders decide games: the same three moves in another order can win a piece.'],
  ],
  mate1: [
    ['Look at every check you have, even the silly ones. One of them may be mate.', 'It is mate when three things are true: the king can’t move, nothing can take the checker, nothing can step between.', 'And before each move of yours: could they mate me next?'],
    ['Learn the shapes: queen guarded next to the king, rook on the last rank, two rooks like a ladder.', 'A bishop or knight often guards the one square the king needs. Find that helper first.'],
    ['Practise mates in one against the clock. Seeing them without thinking frees your head for the longer ones.'],
  ],
  mate2: [
    ['Start with the most forcing move: check, then capture, then threat. Fewest answers, least to calculate.', 'What square does the king still have? Take it away first, then mate.'],
    ['No check works? Look for a quiet first move that takes the last square and threatens mate in two ways.', 'A queen sacrifice that leaves the king only one move is always worth a look.'],
    ['Collect patterns: Anastasia’s, Arabian, Boden’s, hook and corridor mates return in game after game.'],
  ],
  mate3: [
    ['When the king is in the open, keep giving checks that leave it one square only. Count its squares each time.'],
    ['Drive the king towards your pieces, not away from them.', 'Write the line down in your head: check, only move, check, only move… and say the final position out loud.'],
    ['A king hunt needs reserves. Before you give the last piece, make sure two attackers remain that work together.', 'If the calculation branches three times, look for a simpler way to win: there usually is one.'],
  ],
  backrank: [
    ['Your king behind three unmoved pawns has no air. A quiet h3 at the right time saves games.', 'Their king has no way out? Every rook that reaches the last rank is mate.'],
    ['Guards of the back rank can’t do anything else. Attack them, or take what they “protect”.', 'Make air with the pawn that doesn’t open a line for their bishop.'],
    ['Think of the back rank in every trade of rooks: who recaptures, and on which file, decides who is mated.', 'Even with air for the king, the last rank stays weak when your opponent’s bishop covers that square.'],
  ],
  smothered: [
    ['A king in the corner behind its own rook and pawns can’t breathe: a knight check from f7 is mate.'],
    ['Philidor’s legacy: knight to h6 with double check, queen to g8, the rook must take, and the knight mates from f7.'],
    ['The threat of it is worth as much as the mate: to stop it they must give up a rook for your knight.'],
  ],
  kingattack: [
    ['Don’t attack alone. Bring three pieces near the king before you start.', 'Open a line towards the king: a rook can’t help behind a closed door.'],
    ['Count attackers and defenders around the king. One more than they have, and sacrifices begin to work.', 'Kings on opposite sides? Push the pawns in front of theirs. The one who opens a line first usually wins.', 'Attack where you have more room, and where their pieces are not.'],
    ['An attack needs a reason: a lead in development, a weakened king, or more space on that side. Without one, build it first.', 'Close or hold the centre before you go for the king: the best answer to an attack on the wing is a strike in the middle.', 'Keep the pieces that defend theirs away: trade the defender, keep the attackers.'],
  ],
  sacrifice: [
    ['A sacrifice is a purchase. Say what you get: mate, a piece back, or a king in the open.'],
    ['Bishop takes h7 works when your knight can jump to g5, your queen to h5, and f6 and f5 are not theirs. Check all three.', 'Development counts double when their king is still in the middle: opening the e-file can be worth a piece.'],
    ['You needn’t see to the end. If the king is naked, your pieces come with checks and theirs sleep, trust it. If not, count again.', 'Real sacrifices cost clock time as well. Decide once, then play the attack, not the doubt.'],
  ],
  develop: [
    ['Knights to f3 and c3 (or f6 and c6), bishops to where they see something, then castle. A new piece each move.', 'After ten moves, count: are your rooks connected? Then you did it right.'],
    ['Develop with a threat when you can: they answer, and you have moved for free.', 'Put pieces where the pawn structure needs them, not only where they fit: a bishop behind your own pawns sleeps.'],
    ['A lead in development fades like ice cream. Use it at once: open the game before they catch up.', 'Hold back the piece whose best square you don’t know yet. Knights usually know theirs, bishops wait.'],
  ],
  center: [
    ['Start with a centre pawn: it opens the way for the bishop and the queen, and takes squares from theirs.', 'Pieces in the middle reach everything. The same knight on the edge has half as many moves.'],
    ['You can hold the centre from a distance: a bishop on g2 and a knight on f3 press on it as much as a pawn.', 'When they strike at your centre, first ask whether you can keep the tension. The one who takes often helps the other develop.'],
    ['A big centre is strong while it moves and weak once it is stopped. Push it before it becomes a target.', 'Choose: closed centre, then play on the wings; open centre, then pieces and speed decide.'],
  ],
  castle: [
    ['Try to castle in the first ten moves. A king in the middle gets hit when the centre opens.', 'Castling is a rook move too: it wakes up the one in the corner.'],
    ['Castle to the side where your pawns are whole and their pieces are few.', 'If the centre is closed you may wait: keeping them guessing where your king goes is worth something.'],
    ['When you castle on opposite sides, count tempi: who opens a file against the king first? Every pawn move there is a race.', 'Leaving the king in the middle can be right in a queenless middlegame: it is closer to the endgame.'],
  ],
  queenout: [
    ['Leave the queen at home until the knights and bishops are out. Every attack on her costs you a move.', 'Did their queen come out early? Don’t panic: develop with attacks on her.'],
    ['Look for moves that attack the early queen and develop: Nc6, Nf6, Bd6. Two or three of those win the opening.', 'If you recapture with the queen in the middle, make sure no knight can hit her at once.'],
    ['An early queen is fine when nothing can bother her and she ties down a piece. It is the lost time that is bad, not the move itself.'],
  ],
  f7: [
    ['On move three, look at f7 (and f2 for White): a bishop on c4 and a queen on h5 or f3 want to mate there.', 'Guard f7 with a move that develops: Nh6, Qe7 or g6 against the queen on h5.'],
    ['When a knight comes to g5 with the bishop on c4, answer with …d5: it closes the diagonal and opens yours.', 'After castling f7 is guarded twice, by king and rook. One more reason to castle early.'],
    ['In open positions keep an eye on f7 all game: with the rook gone to e8 it is weak again.', 'Sacrifices on f7 work when the king can be held in the open: check that you have the next two checks.'],
  ],
  repeat: [
    ['In the opening, move each piece once. If you want to move one twice, there should be something to win.'],
    ['A piece that is attacked has to move, so don’t put it where a pawn chases it with a useful move.'],
    ['Count the tempi in your openings: who has more pieces out when the first pawns are traded? That side should open the game.'],
  ],
  grab: [
    ['A pawn on b2 or b7 looks free. Ask what your queen does there, and how she comes back.', 'In the opening a developed piece is worth more than a pawn.'],
    ['Offered a gambit? Take it if you can give the pawn back at the right moment for development.', 'The poisoned pawn is fine for whoever has calculated three moves further.'],
    ['Accept what you can keep without falling behind, decline what costs you more than two moves. Rough, but it holds.', 'Return the material when their attack is at its peak: that is when it is worth most.'],
  ],
  theory: [
    ['Learn one opening for White and one against 1.e4 and one against 1.d4. Three are enough for years.', 'Learn why each move is played. Then an unknown move won’t scare you.'],
    ['Play over ten games in your opening from start to finish: the plans repeat, and so do the tactics.', 'Keep a list of the positions where you left the book. Those are the lines to look at next.'],
    ['Prepare the middlegame, not only the moves: which pieces do you want to trade, which break do you play, which endgame is good?', 'Have a second line against the opening you like least. Strong opponents will find the first one.'],
  ],
  kingsafety: [
    ['Leave the three pawns in front of your castled king alone, unless you must move one.', 'Every pawn move in front of the king leaves a hole behind it.'],
    ['Moved the g-pawn? Then keep the bishop that covers the holes on f6 and h6. Without it the king is bare.', 'A knight on f3 or f6 guards h2 or h7 better than anything. Think twice before you trade or move it.'],
    ['Defend with as few pieces as you can, and with those that do two things. A counter-attack in the centre is worth more than a third guard.', 'If they storm with pawns, let them come close: a pawn right in front of your king can be a shield.'],
  ],
  trades: [
    ['A piece ahead? Trade pieces, keep pawns. Every trade makes your extra piece count for more.', 'Behind? Keep the queens on and make it messy.'],
    ['Trade your bad pieces for their good ones. Before each trade ask: who is happier when both are gone?', 'Cramped positions breathe after a trade. So don’t trade when it is you who has more space.'],
    ['Think of the endgame each trade leads to, not just of the pieces that leave: with all minor pieces gone, whose pawns are weak?', 'Keep the tension. The threat to trade often forces them to do it on your terms.'],
  ],
  pawns: [
    ['Pawns can’t go back. Before you push one, look at the squares it leaves behind.', 'Try not to get two pawns on one file, or a pawn without neighbours.'],
    ['An isolated pawn needs pieces: attack with them. Against it, trade pieces and put a knight in front of it.', 'Doubled pawns aren’t always bad: they give you a half-open file. Is your rook on it?', 'A backward pawn on a half-open file is a target for life. Press on it before you do anything else.'],
    ['Know the plans that come with the structure: minority attack in the Carlsbad, …c5 against a chain at its base, d5 with an isolated pawn.', 'A pawn break is the only way to change a structure. Prepare it, and count who gains from the open lines.'],
  ],
  outpost: [
    ['A square their pawns can’t attack any more is a home for your knight.'],
    ['Create the hole first: trade the pawn that guards the square, or tempt it forward.', 'A knight on the sixth rank with a pawn behind it is worth a rook.'],
    ['Weak squares count only if you can get there. Trade the bishop that covers them and the whole colour is yours.', 'Sometimes the threat to occupy the outpost ties them down more than the knight standing on it.'],
  ],
  files: [
    ['Put your rooks on files without pawns. Nothing there yet? Behind the pawn you want to push.', 'A rook on the seventh rank attacks pawns from the side and shuts the king in.'],
    ['Double the rooks, or put the queen behind them: on an open file the one with more behind wins it.', 'The open file is only worth something if there is a square to enter by. Look for that first.'],
    ['Don’t trade all rooks on the file by reflex: the one who leaves the file last owns it.', 'A rook lift along the third rank brings the rook into an attack without any open file at all.'],
  ],
  bishops: [
    ['Put your pawns on the other colour than your bishop, so it can breathe.', 'Two bishops like an open board. A knight likes a closed one.'],
    ['With the bishop pair, open lines slowly. Against it, close them and fix the pawns.', 'A bad bishop is happiest outside the pawn chain. Bring it out before you close the door.'],
    ['Opposite-coloured bishops help whoever attacks in the middlegame, and whoever defends in the endgame.', 'A “bad” bishop may guard good pawns. Judge it by what it does, not by the colour of its squares.'],
  ],
  activity: [
    ['Don’t know what to do? Find the piece that does the least and give it a better square.'],
    ['Three moves to bring a knight to the perfect square are well spent when the position is closed.', 'Compare piece by piece: your rook with theirs, your bishop with theirs. Improve where you lose the comparison.'],
    ['Activity is worth a pawn, sometimes more. In rook endings nearly always more.', 'Before the breakthrough, bring every piece to its best square. When nothing can be improved any more, that is the moment.'],
  ],
  space: [
    ['Pawns on the fourth and fifth rank give your pieces room behind them.'],
    ['With more space, avoid trades and bring the pieces from side to side: they can’t follow.', 'With less space, look for the freeing pawn break and trade the piece that gets in the way.'],
    ['Space has to be guarded. Don’t push further than your pieces can cover, or the squares behind become theirs.', 'Play on both wings. The side with more room changes direction one move faster, and that decides.'],
  ],
  plan: [
    ['Look at the pawns: they point to the side where you should play.', 'A bad plan is better than none, but a plan has a target: name the square or the pawn.'],
    ['Choose the pawn break first. Everything else is preparation for it.', 'Ask three things: what is weak there, what is my worst piece, what do they want? One of the answers is your plan.'],
    ['One weakness can be held. Fix it, then make a second one far away: they can’t guard both.', 'Change the plan when the position changes, not when you get bored of it.', 'Do nothing quickly if you are better and they have no play. Improve, wait, and let them make the hole.'],
  ],
  prophylaxis: [
    ['Before your own plan, ask what they would play if you passed. Can you stop it for free?'],
    ['The best moves do both: they help you and spoil something for them.', 'Take away the good square of their worst piece, and it stays the worst piece.'],
    ['When you are better, their only hope is activity. Kill that first; the win won’t run away.', 'Overprotect the key square before it is attacked: your pieces stand well there anyway.', 'Give up a little of your advantage to take all of their counterplay. Then start again from there.'],
  ],
  basicmates: [
    ['With the queen, box the king in: a knight’s jump away from it, and let it walk to the edge itself.', 'With a rook, cut it off, bring your king opposite, then check.', 'Watch out for stalemate: does the king have a move after yours?'],
    ['Drive with the king and the queen together: the queen alone can’t mate.', 'Two bishops mate in a corner; bishop and knight only in a corner of the bishop’s colour.'],
    ['Learn the W of the knight in the bishop-and-knight mate once, and the fifty moves are plenty.'],
  ],
  kingend: [
    ['Queens gone? Walk your king to the middle. It is as strong as a piece there.'],
    ['In the endgame, first the king, then the pawns.', 'Cut their king off with a rook before you push. A king that can’t come near doesn’t help.'],
    ['The king decides which endgames you may enter: before the last trade, count whose king is nearer to the pawns.', 'Shoulder theirs away: walk so that your king stands between theirs and the pawns.'],
  ],
  opposition: [
    ['Kings facing each other with one square between them: whoever must move gives way.', 'Put your king in front of your pawn, not behind it.'],
    ['A pawn on the fifth rank with the king in front of it on the sixth always wins.', 'Keep a spare pawn move for the moment when you need to lose a turn.'],
    ['Key squares are easier than counting: reach one of the three in front of the pawn and it queens whoever is to move.', 'Distant opposition works too: three or five squares apart on the same line, and it is their move.', 'With a rook’s pawn nearly everything is a draw if their king gets to the corner.'],
  ],
  passed: [
    ['A pawn with no enemy pawn in front or beside it should run. Make sure something can stop theirs.', 'Rooks belong behind passed pawns, yours and theirs.'],
    ['Draw a square from the pawn to the last rank: can their king step into it? If not, it queens.', 'A passed pawn far from the kings pulls theirs away, and yours eats the rest.', 'The best blocker is a knight. The worst is a queen.'],
    ['A protected passed pawn ties a piece down for ever. You are playing with one more on the rest of the board.', 'Create it at the right time: too early and it becomes weak, too late and the king is there.'],
  ],
  rookend: [
    ['Active first: a rook behind the pawns or on the seventh is worth more than a pawn.', 'Check from far away, at least three files off, or the king walks towards your rook.'],
    ['Philidor: a pawn down, keep your rook on the third rank until the pawn steps onto it, then check from behind.', 'Lucena: with the pawn on the seventh and the king in front of it, build a bridge with the rook on the fourth rank.', 'Cut the king off along a file. One file is often a draw, two usually win.'],
    ['All rook endings are drawn, they say, so make them prove it: with a pawn less, go active at once instead of waiting.', 'Four against three on one side is a draw; with a passed pawn far away it often isn’t. Know which one you are heading for.', 'Vancura holds against a rook’s pawn: your rook attacks it from the side and checks when the king comes near.'],
  ],
  convert: [
    ['Ahead? First make sure nothing of yours can be taken, then trade, then win.', 'The most dangerous moment is right after you won something. Look at their threats once more.'],
    ['Don’t rush. Ask each move: what is the only thing that could go wrong? Stop that.', 'Take the clean way over the pretty one: a safe extra pawn beats a brilliant maybe.'],
    ['Turn one advantage into another: give back the pawn for a dead won endgame.', 'When they have no counterplay, improve everything twice before you break. The defence cracks by itself.'],
  ],
  zugzwang: [
    ['In endgames, a spare move is worth gold. Don’t use up your pawn moves without need.'],
    ['Lose a move on purpose: walk your king round a triangle, and the same position is theirs to move.', 'When all their moves are bad, don’t threaten anything: just wait.'],
    ['Look for zugzwang in minor-piece endings, where a knight can’t lose a tempo and a bishop can.', 'Count both sides’ spare pawn moves before the kings meet. That number decides the race.'],
  ],
};
