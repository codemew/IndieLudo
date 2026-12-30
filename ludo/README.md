# Ludo

Four realtime board games for phones, played in the browser on a 2D or a 3D board, as each player likes:

- **🎲 Ludo**, with 4, 5 or 6 players, Team-up, power ups, golden tokens and portals ([rules](#rules))
- **🐍 Snakes & Ladders**, with surprise boxes, bumps and a choice of dice ([rules](#snakes--ladders))
- **🏙️ Business**, a property game round the cities of India: buy, build, trade, auction, and bankrupt your friends ([rules](#business))
- **♟️ Chess**, for two with clocks; and the **chess school**, behind a learning code: a computer opponent with a teacher beside you who explains, asks, and remembers what you still have to learn ([more](#chess))

The server is the authority for everything: it rolls every die with Node's `crypto`, checks every move and runs every timer and bot. Phones only send what their player wants to do, such as "roll", "move die *n* with token *t*" or "buy".

## Setting up a new host machine

Copy this folder to the machine (or `git clone` it) and run:

```bash
./setup.sh            # asks for the two passwords (Enter accepts a generated one)
./setup.sh --yes      # no questions: random passwords, printed at the end
./setup.sh --service  # also install a systemd user service that starts on boot (Linux)
./setup.sh --test     # also run the test suite
./setup.sh --devinstall  # a developer machine: install only what's missing to develop, debug and test (see below)
```

The script:
- checks for Node.js 22.13 or newer, which has `node:sqlite` built in. If Node is missing or too old, it installs Node 24 without root:
  - Linux and macOS without Homebrew: through [nvm](https://github.com/nvm-sh/nvm)
  - macOS with Homebrew: through Homebrew
  - Alpine: through `apk`
  - Android Termux: through `pkg`
- installs the npm packages
- creates `config.json`, readable only by you, and replaces the default passwords
- builds the app
- offers to open the ports if ufw or firewalld is active
- prints the addresses to open on phones

Running it again is safe: steps that are already done are skipped.

## Quick start (manual)

```bash
npm install
npm run build
npm start
```

On the first start, `config.json` is created from `config.example.json`. **Change both passwords in it before you share the game** (`setup.sh` does this for you).

The terminal shows the addresses to open and the access code:

```
Ludo is running. Open on your phones:
  https://localhost:3443
  https://192.168.1.20:3443
  (http on :3000 redirects to https)

┌──────────────────────────────┐
│  LUDO ACCESS CODE:  482 913  │
└──────────────────────────────┘
```

Open the `https://<LAN-IP>:3443` address on each phone. The certificate is self-signed, so each phone shows a warning once: tap **Advanced → Proceed**. For HTTPS with no warnings, see [HTTPS](#https).

While the server runs, you can type these commands into it:

| Command  | What it does                                     |
| -------- | ------------------------------------------------ |
| `code`   | Shows the current access code                    |
| `rotate` | Makes a new access code                          |
| `quit`   | Stops the server                                 |

### Development

On a new Linux machine, one command installs everything the commands below need:

```bash
./setup.sh --devinstall
```

It adds what is missing (system packages, Chrome) and leaves everything else alone, so it is safe to run again. The one exception is the npm packages: when any is missing or damaged, `node_modules` is deleted and rebuilt from `package-lock.json`. Extra packages you installed by hand (`npm i tool --no-save`) don't count as damage, but they are lost if that rebuild happens. It sets up no `config.json`, build, firewall or service (that's the host setup above).

| What | Why |
| ---- | --- |
| Node.js 22.13+ | The same check and install as the host setup (nvm, or `apk`/Homebrew/`pkg`) |
| npm packages, **including the dev tools** | vitest, happy-dom, puppeteer-core, tsx, vite, typescript, concurrently and the coverage tool. Installed with `npm ci --include=dev`, so `package-lock.json` is never changed (if `package.json` was edited without the lockfile, `npm ci` fails: run `npm install` once) and a `NODE_ENV=production` in your shell doesn't leave them out. No compiler is needed: nothing here builds native code |
| Google Chrome (or Chromium) | The browser tests drive it headless, with a fake microphone. Found through `CHROME_PATH`, then `/usr/bin/google-chrome`, `chromium`, `chromium-browser`. On Debian and Ubuntu on x86_64 the script installs Google Chrome's own `.deb`, which brings every library Chrome needs. **That also adds Google's apt repository and signing key** (`/etc/apt/sources.list.d/google-chrome.list`), so Chrome updates with apt. A Chrome that is found but doesn't start headless, such as Ubuntu's snap stub, is treated as missing. Elsewhere it installs the `chromium` package (Debian, Raspberry Pi OS, Fedora, Arch, openSUSE, Alpine). Ubuntu on other CPUs has no usable Chromium (its package is a snap), so install a Chrome yourself and set `CHROME_PATH`. The script checks that the Chrome it finds really starts headless |
| `alsa-utils` | Its recordings in `/usr/share/sounds/alsa/` are the voice the browser tests play into the fake microphone. Without them the voice browser tests are skipped |
| Emoji and Liberation fonts | The app is full of emoji; Chrome needs the fonts to draw them, which shows in screenshots (`E2E_SHOTS=dir`) |
| `git`, `curl`, `ca-certificates` | Cloning, and fetching nvm and Chrome |
| NSS tools (`libnss3-tools`) | `npm run cert:mkcert` uses them to trust its certificate authority (HTTPS without the warning) |

It was run on Ubuntu 24.04 (`apt`). Fedora, RHEL, Arch, openSUSE and Alpine use the same list under their own package names but haven't been tried. If anything can't be installed, the script says what is still missing at the end and exits with 1. On macOS and Termux it only does the npm packages.

Not something a script can install: two voice tests (`tests/sfu.integration.test.ts`, "internet first") need a network interface with a private address such as 192.168.x.x or 10.x.x.x, so they fail in containers that only have a public one.

```bash
npm run dev     # backend (tsx watch) + Vite with HMR on https://<LAN-IP>:5173
npm test        # all unit and integration tests (the client screens run in happy-dom)
npm run test:coverage  # the same, with line coverage; fails below 80% overall or 95% for src/shared and src/server
npm run test:e2e  # builds, then plays the lobby, all four games, the chess school, Team-up, wildcard, voice and results screens in headless Chrome (CHROME_PATH to pick one; skipped if none is found)
npm run typecheck
```

## How players get in

1. **Splash:** the player taps *Tap to play*. That one tap turns on fullscreen, locks portrait where the browser allows it, unlocks sound, and keeps the screen awake while the app is open. The home screen and the game screen also have a fullscreen on/off button.
   - **The browser's fullscreen bubble:** each time a page goes fullscreen, the browser briefly shows "*site* is now full screen, swipe down to exit". No web page can hide that bubble. To get rid of it, install the app:
     - **Android Chrome:** tap **📲 Install app**, on the splash screen or in the home screen's ⋯ menu.
     - **iPhone:** use Share → **Add to Home Screen**.
   - **After installing:** open the game from its home‑screen icon. It then opens fullscreen with no bubble and no browser bars.
   - **Certificate:** Chrome only offers to install over a trusted certificate (mkcert or a real one; see [HTTPS](#https)), not the self‑signed one.
2. **Access code:** a new phone enters the 6‑digit code from the terminal. **Each phone needs a code only once.** The phone gets a permanent device token, saved in `localStorage` and in an HttpOnly cookie. It stays verified when the code changes, when the server restarts, and when its account is deleted or its session revoked. The code is needed again only if an admin taps **Revoke device**, or if the browser's data is cleared.
3. **Name:** the player picks a username. There is no password, and the phone remembers the session, so reopening the page goes straight into the app.
   - **Changing it later:** tap your name tag at the top of the home screen (or ⋯ → Edit my profile). Your seat in the lobby, and in a game in progress, shows the new name to everyone at once.
   - **Avatars:** the same profile screen has 36 animals and pets to pick from (or none, to keep the first letter of your name). Your pick shows on the home screen and above your seat in the lobby, on your player card in the game and on the results podium, on every phone, and changes there the moment you save it. Bots keep the 🤖.
4. **Lobby:**
   - **Which game:** the home screen shows the four games; tap one, or **＋ Create lobby**, and pick it in the dialog. In the lobby the host can still change it: only that game's own rules are shown, **📖 How to play** explains it in a few lines, and choosing another game asks everyone to tap ready again. The lobby list says which game each lobby plays. Seats, bots, watching, bot battles, voice chat, reactions and the abandon vote work the same in all of them.
   - Creating a lobby needs the creation password (`lobbyCreatePassword` from `config.json`, or one an admin set in the panel) and a lobby password of the creator's choosing. Friends join with that lobby password.
     - **Asked once per account:** after one correct entry the server remembers the account, and from then on it creates lobbies without the creation password, on any phone (the dialog says *✓ You can create lobbies without the creation password*). A new creation password (set in the admin panel, or changed in `config.json` while the server is down) forgets every remembered account, and an admin can forget one; the dialog then asks for it again.
   - **Home without leaving:** **‹** in the lobby goes to the home screen and keeps your seat. The home screen shows *You're in · your place is kept* with the lobby's name; tap it to go back. **🚪 Leave lobby** (under the seats) leaves for good. Joining or creating another lobby from the home screen leaves the one you are in, and its dialog says so.
   - **The host leaving:** with others in the lobby, the host is asked to **Close for everyone** or **Leave, keep it open** (the next player becomes host). Closing sends everyone in it home, with *"Family was closed by the host."* Only between games: during one, leaving hands the seat to a bot as before.
   - Everyone, the host included, starts on a random free colour, picked by the server. Players can then move or swap, and tap ready. The host can add a bot to any open seat with that seat's **＋ Bot** (a bot is always named after its seat, e.g. "Bot Green"), and then start the game.
   - **Swapping colours:** tap an open seat to move there, or **⇄ Swap** on another player's seat to ask them to swap.
     - **Asking:** they get a prompt showing who becomes which colour, with 20 seconds to answer. You can cancel while you wait.
     - **Accepting:** both colours swap at once for everyone, and ready status is kept.
     - **Bots:** swapping with a bot happens immediately.
     - **Both asking:** if two players ask each other, they just swap.
     - **When a request lapses:** if either player leaves, moves to another seat, or the game starts.
   - **Watching:** up to 4 people per lobby can watch without a seat, and they're in its voice chat too.
     - **Joining to watch:** tap a lobby card and choose **👀 Watch**. That's the only way into a lobby whose game is already running (its card says *In game · 👀 Watch*) or whose seats are all taken. Watching still needs the lobby password.
     - **From a seat:** tap **👀 Watch instead** between games; **Sit here** on an open seat takes one again.
     - **In a game:** spectators see every move live, with *👀 Watching* in the hint line, and can't roll or move anything; the server refuses it. **Stop watching** in the game menu leaves the lobby.
     - **The host can watch too**, and still adds bots, kicks and starts the game.
   - **Bot battle:** the host taps **👀 Watch instead**, then **🤖 Fill open seats with bots**, then **🤖 Start bot battle**.
     - **Speed:** with no person seated, the bots play at full speed. They don't pause to "think", and every animation and pause runs at 0.4× its normal length (`BOT_BATTLE_TEMPO` in `src/shared/types.ts`). The server waits out the same shortened animations, so every phone keeps up.
     - **Afterwards:** the bots stay seated, so the next battle is one tap away. After a normal game the bots leave as before.
5. **Admin:** tap *Admin login* and enter `adminPassword`. The admin panel can:
   - list, search, rename and delete users
   - list open lobbies and **close** any of them, even mid‑game. Everyone in it goes back home with a notice, and a game in progress ends without a result.
   - give any lobby a new join password (**🔑 Password** on its row). Whoever is in it stays; anyone joining from then on needs the new one.
   - **Users** tab: **↺ Reset stats** for one player, or **↺ Reset everyone's stats**: wins and games played back to 0 (the match history stays).
   - **History** tab: every finished match; **Delete** one, or **🗑 Delete all** to clear the whole match history for everyone (games being played are kept).
   - **Passwords** tab: set a new lobby creation password (it replaces the one in `config.json` until you choose **Use the password from config.json again**; it is stored hashed), and see the **remembered hosts**, the accounts that create lobbies without it, with **Forget** for each. A new creation password forgets them all.
   - revoke sessions and devices
   - **Codes** tab: show the access code and the learning code (it opens the [chess school](#the-chess-school) on a device), and make a new one of either
   - **Board theme:** an admin in a game, playing or watching, can change its board for everyone; see [The table](#the-table-2d-or-3d-themes-and-reactions).
   - **Next roll (a test aid):** an admin who is playing has **🎲 Next roll** in the ☰ game menu, with *Normal* and 1 to 6. Pick one and the next roll of their own seat is exactly that, not from the random source. It is used once (the menu goes back to *Normal* by itself, and a dot on ☰ shows while one is set), and it is also used if their turn is played for them after a timeout. It is for testing on your own devices: the item is not in anyone else's menu (a host who isn't an admin included), the server refuses the request from anyone who isn't an admin (and logs it), and no other player, bot or spectator is told: the roll looks like any other, only the admin's own phone hears that it was used. The rolls still count in that game's stats (so *Dice luck* for the admin reflects them).

## Rules

These are Ludo's rules; the other games have their own sections: [Snakes & Ladders](#snakes--ladders), [Business](#business) and [Chess](#chess).

- **Board:** the host picks **4, 5 or 6 players** in the lobby (new lobbies start at 4). A game can start with fewer players than seats; the empty seats are skipped.
  - **4 players:** the classic square board. Turns go clockwise: red → green → yellow → blue.
  - **5 players:** a pentagon in the middle with five arms. Red → green → yellow → blue → purple.
  - **6 players:** a hexagon with six arms. Red → green → yellow → blue → orange → purple, so warm and cool colours alternate.
  - **The same arms everywhere:** each arm is 3 squares wide and 6 long, with the start square, the star and the 5-square home column where they are today, and 13 track squares per player. A lap is 52, 65 or 78 squares, and from start to home is 56, 69 or 82 steps. The bases sit in the gaps between the arms.
  - **On the phone:** the 5- and 6-player boards are wider than the square one, so their squares are about 79% and 87% of the 4-player size. With three players to a row, the player cards are smaller.
  - **Shrinking the board** in the lobby is refused while more players are seated than it holds. Anyone on purple or orange moves to a free colour.
- **Mode:** the host picks **🎲 Classic** (everyone for themselves) or **🤝 Team-up** in the lobby. Team-up is only on the 4-player board. See [Team-up](#team-up).
- **The dice:** only the player whose turn it is sees the dice in the dock and can tap it. Everyone else sees that player's dice roll over their base on the board, and their rolls appear in the queue. Bots' dice roll over their bases too.
- **Colours** belong to players. Every phone draws each player in the same colour on the same board orientation.
- **Leaving base** takes a 6.
- **Finishing** takes the exact roll; a die that would overshoot cannot be used.
- **Second lap:** a token about to turn into its home stretch on its first lap may go round the whole board once more instead.
  - **Choosing:** the board shows a branching path, a gold trail into the home stretch and a blue one round again. Tap the gold or blue marker at the end of a trail to go that way, or tap the token: a small see-through speech bubble opens on its square with two round pictures, a gold **🏠** (head home, safe from capture) and a blue **↻** (go round again), coloured like the trails and with no text. The bubble sits on the side of the token that leaves the markers uncovered, so they stay tappable while it is open (that tap closes it and moves). Its words are in the labels (read out by screen readers, and shown as a tooltip with a mouse): how many squares to finish, and that going round again uses the token's one extra lap, so it can't make a wildcard entry later. Tap one to go that way; tap anywhere else (that tap only closes it), or press Esc, to close it without moving.
  - **On the second lap:** the token moves, captures and can be captured like any other, and wears a dashed white ring. At the end of that lap it turns home; it can't go round a third time.
  - **Two laps at most:** each token gets one extra lap. Going round again uses it, and so does a [wildcard entry](#wildcard-entry). A token captured during its second lap starts over fresh, with its extra lap back.
  - **Bots and the timer:** they head home, unless going round would capture someone.
- **Safe squares** are each player's start square and star (8 on the 4-player board, 10 or 12 on the others). No token can be captured there.
- **Vote to abandon:** the host can ask everyone to drop the game, from the game menu (**🗳️ Vote to abandon the game**, with a confirm). A bar opens under the top on every phone in the game: who asked, each player's answer, the yes count and the seconds left, with **Yes, abandon** and **No, play on** for those who haven't answered. Every seated person votes (bots don't); the host's own answer is yes.
  - **All yes:** the game is abandoned. Nobody wins or loses, nobody's wins or games played change, it is deleted and never shows in the match history, and everyone goes back to the lobby (ready to start another).
  - **One no, or 45 seconds without everyone answering:** the vote ends and the game goes on; everyone is told who said no. A player who leaves the game stops counting; a host playing alone with bots abandons at once.
- **Surrender:** a player can give up at any time, not just on their turn, from the game menu (**🏳️ Surrender**, with a confirm).
  - **Their tokens:** any not yet home go back to base, clean-shaven and greyed out, and a white flag waves over that base on every phone. Nobody can capture them any more.
  - **The game:** the player takes no more turns and can watch the rest. If only one player is left, the match ends there.
  - **Final places:** players who finished, then the last one still playing, then those who surrendered (the last to give up ranks highest). The podium marks them with 🏳️.
- **Your tokens sharing a square:** when they wear different moustaches (or one is on its last lap), the game always waits for your pick, so you can send a clean-shaven token forward and keep the macho one safe. Tapping either opens a small see-through speech bubble on that square, with each token drawn large (its moustache, and a dashed ring on its last lap) and no text. Tap one to move it; tap anywhere else (that tap only closes it), or press Esc, to close the bubble. Bots and the timer move the smaller moustache.
- **Capture:** landing on an opponent's token on any other square sends every opponent token on it back to base (two stacked tokens are both captured), and earns a **bonus roll** for each token captured. Capturing your own teammate earns no bonus roll. Each captured token also grows the capturer's moustache a level.
- **Reaching home:** a token that reaches home also earns a **bonus roll**. The exception is a player's last token, because that player has finished (with Turn sharing on, even that one earns it). Bonuses add up, and each one is used once the dice already queued have been played.
- **A useless six ends the turn:** when every token a player has left is in the home lane, a 6 can never be used, because even the first lane square plus 6 overshoots home. The 6 then ends the turn at once instead of giving another roll.
- **Queued rolls and the three‑sixes penalty:**
  - A 6 means the player rolls again. Each roll is added to a queue, and **no token moves until the queue is closed** by a roll that is not a 6.
  - A **third 6 in a row cancels the whole turn**. The queue is thrown away and play passes to the next player. Nothing had moved yet, so nothing needs to be undone.
  - Once the queue is closed, the player spends the dice in any order: tap a die, then a glowing token.
  - A die that can't move right now is kept, because it may become usable after another die is played. For example, with `[6, 3]`, the 6 brings a token out and then the 3 moves it.
  - When none of the remaining dice can move, they are all dropped and the turn passes.
- **Ranking:** players are ranked as they finish. The game ends when one player is left.

### Wildcard entry

A token that has reached home can be sent back to base to play it again: **hold your home triangle** (a short tap says to hold), or use **🃏 Wildcard entry** in the game menu, then pick one or more tokens and tap **Send back**.

- **When:** any time, also on other players' turns. It costs no roll and ends nobody's turn.
- **After finishing too:** a player with all four home may still do it while two or more others are playing. They give up their place (the players behind move up) and must bring all four home again to finish. When only one opponent is left, finishing ends the game at once.
- **The token:** goes to its base slot, keeps its moustache, and needs a 6 to come out. It is on its last lap now (dashed ring): it can't go round again, and it can't be sent back a second time. A token that went round again can't be sent back at all. So each player has at most four wildcard entries.
- **Home again:** it earns the home bonus roll again, counts again for Most macho, and the 🏠 Home stat counts every arrival: a player can finish with 5.
- **On every phone:** a hazard-striped **WILDCARD ENTRY · beware!** banner slams across the board, the token rises from home, spins and flies to its base, and lands with a thud and a shockwave, with its own sound (a whoosh, a boom, an ominous stab and a steel clang) and a vibration.
- **Bots** never make wildcard entries.

### Team-up

- **Teams:** 2 vs 2, diagonal partners: **Red + Yellow** against **Green + Blue**. Pick your team by your seat; the host can add a bot as a teammate or an opponent. All four seats must be filled.
- **Winning:** a team wins when both partners have all four tokens home; the game ends there. A partner who finishes first sits out (unless Turn sharing is on).
- **Turn sharing (optional):** the host can tick **Turn sharing** in the Team-up lobby. Then each die you roll can move one of your tokens *or one of your teammate's*. A partner who is already home keeps taking turns and rolls for the other, and if you finish mid-turn the rest of your dice can still go to your partner. Any token reaching home earns the mover a **bonus roll**, whoever's token it is, even a player's last one. Captures and home arrivals count for whoever moved; squares moved on a teammate's tokens are counted as help (not as your own Cells) for 🛡️ Guardian. Off by default.
- **Friendly fire:** you can capture your teammate's token. The app doesn't ask first (you are expected to know the rule); a "Friendly fire!" banner and its own sound mark it afterwards. The token goes back to base, you **don't** get a bonus roll, and your moustache **shrinks a level**, and it counts only for 🗡️ Backstabber, not as a capture, revenge or first blood. Bots do it only when they have no other move. Teammates aren't counted as threats.
- **Surrender:** concedes for the team: the match ends and the other team wins.
- **Results:** "Your team won!" for both winners; both get a lifetime win.

### Power ups (optional)

The host ticks **⚡ Power ups** in the lobby (any mode, any board). The five powers are each on the board at most once, never two of the same: on the 4-player board four of them, one on every star square (the one eight squares on from every start), and the fifth comes in when one is taken; on the 5- and 6-player boards all five, on five of the stars. Each is a **power-up**: a diamond tile showing its power's icon, so it can't be mistaken for a token; which power sits on which star is shuffled for every game. A token that **lands exactly** on a power-up takes its power (passing over doesn't), the tile disappears, and a round later (one turn for each player) a new one appears on a random star without one, with a power that isn't on the board. A token keeps its power **until it is captured or gets home**; landing on another power-up swaps it for the new one. Every power has its own badge on the token for as long as it lasts.

- **2× Double move:** the token moves twice the die (a 1 moves 2). When twice would overshoot its home, it moves as rolled, so it can always finish.
- **🛡️ Shield:** the first time an opponent lands on it, nobody is captured: the shield breaks instead (no bonus roll for the attacker). After that it is an ordinary token. A vampire goes straight through a shield and captures it.
- **👻 Invisibility cloak:** the token disappears from opponents' boards (and spectators'); only its owner, and in Team-up the owner's teammate, can see it, see-through. Its moves make no sound per square, only one ghostly whoosh, and on other phones that whoosh is all there is. It can still be captured by an opponent who happens to land on it, and then everyone sees it again. The server never sends an opponent where it is or how it moved, and bots play as if they couldn't see it either.
- **🧛 Vampire:** where the token passes the square where an opponent's tokens turn into their home column, it may turn in too (not into a teammate's). The app asks which way, with a crimson marker for the raid. Up there it captures the owner's tokens it lands on, and the owner's tokens coming up their own column can capture it. To get out it must reach that player's home with an exact roll; it then comes out on that player's start square and carries on round the board.
- **🧑‍🚀 Astronaut:** once, the token may float **backwards** by the roll instead of forwards, and it captures where it lands, like any move (not on a safe square, and a shield still saves its token). That move uses the power up; moving forwards keeps it. It can't go back behind its own start square, nor from its second lap into its first, but it can drift back out of its home column onto the track. The app asks which way, with an indigo marker and trail for the float; the token drifts back square by square, tilting and weightless, with a radio-crackle sound. Bots float back only to capture.

### Golden token (optional)

The host ticks **👑 Golden token** in the lobby. When the game starts, one token of each player is made golden at random; it wears a crown. It **leaves base on any roll**, not only a 6, and when it is captured it goes back to **its start square** instead of to base. A surrender or a wildcard entry still sends it to base. It works with Power ups too.

### Portals (optional)

The host ticks **🌀 Portals** in the lobby. When the game starts, two pairs of portals (three on the 6-player board) open on ordinary squares of the track, in other places each game; each pair has its own colour. A token whose move **ends** on a portal comes out at its twin, on the same lap, and captures there as if it had walked in. So the same pair is a shortcut for one colour and a long way back for another. Passing over a portal does nothing. The markers show where a move really ends, bots count it in, and it works with Power ups, Golden token and Team-up.

**Timers and bots:**
- Rolling has `turnTimeoutSec` (30 s); choosing a token after the roll has the shorter **time to move**: the host sets it in the lobby with a slider, 5 to 10 seconds a second at a time (it starts at the server's `moveTimeoutSec`, 5 s); changing it doesn't undo anyone's ready. When either runs out, the server plays **the rest of that turn** for the player (rolls and moves), at bot speed. The player can tap to take over again at any point.
- A missed turn shows as "missed n/5" on the player's chip. After **5 missed turns in a row**, or after `disconnectGraceSec` offline, a bot takes over the seat. The player gets the seat back by reconnecting, by making a move, or by tapping *take back*.
- When the only possible move is obvious, the server plays it after a short pause.
- Bots wait until every phone has finished animating the previous roll or move, then pause a little longer to "think". This makes bot turns easy to follow.

**Effects:**
- **Six streak:** the first six lights a warm amber fire along the floor under the dice queue (left side, fading out before the dice), and the second makes it a taller, deeper orange one, like a classic fire. Each has its own sound. The fire sits behind the controls without blocking taps. The cube keeps glowing in the colour of the player whose roll it is. Three sixes bring a sad face 😩 and a sad trombone.
- **First blood:** the first capture of a game slams a red **FIRST BLOOD** banner across the board on every phone, showing who captured whom, with a drum hit.

## Snakes & Ladders

2 to 6 players, about 5 to 15 minutes. Roll and climb from beside the board to **100**. A ladder's foot takes you up, a snake's head swallows you and drops you at its tail.

- **Exactly 100:** too many steps bounce back off it.
- **A 6 rolls again**, but a third 6 in a row loses the turn (you stay where you are).
- **The end:** the game goes on until one player is left; places are given in the order they reach 100.

The host chooses the extras:

| Rule | Starts | What it does |
|---|---|---|
| 🎁 Surprise boxes | on | Seven boxes on the board. Landing on one opens it: 🚀 up 10 squares, 🍌 back 4, 🧪 an antidote (the next snake doesn't bite), 🔀 change places with the player just ahead (the leader: with the one just behind), ❄️ the rival furthest ahead misses a turn, or 🎲 another roll. A new box drops somewhere else. |
| 👊 Bumps | off | Land on someone and they are knocked back 10 squares |
| 🎲 Pick a die | off | Roll two dice and use the one you like. Both buttons and both squares on the board show where each would take you |
| 🗺️ New board every game | off | Eight snakes and eight ladders in new places, laid so that they cross as little as possible, instead of the classic board |

## Business

2 to 6 players, about 25 to 60 minutes. A property game in the tradition of Monopoly, with its own board, cards and prices: 40 squares round India, from Patna (₹600) to Mumbai (₹4,200), four stations and two utilities.

- **Start:** everyone has ₹15,000, and collects ₹2,000 each time they pass or land on Start.
- **Buying:** land on a square nobody owns and you may buy it. If you don't, it is **auctioned** to everyone: bids go round the table, from ₹100.
- **Rent:** landing on someone else's square pays its owner. A whole colour doubles the rent of its empty cities. Two, three or four stations pay ₹500, ₹1,000 and ₹2,000; a utility pays the dice × ₹40, both × ₹100.
- **Building:** with a whole colour you may build houses, evenly, up to four, then a hotel. The houses stand on the board, and the town in the middle grows with them.
- **Trading:** on your turn, before rolling or after moving, offer any player any squares and money for theirs (up to three offers a turn).
- **Doubles** roll again. A third double in a row goes to jail.
- **Jail:** roll a double, pay ₹500 or use a pass. After the third try you pay and go.
- **Cards:** *Lucky dip* and *News flash*, 12 cards each, shuffled by the server.
- **Debt:** if you can't pay, sell buildings or pledge squares (a pledged square earns no rent until you pay it back with a tenth more). When everything you have wouldn't be enough, you are bankrupt: your squares go to whoever you owe, or back to the bank.
- **The end:** after the last round, the richest player wins (cash, squares, buildings; pledged squares at half), or the last one standing before that.

| Rule | Starts | What it does |
|---|---|---|
| Rounds | 20 | 10, 20, 40 or **No limit**. Without a limit the rents rise ×2, ×3 … from round 30 on, every 15 rounds, so that the game ends |
| 🔨 Auctions | on | Off: a square its player doesn't buy stays with the bank |
| 🏖️ Holiday jackpot | on | Taxes and fines pile up in the middle for whoever lands on Holiday |

Tap any square or landmark to read its deed, and **🏘️** for everyone's property and the buttons to build, sell and pledge. Bots buy, bid, build, trade and answer your offers.

- **Landmarks:** a small 3D model of what each city is known for stands beside its square: the Qutub Minar for Delhi, the Victoria Memorial for Kolkata, the Taj Mahal for Agra, the Hawa Mahal for Jaipur, 22 in all, and a train, a metro, an airport, a harbour, a pylon and a water tower for the rest. The owner's flag flies in front of it; a pledged one turns grey. On the deed, and when someone buys the square, it is shown large and turns slowly.
- **Vehicles:** everyone drives their own (auto-rickshaw, bus, taxi, steam engine, scooter or truck) in their colour, with **their name over it**. Yours has a dark frame. Where several stand together, the names go one above the other.
- **Hints for new players:** the first time something comes up (the first roll, a free city, an auction, jail, a whole colour, a debt …) a small card explains it and the button it is about glows. Each is shown once per device. **💡** beside the hint line says at any time what a careful player would do now, and why; it only uses what everyone at the table can see. *Turn tips off* on the card, or in ☰, ends them for good; ☰ brings them back from the start.
- **Following the game:** the dice are added up for you, the square a piece is going to glows before it gets there, and a line above the buttons says what just happened ("bob pays you ₹400 rent for Delhi"). Tap that line, or ☰ → **📜 What happened**, for the last 60 things. The town in the middle has a fountain, a park and a ring road, and its buildings get more floors as more is built on the board. When you may buy, the deed also says how much money that leaves you and whether it completes a colour.

## Chess

Tap ♟️ Chess on the home screen and choose: learn against the computer (asks for the learning code once on each device), or play a friend.

### With a friend

A lobby for two, White and Black, with the usual voice chat, reactions and spectators.

| Setting | Starts | What it does |
|---|---|---|
| Clock | 10+5 | Minutes for each player + seconds added after every move: 3+2, 5+3, 10+5, 15+10 or 30+20 |
| 🤖 Bot plays at | 1400 | How strong a bot is, if one takes the second seat: 600 to 2600 |

- All the rules: castling, en passant, promotion (you pick the piece), stalemate, threefold repetition, fifty moves, and not enough left to mate.
- **🤝 Offer a draw** at any time; the other player accepts, refuses, or simply plays on.
- **The clock runs whether you are connected or not**, and nobody plays for you. An empty clock loses, unless the other side couldn't mate any more. Leaving the game is giving up. After a server restart the time in between is given back.
- **No help of any kind.** There are no hints and no tips in a game between people.

### The chess school

**It opens with the learning code**, 6 digits like the access code. Everyone sees *Learn against the computer*; tapping it asks for the code, once on each device.

- **Only admins can see the code**, in the admin panel under **Codes**, next to the access code. It is never printed in the terminal or the log.
- **It changes like the access code:** a new one at every start of the server, when an admin taps **Regenerate learning code**, and by itself after too many wrong ones. In between it stays the same.
- **A device that entered it stays open**, through new codes, restarts and signing out, for everyone who plays on it. An admin can close the school on a device again: admin panel → **Devices** → **Stop learning** (🦉 marks the devices that have it). What a player has learned is kept.
- Being an admin doesn't open it: admins look up the code and enter it like everyone else. Without it the server refuses every request (`LEARNING_LOCKED`, and a line in the log).

You against the computer, with a teacher, Professor Hoot 🦉, beside you. The aim is not to win this game for you but to make you win the next one alone.

- **He starts where you are.** You say how well you play (six levels, from *new to chess* to *I win tournaments*); after that your results decide.
- **Before a move** he asks a question or points at what they threaten. **After it** he says why it was good or bad. **After a mistake** the game stops: *↩ Try again* or *Leave it*. A beginner is told what went wrong; a stronger player gets a question first and the answer behind a button.
- **💡 Hints come in steps**: a question, where to look, what the idea is, and only for beginners, last of all, the move. The stronger you are the fewer steps there are. If you needed to see the move, the position comes back as an exercise.
- **He remembers.** 47 skills (forks, pins, seeing threats, rook endings, pawn play, planning…) are followed one by one. A skill handled well several times in a row counts as learned: he stops talking about it and its tips go one level deeper (three levels). A later mistake puts it back on the list.
- **Your mistakes come back**: positions you went wrong in become exercises after 1, 3, 8 and 21 days, until you know them.
- **Eleven opponents, eleven ways to play**, met one by one at your strength: a beginner, a trickster, an attacker, a wall, a counter-puncher, a trader, a squeezer, a hypermodern player, a grinder, an all-rounder and the Professor himself. Each opens differently, likes different moves, and needs something else from you. Strength 400 to 2800.
- **27 traps** the computer sets for you, some in ordinary games: first with a warning, the next time without. Avoid one twice in a row and it counts as learned.
- **26 openings**, move by move with the reason for each move, what both sides want and what to watch out for; he suggests the ones that fit how you play.
- **58 lessons** in five stages, from *what the pieces are worth* to prophylaxis and rook endings, with positions to find, questions, exercises and endings to play out against the computer; **over 4,000 exercises** near your level; and **13 classic games** in which you look for the great moves yourself.
- **After the game**: your accuracy, the moments that decided it, a graph of your chances, every move explained, and what to do next.
- **How much he talks** is yours to choose, also in the middle of a game: at my side, when it matters, or only after the game.

**What the numbers mean.** Your rating and the opponents' strengths are estimates, set by how much their moves cost on average, not official Elo. Games with hints count less. The teacher's words come from the engine's lines and from rules written for this app, not from an online AI service: nothing you play leaves your server, and no key or account is needed. The lessons run from the first steps to the ideas strong players use; how far they take you depends on how much you play and practise.

**On the server.** The engine is [Stockfish](https://stockfishchess.org) 10 (the npm package [`stockfish`](https://www.npmjs.com/package/stockfish), installed with the other packages). It runs in up to two processes of its own, at low priority, each taking about 80 MB of memory, and stops after five minutes without work. Stockfish is free software under the GPL; the app talks to it as a separate program. If you pass the app on to others, the GPL applies to the copy of Stockfish that goes with it. The puzzles and the opening names (`content/chess`) are a selection from [Lichess's open database](https://database.lichess.org), which is in the public domain (CC0); `scripts/chess-content.mts` makes it.

## The table: 2D or 3D, themes and reactions

- **2D or 3D:** every game plays on both, and it is only a way of looking at it: during a game each player (and anyone watching) has a **2D** / **3D** button in the top bar, for their own phone. The board changes at once, nobody else notices, and people at the same table can play one game in 2D and 3D. The phone keeps the choice; one that hasn't chosen shows 3D.
- **The 2D board** is seen from straight above, with round tokens: Ludo's is the board it has always had. Snakes & Ladders, Business and chess have theirs too.
- **The 3D board** leans back on the table, with a thick edge, and the pieces stand on it. **Drag it** to look from another side; it springs back when you let go. Snakes rear their heads, ladders lie on the board, and the dice of Snakes & Ladders and Business are thrown onto the board. The landmarks, buildings and vehicles of Business are solid models. The phone's graphics card draws them once (WebGL2), with smooth edges, soft shadows and light; a device without one shows a plainer drawing. The boards are built to need little graphics memory: a phone that runs short of it drops parts of large drawings for a moment, which looks like flickering, so whatever is large is a finished picture. It is all CSS 3D and a small renderer of our own: no graphics library, no model files, nothing more to download.
- **Themes:** Classic, Wooden, Midnight, Candy and Marble, in 2D and 3D. The theme belongs to the game, so everyone sees the same one. The server picks it: a new lobby starts with any of the five, and every next game in it gets the next one, so all five come round before one is seen again. While a game is on, only an **admin** (logged in with the admin password, playing or watching) can change it, for everyone at once: ☰ → **🎨 Board theme for everyone**. The game after that goes on from there.
- **Reactions and throws:** the 😀 button at the top opens eight reactions, which pop out of your player card on every phone, and six things to throw at another player: 🍅 🥚 🩴 💐 ❤️ 🎈. They fly across the table and land on that player's card. People watching can join in too (their name shows). The server passes on four in a row, then one every two seconds.
- **Less motion:** a phone set to reduce motion gets short, simple movements instead.

## Moustaches and heavy tokens

Every capture grows the capturing token's moustache a level, and makes it heavier to move.

| Kills | Moustache | Each hop |
|---|---|---|
| 0 | none | normal |
| 1 | bold chevron | ×1.35 slower |
| 2 | horseshoe | ×1.8 slower |
| 3 | handlebar | ×2.5 slower |
| 4 or more | giant bushy imperial | ×3.5 slower |

- **Every hop:** tokens crouch, spring up, land with a squash and rebound, and rock side to side.
- **Heavier tokens:**
  - **Hops:** they crouch and squash more, hop lower, flap their moustache on every hop, and jiggle to a stop.
  - **Board shake:** from the first kill, harder with each level.
  - **Dust:** kicked up from 2 kills.
- **Moustache:** it twitches now and then, puffing up and bouncing once as it does (the "pump"). After a capture, it waits until the token is still, with no reaction face and no hop, then pauses 2 more seconds. The old moustache fades as the new one grows in over 1.4 seconds, pumping up to twice its size first, so the growth is always visible.
- **Losing it:** a captured token goes home clean‑shaven, back to 0 kills.
- **Same on every phone:** the server counts kills per token, so every phone shows the same moustache. Bots and turn timers wait for the slower moves.

## End of game: awards and stats

The results screen shows awards, each player's award icons on the podium, and under the awards two tabs: **Match stats** (everyone's numbers) and **Dice luck** (for each player, the percent of their rolls that came up 1s, 2s … 6s; each row adds up to 100, the exact count is under each percent and the number of rolls under the name. A fair die gives about 17% each, but a player rolls only a few dozen times a game, so lopsided rows are normal: only a share further out than a fair die usually strays (3.3 standard deviations, about 0–36% at 40 rolls, which a fair die leaves in only about 1 game in 25) is marked, bold for more often and faded for less, and nothing is marked under 20 rolls). The server counts the stats (every roll included, also sixes lost to the three-sixes penalty) while the game is played, so they can't be faked, and they're saved with the game. A game saved before rolls were counted has no Dice luck tab.

| Stat | Award | What counts |
|---|---|---|
| 🏠 Home | (no award) | Every arrival home. A token back from a wildcard entry that gets home again counts twice, so 5 is possible. |
| 👣 Cells | Most cells travelled | Every square moved; leaving base counts as 1 |
| ⚔️ Captures | Most tokens captured | Opponent tokens sent back to base |
| 🎲 Sixes | Most sixes | Every 6 rolled, including ones lost to the three‑sixes penalty |
| 😤 Revenges | Most revenges taken | Capturing a player who captured you and whom you hadn't paid back yet. Each capture can be avenged once. |
| 🥸 Macho | Most macho | Moustached tokens brought home: a token that has captured someone (and hasn't been captured since) reaching home |
| (no column) | Balls of steel (a steel-ball icon) | The most risks taken: laps taken round again plus wildcard entries |
| (no column) | 🗡️ Backstabber | Team-up: the most teammates' tokens captured |
| (no column) | 🛡️ Guardian | Team-up with Turn sharing: the most squares moved on a teammate's tokens (leaving base counts as 1). Not counted in Cells. |
| (no column) | 👶 Baby face (the comedy trophy) | The **fewest** clean-shaven tokens that grew a moustache (a token's first capture since it last left base). It's only given when someone else grew more, so it never goes to everyone. |
| 🩸 First blood | First blood | The game's first capture |

- **Ties:** a tied award goes to everyone tied.
- **No score:** a stat nobody scored has no award.

The lobby shows each player's lifetime wins (🏆) beside their name; a win in any of the four games counts (a draw in chess is nobody's win, and training games don't count).

**The other games** have the same screen with their own numbers. Snakes & Ladders: square reached, ladders, snakes, squares fallen, boxes and bumps. Business: what everyone was worth, rent, paid, bought, built and deals. Both have awards for the best in each, and Dice luck. Chess: moves, captures, checks and time used.
- **Reactions:** tokens briefly turn into a face that plays its own little animation, then go back to normal. One of four is picked at random for each moment, never the same one twice in a row:

  | Moment | Reactions |
  |---|---|
  | Landing on a star square (with a chime) | 😌 relieved sway · 😎 cool drop‑in and nod · 🥳 spin and wiggle · 😇 glowing float |
  | Capturing a token (with a slurp) | 😋 chews and licks its lips · 🤤 satisfied wobble · 😈 gleeful shake · 😏 smug head tilt |
  | Being captured and sent home | 😵 spins dizzily · 😭 sobs · 😱 jumps and trembles · 😖 squashed flat, then springs back |
  | An opponent gets right behind it | 🏃 sprints on the spot · 😰 nervous shakes · 🥶 frozen with fear, shivering |

  - **"Right behind":** an opponent 1–5 squares behind on the track, close enough to capture it with an ordinary roll.
  - **Never in danger:** a token on a star or start square, a token in its home column, or one the opponent can't reach because the opponent turns into its own home column first.
  - **Once per threat:** the reaction plays once, when the danger starts, not for as long as it lasts.
  - **Timing:** each reaction lasts about 1.8 seconds.
- On your move, the die your next tap will use is lifted, outlined in your colour and tagged **USE**, and dice that can't move anything are greyed out. The board marks where each glowing token would land.
- The dice is a light cube with a glow in dark mode, and a dark cube with a shadow in light mode.

**Screen:** the board stays square and edge to edge. The queued dice are on the left. The dice is on the right and only shows while someone still has to roll; once the rolls are done, their values stay in the queue chips.

## Screen shapes: phones, foldables, tablets

The app is laid out for a tall phone, and adapts to other shapes:

- **A phone** keeps the board across the full width, with the bars above and below it. Turned sideways, it asks to be held upright, and the installed app (or fullscreen) locks it upright.
- **A foldable's cover screen, or anything squat and upright** (about 10:16 to square, such as the Galaxy Z Fold8's cover screen, or its inner screen held upright at 3:4) gets slimmer bars, a smaller dice and dock, and no empty row of player cards, so the board can use the height. On the Fold8's cover screen the board fills the width when the app is fullscreen.
- **A foldable opened and turned, a tablet or a laptop** (landscape, at least 420 px tall) puts the board on the left at full height. The top bar, the player cards and the dice go in a column on the right, one card to a line (two to a line when the screen is short). The lobby shows the rules beside the seats.
- **Orientation lock:** portrait is locked on phone-sized screens only (short side up to 500 CSS px). Opening a foldable unlocks it, and closing it locks it again.

`npm run test:e2e` checks these at the Galaxy Z Fold8's sizes and on a phone (`e2e/layout.e2e.ts`).

## Lobby music

Once **every seat in the lobby is taken** (by people or bots: a seat a bot fills counts), every phone in it plays the lobby music at 10% volume, on repeat, each repeat fading in over the last 4 seconds of the one before. When the game starts it doesn't repeat any more: the track plays on to its end, over the game. It starts again when the match is over, on the results screen and back in the lobby (though the bots leave their seats at the end of a match), and loops until the next game starts. Leaving the lobby fades it out. It follows the 🔊/🔇 sound button, and like every sound it starts after the first tap on the screen (browsers don't allow sound before one).

The tune is the app's own: 56 seconds of marimba, ukulele, a soft console-style lead, flute, bells and drums, written for it and played by a small synthesizer, without samples or anyone else's melody. The score and the instruments are in `scripts/lobby-tune.mts`; `npx tsx scripts/lobby-tune.mts` makes `src/client/music/lobby.mp3` (needs `ffmpeg`) and `lobby.mid`, the same notes for any MIDI player. To use another track, replace the mp3 and set `TUNE_S` in `src/client/lobbyMusic.ts` to its length in seconds.

## Match history

The home screen's **📜 History** tab lists every finished match on the server, newest first, 20 at a time (**Show older matches** for more); **Mine** shows only the ones you played, also one you left before the end. Each card shows when it ended and how long it took, the game, or for Ludo the mode and rules (Classic or Team-up, players, ⚡ Power ups, 👑 Golden, 🌀 Portals, 🤖 bot battle), and every player's **place**, with a 👑 for the winners, 🏳️ for a surrender, 🚪 for someone who left (a bot played on) and the **awards** each won. Tap a card to open the match whole: the podium, the awards, the match stats and the **dice luck** of each player, as on the results screen. Games are kept in the database once finished; a game dropped because its lobby closed isn't listed.

## Voice chat

Everyone in a lobby, up to 10 people (6 seats and 4 spectators), is automatically in that lobby's voice chat. Bots never are. It starts when you enter the lobby and stays connected through matches and results. You leave it by leaving the lobby or being kicked. It also ends when the lobby closes or the host turns it off.

- **Mute yourself:** the mic button is on the lobby screen, the game screen, and the home screen while you're in a lobby. It's green when you're live and red when you're muted. The browser asks for the microphone the first time. If you block it, you still hear everyone and show as muted, the button turns amber, and tapping it asks again.
- **Who is in:** a small mic badge next to each name, on the lobby seats and the game's player cards. It's green when that person is live and red when muted. It pulses while your phone is still connecting to theirs.
- **Who is talking:** rings radiate from the speaker's avatar in their seat colour (lavender for spectators). The louder they talk, the bigger and brighter the rings, and they fade within a moment of silence. The level is read off the voice packets themselves, so it costs no extra data. With reduced motion turned on, a steady glow replaces the rings.
- **Clear voice, less noise:**
  - **AI noise removal (RNNoise):** runs on the phone and removes fans, traffic, TV and keyboard noise. It's 112 KB, downloaded the first time voice starts and then cached. Where it can't run (very old browsers), the browser's own noise suppression is used instead.
  - **Voice focus:** a filter chain cuts rumble below 100 Hz and hiss above 7.5 kHz, lifts speech presence around 2.5 kHz, and evens out loud and quiet talkers. The phone's "voice isolation" is used where it has one.
  - **Echo cancellation and automatic gain:** always on.
- **Nothing is sent in silence:** a voice gate, using RNNoise's speech detection, decides 10 ms at a time whether you're talking. While you're not, your phone sends no voice packets at all, even with a fan running. A 30 ms look-ahead means the first syllable isn't clipped, and it stays open for 0.4 s after the last word, so speech isn't chopped up.
- **Turn someone down, for yourself only:** tap and hold a player's card (in the game, and on the lobby's seats and watchers; a right-click, the menu key or Enter on the focused card work too) and a speech bubble offers **100%, 60%, 30% or off**. It changes that player's volume on your phone only, nothing is sent, and it is remembered per player and per signed-in account on that phone (browser storage; `ludo.listenVolume.<your id>`). A small speaker beside their mic badge shows who you turned down (amber) or muted (red). iPhones can't set an audio element's volume, so there a level between off and full is played through a Web Audio gain node.
- **Can't hear someone?** Tap **Rejoin voice**, on the lobby screen or in the game's ☰ menu. Your phone gets a fresh microphone and reconnects to everyone. The status line above it shows how many players you're connected to.
- **Host controls:** these are on the lobby screen and in the game's ☰ menu. If the host leaves, the next host gets them.
  - **Restart for everyone:** every phone drops its voice connections and joins again from scratch. Use it when several players can't hear each other.
  - **Turn off / Turn on:** turns voice chat off or on for the whole lobby. While it's off, no phone uses its microphone.
  - **Quality:** **6, 12, 24 or 48 kbps**. The change applies to everyone at once, without reconnecting. The default is 6 kbps, which saves the most mobile data and still keeps speech clear; the host can raise it for richer sound. Browsers won't encode voice below 6 kbps. Other players can see the setting but not change it.
- **How it works: the built-in voice server (UDP):**
  - **One upload:** each phone has one WebRTC connection to the game server and sends its voice to it once. The server passes it on to everyone else in the lobby, without decoding or mixing it.
  - **Data:** with 4 people talking, a phone uploads about 3.3× less than with a direct link to everyone (measured at 24 kbps: 131 KB a minute against 438 KB; less again at the 6 kbps default).
  - **Reach:** every phone can reach the server, since it's the game server, so mixed networks (Jio mobile data and IPv4-only Wi-Fi) work.
  - **Reconnecting:** one connection to redo, instead of one per player.
  - **Security:** audio is encrypted (DTLS‑SRTP) between each phone and the server.
  - **Ports:** it uses the UDP ports in `voice.sfu.portMin`–`portMax` (40000–40099 by default), one or two per phone in voice. On one Wi‑Fi network nothing needs setting up. **To play over the internet, forward that UDP range on your router to the host**; `setup.sh` opens it in the host's firewall. Phones outside the home network reach the server at the router's public IP: set it with `voice.sfu.announcedIp`, or leave it empty and the server learns it from the address internet phones connect to (the Host they use, resolved), falling back to STUN.
- **Internet first:** every voice connection (to the voice server, and the direct fallback links) tries the internet route first.
  - **Local-network routes** (192.168.x.x and other private addresses, hidden `.local` names) are offered only by a phone on **IPv4 with a ping under 40 ms** (`voice.localMaxPingMs`), which is most likely on the same network as the server, and even then ranked after the internet ones. A phone on IPv6 (for example Jio mobile data) or with a higher ping uses internet routes only.
  - **Fallback:** if the internet route hasn't connected after 5 s, the phone tries again with local routes too (for routers that can't loop their public address back to the home network).
  - **Details** shows which applies: "Local network route · allowed, after the internet route (IPv4 · 12 ms)", "not used: internet only (ping 85 ms)", or "added: the internet route didn't connect".
  - **Fallbacks:** a pair of phones that can't both use the voice server falls back to a direct WebRTC link, and then to the voice relay over the game's own connection (below).
- **Repairs itself:**
  - **No crossed calls:** of each pair of phones, only the one whose user id is lower dials. The other asks it to call back with a "ring". So two phones that reconnect together never call each other at once.
  - **Watchdog:** every 2 seconds each phone checks its links. It redials a link that broke, or hasn't connected within 12 seconds. If the phone took the microphone away (iOS does this when it's locked or another app is opened), it gets a fresh one. It also starts any incoming audio the browser refused to play.
  - **Reconnects:** after a dropped connection, the phone rejoins on its own.
  - **Switching networks (Wi-Fi ↔ mobile data):** the phone notices the switch (Android reports it at once), checks within 2.5 s whether the game connection still answers, and redoes voice over the new network, or reconnects the game connection first if it went stale. Measured in Chrome: voice is back about 1 s after a network change, 1.2 s after the game connection drops, and 0.2 s after the voice server loses a link (the server tells the phone). Where the phone gives no signal (iOS), a voice link whose route goes quiet is redone after 3 s.
  - **While someone reconnects:** the others wait for them to come back to the voice server instead of briefly dialling them directly.
- **Voice Details** (in the voice section, **Details**) shows, live:
  - **Game connection:** WebSocket over TCP, or HTTP long-polling over TCP on networks that block WebSockets.
  - **Voice server:** state, how long connected, how often it reconnected. Also the transport (**UDP** or **TCP**), both ends' address and port (local network or internet, Wi-Fi or mobile where the browser says, IPv4 or IPv6), round-trip time, and traffic (kbps up and down, packet loss, jitter, codec).
  - **Microphone:** whether AI noise removal is on, and whether you're sending right now.
  - **Each player:** how their voice reaches you (via the voice server over UDP, a direct link over UDP or TCP, or the game-server relay over TCP), their audio's bitrate, loss and jitter, and for direct links the full route.
  - **Recent:** the last few reconnects and why (network changed, voice server link lost, game connection back…).
  - **Copy report:** copies all of it as text, to send when something doesn't work.
  - **Earphones:** connecting or removing Bluetooth or wired earphones during a call moves voice to them, or back to the phone, without reconnecting. Phones pick the audio route when the mic is opened, so the app opens a fresh mic on the new device and swaps it into every call.
- **Playing across networks:** on one Wi‑Fi network, voice works without any setup. When players are on different networks (mobile data, other houses), phones use the STUN server in `voice.iceServers` to find each other. For a LAN‑only setup, `"iceServers": []` avoids contacting Google's STUN server at all.
- **Voice through the game server, built in:** two phones sometimes can't connect directly. A typical case is a phone on Jio mobile data, reachable only over IPv6 or through carrier NAT, and a phone on IPv4‑only home Wi‑Fi.
  - **The switch:** if a pair hasn't connected directly within 8 seconds, each of the two phones sends its voice for that link through the game server instead.
  - **The audio:** it's Opus at the lobby's quality setting, in small batches over the same connection the game uses. So it works anywhere the game works, with no router changes.
  - **Back to direct:** the direct link keeps retrying, and takes over again if it ever connects.
  - **Extra delay:** about 0.2 s on those links only.
  - **What you see:** the voice **Details** shows "via the game server", and the status line says how many players go through the server.
  - **Browsers:** it needs a recent Chrome (on Android or desktop). On iPhone it needs a recent iOS.
- **Optional, a TURN relay (lowest delay):** carrier networks usually can't connect directly to a phone on home Wi‑Fi, and the built‑in route above already handles that. A TURN relay does the same job with a little less delay. It needs a public IP and open UDP ports on your router. carrier networks usually can't connect directly to a phone on home Wi‑Fi. A TURN relay carries the audio for those links.
  - **Symptoms:** a player's mic badge keeps pulsing for some players, and the voice **Details** shows "routes exchanged but none got through", or that phone with no "internet" route.
  - **Only failing links use it:** phones that can connect directly still do.
  - **Option A, your own relay (coturn):**
    1. Install it: `sudo apt install coturn`.
    2. In `/etc/turnserver.conf` set:
       ```
       listening-port=3478
       fingerprint
       use-auth-secret
       static-auth-secret=<a long random secret>
       realm=ludo
       min-port=49160
       max-port=49200
       external-ip=<your public IP>   # when the host is behind a router
       ```
    3. Forward **UDP and TCP 3478** and **UDP 49160–49200** from your router to the host.
    4. Add the relay to `config.json`. The server gives each player a login that expires after 12 hours (`ttlSec` changes this), and the secret never reaches the phones:
       ```json
       "voice": {
         "iceServers": [{ "urls": "stun:stun.l.google.com:19302" }],
         "turn": { "urls": ["turn:<your public IP>:3478", "turn:<your public IP>:3478?transport=tcp"], "secret": "<the same secret>" }
       }
       ```
       The env vars `LUDO_TURN_URLS` (comma‑separated) and `LUDO_TURN_SECRET` work too.
  - **Option B, a hosted relay:** Metered, Twilio, Cloudflare Realtime and others offer one. Add the URL and login they give you to `iceServers`:
    ```json
    { "urls": "turn:relay.example.com:3478", "username": "…", "credential": "…" }
    ```
- **Slow networks:** a phone sends the routes it finds within 3 seconds with its call, and any found later (a relay often takes longer on cellular) follow on their own.

## Updating the app on phones

- **The page is always checked:** the server tells browsers to check the main page with the server every time (`Cache-Control: no-cache`). After you rebuild and restart the server, a normal reload loads the new version.
- **Built files:** the game's script and stylesheet have the build's fingerprint in their names, so they can be cached for a year without going stale.
- **A phone that kept the game open:** it shows **"v… is ready · Update now"** at the bottom of its home screen, since the server tells each phone its version when it connects.
- **Up to date:** while a phone already runs the server's version, the button is disabled and reads **✓ Up to date**.
- **Update now:** the button goes through `/refresh`.
  - That page sends `Clear-Site-Data: "cache"`, which drops the browser's saved copies of the site's files. It doesn't touch logins, cookies or local data.
  - The app also deletes any offline caches.
  - Then it reloads the game, and reports "Updated to v…" (or that it's already up to date).

## Signal and ping

- **What you see:** every player in the lobby or a game shows **signal bars** next to their name and their **ping in ms** beside their icon. The server measures these itself, so a phone can't fake its own numbers or anyone else's.
- **How it's measured:**
  - Every 3 seconds the server sends a tiny ping to each phone that's in a lobby, and times the reply.
  - It then sends each lobby an update with everyone's results, but only when something shown changed (at least every 15 s anyway).
  - The ms figure is smoothed, so one slow reply doesn't make it jump. It's shown exactly below 50 ms, to the nearest 5 ms up to 200 ms, and to the nearest 10 ms above that.
- **Bars:**

  | Ping | Bars |
  |---|---|
  | up to 80 ms | 4 |
  | up to 150 ms | 3 |
  | up to 300 ms | 2 |
  | slower | 1 |
  | no reply yet, or 2 lost pings in a row | 0 |

  Each ping lost among the last 5 costs one bar, but a phone that still replies never drops below 1.
- **Colours:** green, lime, amber, red.

## Who's online (the Users tab)

The home screen has two tabs, **🏠 Lobbies** and **👥 Users** (with the number online; the app remembers the one you used last). Users lists every signed-in player who has the app open, you first, live as people come and go:

- **Where they are:** on the home screen, in lobby *X*, playing in *X*, or watching *X*, and for how long they have been online.
- **Their phone:** model, system and browser, e.g. *📱 Samsung SM-S918B · Android 14 · Chrome 130*, one line per phone they are signed in on (💻 for a computer).
  - Chrome, Edge, Samsung Internet and other Chromium browsers report the real model and Android version (client hints) over HTTPS; their user agent alone gives neither. Safari gives *iPhone*/*iPad* and the iOS version, but no model; Firefox gives no model either. Models are shown as the phone reports them (Samsung's *SM-S918B* rather than *Galaxy S23 Ultra*), with the maker added to bare codes (realme, OPPO, vivo, Motorola, OnePlus …).
- **Their network (ISP):** e.g. *🌐 Reliance Jio Infocomm Limited*. The server looks it up offline, in the free [iptoasn.com](https://iptoasn.com) list of IP ranges, which it downloads into the data folder (`data/ip2asn-combined.tsv.gz`, a few MB) and refreshes weekly. No address is sent to anyone else. Phones on the same Wi‑Fi as the server show *Local network*. With no internet access on the server, or with `isp.enabled` off (`LUDO_ISP=false`), the ISP line is simply left out. Behind a reverse proxy set `trustProxy`, or every phone shows the proxy's network.
- **Privacy:** only signed-in players see the list. Anyone can hide their phone and network: **Edit profile → Show my phone in Users** off, and others then see only that they are online and where (*🙈 Phone details hidden*). Who is online, and the phone details, are kept in memory only, never stored.

## Data use and connection

- **Slim roll messages:** a roll that only adds to the queue sends the whole game state to the roller's phone alone. Everyone else gets a slim update of about 240 bytes (the new turn and the roll) instead of the whole state (about 2–3 KB), and their phone applies it to the state it has. The move that follows goes to everyone whole. A phone that missed an update asks for the whole state.
- **Compressed messages:** game messages over the WebSocket are compressed, and the compressor remembers earlier messages. Each game update repeats most of the one before, so a 1.5 KB update costs about 50 bytes. A phone watching a whole 4‑bot game receives about 50 KB instead of about 1.5 MB.
- **Nothing sent twice:**
  - The lobby list on the home screen goes out only when it changes, not when someone gets ready or a phone drops offline.
  - Ping stats go out only when they change.
- **Voice:**
  - **Silence suppression (DTX):** while someone isn't talking, their phone sends a tiny packet every 400 ms instead of audio every 20 ms, which cuts most voice data in a game.
  - **Error correction (FEC):** in-band error correction rides out lost packets on patchy mobile data.
  - **Server relay:** voice relayed through the game server skips silent packets entirely.
- **App download:** the built JavaScript and CSS are sent brotli-compressed (gzip for older browsers): about 53 KB instead of 201 KB, once per update, because they're cached for a year.
- **Networks that block WebSockets:** the app falls back to plain HTTP requests instead of failing to connect.

## Reconnecting

- If the connection drops, the app shows a *Reconnecting…* banner and keeps retrying.
- It reconnects right away when the network or the app comes back to the foreground.
- It then reloads the game from the server's snapshot.
- Every game action is saved to SQLite, so after a server restart unfinished games and lobbies come back and players can carry on.
- Each action carries an `actionId` and the state `version` the phone last saw. A retry after a network drop never counts twice, and an action based on an old state is rejected.

## Server authority and anti‑cheat

- **What phones send:** only the intents `game:roll {gameId, version, actionId}` and `game:move {…, dieIndex, tokenId}` (plus `lap` or, with Power ups, `raid` or `back` where the move offers that choice); in the other games `table:act {gameId, version, actionId, act, …}`, with what the act needs (which die, which square, a bid, an offer, a chess move such as `e2e4`). The server checks them against a strict schema and rejects any unknown field, such as `value`, `to` or `userId`.
- **Checks:** for each intent, the server checks:
  1. that it is this player's seat, taken from the session and never from the payload
  2. that the game is in the right phase
  3. the `version`
  4. that the move is in the server's own list of legal moves

  Only then does it roll the die.
- **Dice:** `crypto.randomInt(1, 7)` is uniform and comes from the operating system's cryptographic random generator. The server never sends random state or upcoming rolls (with Power ups, the seed for the power-up shuffles stays on the server too). In Business the order of the cards still to come is left out of what phones get, and a surprise box in Snakes & Ladders is only filled when it is opened.
- **Chess:** the server knows the rules, keeps the clocks and checks every move. The engine runs only on the server: no phone gets it, and a game between people never touches it (only a bot in a lobby asks it for a move). The chess school answers only devices that entered the learning code, and while you are playing a person at chess it refuses to start a game, take a move or give a hint. In a training game the phone is not told how good a position is until the game is over. None of this can stop someone from using another chess program on another device.
- **Cloaked tokens (Power ups):** each phone gets the game as its player may see it: an opponent's cloaked token is left out, with its moves and any legal move that would capture it, for players and spectators alike.
- **Rate limits:**
  - Socket events use a token bucket, about 10 per second with bursts allowed, and a flooding socket is disconnected.
  - Sign‑up, admin login, access‑code and learning‑code attempts are rate‑limited per IP. After 5 wrong codes an IP is locked out for 1, then 5, 15 and 60 minutes. More than 50 failures across all IPs in 10 minutes makes a new code automatically.
- **Requests before the code:** a device that hasn't entered the code only gets the page itself and the code check. Every other API call, and every socket connection, needs a valid session.
- **Not covered:** this does not protect against network‑level DDoS. If the server is reachable from the internet, put it behind Cloudflare or a reverse proxy and set `"trustProxy": true`.

## HTTPS

Phones need HTTPS for fullscreen, orientation lock and `crypto.randomUUID`, and to install the app to the home screen. The server picks a certificate in this order:

1. **`https.certPath` and `https.keyPath` are set:** it uses that certificate, for example one from Let's Encrypt or mkcert. Run `npm run cert:mkcert` for step‑by‑step instructions for warning‑free certificates on a LAN.
2. **`https.autoSelfSigned` is on (the default):** it uses a self‑signed certificate kept in `data/certs/`, covering `localhost` and every LAN IP. The certificate is made again when the IP changes.
3. **Behind a proxy that handles TLS:** set `"https": { "enabled": false }` and `"trustProxy": true`.

Plain HTTP on `httpRedirectPort` redirects to HTTPS.

## Configuration (`config.json`)

| Key | Default | Meaning |
| --- | --- | --- |
| `lobbyCreatePassword` | — | Needed to create a lobby |
| `adminPassword` | — | Admin login |
| `dbPath` | `./data/ludo.db` | SQLite file |
| `turnTimeoutSec` | 30 | Time per action before the server plays it (rolling) |
| `moveTimeoutSec` | 5 | Time to choose a token after the roll, when there is a real choice: the lobby slider's starting value (kept to 5–10 s; the host can change it per lobby) |
| `disconnectGraceSec` | 60 | Offline time before a bot takes the seat |
| `maxLobbies` | 50 | Most lobbies allowed at once |
| `lobbyIdleCloseSec` | 600 | A lobby closes when all its humans have been offline this long |
| `https.enabled` / `port` / `httpRedirectPort` | `true` / 3443 / 3000 | HTTPS listener, and the plain‑HTTP port that redirects to it |
| `https.certPath` / `keyPath` / `autoSelfSigned` | `""` / `""` / `true` | Certificate source |
| `port` | 3000 | HTTP port when HTTPS is disabled |
| `trustProxy` | `false` | Trust `X-Forwarded-*` headers |
| `gate.maxFailsPerIp` / `globalFailRotateThreshold` | 5 / 50 | Limits on access‑code guessing |
| `voice.iceServers` | Google STUN | STUN/TURN servers for voice chat; see [Voice chat](#voice-chat) |
| `voice.sfu.enabled` / `portMin` / `portMax` / `announcedIp` | `true` / 40000 / 40099 / `""` | The built-in voice server and its UDP ports (forward them on the router to play over the internet); `announcedIp` sets the public IP (empty: learnt from how internet phones connect, then STUN) |
| `voice.localMaxPingMs` | 40 | Voice goes internet first; a phone also offers local-network routes only on IPv4 with a ping below this |
| `isp.enabled` / `url` / `refreshDays` | `true` / iptoasn.com's `ip2asn-combined.tsv.gz` / 7 | The network (ISP) names in the Users tab: the list to download into the data folder, and how often to fetch a fresh one; see [Who's online](#whos-online-the-users-tab) |

Environment variables override the file. The available ones are `LUDO_CONFIG`, `LUDO_PORT`, `LUDO_DB_PATH`, `LUDO_LOBBY_CREATE_PASSWORD`, `LUDO_ADMIN_PASSWORD`, `LUDO_HTTPS`, `LUDO_HTTPS_PORT`, `LUDO_CERT_PATH`, `LUDO_KEY_PATH`, `LUDO_TRUST_PROXY`, `LUDO_VOICE_SFU` (`false` turns the voice server off), `LUDO_VOICE_PORTS` (e.g. `40000-40099`), `LUDO_VOICE_IP`, `LUDO_VOICE_LOCAL_PING_MS` and `LUDO_ISP` (`false` turns the ISP lookup off).

## Project layout

```
src/shared/   the rules of each game as pure functions: Ludo (rules.ts, board.ts, portals.ts, powers.ts),
              Snakes & Ladders (snakes.ts), Business (business.ts; its board and cards in businessBoard.ts);
              chess (chess/): the rules (rules.ts), recognising tactics (tactics.ts), a game for two
              (duel.ts), and everything the school teaches: skills, tips, lessons, openings, traps,
              styles and classic games;
              what the games share (games.ts, tables.ts, themes.ts); slim roll updates, awards, voice route
              ranking (ice.ts), socket protocol and schemas (used by server and client)
src/server/   express + socket.io, config, sqlite, access gate, sessions, lobbies, TLS; seats, timers and
              takeovers of any game (seatedGames.ts), Ludo (gameManager.ts, bot.ts), the others
              (tableGames.ts, tableBots.ts); chess/: the engine's processes (engine.ts), the computer's
              play (cpu.ts), the teacher's words (coach.ts), what is known about a player (learner.ts)
              and the training games (school.ts)
src/client/   vanilla TS screens, WebAudio sounds, WebRTC voice chat (voice.ts); the 3D stage every board
              stands on (board/stage.ts), 2D or 3D (look.ts), the screen the table games share
              (tableShell.ts), reactions (emoteUi.ts), SVG boards, WAAPI animations, CSS 3D dice and boxes; solid models
              (board/solid.ts: landmarks.ts, townModels.ts, vehicles.ts), drawn by the graphics card (render3d.ts)
              and put on the board (sights.ts), the board itself as one picture (flatten.ts); hints for new players (coach.ts);
              chess/ and the school's screens, loaded when they are first opened
content/      chess puzzles and opening names (from Lichess, see Chess)
tests/        Vitest: the rules of all four games (and a rules matrix), wildcard entry, Team-up, dice, users and sessions,
              lobbies, game manager (fake timers), bot, access gate (HTTP), socket integration,
              anti‑cheat, TLS, voice chat and its routes, board geometry; tests/client/dom: every
              client screen in happy-dom with the network faked; everything the chess school teaches is
              checked against the rules and the engine (chess.content.test.ts)
e2e/          headless Chrome phones against a real server (npm run test:e2e)
```
