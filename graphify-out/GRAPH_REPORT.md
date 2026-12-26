# Graph Report - IndieLudo  (2026-12-26)

## Corpus Check
- 292 files · ~388,871 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .mid 1, .webmanifest 1)

## Summary
- 3438 nodes · 12616 edges · 132 communities (123 shown, 9 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 293 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `15329ff0`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- server/chess/school.ts
- gameScreen
- chess/rules.ts
- app.ts
- chess.test.ts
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
- $
- screens/business.ts
- shared/rules.ts
- VoiceClient
- e2e/helpers.ts
- devDependencies
- business.test.ts
- tableShell.ts
- home.ts
- protocol.ts
- esc
- shared/business.ts
- AppError
- lobbyMusic.ts
- sfu.ts
- types.ts
- tests/helpers.ts
- config.ts
- gameMenu.ts
- setup.sh
- look.ts
- apiRouter
- Color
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
- emoteUi.ts
- FakePC
- powers.test.ts
- reducedMotion
- voicePanel
- client/voice.ts
- playbackVolume.test.ts
- device.ts
- voiceGate.test.ts
- sound.ts
- client/dice.ts
- playEvents
- CreateAccess
- tables.test.ts
- VoiceServer
- VoiceManager
- chess-content.mts
- BoardDice
- voiceStats.ts
- moustache.ts
- shared/net.ts
- FakeAudioContext
- compilerOptions
- gameManager.ts
- compilerOptions
- game.test.ts
- RelayPlayer
- Worker
- powers.ts
- .onDevicesChanged
- RelaySender
- onHold
- abandonVote.test.ts
- BASE
- chess.test.ts
- generateBoard
- dependencies
- vitest
- openTrade
- 3.0.0
- onTokenTap
- package.json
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
- 2.1.1
- 2.3.1
- 2.5.1
- tests/voice.test.ts
- ratingLine
- picker.test.ts
- appFlow.test.ts
- reactions.test.ts
- screens.test.ts
- Presence
- gateScreen
- 3.4.0
- 6.0.0
- happy-dom@^20.14.6
- @vitest/coverage-v8@^5.0.5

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
- `HopOptions` --references--> `Cell`  [EXTRACTED]
  ludo/src/client/board/animate.ts → ludo/src/shared/board.ts
- `title()` --calls--> `$`  [EXTRACTED]
  ludo/src/client/chess/frame.ts → ludo/src/client/ui.ts

## Import Cycles
- 2-file cycle: `ludo/src/client/board/animate.ts -> ludo/src/client/board/render.ts -> ludo/src/client/board/animate.ts`
- 2-file cycle: `ludo/src/client/chess/steps.ts -> ludo/src/client/screens/training.ts -> ludo/src/client/chess/steps.ts`

## Communities (132 total, 9 thin omitted)

### Community 0 - "server/chess/school.ts"
Cohesion: 0.05
Nodes (104): PANELS, skillSheet(), Tab, TABS, Danger, note(), Reason, Card (+96 more)

### Community 1 - "gameScreen"
Cohesion: 0.11
Nodes (34): renderPortals(), yardSize(), freshDice(), gameScreen(), announceRules(), basePulse(), canMove(), canRoll() (+26 more)

### Community 2 - "chess/rules.ts"
Cohesion: 0.07
Nodes (109): ROLE_NAME, accuracyOf(), arrow(), both(), cap(), count(), dangerOf(), explainTheirs() (+101 more)

### Community 3 - "app.ts"
Cohesion: 0.11
Nodes (42): boot(), connectSocket(), enterApp(), forgetGames(), inGame(), logout(), onAbandoned(), onGameUpdate() (+34 more)

### Community 4 - "chess.test.ts"
Cohesion: 0.06
Nodes (66): Node, Judged, movesOf(), addTricks(), chooseMove(), CpuMove, CpuOptions, Dials (+58 more)

### Community 5 - "el"
Cohesion: 0.08
Nodes (49): Anchor, BubbleOption, BubbleSpec, OpenBubble, serverTime(), HOLD_MS, HoldOptions, adjusted() (+41 more)

### Community 6 - "ChessSchool"
Cohesion: 0.08
Nodes (11): OpeningBook, chance(), isDecided(), termReason(), Records, ChessSchool, lower(), moveSan() (+3 more)

### Community 7 - "startServer"
Cohesion: 0.13
Nodes (6): AbandonVotes, Gate, listen(), redirectServer(), startServer(), votes()

### Community 8 - "vitest"
Cohesion: 0.10
Nodes (39): lobbyWithTwo(), clients, game(), CHESS_EVENTS, join(), joinAdmin(), open, clients (+31 more)

### Community 9 - "Color"
Cohesion: 0.09
Nodes (35): boardOutline(), boardSvg(), CROWD_OFFSETS, fanOut(), placements(), polygonBoardSvg(), pts(), roundedInset() (+27 more)

### Community 10 - "ChessBoard"
Cohesion: 0.06
Nodes (26): ChessBoard, free(), click(), down(), move(), up(), at(), Marks (+18 more)

### Community 11 - "trainingScreen"
Cohesion: 0.04
Nodes (92): ChessBoardOptions, chessStage(), ChanceChart, chessFrame(), onBoard(), title(), FACE, Frame (+84 more)

### Community 12 - "shared/snakes.ts"
Cohesion: 0.08
Nodes (35): say(), worth(), createBusiness(), isOut(), shuffle(), applySnakes(), BANANA_SQUARES, BOXES (+27 more)

### Community 13 - "server.ts"
Cohesion: 0.07
Nodes (24): compressedAssets(), TYPES, Config, DEFAULT_SFU, Ctx, DB, cryptoDice(), DiceFn (+16 more)

### Community 14 - "attachSocketHandlers"
Cohesion: 0.10
Nodes (13): avatarOf(), botName(), colorsOf(), gameOf(), LobbyManager, safeEqual(), sizeOf(), attachSocketHandlers() (+5 more)

### Community 15 - "$"
Cohesion: 0.07
Nodes (71): showError(), leaveLobby(), openGameMenu(), item(), openThemeSheet(), paint(), voiceMenu(), openHowToPlay() (+63 more)

### Community 16 - "screens/business.ts"
Cohesion: 0.07
Nodes (42): boxHtml(), BoxOptions, PAWN_FOOT, Placement, TILT, band(), BLOCKS, businessBoardSvg() (+34 more)

### Community 17 - "shared/rules.ts"
Cohesion: 0.18
Nodes (28): POWER_WANT, score(), threatened(), absoluteSquare(), Board, boardFor(), isSafeSquare(), isSecondLap() (+20 more)

### Community 18 - "VoiceClient"
Cohesion: 0.11
Nodes (4): reconnectNow(), iceGathered(), setOpusBitrate(), VoiceClient

### Community 19 - "e2e/helpers.ts"
Cohesion: 0.08
Nodes (32): move(), SHAPES, spot(), touch(), centre(), hold(), SHAPES, BUILT (+24 more)

### Community 20 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, concurrently@^10.0.6, puppeteer-core@^23.11.1, socket.io-client@^4.8.4, tsx@^4.23.15, @types/express@^5.0.6, @types/node@^24.19.2, typescript@^5.9.3 (+6 more)

### Community 21 - "business.test.ts"
Cohesion: 0.08
Nodes (22): HOW, Card, CardEffect, CitySquare, Deed, GO_TO_JAIL, Group, HOLIDAY (+14 more)

### Community 22 - "tableShell.ts"
Cohesion: 0.08
Nodes (45): setEmoteHandler(), setTableHandler(), setTempo(), installPawnDefs(), Fit, StageOptions, TILT_RANGE, paintSound() (+37 more)

### Community 23 - "home.ts"
Cohesion: 0.09
Nodes (34): ApiError, ART, gameArt(), gameCards(), screenOf(), AdminDevice, adminLoginDialog(), AdminSession (+26 more)

### Community 24 - "protocol.ts"
Cohesion: 0.07
Nodes (49): AppState, LobbyManagerOptions, clientIp(), lobbyBroadcaster(), LudoSocket, MAX_SOCKETS_PER_IP, MAX_SOCKETS_PER_USER, rooms (+41 more)

### Community 25 - "esc"
Cohesion: 0.23
Nodes (27): api(), adminScreen(), exitAdmin(), guard(), load(), lobbyPasswordDialog(), save(), paintPasswords() (+19 more)

### Community 26 - "shared/business.ts"
Cohesion: 0.08
Nodes (79): anyTrade(), buildings(), CASH_STEPS, deedHtml(), groupName(), inOrder(), offerSide(), paint() (+71 more)

### Community 27 - "AppError"
Cohesion: 0.14
Nodes (7): adminRouter(), idParam(), lobbyParam(), AppError, hashLobbyPassword(), UserService, validateUsername()

### Community 28 - "lobbyMusic.ts"
Cohesion: 0.07
Nodes (14): CROSSFADE_S, LobbyMusic, MUSIC_VOLUME, MusicDeps, MusicLobby, MusicMode, MusicRule, startLobbyMusic() (+6 more)

### Community 29 - "sfu.ts"
Cohesion: 0.10
Nodes (16): RFC-6464, SfuConfig, CODECS, HEADER_EXTENSIONS, Member, Slot, SLOTS, VoiceServerOptions (+8 more)

### Community 30 - "types.ts"
Cohesion: 0.10
Nodes (34): Lobby, LobbyUser, MAX_MEMBERS, FINISHED_RETENTION_MS, BoardSize, BusinessRules, ChessRules, TableKind (+26 more)

### Community 31 - "tests/helpers.ts"
Cohesion: 0.18
Nodes (32): HOME, LAP2_FIRST, isGolden(), orbRespawnTurns(), powersOf(), countRoll(), allHome(), applyMove() (+24 more)

### Community 32 - "config.ts"
Cohesion: 0.08
Nodes (30): ips, DEFAULT_ISP, DEFAULT_PASSWORDS, DEFAULTS, ENV_MAP, IspConfig, loadConfig(), mergeConfig() (+22 more)

### Community 33 - "gameMenu.ts"
Cohesion: 0.08
Nodes (38): bindFullscreenButton(), paint(), canFullscreen(), enterFullscreen(), exitFullscreen(), FsDocument, FsElement, installOrientationLock() (+30 more)

### Community 34 - "setup.sh"
Cohesion: 0.17
Nodes (35): add_nvm_to_shell_rc(), apt_update_once(), as_root(), ask(), chrome_runs(), config_get(), config_set_passwords(), confirm() (+27 more)

### Community 35 - "look.ts"
Cohesion: 0.15
Nodes (10): fitBoard(), reach(), project(), Stage, down(), move(), up(), step() (+2 more)

### Community 36 - "apiRouter"
Cohesion: 0.12
Nodes (16): ApiOptions, apiRouter(), requireDevice(), bearer(), DEVICE_COOKIE, Locals, locals(), parseCookies() (+8 more)

### Community 37 - "Color"
Cohesion: 0.05
Nodes (79): EmoteHost, MenuView, PublicChess, ChipView, Shell, TableGame, clockText(), MONEY_AWARDS (+71 more)

### Community 38 - "Ludo"
Cohesion: 0.06
Nodes (32): Business, Chess, Configuration (`config.json`), Data use and connection, Development, End of game: awards and stats, Golden token (optional), How players get in (+24 more)

### Community 39 - "lobby-tune.mts"
Cohesion: 0.07
Nodes (27): BASE, BRIDGE_ANSWER, BRIDGE_ASK, BRIDGE_CHORDS, CHORDS, dry, HARMONY, HOOK (+19 more)

### Community 40 - "results.ts"
Cohesion: 0.08
Nodes (43): durationText(), HistoryPanel, matchCard(), matchTags(), openedMatch, openMatch(), PLACES, playerRow() (+35 more)

### Community 41 - "fakeNet.ts"
Cohesion: 0.15
Nodes (12): connect, disconnect, emit, installNetworkListeners, isConnected, onNetworkChange, probe, reconnectNow (+4 more)

### Community 42 - "audioPipeline.test.ts"
Cohesion: 0.08
Nodes (8): audio, chunk(), codec, FakeCtx, FakeDecoder, FakeEncoder, Node, pcm()

### Community 43 - "appFlow.test.ts"
Cohesion: 0.22
Nodes (11): appMock, calls, http, tab(), click(), flush(), modalButton(), setupDom() (+3 more)

### Community 44 - "screens/snakes.ts"
Cohesion: 0.08
Nodes (42): PieceLayer, at(), dist(), girth(), ladderLine(), px(), rails(), rail() (+34 more)

### Community 45 - "isp.ts"
Cohesion: 0.15
Nodes (10): ipv4ToInt(), ipv6ToParts(), IspLookup, IspOptions, IspTables, LOCAL_NETWORK, lookupIn(), parseIp2Asn() (+2 more)

### Community 46 - "SeatedGames"
Cohesion: 0.09
Nodes (5): GameManager, SeatedGames, isChessAct(), Ack, matchesSchema()

### Community 47 - "listenVolumeVoice.test.ts"
Cohesion: 0.08
Nodes (4): audios, FakePC, mock, stream()

### Community 48 - "FakePC"
Cohesion: 0.08
Nodes (3): FakePC, net, sent

### Community 49 - "Changelog"
Cohesion: 0.08
Nodes (23): 1.0.0, 1.5.0, 2.0.0, 2.0.1, 3.1.1, 3.5.0, 4.1.0, 5.1.0 (+15 more)

### Community 50 - "emoteUi.ts"
Cohesion: 0.17
Nodes (10): Emotes, land(), EMOTE_LIMITS, EmoteId, isReaction(), isThrow(), ReactionId, REACTIONS (+2 more)

### Community 51 - "FakePC"
Cohesion: 0.08
Nodes (4): localRouteText(), FakePC, mock, sent

### Community 52 - "powers.test.ts"
Cohesion: 0.22
Nodes (14): chooseMove(), boardOf(), createGameState(), GameState, seat(), seededRng(), finished(), make() (+6 more)

### Community 53 - "reducedMotion"
Cohesion: 0.24
Nodes (18): atTempo(), flapMoustache(), float(), fly(), follow(), hop(), hopOnce(), HopOptions (+10 more)

### Community 54 - "voicePanel"
Cohesion: 0.14
Nodes (17): eventsOf(), explain(), isHost(), linkDetails(), paint(), stop(), nameOf(), pathOf() (+9 more)

### Community 55 - "client/voice.ts"
Cohesion: 0.15
Nodes (24): RFC-8445, send(), LinkReport, Peer, PeerStatus, pickMicAfterChange(), RouteSummary, SfuLink (+16 more)

### Community 56 - "playbackVolume.test.ts"
Cohesion: 0.15
Nodes (15): context(), contextClass(), elementVolumeWorks(), releasePlayback(), resetPlaybackVolume(), resumePlayback(), Routed, routed (+7 more)

### Community 57 - "device.ts"
Cohesion: 0.18
Nodes (17): browserFromHints(), browserFromUa(), clean(), ClientHints, describeDevice(), DeviceDescription, major(), majorMinor() (+9 more)

### Community 58 - "voiceGate.test.ts"
Cohesion: 0.17
Nodes (8): rmsOf(), VoiceGate, VoiceGateOptions, AudioWorkletProcessor, loadRnnoise(), LudoVoice, Rnnoise, feed()

### Community 59 - "sound.ts"
Cohesion: 0.18
Nodes (18): ALL_SFX, bell(), brass(), buildRoom(), clack(), coins(), mallet(), muteListeners (+10 more)

### Community 60 - "client/dice.ts"
Cohesion: 0.16
Nodes (11): css(), Dice, diceFaces(), dieChip(), face(), IDLE, PIPS, Pose (+3 more)

### Community 61 - "playEvents"
Cohesion: 0.24
Nodes (17): sleep(), renderOrbs(), announceTeams(), burst(), callout(), firstBloodBanner(), name(), heavyLanding() (+9 more)

### Community 62 - "CreateAccess"
Cohesion: 0.12
Nodes (9): CreateAccess, CreateGate, verifyLobbyPassword(), alice, bob, carol, make(), onClosed (+1 more)

### Community 63 - "tables.test.ts"
Cohesion: 0.13
Nodes (16): BusinessAction, CARDS, JAIL, app, chip(), dice, hint(), ints (+8 more)

### Community 66 - "chess-content.mts"
Cohesion: 0.15
Nodes (11): BANDS, COURSE, FROM, heaps, KEEP, kept, names, openings (+3 more)

### Community 68 - "voiceStats.ts"
Cohesion: 0.17
Nodes (11): look(), Endpoint, endpoint(), endpointText(), routeText(), Sample, Stat, streamText() (+3 more)

### Community 69 - "moustache.ts"
Cohesion: 0.13
Nodes (15): placeOf(), TokenLayer, attempt(), busy(), cache, centreLine(), f(), halfPath() (+7 more)

### Community 70 - "shared/net.ts"
Cohesion: 0.18
Nodes (9): Link, NetStatsTracker, NET_HISTORY, NET_PING_INTERVAL_MS, NET_PING_TIMEOUT_MS, PlayerNet, roundPing(), SignalBars (+1 more)

### Community 71 - "FakeAudioContext"
Cohesion: 0.15
Nodes (4): ctx, FakeAudioContext, FakeNode, FakeParam

### Community 72 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution (+8 more)

### Community 73 - "gameManager.ts"
Cohesion: 0.12
Nodes (15): Forced, LiveGame, BASE_EXIT_HOPS, SCHEMAS, TOKENS_PER_PLAYER, FIRST_BLOOD_MS, FLOAT_PUSH_MS, FLOAT_STEP_MS (+7 more)

### Community 74 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution, outDir, rootDir (+6 more)

### Community 75 - "game.test.ts"
Cohesion: 0.18
Nodes (11): app, astroGame(), mount(), newGame(), powerGame(), pub(), resync(), seat() (+3 more)

### Community 76 - "RelayPlayer"
Cohesion: 0.18
Nodes (4): transportName(), routesIn(), talkLevel(), RelayPlayer

### Community 77 - "Worker"
Cohesion: 0.31
Nodes (3): EngineError, Worker, gone()

### Community 78 - "powers.ts"
Cohesion: 0.18
Nodes (19): Added, HIDDEN, raidProgress(), eventsFor(), hiddenFrom(), initialOrbs(), nextRandom(), pick() (+11 more)

### Community 79 - ".onDevicesChanged"
Cohesion: 0.14
Nodes (6): canDenoise(), MicChain, micConstraints(), rnnoiseWasm(), onNetworkChange(), micOptions()

### Community 80 - "RelaySender"
Cohesion: 0.19
Nodes (4): Incoming, opusConfig(), RelaySender, relaySupport()

### Community 81 - "onHold"
Cohesion: 0.33
Nodes (10): onHold(), arm(), cancel(), disarm(), fire(), move(), onClick(), onContextMenu() (+2 more)

### Community 82 - "abandonVote.test.ts"
Cohesion: 0.31
Nodes (8): ABANDON_VOTE_MS, AbandonVoteOptions, Running, AbandonVote, AbandonVoteEnd, alice, bob, carol

### Community 83 - "BASE"
Cohesion: 0.17
Nodes (21): AwardKey, EMPTY_STATS, gameAwards(), playerStats(), BASE, LAP2_LAST, HOP_MS, hopMs() (+13 more)

### Community 84 - "chess.test.ts"
Cohesion: 0.22
Nodes (12): app, click(), man(), moveMan(), play(), q(), sounds, text() (+4 more)

### Community 85 - "generateBoard"
Cohesion: 0.33
Nodes (7): generateBoard(), at(), homeCol(), pt(), square(), th(), numbers()

### Community 86 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, express@^5.3.0, helmet@^8.3.0, @jitsi/rnnoise-wasm@^0.2.1, selfsigned@^5.5.0, socket.io@^4.8.4, stockfish@10.0.2, werift@^0.25.2 (+5 more)

### Community 87 - "vitest"
Cohesion: 0.08
Nodes (16): MAX, UaData, migrate(), MIGRATIONS, openDb(), DeviceInfo, SWAP_REQUEST_MS, [alice, bob, carol] (+8 more)

### Community 88 - "openTrade"
Cohesion: 0.26
Nodes (8): onAct(), openDeeds(), openTrade(), clamp(), offer(), others(), paint(), worth()

### Community 89 - "3.0.0"
Cohesion: 0.33
Nodes (6): 3.0.0, Added, Changed, Fixed, Not done, Tests

### Community 90 - "onTokenTap"
Cohesion: 0.27
Nodes (11): chooseStacked(), chooseWay(), answer(), victimsOf(), wayOf(), moveIntent(), moveToken(), myMovable() (+3 more)

### Community 91 - "package.json"
Cohesion: 0.20
Nodes (9): description, vite@^8.3.5, engines, node, name, private, type, version (+1 more)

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

### Community 116 - "2.1.1"
Cohesion: 0.67
Nodes (3): 2.1.1, Fixed, Tests

### Community 117 - "2.3.1"
Cohesion: 0.67
Nodes (3): 2.3.1, Fixed, Tests

### Community 118 - "2.5.1"
Cohesion: 0.67
Nodes (3): 2.5.1, Added, Tests

### Community 119 - "tests/voice.test.ts"
Cohesion: 0.27
Nodes (7): Channel, Member, VoiceManagerOptions, VoiceJoined, DEFAULT_VOICE_BITRATE, VOICE_BITRATES, VoiceState

### Community 122 - "picker.test.ts"
Cohesion: 0.20
Nodes (5): GAME_KINDS, resetNet(), rng, SEATS, shown

### Community 123 - "appFlow.test.ts"
Cohesion: 0.22
Nodes (5): calls, http, screen(), sock, waitFor()

### Community 124 - "reactions.test.ts"
Cohesion: 0.31
Nodes (7): pickReaction(), Reaction, REACTION_MS, ReactionKind, REACTIONS, tokenEmoji(), COUNTED

### Community 125 - "screens.test.ts"
Cohesion: 0.28
Nodes (7): replies, sentOf(), chip(), lobby(), member(), seatOf(), shown

### Community 127 - "gateScreen"
Cohesion: 0.60
Nodes (4): gateScreen(), lockFor(), paint(), submit()

### Community 128 - "3.4.0"
Cohesion: 0.67
Nodes (3): 3.4.0, Added, Changed

### Community 129 - "6.0.0"
Cohesion: 0.67
Nodes (3): 6.0.0, Added, Changed

## Knowledge Gaps
- **2 isolated node(s):** `RFC-6464`, `RFC-8445`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 861 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `server/chess/school.ts`, `gameScreen`, `chess/rules.ts`, `chess.test.ts`, `el`, `vitest`, `Color`, `shared/snakes.ts`, `server.ts`, `attachSocketHandlers`, `screens/business.ts`, `e2e/helpers.ts`, `devDependencies`, `protocol.ts`, `shared/business.ts`, `lobbyMusic.ts`, `sfu.ts`, `types.ts`, `tests/helpers.ts`, `config.ts`, `gameMenu.ts`, `Color`, `results.ts`, `fakeNet.ts`, `audioPipeline.test.ts`, `appFlow.test.ts`, `isp.ts`, `listenVolumeVoice.test.ts`, `FakePC`, `FakePC`, `powers.test.ts`, `client/voice.ts`, `playbackVolume.test.ts`, `device.ts`, `voiceGate.test.ts`, `CreateAccess`, `tables.test.ts`, `voiceStats.ts`, `FakeAudioContext`, `game.test.ts`, `powers.ts`, `abandonVote.test.ts`, `BASE`, `chess.test.ts`, `package.json`, `tests/voice.test.ts`, `picker.test.ts`, `appFlow.test.ts`, `reactions.test.ts`, `screens.test.ts`?**
  _High betweenness centrality (0.130) - this node is a cross-community bridge._
- **Are the 8 inferred relationships involving `gameScreen()` (e.g. with `main.ts` and `.destroy()`) actually correct?**
  _`gameScreen()` has 8 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6464`, `RFC-8445` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `server/chess/school.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05096887844979448 - nodes in this community are weakly interconnected._
- **Why does `$` connect `$` to `server/chess/school.ts`, `gameScreen`, `chess/rules.ts`, `app.ts`, `el`, `ChessBoard`, `trainingScreen`, `screens/business.ts`, `business.test.ts`, `tableShell.ts`, `home.ts`, `esc`, `shared/business.ts`, `sfu.ts`, `types.ts`, `gameMenu.ts`, `Color`, `results.ts`, `appFlow.test.ts`, `screens/snakes.ts`, `emoteUi.ts`, `sound.ts`, `client/dice.ts`, `playEvents`, `openTrade`, `onTokenTap`, `openBubbleAt`, `screens.test.ts`, `gateScreen`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `gameScreen` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Why does `Added` connect `powers.ts` to `Changelog`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._