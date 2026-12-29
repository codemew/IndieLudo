# Graph Report - IndieLudo  (2026-12-29)

## Corpus Check
- 307 files · ~421,218 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .mid 1, .webmanifest 1)

## Summary
- 3687 nodes · 13331 edges · 145 communities (134 shown, 11 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 340 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `77868bab`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- server/chess/school.ts
- gameScreen
- chess/rules.ts
- app.ts
- parseFen
- game.ts
- ChessSchool
- server.ts
- serverHelpers.ts
- Solid
- ChessBoard
- frame.ts
- shared/snakes.ts
- shared/net.ts
- attachSocketHandlers
- esc
- screens/business.ts
- bot.ts
- VoiceClient
- e2e/helpers.ts
- devDependencies
- serverHelpers.ts
- tableScreen
- tables.ts
- protocol.ts
- makeBusiness
- businessSheets.ts
- apiRouter
- lobbyMusic.ts
- cpu.ts
- $
- tests/helpers.ts
- config.ts
- gameMenu.ts
- setup.sh
- look.ts
- socket.ts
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
- play
- FakePC
- powers.test.ts
- reducedMotion
- shared/business.ts
- ice.ts
- playbackVolume.test.ts
- device.ts
- voiceGate.test.ts
- solid.ts
- client/dice.ts
- presence.ts
- CreateAccess
- tables.test.ts
- VoiceServer
- types.ts
- chess.test.ts
- store.ts
- voiceStats.ts
- Color
- GameState
- FakeAudioContext
- compilerOptions
- heft.test.ts
- compilerOptions
- game.test.ts
- RelayPlayer
- Worker
- chess.duel.test.ts
- abandonVote.test.ts
- RelaySender
- onHold
- types.ts
- deviceHints.ts
- listenVolumeVoice.test.ts
- generateBoard
- sfuPhone
- lobbies.ts
- sound.ts
- 3.0.0
- reactions.test.ts
- gameMenu.ts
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
- 2.3.1
- training.ts
- picker.test.ts
- 4.1.0
- 6.4.0
- installKeyboardAvoidance
- sights.ts
- playEvents
- 3.4.0
- 6.0.0
- mySeat
- VoiceManager
- dependencies
- server/gate.ts
- package.json
- scripts
- tableSummary.ts
- models.test.ts
- Coach
- screens.test.ts
- openTrade
- 6.3.0
- freshDice
- happy-dom@^20.14.6
- @vitest/coverage-v8@^5.0.5

## God Nodes (most connected - your core abstractions)
1. `gameScreen()` - 139 edges
2. `$` - 134 edges
3. `vitest` - 119 edges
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
- `HopOptions` --references--> `Cell`  [EXTRACTED]
  ludo/src/client/board/animate.ts → ludo/src/shared/board.ts
- `title()` --calls--> `$`  [EXTRACTED]
  ludo/src/client/chess/frame.ts → ludo/src/client/ui.ts

## Import Cycles
- 2-file cycle: `ludo/src/client/board/animate.ts -> ludo/src/client/board/render.ts -> ludo/src/client/board/animate.ts`
- 2-file cycle: `ludo/src/client/chess/steps.ts -> ludo/src/client/screens/training.ts -> ludo/src/client/chess/steps.ts`

## Communities (145 total, 11 thin omitted)

### Community 0 - "server/chess/school.ts"
Cohesion: 0.06
Nodes (82): Danger, isDecided(), Judged, note(), Reason, Card, CARD_DAYS, cardDrill() (+74 more)

### Community 1 - "gameScreen"
Cohesion: 0.12
Nodes (34): renderPortals(), yardSize(), dieChip(), gameScreen(), announceRules(), announceTeams(), canMove(), canRoll() (+26 more)

### Community 2 - "chess/rules.ts"
Cohesion: 0.07
Nodes (119): ChessBoardOptions, ROLE_NAME, accuracyOf(), arrow(), both(), cap(), chance(), count() (+111 more)

### Community 3 - "app.ts"
Cohesion: 0.12
Nodes (42): connectSocket(), forgetGames(), inGame(), logout(), onAbandoned(), onGameUpdate(), onHello(), onLobbyState() (+34 more)

### Community 4 - "parseFen"
Cohesion: 0.12
Nodes (30): ChanceChart, takenHtml(), trainingScreen(), buttons(), cards(), jump(), keys(), look() (+22 more)

### Community 5 - "game.ts"
Cohesion: 0.06
Nodes (70): setEmoteHandler(), setGameHandler(), setRollHandler(), installPawnDefs(), StageOptions, Anchor, BubbleOption, BubbleSpec (+62 more)

### Community 6 - "ChessSchool"
Cohesion: 0.10
Nodes (10): Records, ChessSchool, lower(), ChessEnd, keyOf(), Move, placement(), Pos (+2 more)

### Community 7 - "server.ts"
Cohesion: 0.07
Nodes (19): AbandonVotes, compressedAssets(), TYPES, DEFAULT_SFU, HISTORY_PAGE, MatchHistory, summarize(), NetStatsTracker (+11 more)

### Community 8 - "serverHelpers.ts"
Cohesion: 0.13
Nodes (17): CHESS_EVENTS, join(), joinLearner(), open, clients, admin(), now(), open() (+9 more)

### Community 9 - "Solid"
Cohesion: 0.08
Nodes (33): ball(), battlements(), built, CITY, dome(), flag(), four(), Landmark (+25 more)

### Community 10 - "ChessBoard"
Cohesion: 0.06
Nodes (25): ChessBoard, free(), click(), down(), move(), up(), at(), Marks (+17 more)

### Community 11 - "frame.ts"
Cohesion: 0.09
Nodes (32): chessStage(), chessFrame(), onBoard(), title(), FACE, Frame, FrameOptions, noteHtml() (+24 more)

### Community 12 - "shared/snakes.ts"
Cohesion: 0.06
Nodes (48): lessonFor(), say(), chooseSnakes(), worth(), createBusiness(), isOut(), Rng, shuffle() (+40 more)

### Community 13 - "shared/net.ts"
Cohesion: 0.32
Nodes (8): Link, NET_HISTORY, NET_PING_INTERVAL_MS, NET_PING_TIMEOUT_MS, PlayerNet, roundPing(), SignalBars, signalBars()

### Community 14 - "attachSocketHandlers"
Cohesion: 0.11
Nodes (10): AppError, avatarOf(), botName(), colorsOf(), gameOf(), LobbyManager, sizeOf(), attachSocketHandlers() (+2 more)

### Community 15 - "esc"
Cohesion: 0.08
Nodes (69): api(), ApiError, enterApp(), item(), hostChoice(), leaveLobby(), nameOf(), send() (+61 more)

### Community 16 - "screens/business.ts"
Cohesion: 0.07
Nodes (43): WHY, Story, storyOf(), BankWhy, BID_STEP, BOOM_ROUNDS, boomOf(), BusinessEvent (+35 more)

### Community 17 - "bot.ts"
Cohesion: 0.19
Nodes (25): POWER_WANT, score(), threatened(), absoluteSquare(), isSafeSquare(), isSecondLap(), laneEntry(), onTrack() (+17 more)

### Community 18 - "VoiceClient"
Cohesion: 0.10
Nodes (3): iceGathered(), setOpusBitrate(), VoiceClient

### Community 19 - "e2e/helpers.ts"
Cohesion: 0.10
Nodes (25): move(), SHAPES, spot(), touch(), centre(), hold(), SHAPES, BUILT (+17 more)

### Community 20 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, concurrently@^10.0.6, puppeteer-core@^23.11.1, socket.io-client@^4.8.4, tsx@^4.23.15, @types/express@^5.0.6, @types/node@^24.19.2, typescript@^5.9.3 (+6 more)

### Community 21 - "serverHelpers.ts"
Cohesion: 0.09
Nodes (40): GameUpdate, RollUpdate, applyRollUpdate(), Turn, lobbyWithTwo(), game(), setup(), scriptedDice() (+32 more)

### Community 22 - "tableScreen"
Cohesion: 0.18
Nodes (22): setTableHandler(), setTempo(), chipRows(), tableScreen(), act(), at(), burst(), callout() (+14 more)

### Community 23 - "tables.ts"
Cohesion: 0.06
Nodes (34): BoardDice, boxHtml(), BoxOptions, gift(), makeSnakes(), boxes(), mover(), place() (+26 more)

### Community 24 - "protocol.ts"
Cohesion: 0.11
Nodes (33): AppState, EmoteId, NetStats, ClientToServer, COLOR_SET, Emote, FieldType, Hello (+25 more)

### Community 25 - "makeBusiness"
Cohesion: 0.09
Nodes (25): landmarkOf(), PieceLayer, tagRows(), sightHtml(), vehicleModel(), icon(), makeBusiness(), buyTip() (+17 more)

### Community 26 - "businessSheets.ts"
Cohesion: 0.10
Nodes (55): Tip, onAct(), buildings(), CASH_STEPS, groupName(), inOrder(), offerSide(), openDeeds() (+47 more)

### Community 27 - "apiRouter"
Cohesion: 0.06
Nodes (39): adminRouter(), idParam(), lobbyParam(), ApiOptions, apiRouter(), codeFits(), requireDevice(), bearer() (+31 more)

### Community 28 - "lobbyMusic.ts"
Cohesion: 0.07
Nodes (15): CROSSFADE_S, LobbyMusic, MUSIC_VOLUME, MusicDeps, MusicLobby, MusicMode, MusicRule, startLobbyMusic() (+7 more)

### Community 29 - "cpu.ts"
Cohesion: 0.08
Nodes (27): Node, OpeningBook, addTricks(), chooseMove(), CpuMove, CpuOptions, Dials, dialsFor() (+19 more)

### Community 30 - "$"
Cohesion: 0.08
Nodes (44): paintSound(), ART, gameArt(), gameCards(), screenOf(), paintSound(), createLobbyDialog(), submit() (+36 more)

### Community 31 - "tests/helpers.ts"
Cohesion: 0.13
Nodes (47): AwardKey, EMPTY_STATS, gameAwards(), playerStats(), BASE, boardFor(), HOME, LAP2_FIRST (+39 more)

### Community 32 - "config.ts"
Cohesion: 0.10
Nodes (27): RFC-6464, ConfigOverrides, DEFAULT_ISP, DEFAULT_PASSWORDS, DEFAULTS, ENV_MAP, IspConfig, loadConfig() (+19 more)

### Community 33 - "gameMenu.ts"
Cohesion: 0.08
Nodes (39): boot(), bindFullscreenButton(), paint(), canFullscreen(), enterFullscreen(), exitFullscreen(), FsDocument, FsElement (+31 more)

### Community 34 - "setup.sh"
Cohesion: 0.17
Nodes (35): add_nvm_to_shell_rc(), apt_update_once(), as_root(), ask(), chrome_runs(), config_get(), config_set_passwords(), confirm() (+27 more)

### Community 35 - "look.ts"
Cohesion: 0.09
Nodes (11): SightLayer, fitBoard(), reach(), project(), Stage, down(), move(), up() (+3 more)

### Community 36 - "socket.ts"
Cohesion: 0.10
Nodes (19): TokenBucket, clientIp(), LudoSocket, MAX_SOCKETS_PER_IP, MAX_SOCKETS_PER_USER, rooms, SocketData, EMOTE_LIMITS (+11 more)

### Community 37 - "town.ts"
Cohesion: 0.12
Nodes (33): tree(), band(), BLOCKS, businessBoardSvg(), CAR_COLORS, decksHtml(), homesSprite(), nameLines() (+25 more)

### Community 38 - "Ludo"
Cohesion: 0.06
Nodes (32): Business, Chess, Configuration (`config.json`), Data use and connection, Development, End of game: awards and stats, Golden token (optional), How players get in (+24 more)

### Community 39 - "lobby-tune.mts"
Cohesion: 0.07
Nodes (27): BASE, BRIDGE_ANSWER, BRIDGE_ASK, BRIDGE_CHORDS, CHORDS, dry, HARMONY, HOOK (+19 more)

### Community 40 - "results.ts"
Cohesion: 0.09
Nodes (39): durationText(), HistoryPanel, matchCard(), matchTags(), openedMatch, openMatch(), PLACES, playerRow() (+31 more)

### Community 41 - "fakeNet.ts"
Cohesion: 0.15
Nodes (12): connect, disconnect, emit, installNetworkListeners, isConnected, onNetworkChange, probe, reconnectNow (+4 more)

### Community 42 - "audioPipeline.test.ts"
Cohesion: 0.08
Nodes (8): audio, chunk(), codec, FakeCtx, FakeDecoder, FakeEncoder, Node, pcm()

### Community 43 - "appFlow.test.ts"
Cohesion: 0.22
Nodes (11): appMock, calls, http, tab(), click(), flush(), modalButton(), setupDom() (+3 more)

### Community 44 - "serpents.ts"
Cohesion: 0.15
Nodes (26): at(), dist(), girth(), ladderLine(), px(), rails(), rail(), rungs() (+18 more)

### Community 45 - "isp.ts"
Cohesion: 0.15
Nodes (10): ipv4ToInt(), ipv6ToParts(), IspLookup, IspOptions, IspTables, LOCAL_NETWORK, lookupIn(), parseIp2Asn() (+2 more)

### Community 47 - "TestServer"
Cohesion: 0.12
Nodes (13): ips, config, { version }, LudoServer, LudoServerIO, CertMeta, lanAddresses(), loadTls() (+5 more)

### Community 48 - "FakePC"
Cohesion: 0.08
Nodes (3): FakePC, net, sent

### Community 49 - "Changelog"
Cohesion: 0.08
Nodes (23): 1.0.0, 1.5.0, 2.0.0, 2.0.1, 3.1.1, 3.5.0, 5.1.0, 6.1.0 (+15 more)

### Community 50 - "play"
Cohesion: 0.08
Nodes (32): codeField(), lockFor(), paint(), submit(), CodeFieldOptions, Emotes, land(), vibrate() (+24 more)

### Community 51 - "FakePC"
Cohesion: 0.08
Nodes (3): FakePC, mock, sent

### Community 52 - "powers.test.ts"
Cohesion: 0.24
Nodes (14): chooseMove(), boardOf(), createGameState(), seat(), finished(), make(), check(), play() (+6 more)

### Community 53 - "reducedMotion"
Cohesion: 0.22
Nodes (18): atTempo(), flapMoustache(), float(), fly(), follow(), hop(), hopOnce(), HopOptions (+10 more)

### Community 54 - "shared/business.ts"
Cohesion: 0.17
Nodes (25): anyTrade(), advance(), afterLanding(), applyBusiness(), legal(), need(), drawCard(), endOffer() (+17 more)

### Community 55 - "ice.ts"
Cohesion: 0.30
Nodes (13): RFC-8445, publicHostAddress(), hasLocalCandidates(), internetFirst(), isIPv4(), isLocalAddress(), isLocalCandidate(), localRouteFor() (+5 more)

### Community 56 - "playbackVolume.test.ts"
Cohesion: 0.15
Nodes (15): context(), contextClass(), elementVolumeWorks(), releasePlayback(), resetPlaybackVolume(), resumePlayback(), Routed, routed (+7 more)

### Community 57 - "device.ts"
Cohesion: 0.27
Nodes (13): browserFromHints(), browserFromUa(), clean(), describeDevice(), DeviceDescription, major(), majorMinor(), MAKERS (+5 more)

### Community 58 - "voiceGate.test.ts"
Cohesion: 0.10
Nodes (13): canDenoise(), MicChain, micConstraints(), rnnoiseWasm(), micOptions(), rmsOf(), VoiceGate, VoiceGateOptions (+5 more)

### Community 59 - "solid.ts"
Cohesion: 0.11
Nodes (19): add(), BoxShape, Face, Fine, flat(), laid(), lathe(), looks() (+11 more)

### Community 60 - "client/dice.ts"
Cohesion: 0.18
Nodes (10): css(), Dice, diceFaces(), face(), IDLE, PIPS, Pose, SHOW (+2 more)

### Community 61 - "presence.ts"
Cohesion: 0.20
Nodes (6): ClientHints, Connection, Presence, PresenceOptions, OnlineDevice, OnlineWhere

### Community 62 - "CreateAccess"
Cohesion: 0.11
Nodes (10): CreateAccess, CreateGate, hashLobbyPassword(), verifyLobbyPassword(), alice, bob, carol, make() (+2 more)

### Community 63 - "tables.test.ts"
Cohesion: 0.14
Nodes (14): BusinessAction, app, chip(), dice, hint(), ints, mount(), pub() (+6 more)

### Community 65 - "types.ts"
Cohesion: 0.14
Nodes (23): Added, HIDDEN, raidProgress(), eventsFor(), hiddenFrom(), initialOrbs(), nextRandom(), pick() (+15 more)

### Community 66 - "chess.test.ts"
Cohesion: 0.06
Nodes (52): BANDS, COURSE, FROM, heaps, KEEP, kept, names, openings (+44 more)

### Community 67 - "store.ts"
Cohesion: 0.22
Nodes (5): calls, http, screen(), sock, waitFor()

### Community 68 - "voiceStats.ts"
Cohesion: 0.08
Nodes (29): onNetworkChange(), reconnectNow(), send(), LinkReport, Peer, PeerStatus, pickMicAfterChange(), RouteSummary (+21 more)

### Community 69 - "Color"
Cohesion: 0.06
Nodes (46): boardOutline(), boardSvg(), CROWD_OFFSETS, fanOut(), PAWN_FOOT, Placement, placements(), placeOf() (+38 more)

### Community 70 - "GameState"
Cohesion: 0.28
Nodes (4): GameManager, isChessAct(), Ack, matchesSchema()

### Community 71 - "FakeAudioContext"
Cohesion: 0.15
Nodes (4): ctx, FakeAudioContext, FakeNode, FakeParam

### Community 72 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution (+8 more)

### Community 73 - "heft.test.ts"
Cohesion: 0.17
Nodes (18): cache, centreLine(), f(), halfPath(), installMoustacheDefs(), LEVELS, MOUSTACHE_Y, rad() (+10 more)

### Community 74 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution, outDir, rootDir (+6 more)

### Community 75 - "game.test.ts"
Cohesion: 0.12
Nodes (13): GameEvent, GameState, app, astroGame(), mount(), newGame(), powerGame(), pub() (+5 more)

### Community 76 - "RelayPlayer"
Cohesion: 0.15
Nodes (4): transportName(), routesIn(), talkLevel(), RelayPlayer

### Community 77 - "Worker"
Cohesion: 0.18
Nodes (5): ChessEngine, EngineError, readTerms(), Worker, gone()

### Community 78 - "chess.duel.test.ts"
Cohesion: 0.08
Nodes (41): EmoteHost, PublicChess, LiveGame, actionOf(), LiveTable, PHASE_TIME, TableGames, TableGamesOptions (+33 more)

### Community 79 - "abandonVote.test.ts"
Cohesion: 0.31
Nodes (8): ABANDON_VOTE_MS, AbandonVoteOptions, Running, AbandonVote, AbandonVoteEnd, alice, bob, carol

### Community 80 - "RelaySender"
Cohesion: 0.19
Nodes (5): Incoming, opusConfig(), RelaySender, relaySupport(), BOT_BATTLE_TEMPO

### Community 81 - "onHold"
Cohesion: 0.33
Nodes (10): onHold(), arm(), cancel(), disarm(), fire(), move(), onClick(), onContextMenu() (+2 more)

### Community 82 - "types.ts"
Cohesion: 0.09
Nodes (22): SetupOptions, cryptoDice(), DiceFn, Forced, GameManagerOptions, LiveGame, StartOptions, SCHEMAS (+14 more)

### Community 83 - "deviceHints.ts"
Cohesion: 0.29
Nodes (3): MAX, UaData, DeviceInfo

### Community 84 - "listenVolumeVoice.test.ts"
Cohesion: 0.08
Nodes (4): audios, FakePC, mock, stream()

### Community 85 - "generateBoard"
Cohesion: 0.33
Nodes (7): generateBoard(), at(), homeCol(), pt(), square(), th(), numbers()

### Community 87 - "lobbies.ts"
Cohesion: 0.06
Nodes (35): businessRulesOf(), chessRulesOf(), Lobby, rulesNow(), LobbyManagerOptions, LobbyUser, MAX_MEMBERS, snakesRulesOf() (+27 more)

### Community 88 - "sound.ts"
Cohesion: 0.12
Nodes (27): bindViewButton(), listeners, set3d(), tell(), ALL_SFX, bell(), brass(), buildRoom() (+19 more)

### Community 89 - "3.0.0"
Cohesion: 0.33
Nodes (6): 3.0.0, Added, Changed, Fixed, Not done, Tests

### Community 90 - "reactions.test.ts"
Cohesion: 0.31
Nodes (7): pickReaction(), Reaction, REACTION_MS, ReactionKind, REACTIONS, tokenEmoji(), COUNTED

### Community 91 - "gameMenu.ts"
Cohesion: 0.15
Nodes (18): Fit, TILT_RANGE, leaveLobby(), MenuView, openGameMenu(), openThemeSheet(), paint(), voiceMenu() (+10 more)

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
Nodes (10): along(), LOOKS, Mat, Renderer, SUN, SUN_RIGHT, SUN_UP, V (+2 more)

### Community 117 - "2.1.1"
Cohesion: 0.67
Nodes (3): 2.1.1, Fixed, Tests

### Community 118 - "2.5.1"
Cohesion: 0.67
Nodes (3): 2.5.1, Added, Tests

### Community 119 - "2.3.1"
Cohesion: 0.67
Nodes (3): 2.3.1, Fixed, Tests

### Community 120 - "training.ts"
Cohesion: 0.08
Nodes (45): FrameButton, stepCard(), stepInfo(), takeStep(), left, learn(), PANELS, ratingLine() (+37 more)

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
Cohesion: 0.14
Nodes (19): landmarkModel(), renderModels(), slow3d(), BOTTOM, flagOf(), flags, Frame, FRAME (+11 more)

### Community 127 - "playEvents"
Cohesion: 0.21
Nodes (17): sleep(), renderOrbs(), basePulse(), burst(), callout(), firstBloodBanner(), heavyLanding(), jolt() (+9 more)

### Community 128 - "3.4.0"
Cohesion: 0.67
Nodes (3): 3.4.0, Added, Changed

### Community 129 - "6.0.0"
Cohesion: 0.67
Nodes (3): 6.0.0, Added, Changed

### Community 130 - "mySeat"
Cohesion: 0.23
Nodes (15): chooseStacked(), chooseWay(), answer(), victimsOf(), wayOf(), name(), moveIntent(), moveToken() (+7 more)

### Community 132 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, express@^5.3.0, helmet@^8.3.0, @jitsi/rnnoise-wasm@^0.2.1, selfsigned@^5.5.0, socket.io@^4.8.4, stockfish@10.0.2, werift@^0.25.2 (+5 more)

### Community 133 - "server/gate.ts"
Cohesion: 0.22
Nodes (7): codeBanner(), formatCode(), Gate, GateOptions, IpRecord, LOCKOUT_MINUTES, VerifyResult

### Community 134 - "package.json"
Cohesion: 0.20
Nodes (9): description, vite@^8.3.5, engines, node, name, private, type, version (+1 more)

### Community 135 - "scripts"
Cohesion: 0.20
Nodes (10): scripts, build, cert:mkcert, dev, start, test, test:coverage, test:e2e (+2 more)

### Community 136 - "tableSummary.ts"
Cohesion: 0.29
Nodes (8): clockText(), MONEY_AWARDS, podiumLine(), shortMoney(), StatColumn, tableColumns(), netWorth(), TableAward

### Community 137 - "models.test.ts"
Cohesion: 0.22
Nodes (7): SPOTS, BRIGHT, SHINE, THIN, VEHICLES, SIX, view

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 934 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `serverHelpers.ts` to `server/chess/school.ts`, `chess/rules.ts`, `game.ts`, `shared/snakes.ts`, `shared/net.ts`, `screens/business.ts`, `bot.ts`, `e2e/helpers.ts`, `devDependencies`, `serverHelpers.ts`, `protocol.ts`, `businessSheets.ts`, `apiRouter`, `lobbyMusic.ts`, `cpu.ts`, `tests/helpers.ts`, `config.ts`, `gameMenu.ts`, `results.ts`, `fakeNet.ts`, `audioPipeline.test.ts`, `appFlow.test.ts`, `serpents.ts`, `isp.ts`, `TestServer`, `FakePC`, `FakePC`, `powers.test.ts`, `ice.ts`, `playbackVolume.test.ts`, `device.ts`, `voiceGate.test.ts`, `CreateAccess`, `tables.test.ts`, `types.ts`, `chess.test.ts`, `store.ts`, `voiceStats.ts`, `Color`, `FakeAudioContext`, `heft.test.ts`, `game.test.ts`, `chess.duel.test.ts`, `abandonVote.test.ts`, `RelaySender`, `types.ts`, `deviceHints.ts`, `listenVolumeVoice.test.ts`, `lobbies.ts`, `reactions.test.ts`, `picker.test.ts`, `package.json`, `models.test.ts`, `screens.test.ts`, `freshDice`?**
  _High betweenness centrality (0.123) - this node is a cross-community bridge._
- **Are the 8 inferred relationships involving `gameScreen()` (e.g. with `main.ts` and `.destroy()`) actually correct?**
  _`gameScreen()` has 8 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6464`, `RFC-8445` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `server/chess/school.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.060570762958648806 - nodes in this community are weakly interconnected._
- **Why does `Changelog` connect `Changelog` to `3.0.0`, `2.2.0`, `2.4.0`, `3.2.0`, `1.2.0`, `2.1.0`, `2.3.0`, `2.5.0`, `3.1.0`, `3.3.0`, `4.2.0`, `5.0.0`, `1.1.0`, `1.3.0`, `1.4.0`, `1.4.1`, `1.5.1`, `1.6.0`, `1.7.0`, `1.8.0`, `2.1.1`, `2.5.1`, `2.3.1`, `4.1.0`, `6.4.0`, `3.4.0`, `6.0.0`, `6.3.0`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Should `gameScreen` be split into smaller, more focused modules?**
  _Cohesion score 0.12100840336134454 - nodes in this community are weakly interconnected._
- **Why does `Added` connect `types.ts` to `4.1.0`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._