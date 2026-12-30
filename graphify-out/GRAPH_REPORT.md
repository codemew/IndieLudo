# Graph Report - IndieLudo  (2026-12-30)

## Corpus Check
- 309 files · ~423,313 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .mid 1, .webmanifest 1)

## Summary
- 3700 nodes · 13356 edges · 139 communities (126 shown, 13 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 339 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `da265b6c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- server/chess/school.ts
- gameScreen
- chess/rules.ts
- app.ts
- tables.ts
- game.ts
- ChessSchool
- server.ts
- serverHelpers.ts
- Solid
- ChessBoard
- frame.ts
- shared/snakes.ts
- client/voice.ts
- attachSocketHandlers
- esc
- screens/business.ts
- shared/board.ts
- VoiceClient
- e2e/helpers.ts
- devDependencies
- serverHelpers.ts
- tableShell.ts
- tables.ts
- protocol.ts
- makeBusiness
- businessSheets.ts
- apiRouter
- lobbyMusic.ts
- .onDevicesChanged
- $
- tests/helpers.ts
- config.ts
- gameMenu.ts
- setup.sh
- look.ts
- landmarks.ts
- town.ts
- Ludo
- lobby-tune.mts
- results.ts
- fakeNet.ts
- audioPipeline.test.ts
- appFlow.test.ts
- serpents.ts
- isp.ts
- SeatedGames
- TestServer
- FakePC
- Changelog
- rollUpdate.test.ts
- FakePC
- chess-content.mts
- reducedMotion
- shared/business.ts
- sfu.ts
- playbackVolume.test.ts
- device.ts
- voiceGate.test.ts
- solid.ts
- client/dice.ts
- stage.ts
- adminRouter
- tables.test.ts
- VoiceServer
- localRoute.test.ts
- chess.test.ts
- store.ts
- voiceStats.ts
- render.ts
- GameState
- FakeAudioContext
- compilerOptions
- heft.test.ts
- compilerOptions
- game.test.ts
- RelayPlayer
- Worker
- chess.duel.test.ts
- AbandonVotes
- RelaySender
- onHold
- types.ts
- deviceHints.ts
- listenVolumeVoice.test.ts
- generateBoard
- .at
- lobbies.ts
- sound.ts
- 3.0.0
- emit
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
- .draw
- 1.1.0
- 1.3.0
- 1.4.0
- 1.4.1
- 1.5.1
- 1.6.0
- 1.7.0
- 1.8.0
- render3d.ts
- 2.1.1
- 2.5.1
- training.ts
- picker.test.ts
- 4.1.0
- 6.4.0
- installKeyboardAvoidance
- sights.ts
- 3.4.0
- 6.0.0
- mySeat
- VoiceManager
- dependencies
- package.json
- scripts
- tableSummary.ts
- Coach
- screens.test.ts
- openTrade
- 6.3.0
- happy-dom@^20.14.6
- @vitest/coverage-v8@^5.0.5

## God Nodes (most connected - your core abstractions)
1. `gameScreen()` - 139 edges
2. `$` - 134 edges
3. `vitest` - 120 edges
4. `esc()` - 119 edges
5. `el()` - 105 edges
6. `attachSocketHandlers()` - 99 edges
7. `play()` - 90 edges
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
- `retry()` --calls--> `boot()`  [EXTRACTED]
  ludo/src/client/screens/offline.ts → ludo/src/client/app.ts
- `title()` --calls--> `$`  [EXTRACTED]
  ludo/src/client/chess/frame.ts → ludo/src/client/ui.ts

## Import Cycles
- 2-file cycle: `ludo/src/client/board/animate.ts -> ludo/src/client/board/render.ts -> ludo/src/client/board/animate.ts`
- 2-file cycle: `ludo/src/client/chess/steps.ts -> ludo/src/client/screens/training.ts -> ludo/src/client/chess/steps.ts`

## Communities (139 total, 13 thin omitted)

### Community 0 - "server/chess/school.ts"
Cohesion: 0.06
Nodes (80): PANELS, ratingLine(), skillSheet(), Tab, TABS, accuracyOf(), note(), questionOf() (+72 more)

### Community 1 - "gameScreen"
Cohesion: 0.08
Nodes (60): setGameHandler(), setRollHandler(), renderOrbs(), dieChip(), freshDice(), gameScreen(), announceRules(), announceTeams() (+52 more)

### Community 2 - "chess/rules.ts"
Cohesion: 0.07
Nodes (106): ROLE_NAME, arrow(), both(), cap(), count(), dangerOf(), explainTheirs(), habitOf() (+98 more)

### Community 3 - "app.ts"
Cohesion: 0.14
Nodes (37): boot(), connectSocket(), enterApp(), forgetGames(), inGame(), onAbandoned(), onGameUpdate(), onHello() (+29 more)

### Community 4 - "tables.ts"
Cohesion: 0.05
Nodes (37): LESSON_IDS, Shell, businessActor(), BusinessRules, BusinessState, DEFAULT_ROUNDS, MAX_OFFERS, BOARD_LENGTH (+29 more)

### Community 5 - "game.ts"
Cohesion: 0.06
Nodes (63): Anchor, BubbleOption, BubbleSpec, OpenBubble, serverTime(), adjusted(), keyFor(), levels (+55 more)

### Community 6 - "ChessSchool"
Cohesion: 0.08
Nodes (15): OpeningBook, chance(), isDecided(), Judged, Records, ChessSchool, Look, lower() (+7 more)

### Community 7 - "server.ts"
Cohesion: 0.06
Nodes (26): compressedAssets(), Config, DEFAULT_SFU, Ctx, cryptoDice(), codeBanner(), formatCode(), Gate (+18 more)

### Community 8 - "serverHelpers.ts"
Cohesion: 0.11
Nodes (30): isTheme(), themeAfter(), THEMES, CHESS_EVENTS, join(), joinLearner(), open, clients (+22 more)

### Community 9 - "Solid"
Cohesion: 0.11
Nodes (14): flag(), Landmark, palm(), wheels(), rgb(), SHINY, Solid, faces() (+6 more)

### Community 10 - "ChessBoard"
Cohesion: 0.06
Nodes (24): ChessBoard, free(), click(), down(), move(), up(), at(), Marks (+16 more)

### Community 11 - "frame.ts"
Cohesion: 0.06
Nodes (55): ChessBoardOptions, chessStage(), chessFrame(), onBoard(), title(), FACE, Frame, FrameButton (+47 more)

### Community 12 - "shared/snakes.ts"
Cohesion: 0.06
Nodes (48): SURPRISE_INFO, chooseSnakes(), worth(), businessAwards(), createBusiness(), bestOf(), isOut(), Rng (+40 more)

### Community 13 - "client/voice.ts"
Cohesion: 0.12
Nodes (17): send(), transportName(), installTalkUi(), shown, LinkReport, Peer, PeerStatus, pickMicAfterChange() (+9 more)

### Community 14 - "attachSocketHandlers"
Cohesion: 0.11
Nodes (12): AppError, avatarOf(), botName(), colorsOf(), gameOf(), hashLobbyPassword(), LobbyManager, sizeOf() (+4 more)

### Community 15 - "esc"
Cohesion: 0.12
Nodes (46): api(), hostChoice(), leaveLobby(), nameOf(), send(), markLeaving(), takeLeaving(), adminScreen() (+38 more)

### Community 16 - "screens/business.ts"
Cohesion: 0.05
Nodes (41): SHAPES, imageOf(), LOOKS, pictureOf(), decksHtml(), pile(), townHtml(), businessScreen() (+33 more)

### Community 17 - "shared/board.ts"
Cohesion: 0.09
Nodes (49): POWER_WANT, score(), threatened(), absoluteSquare(), BASE, BASE_ORIGIN, BASE_SLOTS, baseCentre() (+41 more)

### Community 18 - "VoiceClient"
Cohesion: 0.11
Nodes (3): reconnectNow(), iceGathered(), VoiceClient

### Community 19 - "e2e/helpers.ts"
Cohesion: 0.11
Nodes (23): move(), SHAPES, spot(), touch(), centre(), hold(), BUILT, CHROME (+15 more)

### Community 20 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, concurrently@^10.0.6, puppeteer-core@^23.11.1, socket.io-client@^4.8.4, tsx@^4.23.15, @types/express@^5.0.6, @types/node@^24.19.2, typescript@^5.9.3 (+6 more)

### Community 21 - "serverHelpers.ts"
Cohesion: 0.11
Nodes (29): GameUpdate, alice, bob, carol, lobbyWithTwo(), clients, game(), scriptedDice() (+21 more)

### Community 22 - "tableShell.ts"
Cohesion: 0.08
Nodes (38): setEmoteHandler(), setTableHandler(), installPawnDefs(), Emotes, land(), vibrate(), chipRows(), MEDALS (+30 more)

### Community 23 - "tables.ts"
Cohesion: 0.09
Nodes (18): HopOptions, BoardDice, PieceLayer, boxHtml(), BoxOptions, gift(), makeSnakes(), boxes() (+10 more)

### Community 24 - "protocol.ts"
Cohesion: 0.09
Nodes (36): AppState, clientIp(), lobbyBroadcaster(), LudoSocket, MAX_SOCKETS_PER_IP, MAX_SOCKETS_PER_USER, rooms, EmoteId (+28 more)

### Community 25 - "makeBusiness"
Cohesion: 0.07
Nodes (43): landmarkModel(), slow3d(), paintModel(), spinSights(), band(), businessBoardSvg(), homesSprite(), nameLines() (+35 more)

### Community 26 - "businessSheets.ts"
Cohesion: 0.11
Nodes (51): landmarkOf(), sightHtml(), Tip, onAct(), buildings(), CASH_STEPS, deedHtml(), groupName() (+43 more)

### Community 27 - "apiRouter"
Cohesion: 0.07
Nodes (28): ApiOptions, apiRouter(), codeFits(), requireDevice(), bearer(), DEVICE_COOKIE, Locals, locals() (+20 more)

### Community 28 - "lobbyMusic.ts"
Cohesion: 0.07
Nodes (15): CROSSFADE_S, LobbyMusic, MUSIC_VOLUME, MusicDeps, MusicLobby, MusicMode, MusicRule, startLobbyMusic() (+7 more)

### Community 29 - ".onDevicesChanged"
Cohesion: 0.13
Nodes (5): canDenoise(), MicChain, rnnoiseWasm(), onNetworkChange(), micOptions()

### Community 30 - "$"
Cohesion: 0.06
Nodes (67): logout(), paintSound(), codeField(), lockFor(), paint(), submit(), ART, gameArt() (+59 more)

### Community 31 - "tests/helpers.ts"
Cohesion: 0.08
Nodes (75): Added, chooseMove(), Award, AwardKey, COUNTED, EMPTY_STATS, gameAwards(), playerStats() (+67 more)

### Community 32 - "config.ts"
Cohesion: 0.15
Nodes (17): ConfigOverrides, DEFAULT_ISP, DEFAULT_PASSWORDS, DEFAULTS, ENV_MAP, IspConfig, loadConfig(), mergeConfig() (+9 more)

### Community 33 - "gameMenu.ts"
Cohesion: 0.09
Nodes (36): bindFullscreenButton(), paint(), canFullscreen(), enterFullscreen(), exitFullscreen(), FsDocument, FsElement, installOrientationLock() (+28 more)

### Community 34 - "setup.sh"
Cohesion: 0.17
Nodes (35): add_nvm_to_shell_rc(), apt_update_once(), as_root(), ask(), chrome_runs(), config_get(), config_set_passwords(), confirm() (+27 more)

### Community 35 - "look.ts"
Cohesion: 0.10
Nodes (8): SightLayer, Stage, down(), move(), up(), step(), paint(), is3d()

### Community 36 - "landmarks.ts"
Cohesion: 0.16
Nodes (18): ball(), battlements(), built, CITY, dome(), four(), minaret(), onion() (+10 more)

### Community 37 - "town.ts"
Cohesion: 0.13
Nodes (24): tagRows(), SPOTS, BRIGHT, SHINE, THIN, BLOCKS, CAR_COLORS, Side (+16 more)

### Community 38 - "Ludo"
Cohesion: 0.06
Nodes (32): Business, Chess, Configuration (`config.json`), Data use and connection, Development, End of game: awards and stats, Golden token (optional), How players get in (+24 more)

### Community 39 - "lobby-tune.mts"
Cohesion: 0.07
Nodes (27): BASE, BRIDGE_ANSWER, BRIDGE_ASK, BRIDGE_CHORDS, CHORDS, dry, HARMONY, HOOK (+19 more)

### Community 40 - "results.ts"
Cohesion: 0.11
Nodes (33): durationText(), HistoryPanel, matchCard(), matchTags(), openedMatch, openMatch(), PLACES, playerRow() (+25 more)

### Community 41 - "fakeNet.ts"
Cohesion: 0.15
Nodes (12): connect, disconnect, emit, installNetworkListeners, isConnected, onNetworkChange, probe, reconnectNow (+4 more)

### Community 42 - "audioPipeline.test.ts"
Cohesion: 0.08
Nodes (8): audio, chunk(), codec, FakeCtx, FakeDecoder, FakeEncoder, Node, pcm()

### Community 43 - "appFlow.test.ts"
Cohesion: 0.21
Nodes (10): appMock, calls, http, tab(), click(), modalButton(), setupDom(), toasts() (+2 more)

### Community 44 - "serpents.ts"
Cohesion: 0.19
Nodes (22): at(), dist(), girth(), ladderLine(), px(), rails(), rail(), rungs() (+14 more)

### Community 45 - "isp.ts"
Cohesion: 0.15
Nodes (10): ipv4ToInt(), ipv6ToParts(), IspLookup, IspOptions, IspTables, LOCAL_NETWORK, lookupIn(), parseIp2Asn() (+2 more)

### Community 47 - "TestServer"
Cohesion: 0.11
Nodes (12): ips, TYPES, config, { version }, LudoServer, LudoServerIO, CertMeta, lanAddresses() (+4 more)

### Community 48 - "FakePC"
Cohesion: 0.08
Nodes (3): FakePC, net, sent

### Community 49 - "Changelog"
Cohesion: 0.07
Nodes (28): 1.0.0, 1.5.0, 2.0.0, 2.0.1, 2.3.1, 3.1.1, 3.5.0, 5.1.0 (+20 more)

### Community 50 - "rollUpdate.test.ts"
Cohesion: 0.20
Nodes (15): matchStats(), RollUpdate, countRoll(), NO_ROLLS, normalRange(), rollCounts(), rollOutliers(), rollShares() (+7 more)

### Community 52 - "chess-content.mts"
Cohesion: 0.15
Nodes (11): BANDS, COURSE, FROM, heaps, KEEP, kept, names, openings (+3 more)

### Community 53 - "reducedMotion"
Cohesion: 0.20
Nodes (20): atTempo(), flapMoustache(), float(), fly(), follow(), hop(), hopOnce(), reducedMotion() (+12 more)

### Community 54 - "shared/business.ts"
Cohesion: 0.18
Nodes (31): advance(), afterLanding(), applyBusiness(), legal(), need(), BankWhy, BID_STEP, BusinessStats (+23 more)

### Community 55 - "sfu.ts"
Cohesion: 0.09
Nodes (31): RFC-6464, RFC-8445, SfuConfig, CODECS, HEADER_EXTENSIONS, Member, Slot, SLOTS (+23 more)

### Community 56 - "playbackVolume.test.ts"
Cohesion: 0.15
Nodes (15): context(), contextClass(), elementVolumeWorks(), releasePlayback(), resetPlaybackVolume(), resumePlayback(), Routed, routed (+7 more)

### Community 57 - "device.ts"
Cohesion: 0.18
Nodes (17): browserFromHints(), browserFromUa(), clean(), ClientHints, describeDevice(), DeviceDescription, major(), majorMinor() (+9 more)

### Community 58 - "voiceGate.test.ts"
Cohesion: 0.16
Nodes (9): micConstraints(), rmsOf(), VoiceGate, VoiceGateOptions, AudioWorkletProcessor, loadRnnoise(), LudoVoice, Rnnoise (+1 more)

### Community 59 - "solid.ts"
Cohesion: 0.13
Nodes (17): add(), BoxShape, Face, Fine, flat(), laid(), lathe(), looks() (+9 more)

### Community 60 - "client/dice.ts"
Cohesion: 0.18
Nodes (10): css(), Dice, diceFaces(), face(), IDLE, PIPS, Pose, SHOW (+2 more)

### Community 61 - "stage.ts"
Cohesion: 0.22
Nodes (8): Fit, fitBoard(), reach(), project(), StageOptions, TILT, TILT_RANGE, TableSpec

### Community 62 - "adminRouter"
Cohesion: 0.11
Nodes (7): adminRouter(), idParam(), lobbyParam(), CreateAccess, UserService, validateUsername(), express

### Community 63 - "tables.test.ts"
Cohesion: 0.13
Nodes (15): BusinessAction, JAIL, app, chip(), dice, hint(), ints, mount() (+7 more)

### Community 66 - "chess.test.ts"
Cohesion: 0.05
Nodes (96): PublicChess, sideOf(), Node, movesOf(), addTricks(), chooseMove(), CpuMove, CpuOptions (+88 more)

### Community 67 - "store.ts"
Cohesion: 0.16
Nodes (7): calls, http, screen(), sock, waitFor(), drawn, flush()

### Community 68 - "voiceStats.ts"
Cohesion: 0.16
Nodes (12): look(), Endpoint, endpoint(), endpointText(), routeText(), Sample, Stat, streamText() (+4 more)

### Community 69 - "render.ts"
Cohesion: 0.11
Nodes (21): boardOutline(), boardSvg(), CROWD_OFFSETS, fanOut(), PAWN_FOOT, Placement, placements(), placeOf() (+13 more)

### Community 70 - "GameState"
Cohesion: 0.15
Nodes (12): GameManager, GameManagerOptions, isChessAct(), Ack, matchesSchema(), BOT_BATTLE_TEMPO, GameEvent, GameState (+4 more)

### Community 71 - "FakeAudioContext"
Cohesion: 0.15
Nodes (4): ctx, FakeAudioContext, FakeNode, FakeParam

### Community 72 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution (+8 more)

### Community 73 - "heft.test.ts"
Cohesion: 0.16
Nodes (18): cache, centreLine(), f(), halfPath(), installMoustacheDefs(), LEVELS, MOUSTACHE_Y, moustacheSvg() (+10 more)

### Community 74 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution, outDir, rootDir (+6 more)

### Community 75 - "game.test.ts"
Cohesion: 0.18
Nodes (11): app, astroGame(), mount(), newGame(), powerGame(), pub(), resync(), seat() (+3 more)

### Community 77 - "Worker"
Cohesion: 0.15
Nodes (5): ChessEngine, EngineError, readTerms(), Worker, gone()

### Community 78 - "chess.duel.test.ts"
Cohesion: 0.09
Nodes (31): EmoteHost, migrate(), MIGRATIONS, openDb(), DiceFn, HISTORY_PAGE, MatchHistory, summarize() (+23 more)

### Community 79 - "AbandonVotes"
Cohesion: 0.14
Nodes (11): ABANDON_VOTE_MS, AbandonVoteOptions, AbandonVotes, Running, Channel, Member, VoiceManagerOptions, AbandonVote (+3 more)

### Community 80 - "RelaySender"
Cohesion: 0.21
Nodes (3): opusConfig(), RelaySender, relaySupport()

### Community 81 - "onHold"
Cohesion: 0.23
Nodes (12): HOLD_MS, HoldOptions, onHold(), arm(), cancel(), disarm(), fire(), move() (+4 more)

### Community 82 - "types.ts"
Cohesion: 0.08
Nodes (42): GOLDEN_INFO, POWER_INFO, pickReaction(), Reaction, REACTION_MS, ReactionKind, REACTIONS, announced (+34 more)

### Community 83 - "deviceHints.ts"
Cohesion: 0.29
Nodes (4): deviceHints(), MAX, UaData, DeviceInfo

### Community 84 - "listenVolumeVoice.test.ts"
Cohesion: 0.08
Nodes (4): audios, FakePC, mock, stream()

### Community 85 - "generateBoard"
Cohesion: 0.33
Nodes (7): generateBoard(), at(), homeCol(), pt(), square(), th(), numbers()

### Community 87 - "lobbies.ts"
Cohesion: 0.05
Nodes (38): SetupOptions, DB, CreateSource, TrustedHost, businessRulesOf(), chessRulesOf(), CreateGate, rulesNow() (+30 more)

### Community 88 - "sound.ts"
Cohesion: 0.10
Nodes (29): ApiError, CodeFieldOptions, AdminDevice, AdminSession, AdminUser, CreateAccessInfo, Tab, ALL_SFX (+21 more)

### Community 89 - "3.0.0"
Cohesion: 0.33
Nodes (6): 3.0.0, Added, Changed, Fixed, Not done, Tests

### Community 91 - "emit"
Cohesion: 0.12
Nodes (31): showError(), leaveLobby(), MenuView, openGameMenu(), item(), openThemeSheet(), paint(), voiceMenu() (+23 more)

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
Cohesion: 0.32
Nodes (6): makeVoiceWav(), fan(), rand(), pcm(), SAMPLES, VOICE_WAV_TIMES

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

### Community 116 - "render3d.ts"
Cohesion: 0.12
Nodes (11): along(), LOOKS, Mat, Renderer, renderModels(), SUN, SUN_RIGHT, SUN_UP (+3 more)

### Community 117 - "2.1.1"
Cohesion: 0.67
Nodes (3): 2.1.1, Fixed, Tests

### Community 118 - "2.5.1"
Cohesion: 0.67
Nodes (3): 2.5.1, Added, Tests

### Community 120 - "training.ts"
Cohesion: 0.07
Nodes (53): ChanceChart, takenHtml(), stepCard(), stepInfo(), takeStep(), lessonScreen(), dots(), find() (+45 more)

### Community 122 - "picker.test.ts"
Cohesion: 0.20
Nodes (5): GAME_KINDS, resetNet(), rng, SEATS, shown

### Community 123 - "4.1.0"
Cohesion: 0.67
Nodes (3): 4.1.0, Changed, Fixed

### Community 124 - "6.4.0"
Cohesion: 0.50
Nodes (4): 6.4.0, Added, Changed, Fixed

### Community 125 - "installKeyboardAvoidance"
Cohesion: 0.50
Nodes (3): installKeyboardAvoidance(), reveal(), sync()

### Community 126 - "sights.ts"
Cohesion: 0.16
Nodes (13): BOTTOM, flagOf(), flags, Frame, FRAME, inkOf(), LEFT, RIGHT (+5 more)

### Community 128 - "3.4.0"
Cohesion: 0.67
Nodes (3): 3.4.0, Added, Changed

### Community 129 - "6.0.0"
Cohesion: 0.67
Nodes (3): 6.0.0, Added, Changed

### Community 130 - "mySeat"
Cohesion: 0.33
Nodes (8): chooseWay(), answer(), victimsOf(), wayOf(), moveIntent(), moveToken(), pressToken(), send()

### Community 132 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, express@^5.3.0, helmet@^8.3.0, @jitsi/rnnoise-wasm@^0.2.1, selfsigned@^5.5.0, socket.io@^4.8.4, stockfish@10.0.2, werift@^0.25.2 (+5 more)

### Community 134 - "package.json"
Cohesion: 0.20
Nodes (9): description, vite@^8.3.5, engines, node, name, private, type, version (+1 more)

### Community 135 - "scripts"
Cohesion: 0.20
Nodes (10): scripts, build, cert:mkcert, dev, start, test, test:coverage, test:e2e (+2 more)

### Community 136 - "tableSummary.ts"
Cohesion: 0.32
Nodes (6): awardText(), clockText(), MONEY_AWARDS, shortMoney(), StatColumn, tableColumns()

### Community 139 - "screens.test.ts"
Cohesion: 0.28
Nodes (7): replies, sentOf(), chip(), lobby(), member(), seatOf(), shown

### Community 140 - "openTrade"
Cohesion: 0.46
Nodes (6): openTrade(), clamp(), offer(), others(), paint(), worth()

### Community 141 - "6.3.0"
Cohesion: 0.67
Nodes (3): 6.3.0, Changed, Fixed

## Knowledge Gaps
- **2 isolated node(s):** `RFC-6464`, `RFC-8445`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 940 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `serverHelpers.ts` to `server/chess/school.ts`, `gameScreen`, `chess/rules.ts`, `tables.ts`, `game.ts`, `serverHelpers.ts`, `shared/snakes.ts`, `client/voice.ts`, `screens/business.ts`, `shared/board.ts`, `e2e/helpers.ts`, `devDependencies`, `protocol.ts`, `apiRouter`, `lobbyMusic.ts`, `tests/helpers.ts`, `config.ts`, `gameMenu.ts`, `town.ts`, `results.ts`, `fakeNet.ts`, `audioPipeline.test.ts`, `appFlow.test.ts`, `serpents.ts`, `isp.ts`, `TestServer`, `FakePC`, `rollUpdate.test.ts`, `reducedMotion`, `sfu.ts`, `playbackVolume.test.ts`, `device.ts`, `voiceGate.test.ts`, `tables.test.ts`, `localRoute.test.ts`, `chess.test.ts`, `store.ts`, `voiceStats.ts`, `GameState`, `FakeAudioContext`, `heft.test.ts`, `game.test.ts`, `chess.duel.test.ts`, `types.ts`, `deviceHints.ts`, `listenVolumeVoice.test.ts`, `lobbies.ts`, `training.ts`, `picker.test.ts`, `package.json`, `screens.test.ts`?**
  _High betweenness centrality (0.133) - this node is a cross-community bridge._
- **Are the 8 inferred relationships involving `gameScreen()` (e.g. with `main.ts` and `.destroy()`) actually correct?**
  _`gameScreen()` has 8 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6464`, `RFC-8445` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `server/chess/school.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06163677592249021 - nodes in this community are weakly interconnected._
- **Why does `Changelog` connect `Changelog` to `3.0.0`, `2.2.0`, `2.4.0`, `3.2.0`, `1.2.0`, `2.1.0`, `2.3.0`, `2.5.0`, `3.1.0`, `3.3.0`, `4.2.0`, `5.0.0`, `1.1.0`, `1.3.0`, `1.4.0`, `1.4.1`, `1.5.1`, `1.6.0`, `1.7.0`, `1.8.0`, `2.1.1`, `2.5.1`, `4.1.0`, `6.4.0`, `3.4.0`, `6.0.0`, `6.3.0`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `gameScreen` be split into smaller, more focused modules?**
  _Cohesion score 0.08461538461538462 - nodes in this community are weakly interconnected._
- **Why does `Added` connect `tests/helpers.ts` to `4.1.0`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._