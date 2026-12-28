# Graph Report - IndieLudo  (2026-12-28)

## Corpus Check
- 301 files · ~409,894 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .mid 1, .webmanifest 1)

## Summary
- 3572 nodes · 12974 edges · 128 communities (121 shown, 7 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 317 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8af483a4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- server/chess/school.ts
- gameScreen
- chess/rules.ts
- app.ts
- duel.ts
- lobbies.ts
- ChessSchool
- attachSocketHandlers
- serverHelpers.ts
- sights.ts
- ChessBoard
- chess.test.ts
- tables.ts
- shared/net.ts
- attachSocketHandlers
- esc
- screens/business.ts
- shared/rules.ts
- VoiceClient
- e2e/helpers.ts
- package.json
- startTestServer
- play
- el
- protocol.ts
- makeBusiness
- shared/business.ts
- apiRouter
- lobbyMusic.ts
- cpu.ts
- $
- tests/helpers.ts
- server.ts
- gameMenu.ts
- setup.sh
- look.ts
- socket.ts
- voiceUi.ts
- Ludo
- lobby-tune.mts
- results.ts
- fakeNet.ts
- audioPipeline.test.ts
- appFlow.test.ts
- serpents.ts
- isp.ts
- SeatedGames
- client/net.ts
- FakePC
- Changelog
- emoteUi.ts
- FakePC
- powers.test.ts
- reducedMotion
- shared/business.ts
- ice.ts
- playbackVolume.test.ts
- device.ts
- voiceGate.test.ts
- chess/pieces.ts
- client/dice.ts
- presence.ts
- context.ts
- tables.test.ts
- VoiceServer
- chess.integration.test.ts
- chess-content.mts
- store.ts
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
- chess.duel.test.ts
- abandonVote.test.ts
- RelaySender
- onHold
- types.ts
- vitest
- play
- generateBoard
- sfu.integration.test.ts
- context.ts
- playStep
- 3.0.0
- tempoOf
- themes.test.ts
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
- rng
- 2.1.1
- 2.5.1
- 2.3.1
- ratingLine
- picker.test.ts
- 4.1.0
- 6.4.0
- installKeyboardAvoidance
- 3.4.0
- 6.0.0

## God Nodes (most connected - your core abstractions)
1. `gameScreen()` - 139 edges
2. `$` - 133 edges
3. `vitest` - 118 edges
4. `esc()` - 117 edges
5. `el()` - 102 edges
6. `attachSocketHandlers()` - 99 edges
7. `play()` - 88 edges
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
- `down()` --calls--> `is3d()`  [EXTRACTED]
  ludo/src/client/board/stage.ts → ludo/src/client/look.ts

## Import Cycles
- 2-file cycle: `ludo/src/client/board/animate.ts -> ludo/src/client/board/render.ts -> ludo/src/client/board/animate.ts`
- 2-file cycle: `ludo/src/client/chess/steps.ts -> ludo/src/client/screens/training.ts -> ludo/src/client/chess/steps.ts`

## Communities (128 total, 7 thin omitted)

### Community 0 - "server/chess/school.ts"
Cohesion: 0.05
Nodes (115): ChanceChart, Frame, stepCard(), stepInfo(), takeStep(), PANELS, skillSheet(), startSheet() (+107 more)

### Community 1 - "gameScreen"
Cohesion: 0.08
Nodes (58): placements(), renderOrbs(), gameScreen(), announceRules(), announceTeams(), basePulse(), burst(), callout() (+50 more)

### Community 2 - "chess/rules.ts"
Cohesion: 0.07
Nodes (107): accuracyOf(), arrow(), both(), cap(), count(), dangerOf(), explainTheirs(), habitOf() (+99 more)

### Community 3 - "app.ts"
Cohesion: 0.16
Nodes (35): connectSocket(), forgetGames(), inGame(), onAbandoned(), onGameUpdate(), onHello(), onLobbyState(), onRollUpdate() (+27 more)

### Community 4 - "duel.ts"
Cohesion: 0.09
Nodes (55): trainingScreen(), back(), buttons(), cards(), firstMoment(), giveUp(), jump(), keys() (+47 more)

### Community 5 - "lobbies.ts"
Cohesion: 0.06
Nodes (61): Anchor, BubbleOption, BubbleSpec, OpenBubble, serverTime(), adjusted(), keyFor(), levels (+53 more)

### Community 6 - "ChessSchool"
Cohesion: 0.09
Nodes (16): ChessBoardOptions, FrameOptions, chance(), Danger, isDecided(), Records, ChessSchool, Look (+8 more)

### Community 7 - "attachSocketHandlers"
Cohesion: 0.09
Nodes (9): AbandonVotes, NetStatsTracker, listen(), redirectServer(), startServer(), attachSocketHandlers(), VoiceManager, rollUpdateOf() (+1 more)

### Community 8 - "serverHelpers.ts"
Cohesion: 0.15
Nodes (22): clients, setup(), admin(), now(), open(), unlock(), wrong(), ADMIN_PW (+14 more)

### Community 9 - "sights.ts"
Cohesion: 0.04
Nodes (51): battlements(), built, CITY, dome(), flag(), four(), Landmark, landmarkModel() (+43 more)

### Community 10 - "ChessBoard"
Cohesion: 0.07
Nodes (28): ChessBoard, free(), click(), down(), move(), up(), at(), chessStage() (+20 more)

### Community 11 - "chess.test.ts"
Cohesion: 0.05
Nodes (71): chessFrame(), onBoard(), noteHtml(), sparkle(), Riddle, riddleOf(), Solver, SolverResult (+63 more)

### Community 12 - "tables.ts"
Cohesion: 0.04
Nodes (89): HOW, say(), PublicSnakes, SURPRISE_INFO, Shell, TableGame, awardText(), clockText() (+81 more)

### Community 13 - "shared/net.ts"
Cohesion: 0.32
Nodes (8): Link, NET_HISTORY, NET_PING_INTERVAL_MS, NET_PING_TIMEOUT_MS, PlayerNet, roundPing(), SignalBars, signalBars()

### Community 14 - "attachSocketHandlers"
Cohesion: 0.11
Nodes (11): AppError, avatarOf(), botName(), colorsOf(), gameOf(), hashLobbyPassword(), LobbyManager, sizeOf() (+3 more)

### Community 15 - "esc"
Cohesion: 0.15
Nodes (37): api(), hostChoice(), leaveLobby(), nameOf(), send(), markLeaving(), takeLeaving(), adminScreen() (+29 more)

### Community 16 - "screens/business.ts"
Cohesion: 0.06
Nodes (55): boxHtml(), BoxOptions, band(), BLOCKS, businessBoardSvg(), CARS, decksHtml(), housesHtml() (+47 more)

### Community 17 - "shared/rules.ts"
Cohesion: 0.11
Nodes (53): Added, POWER_WANT, score(), threatened(), absoluteSquare(), boardFor(), isSafeSquare(), isSecondLap() (+45 more)

### Community 18 - "VoiceClient"
Cohesion: 0.10
Nodes (4): releasePlayback(), iceGathered(), VoiceClient, VoiceSignalIn

### Community 19 - "e2e/helpers.ts"
Cohesion: 0.10
Nodes (25): move(), SHAPES, spot(), touch(), centre(), hold(), SHAPES, BUILT (+17 more)

### Community 20 - "package.json"
Cohesion: 0.05
Nodes (49): dependencies, express@^5.3.0, helmet@^8.3.0, @jitsi/rnnoise-wasm@^0.2.1, selfsigned@^5.5.0, stockfish@10.0.2, werift@^0.25.2, description (+41 more)

### Community 21 - "startTestServer"
Cohesion: 0.14
Nodes (21): SwapEnd, lobbyWithTwo(), clients, game(), scriptedDice(), clients, client(), createLobby() (+13 more)

### Community 22 - "play"
Cohesion: 0.07
Nodes (58): setTableHandler(), showError(), Fit, StageOptions, TILT, TILT_RANGE, leaveLobby(), MenuView (+50 more)

### Community 23 - "el"
Cohesion: 0.08
Nodes (48): ApiError, enterApp(), logout(), codeField(), lockFor(), paint(), submit(), CodeFieldOptions (+40 more)

### Community 24 - "protocol.ts"
Cohesion: 0.13
Nodes (29): AppState, GameKind, NetStats, ClientToServer, COLOR_SET, FieldType, GameUpdate, Hello (+21 more)

### Community 25 - "makeBusiness"
Cohesion: 0.07
Nodes (24): BoardDice, PieceLayer, tagRows(), vehicleModel(), makeBusiness(), flash(), look(), openStory() (+16 more)

### Community 26 - "shared/business.ts"
Cohesion: 0.09
Nodes (62): buyTip(), lookHtml(), onAct(), paintMiddle(), paintPanel(), pay(), showCard(), buildings() (+54 more)

### Community 27 - "apiRouter"
Cohesion: 0.06
Nodes (28): ApiOptions, apiRouter(), codeFits(), requireDevice(), bearer(), DEVICE_COOKIE, Locals, locals() (+20 more)

### Community 28 - "lobbyMusic.ts"
Cohesion: 0.07
Nodes (14): CROSSFADE_S, LobbyMusic, MUSIC_VOLUME, MusicDeps, MusicLobby, MusicMode, MusicRule, startLobbyMusic() (+6 more)

### Community 29 - "cpu.ts"
Cohesion: 0.07
Nodes (25): OpeningBook, addTricks(), chooseMove(), CpuMove, CpuOptions, Dials, dialsFor(), forward() (+17 more)

### Community 30 - "$"
Cohesion: 0.09
Nodes (32): paintSound(), title(), ART, gameArt(), gameCards(), paintSound(), homeScreen(), paintSound() (+24 more)

### Community 31 - "tests/helpers.ts"
Cohesion: 0.16
Nodes (35): chooseMove(), AwardKey, EMPTY_STATS, gameAwards(), playerStats(), BASE, HOME, LAP2_FIRST (+27 more)

### Community 32 - "server.ts"
Cohesion: 0.05
Nodes (50): RFC-6464, SetupOptions, ips, compressedAssets(), TYPES, ConfigOverrides, DEFAULT_ISP, DEFAULT_PASSWORDS (+42 more)

### Community 33 - "gameMenu.ts"
Cohesion: 0.06
Nodes (49): boot(), bindFullscreenButton(), paint(), canFullscreen(), enterFullscreen(), exitFullscreen(), FsDocument, FsElement (+41 more)

### Community 34 - "setup.sh"
Cohesion: 0.17
Nodes (35): add_nvm_to_shell_rc(), apt_update_once(), as_root(), ask(), chrome_runs(), config_get(), config_set_passwords(), confirm() (+27 more)

### Community 35 - "look.ts"
Cohesion: 0.11
Nodes (8): fitBoard(), reach(), project(), Stage, down(), move(), up(), step()

### Community 36 - "socket.ts"
Cohesion: 0.08
Nodes (20): socket.io@^4.8.4, TokenBucket, clientIp(), lobbyBroadcaster(), LudoSocket, MAX_SOCKETS_PER_IP, MAX_SOCKETS_PER_USER, rooms (+12 more)

### Community 37 - "voiceUi.ts"
Cohesion: 0.13
Nodes (23): ICONS, routeText(), streamText(), eventsOf(), explain(), GAME_TRANSPORT, isHost(), linkDetails() (+15 more)

### Community 38 - "Ludo"
Cohesion: 0.06
Nodes (32): Business, Chess, Configuration (`config.json`), Data use and connection, Development, End of game: awards and stats, Golden token (optional), How players get in (+24 more)

### Community 39 - "lobby-tune.mts"
Cohesion: 0.07
Nodes (27): BASE, BRIDGE_ANSWER, BRIDGE_ASK, BRIDGE_CHORDS, CHORDS, dry, HARMONY, HOOK (+19 more)

### Community 40 - "results.ts"
Cohesion: 0.09
Nodes (41): durationText(), HistoryPanel, matchCard(), matchTags(), openedMatch, openMatch(), PLACES, playerRow() (+33 more)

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
Cohesion: 0.21
Nodes (23): at(), dist(), girth(), ladderLine(), px(), rails(), rail(), rungs() (+15 more)

### Community 45 - "isp.ts"
Cohesion: 0.06
Nodes (14): ipv4ToInt(), ipv6ToParts(), IspLookup, IspOptions, IspTables, LOCAL_NETWORK, lookupIn(), parseIp2Asn() (+6 more)

### Community 47 - "client/net.ts"
Cohesion: 0.13
Nodes (11): banner(), ClientSocket, connect(), disconnect(), installNetworkListeners(), NetHandlers, networkListeners, onNetworkChange() (+3 more)

### Community 48 - "FakePC"
Cohesion: 0.08
Nodes (3): FakePC, net, sent

### Community 49 - "Changelog"
Cohesion: 0.08
Nodes (23): 1.0.0, 1.5.0, 2.0.0, 2.0.1, 3.1.1, 3.5.0, 5.1.0, 6.1.0 (+15 more)

### Community 50 - "emoteUi.ts"
Cohesion: 0.15
Nodes (13): EmoteHost, Emotes, land(), vibrate(), pressToken(), EmoteId, isReaction(), isThrow() (+5 more)

### Community 51 - "FakePC"
Cohesion: 0.08
Nodes (3): FakePC, mock, sent

### Community 52 - "powers.test.ts"
Cohesion: 0.22
Nodes (14): boardOf(), createGameState(), POWERS, seat(), finished(), make(), check(), play() (+6 more)

### Community 53 - "reducedMotion"
Cohesion: 0.21
Nodes (23): atTempo(), flapMoustache(), float(), fly(), follow(), hop(), hopOnce(), HopOptions (+15 more)

### Community 54 - "shared/business.ts"
Cohesion: 0.15
Nodes (32): anyTrade(), advance(), afterLanding(), applyBusiness(), legal(), need(), BankWhy, BID_STEP (+24 more)

### Community 55 - "ice.ts"
Cohesion: 0.26
Nodes (13): RFC-8445, publicHostAddress(), hasLocalCandidates(), internetFirst(), isIPv4(), isLocalAddress(), isLocalCandidate(), localRouteFor() (+5 more)

### Community 56 - "playbackVolume.test.ts"
Cohesion: 0.15
Nodes (14): context(), contextClass(), elementVolumeWorks(), resetPlaybackVolume(), resumePlayback(), Routed, routed, setPlaybackVolume() (+6 more)

### Community 57 - "device.ts"
Cohesion: 0.27
Nodes (13): browserFromHints(), browserFromUa(), clean(), describeDevice(), DeviceDescription, major(), majorMinor(), MAKERS (+5 more)

### Community 58 - "voiceGate.test.ts"
Cohesion: 0.10
Nodes (13): canDenoise(), MicChain, micConstraints(), rnnoiseWasm(), micOptions(), rmsOf(), VoiceGate, VoiceGateOptions (+5 more)

### Community 59 - "chess/pieces.ts"
Cohesion: 0.17
Nodes (9): EXTRA, figure(), foot(), installPieces(), KNIGHT(), Point, PROFILE, TALL (+1 more)

### Community 60 - "client/dice.ts"
Cohesion: 0.16
Nodes (11): css(), Dice, diceFaces(), dieChip(), face(), IDLE, PIPS, Pose (+3 more)

### Community 61 - "presence.ts"
Cohesion: 0.20
Nodes (6): ClientHints, Connection, Presence, PresenceOptions, OnlineDevice, OnlineWhere

### Community 62 - "context.ts"
Cohesion: 0.16
Nodes (7): adminRouter(), idParam(), lobbyParam(), Config, Ctx, Gate, CreateAccess

### Community 63 - "tables.test.ts"
Cohesion: 0.15
Nodes (13): app, chip(), dice, hint(), ints, mount(), pub(), q() (+5 more)

### Community 65 - "chess.integration.test.ts"
Cohesion: 0.20
Nodes (10): TableUpdate, PublicTable, CHESS_EVENTS, join(), joinLearner(), open, join(), nextTable() (+2 more)

### Community 66 - "chess-content.mts"
Cohesion: 0.14
Nodes (11): BANDS, COURSE, FROM, heaps, KEEP, kept, names, openings (+3 more)

### Community 67 - "store.ts"
Cohesion: 0.18
Nodes (6): listeners, calls, http, screen(), sock, waitFor()

### Community 68 - "voiceStats.ts"
Cohesion: 0.12
Nodes (19): LinkReport, Peer, PeerStatus, pickMicAfterChange(), RouteSummary, setOpusBitrate(), SfuLink, VoiceReport (+11 more)

### Community 69 - "Color"
Cohesion: 0.06
Nodes (41): boardSvg(), CROWD_OFFSETS, fanOut(), PAWN_FOOT, Placement, placeOf(), polygonBoardSvg(), pts() (+33 more)

### Community 70 - "GameState"
Cohesion: 0.18
Nodes (7): GameManager, actionOf(), isChessAct(), Ack, matchesSchema(), GameEvent, GameState

### Community 71 - "FakeAudioContext"
Cohesion: 0.15
Nodes (4): ctx, FakeAudioContext, FakeNode, FakeParam

### Community 72 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution (+8 more)

### Community 73 - "game.ts"
Cohesion: 0.08
Nodes (32): setEmoteHandler(), setGameHandler(), setRollHandler(), boardOutline(), installPawnDefs(), renderPortals(), yardSize(), cache (+24 more)

### Community 74 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution, outDir, rootDir (+6 more)

### Community 75 - "game.test.ts"
Cohesion: 0.18
Nodes (11): app, astroGame(), mount(), newGame(), powerGame(), pub(), resync(), seat() (+3 more)

### Community 76 - "RelayPlayer"
Cohesion: 0.17
Nodes (5): transportName(), routesIn(), talkLevel(), look(), RelayPlayer

### Community 77 - "Worker"
Cohesion: 0.31
Nodes (3): EngineError, Worker, gone()

### Community 78 - "chess.duel.test.ts"
Cohesion: 0.10
Nodes (23): HISTORY_PAGE, MatchHistory, summarize(), TableGames, TableGamesOptions, chessAwards(), ChessState, surrenderChess() (+15 more)

### Community 79 - "abandonVote.test.ts"
Cohesion: 0.31
Nodes (8): ABANDON_VOTE_MS, AbandonVoteOptions, Running, AbandonVote, AbandonVoteEnd, alice, bob, carol

### Community 80 - "RelaySender"
Cohesion: 0.22
Nodes (3): opusConfig(), RelaySender, relaySupport()

### Community 81 - "onHold"
Cohesion: 0.23
Nodes (12): HOLD_MS, HoldOptions, onHold(), arm(), cancel(), disarm(), fire(), move() (+4 more)

### Community 82 - "types.ts"
Cohesion: 0.10
Nodes (30): Forced, LiveGame, BASE_EXIT_HOPS, HOP_MS, hopMs(), KILL_SLOWDOWN, MAX_MOUSTACHE, moveMs() (+22 more)

### Community 83 - "vitest"
Cohesion: 0.13
Nodes (8): MAX, UaData, DeviceInfo, clients, join(), last(), powerGame(), vitest

### Community 84 - "play"
Cohesion: 0.67
Nodes (3): play(), training(), until()

### Community 85 - "generateBoard"
Cohesion: 0.33
Nodes (7): generateBoard(), at(), homeCol(), pt(), square(), th(), numbers()

### Community 86 - "sfu.integration.test.ts"
Cohesion: 0.20
Nodes (5): MAX_VOICE_PEERS, clients, phones, start(), sfuPhone()

### Community 87 - "context.ts"
Cohesion: 0.07
Nodes (22): DB, migrate(), MIGRATIONS, openDb(), CreateSource, TrustedHost, CreateGate, verifyLobbyPassword() (+14 more)

### Community 88 - "playStep"
Cohesion: 0.28
Nodes (8): brass(), clack(), mallet(), noise(), playStep(), send(), thud(), tone()

### Community 89 - "3.0.0"
Cohesion: 0.33
Nodes (6): 3.0.0, Added, Changed, Fixed, Not done, Tests

### Community 90 - "tempoOf"
Cohesion: 0.32
Nodes (7): setTempo(), drain(), onRoll(), onUpdate(), tokenEmoji(), warnThreatened(), tempoOf()

### Community 91 - "themes.test.ts"
Cohesion: 0.48
Nodes (5): isTheme(), themeAfter(), ThemeId, THEMES, IDS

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
Cohesion: 0.29
Nodes (8): openBubbleAt(), close(), escape(), outside(), place(), swallowNextClick(), stop(), swallow()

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

### Community 117 - "2.1.1"
Cohesion: 0.67
Nodes (3): 2.1.1, Fixed, Tests

### Community 118 - "2.5.1"
Cohesion: 0.67
Nodes (3): 2.5.1, Added, Tests

### Community 119 - "2.3.1"
Cohesion: 0.67
Nodes (3): 2.3.1, Fixed, Tests

### Community 122 - "picker.test.ts"
Cohesion: 0.11
Nodes (14): register(), ScreenFn, screens, replies, resetNet(), sentOf(), rng, SEATS (+6 more)

### Community 123 - "4.1.0"
Cohesion: 0.67
Nodes (3): 4.1.0, Changed, Fixed

### Community 124 - "6.4.0"
Cohesion: 0.50
Nodes (4): 6.4.0, Added, Changed, Fixed

### Community 125 - "installKeyboardAvoidance"
Cohesion: 0.50
Nodes (3): installKeyboardAvoidance(), reveal(), sync()

### Community 128 - "3.4.0"
Cohesion: 0.67
Nodes (3): 3.4.0, Added, Changed

### Community 129 - "6.0.0"
Cohesion: 0.67
Nodes (3): 6.0.0, Added, Changed

## Knowledge Gaps
- **2 isolated node(s):** `RFC-6464`, `RFC-8445`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 902 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `server/chess/school.ts`, `chess/rules.ts`, `duel.ts`, `lobbies.ts`, `serverHelpers.ts`, `sights.ts`, `chess.test.ts`, `tables.ts`, `shared/net.ts`, `screens/business.ts`, `shared/rules.ts`, `e2e/helpers.ts`, `package.json`, `startTestServer`, `protocol.ts`, `shared/business.ts`, `apiRouter`, `lobbyMusic.ts`, `cpu.ts`, `tests/helpers.ts`, `server.ts`, `gameMenu.ts`, `results.ts`, `fakeNet.ts`, `audioPipeline.test.ts`, `appFlow.test.ts`, `isp.ts`, `FakePC`, `FakePC`, `powers.test.ts`, `ice.ts`, `playbackVolume.test.ts`, `device.ts`, `voiceGate.test.ts`, `tables.test.ts`, `chess.integration.test.ts`, `store.ts`, `voiceStats.ts`, `Color`, `FakeAudioContext`, `game.ts`, `game.test.ts`, `chess.duel.test.ts`, `abandonVote.test.ts`, `types.ts`, `sfu.integration.test.ts`, `context.ts`, `tempoOf`, `themes.test.ts`, `picker.test.ts`?**
  _High betweenness centrality (0.137) - this node is a cross-community bridge._
- **Are the 8 inferred relationships involving `gameScreen()` (e.g. with `main.ts` and `.destroy()`) actually correct?**
  _`gameScreen()` has 8 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6464`, `RFC-8445` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `server/chess/school.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0473970473970474 - nodes in this community are weakly interconnected._
- **Why does `Color` connect `Color` to `duel.ts`, `lobbies.ts`, `sights.ts`, `ChessBoard`, `chess.test.ts`, `tables.ts`, `attachSocketHandlers`, `screens/business.ts`, `shared/rules.ts`, `e2e/helpers.ts`, `startTestServer`, `play`, `protocol.ts`, `makeBusiness`, `shared/business.ts`, `$`, `tests/helpers.ts`, `server.ts`, `socket.ts`, `results.ts`, `emoteUi.ts`, `powers.test.ts`, `shared/business.ts`, `tables.test.ts`, `store.ts`, `GameState`, `game.ts`, `game.test.ts`, `chess.duel.test.ts`, `types.ts`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `gameScreen` be split into smaller, more focused modules?**
  _Cohesion score 0.08346134152585766 - nodes in this community are weakly interconnected._
- **Why does `$` connect `$` to `server/chess/school.ts`, `gameScreen`, `app.ts`, `lobbies.ts`, `ChessBoard`, `chess.test.ts`, `tables.ts`, `esc`, `screens/business.ts`, `play`, `el`, `makeBusiness`, `shared/business.ts`, `gameMenu.ts`, `voiceUi.ts`, `results.ts`, `appFlow.test.ts`, `serpents.ts`, `emoteUi.ts`, `reducedMotion`, `client/dice.ts`, `Color`, `game.ts`, `types.ts`, `picker.test.ts`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._