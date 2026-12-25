import type { LocalRoute } from './ice.js';
import type { NetStats } from './net.js';
import type { EmoteId } from './emotes.js';
import type { GameKind } from './games.js';
import type { PublicTable, TableEvent } from './tables.js';
import type { Drill, SchoolHome, TrainingView } from './chess/school.js';
import type { ThemeId } from './themes.js';
import type { AbandonVote, AbandonVoteEnd, Color, GameEvent, LobbySummary, OnlineUser, PublicGameState, PublicLobby, SwapEnd, SwapRequest, Turn, VoiceSlot, VoiceState } from './types.js';
import { ALL_COLORS, CHESS_COLORS, MAX_VOICE_PEERS } from './types.js';

/** Every socket call is acknowledged with one of these. */
export type Ack<T = unknown> = { ok: true; data?: T } | { ok: false; error: string };

export interface RollIntent { gameId: string; version: number; actionId: string }
export interface MoveIntent extends RollIntent {
  dieIndex: number;
  tokenId: number;
  /** The token's colour, for a partner's token (turn sharing); absent means the player's own. */
  color?: Color;
  /** Go round the board again instead of into the home column; absent means head home. */
  lap?: boolean;
  /** Power ups: a vampire turns into this colour's home column; absent means it stays on the track. */
  raid?: Color;
  /** Power ups: an astronaut floats backwards; absent means forwards. */
  back?: boolean;
}

/** What a player does in Snakes & Ladders or Business: `act`, with whatever that act needs (tableGames.ts checks). */
export interface TableIntent extends RollIntent {
  act: string;
  /** Which of the two dice (pick). */
  index?: number;
  /** The square to build on, sell from, mortgage or pay back. */
  square?: number;
  /** A bid. */
  amount?: number;
  /** An offer: to whom, squares and money given and wanted. */
  to?: Color;
  give?: number[];
  want?: number[];
  giveCash?: number;
  wantCash?: number;
  /** A chess move, "e2e4". */
  uci?: string;
}

/** The optional rules the host can change; each game reads its own. */
export interface LobbyRules {
  powerUps?: boolean;
  golden?: boolean;
  portals?: boolean;
  moveSeconds?: number;
  freshBoard?: boolean;
  surprises?: boolean;
  bumps?: boolean;
  pickDie?: boolean;
  auctions?: boolean;
  jackpot?: boolean;
  /** 0: the last one standing wins. */
  rounds?: number;
  /** Chess: which clock (CLOCKS), and how strong a bot plays (BOT_LEVELS). */
  clock?: number;
  level?: number;
}

/** Someone reacted, or threw something at a player (`to`). */
export interface Emote {
  gameId: string;
  from: number;
  name: string;
  /** Their seat; null for someone watching. */
  color: Color | null;
  emote: EmoteId;
  to?: Color;
}

export interface ClientToServer {
  'lobby:list': (p: Record<string, never>, ack: (r: Ack<LobbySummary[]>) => void) => void;
  /** Who is online now (the Users tab); changes also arrive as `users:online`. */
  'users:list': (p: Record<string, never>, ack: (r: Ack<OnlineUser[]>) => void) => void;
  /** This phone's model, system and browser, from its client hints (Chromium browsers have them). */
  'device:info': (p: DeviceInfo, ack: (r: Ack) => void) => void;
  /** "Are you still there?" from the phone, after a network change: answered at once. */
  'net:probe': (p: Record<string, never>, ack: (r: Ack) => void) => void;
  'lobby:create': (p: { createPassword: string; name: string; password: string; game?: GameKind }, ack: (r: Ack<PublicLobby>) => void) => void;
  /** `watch`: join without a seat, to watch (the only way into a lobby whose game is running, or whose seats are full). */
  'lobby:join': (p: { lobbyId: string; password: string; watch?: boolean }, ack: (r: Ack<PublicLobby>) => void) => void;
  'lobby:leave': (p: Record<string, never>, ack: (r: Ack) => void) => void;
  /** Host, between games: leave and close the lobby for everyone (they all go back home). */
  'lobby:close': (p: Record<string, never>, ack: (r: Ack) => void) => void;
  'lobby:ready': (p: { ready: boolean }, ack: (r: Ack) => void) => void;
  'lobby:color': (p: { color: Color }, ack: (r: Ack) => void) => void;
  /** Ask whoever is on `color` to swap colours (a bot swaps at once). */
  'lobby:swapAsk': (p: { color: Color }, ack: (r: Ack<{ swapped: boolean }>) => void) => void;
  'lobby:swapAnswer': (p: { from: number; accept: boolean }, ack: (r: Ack) => void) => void;
  'lobby:swapCancel': (p: Record<string, never>, ack: (r: Ack) => void) => void;
  /** Adds a bot on the seat tapped (`color`); without one, on a random free seat. */
  'lobby:addBot': (p: { color?: Color }, ack: (r: Ack) => void) => void;
  'lobby:removeBot': (p: { color: Color }, ack: (r: Ack) => void) => void;
  /** Host: a bot on every open seat. */
  'lobby:fillBots': (p: Record<string, never>, ack: (r: Ack) => void) => void;
  /** Give up your seat and watch instead. */
  'lobby:spectate': (p: Record<string, never>, ack: (r: Ack) => void) => void;
  /** A spectator takes an open seat. */
  'lobby:sit': (p: { color: Color }, ack: (r: Ack) => void) => void;
  'lobby:kick': (p: { userId: number }, ack: (r: Ack) => void) => void;
  'lobby:start': (p: Record<string, never>, ack: (r: Ack) => void) => void;
  /** Host: Classic (false) or Team-up (true) for the next game. */
  'lobby:mode': (p: { teams: boolean }, ack: (r: Ack) => void) => void;
  /** Host: Team-up with turn sharing on or off (partners may move each other's tokens). */
  'lobby:share': (p: { share: boolean }, ack: (r: Ack) => void) => void;
  /** Host: which game the lobby plays next. */
  'lobby:game': (p: { game: GameKind }, ack: (r: Ack) => void) => void;
  /** Host: 4, 5 or 6 seats (the board for the next game). */
  'lobby:size': (p: { size: number }, ack: (r: Ack) => void) => void;
  /** Host: ask everyone playing whether to abandon the game (no winner, no match history). */
  'game:abandonVote': (p: { gameId: string }, ack: (r: Ack) => void) => void;
  /** A player answers the vote to abandon. */
  'game:abandonAnswer': (p: { gameId: string; yes: boolean }, ack: (r: Ack) => void) => void;
  /** Host: the optional rules for the next game, one or more at a time. */
  'lobby:rules': (p: LobbyRules, ack: (r: Ack) => void) => void;
  'game:roll': (p: RollIntent, ack: (r: Ack) => void) => void;
  'game:move': (p: MoveIntent, ack: (r: Ack) => void) => void;
  /** Admins only (a test aid): the next roll of my seat comes up `value` (1 to 6; 0 = back to chance). */
  'game:force': (p: { gameId: string; value: number }, ack: (r: Ack) => void) => void;
  /** Admins only: another theme for a running game's board, for everyone in it. */
  'game:theme': (p: { gameId: string; theme: string }, ack: (r: Ack) => void) => void;
  'game:resume': (p: { gameId: string }, ack: (r: Ack<PublicGameState>) => void) => void;
  'game:takeback': (p: { gameId: string }, ack: (r: Ack) => void) => void;
  /** Give up: you're out (ranked below everyone still playing) and watch the rest. */
  'game:surrender': (p: { gameId: string; actionId: string }, ack: (r: Ack) => void) => void;
  /** A wildcard entry: send home tokens (`tokens`, a bitmask of token ids) back to base. */
  'game:respawn': (p: { gameId: string; actionId: string; tokens: number }, ack: (r: Ack) => void) => void;
  /** Snakes & Ladders and Business: roll, buy, bid, build… */
  'table:act': (p: TableIntent, ack: (r: Ack) => void) => void;
  'table:resume': (p: { gameId: string }, ack: (r: Ack<PublicTable>) => void) => void;
  /** A reaction, or something thrown at a player (`to`). Anyone in the game or watching it. */
  'game:emote': (p: { gameId: string; emote: string; to?: Color }, ack: (r: Ack) => void) => void;
  // ---- The chess school: one player against the computer, with a teacher (server/chess/school.ts) ----
  'chess:home': (p: Record<string, never>, ack: (r: Ack<SchoolHome>) => void) => void;
  /** How well I play, when I come in for the first time (LEVELS). */
  'chess:level': (p: { level: number }, ack: (r: Ack<SchoolHome>) => void) => void;
  /** How much the teacher talks, from now on. */
  'chess:talk': (p: { help: string }, ack: (r: Ack) => void) => void;
  'chess:start': (p: { style?: string; strength?: number; side?: string; help?: string; trap?: string; opening?: string; lesson?: string; step?: number }, ack: (r: Ack<TrainingView>) => void) => void;
  'chess:open': (p: { gameId: string }, ack: (r: Ack<TrainingView>) => void) => void;
  /** My move ("e2e4"). What comes of it arrives as `chess:game`. */
  'chess:move': (p: { gameId: string; version: number; uci: string }, ack: (r: Ack) => void) => void;
  /** After a mistake: take it back and try again, or go on with it. */
  'chess:again': (p: { gameId: string; version: number }, ack: (r: Ack) => void) => void;
  'chess:keep': (p: { gameId: string; version: number }, ack: (r: Ack) => void) => void;
  /** One more step of help in this position. */
  'chess:hint': (p: { gameId: string; version: number }, ack: (r: Ack) => void) => void;
  'chess:resign': (p: { gameId: string }, ack: (r: Ack) => void) => void;
  /** Exercises: of one skill, from one opening, a mix, or my own mistakes (`cards`). */
  'chess:drill': (p: { count: number; skill?: string; opening?: string; cards?: boolean }, ack: (r: Ack<Drill[]>) => void) => void;
  'chess:solved': (p: { id: string; from: string; ok: boolean }, ack: (r: Ack<{ rating: number; learned?: string; tip?: string }>) => void) => void;
  'chess:lesson': (p: { id: string }, ack: (r: Ack) => void) => void;
  'voice:get': (p: { lobbyId: string }, ack: (r: Ack<VoiceState>) => void) => void;
  'voice:join': (p: { lobbyId: string }, ack: (r: Ack<VoiceJoined>) => void) => void;
  'voice:leave': (p: { lobbyId: string }, ack: (r: Ack) => void) => void;
  'voice:mute': (p: { lobbyId: string; muted: boolean }, ack: (r: Ack) => void) => void;
  'voice:bitrate': (p: { lobbyId: string; kbps: number }, ack: (r: Ack) => void) => void;
  'voice:enabled': (p: { lobbyId: string; enabled: boolean }, ack: (r: Ack) => void) => void;
  'voice:reboot': (p: { lobbyId: string }, ack: (r: Ack) => void) => void;
  'voice:signal': (p: VoiceSignalOut, ack: (r: Ack) => void) => void;
  /** Relayed voice for links that can't connect directly: a few Opus frames, for one or more players. */
  'voice:frames': (p: VoiceFramesOut) => void;
  /** Connect to the built-in voice server: it answers with its offer and the slot map. */
  /** `local`: offer local-network routes too, even if this phone doesn't qualify for them (the internet route failed). */
  'voice:sfuJoin': (p: { lobbyId: string; local?: boolean }, ack: (r: Ack<SfuOffer>) => void) => void;
  'voice:sfuAnswer': (p: { lobbyId: string; sdp: string }, ack: (r: Ack) => void) => void;
  /** Late ICE candidates from the phone, as JSON (a list of RTCIceCandidateInit). */
  'voice:sfuCand': (p: { lobbyId: string; sdp: string }, ack: (r: Ack) => void) => void;
}

/** What a phone says about itself; every field optional, plain text, short. */
export interface DeviceInfo {
  model?: string;
  platform?: string;
  platformVersion?: string;
  brand?: string;
  brandVersion?: string;
}

export interface SfuOffer {
  sdp: string;
  slots: VoiceSlot[];
}

export interface VoiceJoined {
  state: VoiceState;
  iceServers: RTCIceServerConfig[];
  /** The built-in voice server is on: connect to it (voice:sfuJoin) first. */
  sfu?: boolean;
  /** Whether this phone may offer local-network routes (IPv4 and a low ping), and why: voice goes internet first. */
  local?: LocalRoute;
}

/** Same shape as the browser's RTCIceServer, declared here so the server needs no DOM types. */
export interface RTCIceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/**
 * WebRTC signalling relayed through the server. Of each pair of phones only the one with the
 * lower user id sends offers; the other sends a `ring` (no SDP) to ask for one. `call` ties an
 * answer to the offer it answers, so a late answer to an abandoned offer is ignored.
 * `sdp` carries the description with the candidates gathered so far; candidates found later
 * (slow STUN on cellular, a relay) follow as `cand`, a JSON list of RTCIceCandidateInit.
 */
export type VoiceSignalKind = 'offer' | 'answer' | 'ring' | 'cand';

export interface VoiceSignalOut {
  lobbyId: string;
  to: number;
  kind: string;
  call: number;
  sdp: string;
}

export interface VoiceSignalIn {
  lobbyId: string;
  from: number;
  kind: VoiceSignalKind;
  call: number;
  sdp: string;
}

/**
 * Voice through the game server, for pairs of phones that can't connect directly (for example
 * a phone on Jio mobile data and one on IPv4-only Wi-Fi). Each frame is 20 ms of Opus audio.
 */
export const RELAY_LIMITS = {
  /** Frames per message (about 60 ms of audio is sent at a time). */
  maxFrames: 8,
  maxFrameBytes: 1500,
  /** Everyone else in a full lobby (4 seats + 4 spectators − you). */
  maxTargets: MAX_VOICE_PEERS - 1,
  /** Messages per second, with a burst allowance; separate from the game's flood limit. */
  perSecond: 30,
  burst: 60,
} as const;

export interface VoiceFramesOut {
  lobbyId: string;
  to: number[];
  frames: ArrayBuffer[];
}

export interface VoiceFramesIn {
  lobbyId: string;
  from: number;
  frames: ArrayBuffer[];
}

export interface Hello {
  /** The version the server is running, so a phone on an older build can offer to update. */
  appVersion: string;
  /** `canCreate`: this account may create lobbies without the creation password (it entered it once). */
  user: { id: number; username: string; avatar?: string; canCreate?: boolean };
  lobby: PublicLobby | null;
  game: PublicGameState | null;
  /** The game of Snakes & Ladders or Business this phone is in. */
  table?: PublicTable | null;
}

export interface TableUpdate {
  state: PublicTable;
  /** Absent for plain resyncs, which the client renders without animation. */
  events?: TableEvent[];
}

export interface GameUpdate {
  state: PublicGameState;
  /** Absent for plain resyncs, which the client renders without animation. */
  events?: GameEvent[];
}

/**
 * A roll that only grew the queue (the same player rolls again or moves next), sent to everyone
 * but the roller instead of the whole state: about a tenth of the bytes. The phone applies it to
 * the state it has; the next full update (the move) brings everything else, legal moves included.
 */
export interface RollUpdate {
  id: string;
  version: number;
  serverNow: number;
  turn: Turn;
  events: GameEvent[];
}

export interface ServerToClient {
  hello: (h: Hello) => void;
  'lobby:list': (l: LobbySummary[]) => void;
  /** Everyone online, sent when it changes (someone comes or goes, moves, renames, switches phones). */
  'users:online': (l: OnlineUser[]) => void;
  'lobby:state': (l: PublicLobby | null) => void;
  /** A vote to abandon the game started or someone answered. */
  'game:abandonVote': (v: AbandonVote) => void;
  /** The vote to abandon is over. */
  'game:abandonVoteEnd': (p: { gameId: string } & AbandonVoteEnd) => void;
  /** Everyone agreed: the game is abandoned (no winner, no match history); a lobby state follows. */
  'game:abandoned': (p: { gameId: string }) => void;
  /** Someone asks you to swap colours. */
  'lobby:swapRequest': (r: SwapRequest) => void;
  /** A swap request you made or received is over. */
  'lobby:swapEnded': (e: { from: number; to: number; how: SwapEnd }) => void;
  /** The lobby you are in was closed by an admin or by its host; a `lobby:state` null follows. */
  'lobby:closed': (info: { byAdmin: boolean; byHost?: boolean }) => void;
  'game:state': (u: GameUpdate) => void;
  'game:roll': (u: RollUpdate) => void;
  'table:state': (u: TableUpdate) => void;
  'game:emote': (e: Emote) => void;
  /** My training game, as it is now. */
  'chess:game': (v: TrainingView) => void;
  /** An admin changed the board's theme. */
  'game:theme': (p: { gameId: string; theme: ThemeId }) => void;
  /** To an admin's own phone only: the forced roll that was set (or is used up: null). */
  'game:forced': (u: { gameId: string; value: number | null }) => void;
  'session:revoked': () => void;
  'voice:state': (s: VoiceState) => void;
  /** Server-timed ping; the client just acknowledges. */
  'net:ping': (ack: () => void) => void;
  /** Every few seconds: each lobby member's ping and signal bars. */
  'net:stats': (s: NetStats) => void;
  'voice:signal': (s: VoiceSignalIn) => void;
  'voice:frames': (f: VoiceFramesIn) => void;
  /** Which of your voice-server receive slots carries whose voice (sent when it changes). */
  'voice:slots': (s: { lobbyId: string; slots: VoiceSlot[] }) => void;
  /** The voice server lost your link (it broke on its side): reconnect it now. */
  'voice:sfuGone': (s: { lobbyId: string }) => void;
}

type FieldType = 'string' | 'int' | 'bool' | 'color' | 'ints';
/** `max`/`min`: a string's length, a number's value; for a list of numbers (`ints`) each one's value, with `count` how many at most. */
export type Schema = Record<string, { type: FieldType; max?: number; min?: number; count?: number; optional?: boolean }>;

const COLOR_SET = new Set<string>([...ALL_COLORS, ...CHESS_COLORS]);

/**
 * Strict payload check: every field must be present with the right type, and unknown
 * fields are rejected, so a client cannot smuggle in a die value or a destination.
 */
export function matchesSchema(payload: unknown, schema: Schema): boolean {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return false;
  const obj = payload as Record<string, unknown>;
  const keys = Object.keys(obj);
  for (const [key, rule] of Object.entries(schema)) if (!rule.optional && !(key in obj)) return false;
  for (const key of keys) {
    if (!Object.hasOwn(schema, key)) return false;
    const rule = schema[key];
    const v = obj[key];
    switch (rule.type) {
      case 'string':
        if (typeof v !== 'string' || v.length > (rule.max ?? 256) || v.length < (rule.min ?? 0)) return false;
        break;
      case 'int':
        if (!Number.isSafeInteger(v) || (v as number) < (rule.min ?? 0) || (v as number) > (rule.max ?? Number.MAX_SAFE_INTEGER)) return false;
        break;
      case 'bool':
        if (typeof v !== 'boolean') return false;
        break;
      case 'color':
        if (typeof v !== 'string' || !COLOR_SET.has(v)) return false;
        break;
      case 'ints':
        if (!Array.isArray(v) || v.length > (rule.count ?? 16) || !v.every((n) => Number.isSafeInteger(n) && n >= (rule.min ?? 0) && n <= (rule.max ?? Number.MAX_SAFE_INTEGER))) return false;
        break;
    }
  }
  return true;
}

export const SCHEMAS = {
  empty: {},
  deviceInfo: {
    model: { type: 'string', max: 64, optional: true },
    platform: { type: 'string', max: 32, optional: true },
    platformVersion: { type: 'string', max: 32, optional: true },
    brand: { type: 'string', max: 48, optional: true },
    brandVersion: { type: 'string', max: 32, optional: true },
  },
  lobbyCreate: { createPassword: { type: 'string', max: 128 }, name: { type: 'string', min: 1, max: 32 }, password: { type: 'string', min: 1, max: 64 }, game: { type: 'string', max: 16, optional: true } },
  lobbyJoin: { lobbyId: { type: 'string', max: 64 }, password: { type: 'string', max: 64 }, watch: { type: 'bool', optional: true } },
  lobbyReady: { ready: { type: 'bool' } },
  lobbyColor: { color: { type: 'color' } },
  lobbyAddBot: { color: { type: 'color', optional: true } },
  lobbyKick: { userId: { type: 'int', min: 1 } },
  swapAnswer: { from: { type: 'int', min: 1 }, accept: { type: 'bool' } },
  roll: { gameId: { type: 'string', max: 64 }, version: { type: 'int' }, actionId: { type: 'string', min: 8, max: 64 } },
  move: {
    gameId: { type: 'string', max: 64 },
    version: { type: 'int' },
    actionId: { type: 'string', min: 8, max: 64 },
    dieIndex: { type: 'int', max: 2 },
    tokenId: { type: 'int', max: 3 },
    color: { type: 'color', optional: true },
    lap: { type: 'bool', optional: true },
    raid: { type: 'color', optional: true },
    back: { type: 'bool', optional: true },
  },
  gameRef: { gameId: { type: 'string', max: 64 } },
  gameForce: { gameId: { type: 'string', max: 64 }, value: { type: 'int', min: 0, max: 6 } },
  gameTheme: { gameId: { type: 'string', max: 64 }, theme: { type: 'string', max: 16 } },
  surrender: { gameId: { type: 'string', max: 64 }, actionId: { type: 'string', min: 8, max: 64 } },
  respawn: { gameId: { type: 'string', max: 64 }, actionId: { type: 'string', min: 8, max: 64 }, tokens: { type: 'int', min: 1, max: 15 } },
  lobbyMode: { teams: { type: 'bool' } },
  lobbyShare: { share: { type: 'bool' } },
  lobbyRules: {
    powerUps: { type: 'bool', optional: true },
    golden: { type: 'bool', optional: true },
    portals: { type: 'bool', optional: true },
    moveSeconds: { type: 'int', optional: true },
    freshBoard: { type: 'bool', optional: true },
    surprises: { type: 'bool', optional: true },
    bumps: { type: 'bool', optional: true },
    pickDie: { type: 'bool', optional: true },
    auctions: { type: 'bool', optional: true },
    jackpot: { type: 'bool', optional: true },
    rounds: { type: 'int', optional: true },
    clock: { type: 'int', optional: true },
    level: { type: 'int', optional: true },
  },
  lobbyGame: { game: { type: 'string', max: 16 } },
  tableAct: {
    gameId: { type: 'string', max: 64 },
    version: { type: 'int' },
    actionId: { type: 'string', min: 8, max: 64 },
    act: { type: 'string', min: 2, max: 16 },
    index: { type: 'int', max: 1, optional: true },
    square: { type: 'int', max: 39, optional: true },
    amount: { type: 'int', max: 10_000_000, optional: true },
    to: { type: 'color', optional: true },
    give: { type: 'ints', max: 39, count: 28, optional: true },
    want: { type: 'ints', max: 39, count: 28, optional: true },
    giveCash: { type: 'int', max: 10_000_000, optional: true },
    wantCash: { type: 'int', max: 10_000_000, optional: true },
    uci: { type: 'string', min: 4, max: 5, optional: true },
  },
  chessLevel: { level: { type: 'int', max: 9 } },
  chessTalk: { help: { type: 'string', max: 8 } },
  chessStart: {
    style: { type: 'string', max: 16, optional: true },
    strength: { type: 'int', max: 4000, optional: true },
    side: { type: 'string', max: 1, optional: true },
    help: { type: 'string', max: 8, optional: true },
    trap: { type: 'string', max: 24, optional: true },
    opening: { type: 'string', max: 24, optional: true },
    lesson: { type: 'string', max: 24, optional: true },
    step: { type: 'int', max: 30, optional: true },
  },
  chessMove: { gameId: { type: 'string', max: 64 }, version: { type: 'int' }, uci: { type: 'string', min: 4, max: 5 } },
  chessTurn: { gameId: { type: 'string', max: 64 }, version: { type: 'int' } },
  chessDrill: { count: { type: 'int', min: 1, max: 20 }, skill: { type: 'string', max: 16, optional: true }, opening: { type: 'string', max: 24, optional: true }, cards: { type: 'bool', optional: true } },
  chessSolved: { id: { type: 'string', max: 16 }, from: { type: 'string', max: 8 }, ok: { type: 'bool' } },
  chessLesson: { id: { type: 'string', max: 24 } },
  emote: { gameId: { type: 'string', max: 64 }, emote: { type: 'string', max: 16 }, to: { type: 'color', optional: true } },
  abandonVote: { gameId: { type: 'string', max: 64 } },
  abandonAnswer: { gameId: { type: 'string', max: 64 }, yes: { type: 'bool' } },
  lobbySize: { size: { type: 'int', min: 4, max: 6 } },
  sfuJoin: { lobbyId: { type: 'string', max: 64 }, local: { type: 'bool', optional: true } },
  voiceRef: { lobbyId: { type: 'string', max: 64 } },
  voiceMute: { lobbyId: { type: 'string', max: 64 }, muted: { type: 'bool' } },
  voiceBitrate: { lobbyId: { type: 'string', max: 64 }, kbps: { type: 'int', min: 6, max: 48 } },
  voiceEnabled: { lobbyId: { type: 'string', max: 64 }, enabled: { type: 'bool' } },
  voiceSignal: {
    lobbyId: { type: 'string', max: 64 },
    to: { type: 'int', min: 1 },
    kind: { type: 'string', min: 4, max: 6 },
    call: { type: 'int' },
    sdp: { type: 'string', max: 12_000 },
  },
  sfuSdp: { lobbyId: { type: 'string', max: 64 }, sdp: { type: 'string', min: 1, max: 14_000 } },
} satisfies Record<string, Schema>;
