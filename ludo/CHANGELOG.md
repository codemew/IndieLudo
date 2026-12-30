# Changelog

## 6.5.1

### Fixed
- **Business: the board flickered on phones**, mostly its lower part and most of all while it was dragged. The large drawing of the board, its edge and its shadow took more graphics memory than a phone has to spare, and the browser dropped parts of them for a moment. The board is one finished picture now, and the edge and the shadow of every game's board are small ones: a third of the memory (48 MB instead of 133 on a 3× screen).
- **Business: the landmarks jumped while the board was dragged.** Each was drawn anew at every angle, one after the other. They keep their picture now and turn towards you with it.
- **Business: names no longer fade** each time someone moves, which flickered in fast bot games.

## 6.5.0

### Added
- **Business: hints for new players.** The first time something comes up, a small card explains it and the button it is about glows: buying, auctions, jail, building, trading for the last city of a colour, debts and more, each once per device. The new **💡** button says what a careful player would do now and why (buy it or leave it, how high to bid, what to pledge first). The tips can be turned off on the card or in the menu.

### Changed
- **Business: finer 3D models.** The phone's graphics card draws them now: round domes and towers, rounded edges, light, gloss and soft shadows, and antialiasing on every edge. Taxi, auto-rickshaw, steam engine, aeroplane, trees and palms are remodelled. A device without a graphics card shows the plainer drawing.
- **Business: a better board.** The lettering is crisp also on the leaning board. The town has real buildings that gain floors, a plaza with a fountain, a ring road with zebra crossings, flower beds and trees; houses, hotels and the piles of cards are new. The names on the corners no longer run into their pictures.
- The Business card on the home screen shows some of the landmarks.

## 6.4.0

### Added
- **Business: 3D landmarks.** Every city has its own beside its square: Qutub Minar (Delhi), Victoria Memorial (Kolkata), Taj Mahal (Agra), Gateway of India (Mumbai), Charminar (Hyderabad), Hawa Mahal (Jaipur) and 16 more; the stations and utilities have a train, a metro, an airport, a harbour, a pylon and a water tower. They are solid models that turn with the board, in 2D and 3D, carry their owner's flag, and open the deed when tapped. The deed and the new "New owner" card show them large.
- **Business: everyone's name on their vehicle**, always facing you and never hidden. The pieces are 3D vehicles now, and look where they drive: auto-rickshaw, bus, taxi, steam engine, scooter, truck (three of them were animals before).
- **Business: easier to follow.** The dice are added up, the square a piece is going to glows, rent says who pays whom and for which city, and a line above the buttons tells what just happened; tapping it shows the last 60 things. The deed says what buying leaves you and whether it completes a colour, and the hint names the cities you can build in.
- Two cars drive round the town in the middle.

### Changed
- **Business is slower**, about one and a half times as long per turn (12½ seconds instead of 8½ for a bot): pieces move square by square at a pace you can count, and rent, sales, auctions, cards and jail stay up long enough to be read. A bot battle stays as fast in proportion. The other games are unchanged.

### Fixed
- **Chess: a draw sounded like a defeat for Black**, and like nothing for White. Both players, and anyone watching, now hear the same neutral sound; so does a draw against the computer.

## 6.3.0

### Changed
- **The chess school opens with a learning code** instead of the admin login. Everyone sees *Learn against the computer* again; tapping it asks for a 6-digit code, once on each device. Only admins can see the code, in the admin panel under **Codes**. Like the access code it is new at every start of the server, when an admin makes a new one, and after too many wrong tries; devices that entered it stay open. Admins enter it like everyone else.
- **An admin can take it back:** admin panel → Devices → **Stop learning**. 🦉 marks the devices that have it. Nothing learned is lost.
- `POST /api/learning/unlock {code}`, `learning` in `GET /api/me` and `GET /api/admin/code`, `POST /api/admin/learning-code/rotate`, `DELETE /api/admin/devices/:id/learning`. The database is updated by itself at the first start.

### Fixed
- **Admin panel: the button for a new access code was never visible.** It shared its name with the notice that asks to turn the phone, which is hidden.

## 6.2.1

### Fixed
- **Chess: the question which piece a pawn becomes stayed open.** If you didn't answer it and moved another piece instead, it stayed on the board through the opponent's turn, and a tap on it later played the old promotion. It now closes as soon as you touch anything else on the board, a move is played or your turn ends (Escape closes it, too), and the pawn goes back to its square.
- It could not be used to move twice: the server allows one move a turn and refused every second one, also when both were sent at the same instant. The tests now try exactly that.

## 6.2.0

### Changed
- **New lobby music.** A bright, bouncy tune in the style of old game consoles, written for this app: no samples, no existing melody, nothing to license. It is as loud as the old track and a third smaller to load, and each repeat now comes in on the beat. The score is in the repository (`scripts/lobby-tune.mts`, `lobby.mid`).

## 6.1.0

### Changed
- **The chess school is for admins only.** Everyone else who taps ♟️ Chess goes straight to a lobby for playing a friend, and nothing in the app mentions the school. The server checks it too: every `chess:*` event from a session that isn't logged in as admin gets `FORBIDDEN`. An admin has it as before, after ⋯ → 🛡️ Admin login. Nothing learned so far is deleted.

## 6.0.0

### Added
- **♟️ Chess.** The fourth game, on the 3D board with a full set of standing pieces, or in 2D. Tap a piece and a square, drag it, or use the keyboard.
- **The chess school: you against the computer, with a teacher beside you.** He asks before a move, explains after it, stops the game at a mistake and lets you try again, and never simply plays for you. How much he says depends on how well you play and on what you have shown you know.
  - **Hints in steps**, fewer for stronger players. A beginner is told the answer in the end; the position then comes back as an exercise.
  - **47 skills, followed one by one.** What you have learned he stops repeating, and its tips go a level deeper. What you miss again goes back on the list.
  - **Your own mistakes as exercises** after 1, 3, 8 and 21 days.
  - **Eleven opponents with their own style and openings**, from 400 to 2800, met one after the other at your strength.
  - **27 traps, 26 openings, 58 lessons in five stages, 13 classic games** and more than 4,000 exercises. Every trap, lesson and opening line is checked against the engine by the tests.
  - **After a game:** accuracy, key moments, a graph of your chances, every move explained, and what to do next. The front page says what the teacher has noticed about your play and makes a plan.
- **Chess for two in a lobby**, with five clocks, draw offers, spectators and voice chat. No tips there, no engine, and the school is closed to you while you play a person. A bot can take the second seat, at one of six strengths.
- Stockfish 10 runs on the server in processes of its own (npm package `stockfish`, GPL), at low priority. No online service is used. `chess:*` events for the school; `table:act {act: 'move', uci}`, `offer`, `accept` and `refuse` for two players; `lobby:rules {clock, level}`.

### Changed
- **The match history and the results know draws.**
- The home screen shows four games, two by two on a phone.

## 5.1.0

### Changed
- **2D or 3D is a button in the game.** Each player, and anyone watching, has a **2D** / **3D** button in the top bar during a game. It changes the view on their own phone only, at once, and the phone remembers it. The switches on the home screen, in the lobby and in the ☰ menu are gone: it is a view, not a setting of the game.
- **The board's theme is the same for everyone.** It used to be each phone's own choice. Now it belongs to the game: every next game in a lobby gets another of the five by itself, all of them coming round before one is seen again.
- **Only an admin changes it during a game**, for everyone at once: ☰ → 🎨 Board theme for everyone. The server refuses it from anyone else, the host included. `game:theme {gameId, theme}`; it doesn't change the game's version, so a move being made at that moment still counts.

## 5.0.0

### Added
- **Choose your game.** A lobby now plays Ludo, Snakes & Ladders or Business. The home screen shows all three as cards; the create dialog and the lobby have the same choice (the host's), with only that game's rules under it and a **📖 How to play** sheet. Seats, bots, spectators, bot battles, voice chat, reconnecting, taking over a seat, surrender and the abandon vote work the same in each. `lobby:create {game}`, `lobby:game {game}`.
- **🐍 Snakes & Ladders.** 2 to 6 players on the classic board, or a new one every game. Optional: surprise boxes (rocket, banana peel, antidote, swap, freeze, roll again), bumps, and rolling two dice to pick from. The snake you land on really swallows you and carries you down its body.
- **🏙️ Business.** A property game in the tradition of Monopoly with its own board (40 squares round India), prices and 24 cards: buy, auction, build houses and hotels, trade squares and money, pledge, go to jail, go bankrupt. It ends after 10, 20 or 40 rounds, or with the last one standing. Bots play all of it, trades and auctions included.
- **3D boards.** Every board leans back on the table with a thick edge, and its pieces stand upright on it; drag it to look from another side. Snakes, ladders, houses and a small town stand on the boards, and the new games' dice are thrown onto them. CSS transforms only, no library.
- **2D or 3D.** The 2D board stays, unchanged for Ludo, and the new games have one too. A **2D | 3D** switch on the home screen, in the lobby and in the game menu picks one; each phone chooses for itself, also in the middle of a game.
- **Five board themes** for all games, in 2D and 3D: Classic, Wooden, Midnight, Candy and Marble (☰ → 🎨 Board themes).
- **🌀 Portals (Ludo, optional).** Two or three pairs of joined squares, in other places each game: a token that stops on one comes out at the other, and captures there.
- **Reactions and throws.** Eight reactions and six things to throw at another player (a tomato, an egg, a chappal, flowers, a heart, a water balloon), in every game, for spectators too. `game:emote`.
- **The other games' results and history:** podium, awards, their own numbers and dice luck, and their matches in the History tab.
- `table:act` and `table:state` carry the two new games.
- **Foldables, tablets and wide screens (Galaxy Z Fold8).**
  - **Squat portrait screens** (a foldable's 10:16 cover screen, or its 3:4 inner screen held upright) get slimmer bars and a smaller dice. A row of player cards with nobody in it folds away, so the board can grow. On the Fold8's cover screen the board goes from 333 to 412 px fullscreen, and from 236 to 348 px in the browser.
  - **Landscape screens with room** (the Fold8 opened and turned, a tablet, a laptop) put the board on the left at full height, with the top bar, player cards and dice in a column beside it. On the Fold8's inner screen the board goes from 406 to 710 px.
  - **The lobby** shows the rules beside the seats on a wide screen.
  - **Portrait lock on phones only.** It used to apply on any screen in the installed app or in fullscreen, which turned an opened foldable or a tablet sideways. Now opening a foldable unlocks it, and closing it locks it again. The app manifest no longer fixes portrait.

### Changed
- **Animations remade for the 3D board:** tokens are pawns that hop in arcs over the board, squash as they land, are knocked spinning through the air when captured, and rise out of portals; the camera leans in on the big moments.
- **New sound effects.** Every sound has been made again with more body: wooden steps that go up as a token walks, rattling dice, and a room around them. The new games bring their own (a hiss, a ladder's run, a cash register, a gavel, a jail door).
- **Seats, timers and takeovers live in one place** on the server (`seatedGames.ts`), shared by all three games.

### Fixed
- **Vote to abandon: the bar showed when no vote was running.** An empty bar sat under the top of the game screen all the time, and stayed after a vote ended. It now shows only while a vote is on.

## 4.2.0

### Changed
- **Power ups: five powers.** The 4-player board shows four of them (one per star) and the fifth comes in when one is taken; the 5- and 6-player boards show all five.
- **The die answers the tap at once.** Tapping the die used to show nothing until the server's roll came back; on a slow connection that is a dead moment. It now dips under the finger and starts to tumble straight away (a light buzz on Android), and when the roll arrives the same tumble carries on round and lands on the server's value, with a ring in the roller's colour spreading from under it. It still only ever shows values the server sent, a roll takes as long as before, and a refused roll puts the die back to rest.
- **A token dips when you pick it**, before the server has answered (a tap on the token, a choice in the bubble, a marker on the board).
- **Tokens that share a square shuffle into place.** When one arrives or leaves, the others glide to their new spot and size (220 ms) instead of jumping, and a token that sets off from a shared square starts from where it stood, not from the middle of the square.
- **A capture lands harder.** A ring in the capturer's colour and a jolt through the board at the blow; the captured token recoils, tumbles head over heels back to base and lands with a squash. Same length as before (560 ms), so the server's pacing is unchanged.
- **Getting home is a moment.** The token swells, a gold burst and a ring go off with the colour's own burst, and its owner's phone buzzes.
- **The turn banner pops when the turn passes on, and is lit on your own turn.**
- **The timer bar blinks as it runs out**: for the last 5 s of a long turn, the last third of a short one.
- **Picking another die slides the highlight across.** The queue's chips used to be rebuilt on every redraw, so the highlight jumped and the "USE" tag restarted; they now stay and only what changed is touched.
- **Buttons spring back** when the finger lifts; **a dialog's sheet drops away** as it closes instead of only fading; **Escape closes the dialog on top**.
- **The same toast asked for again nods** and stays for its full time, instead of stacking a copy under itself.
- **Stacked tokens with powers: the choice shows which is which.** When tokens on one square differ by power (or one is the golden token), the choice bubble's tokens wear their power badge and crown, and their labels name the power ("Shield", "No power", "Golden token").
- **Lobby music at 10% volume** (was 30%).
- **Power ups: each power once on the board, never two of the same.** A returning power-up brings back a power that isn't on the board.
- **Power ups: a vampire captures shielded tokens** (the shield doesn't save them).
- **Power ups: a cloaked token moves with one ghostly whoosh** instead of a step sound per square (which told the room how far it went), on its owner's phone too; other phones get a `ghost` event in place of the move and play only the whoosh.
- **Power ups: the banners stay long enough to read and wrap inside the board.** A power's banner (4 s) says what it does, to its owner and, worded for them, to everyone else; the shield's lasts 2.4 s; the rules note at the start of a game 8 s. Before, they ran off the side of the screen and were gone in 1.3 s.

### Added
- **Power ups: 🧑‍🚀 the Astronaut.** A fifth power: once, the token may float backwards by the roll instead of forwards, capturing where it lands (safe squares and shields as usual). That move spends the power; moving forwards keeps it. It can't go back behind its start square or from its second lap into its first, and it can drift back out of its home column. The choice bubble offers **Move forward** or **Float back**, with an indigo marker and trail on the board; the float drifts square by square, tilting and weightless, with its own sound (a low wobble, radio beeps and a hiss). `game:move` takes `back: true`. Bots float back only to capture.
- **Vote to abandon.** The host can start a vote from the game menu. Every seated person answers in a bar under the top (who asked, each answer, the yes count, 45 s to answer; the host's answer is yes). If everyone says yes the game is abandoned: no winner or loser, no stats, deleted rather than kept in the match history, and everyone goes back to the lobby. One no, or the time running out, ends the vote and the game goes on. A player who leaves stops counting. `game:abandonVote`, `game:abandonAnswer`; the server sends `game:abandonVote`, `game:abandonVoteEnd` and `game:abandoned`.
- **Time to move, set in the lobby.** A slider under the rules sets how long a player has to pick a token after a roll: 5 to 10 seconds, a second at a time. The host drags it; everyone sees it. It starts at the server's `moveTimeoutSec`, and changing it keeps everyone ready. `lobby:rules {moveSeconds}`.
- **Lobby music.** With every seat taken (people or bots), every phone in the lobby plays the lobby track at 10% volume on repeat, each repeat crossfading over the last 4 seconds. When the game starts it stops repeating and plays on to the end; it starts again when the match ends (results, and back in the lobby, though the bots have left their seats) and loops until the next game. It follows the sound button and fades out on leaving. Web Audio, one decoded buffer (`lobbyMusic.ts`); the track is a hashed, long-cached asset loaded only when it first plays.
- **Admin resets.** In the admin panel's **Users** tab, reset one player's wins and games played or everyone's; a new **History** tab deletes one finished match or the whole match history (games being played are kept). `POST /api/admin/users/:id/reset-stats`, `POST /api/admin/stats/reset`, `DELETE /api/admin/history/:id`, `DELETE /api/admin/history`.

### Fixed
- **The turn timer could show more time than you had.** The bar worked out the time left from the moment a state was *drawn*, not from when it arrived. Coming back to a game from the home screen in the middle of your turn, the bar started as if the turn had just begun (20 s into a 30 s turn it showed 30 s, and the server played the turn for you with the bar two-thirds full); an update that waited behind an animation was off by that wait. The server's clock is now measured when each message arrives (`clock.ts`) and the bar reads that.
- **An animation that failed froze the game.** If anything threw while an update was being animated, the board stayed locked ("animating") until the page was reloaded: no rolling, no moving. The update now lands anyway, the error is logged, and the board is unlocked.
- **A browser test that could never pass.** *Team-up: both partners home* waited for alice's turn while it was bob's to roll (since friendly fire stopped earning a bonus roll in 3.4.0). Bob now rolls.
- **Admin panel: a tab picked while another was still loading could be replaced by that one.** Each tab now draws only if it is still the one picked.

## 4.1.0

### Fixed
- **Moving to another lobby from the home screen kept you listening to the old one.** Creating or joining a lobby while still in another left your phone in the old lobby's update channel, so a change in the old lobby (a bot added, someone ready) replaced the new lobby on your screen. The server now takes your phones out of the old lobby's (and its game's) channel, and the app ignores any lobby update that doesn't include you.
- **Player cards covered the home / go-round-again bubble on a short screen.** Each part of the game screen is its own layer, and the cards below the board sat above the board's, so a bubble that reached past the board's lower edge (blue and yellow, whose home turn is at the bottom) went under them and its pictures couldn't be tapped. The board is now above the cards.
- **The end-of-game confetti started as lines sweeping across the screen.** Every piece used the same spacing and a start that stepped along with its number. Each piece now has its own random position, size, speed, drift, spin and colour, and starts part-way down its fall, so the screen is full of it, at random, from the first frame.

### Changed
- **‹ in the lobby goes home without leaving.** Your seat is kept and the home screen shows *You're in · your place is kept*; tap it to go back. Leaving for good is the new **🚪 Leave lobby** button under the seats (asked first). The join and create dialogs on the home screen say which lobby you will leave.
- **Turn sharing: stacked tokens of you and your teammate get the same choice bubble.** When your token and your teammate's stand on the same (safe) square, tapping either opens a bubble on that square with a large picture of each, yours first and each in its own colour, so you can pick the one you mean on a small screen. Your own tokens with different moustaches or laps left are in the same bubble.
- **No more "Capture your teammate?" question.** Capturing a teammate is still allowed (token back to base, no bonus roll, the capturer's moustache shrinks a level, counted for Backstabber), but players are expected to know the rule: the move is played at once. The "Friendly fire!" banner and sound stay.

### Added
- **Match history.** A new **📜 History** tab on the home screen lists every finished match (or only mine), newest first, 20 at a time: when and how long, the mode and rules, and each player's place, winner's crown, surrender or leaving, and awards. Tapping one opens it whole (podium, awards, match stats and dice luck), reusing the results screen. New `GET /api/history?mine=1&before=…` and `GET /api/history/:id` (signed-in players; the power-up seed stays on the server); an index on finished games; a player who leaves a game is remembered on their seat (`leftBy`) so it stays in their history.
- **Power ups (an optional rule).** The host ticks **⚡ Power ups** in the lobby, under turn sharing (any mode, any board; `lobby:rules`). Every star square holds a power-up (a diamond tile with the power's icon, unlike the round tokens), its power shuffled per game; a token landing on one takes the power until it is captured or home, and the power-up comes back a round later on a random star without one, with a random power. **2× Double move** (twice the die, as rolled when twice would overshoot), **🛡️ Shield** (the first capture fails and breaks it), **👻 Invisibility cloak** (gone from opponents' and spectators' boards; still capturable by landing on it) and **🧛 Vampire** (may turn into an opponent's home column, capturing their tokens there, and comes out at their start square after reaching their home exactly; the app asks which way, with a crimson marker and a new `raid` in `game:move`). Each power has a badge on its token, power-ups show their icon, and the rules engine stays free of randomness (the power-up shuffles come from a per-game seed the server keeps to itself). The server sends each phone its own view: an opponent's cloaked token, its moves and legal moves that would capture it are left out (`viewFor`/`eventsFor` in `shared/powers.ts`), and bots judge the board as their player sees it.
- **Golden token (an optional rule).** The host ticks **👑 Golden token**; one token of each player, picked at random, wears a crown, leaves base on any roll, and when captured goes to its start square instead of base.
- **Users tab on the home screen: who is online, where, and on what phone.** The home screen now has **🏠 Lobbies** and **👥 Users** tabs (a keyboard tab group; the last one used is remembered). Users lists every signed-in player online, you first, live: where they are (home, in a lobby, playing, watching), how long they have been online, and for each phone they use its model, system and browser (*Samsung SM-S918B · Android 14 · Chrome 130*, from Chromium's client hints where the user agent is frozen, and from the user agent otherwise) and its network (*Reliance Jio Infocomm Limited*). The network comes from an offline lookup in the free iptoasn.com list, which the server downloads into the data folder and refreshes weekly (new `isp` config block and `LUDO_ISP`; off for an in-memory database); addresses on the server's own network show *Local network*. Each player can hide their phone and network with the new **Show my phone in Users** switch in their profile (a new `show_device` column, added by a migration). New socket events `users:online`, `users:list` and `device:info` (strictly checked); phone details are kept in memory only.
- **The host leaving can close the lobby.** With others in the lobby, the host's **🚪 Leave lobby** asks *Close for everyone* or *Leave, keep it open* (the next player becomes host). Closing (new `lobby:close`, host only, not during a game) sends everyone home with *"Family was closed by the host."*; the host isn't told about their own close.
- **Admin: change a lobby's join password.** **🔑 Password** on a lobby's row in the admin panel (`PATCH /api/admin/lobbies/:id`). Players in it stay; joiners need the new one.
- **Admin: the lobby creation password, and remembered hosts.** A new **Passwords** tab sets a creation password that replaces `config.json`'s (stored hashed in a new `settings` table), or goes back to `config.json`'s. An account that enters the creation password once is remembered (new `trusted_hosts` table) and creates lobbies without it from any phone; the tab lists these hosts with **Forget**. Any new creation password, including a change to `config.json` while the server was down, forgets them all.
- **Admin test aid: choose your next roll.** An admin who is playing gets **🎲 Next roll** in the ☰ game menu: *Normal* or 1 to 6. The next roll of their own seat then comes up exactly that instead of from the random source, once, after which it goes back to *Normal* by itself (a dot on the ☰ button shows while one is set, and a timed-out turn played for them uses it too). Only for admins: it is not in anyone else's menu (the host's included, unless they are an admin), the server refuses and logs the request from anyone else (checked live, so an admin who logs out of admin mode loses a roll they had set), and nobody is told: no other player, bot or spectator sees anything but an ordinary roll, and the setting lives only on the server, not in the game state, so it isn't saved or sent. The chosen rolls count in the game's stats.
- **Turn sharing, an optional rule for Team-up.** In a Team-up lobby a new *Turn sharing* checkbox appears under the mode picker (it is hidden in Classic; the host's tick is kept if they flip modes, guests see it ticked but can't change it, and changing it clears everyone's "ready"). With it on, every die you roll can move one of your own tokens **or one of your teammate's**: glowing tokens of both are tappable (a teammate's token sways inside a dashed ring that draws inwards, and the square it would land on, including its "lands home" marker in the partner's own home, is a diamond, so it never reads as one of yours), and the same bubbles (stacked tokens, head home or go round again) and friendly-fire question work on the partner's tokens. A partner who already has all four tokens home no longer sits out: they keep taking turns and roll for the other, and when you finish your last token mid-turn the rest of that turn's dice can still go to your partner. **Any token that gets home earns the mover a bonus roll, whoever's token it is, and even a player's last one** (with sharing on there is always someone left to roll for; the bonus is used for whichever token is movable). The game still ends when both partners are home. Squares moved on a teammate's tokens are counted separately as help and are not part of the mover's *Cells*; the player who helped most wins the new 🛡️ **Guardian** award (*squares moved for their teammate*). Captures and home arrivals are credited to the player who moved, the token's own colour gets the moustache and extra-lap rules, and bots weigh partner moves like their own. The home list shows "🤝 Team-up · sharing" on such lobbies. With the box unticked the game plays exactly as before.
- **Turn one player's voice down, or off, for yourself.** Tap and hold a player's card (in the game, and on the lobby's seats and watchers) and the same see-through comic-book bubble used for the token choices opens on it, with four round choices: 100%, 60%, 30% and off. The line above says *"Name · only for you"* because that is what it is: it changes how loud that player is on your phone only, nothing is sent to the server and nobody else's volume changes (not theirs, not anyone's). Your choice is remembered on this phone, per player and per signed-in account (a shared phone keeps each person's own), so it holds in later games and lobbies too. A small speaker beside their mic badge (amber turned down, red muted) shows who you changed, and the bubble marks the current choice. It works on every way a voice can arrive: the built-in voice server (each of its receive slots follows whoever holds it), a direct link, and relayed voice. A right-click, the menu key, or Enter on the focused card do the same as a hold, so a keyboard works too. Your own card, bots, and any card while the host has voice chat off are not holdable. On iPhones, which don't let a page set an audio element's volume, a level between off and full plays through a gain node instead, on the page's own sound context (off and 100% need nothing special). Screen readers still read each card as before (name, homes, ping, turn); the volume hint is only its description.
- The token bubble is now a shared piece (`bubble.ts`): the board's choices and the volume choice use the same placement, dismissal and keyboard rules.
- **Shorter time to choose a token.** Rolling keeps the full `turnTimeoutSec` (30 s), but once the dice are rolled and there is a real choice, picking a token has its own, shorter `moveTimeoutSec` (5 s by default, never more than `turnTimeoutSec`; a roll with a single possible move is still played for the player at once). When it runs out the server plays the rest of the turn, as before. Set `moveTimeoutSec` in the config to change it.

## 3.5.0

### Added
- **Dice luck on the results screen.** Under the awards there are now two tabs, *Match stats* and *Dice luck*. The second lists every player with the percent of their rolls that came up 1s, 2s, 3s, 4s, 5s and 6s (whole percents that always add up to exactly 100), a fill in each cell that rises with the share, the exact count in small type under each percent (a tooltip would not show on a phone; screen readers read it too), and the number of rolls under the name. One game's rolls are a small sample and a fair die often looks lopsided in it, so a share is marked only when it is further from a sixth than a fair die usually strays with that many rolls (3.3 standard deviations, for example 0–36% at 40 rolls; with fair dice a mark shows in only about 3–5% of games, where 2 standard deviations marked something in more than half): bold for more often, faded for less, and nothing under 20 rolls. The note under the table says so. It reads the real rolls: the server now counts every roll by face for each player (sixes lost to the three-sixes penalty and sixes nobody could use included), and phones keep the same count when they get the short roll updates. The tabs work from the keyboard (one Tab stop, arrow keys, Home/End). A game saved before this version has no counts, so its results have no Dice luck tab.

## 3.4.0

### Changed
- **No bonus roll for capturing your teammate.** Friendly fire (Team-up) still sends the token back to base and still shrinks the capturer's moustache, but it no longer earns a bonus roll.
- **Head home or go round again is a bubble too.** The "Which way?" sheet is replaced by the same kind of small see-through speech bubble, on the token's square: a gold 🏠 and a blue ↻ (the colours of the trails on the board), no title, cards, captions or "Not now". Tap one to go that way; the board's gold and blue markers still work, also with a real finger while the bubble is open (the bubble opens on the side that doesn't cover them, and a tap on a marker is no longer swallowed as a dismissing tap). The on-screen explanation is gone, but the labels (read out by screen readers, and shown as a tooltip with a mouse) say how many squares are left to finish, who a second lap would capture, and that going round again uses the token's one extra lap, so it can't make a wildcard entry later.
- **Choosing between stacked tokens is now a speech bubble on the square.** When your tokens on one square differ (moustaches, or one on its last lap), a small see-through, softly blurred comic bubble with a tail pointing at the square opens above it (below it when there is no room), instead of a full-screen sheet. Each token is drawn large (44 px, in 48 px targets 10 px apart, so a thumb can't hit the wrong one) with its moustache, and a dashed ring if it is on its last lap. No title, captions or buttons: tap a token to move it, or tap elsewhere / press Esc to close it (that tap only closes the bubble; it doesn't also press what is under it). It follows the square when the phone rotates or its address bar moves, it takes keyboard focus (Esc gives it back to the token), and it closes by itself if the game moves on.

### Added
- **"Made with ❤️, by Somnath"** under the version on the welcome screen, and as the last line under the Create lobby button on the home screen.
- **Avatars: pick an animal or pet for your profile.** Tap your name tag on the home screen (or ⋯ → Edit my profile): the new profile screen shows a preview and a grid of 36 animals and pets (🐶 🐱 🦊 🐼 🦄 🐢 🦜 …) in large, evenly spaced targets, plus your name. Pick one and Save. It shows in place of your initial on the home screen, above your seat in the lobby (and in the Watching list), on your player card during the game and on the results podium, on every phone, and a change reaches lobbies and games in progress right away. "None" keeps the first letter of your name; bots keep 🤖. It is stored with your account (a new `avatar` column, added automatically by a migration), accepted only from a fixed list, and an invalid one is rejected without changing your name. Saving only sends what changed. Renaming is still limited to 5 a minute; trying avatars on has its own, roomier limit of 20 a minute. The avatar grid works as one keyboard group (one Tab stop, arrow keys and Home/End move the pick), and the "none" tile follows the name as you type. On the podium a seat a bot took over for a player who left shows that player's avatar (the game chips show 🤖 while the bot plays).
- **`./setup.sh --devinstall`** for a developer machine. It installs what is missing to develop, debug and test every part of the app: Node.js, all npm packages with the dev tools (when any is missing, `node_modules` is rebuilt from `package-lock.json` with `npm ci --include=dev`; extra packages you added don't trigger that), Google Chrome or Chromium for the browser tests (and a check that it starts headless; a Chrome that doesn't, such as Ubuntu's snap stub, is replaced; the Chrome `.deb` also adds Google's apt repository), `alsa-utils` (the recordings the voice browser tests use as the fake microphone), emoji and Liberation fonts, `git`, `curl` and the NSS tools for mkcert. Works on apt, dnf/yum, pacman, zypper and apk; it makes no config, build, firewall or service, and leaves `package-lock.json` alone. It lists anything it couldn't install and exits with 1.

## 3.3.0

### Added
- **5- and 6-player boards.** The host picks 4, 5 or 6 players in the lobby.
  - **Shape:** a pentagon or hexagon in the middle with an arm per player. Each arm is today's arm (3 × 6, start square, star, 5-square home column), so every rule carries over; the track is 65 or 78 squares.
  - **New colours:** purple for the fifth seat and orange for the sixth. On the 6-player board warm and cool colours alternate (red, green, yellow, blue, orange, purple).
  - **Lobby:** up to 6 seats; the seat cards shrink to three to a row. Shrinking the board is refused while too many are seated, and players on purple or orange move to a free colour. Team-up stays on the 4-player board.
  - **Game screen:** the board keeps its shape at any screen size, and the player cards sit in rows of three near their bases. Results show up to six places.
  - **Voice:** up to 10 people in a lobby's voice chat (6 seats and 4 spectators).

### Changed
- **The dice belongs to the player rolling.** Only they see it in the dock and can tap it. Everyone else (players, spectators) sees the same roll over that player's base on the board; the queue and every effect (sounds, six-streak fire, callouts, 😩) are unchanged.
- **Slim roll messages.** A roll that only adds to the queue goes out whole to the roller and as about 240 bytes to everyone else (about 2–3 KB before). Their phones apply it to the state they have and ask for the whole state if one was missed.

### Tests
- **Unit tests:** 587, up from 535; line coverage stays at about 91%.
  - **Board geometry:** the generator reproduces today's board square for square; the 5- and 6-player tracks are one unbroken loop with no overlaps.
  - **Rules:** a table run on all three boards, and bots playing 5- and 6-player games to the end.
  - **Lobby:** the seat-count switch and recolouring.
  - **Slim roll messages:** checked over sockets against the server's state.
  - **Game screen:** which dice shows where.
- **Browser tests:** 38 in Chrome, up from 34: a 6-player game with two phones (dice placement, bytes per roll, six places on the results) and a 5-player game with bots. The voice tests now expect the voice server's 10 audio sections.

## 3.2.0

### Added
- **Wildcard entry.** Hold your home triangle (or use 🃏 in the game menu) to send tokens from home back to base and play them again.
  - **Any time:** also on other players' turns, and even after finishing (that player gives up their place until all four are home again).
  - **The token:** keeps its moustache and needs a 6 to come out.
  - **Two laps at most:** each token gets one extra lap, used by going round again or by a wildcard entry, so at most four per player.
  - **Home again:** another bonus roll and another macho arrival. The new 🏠 Home stat counts every arrival, so 5 is possible.
  - **On every phone:** a hazard-striped "WILDCARD ENTRY · beware!" banner, the token flying from home to base with a shockwave, its own sound and a vibration.
- **Team-up mode**, chosen by the host in the lobby: 2 vs 2, Red + Yellow against Green + Blue.
  - **Winning:** both partners home wins it; a partner who finishes first sits out; a surrender concedes for the team.
  - **Friendly fire:** allowed, with a confirm. The bonus roll is kept, but the capturer's moustache shrinks a level. Bots do it only when nothing else is possible.
  - **In the lobby and the game:** team tags and "＋ Bot teammate / opponent" in the lobby; partner badges on the chips; "Your team won!" on the results for both winners, who both get a lifetime win.
- **Awards:** Balls of steel (a drawn steel ball) for the most risks taken (laps round again plus wildcard entries), and 🗡️ Backstabber for the most teammates captured.
- **Which token moves?** Tapping your stacked tokens that differ (moustache, last lap) opens a sheet with each one large.
- **Voice goes over the internet first.**
  - **Local routes:** offered only by phones on IPv4 with a ping under 40 ms (`voice.localMaxPingMs`), ranked after the internet ones, or after the internet route hasn't connected for 5 s. This applies to the voice server and the direct links.
  - **Public address:** without `announcedIp`, the voice server learns it from how internet phones connect.
  - **Details:** shows which route rule applies.

### Fixed
- **Results with a long name and several awards:** the awards no longer spill out of the podium row. The name wraps, the awards sit under it, and a long heading wraps too.
- **The gold and blue lap markers can be tapped:** the token layer used to catch the tap. The browser tests now tap at real screen positions.

### Changed
- **The timer pauses:** a surrender or wildcard entry by someone else pauses the current player's timer instead of restarting it.

### Tests
- **Coverage:** 535 unit tests, up from 334, at 90% line coverage (enforced: 80% overall, 95% for shared and server code; `npm run test:coverage`).
  - **Rules:** a rules matrix, the wildcard entry and Team-up.
  - **Voice:** address and route ranking.
  - **Client:** every screen in happy-dom.
- **Browser tests:** 34 in Chrome, including holding the home triangle, Team-up from lobby to results, long names on results at 390 and 360 px, and the internet-first voice route.

## 3.1.1

### Changed
- **Voice quality starts at 6 kbps** (was 24) in every new lobby. That's the least mobile data, and speech stays clear. The host can still pick 12, 24 or 48 kbps for richer sound, and that choice applies to everyone.

## 3.1.0

### Added
- **Voice Details show how voice travels.**
  - **Game connection:** WebSocket over TCP (or HTTP long-polling).
  - **Voice server:** the transport (UDP or TCP), both ends' address and port (local network or internet, Wi-Fi or mobile, IPv4 or IPv6), round-trip time, kbps up and down, packet loss, jitter and codec.
  - **Each player:** whether their voice comes via the voice server (UDP), a direct link (UDP or TCP) or the game-server relay (TCP), with their audio's stats.
  - **Recent:** a log of reconnects and their reasons.
  - **Copy report:** includes all of it.
- **Automatic voice reconnect when a phone switches between Wi-Fi and mobile data.**
  - **Noticing:** the phone notices the switch, checks whether the game connection still answers, and redoes voice over the new network, or reconnects the game connection first if it went stale.
  - **When the server notices first:** it tells the phone when it loses a link.
  - **Silent switches:** a voice link whose route goes quiet is redone after 3 s; it used to take 12 s or more.
  - **Measured in Chrome:** back in about 1 s after a network change, 1.2 s after the game connection drops, and 0.2 s after the voice server loses a link.

### Fixed
- **Others no longer dial someone directly while they reconnect** to the voice server. They wait for them to come back, so there's no burst of direct calls that close again moments later.
- **The voice Details named spectators "player 12"** instead of their names.

### Tests
- **Unit tests:**
  - reading WebRTC stats into routes and stats
  - the reconnect decisions after a network change, with the game connection stale or still answering
  - keeping the voice-server flag across a rejoin
- **In Chrome:**
  - the Details showing UDP, addresses, ports, bitrates and the WebSocket game connection
  - recovery after a network-change event, a link dropped by the voice server, and a dropped game connection, each in under 6 s

## 3.0.0

### Added
- **Built-in voice server (UDP).** Every phone in a lobby's voice chat now has one connection to the game server, sends its voice once, and the server passes it on.
  - **Less upload:** measured with 4 people, about 3.3× less upload per phone (131 KB a minute against 438 KB), and the gap grows with more people.
  - **Works across networks:** every phone reaches the server, so mixed networks such as Jio mobile data and IPv4-only Wi-Fi work.
  - **Faster reconnect:** one connection to redo, instead of one per player.
  - **Fallbacks:** direct links and the relay over the game connection are kept for phones that can't reach the voice server.
  - **To play over the internet:** forward UDP 40000–40099 (`voice.sfu.portMin`/`portMax`) on the router. `setup.sh` opens them in the host's firewall.
- **AI noise removal (RNNoise) and voice focus.**
  - **Noise removal:** fans, traffic, TV and keyboard noise are removed on the phone. It's a 112 KB download the first time voice starts, then cached.
  - **Voice focus:** rumble and hiss are filtered out, speech presence is lifted, and levels are evened out. The phone's "voice isolation" is used where it has one.
- **No packets while you're quiet:** a voice gate, using RNNoise's speech detection, stops all voice packets while you're not talking, even with steady background noise. In tests a voice followed by silence and then fan noise sent nothing for the whole 9 s of silence and noise. A 30 ms look-ahead keeps first syllables whole.
- **Talking rings:** rings radiate from the avatar of whoever is talking (lobby seats, spectators, game player cards), bigger and brighter the louder they talk. The level travels inside each voice packet (RFC 6464), so it costs no extra data.
- **8 people in voice at once** (4 seats + 4 spectators), tested end to end.

### Fixed
- **The voice relay reached only 3 listeners**, so in a lobby of 8 some people never heard relayed audio. It now reaches all 7 others.
- **Connections per IP:** raised from 10 to 24, so a whole family behind one public IP isn't turned away while phones reconnect.

### Changed
- **💈 Staches column removed** from the end-of-game stats. The 👶 Baby face award stays.
- **The page's security policy** allows WebAssembly to compile (`'wasm-unsafe-eval'`, for RNNoise). JavaScript eval is still blocked.

### Not done
- **Larger packets at the 6 and 12 kbps steps (40 ms frames):** left out. Changing it while a call is running would mean renegotiating every connection, and the savings only show at those two settings.

### Tests
- **Voice server:**
  - audio passed to the right slot and never back to the sender
  - nothing passed in silence
  - continuous sequence numbers after a reconnect
  - all 8 people of a full lobby hearing each other
  - outsiders, oversized messages and the switched-off server refused
- **Voice gate:** speech, pauses, steady noise, RNNoise decisions, a silent mic.
- **Mic settings, talking levels, the relay gate, and `voice.sfu` config.**
- **In Chrome**, with a real recorded voice as the microphone:
  - voice through the voice server with no direct links
  - RNNoise loading with no security errors
  - no packets in silence or fan noise
  - rings appearing and stopping
  - 8 phones (4 seated, 4 watching) all on the voice server
  - the direct-link fallback with the voice server off

## 2.5.1

### Added
- **The finish is labelled HOME** in the centre of the board, so it's easy to see where a token is headed, especially on a second lap when it passes its own start again.

### Tests
- **Two tokens on one ordinary square:** a token landing there captures both. The checks cover:
  - both go home clean-shaven
  - the capturer's moustache grows two levels and its hops get heavier
  - two captures but one moustache grown (for Baby face), and first blood once
  - revenge paid per token, and a bonus roll per token
  - pairs of different colours, and a second-lap token in the pair
  - a pair on a star stays safe
  - the double-moustached token counts once for Most macho
- **In the browser:** both tokens slide back to base on both phones, and the moustache grows straight to level 2.

## 2.5.0

### Added
- **🏳️ Surrender:** a player can give up at any time from the game menu, with a confirm.
  - **Their tokens:** any not yet home go back to base, greyed out under an animated white flag that waves over their base on every phone.
  - **The game:** they take no more turns and can watch the rest. When only one player is left, the match ends and that player wins.
  - **Final places:** finishers, then the last one playing, then those who surrendered (the last to give up ranks highest), marked 🏳️ on the podium.

### Changed
- **"Barber's nightmare" is now 👶 Baby face, a comedy trophy for the fewest moustaches grown.** It's only given when someone else grew more, so it never goes to everyone. The **Staches** column highlights the fewest.

### Tests
- **New:** tests for surrendering (rules, places, turns, retries and outsiders, the winner's win, and three phones in the browser) and for the Baby face rules.

## 2.4.0

### Added
- **💈 Barber's nightmare:** a new award for whoever turns the most clean-shaven tokens into moustached ones (a token's first capture since it last left base). It also shows as a **Staches** column in the match stats. Games saved before this count it as 0.

### Changed
- **You choose which of your stacked tokens moves.** When your tokens share a square, for example on a star, but wear different moustaches, the game no longer moves one for you after 0.7 s: it waits for you to tap the one to send forward, so you can sacrifice a clean-shaven token instead of your macho one. Alike tokens are still moved for you when that's the only possible move.
- **Bots and the timer protect moustaches too:** they move the token with the smaller moustache from a shared square.

### Fixed
- **A new name shows up in the lobby.** After renaming yourself on the home screen, creating or joining a lobby still showed your old name, because the connection kept the name it had when it opened. It now uses your current name.

### Tests
- **New:** tests for stacked tokens with different moustaches (rules, server, bot, and in the browser), the new award, and renaming before joining a lobby. The rename test fails without the fix.

## 2.3.1

### Fixed
- **The board no longer shifts up and down during a game.** It only stays still if the areas above and below it keep their height, and they didn't:
  - **The dice queue:** grew by 18 px when dice appeared in it.
  - **The hint line:** grew a second line for longer hints (such as "Time's up…").
  - **The take-back button:** added a row.
  - **Player chips:** grew when a ping label appeared under an avatar.

  These now all have fixed heights, and the take-back button takes the hint's place. Measured on 390×844 and 360×640 screens, the board stays in one place through a whole game. Only the tokens move, including the heavy moustache hops and the board shake.

### Tests
- **Browser checks:** the board must not move between turns, or through 4.4 s of a bot battle.

## 2.3.0

### Added
- **Watching (spectators).**
  - **Who:** up to 4 people per lobby can watch without a seat, and they're in the lobby's voice chat.
  - **Joining to watch:** tap a lobby card and choose **👀 Watch**. That works even when its game is running or its seats are full. It needs the lobby password.
  - **From a seat:** **👀 Watch instead** gives up your seat between games; **Sit here** takes one again.
  - **Watching a game:** spectators see it live with a *👀 Watching* tag and can't roll or move; the server refuses it. **Stop watching** in the game menu leaves the lobby.
  - **The host can watch** and still runs the lobby.
- **Bot battles:** the host watches, taps **🤖 Fill open seats with bots** and **🤖 Start bot battle**.
  - **Full speed:** with no person seated the bots don't pause to "think", and everything on the board runs at 0.4× its normal length. Early on, when most turns are a roll with nothing to move, that's about 0.8 s per turn instead of 3.3 s.
  - **Afterwards:** the bots stay seated for the next round, and the results say "Bot Blue wins the bot battle".

### Changed
- **Much less data:**
  - **Game messages are compressed:** a phone watching a whole 4‑bot game now receives about 51 KB instead of about 1.4 MB, roughly 28× less.
  - **Voice:** uses silence suppression (DTX) and error correction (FEC). Relayed voice skips silent packets.
  - **App files are sent brotli-compressed:** 53 KB instead of 201 KB per update.
- **Fewer repeated messages:**
  - The lobby list goes out only when it changes; before, every phone got it again whenever anyone got ready or went offline.
  - Ping stats go out only when they change (at least every 15 s). Pings are shown to the nearest 5 ms between 50 and 200 ms, and to the nearest 10 ms above that.
- **Connects on more networks:** if a network blocks WebSockets, the app falls back to plain HTTP requests instead of failing.

### Tests
- **New:** tests for spectators (joining, sitting, hosts, cleanup, restarts), the speed of bot battles, watching over real sockets, a whole bot battle, compression being negotiated, the lobby list and ping stats not being re-sent, compressed app files (including path escapes), silent voice packets, and a browser run of watching and a bot battle.

## 2.2.0

### Added
- **🥸 Most macho award:** goes to whoever brings the most moustached tokens home. A token counts if it has captured someone and hasn't been captured since (being captured shaves it). It also shows as a **Macho** column in the match stats. Games saved before this count it as 0.
- **Browser smoke tests** (`npm run test:e2e`): two phones in headless Chrome play through "+ Bot" on a seat, a bot swap, both ways of choosing at the home turn, and the results screen with the macho award.

### Changed
- **The "home or round again" choice is clearer.**
  - **Option cards:** a **Which way?** sheet has two cards coloured like the trails on the board. **🏠 Head home** shows the squares left and that it's safe there. **↻ Go round again** shows who it would capture on landing, or that it can be caught. It doesn't say how far the extra lap is; that risk is the player's to judge.
  - **Not now:** closes the sheet without moving, so you can pick another token or die.
  - **Tap the board:** the gold and blue markers at the end of each trail can be tapped to go that way without the sheet.

### Fixed
- **Oversized or broken requests get a proper error:** a request body over 4 KB now gets `413` and broken JSON `400` (as JSON the app understands). Before, Express answered with its own HTML error page, because the JSON parser sat outside the API's error handler.

### Tests
- **New unit tests:**
  - loading the config: the first-run copy of `config.example.json`, every environment override and invalid or broken files
  - the API's 413, 400 and 404 answers
  - how tokens stack on a square, including a second-lap token with a first-lap one, and tokens in base
  - the signal bars and ping labels
  - when "Update now" is offered
  - the macho stat and award
- **Coverage:** all tests together now cover 68% of statements. Most server and shared rules files are at 85–100%. Most of what's left is screen code, which the browser smoke tests cover instead.

## 2.1.1

### Fixed
- **"+ Bot" adds the bot on the seat you tapped.** It used to land on a random free seat: the message never said which seat, which went unnoticed until seat colours became random in 1.6.0.
- **A bot's name always matches its seat.** After swapping colours with a player it kept its old name ("Bot Red" on the green seat). Lobbies saved with a mismatched name are corrected when the server restarts.
- **The "home stretch or another lap?" confirm closes if the turn moves on** (for example when the timer plays it). Before, it stayed open and tapping it showed an error.

### Tests
- Added tests that check what the screen promises, not just each server function: "+ Bot" on a chosen seat, bot names after swaps and restarts, cancelling a swap request, and taking a seat back from the bot after missed turns.

## 2.1.0

### Added
- **Second lap:** a token about to turn into its home stretch on its first lap can go round the board once more instead.
  - **Choosing:** the board shows a branching path (a gold trail into the home stretch, a blue one round again with a ↻ marker). Tapping the token asks **🏠 Head home** or **↻ Go round again**.
  - **On the second lap:** the token moves, captures and can be captured like any other, wears a dashed white ring, and turns home at the end. It can only go round once.
  - **Bots and the timer's auto-play:** they head home, unless going round would capture someone.
  - **Enforced by the server:** older phones that don't send a choice always head home.

### Changed
- **The moustache grows sooner and with more punch:** it waits 2 seconds (was 3) once the token is still, then grows in over 1.4 seconds (was 2) with a big first pump up to twice its size before it settles.
- **"In danger" now counts second laps:** an opponent about to turn home can still threaten tokens past its turn, because it may go round again.

### Fixed
- **Stricter message checks:** the server's check of incoming messages no longer treats built-in object names (such as `toString`) as allowed fields.

## 2.0.1

### Changed
- **A longer pause before the moustache grows:** after a capture, once the token is still, it now waits 3 seconds (was 1) before the moustache grows.
- **The moustache grows slowly:** the old moustache fades out while the new one grows in over 2 seconds, swells slightly past its size and settles back, with a slow squash of the token. Before, it was a quick 0.7-second pop.
- **The moustache twitches more often:** the occasional idle flick comes 10% more often (every 3.3–5.5 s instead of 3.6–6 s). The flick itself is unchanged.
- **The moustache pumps when it twitches:** with each idle flick it puffs up, bounces once and settles (approved on the Moustache Twitch review page).

## 2.0.0

Version 2 brings together everything since 1.0: lobby voice chat that also works across mobile networks, the moustache and heavy-token effects, first blood, awards and match stats, colour swaps, signal and ping, and in-app updates.

### Changed
- **Update now is only available when there is an update:** while the phone already runs the server's version, the button is disabled and reads "✓ Up to date" ("Checking…" before the server has said which version it runs).
- **The moustache grows a moment later:** after a capture it waits until the token is still (its reaction face has ended and it isn't hopping), then pauses 1 second before growing, so nothing hides the growth. If another reaction starts during the pause, it waits again.

## 1.8.0

### Added
- **Voice through the game server:** when two phones can't connect directly (typically Jio mobile data against IPv4-only Wi-Fi), voice for that pair goes through the game server after 8 seconds, with about 0.2 s of extra delay.
  - **What it needs:** nothing on the router; it works anywhere the game works.
  - **The audio:** Opus at the lobby's quality setting, with its own limit so it can't trip the game's flood protection. Mute stops it.
  - **Lateness:** a backlog after a network stall is skipped, so delay stays short.
  - **Back to direct:** the direct link keeps retrying and takes over again once it connects.
- **Voice Details shows IPv4 and IPv6:** each phone's routes are split by IPv4 and IPv6. It says plainly when one phone can only be reached over IPv6 and the other only over IPv4, so a direct link is impossible.

### Changed
- **The Update app row sits in the bottom bar,** just above **Create lobby**.

## 1.7.0

### Added
- **Moustaches:** every capture grows the capturing token's moustache a level: a bold chevron, then a horseshoe, a handlebar, and a giant bushy imperial at 4 kills.
  - **Motion:** it twitches now and then, flaps with each hop, and pops up to the next size after a capture.
  - **Losing it:** a captured token goes home clean-shaven.
  - **Same on every phone:** the server counts kills per token, so every phone shows the same moustache.
- **Heavy tokens:** each kill makes a token hop more slowly and heavily: ×1.35, ×1.8, ×2.5, then ×3.5 at 4 kills.
  - **Hops:** heavier tokens crouch and squash more, hop lower, and jiggle to a stop.
  - **Board:** it shakes on their landings from the first kill, and dust flies from 2 kills.
  - **Timing:** bots and turn timers wait for the slower moves.

- **Update app:** a button on the home screen, under the lobbies, shows the app's version.
  - **When an update is ready:** after the server is updated, it highlights with "v… is ready" and **Update now**.
  - **What tapping it does:** the browser drops its saved copies of the game's files and deletes any offline caches, then the game reloads from the server and says which version it's on.
  - **What it keeps:** logins, device access and a game in progress.

### Changed
- **The main page is always checked with the server** (`Cache-Control: no-cache`), so a normal reload already picks up a new build. The built files keep their year-long caching, since their names change with every build.
- **Every token now hops with squash and stretch:** it crouches, springs up, lands with a squash and rebounds, rocking side to side. This replaces the old scale-up hop. One square's hop now takes 170 ms instead of 150 ms.

## 1.6.0

### Changed
- **Random colours in the lobby:** the host is no longer always red, and joiners no longer get the next colour in order. Everyone, and every bot, starts on a random free colour picked by the server with `crypto`.

### Added
- **Swap colours in the lobby:** tap **⇄ Swap** on another player's seat to ask them to trade colours, with no need to leave and rejoin.
  - **The prompt:** the other player sees who would become which colour, with a 20-second countdown, and can answer **Swap** or **No thanks**.
  - **The swap:** both colours change at once for everyone, and ready status is kept.
  - **Results:** the asker sees the result (swapped, declined, or no answer) and can cancel while waiting.
  - **Bots:** swapping with a bot happens immediately.
  - **Both asking:** two players asking each other just swap.
  - **Checked on the server:** a request is refused if either colour changed since it was made, and it ends if either player leaves, moves seat, or the game starts.

## 1.5.1

### Added
- **More token reactions:** there are four reactions for each moment, each a different face with its own animation. They're picked at random and never repeat back to back.
  - **Star squares:** 😌 😎 🥳 😇.
  - **Capturing:** 😋 🤤 😈 😏.
  - **Being captured** (new: the captured token now reacts on its way home): 😵 😭 😱 😖.
  - **In danger** (new): when an opponent gets 1–5 squares behind a token, the token reacts once: 🏃 😰 🥶. It isn't in danger on safe squares, in its home column, or when the opponent would turn off into its own home column first.
  - **Slower:** all reactions play 5% slower (1.7 s to 1.785 s).
- **No repeated faces:** every reaction face is used for only one moment. The "Most cells travelled" award is now 👣, so 🏃 only means running away.
- **Voice over cellular, using a TURN relay:** set `voice.turn` (relay URLs plus a shared secret, as used by coturn and most hosted relays) and the server gives each player a short-lived relay login when they join voice. The secret never reaches the phones. See README → Voice chat.
- **Late routes are passed on:** a phone's network routes found after its offer or answer went out (often relay routes on cellular) are now sent to the other phone in small batches, instead of being lost.
- **Voice "Details":** a button in the voice section on the lobby screen and in the game's ☰ menu.
  - **Per player:** the link's state and for how long, who calls whom, and the network routes each phone offered (local, hidden local, internet, relay).
  - **Explanation:** which route worked, and what is most likely wrong, in plain words.
  - **Copy report:** copies all of it for troubleshooting.

### Fixed
- **Voice signalling errors are no longer silent:** if the server refuses a voice offer or answer, the phone now marks that link failed and redials, instead of waiting forever.

## 1.5.0

### Added
- **First blood:** the game's first capture shows a **FIRST BLOOD** banner on every phone, showing who captured whom, with its own sound and vibration.
  - The server marks the capture, so it shows correctly even after a reconnect.
  - Bots and turn timers wait for the banner to finish.
- **End-of-game awards and stats:** the results screen now shows awards for most cells travelled, most tokens captured, most sixes, most revenges taken, and first blood (ties are shared).
  - It also has a stats table for every player, with the best in each column highlighted, and each player's award icons on the podium.
  - The server counts the stats as the game is played and saves them with the game.
  - A *revenge* is capturing a player who had captured you and whom you hadn't paid back yet.
  - The results screen now scrolls when the content is taller than the phone.
- **Wins in the lobby:** each player's lifetime wins (🏆) are shown beside their name and update as soon as a game ends.

## 1.4.1

### Changed
- **Dice-roll sound:** now built from wooden clacks that land closer together and quieter as the die settles, over a faint rolling rumble. The 1.4.0 version used pure tones, which sounded robotic.
  - The clacks are made from noise shaped by the resonances of wood, so they sound like a real die.
  - They stay clear of the harsh treble: about 5% of the energy is above 2 kHz, against 82% in the original sound.
- **Six-streak fire:**
  - It now burns along the floor under the dice queue, on the left, and fades out before the dice, instead of burning around the dice: warm amber on the first six, taller deeper orange on the second, like a classic fire.
  - It sits behind the dice and queue without catching taps, and only runs during a streak.
  - It's drawn as soft rising tongues with no bright dots or rings, and has its own palette for light mode.
- **The cube's glow is back to the colour of the player whose roll it is.** With the fire on the floor, the two can't be confused.

### Fixed
- **Lobby flicker:** since 1.4.0 the lobby rebuilt every seat card on each ping update (every 3 seconds) and each voice change. That replayed the cards' entrance animation and could swallow a tap on Ready, Sit here or Kick. Ping, signal bars and mic badges now update in place, and the cards animate in only once. The voice panel's buttons are rebuilt only when they actually change.
- **Game screen redraws:** the same kind of fix as the lobby, applied to the game screen.
  - **Queued dice:** dice already in the queue no longer pop in again on every update; only a newly rolled die does.
  - **Player cards:** built once. After that only the ping, signal bars, mic badge or status that actually changed is updated, and the turn-timer bar restarts only for a new turn, not every 3 seconds.
  - **Turn banner, hint and landing markers:** redrawn only when they change.

  Measured over a turn, queue pop animations went from 8 to 2, and banner rebuilds from 24 to 2. With two players idle for 10 seconds, the only changes left are the ping value and signal bars when they actually change. The results screen was already steady.

## 1.4.0

### Added
- **Signal bars and ping for every player:** shown on the lobby seats and the game's player cards. The server pings each phone in a lobby every 3 seconds, times the reply itself, smooths the result, and sends each lobby one update.

### Changed
- **Voice quality steps are now 6, 12, 24 and 48 kbps** (default 24). Browsers refuse to encode voice below 6 kbps, so 6 is the lowest possible. Before, the steps were 16, 32, 48 and 64.
- **Softer dice-roll sound:** warm wooden knocks that slow down as the die settles, replacing the bright noise bursts. Measured, the sound's brightness centre dropped from about 3.7 kHz to about 0.5 kHz.
- **Six-streak flames:**
  - They are now violet for the first six and fuchsia for the second, so they can't be mistaken for a player's colour. While a streak burns, the cube's "your roll" glow takes the flame's colour too.
  - The flame is drawn as soft particles that rise, drift inward and fade, so it flickers like a real flame. It's kept subtle.

## 1.3.0

### Added
- **Admins can close lobbies:** the admin panel has a new **Lobbies** tab that lists open lobbies and their players. **Close lobby** works even mid‑game. Everyone in it goes home with "An admin closed the lobby", and a game in progress ends without counting.
- **Change your own name:** tap your name or avatar on the home screen. Lobbies and games in progress show the new name right away.
- **Install app:** a button on the splash screen and in the home screen's ⋯ menu, when the browser offers it. The installed app opens fullscreen without the browser's "swipe to exit full screen" bubble, which a web page can't hide. It needs a trusted certificate.

### Fixed
- **The keyboard no longer covers text fields:** this covers the access code, sign‑up, create lobby, join lobby, rename and admin forms.
  - **Android:** the page shrinks above the keyboard.
  - **iPhone and other browsers:** the app and its dialogs are fitted to the area above the keyboard.

  In both cases the field you're typing in scrolls into view.
- **No false "Turn your phone upright":** typing on an upright phone, for example the lobby password, no longer brings up the overlay. It now checks how the phone is actually held, and never shows while you're typing. Before, the keyboard made the page wider than tall, which looked like a phone held sideways.

## 1.2.0

### Fixed
- **Voice after a lost connection:** after a dropped connection, some players could go silent for others. Two causes:
  - A phone's microphone could stop, which iOS does when the phone is locked or another app is opened. That player still showed as unmuted but sent nothing.
  - A connection that broke on one side was never redialled.

  Each phone now runs a watchdog that redials broken or stuck links and gets a fresh microphone when needed. Only one phone of each pair dials (the lower user id; the other "rings"), so phones reconnecting together can't cross their calls.
- **Blocked playback:** incoming voice that the browser refused to play starts on the next tap.
- **Bluetooth earphones:** connecting or removing Bluetooth or wired earphones during a call now moves voice to them, or back to the phone. Before, the audio stayed on whatever was in use when you joined.

### Added
- **Rejoin voice** button for everyone, on the lobby screen and in the game menu, with a status line such as "Talking with all 3 players".
- **Host voice controls:**
  - **Restart for everyone** rebuilds every phone's voice connections.
  - **Turn off / Turn on** switches voice chat off or on for the whole lobby.

### Changed
- **Voice quality:** only the lobby host can change it. Other players see it locked.

## 1.1.0

### Added
- **Voice chat for each lobby:** everyone in a lobby joins it automatically and stays connected through matches and results.
  - A mute-myself button is on the lobby, game and home screens.
  - Mic badges next to names show who is live, muted or still connecting.
  - Voice quality is 16, 32, 48 or 64 kbps. Any player can change it, and it applies to everyone.
  - Players with a blocked microphone join listen-only.
  - Audio goes directly between phones (WebRTC). STUN and TURN servers are set in `voice.iceServers`.
- **Fullscreen button on the game screen**, alongside the one on the home screen.
- **Effects:**
  - The first six puts a blue flame on the dice and the second a red-yellow flame, each with its own sound.
  - Three sixes show a sad 😩 with a sad trombone.
  - A token landing on a star square chimes and briefly turns into 😌 or 😎.
  - A capturing token briefly turns into 😋 or 🤤 with a slurp.
- **Clearer next move:** the die your next tap will use is lifted, outlined in your colour and tagged **USE**. Dice that can't move anything are greyed out, and the board marks where each glowing token would land.
- **Version number** on the splash screen and in the server's startup message.

### Changed
- **Bonus roll on reaching home:** a token reaching home earns a bonus roll, like a capture. A player's last token doesn't, because that player has finished.
- **A useless six ends the turn:** when all of a player's remaining tokens are in the home lane, a 6 can't be used. It now ends the turn instead of giving another roll.
- **Dice theme:** a light cube with a glow in dark mode, and a dark cube with a shadow in light mode. The cube's edges are now solid, and the "your roll" glow follows the cube's shape instead of a square box.

## 1.0.0

First release:
- realtime multiplayer Ludo for phones in portrait
- HTTPS
- the access-code gate
- accounts without passwords
- admin panel
- password-protected lobbies
- bots
- reconnecting and resuming games
- dice rolled on the server with `crypto`
- the queued-sixes penalty
- `setup.sh`
