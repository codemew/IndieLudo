# Graph Report - IndieLudo  (2026-12-26)

## Corpus Check
- 294 files · ~391,083 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .mid 1, .webmanifest 1)

## Summary
- 3456 nodes · 12677 edges · 129 communities (120 shown, 9 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 296 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dd6ad0e5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- server/chess/school.ts
- gameScreen
- chess/rules.ts
- app.ts
- chess/rules.ts
- el
- ChessSchool
- startServer
- vitest
- Color
- ChessBoard
- trainingScreen
- shared/snakes.ts
- server.ts
- attachSocketHandlers
- esc
- screens/business.ts
- shared/rules.ts
- VoiceClient
- e2e/helpers.ts
- package.json
- business.test.ts
- look.ts
- $
- protocol.ts
- makeBusiness
- shared/business.ts
- AppError
- lobbyMusic.ts
- cpu.ts
- lobbies.ts
- tests/helpers.ts
- config.ts
- gameMenu.ts
- setup.sh
- look.ts
- TokenBucket
- duel.ts
- Ludo
- lobby-tune.mts
- results.ts
- fakeNet.ts
- audioPipeline.test.ts
- appFlow.test.ts
- screens/snakes.ts
- isp.ts
- SeatedGames
- listenVolumeVoice.test.ts
- FakePC
- Changelog
- play
- FakePC
- powers.test.ts
- reducedMotion
- shared/business.ts
- sfu.ts
- playbackVolume.test.ts
- device.ts
- voiceGate.test.ts
- tables.ts
- client/dice.ts
- playEvents
- CreateAccess
- tables.test.ts
- VoiceServer
- VoiceManager
- chess-content.mts
- classicScreen
- voiceStats.ts
- Color
- GameState
- FakeAudioContext
- compilerOptions
- game.ts
- compilerOptions
- game.test.ts
- RelayPlayer
- Worker
- TableGames
- DeviceService
- RelaySender
- onHold
- types.ts
- rollUpdate.test.ts
- chess.test.ts
- generateBoard
- tableGames.ts
- context.ts
- openTrade
- 3.0.0
- onTokenTap
- Ack
- Knowledge base (Graphify)
- 2.2.0
- 2.4.0
- 3.2.0
- voice.e2e.ts
- fakeAnimation
- 1.2.0
- 2.1.0
- 2.3.0
- 2.5.0
- 3.1.0
- 3.3.0
- 4.2.0
- 5.0.0
- openBubbleAt
- scripts
- 1.1.0
- 1.3.0
- 1.4.0
- 1.4.1
- 1.5.1
- 1.6.0
- 1.7.0
- 1.8.0
- server/gate.ts
- features.e2e.ts
- 2.5.1
- chess.e2e.ts
- rolls.ts
- picker.test.ts
- 4.1.0
- 6.3.0
- screens.test.ts
- termReason
- 3.4.0
- 6.0.0

## God Nodes (most connected - your core abstractions)
1. `gameScreen()` - 139 edges
2. `$` - 133 edges
3. `vitest` - 116 edges
4. `esc()` - 113 edges
5. `el()` - 100 edges
6. `attachSocketHandlers()` - 99 edges
7. `play()` - 87 edges
8. `AppError` - 72 edges
9. `go()` - 69 edges
10. `tableScreen()` - 68 edges

## Surprising Connections (you probably didn't know these)
- `Added` --references--> `viewFor()`  [INFERRED]
  ludo/CHANGELOG.md → ludo/src/shared/powers.ts
- `Added` --references--> `eventsFor()`  [INFERRED]
  ludo/CHANGELOG.md → ludo/src/shared/powers.ts
- `Puzzle` --references--> `SkillId`  [EXTRACTED]
  ludo/scripts/chess-content.mts → ludo/src/shared/chess/skills.ts
- `HopOptions` --references--> `Cell`  [EXTRACTED]
  ludo/src/client/board/animate.ts → ludo/src/shared/board.ts
- `title()` --calls--> `$`  [EXTRACTED]
  ludo/src/client/chess/frame.ts → ludo/src/client/ui.ts

## Import Cycles
- 2-file cycle: `ludo/src/client/board/animate.ts -> ludo/src/client/board/render.ts -> ludo/src/client/board/animate.ts`
- 2-file cycle: `ludo/src/client/chess/steps.ts -> ludo/src/client/screens/training.ts -> ludo/src/client/chess/steps.ts`

## Communities (129 total, 9 thin omitted)

### Community 0 - "server/chess/school.ts"
Cohesion: 0.05
Nodes (107): Frame, Riddle, SolverResult, chips(), accuracyOf(), Danger, isDecided(), questionOf() (+99 more)

### Community 1 - "gameScreen"
Cohesion: 0.12
Nodes (30): setGameHandler(), setRollHandler(), dieChip(), freshDice(), gameScreen(), announceRules(), announceTeams(), canMove() (+22 more)

### Community 2 - "chess/rules.ts"
Cohesion: 0.11
Nodes (81): arrow(), both(), cap(), count(), dangerOf(), explainTheirs(), habitOf(), hintsFor() (+73 more)

### Community 3 - "app.ts"
Cohesion: 0.10
Nodes (45): boot(), connectSocket(), enterApp(), forgetGames(), inGame(), logout(), onAbandoned(), onGameUpdate() (+37 more)

### Community 4 - "chess/rules.ts"
Cohesion: 0.06
Nodes (72): ROLE_NAME, find(), Node, written(), trapPath(), add(), SearchOptions, anyMove() (+64 more)

### Community 5 - "el"
Cohesion: 0.05
Nodes (75): setEmoteHandler(), setTableHandler(), setTempo(), StageOptions, Anchor, BubbleOption, BubbleSpec, OpenBubble (+67 more)

### Community 6 - "ChessSchool"
Cohesion: 0.08
Nodes (19): ChessBoardOptions, FrameOptions, OpeningBook, chance(), Judged, movesOf(), note(), Records (+11 more)

### Community 7 - "startServer"
Cohesion: 0.14
Nodes (5): AbandonVotes, listen(), redirectServer(), startServer(), votes()

### Community 8 - "vitest"
Cohesion: 0.10
Nodes (44): lobbyWithTwo(), clients, game(), CHESS_EVENTS, join(), joinLearner(), open, clients (+36 more)

### Community 9 - "Color"
Cohesion: 0.11
Nodes (23): renderHolds(), renderTargets(), backPathCells(), BASE_ORIGIN, BASE_SLOTS, baseCentre(), BOARD4, BOARD_SIZES (+15 more)

### Community 10 - "ChessBoard"
Cohesion: 0.06
Nodes (25): ChessBoard, free(), click(), down(), move(), up(), at(), Marks (+17 more)

### Community 11 - "trainingScreen"
Cohesion: 0.06
Nodes (77): showError(), chessFrame(), onBoard(), title(), FACE, FrameButton, noteHtml(), sparkle() (+69 more)

### Community 12 - "shared/snakes.ts"
Cohesion: 0.07
Nodes (35): say(), chooseSnakes(), worth(), createBusiness(), isOut(), shuffle(), TableAward, applySnakes() (+27 more)

### Community 13 - "server.ts"
Cohesion: 0.08
Nodes (19): compressedAssets(), TYPES, Config, DEFAULT_SFU, Ctx, Link, Presence, LudoServer (+11 more)

### Community 14 - "attachSocketHandlers"
Cohesion: 0.10
Nodes (11): avatarOf(), botName(), colorsOf(), gameOf(), LobbyManager, sizeOf(), verifyLobbyPassword(), NetStatsTracker (+3 more)

### Community 15 - "esc"
Cohesion: 0.08
Nodes (72): api(), item(), hostChoice(), leaveLobby(), nameOf(), send(), markLeaving(), takeLeaving() (+64 more)

### Community 16 - "screens/business.ts"
Cohesion: 0.12
Nodes (29): boxHtml(), BoxOptions, band(), BLOCKS, businessBoardSvg(), decksHtml(), housesHtml(), nameLines() (+21 more)

### Community 17 - "shared/rules.ts"
Cohesion: 0.14
Nodes (35): Added, POWER_WANT, score(), threatened(), absoluteSquare(), boardFor(), isSafeSquare(), isSecondLap() (+27 more)

### Community 18 - "VoiceClient"
Cohesion: 0.11
Nodes (3): iceGathered(), setOpusBitrate(), VoiceClient

### Community 19 - "e2e/helpers.ts"
Cohesion: 0.14
Nodes (15): SHAPES, BUILT, CHROME, seats(), setup(), lobby(), phone(), SetupOptions (+7 more)

### Community 20 - "package.json"
Cohesion: 0.06
Nodes (40): dependencies, express@^5.3.0, helmet@^8.3.0, @jitsi/rnnoise-wasm@^0.2.1, selfsigned@^5.5.0, socket.io@^4.8.4, stockfish@10.0.2, werift@^0.25.2 (+32 more)

### Community 21 - "business.test.ts"
Cohesion: 0.08
Nodes (24): HOW, BOARD_LENGTH, Card, CardEffect, CitySquare, Deed, GO_TO_JAIL, Group (+16 more)

### Community 22 - "look.ts"
Cohesion: 0.27
Nodes (10): Fit, TILT_RANGE, openThemeSheet(), paint(), bindViewButton(), listeners, onLookChange(), set3d() (+2 more)

### Community 23 - "$"
Cohesion: 0.05
Nodes (61): ApiError, ChanceChart, paintSound(), codeField(), lockFor(), paint(), submit(), ART (+53 more)

### Community 24 - "protocol.ts"
Cohesion: 0.06
Nodes (50): MAX, UaData, AppState, clientIp(), lobbyBroadcaster(), LudoSocket, MAX_SOCKETS_PER_IP, MAX_SOCKETS_PER_USER (+42 more)

### Community 25 - "makeBusiness"
Cohesion: 0.10
Nodes (20): PieceLayer, makeBusiness(), look(), lookHtml(), paintMiddle(), paintPanel(), pay(), place() (+12 more)

### Community 26 - "shared/business.ts"
Cohesion: 0.11
Nodes (49): buildings(), CASH_STEPS, deedHtml(), groupName(), inOrder(), offerSide(), paint(), btn() (+41 more)

### Community 27 - "AppError"
Cohesion: 0.11
Nodes (19): adminRouter(), idParam(), lobbyParam(), ApiOptions, apiRouter(), codeFits(), requireDevice(), bearer() (+11 more)

### Community 28 - "lobbyMusic.ts"
Cohesion: 0.07
Nodes (14): CROSSFADE_S, LobbyMusic, MUSIC_VOLUME, MusicDeps, MusicLobby, MusicMode, MusicRule, startLobbyMusic() (+6 more)

### Community 29 - "cpu.ts"
Cohesion: 0.09
Nodes (20): addTricks(), chooseMove(), CpuMove, Dials, dialsFor(), forward(), sound(), TABLE (+12 more)

### Community 30 - "lobbies.ts"
Cohesion: 0.11
Nodes (28): EmoteHost, MenuView, businessRulesOf(), chessRulesOf(), Lobby, rulesNow(), LobbyUser, MAX_MEMBERS (+20 more)

### Community 31 - "tests/helpers.ts"
Cohesion: 0.13
Nodes (47): AwardKey, EMPTY_STATS, gameAwards(), playerStats(), BASE, HOME, LAP2_FIRST, LAP2_LAST (+39 more)

### Community 32 - "config.ts"
Cohesion: 0.08
Nodes (25): ips, DEFAULT_ISP, DEFAULT_PASSWORDS, DEFAULTS, ENV_MAP, IspConfig, loadConfig(), mergeConfig() (+17 more)

### Community 33 - "gameMenu.ts"
Cohesion: 0.07
Nodes (46): bindFullscreenButton(), paint(), canFullscreen(), enterFullscreen(), exitFullscreen(), FsDocument, FsElement, installOrientationLock() (+38 more)

### Community 34 - "setup.sh"
Cohesion: 0.17
Nodes (35): add_nvm_to_shell_rc(), apt_update_once(), as_root(), ask(), chrome_runs(), config_get(), config_set_passwords(), confirm() (+27 more)

### Community 35 - "look.ts"
Cohesion: 0.14
Nodes (10): fitBoard(), reach(), project(), Stage, down(), move(), up(), step() (+2 more)

### Community 37 - "duel.ts"
Cohesion: 0.13
Nodes (27): chessStage(), chessScreen(), PublicChess, Shell, TableGame, applyChess(), BOT_LEVELS, ChessAction (+19 more)

### Community 38 - "Ludo"
Cohesion: 0.06
Nodes (32): Business, Chess, Configuration (`config.json`), Data use and connection, Development, End of game: awards and stats, Golden token (optional), How players get in (+24 more)

### Community 39 - "lobby-tune.mts"
Cohesion: 0.07
Nodes (27): BASE, BRIDGE_ANSWER, BRIDGE_ASK, BRIDGE_CHORDS, CHORDS, dry, HARMONY, HOOK (+19 more)

### Community 40 - "results.ts"
Cohesion: 0.10
Nodes (34): durationText(), HistoryPanel, matchCard(), matchTags(), openedMatch, openMatch(), PLACES, playerRow() (+26 more)

### Community 41 - "fakeNet.ts"
Cohesion: 0.15
Nodes (12): connect, disconnect, emit, installNetworkListeners, isConnected, onNetworkChange, probe, reconnectNow (+4 more)

### Community 42 - "audioPipeline.test.ts"
Cohesion: 0.08
Nodes (8): audio, chunk(), codec, FakeCtx, FakeDecoder, FakeEncoder, Node, pcm()

### Community 43 - "appFlow.test.ts"
Cohesion: 0.14
Nodes (16): appMock, calls, http, tab(), calls, http, screen(), sock (+8 more)

### Community 44 - "screens/snakes.ts"
Cohesion: 0.07
Nodes (45): BoardDice, at(), dist(), girth(), ladderLine(), px(), rails(), rail() (+37 more)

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
Cohesion: 0.07
Nodes (26): 1.0.0, 1.5.0, 2.0.0, 2.0.1, 2.1.1, 2.3.1, 3.1.1, 3.5.0 (+18 more)

### Community 50 - "play"
Cohesion: 0.09
Nodes (27): serverTime(), CodeFieldOptions, Emotes, land(), vibrate(), ALL_SFX, bell(), brass() (+19 more)

### Community 51 - "FakePC"
Cohesion: 0.08
Nodes (3): FakePC, mock, sent

### Community 52 - "powers.test.ts"
Cohesion: 0.18
Nodes (20): chooseMove(), summarize(), boardOf(), raidOf(), createGameState(), POWERS, seat(), finished() (+12 more)

### Community 53 - "reducedMotion"
Cohesion: 0.24
Nodes (18): atTempo(), flapMoustache(), float(), fly(), follow(), hop(), hopOnce(), HopOptions (+10 more)

### Community 54 - "shared/business.ts"
Cohesion: 0.19
Nodes (27): advance(), afterLanding(), BankWhy, BID_STEP, BusinessStats, canManage(), Debt, drawCard() (+19 more)

### Community 55 - "sfu.ts"
Cohesion: 0.11
Nodes (27): RFC-6464, RFC-8445, SfuConfig, CODECS, HEADER_EXTENSIONS, Member, Slot, SLOTS (+19 more)

### Community 56 - "playbackVolume.test.ts"
Cohesion: 0.15
Nodes (15): context(), contextClass(), elementVolumeWorks(), releasePlayback(), resetPlaybackVolume(), resumePlayback(), Routed, routed (+7 more)

### Community 57 - "device.ts"
Cohesion: 0.18
Nodes (17): browserFromHints(), browserFromUa(), clean(), ClientHints, describeDevice(), DeviceDescription, major(), majorMinor() (+9 more)

### Community 58 - "voiceGate.test.ts"
Cohesion: 0.09
Nodes (13): canDenoise(), MicChain, micConstraints(), rnnoiseWasm(), micOptions(), rmsOf(), VoiceGate, VoiceGateOptions (+5 more)

### Community 59 - "tables.ts"
Cohesion: 0.12
Nodes (19): actionOf(), businessAwards(), chessAwards(), bestOf(), snakesAwards(), SnakesState, BUSINESS_MS, BUSINESS_STEP_MS (+11 more)

### Community 60 - "client/dice.ts"
Cohesion: 0.18
Nodes (10): css(), Dice, diceFaces(), face(), IDLE, PIPS, Pose, SHOW (+2 more)

### Community 61 - "playEvents"
Cohesion: 0.24
Nodes (13): sleep(), basePulse(), burst(), callout(), firstBloodBanner(), heavyLanding(), jolt(), playEvents() (+5 more)

### Community 63 - "tables.test.ts"
Cohesion: 0.14
Nodes (14): SnakesAction, app, chip(), dice, hint(), ints, mount(), pub() (+6 more)

### Community 66 - "chess-content.mts"
Cohesion: 0.15
Nodes (11): BANDS, COURSE, FROM, heaps, KEEP, kept, names, openings (+3 more)

### Community 67 - "classicScreen"
Cohesion: 0.20
Nodes (12): Solver, classicScreen(), card(), forward(), jump(), keys(), paint(), start() (+4 more)

### Community 68 - "voiceStats.ts"
Cohesion: 0.09
Nodes (25): onNetworkChange(), reconnectNow(), send(), LinkReport, Peer, PeerStatus, pickMicAfterChange(), RouteSummary (+17 more)

### Community 69 - "Color"
Cohesion: 0.09
Nodes (30): boardOutline(), boardSvg(), CROWD_OFFSETS, fanOut(), installPawnDefs(), PAWN_FOOT, Placement, placements() (+22 more)

### Community 70 - "GameState"
Cohesion: 0.21
Nodes (5): GameManager, apart(), randomPortals(), free(), GameState

### Community 71 - "FakeAudioContext"
Cohesion: 0.15
Nodes (4): ctx, FakeAudioContext, FakeNode, FakeParam

### Community 72 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution (+8 more)

### Community 73 - "game.ts"
Cohesion: 0.06
Nodes (48): cache, centreLine(), f(), halfPath(), installMoustacheDefs(), LEVELS, MOUSTACHE_Y, moustacheSvg() (+40 more)

### Community 74 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution, outDir, rootDir (+6 more)

### Community 75 - "game.test.ts"
Cohesion: 0.18
Nodes (11): app, astroGame(), mount(), newGame(), powerGame(), pub(), resync(), seat() (+3 more)

### Community 76 - "RelayPlayer"
Cohesion: 0.14
Nodes (4): transportName(), routesIn(), talkLevel(), RelayPlayer

### Community 77 - "Worker"
Cohesion: 0.31
Nodes (3): EngineError, Worker, gone()

### Community 78 - "TableGames"
Cohesion: 0.25
Nodes (4): TableGames, TableEvent, TableState, tableView()

### Community 79 - "DeviceService"
Cohesion: 0.16
Nodes (4): DeviceService, hashToken(), newToken(), SessionService

### Community 80 - "RelaySender"
Cohesion: 0.24
Nodes (3): opusConfig(), RelaySender, relaySupport()

### Community 81 - "onHold"
Cohesion: 0.23
Nodes (12): HOLD_MS, HoldOptions, onHold(), arm(), cancel(), disarm(), fire(), move() (+4 more)

### Community 82 - "types.ts"
Cohesion: 0.06
Nodes (36): ABANDON_VOTE_MS, AbandonVoteOptions, Running, LobbyManagerOptions, Channel, Member, VoiceManagerOptions, TableKind (+28 more)

### Community 83 - "rollUpdate.test.ts"
Cohesion: 0.23
Nodes (13): GameManagerOptions, GameUpdate, RollUpdate, applyRollUpdate(), rollUpdateOf(), GameEvent, PublicGameState, clients (+5 more)

### Community 84 - "chess.test.ts"
Cohesion: 0.20
Nodes (13): app, click(), man(), moveMan(), play(), q(), sounds, text() (+5 more)

### Community 85 - "generateBoard"
Cohesion: 0.33
Nodes (7): generateBoard(), at(), homeCol(), pt(), square(), th(), numbers()

### Community 86 - "tableGames.ts"
Cohesion: 0.19
Nodes (10): cryptoDice(), DiceFn, BOT_BATTLE_THINK_MS, LiveGame, isChessAct(), LiveTable, PHASE_TIME, TableGamesOptions (+2 more)

### Community 87 - "context.ts"
Cohesion: 0.06
Nodes (29): Locals, DB, migrate(), MIGRATIONS, openDb(), HISTORY_PAGE, MatchHistory, CreateSource (+21 more)

### Community 88 - "openTrade"
Cohesion: 0.23
Nodes (9): onAct(), openDeeds(), openTrade(), clamp(), offer(), others(), paint(), worth() (+1 more)

### Community 89 - "3.0.0"
Cohesion: 0.33
Nodes (6): 3.0.0, Added, Changed, Fixed, Not done, Tests

### Community 90 - "onTokenTap"
Cohesion: 0.24
Nodes (14): chooseStacked(), chooseWay(), answer(), victimsOf(), wayOf(), name(), moveIntent(), moveToken() (+6 more)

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

### Community 96 - "voice.e2e.ts"
Cohesion: 0.19
Nodes (8): SHOTS, makeVoiceWav(), fan(), rand(), pcm(), SAMPLES, VOICE_WAV_TIMES, WAV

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

### Community 106 - "openBubbleAt"
Cohesion: 0.25
Nodes (9): openBubbleAt(), close(), escape(), outside(), place(), swallowNextClick(), stop(), swallow() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.20
Nodes (10): scripts, build, cert:mkcert, dev, start, test, test:coverage, test:e2e (+2 more)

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

### Community 116 - "server/gate.ts"
Cohesion: 0.22
Nodes (7): codeBanner(), formatCode(), Gate, GateOptions, IpRecord, LOCKOUT_MINUTES, VerifyResult

### Community 117 - "features.e2e.ts"
Cohesion: 0.29
Nodes (6): centre(), hold(), sleep(), View, view(), VIEWS

### Community 118 - "2.5.1"
Cohesion: 0.67
Nodes (3): 2.5.1, Added, Tests

### Community 119 - "chess.e2e.ts"
Cohesion: 0.28
Nodes (4): move(), SHAPES, spot(), touch()

### Community 120 - "rolls.ts"
Cohesion: 0.28
Nodes (8): matchStats(), MIN_ROLLS_FOR_LUCK, NO_ROLLS, normalRange(), rollCounts(), rollOutliers(), rollShares(), UNUSUAL_SD

### Community 122 - "picker.test.ts"
Cohesion: 0.22
Nodes (4): replies, rng, SEATS, shown

### Community 123 - "4.1.0"
Cohesion: 0.67
Nodes (3): 4.1.0, Changed, Fixed

### Community 124 - "6.3.0"
Cohesion: 0.67
Nodes (3): 6.3.0, Changed, Fixed

### Community 125 - "screens.test.ts"
Cohesion: 0.19
Nodes (9): installKeyboardAvoidance(), reveal(), sync(), resetNet(), chip(), lobby(), member(), seatOf() (+1 more)

### Community 128 - "3.4.0"
Cohesion: 0.67
Nodes (3): 3.4.0, Added, Changed

### Community 129 - "6.0.0"
Cohesion: 0.67
Nodes (3): 6.0.0, Added, Changed

## Knowledge Gaps
- **2 isolated node(s):** `RFC-6464`, `RFC-8445`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 864 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `config.ts` to `server/chess/school.ts`, `gameScreen`, `chess/rules.ts`, `chess/rules.ts`, `el`, `vitest`, `Color`, `shared/snakes.ts`, `shared/rules.ts`, `e2e/helpers.ts`, `package.json`, `protocol.ts`, `shared/business.ts`, `lobbyMusic.ts`, `tests/helpers.ts`, `gameMenu.ts`, `duel.ts`, `results.ts`, `fakeNet.ts`, `audioPipeline.test.ts`, `appFlow.test.ts`, `screens/snakes.ts`, `isp.ts`, `listenVolumeVoice.test.ts`, `FakePC`, `FakePC`, `powers.test.ts`, `sfu.ts`, `playbackVolume.test.ts`, `device.ts`, `voiceGate.test.ts`, `tables.ts`, `tables.test.ts`, `voiceStats.ts`, `FakeAudioContext`, `game.ts`, `game.test.ts`, `types.ts`, `rollUpdate.test.ts`, `chess.test.ts`, `tableGames.ts`, `context.ts`, `voice.e2e.ts`, `features.e2e.ts`, `chess.e2e.ts`, `picker.test.ts`, `screens.test.ts`?**
  _High betweenness centrality (0.137) - this node is a cross-community bridge._
- **Are the 8 inferred relationships involving `gameScreen()` (e.g. with `main.ts` and `.destroy()`) actually correct?**
  _`gameScreen()` has 8 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6464`, `RFC-8445` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `server/chess/school.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.04509688784497945 - nodes in this community are weakly interconnected._
- **Why does `$` connect `$` to `server/chess/school.ts`, `gameScreen`, `app.ts`, `chess/rules.ts`, `el`, `ChessBoard`, `trainingScreen`, `esc`, `screens/business.ts`, `business.test.ts`, `look.ts`, `makeBusiness`, `shared/business.ts`, `gameMenu.ts`, `duel.ts`, `results.ts`, `appFlow.test.ts`, `screens/snakes.ts`, `play`, `client/dice.ts`, `playEvents`, `Color`, `game.ts`, `types.ts`, `openTrade`, `onTokenTap`, `openBubbleAt`, `screens.test.ts`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `gameScreen` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
- **Why does `Added` connect `shared/rules.ts` to `4.1.0`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._