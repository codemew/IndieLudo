# Graph Report - IndieLudo  (2026-12-26)

## Corpus Check
- 292 files · ~387,838 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .mid 1, .webmanifest 1)

## Summary
- 3435 nodes · 12610 edges · 122 communities (115 shown, 7 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 293 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1923e2d9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- server/chess/school.ts
- game.ts
- chess/rules.ts
- app.ts
- chess.test.ts
- el
- ChessSchool
- server.ts
- vitest
- Color
- ChessBoard
- trainingScreen
- shared/snakes.ts
- DB
- attachSocketHandlers
- play
- screens/business.ts
- shared/rules.ts
- VoiceClient
- e2e/helpers.ts
- package.json
- business.test.ts
- tableShell.ts
- $
- protocol.ts
- esc
- businessSheets.ts
- AppError
- lobbyMusic.ts
- sfu.ts
- types.ts
- tests/helpers.ts
- config.ts
- gameMenu.ts
- setup.sh
- look.ts
- shared/business.ts
- tables.ts
- Ludo
- lobby-tune.mts
- results.ts
- picker.test.ts
- audioPipeline.test.ts
- appFlow.test.ts
- tableArt.test.ts
- isp.ts
- SeatedGames
- listenVolumeVoice.test.ts
- FakePC
- Changelog
- lobbies.ts
- FakePC
- powers.test.ts
- tableGames.ts
- GameManager
- client/voice.ts
- playbackVolume.test.ts
- device.ts
- voiceGate.test.ts
- sound.ts
- client/dice.ts
- TableGames
- CreateAccess
- tables.test.ts
- VoiceServer
- VoiceManager
- chess-content.mts
- makeSnakes
- voiceStats.ts
- moustache.ts
- turn.test.ts
- FakeAudioContext
- compilerOptions
- TestClient
- compilerOptions
- game.test.ts
- RelayPlayer
- Worker
- powers.ts
- MicChain
- RelaySender
- onHold
- abandonVote.test.ts
- heft.test.ts
- tableSummary.ts
- generateBoard
- makeVoiceWav.ts
- deviceHints.ts
- openTrade
- 3.0.0
- rotateHint.ts
- tables.integration.test.ts
- Knowledge base (Graphify)
- 2.2.0
- 2.4.0
- 3.2.0
- installKeyboardAvoidance
- fakeAnimation
- 1.2.0
- 2.1.0
- 2.3.0
- 2.5.0
- 3.1.0
- 3.3.0
- 4.2.0
- 5.0.0
- swallowNextClick
- LudoServer
- 1.1.0
- 1.3.0
- 1.4.0
- 1.4.1
- 1.5.1
- 1.6.0
- 1.7.0
- 1.8.0
- 2.1.1
- 2.3.1
- 2.5.1
- 4.1.0
- ratingLine

## God Nodes (most connected - your core abstractions)
1. `gameScreen()` - 139 edges
2. `$` - 131 edges
3. `vitest` - 115 edges
4. `esc()` - 113 edges
5. `attachSocketHandlers()` - 98 edges
6. `el()` - 97 edges
7. `play()` - 87 edges
8. `AppError` - 71 edges
9. `go()` - 68 edges
10. `tableScreen()` - 68 edges

## Surprising Connections (you probably didn't know these)
- `Added` --references--> `viewFor()`  [INFERRED]
  ludo/CHANGELOG.md → ludo/src/shared/powers.ts
- `Added` --references--> `eventsFor()`  [INFERRED]
  ludo/CHANGELOG.md → ludo/src/shared/powers.ts
- `Puzzle` --references--> `SkillId`  [EXTRACTED]
  ludo/scripts/chess-content.mts → ludo/src/shared/chess/skills.ts
- `retry()` --calls--> `boot()`  [EXTRACTED]
  ludo/src/client/screens/offline.ts → ludo/src/client/app.ts
- `startLobbyMusic()` --indirect_call--> `audioContext()`  [INFERRED]
  ludo/src/client/lobbyMusic.ts → ludo/src/client/sound.ts

## Import Cycles
- 2-file cycle: `ludo/src/client/board/animate.ts -> ludo/src/client/board/render.ts -> ludo/src/client/board/animate.ts`
- 2-file cycle: `ludo/src/client/chess/steps.ts -> ludo/src/client/screens/training.ts -> ludo/src/client/chess/steps.ts`

## Communities (122 total, 7 thin omitted)

### Community 0 - "server/chess/school.ts"
Cohesion: 0.05
Nodes (121): Frame, Riddle, SolverResult, stepCard(), stepInfo(), PANELS, skillSheet(), Tab (+113 more)

### Community 1 - "game.ts"
Cohesion: 0.05
Nodes (106): setGameHandler(), setRollHandler(), atTempo(), flapMoustache(), float(), fly(), follow(), hop() (+98 more)

### Community 2 - "chess/rules.ts"
Cohesion: 0.07
Nodes (111): ROLE_NAME, arrow(), both(), cap(), count(), dangerOf(), explainTheirs(), habitOf() (+103 more)

### Community 3 - "app.ts"
Cohesion: 0.06
Nodes (84): ApiError, boot(), connectSocket(), enterApp(), forgetGames(), inGame(), onAbandoned(), onGameUpdate() (+76 more)

### Community 4 - "chess.test.ts"
Cohesion: 0.05
Nodes (68): find(), addTricks(), chooseMove(), CpuMove, CpuOptions, Dials, dialsFor(), forward() (+60 more)

### Community 5 - "el"
Cohesion: 0.05
Nodes (65): Anchor, BubbleOption, BubbleSpec, OpenBubble, openBubbleAt(), close(), escape(), outside() (+57 more)

### Community 6 - "ChessSchool"
Cohesion: 0.07
Nodes (27): Node, OpeningBook, chance(), isDecided(), movesOf(), Records, ChessSchool, lower() (+19 more)

### Community 7 - "server.ts"
Cohesion: 0.05
Nodes (29): express@^5.3.0, AbandonVotes, compressedAssets(), TYPES, Config, DEFAULT_SFU, Ctx, Gate (+21 more)

### Community 8 - "vitest"
Cohesion: 0.10
Nodes (41): lobbyWithTwo(), clients, game(), CHESS_EVENTS, join(), joinAdmin(), open, clients (+33 more)

### Community 9 - "Color"
Cohesion: 0.06
Nodes (44): PieceLayer, boardSvg(), CROWD_OFFSETS, fanOut(), PAWN_FOOT, Placement, placements(), placeOf() (+36 more)

### Community 10 - "ChessBoard"
Cohesion: 0.06
Nodes (25): ChessBoard, free(), click(), down(), move(), up(), at(), Marks (+17 more)

### Community 11 - "trainingScreen"
Cohesion: 0.07
Nodes (50): ChanceChart, sparkle(), takenHtml(), riddleOf(), Solver, takeStep(), classicScreen(), card() (+42 more)

### Community 12 - "shared/snakes.ts"
Cohesion: 0.07
Nodes (44): say(), SURPRISE_INFO, worth(), businessAwards(), createBusiness(), bestOf(), isOut(), Rng (+36 more)

### Community 13 - "DB"
Cohesion: 0.05
Nodes (30): Locals, DB, migrate(), MIGRATIONS, openDb(), Device, DeviceService, hashToken() (+22 more)

### Community 14 - "attachSocketHandlers"
Cohesion: 0.12
Nodes (10): avatarOf(), botName(), colorsOf(), gameOf(), LobbyManager, sizeOf(), attachSocketHandlers(), isGameKind() (+2 more)

### Community 15 - "play"
Cohesion: 0.08
Nodes (42): showError(), Emotes, land(), leaveLobby(), emit(), act(), renderWatchers(), SEAT_ORDER (+34 more)

### Community 16 - "screens/business.ts"
Cohesion: 0.07
Nodes (42): HopOptions, boxHtml(), BoxOptions, band(), BLOCKS, businessBoardSvg(), decksHtml(), housesHtml() (+34 more)

### Community 17 - "shared/rules.ts"
Cohesion: 0.13
Nodes (47): POWER_WANT, score(), threatened(), absoluteSquare(), boardFor(), isSafeSquare(), isSecondLap(), laneEntry() (+39 more)

### Community 18 - "VoiceClient"
Cohesion: 0.10
Nodes (3): iceGathered(), setOpusBitrate(), VoiceClient

### Community 19 - "e2e/helpers.ts"
Cohesion: 0.11
Nodes (23): move(), SHAPES, spot(), touch(), centre(), hold(), BUILT, CHROME (+15 more)

### Community 20 - "package.json"
Cohesion: 0.05
Nodes (49): dependencies, helmet@^8.3.0, @jitsi/rnnoise-wasm@^0.2.1, selfsigned@^5.5.0, socket.io@^4.8.4, stockfish@10.0.2, werift@^0.25.2, description (+41 more)

### Community 21 - "business.test.ts"
Cohesion: 0.05
Nodes (32): SHAPES, HOW, BusinessAction, BusinessRules, BusinessState, DEFAULT_ROUNDS, BOARD_LENGTH, BOARD_ROWS (+24 more)

### Community 22 - "tableShell.ts"
Cohesion: 0.08
Nodes (41): setEmoteHandler(), setTableHandler(), setTempo(), installPawnDefs(), StageOptions, chessStage(), EmoteHost, MenuView (+33 more)

### Community 23 - "$"
Cohesion: 0.07
Nodes (41): chessFrame(), onBoard(), paintSound(), title(), FACE, noteHtml(), ART, gameArt() (+33 more)

### Community 24 - "protocol.ts"
Cohesion: 0.08
Nodes (42): AppState, clientIp(), lobbyBroadcaster(), LudoSocket, MAX_SOCKETS_PER_IP, MAX_SOCKETS_PER_USER, rooms, EMOTE_LIMITS (+34 more)

### Community 25 - "esc"
Cohesion: 0.14
Nodes (40): api(), logout(), signOut(), hostChoice(), leaveLobby(), nameOf(), send(), markLeaving() (+32 more)

### Community 26 - "businessSheets.ts"
Cohesion: 0.15
Nodes (39): onAct(), buildings(), CASH_STEPS, groupName(), inOrder(), offerSide(), openDeeds(), paint() (+31 more)

### Community 27 - "AppError"
Cohesion: 0.10
Nodes (19): adminRouter(), idParam(), lobbyParam(), ApiOptions, apiRouter(), requireDevice(), bearer(), DEVICE_COOKIE (+11 more)

### Community 28 - "lobbyMusic.ts"
Cohesion: 0.07
Nodes (14): CROSSFADE_S, LobbyMusic, MUSIC_VOLUME, MusicDeps, MusicLobby, MusicMode, MusicRule, startLobbyMusic() (+6 more)

### Community 29 - "sfu.ts"
Cohesion: 0.09
Nodes (31): RFC-6464, RFC-8445, SfuConfig, CODECS, HEADER_EXTENSIONS, Member, Slot, SLOTS (+23 more)

### Community 30 - "types.ts"
Cohesion: 0.09
Nodes (31): Forced, GameManagerOptions, LiveGame, Lobby, BoardSize, ChessRules, SCHEMAS, TOKENS_PER_PLAYER (+23 more)

### Community 31 - "tests/helpers.ts"
Cohesion: 0.16
Nodes (27): AwardKey, EMPTY_STATS, gameAwards(), playerStats(), BASE, HOME, countRoll(), applyRespawn() (+19 more)

### Community 32 - "config.ts"
Cohesion: 0.09
Nodes (23): SetupOptions, ips, ConfigOverrides, DEFAULT_ISP, DEFAULT_PASSWORDS, DEFAULTS, ENV_MAP, IspConfig (+15 more)

### Community 33 - "gameMenu.ts"
Cohesion: 0.12
Nodes (31): bindFullscreenButton(), paint(), canFullscreen(), enterFullscreen(), exitFullscreen(), FsDocument, FsElement, installOrientationLock() (+23 more)

### Community 34 - "setup.sh"
Cohesion: 0.17
Nodes (35): add_nvm_to_shell_rc(), apt_update_once(), as_root(), ask(), chrome_runs(), config_get(), config_set_passwords(), confirm() (+27 more)

### Community 35 - "look.ts"
Cohesion: 0.11
Nodes (20): Fit, fitBoard(), reach(), project(), Stage, down(), move(), up() (+12 more)

### Community 36 - "shared/business.ts"
Cohesion: 0.16
Nodes (34): advance(), afterLanding(), applyBusiness(), legal(), need(), BankWhy, BID_STEP, businessActor() (+26 more)

### Community 37 - "tables.ts"
Cohesion: 0.08
Nodes (28): HISTORY_PAGE, summarize(), actionOf(), BusinessEvent, ChessAction, chessAwards(), winnersOf(), SnakesEvent (+20 more)

### Community 38 - "Ludo"
Cohesion: 0.06
Nodes (32): Business, Chess, Configuration (`config.json`), Data use and connection, Development, End of game: awards and stats, Golden token (optional), How players get in (+24 more)

### Community 39 - "lobby-tune.mts"
Cohesion: 0.07
Nodes (27): BASE, BRIDGE_ANSWER, BRIDGE_ASK, BRIDGE_CHORDS, CHORDS, dry, HARMONY, HOOK (+19 more)

### Community 40 - "results.ts"
Cohesion: 0.13
Nodes (28): matchScreen(), AnyGame, AWARD_SUB, awardIcon(), bindStatTabs(), CONFETTI_COLOURS, confettiPieces(), isDraw() (+20 more)

### Community 41 - "picker.test.ts"
Cohesion: 0.08
Nodes (23): connect, disconnect, emit, installNetworkListeners, isConnected, onNetworkChange, probe, reconnectNow (+15 more)

### Community 42 - "audioPipeline.test.ts"
Cohesion: 0.08
Nodes (8): audio, chunk(), codec, FakeCtx, FakeDecoder, FakeEncoder, Node, pcm()

### Community 43 - "appFlow.test.ts"
Cohesion: 0.13
Nodes (17): appMock, calls, http, tab(), calls, http, screen(), sock (+9 more)

### Community 44 - "tableArt.test.ts"
Cohesion: 0.18
Nodes (23): at(), dist(), girth(), ladderLine(), px(), rails(), rail(), rungs() (+15 more)

### Community 45 - "isp.ts"
Cohesion: 0.15
Nodes (10): ipv4ToInt(), ipv6ToParts(), IspLookup, IspOptions, IspTables, LOCAL_NETWORK, lookupIn(), parseIp2Asn() (+2 more)

### Community 47 - "listenVolumeVoice.test.ts"
Cohesion: 0.08
Nodes (4): audios, FakePC, mock, stream()

### Community 48 - "FakePC"
Cohesion: 0.08
Nodes (3): FakePC, net, sent

### Community 49 - "Changelog"
Cohesion: 0.08
Nodes (24): 1.0.0, 1.5.0, 2.0.0, 2.0.1, 3.1.1, 3.4.0, 3.5.0, 5.1.0 (+16 more)

### Community 50 - "lobbies.ts"
Cohesion: 0.10
Nodes (20): businessRulesOf(), chessRulesOf(), rulesNow(), LobbyManagerOptions, LobbyUser, MAX_MEMBERS, snakesRulesOf(), ROUND_CHOICES (+12 more)

### Community 51 - "FakePC"
Cohesion: 0.08
Nodes (3): FakePC, mock, sent

### Community 52 - "powers.test.ts"
Cohesion: 0.18
Nodes (19): chooseMove(), boardOf(), raidProgress(), createGameState(), POWERS, seat(), finished(), make() (+11 more)

### Community 53 - "tableGames.ts"
Cohesion: 0.15
Nodes (21): DiceFn, BOT_BATTLE_THINK_MS, FINISHED_RETENTION_MS, LiveGame, SeatedGamesOptions, isChessAct(), LiveTable, PHASE_TIME (+13 more)

### Community 54 - "GameManager"
Cohesion: 0.22
Nodes (4): GameManager, Ack, matchesSchema(), manager()

### Community 55 - "client/voice.ts"
Cohesion: 0.13
Nodes (16): canDenoise(), onNetworkChange(), probe(), reconnectNow(), send(), LinkReport, micOptions(), Peer (+8 more)

### Community 56 - "playbackVolume.test.ts"
Cohesion: 0.15
Nodes (15): context(), contextClass(), elementVolumeWorks(), releasePlayback(), resetPlaybackVolume(), resumePlayback(), Routed, routed (+7 more)

### Community 57 - "device.ts"
Cohesion: 0.17
Nodes (18): browserFromHints(), browserFromUa(), clean(), ClientHints, describeDevice(), DeviceDescription, major(), majorMinor() (+10 more)

### Community 58 - "voiceGate.test.ts"
Cohesion: 0.16
Nodes (9): micConstraints(), rmsOf(), VoiceGate, VoiceGateOptions, AudioWorkletProcessor, loadRnnoise(), LudoVoice, Rnnoise (+1 more)

### Community 59 - "sound.ts"
Cohesion: 0.15
Nodes (20): ALL_SFX, bell(), brass(), buildRoom(), clack(), coins(), installUnlockListeners(), once() (+12 more)

### Community 60 - "client/dice.ts"
Cohesion: 0.18
Nodes (10): css(), Dice, diceFaces(), face(), IDLE, PIPS, Pose, SHOW (+2 more)

### Community 61 - "TableGames"
Cohesion: 0.22
Nodes (6): chooseSnakes(), TableGames, TableKind, TableEvent, TableState, tableView()

### Community 62 - "CreateAccess"
Cohesion: 0.16
Nodes (6): CreateAccess, CreateSource, TrustedHost, CreateGate, hashLobbyPassword(), verifyLobbyPassword()

### Community 63 - "tables.test.ts"
Cohesion: 0.14
Nodes (14): SnakesAction, app, chip(), dice, hint(), ints, mount(), pub() (+6 more)

### Community 66 - "chess-content.mts"
Cohesion: 0.11
Nodes (16): BANDS, COURSE, FROM, heaps, KEEP, kept, names, openings (+8 more)

### Community 67 - "makeSnakes"
Cohesion: 0.16
Nodes (7): BoardDice, gift(), makeSnakes(), boxes(), mover(), place(), reveal()

### Community 68 - "voiceStats.ts"
Cohesion: 0.16
Nodes (12): look(), Endpoint, endpoint(), endpointText(), routeText(), Sample, Stat, streamText() (+4 more)

### Community 69 - "moustache.ts"
Cohesion: 0.16
Nodes (14): cache, centreLine(), f(), halfPath(), LEVELS, MOUSTACHE_Y, rad(), smooth() (+6 more)

### Community 70 - "turn.test.ts"
Cohesion: 0.17
Nodes (11): cryptoDice(), codeBanner(), formatCode(), GateOptions, IpRecord, LOCKOUT_MINUTES, VerifyResult, iceServersFor() (+3 more)

### Community 71 - "FakeAudioContext"
Cohesion: 0.15
Nodes (4): ctx, FakeAudioContext, FakeNode, FakeParam

### Community 72 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution (+8 more)

### Community 73 - "TestClient"
Cohesion: 0.21
Nodes (12): GameUpdate, RollUpdate, applyRollUpdate(), rollUpdateOf(), Turn, clients, join(), last() (+4 more)

### Community 74 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution, outDir, rootDir (+6 more)

### Community 75 - "game.test.ts"
Cohesion: 0.20
Nodes (10): app, astroGame(), mount(), newGame(), powerGame(), pub(), resync(), seat() (+2 more)

### Community 76 - "RelayPlayer"
Cohesion: 0.19
Nodes (4): transportName(), routesIn(), talkLevel(), RelayPlayer

### Community 77 - "Worker"
Cohesion: 0.31
Nodes (3): EngineError, Worker, gone()

### Community 78 - "powers.ts"
Cohesion: 0.29
Nodes (11): Added, eventsFor(), hiddenFrom(), initialOrbs(), nextRandom(), pick(), seesCloaked(), shuffled() (+3 more)

### Community 80 - "RelaySender"
Cohesion: 0.27
Nodes (3): opusConfig(), RelaySender, relaySupport()

### Community 81 - "onHold"
Cohesion: 0.33
Nodes (10): onHold(), arm(), cancel(), disarm(), fire(), move(), onClick(), onContextMenu() (+2 more)

### Community 82 - "abandonVote.test.ts"
Cohesion: 0.31
Nodes (8): ABANDON_VOTE_MS, AbandonVoteOptions, Running, AbandonVote, AbandonVoteEnd, alice, bob, carol

### Community 83 - "heft.test.ts"
Cohesion: 0.44
Nodes (8): BASE_EXIT_HOPS, HOP_MS, hopMs(), KILL_SLOWDOWN, MAX_MOUSTACHE, moustacheLevel(), moveMs(), settleMs()

### Community 84 - "tableSummary.ts"
Cohesion: 0.28
Nodes (7): awardText(), clockText(), MONEY_AWARDS, shortMoney(), tableColumns(), HOTEL, END_TEXT

### Community 85 - "generateBoard"
Cohesion: 0.33
Nodes (7): generateBoard(), at(), homeCol(), pt(), square(), th(), numbers()

### Community 86 - "makeVoiceWav.ts"
Cohesion: 0.32
Nodes (6): makeVoiceWav(), fan(), rand(), pcm(), SAMPLES, VOICE_WAV_TIMES

### Community 87 - "deviceHints.ts"
Cohesion: 0.29
Nodes (4): deviceHints(), MAX, UaData, DeviceInfo

### Community 88 - "openTrade"
Cohesion: 0.46
Nodes (6): openTrade(), clamp(), offer(), others(), paint(), worth()

### Community 89 - "3.0.0"
Cohesion: 0.33
Nodes (6): 3.0.0, Added, Changed, Fixed, Not done, Tests

### Community 90 - "rotateHint.ts"
Cohesion: 0.47
Nodes (4): installRotateHint(), sync(), isSideways(), PHONE_SHORT_SIDE_MAX

### Community 91 - "tables.integration.test.ts"
Cohesion: 0.47
Nodes (4): join(), nextTable(), open, start()

### Community 92 - "Knowledge base (Graphify)"
Cohesion: 0.40
Nodes (4): Always keep it up to date, IndieLudo, Knowledge base (Graphify), Using it

### Community 93 - "2.2.0"
Cohesion: 0.40
Nodes (5): 2.2.0, Added, Changed, Fixed, Tests

### Community 94 - "2.4.0"
Cohesion: 0.40
Nodes (5): 2.4.0, Added, Changed, Fixed, Tests

### Community 95 - "3.2.0"
Cohesion: 0.40
Nodes (5): 3.2.0, Added, Changed, Fixed, Tests

### Community 96 - "installKeyboardAvoidance"
Cohesion: 0.50
Nodes (3): installKeyboardAvoidance(), reveal(), sync()

### Community 98 - "1.2.0"
Cohesion: 0.50
Nodes (4): 1.2.0, Added, Changed, Fixed

### Community 99 - "2.1.0"
Cohesion: 0.50
Nodes (4): 2.1.0, Added, Changed, Fixed

### Community 100 - "2.3.0"
Cohesion: 0.50
Nodes (4): 2.3.0, Added, Changed, Tests

### Community 101 - "2.5.0"
Cohesion: 0.50
Nodes (4): 2.5.0, Added, Changed, Tests

### Community 102 - "3.1.0"
Cohesion: 0.50
Nodes (4): 3.1.0, Added, Fixed, Tests

### Community 103 - "3.3.0"
Cohesion: 0.50
Nodes (4): 3.3.0, Added, Changed, Tests

### Community 104 - "4.2.0"
Cohesion: 0.50
Nodes (4): 4.2.0, Added, Changed, Fixed

### Community 105 - "5.0.0"
Cohesion: 0.50
Nodes (4): 5.0.0, Added, Changed, Fixed

### Community 106 - "swallowNextClick"
Cohesion: 0.67
Nodes (3): swallowNextClick(), stop(), swallow()

### Community 107 - "LudoServer"
Cohesion: 0.50
Nodes (3): LudoServer, LudoServerIO, TlsMaterial

### Community 108 - "1.1.0"
Cohesion: 0.67
Nodes (3): 1.1.0, Added, Changed

### Community 109 - "1.3.0"
Cohesion: 0.67
Nodes (3): 1.3.0, Added, Fixed

### Community 110 - "1.4.0"
Cohesion: 0.67
Nodes (3): 1.4.0, Added, Changed

### Community 111 - "1.4.1"
Cohesion: 0.67
Nodes (3): 1.4.1, Changed, Fixed

### Community 112 - "1.5.1"
Cohesion: 0.67
Nodes (3): 1.5.1, Added, Fixed

### Community 113 - "1.6.0"
Cohesion: 0.67
Nodes (3): 1.6.0, Added, Changed

### Community 114 - "1.7.0"
Cohesion: 0.67
Nodes (3): 1.7.0, Added, Changed

### Community 115 - "1.8.0"
Cohesion: 0.67
Nodes (3): 1.8.0, Added, Changed

### Community 116 - "2.1.1"
Cohesion: 0.67
Nodes (3): 2.1.1, Fixed, Tests

### Community 117 - "2.3.1"
Cohesion: 0.67
Nodes (3): 2.3.1, Fixed, Tests

### Community 118 - "2.5.1"
Cohesion: 0.67
Nodes (3): 2.5.1, Added, Tests

### Community 119 - "4.1.0"
Cohesion: 0.67
Nodes (3): 4.1.0, Changed, Fixed

## Knowledge Gaps
- **2 isolated node(s):** `RFC-6464`, `RFC-8445`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 860 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `server/chess/school.ts`, `game.ts`, `chess/rules.ts`, `app.ts`, `chess.test.ts`, `el`, `Color`, `shared/snakes.ts`, `DB`, `shared/rules.ts`, `e2e/helpers.ts`, `package.json`, `business.test.ts`, `tableShell.ts`, `protocol.ts`, `lobbyMusic.ts`, `sfu.ts`, `types.ts`, `tests/helpers.ts`, `config.ts`, `gameMenu.ts`, `tables.ts`, `picker.test.ts`, `audioPipeline.test.ts`, `appFlow.test.ts`, `tableArt.test.ts`, `isp.ts`, `listenVolumeVoice.test.ts`, `FakePC`, `lobbies.ts`, `FakePC`, `powers.test.ts`, `tableGames.ts`, `client/voice.ts`, `playbackVolume.test.ts`, `device.ts`, `voiceGate.test.ts`, `tables.test.ts`, `voiceStats.ts`, `moustache.ts`, `turn.test.ts`, `FakeAudioContext`, `TestClient`, `game.test.ts`, `abandonVote.test.ts`, `heft.test.ts`, `deviceHints.ts`, `rotateHint.ts`, `tables.integration.test.ts`?**
  _High betweenness centrality (0.132) - this node is a cross-community bridge._
- **Are the 8 inferred relationships involving `gameScreen()` (e.g. with `main.ts` and `.destroy()`) actually correct?**
  _`gameScreen()` has 8 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6464`, `RFC-8445` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `server/chess/school.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.04540763673890609 - nodes in this community are weakly interconnected._
- **Why does `$` connect `$` to `server/chess/school.ts`, `game.ts`, `chess/rules.ts`, `app.ts`, `el`, `Color`, `ChessBoard`, `trainingScreen`, `DB`, `play`, `screens/business.ts`, `business.test.ts`, `tableShell.ts`, `esc`, `businessSheets.ts`, `types.ts`, `gameMenu.ts`, `look.ts`, `results.ts`, `picker.test.ts`, `appFlow.test.ts`, `tableArt.test.ts`, `sound.ts`, `makeSnakes`, `tableSummary.ts`, `openTrade`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Should `game.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.052479338842975204 - nodes in this community are weakly interconnected._
- **Why does `Added` connect `powers.ts` to `4.1.0`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._