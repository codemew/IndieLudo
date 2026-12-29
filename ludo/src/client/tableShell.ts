import type { TableUpdate } from '../shared/protocol.js';
import { tableActor, type PublicTable, type TableAction, type TableEvent } from '../shared/tables.js';
import type { Color, Seat } from '../shared/types.js';
import { tempoOf } from '../shared/types.js';
import { isOut } from '../shared/games.js';
import { setEmoteHandler, setTableHandler, showError } from './app.js';
import { atTempo, reducedMotion, setTempo, sleep } from './board/animate.js';
import { installPawnDefs } from './board/render.js';
import { Stage, type StageOptions } from './board/stage.js';
import { Emotes } from './emoteUi.js';
import { bindFullscreenButton } from './fullscreen.js';
import { openGameMenu } from './gameMenu.js';
import { vibrate } from './haptics.js';
import { onHold } from './holdPress.js';
import { onVolumeChange } from './listenVolume.js';
import { bindViewButton } from './look.js';
import { emit } from './net.js';
import { go } from './router.js';
import { paintSeatChip } from './seatChip.js';
import { isMuted, play, setMuted } from './sound.js';
import { state, subscribe, update } from './store.js';
import { uuid } from './storage.js';
import { $, COLOR_NAME, el, esc, setHtml } from './ui.js';
import { voice } from './voice.js';
import { bindMuteButton } from './voiceUi.js';
import { canAdjust, closeVolumeBubble, openVolumeBubble } from './volumeBubble.js';
import { bindVoteBar } from './voteBar.js';

const MEDALS = ['🥇', '🥈', '🥉', '4th', '5th', '6th'];
const SILENT_ERRORS = new Set(['STALE_VERSION', 'NOT_YOUR_TURN', 'WRONG_PHASE']);

/** What a game gets from its table: the board, the players' cards, a way to act and some effects. */
export interface Shell<S extends PublicTable> {
  root: HTMLElement;
  stage: Stage;
  /** Effects lying on the board; banners and panels over it. */
  fx: HTMLElement;
  hud: HTMLElement;
  /** The buttons in the dock. */
  acts: HTMLElement;
  now: () => S;
  me: () => Color | undefined;
  /** It is mine to act and nothing is moving. */
  canAct: () => boolean;
  act: (a: TableAction) => Promise<void>;
  nameOf: (c: Color) => string;
  /** "You" ("you" in the middle of a sentence) or their name. */
  who: (c: Color, mid?: boolean) => string;
  chip: (c: Color) => HTMLElement | null;
  /** The players' cards as they are partway through an animation. */
  show: (work: S) => void;
  callout: (title: string, sub: string, ms?: number) => void;
  /** The line over the hint that says what just happened (HTML); the game must have an `onStory`. */
  story: (html: string) => void;
  burst: (cell: readonly [number, number], cls: string) => void;
  ring: (cell: readonly [number, number], color: Color) => void;
  gone: () => boolean;
}

/** One game at the table. */
export interface TableGame<S extends PublicTable, E extends TableEvent> {
  /** Shows one event, and brings `work` (a copy of the state before) up to date with it. */
  play: (work: S, e: E, next: E | undefined) => Promise<void>;
  /** The board as it is, at once. */
  render: (s: S) => void;
  /** The dock's buttons and the panels; `mine`: I can act now. */
  controls: (s: S, mine: boolean) => void;
  /** The line under a player's name. */
  sub: (s: S, seat: Seat) => string;
  /** What to do now, for whoever is to act. */
  hint: (s: S) => string;
  extra?: () => [string, () => void][];
  /** The game tells what happens, in a line over the hint; tapping it does this. */
  onStory?: () => void;
  /** What giving up means, for the question before it. */
  surrender: string;
  /** The card of a player who is out of the game. */
  out: string;
  destroy?: () => void;
}

export interface TableSpec<S extends PublicTable, E extends TableEvent> {
  stage: (s: S) => Omit<StageOptions, 'wrap'>;
  /** The order of the players' cards, when it isn't the order of play. */
  order?: (s: S, me: Color | undefined) => Color[];
  make: (shell: Shell<S>) => TableGame<S, E>;
}

/** How the cards sit round the board: two rows, filled in the order of play. */
export function chipRows(colors: readonly Color[]): [Color[], Color[]] {
  const top = Math.ceil(colors.length / 2);
  // Clockwise: left to right along the top, right to left along the bottom.
  return [colors.slice(0, top), colors.slice(top).reverse()];
}

/**
 * The screen Snakes & Ladders and Business share: the top bar, the players' cards, the board on
 * its stage, the dock, and everything that is the same in any game (voice, reactions, votes, the
 * menu). It takes the server's updates one at a time, has the game animate their events, and then
 * shows the state as it is. The game itself only draws its board and its buttons.
 */
export function tableScreen<S extends PublicTable, E extends TableEvent>(root: HTMLElement, kind: S['kind'], spec: TableSpec<S, E>): () => void {
  let gs = state.table as S | null;
  if (!gs || gs.kind !== kind) {
    queueMicrotask(() => go('home'));
    return () => {};
  }
  const myId = state.user?.id;
  setTempo(tempoOf(gs));
  let awaiting = false;
  let animating = false;
  let destroyed = false;
  const pending: { state: S; events?: E[] }[] = [];
  const [topRow, bottomRow] = chipRows(spec.order?.(gs, gs.seats.find((s) => s.userId === myId)?.color) ?? gs.seats.map((s) => s.color));
  const chips = (row: Color[]) => row.map((c) => `<div class="pchip" data-color="${c}"></div>`).join('');

  // The same layout as the Ludo screen, in every shape of window.
  root.classList.add('screen-game', 'screen-table');
  root.innerHTML = `
    <header class="game-top">
      <button class="icon-btn" id="menu" aria-label="Menu">☰</button>
      <div class="turn-banner" id="banner"></div>
      <button class="icon-btn view-btn" id="view"></button>
      <button class="icon-btn" id="emote" aria-label="React or throw something" aria-haspopup="dialog">😀</button>
      <button class="icon-btn" id="voice" aria-label="Mute myself"></button>
      <button class="icon-btn" id="fullscreen" aria-label="Fullscreen" hidden></button>
      <button class="icon-btn" id="sound" aria-label="Sound"></button>
    </header>
    <div class="vote-bar" id="vote-bar" role="alertdialog" aria-live="assertive" hidden></div>
    <div class="players players-top players-${topRow.length}">${chips(topRow)}</div>
    <div class="board-wrap" id="board-wrap"></div>
    <div class="players players-bottom players-${bottomRow.length}">${chips(bottomRow)}</div>
    <footer class="dock table-dock">
      <button class="story" id="story" hidden></button>
      <div class="hint-row"><div class="hint" id="hint"></div></div>
      <div class="acts" id="acts"></div>
      <button class="btn btn-small btn-primary" id="takeback" hidden>🤖 Bot playing for you · Take back</button>
    </footer>`;

  installPawnDefs();
  const stage = new Stage({ ...spec.stage(gs), wrap: $(root, '#board-wrap') });
  const fx = el('<div class="fx-layer" id="fx"></div>');
  stage.plane.appendChild(fx);
  const hud = stage.hud;

  const mySeat = (): Seat | undefined => gs?.seats.find((s) => s.userId === myId);
  const seatOf = (c: Color): Seat | undefined => gs?.seats.find((s) => s.color === c);
  const nameOf = (c: Color): string => seatOf(c)?.username ?? COLOR_NAME[c];
  const chip = (c: Color): HTMLElement | null => root.querySelector<HTMLElement>(`.pchip[data-color=${c}]`);
  const mineToAct = (): boolean => {
    const seat = mySeat();
    return Boolean(gs && !gs.finished && seat && seat.controller === 'human' && tableActor(gs) === seat.color);
  };
  const canAct = (): boolean => mineToAct() && !awaiting && !animating;

  async function act(a: TableAction): Promise<void> {
    if (awaiting || !gs) return;
    awaiting = true;
    vibrate(8);
    renderControls();
    const r = await emit('table:act', { gameId: gs.id, version: gs.version, actionId: uuid(), ...a });
    awaiting = false;
    if (!r.ok && !SILENT_ERRORS.has(r.error)) showError(r.error);
    if (!destroyed) renderControls();
  }

  const callout = (title: string, sub: string, ms = 1300): void => {
    const long = ms > 1300;
    const c = el(`<div class="callout${long ? ' callout-long' : ''}" style="--callout-ms:${ms}ms"><b>${esc(title)}</b><small>${esc(sub)}</small></div>`);
    hud.querySelectorAll('.callout').forEach((x) => x.remove());
    hud.appendChild(c);
    setTimeout(() => c.remove(), ms);
  };
  const at = ([x, y]: readonly [number, number]) => {
    const { cols, rows } = stage.size;
    return `left:${((x + 0.5) / cols) * 100}%;top:${((y + 0.5) / rows) * 100}%`;
  };
  const burst = (cell: readonly [number, number], cls: string): void => {
    const b = el(`<div class="burst t-${cls}" style="${at(cell)}">${'<i></i>'.repeat(8)}</div>`);
    fx.appendChild(b);
    setTimeout(() => b.remove(), 900);
  };
  const ring = (cell: readonly [number, number], color: Color): void => {
    const w = el(`<div class="shockwave t-${color}" style="${at(cell)}"></div>`);
    fx.appendChild(w);
    setTimeout(() => w.remove(), 800);
  };

  const shell: Shell<S> = {
    root,
    stage,
    fx,
    hud,
    acts: $(root, '#acts'),
    now: () => gs!,
    me: () => mySeat()?.color,
    canAct,
    act,
    nameOf,
    who: (c, mid) => (c === mySeat()?.color ? (mid ? 'you' : 'You') : nameOf(c)),
    chip,
    show: (work) => renderChips(work),
    callout,
    story: (html) => setHtml($(root, '#story'), html),
    burst,
    ring,
    gone: () => destroyed,
  };
  const game = spec.make(shell);
  if (game.onStory) {
    const line = $(root, '#story');
    line.hidden = false;
    line.setAttribute('aria-live', 'polite');
    line.onclick = game.onStory;
    root.querySelector('.table-dock')!.classList.add('has-story');
  }

  // ---------- updates from the server ----------

  function onUpdate(raw: TableUpdate): void {
    const u = raw as { state: S; events?: E[] };
    if (!gs || u.state.id !== gs.id) {
      gs = u.state;
      setTempo(tempoOf(gs));
      update({ table: gs });
      return renderAll();
    }
    const newest = pending.at(-1)?.state.version ?? gs.version;
    if (u.state.version < newest) return;
    pending.push(u);
    if (!animating) void drain();
  }

  async function drain(): Promise<void> {
    animating = true;
    renderControls();
    try {
      while (pending.length && !destroyed) {
        const u = pending.shift()!;
        const prev = gs!;
        // Animate only a direct successor; after a gap (reconnect) or a backlog, snap.
        if (u.events?.length && u.state.version === prev.version + 1 && pending.length < 3) {
          const work = structuredClone(prev);
          try {
            for (const [i, e] of u.events.entries()) {
              if (destroyed) return;
              await common(work, e);
              await game.play(work, e, u.events[i + 1]);
            }
          } catch (err) {
            // An animation that fails must not cost the game: the state below is the truth, show that.
            console.error('[table] animating an update failed; showing its result', err);
          }
        }
        if (destroyed) return;
        gs = u.state;
        update({ table: gs });
        renderAll();
        if (gs.finished) {
          await sleep(1600);
          if (!destroyed) go('results');
          return;
        }
      }
    } catch (err) {
      console.error('[table] drawing an update failed', err);
    }
    animating = false;
    if (!destroyed) renderControls();
  }

  /** What every game says the same way. */
  async function common(work: S, e: E): Promise<void> {
    const me = mySeat()?.color;
    if (e.type === 'turn') {
      const seat = work.seats.findIndex((s) => s.color === e.color);
      if (seat >= 0) work.turn.seat = seat;
      if (e.color === me) {
        play('turn');
        vibrate(35);
      }
    } else if (e.type === 'surrender') {
      callout('🏳️ Surrendered', e.color === me ? 'You gave up' : `${nameOf(e.color)} gave up`);
      await sleep(900);
    } else if (e.type === 'gameOver') {
      // Nobody won or lost: everyone hears the same. Otherwise whoever won hears it on the results screen, with the confetti.
      if ('draw' in e && e.draw) play('draw');
      else if (me && e.ranks[0] !== me) play('lose');
    }
  }

  // ---------- rendering ----------

  function renderChips(s: S): void {
    const actor = s.finished ? null : tableActor(s);
    for (const node of root.querySelectorAll<HTMLElement>('.pchip')) {
      const color = node.dataset.color as Color;
      const seat = s.seats.find((x) => x.color === color);
      const rank = s.ranks.indexOf(color);
      const sub = !seat ? '' : rank >= 0 ? MEDALS[rank] : s.surrendered?.includes(color) ? game.out : !seat.connected ? 'offline' : game.sub(s, seat);
      paintSeatChip(node, color, seat, seat ? { active: color === actor, deadline: s.deadline, serverNow: s.serverNow, sub, me: myId } : null);
      node.classList.toggle('is-out', isOut(s, color));
    }
  }

  function renderAll(): void {
    if (!gs) return;
    renderChips(gs);
    game.render(gs);
    renderControls();
  }

  function renderControls(): void {
    if (!gs) return;
    const me = mySeat();
    const actor = tableActor(gs);
    const seat = seatOf(actor);
    const mine = mineToAct();
    const banner = $(root, '#banner');
    banner.className = `turn-banner b-${actor}${mine ? ' tb-mine' : ''}`;
    setHtml(banner, gs.finished ? 'Game over' : `<span class="dot"></span><span class="tb-text">${mine ? 'Your turn' : `${esc(nameOf(actor))}<span class="tb-s">'s turn</span>`}</span>`);
    const key = gs.finished ? 'over' : actor;
    if (banner.dataset.turn !== key) {
      const first = banner.dataset.turn === undefined;
      banner.dataset.turn = key;
      if (!first && !reducedMotion()) banner.animate([{ transform: 'scale(0.9)', opacity: 0.5 }, { transform: 'scale(1.07)', opacity: 1, offset: 0.55 }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
    }
    let hint = '';
    if (gs.finished) hint = 'Game over';
    else if (animating || awaiting) hint = '…';
    else if (gs.auto && mine) hint = "Time's up — playing for you. Tap to take over.";
    else if (gs.auto) hint = `Time's up for ${esc(nameOf(actor))} — auto-playing…`;
    else if (mine) hint = game.hint(gs);
    else if (gs.botBattle) hint = `🤖 Bot battle at full speed · ${esc(nameOf(actor))} to play`;
    else hint = seat?.controller === 'human' ? `Waiting for ${esc(nameOf(actor))}…` : `${esc(nameOf(actor))} (bot) is playing…`;
    if (!gs.finished && !me) hint = `<span class="watch-tag">👀 Watching</span> ${hint}`;
    else if (!gs.finished && me && isOut(gs, me.color)) hint = `<span class="watch-tag">${gs.ranks.includes(me.color) ? '🏁 You are done' : '👋 You are out'}</span> ${hint}`;
    const takeback = Boolean(me && me.controller === 'takeover' && !gs.finished);
    $(root, '#takeback').hidden = !takeback;
    $(root, '#hint').hidden = takeback;
    setHtml($(root, '#hint'), hint);
    game.controls(gs, canAct());
  }

  // ---------- the bars round the board ----------

  const paintSound = () => ($(root, '#sound').textContent = isMuted() ? '🔇' : '🔊');
  paintSound();
  $(root, '#sound').onclick = () => {
    setMuted(!isMuted());
    paintSound();
  };
  $(root, '#menu').onclick = () => {
    const mine = mySeat();
    openGameMenu({
      game: kind,
      gameId: gs!.id,
      finished: gs!.finished,
      seats: gs!.seats,
      mine,
      extra: game.extra?.(),
      surrender: mine && !isOut(gs!, mine.color) ? (gs!.seats.filter((s) => !isOut(gs!, s.color)).length <= 2 ? 'The match ends now and the others win.' : game.surrender) : null,
    });
  };
  $(root, '#takeback').onclick = async () => {
    const r = await emit('game:takeback', { gameId: gs!.id });
    if (!r.ok) showError(r.error);
  };
  const offMute = bindMuteButton($<HTMLButtonElement>(root, '#voice'));
  const offView = bindViewButton($<HTMLButtonElement>(root, '#view'));
  const offFs = bindFullscreenButton($<HTMLButtonElement>(root, '#fullscreen'));
  const emotes = new Emotes({ root, gameId: () => gs!.id, seats: () => gs!.seats, mine: () => mySeat()?.color, chip });
  $(root, '#emote').onclick = () => emotes.toggle();
  setEmoteHandler((e) => e.gameId === gs?.id && emotes.show(e));
  const offVote = bindVoteBar($(root, '#vote-bar'), () => gs?.id);
  const repaint = () => gs && !destroyed && !animating && renderChips(gs);
  const offVoice = voice.onChange(repaint);
  const offVolume = onVolumeChange(repaint);
  const offStore = subscribe((changed) => (changed.includes('voice') || changed.includes('net')) && repaint());
  const offHold = onHold(root, {
    find: (t) => t.closest<HTMLElement>('.pchip.holdable'),
    open: (node) => {
      const seat = gs?.seats.find((s) => s.color === node.dataset.color);
      if (seat && canAdjust(seat.userId)) openVolumeBubble(node, seat.userId, seat.username, { topLimit: () => ($(root, '.game-top').getBoundingClientRect().bottom || 0) + 4, locate: () => chip(seat.color) });
    },
  });

  setTableHandler(onUpdate);
  renderAll();
  if (gs.finished) queueMicrotask(() => go('results'));

  return () => {
    destroyed = true;
    game.destroy?.();
    setTableHandler(null);
    setEmoteHandler(null);
    emotes.destroy();
    stage.destroy();
    closeVolumeBubble();
    setTempo(1);
    offHold();
    offVolume();
    offVoice();
    offStore();
    offVote();
    offFs();
    offView();
    offMute();
  };
}

/** Money or anything else changing hands: `n` coins fly from one place on the screen to another. */
export function flyCoins(root: HTMLElement, from: DOMRect, to: DOMRect, n: number, icon = '🪙'): void {
  if (reducedMotion()) return;
  const layer = root.querySelector<HTMLElement>('.emote-layer');
  if (!layer) return;
  const box = layer.getBoundingClientRect();
  const mid = (r: DOMRect) => [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
  const [x0, y0] = mid(from);
  const [x1, y1] = mid(to);
  for (let i = 0; i < n; i++) {
    const c = el(`<span class="coin">${icon}</span>`);
    layer.appendChild(c);
    const dx = (Math.random() - 0.5) * 60;
    const dy = (Math.random() - 0.5) * 40;
    const put = (x: number, y: number, k: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${k})`;
    c.animate(
      [{ transform: put(x0, y0, 0.4), opacity: 0 }, { transform: put(x0 + dx, y0 + dy, 1.2), opacity: 1, offset: 0.25 }, { transform: put((x0 + x1) / 2 + dx, (y0 + y1) / 2 - 60 + dy, 1.5), offset: 0.6 }, { transform: put(x1, y1, 0.6), opacity: 1, offset: 0.95 }, { transform: put(x1, y1, 0.3), opacity: 0 }],
      { duration: atTempo(620), delay: i * 35, easing: 'ease-in-out', fill: 'both' },
    ).finished.then(() => c.remove(), () => c.remove());
  }
}
