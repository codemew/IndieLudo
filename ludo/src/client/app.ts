import type { Emote, GameUpdate, Hello, RollUpdate, TableUpdate } from '../shared/protocol.js';
import { applyRollUpdate } from '../shared/rollUpdate.js';
import type { PublicTable } from '../shared/tables.js';
import { themeOf } from '../shared/themes.js';
import type { AbandonVoteEnd, PublicGameState, PublicLobby } from '../shared/types.js';
import { ApiError, api } from './api.js';
import { noteServerTime } from './clock.js';
import { setTheme } from './look.js';
import { connect, disconnect, emit, isConnected } from './net.js';
import { currentScreen, go } from './router.js';
import { state, subscribe, update } from './store.js';
import { KEYS, storage } from './storage.js';
import { errorText, toast } from './ui.js';
import { onSwapEnded, onSwapRequest } from './swapUi.js';
import { reportUpdate } from './update.js';
import { voice } from './voice.js';
import { takeLeaving } from './leaving.js';
import { deviceHints } from './deviceHints.js';
import { humanIds } from '../shared/lobbyPeople.js';

/** The game screen registers itself here while mounted so it can animate updates. */
let gameHandler: ((u: GameUpdate) => void) | null = null;
export function setGameHandler(fn: ((u: GameUpdate) => void) | null): void {
  gameHandler = fn;
}
/** And for slim roll updates, which it applies to the newest state it holds (pending ones included). */
let rollHandler: ((u: RollUpdate) => void) | null = null;
export function setRollHandler(fn: ((u: RollUpdate) => void) | null): void {
  rollHandler = fn;
}

/** The Snakes & Ladders or Business screen, while mounted. */
let tableHandler: ((u: TableUpdate) => void) | null = null;
export function setTableHandler(fn: ((u: TableUpdate) => void) | null): void {
  tableHandler = fn;
}
/** Whichever game screen is mounted shows reactions and thrown things. */
let emoteHandler: ((e: Emote) => void) | null = null;
export function setEmoteHandler(fn: ((e: Emote) => void) | null): void {
  emoteHandler = fn;
}

let firstHello = true;

/** After the splash tap: device gate → session → socket. */
export async function boot(): Promise<void> {
  try {
    const s = await api<{ verified: boolean; deviceToken?: string }>('GET', '/gate/status');
    if (s.deviceToken) storage.set(KEYS.device, s.deviceToken);
    if (!s.verified) {
      storage.remove(KEYS.device);
      go('gate');
      return;
    }
  } catch (e) {
    go('offline');
    return;
  }
  await enterApp();
}

export async function enterApp(): Promise<void> {
  const token = storage.get(KEYS.session);
  if (!token) {
    go('signup');
    return;
  }
  let me: { user: PublicUser | null; isAdmin: boolean; learning?: boolean };
  try {
    me = await api('GET', '/me');
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      storage.remove(KEYS.session);
      go('signup');
      return;
    }
    go('offline');
    return;
  }
  update({ user: me.user, isAdmin: me.isAdmin, learning: Boolean(me.learning) });
  if (!me.user) {
    go('admin');
    return;
  }
  connectSocket(token);
}

interface PublicUser {
  id: number;
  username: string;
  avatar?: string;
  gamesPlayed?: number;
  wins?: number;
  canCreate?: boolean;
  showDevice?: boolean;
}

function connectSocket(token: string): void {
  firstHello = true;
  connect(token, {
    bind: (s) => {
      s.on('hello', (h) => void onHello(h));
      s.on('lobby:list', (l) => update({ lobbies: l }));
      s.on('users:online', (l) => update({ onlineUsers: l }));
      s.on('lobby:state', (l) => onLobbyState(l));
      s.on('lobby:closed', (info) => (closedBy = info.byAdmin ? 'admin' : info.byHost ? 'host' : null));
      s.on('lobby:swapRequest', (r) => onSwapRequest(r));
      s.on('lobby:swapEnded', (e) => onSwapEnded(e));
      s.on('game:state', (u) => onGameUpdate(u));
      s.on('game:roll', (u) => onRollUpdate(u));
      s.on('table:state', (u) => onTableUpdate(u));
      s.on('game:emote', (e) => emoteHandler?.(e));
      s.on('chess:game', (v) => state.training?.id === v.id && update({ training: v }));
      s.on('game:theme', (e) => onTheme(e));
      s.on('game:forced', (u) => update({ forcedRoll: u.value ? { gameId: u.gameId, value: u.value } : null }));
      s.on('game:abandonVote', (v) => update({ abandonVote: v }));
      s.on('game:abandonVoteEnd', (e) => onVoteEnd(e));
      s.on('game:abandoned', (p) => onAbandoned(p.gameId));
      s.on('session:revoked', () => signOut('Your session was ended by an admin.'));
      s.on('voice:state', (v) => {
        if (v.lobbyId === state.lobby?.id) update({ voice: v });
        voice.onState(v);
      });
      s.on('voice:signal', (sig) => void voice.onSignal(sig));
      s.on('voice:frames', (f) => voice.onFrames(f));
      s.on('voice:slots', (x) => voice.onSlots(x));
      s.on('voice:sfuGone', (x) => voice.onSfuGone(x));
      s.on('net:ping', (ack) => ack());
      s.on('net:stats', (n) => n.lobbyId === state.lobby?.id && update({ net: n }));
    },
    // The server dropped us from voice when the old socket went away; rejoin if we were in.
    onConnect: (reconnected) => reconnected && void voice.onReconnect(),
    onUnauthorized: () => signOut('Please sign in again.'),
  });
}

async function onHello(h: Hello): Promise<void> {
  update({ user: { ...state.user, ...h.user }, lobby: h.lobby, serverVersion: h.appVersion });
  reportUpdate();
  // What phone this is, for the Users tab (each connection, so a new socket has it too).
  void deviceHints().then((info) => emit('device:info', info));
  void emit<typeof state.lobbies>('lobby:list', {}).then((r) => r.ok && r.data && update({ lobbies: r.data }));
  const wasFirst = firstHello;
  firstHello = false;

  if (h.game) {
    onGameUpdate({ state: h.game });
    return;
  }
  if (h.table) {
    onTableUpdate({ state: h.table });
    return;
  }
  // No running game: maybe ours ended while we were away.
  const lastGame = state.game?.id ?? storage.get(KEYS.lastGame);
  if (lastGame) {
    const r = await emit<PublicGameState>('game:resume', { gameId: lastGame });
    if (r.ok && r.data?.finished) {
      update({ game: r.data });
      if (currentScreen() === 'game' && gameHandler) gameHandler({ state: r.data });
      else go('results');
      return;
    }
    storage.remove(KEYS.lastGame);
  }
  const lastTable = state.table?.id ?? storage.get(KEYS.lastTable);
  if (lastTable) {
    const r = await emit<PublicTable>('table:resume', { gameId: lastTable });
    if (r.ok && r.data?.finished) return onTableUpdate({ state: r.data });
    storage.remove(KEYS.lastTable);
  }
  if (wasFirst || inGame()) go(h.lobby ? 'lobby' : 'home');
}

/** Whether a game is on the screen, whichever it is. */
const inGame = (): boolean => ['game', 'snakes', 'business', 'chess'].includes(currentScreen() ?? '');

/** No game any more: nothing to come back to. */
function forgetGames(): void {
  storage.remove(KEYS.lastGame);
  storage.remove(KEYS.lastTable);
}

/** Set by `lobby:closed` just before the lobby state goes null: who closed it. */
let closedBy: 'admin' | 'host' | null = null;

/** A vote to abandon is over: the question goes, and everyone is told how it went (unless it passed: the game ends). */
function onVoteEnd(e: { gameId: string } & AbandonVoteEnd): void {
  if (state.abandonVote?.gameId === e.gameId) update({ abandonVote: null });
  if (e.how === 'refused') toast(`${e.by ?? 'Someone'} said no: the game goes on.`, 'info', 3500);
  else if (e.how === 'expired') toast('Not everyone answered in time: the game goes on.', 'info', 3500);
}

/** Everyone agreed: the game is abandoned. Back to the lobby; nobody won and it isn't in the match history. */
function onAbandoned(gameId: string): void {
  if (![state.game?.id, state.table?.id, storage.get(KEYS.lastGame), storage.get(KEYS.lastTable)].includes(gameId)) return;
  forgetGames();
  update({ game: null, table: null, abandonVote: null });
  toast('Game abandoned: everyone agreed. No winner, and it is not in the match history.', 'info', 4500);
  if (inGame() || currentScreen() === 'results') go(state.lobby ? 'lobby' : 'home');
}

function onLobbyState(l: PublicLobby | null): void {
  const me = state.user?.id;
  // The state of a lobby we're no longer in (a room we were still in for a moment after moving on).
  if (l && me !== undefined && !humanIds(l).includes(me)) return;
  const had = state.lobby;
  update(l ? { lobby: l } : { lobby: l, swapOut: null });
  const by = closedBy;
  closedBy = null;
  const onPurpose = takeLeaving();
  if (l || !had || onPurpose) return;
  // We didn't leave: we were removed, or the host or an admin closed the lobby. Players may be on
  // the home screen while in a lobby, so they're told wherever they are.
  const screen = currentScreen();
  const playing = inGame();
  if (playing) {
    // A running game goes on for the others (a player can't be removed from one); only a closed lobby ends it here.
    if (!by) return;
    forgetGames();
    update({ game: null, table: null });
  }
  if (screen === 'lobby' || playing) go('home');
  const text = by === 'admin' ? 'An admin closed the lobby.' : by === 'host' ? `${had.name} was closed by the host.` : 'You were removed from the lobby.';
  toast(text, by ? 'error' : 'info', 3000);
}

function onGameUpdate(u: GameUpdate): void {
  // Every caller passes a state that has just arrived, so its timestamp is the server's clock now.
  noteServerTime(u.state.serverNow);
  setTheme(u.state.theme);
  storage.set(KEYS.lastGame, u.state.id);
  if (gameHandler && state.game?.id === u.state.id) {
    gameHandler(u);
    return;
  }
  const isNew = state.game?.id !== u.state.id;
  storage.remove(KEYS.lastTable);
  update({ game: u.state, table: null });
  const screen = currentScreen();
  if (u.state.finished) {
    if (screen !== 'results' && screen !== 'admin') go('results');
    return;
  }
  // A new game (or one starting from the lobby) opens the board; a player who went home
  // on purpose stays there and can resume from the lobby card.
  if (isNew || screen === 'lobby') go('game');
}

/** Snakes & Ladders and Business: the same, on their own screens. */
function onTableUpdate(u: TableUpdate): void {
  noteServerTime(u.state.serverNow);
  setTheme(u.state.theme);
  storage.set(KEYS.lastTable, u.state.id);
  if (tableHandler && state.table?.id === u.state.id) return tableHandler(u);
  const isNew = state.table?.id !== u.state.id;
  storage.remove(KEYS.lastGame);
  update({ table: u.state, game: null });
  const screen = currentScreen();
  if (u.state.finished) {
    if (screen !== 'results' && screen !== 'admin') go('results');
  } else if (isNew || screen === 'lobby') go(u.state.kind);
}

/** An admin gave the board another theme: it changes for everyone, wherever the game's animations are. */
function onTheme(e: { gameId: string; theme: string }): void {
  if (![state.game?.id, state.table?.id].includes(e.gameId) || !setTheme(e.theme) || !inGame()) return;
  const t = themeOf(e);
  toast(`🎨 New board for everyone: ${t.icon} ${t.name}`, 'info', 2500);
}

/** Someone else rolled. Off the game screen there's nothing to animate: just keep the state current. */
function onRollUpdate(u: RollUpdate): void {
  if (state.game?.id !== u.id) return;
  noteServerTime(u.serverNow);
  if (rollHandler) return rollHandler(u);
  const next = applyRollUpdate(state.game, u);
  if (next) onGameUpdate({ state: next, events: u.events });
  else void resyncGame();
}

/** Coming back to the foreground: refetch the game in case updates were missed. */
export async function resyncGame(): Promise<void> {
  if (!isConnected()) return;
  const t = state.table;
  if (t && !t.finished) {
    const r = await emit<PublicTable>('table:resume', { gameId: t.id });
    if (r.ok && r.data) onTableUpdate({ state: r.data });
    return;
  }
  const g = state.game;
  if (!g || g.finished) return;
  const r = await emit<PublicGameState>('game:resume', { gameId: g.id });
  if (r.ok && r.data) onGameUpdate({ state: r.data });
}

voice.onServerState = (v) => v.lobbyId === state.lobby?.id && update({ voice: v });
voice.onNotice = (msg) => toast(msg);

/**
 * Every lobby member is in the lobby's voice chat: join when we enter a lobby (and are
 * online), leave when we leave it. Matches and results don't interrupt it.
 */
function syncVoice(): void {
  const lobbyId = state.lobby?.id ?? null;
  if (voice.lobbyId && voice.lobbyId !== lobbyId) void voice.leave();
  if (state.net && state.net.lobbyId !== lobbyId) update({ net: null });
  if (!lobbyId) {
    if (state.voice) update({ voice: null });
    return;
  }
  if (state.voice && state.voice.lobbyId !== lobbyId) update({ voice: null });
  if (state.user && state.online && !voice.lobbyId) void voice.join(lobbyId, state.user.id);
}
subscribe((changed) => {
  if (changed.includes('lobby') || changed.includes('online')) syncVoice();
});

export function signOut(message?: string): void {
  void voice.leave(false);
  disconnect();
  storage.remove(KEYS.session);
  storage.remove(KEYS.lastGame);
  update({ user: null, isAdmin: false, learning: false, forcedRoll: null, lobby: null, game: null, school: null, training: null, voice: null, net: null, lobbies: [], onlineUsers: [] });
  go('signup');
  if (message) toast(message, 'error', 3500);
}

export async function logout(): Promise<void> {
  try {
    await api('POST', '/logout');
  } catch {
    /* already gone */
  }
  signOut();
}

export function showError(code: string): void {
  toast(errorText(code), 'error');
}
