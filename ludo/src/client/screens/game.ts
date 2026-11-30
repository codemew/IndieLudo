import { BASE, HIDDEN, absoluteSquare, backPathCells, baseCentre, boardFor, isSafeSquare, pathCells, tokenCell, type Board } from '../../shared/board.js';
import type { GameUpdate, RollUpdate } from '../../shared/protocol.js';
import { applyRollUpdate } from '../../shared/rollUpdate.js';
import { distinctChoices, movableColors, respawnable, winnersOf } from '../../shared/rules.js';
import { isGolden, powerOf, seesCloaked } from '../../shared/powers.js';
import {
  FIRST_BLOOD_MS,
  MAX_MISSED_TURNS,
  GHOST_MS,
  FLOAT_PUSH_MS,
  FLOAT_STEP_MS,
  ORB_SPAWN_MS,
  POWER_PICKUP_MS,
  SHIELD_BREAK_MS,
  SURRENDER_MS,
  TEAMMATE,
  WILDCARD_MS,
  WILDCARD_STAGGER_MS,
  type Color,
  type GameEvent,
  type GameState,
  type LegalMove,
  type Power,
  type PublicGameState,
  type Seat,
  tempoOf,
} from '../../shared/types.js';
import { resyncGame, setGameHandler, setRollHandler, showError } from '../app.js';
import { serverTime } from '../clock.js';
import { atTempo, float, fly, hop, reducedMotion, setTempo, sleep, slide, squashOnce } from '../board/animate.js';
import { avatarFace } from '../../shared/avatars.js';
import { moustacheLevel } from '../../shared/heft.js';
import { installMoustacheDefs, moustacheSvg } from '../moustache.js';
import { TokenLayer, boardSvg, placements, renderOrbs, yardSize } from '../board/render.js';
import { GOLDEN_INFO, POWER_INFO } from '../powerInfo.js';
import { Dice, dieChip } from '../dice.js';
import { bindFullscreenButton, canFullscreen, enterFullscreen, isFullscreen } from '../fullscreen.js';
import { vibrate } from '../haptics.js';
import { emit } from '../net.js';
import { go } from '../router.js';
import { isMuted, play, setMuted } from '../sound.js';
import { state, subscribe, update } from '../store.js';
import { KEYS, storage, uuid } from '../storage.js';
import { $, COLOR_NAME, ICONS, confirmDialog, el, esc, modal, setHtml, toast } from '../ui.js';
import { voice } from '../voice.js';
import { pingText, signalBars } from '../netUi.js';
import { freshDice } from '../queueDiff.js';
import { REACTION_MS, pickReaction, type ReactionKind } from '../reactions.js';
import { threatenedTokens } from '../../shared/threats.js';
import { openBubbleAt, type BubbleOption } from '../bubble.js';
import { bindMuteButton, voiceBadge, voicePanel } from '../voiceUi.js';
import { onHold } from '../holdPress.js';
import { markLeaving } from '../leaving.js';
import { onVolumeChange, volumeOf, volumeText } from '../listenVolume.js';
import { canAdjust, closeVolumeBubble, openVolumeBubble } from '../volumeBubble.js';

/** Player cards in two rows, each near its colour's base on the board. */
const CARD_ROWS: Record<Board['n'], [Color[], Color[]]> = {
  4: [['red', 'green'], ['blue', 'yellow']],
  5: [['red', 'green'], ['purple', 'blue', 'yellow']],
  6: [['red', 'green', 'yellow'], ['purple', 'orange', 'blue']],
};
const MEDALS = ['🥇', '🥈', '🥉', '4th', '5th', '6th'];
const SILENT_ERRORS = new Set(['STALE_VERSION', 'NOT_YOUR_TURN', 'WRONG_PHASE']);
/** How long to hold your home tokens to open the wildcard entry. */
const HOLD_MS = 450;
/** Games whose Team-up line-up was already announced on this phone. */
const announced = new Set<string>();

export function gameScreen(root: HTMLElement): () => void {
  let gs: PublicGameState | null = state.game;
  if (!gs) {
    queueMicrotask(() => go('home'));
    return () => {};
  }
  const myId = state.user?.id;
  const geo: Board = boardFor(gs);
  const [topRow, bottomRow] = CARD_ROWS[geo.n];
  // A bot battle plays at full speed; everything else at the normal pace.
  setTempo(tempoOf(gs));
  let awaitingAck = false;
  let animating = false;
  let destroyed = false;
  let selectedDie: number | null = null;
  const pending: GameUpdate[] = [];

  root.innerHTML = `
    <div class="floor-fire" id="floor-fire" aria-hidden="true"><b></b>${fireParticles()}</div>
    <header class="game-top">
      <button class="icon-btn" id="menu" aria-label="Menu">☰</button>
      <div class="turn-banner" id="banner"></div>
      <button class="icon-btn" id="voice" aria-label="Mute myself"></button>
      <button class="icon-btn" id="fullscreen" aria-label="Fullscreen" hidden></button>
      <button class="icon-btn" id="sound" aria-label="Sound"></button>
    </header>
    <div class="vote-bar" id="vote-bar" role="alertdialog" aria-live="assertive" hidden></div>
    <div class="players players-top players-${topRow.length}">${topRow.map((c) => `<div class="pchip" data-color="${c}"></div>`).join('')}</div>
    <div class="board-wrap" id="board-wrap">
      <div class="board board-${geo.n}" id="board" style="--bw:${geo.w};--bh:${geo.h};--yard:${yardSize(geo)}">
        ${boardSvg(geo)}
        <div class="hold-layer" id="holds"></div>
        <div class="orb-layer" id="orbs"></div>
        <div class="target-layer" id="targets"></div>
        <div class="token-layer" id="tokens"></div>
        <div class="dice-layer" id="dice-layer"></div>
        <div class="flag-layer" id="flags"></div>
        <div class="fx-layer" id="fx"></div>
        <div class="bubble-layer" id="bubbles"></div>
      </div>
    </div>
    <div class="players players-bottom players-${bottomRow.length}">${bottomRow.map((c) => `<div class="pchip" data-color="${c}"></div>`).join('')}</div>
    <footer class="dock">
      <div class="dock-left">
        <div class="queue" id="queue"></div>
        <div class="hint" id="hint"></div>
        <button class="btn btn-small btn-primary" id="takeback" hidden>🤖 Bot playing for you · Take back</button>
      </div>
      <div class="dice-slot" id="dice-slot"></div>
    </footer>`;

  const board = $(root, '#board');
  const wrap = $(root, '#board-wrap');
  const fx = $(root, '#fx');
  const bubbles = $(root, '#bubbles');
  const dice = new Dice();
  const diceSlot = $(root, '#dice-slot');
  diceSlot.appendChild(dice.el);
  /** The dice only shows while someone still has to roll; spent rolls live in the queue chips. */
  const showDice = (show: boolean) => diceSlot.classList.toggle('dice-hidden', !show);
  // A six streak sets the floor of the screen alight: amber after one six, deep orange after two.
  const setFlame = (sixes: number) => (root.dataset.flame = String(Math.min(sixes, 2)));
  const sadFace = el(`<div class="dice-emoji" aria-hidden="true">😩</div>`);
  diceSlot.appendChild(sadFace);
  // Anyone else's roll plays on a second dice over their base on the board: the dock's dice is
  // only ever mine to roll.
  const baseDice = new Dice();
  baseDice.el.disabled = true;
  baseDice.el.tabIndex = -1;
  const baseSlot = el(`<div class="base-dice dice-hidden" aria-hidden="true"></div>`);
  const baseSad = el(`<div class="dice-emoji" aria-hidden="true">😩</div>`);
  baseSlot.append(baseDice.el, baseSad);
  $(root, '#dice-layer').appendChild(baseSlot);
  const mine = (color: Color) => color === mySeat()?.color;
  /** Shows the dice of whoever is to roll (null: nobody): mine in the dock, anyone else's over their base. */
  function showDiceFor(color: Color | null): void {
    showDice(color !== null && mine(color));
    baseSlot.classList.toggle('dice-hidden', color === null || mine(color));
    if (color === null || mine(color)) return;
    const [x, y] = baseCentre(color, geo);
    baseSlot.style.left = `${(x / geo.w) * 100}%`;
    baseSlot.style.top = `${(y / geo.h) * 100}%`;
    baseDice.el.dataset.color = color;
  }
  const targets = $(root, '#targets');
  const orbs = $(root, '#orbs');
  const tokens = new TokenLayer($(root, '#tokens'), (color, id) => onTokenTap(color, id));

  // Size the board from its container's content box (never from vh, which jumps with the
  // keyboard). It must keep the board's exact shape (square for 4 players): if flex squeezed one
  // side, the SVG would scale to the shorter side and the squares would drift away from the tokens.
  const ro = new ResizeObserver(() => {
    const cs = getComputedStyle(wrap);
    const w = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = wrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const square = Math.max(0, Math.min(w / geo.w, h / geo.h));
    board.style.width = `${Math.floor(square * geo.w)}px`;
    board.style.height = `${Math.floor(square * geo.h)}px`;
    board.style.setProperty('--cell-px', `${square}px`);
  });
  ro.observe(wrap);

  const paintSound = () => ($(root, '#sound').textContent = isMuted() ? '🔇' : '🔊');
  paintSound();
  $(root, '#sound').onclick = () => {
    setMuted(!isMuted());
    paintSound();
  };
  $(root, '#menu').onclick = () => openMenu();
  const offMute = bindMuteButton($<HTMLButtonElement>(root, '#voice'));
  const offFs = bindFullscreenButton($<HTMLButtonElement>(root, '#fullscreen'));
  $(root, '#takeback').onclick = async () => {
    const r = await emit('game:takeback', { gameId: gs!.id });
    if (!r.ok) showError(r.error);
  };
  dice.el.onclick = () => {
    if (!canRoll()) return;
    // The die answers the finger at once; the value it lands on is the server's, when it arrives.
    dice.windUp();
    vibrate(8);
    void send('game:roll', {});
  };

  // ---------- derived state ----------

  const mySeat = (): Seat | undefined => gs?.seats.find((s) => s.userId === myId);
  const current = (): Seat => gs!.seats[gs!.turn.seat];
  /** Whose token a move is: the mover's own, or with turn sharing their partner's. */
  const ownerOf = (m: LegalMove): Color => m.color ?? mySeat()!.color;
  /** The colours I may move on my turn (mine, and my partner's with turn sharing). */
  const myMovable = (): Color[] => (mySeat() && gs ? movableColors(gs, mySeat()!.color) : []);
  /** The `game:move` payload for a move, naming the token's colour when it is my partner's. */
  const moveIntent = (m: Pick<LegalMove, 'dieIndex' | 'tokenId' | 'color' | 'lap' | 'raid' | 'back'>) => ({
    dieIndex: m.dieIndex,
    tokenId: m.tokenId,
    ...(m.color && { color: m.color }),
    ...(m.lap && { lap: true }),
    ...(m.raid && { raid: m.raid }),
    ...(m.back && { back: true }),
  });
  const isMyTurn = () => Boolean(gs && !gs.finished && current().userId === myId && current().controller !== 'bot');
  const canRoll = () => isMyTurn() && gs!.turn.phase === 'rolling' && !awaitingAck && !animating;
  const canMove = () => isMyTurn() && gs!.turn.phase === 'moving' && !awaitingAck && !animating;

  function validSelection(moves: LegalMove[]): number | null {
    if (selectedDie !== null && moves.some((m) => m.dieIndex === selectedDie)) return selectedDie;
    return moves[0]?.dieIndex ?? null;
  }

  // ---------- intents (the only thing the client ever sends) ----------

  async function send(event: 'game:roll' | 'game:move', extra: object): Promise<void> {
    if (awaitingAck || !gs) return;
    awaitingAck = true;
    renderControls();
    const r = await emit(event, { gameId: gs.id, version: gs.version, actionId: uuid(), ...extra });
    awaitingAck = false;
    if (!r.ok && !SILENT_ERRORS.has(r.error)) showError(r.error);
    // A die still tumbling from the tap with no roll coming (refused, or long since shown): back to rest.
    if (event === 'game:roll') {
      if (!r.ok) dice.settle();
      else setTimeout(() => dice.settle(), 1500);
    }
    renderControls();
  }

  function onTokenTap(color: Color, tokenId: number): void {
    if (!canMove() || !myMovable().includes(color)) return;
    const candidates = gs!.legalMoves.filter((m) => m.tokenId === tokenId && ownerOf(m) === color);
    if (candidates.length === 0) {
      play('error');
      return;
    }
    const sel = validSelection(gs!.legalMoves);
    const values = new Set(candidates.map((m) => m.die));
    const pick = candidates.find((m) => m.dieIndex === sel) ?? (values.size === 1 ? candidates[0] : undefined);
    if (!pick) {
      toast('Pick which die to use first');
      $(root, '#queue').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 300 });
      return;
    }
    // Several tokens on this square that aren't alike (mine with other moustaches or laps left, or my
    // teammate's when we share turns, who may stand on the same safe square): which one?
    const from = gs!.tokens[color][tokenId];
    if (from !== BASE) {
      const here = tokenCell(color, from, tokenId, geo);
      const stacked = distinctChoices(
        gs!.legalMoves.filter((m) => {
          const owner = ownerOf(m);
          const at = gs!.tokens[owner][m.tokenId];
          if (m.dieIndex !== pick.dieIndex || m.lap || m.raid || m.back || at === BASE) return false;
          const cell = tokenCell(owner, at, m.tokenId, geo);
          return cell[0] === here[0] && cell[1] === here[1];
        }),
        gs!,
      );
      if (stacked.length > 1) return chooseStacked(stacked, { color, id: tokenId });
    }
    void moveToken(color, tokenId, pick.dieIndex);
  }

  /** Moves the chosen token with the chosen die: asks which way when there's more than one (its home turn, a vampire's raid). */
  async function moveToken(color: Color, tokenId: number, dieIndex: number): Promise<void> {
    const options = gs!.legalMoves.filter((m) => m.tokenId === tokenId && m.dieIndex === dieIndex && ownerOf(m) === color);
    // At its home turn on the first lap the token may go round again, and a vampire may raid a home column: ask which way.
    const plain = options.find((m) => !m.lap && !m.raid && !m.back);
    if (options.length > 1) return chooseWay(options);
    const only = plain ?? options[0];
    if (!only) return;
    play('tap');
    pressToken(color, tokenId);
    void send('game:move', moveIntent(only));
  }

  /** The token I chose dips under the finger at once, before the server has answered. */
  function pressToken(color: Color, tokenId: number): void {
    const token = tokens.get(color, tokenId);
    if (!token) return;
    vibrate(8);
    squashOnce(token, 0.2, 200);
  }

  /** The open choice bubble (stacked tokens, or head home / go round again), closed if the game moves on. */
  let chooser: { close: () => void; version: number } | null = null;

  /**
   * The choice bubble (bubble.ts) on a square of the board: one round picture to tap per choice.
   * Tap one to choose; tap anywhere else (that tap only closes it), press Esc or let the game move
   * on to dismiss it.
   */
  function openBubble(cell: readonly [number, number], tapped: { color: Color; id: number }, options: BubbleOption[]): void {
    play('tap');
    chooser?.close();
    const [cx, cy] = cell;
    const bubble = openBubbleAt({
      layer: bubbles,
      label: 'Choose',
      options,
      anchor: () => {
        const br = board.getBoundingClientRect();
        const w = br.width / geo.w;
        const h = br.height / geo.h;
        return { left: br.left + cx * w, top: br.top + cy * h, width: w, height: h };
      },
      // Under the top bar, unless the bar sits beside the board (the wide-screen layout).
      topLimit: () => {
        const top = $(root, '.game-top').getBoundingClientRect();
        return (top.left >= board.getBoundingClientRect().right ? 0 : top.bottom || 0) + 4;
      },
      // The gold and blue markers stay tappable while the bubble is open: keep clear of them.
      avoid: () => [...targets.querySelectorAll('.target[data-token]')].map((m) => m.getBoundingClientRect()),
      watch: [board],
      // A marker on the board is a choice of its own: its click must go through (its handler plays the move).
      passThrough: (t) => Boolean(t.closest?.('#targets .target[data-token]')),
      refocus: () => tokens.get(tapped.color, tapped.id),
      onClose: () => {
        if (chooser?.close === bubble.close) chooser = null;
      },
    });
    chooser = { close: bubble.close, version: gs!.version };
  }

  /**
   * Tokens on one square that aren't alike (mine with different moustaches or laps left, and, with
   * turn sharing, my teammate's on the same safe square): a bubble on that square with one token
   * each, drawn larger than the board's (they overlap there). The colour says whose it is and the
   * moustaches say which is which.
   */
  function chooseStacked(moves: LegalMove[], tapped: { color: Color; id: number }): void {
    const dieIndex = moves[0].dieIndex;
    const me = mySeat()?.color;
    // Mine first, then my teammate's.
    const ordered = [...moves].sort((a, b) => Number(ownerOf(a) !== me) - Number(ownerOf(b) !== me));
    const first = ordered[0];
    openBubble(
      tokenCell(ownerOf(first), gs!.tokens[ownerOf(first)][first.tokenId], first.tokenId, geo),
      tapped,
      ordered.map((m) => {
        const owner = ownerOf(m);
        const kills = gs!.kills?.[owner]?.[m.tokenId] ?? 0;
        const last = Boolean(gs!.extraLaps?.[owner]?.[m.tokenId]);
        const whose = owner === me ? '' : `${seatName(owner)}'s `;
        // Power ups and the golden token: which one has which power, and which is golden.
        const power = powerOf(gs!, owner, m.tokenId);
        const golden = isGolden(gs!, owner, m.tokenId);
        const marks = [golden ? GOLDEN_INFO.name : '', power ? POWER_INFO[power].name : ''].filter(Boolean).join(', ');
        return {
          cls: `stack-opt${last ? ' last-lap' : ''}${owner === me ? '' : ' mate'}`,
          attrs: `data-token="${m.tokenId}" data-color="${owner}"`,
          html: miniToken(owner, kills, { power, golden }),
          label: `${whose}${marks ? `${marks}, ` : power === null && gs!.powerUps ? 'No power, ' : ''}${kills ? `${kills} capture${kills === 1 ? '' : 's'}` : 'Clean-shaven'}${last ? ', last lap' : ''}${owner === me ? '' : ' (your teammate)'}`,
          pick: () => void moveToken(owner, m.tokenId, dieIndex),
        };
      }),
    );
  }

  /**
   * The choice for a token with more than one way to go: a bubble on its square with a round picture
   * per way, coloured like the trails and markers on the board: at its home turn gold 🏠 head home and
   * blue ↻ round again; for a vampire (power ups) the raided colour's 🧛 up their home column, beside
   * staying on the track. The board's markers can be tapped instead.
   */
  function chooseWay(options: LegalMove[]): void {
    const first = options[0];
    const color = ownerOf(first);
    // A choice of ways always says whether it goes round again.
    const answer = (m: LegalMove) => {
      play('tap');
      pressToken(color, m.tokenId);
      void send('game:move', { ...moveIntent(m), lap: Boolean(m.lap) });
    };
    const victimsOf = (m: LegalMove) => m.captures.map((c) => seatName(c.color)).join(', ');
    // The bubble has no words, so what each way means is in the labels (screen readers, long press).
    const wayOf = (m: LegalMove): BubbleOption => {
      const victims = victimsOf(m);
      const caps = victims ? `, captures ${esc(victims)}` : '';
      if (m.back) {
        const n = m.from - m.to;
        return {
          cls: 'lap-opt back',
          attrs: 'data-go="back"',
          html: `<span class="bubble-ico">${POWER_INFO.astronaut.icon}</span>`,
          label: `Float back ${n} square${n === 1 ? '' : 's'}${caps}, uses the astronaut power`,
          pick: () => void answer(m),
        };
      }
      if (m.raid) {
        return { cls: `lap-opt raid r-${m.raid}`, attrs: `data-go="raid" data-raid="${m.raid}"`, html: '<span class="bubble-ico">🧛</span>', label: `Raid ${esc(seatName(m.raid))}'s home column${caps}`, pick: () => void answer(m) };
      }
      if (m.lap) {
        return { cls: 'lap-opt round', attrs: 'data-go="round"', html: '<span class="bubble-ico">↻</span>', label: `Go round again${caps}, uses this token's extra lap so it can't make a wildcard entry later`, pick: () => void answer(m) };
      }
      const toGo = geo.home - m.to;
      const homeward = m.to > geo.last && m.to <= geo.home;
      // Against floating back, the plain way is going forward.
      const ahead = options.some((o) => o.back) ? `Move forward${caps}` : `Stay on the track${caps}`;
      const label = homeward ? `Head home, ${toGo ? `${toGo} square${toGo === 1 ? '' : 's'} to finish` : 'finishes now'}` : ahead;
      return { cls: `lap-opt ${homeward ? 'home' : 'track'}`, attrs: `data-go="${homeward ? 'home' : 'track'}"`, html: `<span class="bubble-ico">${homeward ? '🏠' : '➜'}</span>`, label, pick: () => void answer(m) };
    };
    // The plain way first, then round again, then raids, then floating back.
    const order = (m: LegalMove) => (m.back ? 3 : m.raid ? 2 : m.lap ? 1 : 0);
    openBubble(tokenCell(color, first.from, first.tokenId, geo), { color, id: first.tokenId }, [...options].sort((a, b) => order(a) - order(b)).map(wayOf));
  }

  // Tapping a marker of a branching move on the board (home, round again, a raid) chooses that way directly.
  targets.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('.target[data-token]');
    if (!t || !canMove()) return;
    chooser?.close();
    const move = { dieIndex: Number(t.dataset.die), tokenId: Number(t.dataset.token), lap: t.dataset.lap === '1', raid: (t.dataset.raid || undefined) as Color | undefined, back: t.dataset.back === '1' };
    const m = gs!.legalMoves.find(
      (x) =>
        x.dieIndex === move.dieIndex &&
        x.tokenId === move.tokenId &&
        Boolean(x.lap) === move.lap &&
        x.raid === move.raid &&
        Boolean(x.back) === move.back &&
        ownerOf(x) === (t.dataset.color ?? mySeat()?.color),
    );
    play('tap');
    pressToken((t.dataset.color as Color | undefined) ?? mySeat()!.color, move.tokenId);
    void send(
      'game:move',
      m ? { ...moveIntent(m), lap: move.lap } : { dieIndex: move.dieIndex, tokenId: move.tokenId, lap: move.lap, ...(move.raid && { raid: move.raid }), ...(move.back && { back: true }) },
    );
  });

  // ---------- wildcard entry: hold your home tokens to send some back to base ----------

  const holds = $(root, '#holds');
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  holds.addEventListener('pointerdown', (e) => {
    const zone = (e.target as HTMLElement).closest<HTMLElement>('.home-hold');
    if (!zone) return;
    e.preventDefault();
    zone.classList.add('holding');
    holdTimer = setTimeout(() => {
      holdTimer = null;
      zone.classList.remove('holding');
      vibrate(15);
      openWildcard();
    }, HOLD_MS);
  });
  const letGo = (e: Event) => {
    if (!holdTimer) return;
    clearTimeout(holdTimer);
    holdTimer = null;
    holds.querySelector('.home-hold')?.classList.remove('holding');
    if (e.type === 'pointerup') toast('Hold your home tokens to send one back: a wildcard entry 🃏');
  };
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) holds.addEventListener(type, letGo);
  holds.addEventListener('contextmenu', (e) => e.preventDefault());

  /** The hold zone over my home triangle, while I have tokens there that may go again. */
  function renderHolds(): void {
    const me = mySeat()?.color;
    if (!gs || !me || !respawnable(gs, me).length) return setHtml(holds, '');
    const [x, y] = tokenCell(me, geo.home, 0, geo);
    setHtml(holds, `<div class="home-hold h-${me}" style="left:${((x + 0.5) / geo.w) * 100}%;top:${((y + 0.5) / geo.h) * 100}%" role="button" aria-label="Hold for a wildcard entry"></div>`);
  }

  /** The open wildcard sheet: kept up to date while the game goes on, closed when nothing is left to pick. */
  let wildcard: { close: () => void; refresh: () => void } | null = null;

  /** Pick home tokens to send back to base: toggle cards, then Send back. */
  function openWildcard(): void {
    const me = mySeat()?.color;
    if (!gs || !me) return;
    wildcard?.close();
    const chosen = new Set<number>();
    const body = el(`<div class="wildcard-sheet">
      <p class="wc-note">They go back to base and need a 6 to come out. To win, all 4 must be home again. Each token can do this once, and can't go round again after it.</p>
      <p class="wc-note wc-rank" hidden></p>
      <div class="wc-cards"></div>
      <button class="btn btn-primary btn-xl wc-send" disabled>🃏 Send back</button>
    </div>`);
    const cards = $(body, '.wc-cards');
    const sendBtn = $<HTMLButtonElement>(body, '.wc-send');
    const paint = () => {
      const ids = respawnable(gs!, me);
      if (!ids.length) return wildcard?.close();
      for (const id of [...chosen]) if (!ids.includes(id)) chosen.delete(id);
      setHtml(
        cards,
        ids
          .map((id) => {
            const kills = gs!.kills?.[me]?.[id] ?? 0;
            return `<button class="wc-card${chosen.has(id) ? ' on' : ''}" data-token="${id}" aria-pressed="${chosen.has(id)}">${miniToken(me, kills)}<b>Token ${id + 1}</b><small>${kills ? `${kills} capture${kills === 1 ? '' : 's'} 🥸` : 'Clean-shaven'}</small></button>`;
          })
          .join(''),
      );
      cards.querySelectorAll<HTMLButtonElement>('.wc-card').forEach(
        (b) =>
          (b.onclick = () => {
            const id = Number(b.dataset.token);
            if (chosen.has(id)) chosen.delete(id);
            else chosen.add(id);
            play('tap');
            paint();
          }),
      );
      const place = gs!.ranks.indexOf(me);
      const rank = $(body, '.wc-rank');
      rank.hidden = place < 0;
      rank.textContent = place < 0 ? '' : `You finished ${MEDALS[place]}: you give that place up until all 4 are home again.`;
      sendBtn.disabled = chosen.size === 0;
      sendBtn.textContent = chosen.size ? `🃏 Send back (${chosen.size})` : '🃏 Send back';
    };
    sendBtn.onclick = async () => {
      if (!chosen.size) return;
      const tokens = [...chosen].reduce((mask, id) => mask | (1 << id), 0);
      wildcard?.close();
      const r = await emit('game:respawn', { gameId: gs!.id, actionId: uuid(), tokens });
      if (!r.ok) showError(r.error);
    };
    const m = modal({ title: '🃏 Wildcard entry', body, actions: [{ label: 'Cancel' }], onDismiss: () => (wildcard = null) });
    wildcard = {
      close: () => {
        m.close();
        wildcard = null;
      },
      refresh: paint,
    };
    paint();
  }

  // ---------- updates from the server ----------

  function onUpdate(u: GameUpdate): void {
    // The turn moved on without us (the timer played it, or a resync): that choice is gone.
    if (chooser && u.state.version !== chooser.version) chooser.close();
    if (!gs || u.state.id !== gs.id) {
      gs = u.state;
      setTempo(tempoOf(gs));
      update({ game: gs });
      renderAll();
      warnThreatened(false);
      return;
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
        const animate = Boolean(u.events?.length && u.state.version === prev.version + 1 && pending.length < 3);
        if (animate) {
          try {
            await playEvents(structuredClone(prev), u.events!);
          } catch (err) {
            // An animation that fails must not cost the game: the state below is the truth, show that.
            console.error('[game] animating an update failed; showing its result', err);
          }
        }
        gs = u.state;
        update({ game: gs });
        renderAll();
        warnThreatened(animate);
        if (gs.finished) {
          // Nothing more to tap: the board stays locked until the results take over.
          await sleep(1400);
          if (!destroyed) go('results');
          return;
        }
      }
    } catch (err) {
      console.error('[game] drawing an update failed', err);
    }
    // Always reached while the game is on, whatever went wrong above: `animating` left set would
    // leave the dice and the tokens dead until the page was reloaded.
    animating = false;
    renderControls();
  }

  async function playEvents(work: GameState, events: GameEvent[]): Promise<void> {
    const me = mySeat()?.color;
    let lastMover: HTMLElement | undefined;
    let lastMove: { color: Color; tokenId: number } | undefined;
    for (const [i, e] of events.entries()) {
      if (destroyed) return;
      switch (e.type) {
        case 'roll': {
          setDiceColor(e.color);
          showDiceFor(e.color);
          renderTargets([]);
          play('dice');
          if (e.color === me) vibrate(12);
          work.turn.queue = e.queue;
          await (mine(e.color) ? dice : baseDice).roll(e.value);
          renderQueue(work, false);
          // A usable six sets the dice on fire (a useless one just ends the turn, a third is the penalty).
          const sixes = e.queue.filter((v) => v === 6).length;
          const next = events[i + 1]?.type;
          if (e.value === 6 && sixes <= 2 && next !== 'noMoves' && next !== 'penalty') {
            setFlame(sixes);
            play(sixes === 1 ? 'six' : 'six2');
            if (e.color === me) vibrate(sixes === 1 ? 30 : [30, 40, 30]);
          }
          // Let the result sit for a moment before the dice steps aside (or resets for a re-roll).
          await sleep(450);
          if (e.value !== 6) {
            setFlame(0);
            showDiceFor(null);
          }
          break;
        }
        case 'penalty': {
          const sad = mine(e.color) ? sadFace : baseSad;
          setFlame(0);
          sad.classList.remove('show');
          void sad.offsetWidth;
          sad.classList.add('show');
          (mine(e.color) ? dice : baseDice).shake();
          play('penalty');
          vibrate([60, 40, 60]);
          callout('3 sixes!', 'Turn lost');
          $(root, '#hint').textContent = 'Three sixes in a row: turn lost';
          work.turn.queue = [];
          renderQueue(work, false);
          await sleep(1700);
          sad.classList.remove('show');
          break;
        }
        case 'move': {
          const el = tokens.get(e.color, e.tokenId);
          if (!el) break;
          lastMover = el;
          lastMove = { color: e.color, tokenId: e.tokenId };
          const start = tokenCell(e.color, e.from, e.tokenId, geo);
          // A vampire's raid goes up another colour's home column, an astronaut floats backwards (power ups).
          const path = e.back ? backPathCells(e.color, e.from, e.to, e.tokenId, geo) : pathCells(e.color, e.from, e.to, e.tokenId, geo, e.via);
          const idx = work.turn.queue.indexOf(e.die);
          if (idx >= 0) work.turn.queue.splice(idx, 1);
          renderQueue(work, false);
          renderTargets([]);
          const kills = e.kills ?? 0;
          // A cloaked token (power ups) moves without a sound per square, which would tell the
          // room how far it went: one ghostly whoosh instead, on its owner's phone too.
          if (e.cloaked) play('ghost');
          if (e.back) {
            play('astronaut');
            callout(`${POWER_INFO.astronaut.icon} Astronaut`, e.color === mySeat()?.color ? 'Your token floats back' : `${seatName(e.color)}'s token floats back`, { ms: 2400 });
            await float(el, start, path, { stepMs: FLOAT_STEP_MS, pushMs: FLOAT_PUSH_MS });
            if (work.powers?.[e.color]) work.powers[e.color]![e.tokenId] = null;
          } else await hop(el, start, path, {
            kills,
            fromBase: e.from === BASE,
            // One of several on its square stands smaller and off-centre: it sets off from there.
            startAt: placements(work).get(`${e.color}:${e.tokenId}`),
            onStep: (_i, cell) => {
              if (e.cloaked) return;
              play('step');
              heavyLanding(cell, kills);
            },
          });
          work.tokens[e.color][e.tokenId] = e.to;
          tokens.sync(work, new Set(), null);
          const abs = absoluteSquare(e.color, e.to, geo);
          if (abs !== null && isSafeSquare(abs, geo) && !e.cloaked) {
            play('safe');
            burst(tokenCell(e.color, e.to, e.tokenId, geo), 'gold');
            tokenEmoji(el, 'safe');
          }
          break;
        }
        case 'capture': {
          const el = tokens.get(e.victim, e.tokenId);
          if (!el) break;
          const from = tokenCell(e.victim, e.from, e.tokenId, geo);
          play(e.friendly ? 'friendlyFire' : 'capture');
          vibrate([30, 50, 30]);
          burst(from, e.color);
          // The blow: a ring in the capturer's colour and a jolt through the board.
          shockwave(from, e.color);
          jolt(3);
          if (e.friendly) {
            // Team-up: eating your own teammate. Allowed, but nobody is proud of it.
            callout('Friendly fire!', 'Stabbed in the back!');
          } else {
            // The capturer savours its meal while the victim reacts on its way home.
            if (lastMover) tokenEmoji(lastMover, 'yum');
            setTimeout(() => play('slurp'), 260);
          }
          tokenEmoji(el, 'ouch');
          // A cloaked token (power ups) shows itself as it is caught; a golden one goes to its start square.
          el.classList.remove('unseen');
          const to = e.to ?? BASE;
          await slide(el, from, tokenCell(e.victim, to, e.tokenId, geo), 560, { knocked: true });
          work.tokens[e.victim][e.tokenId] = to;
          if (work.powers?.[e.victim]) work.powers[e.victim]![e.tokenId] = null;
          // The capturer's moustache grows a level (shrinks one for friendly fire); the captured
          // token goes home clean-shaven.
          work.kills ??= {};
          (work.kills[e.victim] ??= [0, 0, 0, 0])[e.tokenId] = 0;
          if (lastMove) {
            const k = (work.kills[lastMove.color] ??= [0, 0, 0, 0]);
            k[lastMove.tokenId] = e.friendly ? Math.max(0, moustacheLevel(k[lastMove.tokenId]) - 1) : k[lastMove.tokenId] + 1;
          }
          tokens.sync(work, new Set(), null);
          // The game's first capture: everyone gets the "first blood" banner.
          if (e.firstBlood) await firstBloodBanner(e.color, e.victim);
          break;
        }
        case 'home': {
          const at = tokenCell(e.color, geo.home, e.tokenId, geo);
          play('home');
          if (e.color === me) vibrate([15, 30, 45]);
          burst(at, e.color);
          burst(at, 'gold');
          shockwave(at, e.color);
          // It made it: the token swells with pride for a moment.
          const arrived = tokens.get(e.color, e.tokenId);
          if (arrived && !reducedMotion()) {
            arrived.querySelector<HTMLElement>('.tok-squash')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.45)', offset: 0.35 }, { transform: 'scale(0.94)', offset: 0.75 }, { transform: 'scale(1)' }], { duration: atTempo(420), easing: 'ease-out' });
          }
          // The first time one of mine gets home, say it can go again.
          if (e.color === me && !storage.get(KEYS.wildcardTip)) {
            storage.set(KEYS.wildcardTip, '1');
            toast('Tip: hold your tokens at home to send one back for a wildcard entry 🃏', 'info', 4500);
          }
          break;
        }
        case 'rank':
          toast(work.teams ? `${seatName(e.color)} has all 4 home 🏠` : `${seatName(e.color)} finished ${MEDALS[e.rank - 1]}`, 'success');
          break;
        case 'noMoves':
          if (e.color === me) toast('No moves possible');
          await sleep(650);
          break;
        case 'bonus':
          play('bonus');
          callout('Bonus roll!', 'roll again');
          await sleep(500);
          break;
        case 'surrender': {
          // Their tokens head back to base, then a white flag goes up over it.
          toast(e.color === me ? 'You surrendered 🏳️' : `${seatName(e.color)} surrendered 🏳️`);
          renderTargets([]);
          const slides = e.from.map((p, id) => {
            const el = tokens.get(e.color, id);
            if (!el || p === geo.home || p === BASE) return undefined;
            return slide(el, tokenCell(e.color, p, id, geo), tokenCell(e.color, BASE, id, geo), 700);
          });
          await Promise.all(slides);
          // Back in base, clean-shaven.
          const shaved = work.kills?.[e.color];
          work.tokens[e.color] = work.tokens[e.color].map((p, i) => {
            if (p === geo.home) return p;
            if (shaved) shaved[i] = 0;
            return BASE;
          });
          work.surrendered = [...(work.surrendered ?? []), e.color];
          tokens.sync(work, new Set(), null);
          renderFlags(work);
          await sleep(SURRENDER_MS - 700);
          break;
        }
        case 'respawn':
          await wildcardEntry(work, e.color, e.tokenIds, e.unranked);
          break;
        case 'power':
          await powerPickup(work, e);
          break;
        case 'shield': {
          // The shield takes the hit: a blue flash and the badge goes.
          const cell = tokenCell(e.victim, work.tokens[e.victim][e.tokenId], e.tokenId, geo);
          play('shieldBreak');
          vibrate([20, 30, 20]);
          burst(cell, 'shield');
          callout('🛡️ Shield!', e.victim === me ? 'Your token survived' : `${seatName(e.victim)}'s token survived`, { ms: 2400 });
          if (work.powers?.[e.victim]) work.powers[e.victim]![e.tokenId] = null;
          tokens.sync(work, new Set(), null);
          await sleep(SHIELD_BREAK_MS);
          break;
        }
        case 'ghost':
          // Someone's cloaked token moved where we can't see: just the whoosh.
          play('ghost');
          await sleep(GHOST_MS);
          break;
        case 'orb':
          (work.orbs ??= []).push({ square: e.square, power: e.power });
          renderOrbs(orbs, work);
          play('orb');
          await sleep(ORB_SPAWN_MS);
          break;
        case 'turn':
          if (e.color === me) {
            play('turn');
            vibrate(35);
          }
          break;
        case 'gameOver':
          play(me && winnersOf({ teams: work.teams, ranks: e.ranks }).includes(me) ? 'win' : 'home');
          break;
      }
    }
  }

  /**
   * Power ups: a token takes the orb it landed on. The orb swells and flies into it, the badge
   * appears, and everyone is told what it got (a cloak only shows the owner and teammate where).
   */
  async function powerPickup(work: GameState, e: Extract<GameEvent, { type: 'power' }>): Promise<void> {
    const me = mySeat()?.color;
    const orb = orbs.querySelector<HTMLElement>(`.orb[data-square="${e.square}"]`);
    play('powerUp');
    if (e.color === me) vibrate([20, 40, 60]);
    if (orb && !reducedMotion()) await orb.animate([{ transform: 'translate(-50%, -50%) scale(1)' }, { transform: 'translate(-50%, -50%) scale(1.8)', opacity: 0 }], { duration: 420, easing: 'ease-in' }).finished.catch(() => {});
    work.orbs = (work.orbs ?? []).filter((o) => o.square !== e.square);
    renderOrbs(orbs, work);
    ((work.powers ??= {})[e.color] ??= [null, null, null, null])[e.tokenId] = e.power;
    // An opponent's token that put on the cloak vanishes from our board.
    if (e.power === 'cloak' && !seesCloaked(work, me ?? null, e.color)) work.tokens[e.color][e.tokenId] = HIDDEN;
    tokens.sync(work, new Set(), null);
    burst(geo.track[e.square], 'gold');
    const info = POWER_INFO[e.power];
    callout(`${info.icon} ${info.name}`, e.color === me ? `Your token ${info.what}` : info.theirs(seatName(e.color)), { ms: 4000 });
    await sleep(POWER_PICKUP_MS - 420);
  }

  // ---------- rendering ----------

  function seatName(color: Color): string {
    return gs?.seats.find((s) => s.color === color)?.username ?? COLOR_NAME[color];
  }

  function setDiceColor(color: Color): void {
    dice.el.dataset.color = color;
  }

  /**
   * A white flag waving over the base of each player who surrendered; their tokens in base are
   * greyed out. Only touched when the set of flags changes.
   */
  const flagLayer = $(root, '#flags');
  function renderFlags(s: GameState): void {
    const out = s.surrendered ?? [];
    for (const c of geo.colors) board.classList.toggle(`out-${c}`, out.includes(c));
    const key = out.join(',');
    if (flagLayer.dataset.key === key) return;
    flagLayer.dataset.key = key;
    flagLayer.innerHTML = out
      .map((c) => {
        const slots = [0, 1, 2, 3].map((i) => tokenCell(c, BASE, i, geo));
        const x = slots.reduce((a, p) => a + p[0], 0) / 4;
        const y = slots.reduce((a, p) => a + p[1], 0) / 4;
        return `<div class="surrender-flag f-${c}" style="left:${((x + 0.5) / geo.w) * 100}%;top:${((y + 0.5) / geo.h) * 100}%" role="img" aria-label="${esc(seatName(c))} surrendered">${whiteFlag()}</div>`;
      })
      .join('');
  }

  function renderAll(): void {
    if (!gs) return;
    renderFlags(gs);
    renderOrbs(orbs, gs);
    renderChips();
    renderControls(true);
    renderHolds();
    wildcard?.refresh();
    if (gs.turn.phase === 'rolling') {
      dice.idle();
      baseDice.idle();
    }
    announceTeams();
    announceRules();
  }

  /** Power ups and the golden token: once per game, at the start, what is different. */
  const rulesTold = new Set<string>();
  function announceRules(): void {
    if (!gs || gs.finished || rulesTold.has(gs.id) || (!gs.powerUps && !gs.golden)) return;
    rulesTold.add(gs.id);
    // Only at the start of a game (not when coming back to one halfway through).
    if (gs.version > 3) return;
    const parts = [gs.powerUps ? '⚡ Power ups: land on a power-up on a star to get its power' : '', gs.golden ? `${GOLDEN_INFO.icon} Your crowned token leaves base on any roll` : ''].filter(Boolean);
    toast(parts.join(' · '), 'info', 8000);
  }

  /** Team-up: once per game, who plays with whom. */
  function announceTeams(): void {
    const me = mySeat()?.color;
    if (!gs?.teams || !me || gs.finished || announced.has(gs.id)) return;
    announced.add(gs.id);
    const them = gs.seats.filter((x) => x.color !== me && x.color !== TEAMMATE[me]).map((x) => esc(x.username));
    toast(`Team-up: you & ${seatName(TEAMMATE[me]!)} vs ${them.join(' & ')}`, 'info', 4000);
  }

  /**
   * A wildcard entry, on every phone: a hazard-striped banner slams across the board, each token
   * rises from home, spins and flies to its base, and lands with a thud that shakes the board.
   */
  async function wildcardEntry(work: GameState, color: Color, ids: number[], unranked?: number): Promise<void> {
    const me = mySeat()?.color;
    renderTargets([]);
    const banner = el(`
      <div class="wildcard-banner w-${color}" role="status" style="--wc-ms:${atTempo(WILDCARD_MS)}ms">
        <b>Wildcard entry</b>
        <small><span class="fb-name n-${color}">${color === me ? 'You' : esc(seatName(color))}</span> ${color === me ? 'are back for more!' : 'is back for more · beware!'}</small>
      </div>`);
    fx.appendChild(banner);
    setTimeout(() => banner.remove(), atTempo(WILDCARD_MS));
    play('wildcard');
    vibrate([40, 60, 40, 60, 160]);
    if (unranked) toast(`${color === me ? 'You' : seatName(color)} gave up ${MEDALS[unranked - 1]} for a wildcard entry!`);
    await sleep(450);
    const at = placements(work);
    await Promise.all(
      ids.map(async (id, i) => {
        await sleep(i * WILDCARD_STAGGER_MS);
        const token = tokens.get(color, id);
        if (!token) return;
        const p = at.get(`${color}:${id}`);
        const base = tokenCell(color, BASE, id, geo);
        token.classList.add('wildcard-glow');
        await fly(token, p ? [p.x, p.y] : tokenCell(color, geo.home, id, geo), base, 1500);
        token.classList.remove('wildcard-glow');
        play('land');
        shockwave(base, color);
        jolt(5);
      }),
    );
    for (const id of ids) {
      work.tokens[color][id] = BASE;
      (work.extraLaps ??= {})[color] ??= [0, 0, 0, 0];
      work.extraLaps[color]![id] = 1;
    }
    work.ranks = work.ranks.filter((c) => c !== color || !unranked);
    tokens.sync(work, new Set(), null);
    basePulse(color);
    await sleep(450);
  }

  /** A short jolt through the whole board, `px` deep. */
  function jolt(px: number): void {
    if (reducedMotion()) return;
    board.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${px}px)` }, { transform: `translateY(${-px * 0.6}px)` }, { transform: 'translateY(0)' }], { duration: 260 });
  }

  function shockwave(cell: readonly [number, number], color: Color): void {
    const w = el(`<div class="shockwave t-${color}" style="left:${((cell[0] + 0.5) / geo.w) * 100}%;top:${((cell[1] + 0.5) / geo.h) * 100}%"></div>`);
    fx.appendChild(w);
    setTimeout(() => w.remove(), 800);
  }

  /** The base the wildcard tokens landed in glows once: here comes trouble. */
  function basePulse(color: Color): void {
    const slots = [0, 1, 2, 3].map((i) => tokenCell(color, BASE, i, geo));
    const x = slots.reduce((a, p) => a + p[0], 0) / 4;
    const y = slots.reduce((a, p) => a + p[1], 0) / 4;
    const p = el(`<div class="base-pulse t-${color}" style="left:${((x + 0.5) / geo.w) * 100}%;top:${((y + 0.5) / geo.h) * 100}%"></div>`);
    fx.appendChild(p);
    setTimeout(() => p.remove(), 1200);
  }

  function renderChips(): void {
    for (const chip of root.querySelectorAll<HTMLElement>('.pchip')) {
      const color = chip.dataset.color as Color;
      const seat = gs!.seats.find((s) => s.color === color);
      if (!seat) {
        chip.className = 'pchip pchip-empty';
        setHtml(chip, '');
        continue;
      }
      const rank = gs!.ranks.indexOf(color);
      const active = !gs!.finished && current().color === color;
      const homeCount = gs!.tokens[color].filter((p) => p === geo.home).length;
      const timed = active && gs!.turn.deadline > 0;
      chip.className = `pchip p-${color}${active ? ' active' : ''}${timed ? ' timed' : ''}${seat.connected ? '' : ' offline'}`;
      // Tap and hold on another player's card: their volume, for us only (volumeBubble.ts).
      if (seat.controller === 'human' && canAdjust(seat.userId)) {
        chip.classList.add('holdable');
        chip.tabIndex = 0;
        chip.setAttribute('role', 'button');
        chip.setAttribute('aria-haspopup', 'true');
        // The card keeps reading as its own content (name, homes, ping, turn); the hint is only a description.
        chip.setAttribute('aria-describedby', `pvh-${color}`);
      } else {
        for (const a of ['tabindex', 'role', 'aria-haspopup', 'aria-describedby']) chip.removeAttribute(a);
      }
      // Built once; afterwards only the parts that changed are touched, since pings and voice
      // changes redraw the chips every few seconds.
      setHtml(
        chip,
        '<span class="pchip-icon"><span class="pchip-dot"></span><span class="pchip-mate" hidden></span><span class="pchip-ping"></span></span>' +
          '<span class="pchip-text"><span class="pchip-name"><span class="pn"></span><span class="pchip-sig"></span></span><span class="pchip-sub"></span></span>' +
          '<span class="pchip-timer"><i></i></span>' +
          `<span class="sr-only" id="pvh-${color}" aria-hidden="true"></span>`,
      );
      $(chip, '.sr-only').textContent = chip.classList.contains('holdable') ? `Voice volume ${volumeText(volumeOf(seat.userId))}. Hold or press Enter to change it, for you only.` : '';
      const dot = $(chip, '.pchip-dot');
      setHtml(dot, seat.controller !== 'human' ? '🤖' : esc(avatarFace(seat.avatar, seat.username)));
      dot.classList.toggle('has-avatar', seat.controller === 'human' && Boolean(seat.avatar));
      // Talking rings (talkUi.ts) for anyone in the voice chat.
      if (seat.userId !== null && seat.controller !== 'bot') dot.dataset.talk = String(seat.userId);
      else delete dot.dataset.talk;
      setHtml($(chip, '.pchip-ping'), pingText(seat.userId));
      // Team-up: a small dot in the partner's colour on the avatar.
      const mate = $(chip, '.pchip-mate');
      mate.hidden = !gs!.teams;
      if (gs!.teams) {
        mate.className = `pchip-mate m-${TEAMMATE[color]}`;
        mate.title = `Teammate: ${seatName(TEAMMATE[color]!)}`;
      }
      // Name and mic badge apart from the signal bars, which change with every ping.
      setHtml($(chip, '.pn'), `<span class="pn-name">${esc(seat.username)}</span>${seat.userId === myId ? ' <em>you</em>' : ''}${voiceBadge(seat.userId)}`);
      setHtml($(chip, '.pchip-sig'), signalBars(seat.userId));
      setHtml($(chip, '.pchip-sub'), chipStatus(seat, rank, homeCount));
      // The timer bar restarts only for a new deadline, not on every redraw.
      const bar = $(chip, '.pchip-timer i');
      const timerKey = timed ? String(gs!.turn.deadline) : '';
      if (bar.dataset.deadline !== timerKey) {
        bar.dataset.deadline = timerKey;
        bar.getAnimations().forEach((a) => a.cancel());
        if (timed) {
          const total = Math.max(1, (gs!.turn.deadline - gs!.serverNow) || 1);
          // By the server's clock as measured when its messages arrived (clock.ts): this state may
          // have waited behind an animation, or in the store while another screen was showing.
          const remaining = Math.max(0, gs!.turn.deadline - serverTime());
          bar.animate([{ transform: `scaleX(${Math.min(1, remaining / total)})` }, { transform: 'scaleX(0)' }], { duration: remaining, fill: 'forwards' });
          // Running out: the bar blinks for the last stretch (5 s of a long turn, less of a short one).
          const urgent = Math.min(5000, total * 0.3);
          if (!reducedMotion() && remaining > 0) {
            bar.animate([{ opacity: 1 }, { opacity: 0.3 }, { opacity: 1 }], { duration: 500, iterations: Math.max(1, Math.ceil(Math.min(urgent, remaining) / 500)), delay: Math.max(0, remaining - urgent) });
          }
        }
      }
    }
  }

  // ---------- voice chat (lobby-wide; see voiceUi.ts) ----------

  function voiceMenu(body: HTMLElement, close: () => void): void {
    const section = el(`
      <div class="menu-section">
        <div class="menu-heading">Voice chat</div>
        <div class="menu-row" id="vm-actions"></div>
      </div>`);
    if (voice.enabled && voice.joined && voice.micAvailable) {
      const b = el<HTMLButtonElement>(`<button class="btn btn-small btn-ghost">${voice.muted ? `${ICONS.mic} Unmute myself` : `${ICONS.micOff} Mute myself`}</button>`);
      b.onclick = () => {
        close();
        void voice.setMuted(!voice.muted);
      };
      $(section, '#vm-actions').appendChild(b);
    } else {
      $(section, '#vm-actions').remove();
    }
    section.appendChild(voicePanel().el);
    body.appendChild(section);
  }

  /**
   * The six-streak fire along the floor of the screen, under the queue (left of the dice): soft
   * glowing particles spread across it that rise, sway, shrink and fade, staggered so the fire
   * flickers continuously.
   */
  function fireParticles(count = 24): string {
    let html = '';
    for (let i = 0; i < count; i++) {
      const x = (i + Math.random()) / count; // evenly spread, a little jittered
      const size = Math.round(54 + Math.random() * 40);
      const dx = Math.round((Math.random() - 0.5) * 24);
      const dur = 1.5 + Math.random() * 0.9;
      const delay = -(Math.random() * dur).toFixed(2);
      const rise = (0.7 + Math.random() * 0.5).toFixed(2); // some tongues reach higher
      html += `<i style="--x:${(x * 100).toFixed(1)}%;--s:${size}px;--dx:${dx}px;--t:${dur.toFixed(2)}s;--d:${delay}s;--r:${rise}"></i>`;
    }
    return html;
  }

  function chipStatus(seat: Seat, rank: number, homeCount: number): string {
    if (gs!.surrendered?.includes(seat.color)) return '🏳️ surrendered';
    if (rank >= 0) return gs!.teams ? '✓ all home' : MEDALS[rank];
    if (!seat.connected) return 'offline';
    if (seat.controller === 'human' && seat.timeouts > 0) return `<b class="warn">missed ${seat.timeouts}/${MAX_MISSED_TURNS}</b>`;
    return `${homeCount}/4 home`;
  }

  /**
   * Queued dice, in the current player's colour. On your move the die the next token tap will
   * use is lifted, outlined, glowing and tagged "USE"; dice that can't move anything are greyed.
   */
  let shownQueue: number[] = [];
  function renderQueue(s: GameState, interactive: boolean): void {
    const q = $(root, '#queue');
    const mine = interactive && canMove();
    q.dataset.color = s.seats[s.turn.seat].color;
    q.classList.toggle('mine', mine);
    const legal = mine ? gs!.legalMoves : [];
    const sel = mine ? validSelection(legal) : null;
    // Dice already in the queue keep still; only newly rolled ones pop in.
    const fresh = freshDice(shownQueue, s.turn.queue);
    // The same dice as last time: the chips stay and only what changed about them is touched, so
    // picking another die slides the highlight across instead of redrawing the row.
    const same = q.children.length === s.turn.queue.length && shownQueue.length === s.turn.queue.length && fresh.every((f) => !f);
    shownQueue = [...s.turn.queue];
    if (!same) q.innerHTML = '';
    s.turn.queue.forEach((v, i) => {
      const usable = legal.some((m) => m.dieIndex === i);
      const chip = same ? (q.children[i] as HTMLButtonElement) : el<HTMLButtonElement>(`<button class="qchip${fresh[i] ? '' : ' settled'}">${dieChip(v)}</button>`);
      chip.classList.toggle('selected', sel === i);
      chip.classList.toggle('dim', mine && !usable);
      chip.setAttribute('aria-label', `Die ${v}${sel === i ? ', selected' : ''}`);
      const tag = chip.querySelector('.qtag');
      if (sel === i && !tag) chip.insertAdjacentHTML('beforeend', '<span class="qtag">USE</span>');
      else if (sel !== i) tag?.remove();
      chip.disabled = !mine || !usable;
      chip.onclick = () => {
        if (selectedDie === i) return;
        selectedDie = i;
        play('tap');
        vibrate(6);
        renderControls();
      };
      if (!same) q.appendChild(chip);
    });
  }

  /** Token positions are only touched between animations (force) or when nothing is animating. */
  function renderControls(force = false): void {
    if (!gs) return;
    const seat = current();
    const me = mySeat();
    setDiceColor(seat.color);
    dice.el.classList.toggle('can-roll', canRoll());
    dice.el.disabled = !canRoll();
    if (!animating || force) showDiceFor(!gs.finished && gs.turn.phase === 'rolling' ? seat.color : null);

    let tappable = new Set<string>();
    // The glowing tokens that are the teammate's (turn sharing): they glow differently from your own.
    let mates = new Set<string>();
    if (canMove()) {
      selectedDie = validSelection(gs.legalMoves);
      const values = new Set(gs.turn.queue);
      const moves = values.size > 1 ? gs.legalMoves.filter((m) => m.dieIndex === selectedDie) : gs.legalMoves;
      tappable = new Set(moves.map((m) => `${ownerOf(m)}:${m.tokenId}`));
      mates = new Set([...tappable].filter((k) => !k.startsWith(`${seat.color}:`)));
      if (!animating || force) renderTargets(moves);
    } else if (!animating || force) {
      renderTargets([]);
    }
    if (!animating || force) {
      tokens.sync(gs, tappable, seat.color, mates);
      renderOrbs(orbs, gs);
      renderQueue(gs, true);
      setFlame(gs.turn.phase === 'rolling' ? gs.turn.sixes : 0);
    }

    const banner = $(root, '#banner');
    banner.className = `turn-banner b-${seat.color}${isMyTurn() ? ' tb-mine' : ''}`;
    setHtml(banner, gs.finished ? 'Game over' : `<span class="dot"></span><span class="tb-text">${isMyTurn() ? 'Your turn' : `${esc(seat.username)}'s turn`}</span>`);
    // The turn passed on: the banner pops, so a glance at the top of the screen catches it.
    const turnKey = gs.finished ? 'over' : seat.color;
    if (banner.dataset.turn !== turnKey) {
      const first = banner.dataset.turn === undefined;
      banner.dataset.turn = turnKey;
      if (!first && !reducedMotion()) banner.animate([{ transform: 'scale(0.9)', opacity: 0.5 }, { transform: 'scale(1.07)', opacity: 1, offset: 0.55 }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
    }

    let hint = '';
    if (gs.finished) hint = 'Game over';
    else if (awaitingAck) hint = '…';
    else if (gs.turn.auto && isMyTurn()) hint = "Time's up — playing your turn for you. Tap to take over.";
    else if (gs.turn.auto) hint = `Time's up for ${esc(seat.username)} — auto-playing…`;
    else if (isMyTurn() && gs.turn.phase === 'rolling') hint = gs.turn.sixes > 0 ? `Rolled ${gs.turn.sixes === 1 ? 'a 6' : 'two 6s'}! Roll again` : 'Tap the dice to roll';
    else if (isMyTurn()) hint = new Set(gs.turn.queue).size > 1 ? 'Moving with the highlighted die · tap another die to switch' : gs.share ? "Tap a glowing token, yours or your teammate's" : 'Tap a glowing token';
    else if (gs.botBattle) hint = `🤖 Bot battle at full speed · ${esc(seat.username)} to play`;
    else hint = seat.controller === 'human' ? `Waiting for ${esc(seat.username)}…` : `${esc(seat.username)} (bot) is playing…`;
    // Watching from the side (or after giving up): say so, since nothing on the board is yours to tap.
    if (!me && !gs.finished) hint = `<span class="watch-tag">👀 Watching</span> ${hint}`;
    else if (me && !gs.finished && gs.surrendered?.includes(me.color)) hint = `<span class="watch-tag">🏳️ You surrendered</span> ${hint}`;
    setHtml($(root, '#hint'), hint);

    // The take-back button sits where the hint goes, so the dock never grows a row.
    const takeback = Boolean(me && me.controller === 'takeover' && !gs.finished);
    $(root, '#takeback').hidden = !takeback;
    $(root, '#hint').hidden = takeback;
  }

  /** A red strip slams across the board: FIRST BLOOD, and who captured whom. */
  async function firstBloodBanner(killer: Color, victim: Color): Promise<void> {
    const name = (c: Color) => `<span class="fb-name n-${c}">${c === mySeat()?.color ? 'You' : esc(seatName(c))}</span>`;
    const banner = el(`
      <div class="kill-banner" role="status" style="--fb-ms:${atTempo(FIRST_BLOOD_MS)}ms">
        <b>First blood</b>
        <small>${name(killer)} <span class="fb-arrow">⚔</span> ${name(victim)}</small>
      </div>`);
    fx.appendChild(banner);
    play('firstBlood');
    vibrate([60, 40, 120]);
    await sleep(FIRST_BLOOD_MS);
    banner.remove();
  }

  /**
   * A banner over the board. `ms`: how long it stays (longer for the power ups, whose line says what
   * the power does; it wraps to fit the board instead of running off the screen).
   */
  function callout(title: string, sub: string, opts: { ms?: number } = {}): void {
    const ms = opts.ms ?? 1300;
    const long = ms > 1300;
    const c = el(`<div class="callout${long ? ' callout-long' : ''}" style="--callout-ms:${ms}ms"><b>${esc(title)}</b><small>${esc(sub)}</small></div>`);
    fx.querySelectorAll('.callout-long').forEach((x) => x.remove());
    fx.appendChild(c);
    setTimeout(() => c.remove(), ms);
  }

  /**
   * The token briefly becomes an emoji, then fades back into itself: one of several reactions
   * on a star ('safe'), after a capture ('yum') and while being sent home ('ouch'), picked at
   * random but never the same one twice in a row.
   */
  const lastReaction: Partial<Record<ReactionKind, string>> = {};
  function tokenEmoji(token: HTMLElement, kind: ReactionKind): void {
    const r = pickReaction(kind, lastReaction[kind]);
    lastReaction[kind] = r.anim;
    token.querySelector('.tok-emoji')?.remove();
    const face = el(`<span class="tok-emoji r-${r.anim}" aria-hidden="true">${r.face}</span>`);
    token.appendChild(face);
    token.classList.add('shows-emoji');
    setTimeout(() => {
      face.remove();
      if (!token.querySelector('.tok-emoji')) token.classList.remove('shows-emoji');
    }, REACTION_MS);
  }

  /**
   * A token that an opponent has just got within one roll of (see threats.ts) looks over its
   * shoulder and runs: once, when the danger starts, not for as long as it lasts. After a
   * resync (reconnect, catching up) we only take note, without animating.
   */
  let warned = new Set<string>();
  function warnThreatened(animate: boolean): void {
    const now = threatenedTokens(gs!);
    if (animate) {
      for (const key of now) {
        if (warned.has(key)) continue;
        const [color, id] = key.split(':') as [Color, string];
        const show = () => {
          const token = tokens.get(color, Number(id));
          if (token && !destroyed && threatenedTokens(gs!).has(key)) tokenEmoji(token, 'flee');
        };
        // Let a reaction already playing (star, capture) finish first.
        if (tokens.get(color, Number(id))?.classList.contains('shows-emoji')) setTimeout(show, REACTION_MS);
        else show();
      }
    }
    warned = now;
  }

  /**
   * Where each glowing token would land with the selected die. A token at its home turn gets a
   * branching path: a gold trail into the home stretch and a blue one round the board again.
   */
  function renderTargets(moves: LegalMove[]): void {
    let html = '';
    const seen = new Set<string>();
    const at = (c: readonly [number, number]) => `left:${((c[0] + 0.5) / geo.w) * 100}%;top:${((c[1] + 0.5) / geo.h) * 100}%`;
    for (const m of mySeat() ? moves : []) {
      const color = ownerOf(m);
      // More than one way with this die: home or round again, or (power ups) a vampire's raid or the track.
      const branches = moves.filter((o) => o.tokenId === m.tokenId && o.dieIndex === m.dieIndex && ownerOf(o) === color).length > 1;
      const way = m.back ? 'back' : m.raid ? 'raid' : m.lap ? 'round' : m.to > geo.last && m.to <= geo.home ? 'home' : 'track';
      if (branches) {
        const trail = (m.back ? backPathCells(color, m.from, m.to, m.tokenId, geo) : pathCells(color, m.from, m.to, m.tokenId, geo, m.raid)).slice(0, -1);
        html += trail.map((c) => `<div class="trail ${way}" style="${at(c)}"></div>`).join('');
      }
      const [x, y] = tokenCell(color, m.to, m.tokenId, geo);
      // Home markers are one per colour: the partner's sits in the partner's own home, not on top of yours.
      const key = m.to === geo.home ? `home:${color}` : `${x},${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const label = m.back
        ? `Float back ${m.from - m.to} squares`
        : m.raid
          ? `Raid ${seatName(m.raid)}'s home column`
          : m.lap
            ? 'Go round again'
            : m.to > geo.last && m.to <= geo.home
              ? 'Head home'
              : moves.some((o) => o.back && o.tokenId === m.tokenId && o.dieIndex === m.dieIndex && ownerOf(o) === color)
                ? 'Move forward'
                : 'Stay on the track';
      const pick = branches
        ? ` data-die="${m.dieIndex}" data-token="${m.tokenId}" data-color="${color}" data-lap="${m.lap ? 1 : 0}"${m.raid ? ` data-raid="${m.raid}"` : ''}${m.back ? ' data-back="1"' : ''} role="button" aria-label="${esc(label)}"`
        : '';
      const mark = branches && m.back ? `<span>${POWER_INFO.astronaut.icon}</span>` : branches && m.raid ? '<span>🧛</span>' : branches && m.lap ? '<span>↻</span>' : '';
      html += `<div class="target t-${color}${color !== mySeat()!.color ? ' mate' : ''}${branches ? ` ${way}` : ''}" style="${at([x, y])}"${pick}>${mark}</div>`;
    }
    // Unchanged markers keep pulsing instead of restarting on every redraw.
    setHtml(targets, html);
  }

  /** A token with captures lands heavily: the board shakes from 1 kill, and dust flies from 2. */
  function heavyLanding(cell: readonly [number, number], kills: number): void {
    const k = moustacheLevel(kills);
    if (!k || reducedMotion()) return;
    const amp = 1.8 + 0.9 * k;
    board.animate(
      [{ transform: 'translateY(0)' }, { transform: `translateY(${amp}px)` }, { transform: `translateY(${-amp * 0.5}px)` }, { transform: `translateY(${amp * 0.2}px)` }, { transform: 'translateY(0)' }],
      { duration: 200 + 35 * k },
    );
    if (k < 2) return;
    const left = ((cell[0] + 0.5) / geo.w) * 100;
    const top = ((cell[1] + 0.85) / geo.h) * 100;
    for (const dir of [-1, 1]) {
      for (let i = 0; i < Math.min(3, k - 1); i++) {
        const p = el(`<span class="fx-dust" style="left:${left}%;top:${top}%"></span>`);
        fx.appendChild(p);
        p.animate(
          [
            { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0.9 },
            { transform: `translate(calc(-50% + ${dir * (6 + 5 * i + 2 * k)}px), calc(-50% - ${3 + 4 * i}px)) scale(${1.4 + 0.2 * k})`, opacity: 0 },
          ],
          { duration: 420 + 60 * k, easing: 'cubic-bezier(.2,.7,.3,1)' },
        ).finished.then(() => p.remove());
      }
    }
  }

  function burst(cell: readonly [number, number], color: Color | 'gold' | 'shield'): void {
    const b = el(`<div class="burst t-${color}" style="left:${((cell[0] + 0.5) / geo.w) * 100}%;top:${((cell[1] + 0.5) / geo.h) * 100}%">${'<i></i>'.repeat(8)}</div>`);
    fx.appendChild(b);
    setTimeout(() => b.remove(), 900);
  }

  /** The roll I have set for my next turn in this game, if I am an admin and set one. */
  const forcedNow = (): number | null => (state.isAdmin && gs && state.forcedRoll?.gameId === gs.id ? state.forcedRoll.value : null);

  /** Admin test aid: pick what my next roll will be, 1 to 6 or normal (chance). It is used once and goes back to normal. */
  function openRollPicker(): void {
    if (!state.isAdmin || !gs) return;
    const gameId = gs.id;
    const body = el(`<div class="roll-pick" role="group" aria-label="Next roll"></div>`);
    const m = modal({ title: 'Next roll', body, actions: [{ label: 'Close' }] });
    const choose = async (value: number) => {
      const r = await emit<{ value: number | null }>('game:force', { gameId, value });
      if (!r.ok) return showError(r.error);
      update({ forcedRoll: value ? { gameId, value } : null });
      m.close();
      toast(value ? `Your next roll will be ${value}` : 'Your next roll is chance again', 'info', 1800);
    };
    const current = forcedNow();
    for (const v of [0, 1, 2, 3, 4, 5, 6]) {
      const b = el<HTMLButtonElement>(`<button class="roll-opt${(current ?? 0) === v ? ' on' : ''}" aria-pressed="${(current ?? 0) === v}" aria-label="${v ? `Roll ${v}` : 'Normal (chance)'}">${v ? `${'⚀⚁⚂⚃⚄⚅'[v - 1]}<small> ${v}</small>` : '🎲 Normal'}</button>`);
      b.onclick = () => void choose(v);
      body.appendChild(b);
    }
  }

  function openMenu(): void {
    const body = el(`<div class="menu-list"></div>`);
    const m = modal({ title: 'Game menu', body, actions: [{ label: 'Close' }] });
    const item = (label: string, fn: () => void) => {
      const b = el<HTMLButtonElement>(`<button class="menu-item">${label}</button>`);
      b.onclick = () => {
        m.close();
        fn();
      };
      body.appendChild(b);
    };
    if (state.lobby) voiceMenu(body, m.close);
    if (canFullscreen() && !isFullscreen()) item('⛶ Fullscreen', () => void enterFullscreen());
    item('🏠 Back to home (game keeps running)', () => go('home'));
    // The host can ask everyone playing to abandon the game.
    if (state.lobby?.hostId === state.user?.id && !gs!.finished && !state.abandonVote) {
      item('🗳️ Vote to abandon the game', async () => {
        const players = gs!.seats.filter((s) => s.userId !== null).length;
        const ask = players > 1 ? `Everyone playing is asked. If all ${players} say yes, the game` : 'You are the only person playing, so the game';
        if (!(await confirmDialog('Abandon the game?', `${ask} stops with no winner, nobody's stats change, and it isn't kept in the match history.`, '🗳️ Start the vote'))) return;
        const r = await emit('game:abandonVote', { gameId: gs!.id });
        if (!r.ok) showError(r.error);
      });
    }
    if (!mySeat()) {
      item('🚪 Stop watching (leave the lobby)', async () => {
        markLeaving();
        const r = await emit('lobby:leave', {});
        if (!r.ok) showError(r.error);
        update({ game: null });
        go('home');
      });
    } else if (!gs!.finished) {
      const mine = mySeat()!;
      // A test aid for admins only: nobody else's menu has it, and nobody else is told it was used.
      if (state.isAdmin) item(`🎲 Next roll: ${forcedNow() ?? 'normal'}`, () => openRollPicker());
      const spare = respawnable(gs!, mine.color).length;
      if (spare) item(`🃏 Wildcard entry (${spare} at home)`, () => openWildcard());
      if (!gs!.surrendered?.includes(mine.color) && !gs!.ranks.includes(mine.color)) {
        item('🏳️ Surrender', async () => {
          const others = gs!.seats.filter((s) => s.color !== mine.color && !gs!.ranks.includes(s.color) && !gs!.surrendered?.includes(s.color)).length;
          const foes = gs!.seats.filter((s) => s.color !== mine.color && s.color !== TEAMMATE[mine.color]).map((s) => s.username);
          const what = gs!.teams
            ? `Your team concedes: the match ends now and ${foes.join(' & ')} win.`
            : others <= 1
              ? 'The match ends now and the others win.'
              : 'You finish below everyone still playing, your tokens go back to base, and you can watch the rest.';
          if (!(await confirmDialog('Surrender?', what, '🏳️ Surrender', true))) return;
          const r = await emit('game:surrender', { gameId: gs!.id, actionId: uuid() });
          if (!r.ok) showError(r.error);
        });
      }
      item('🚪 Leave game for good', async () => {
        if (!(await confirmDialog('Leave the game?', 'A bot will play your seat until the end. You cannot come back to this game.', 'Leave', true))) return;
        markLeaving();
        const r = await emit('lobby:leave', {});
        if (!r.ok) showError(r.error);
        update({ game: null });
        go('home');
      });
    }
  }

  /**
   * Someone else rolled: a slim update (rollUpdate.ts) applied to the newest state we have.
   * If it doesn't follow on from that, we missed something: fetch the whole state.
   */
  function onRoll(u: RollUpdate): void {
    const base = pending.at(-1)?.state ?? gs;
    const next = base && applyRollUpdate(base, u);
    if (next) onUpdate({ state: next, events: u.events });
    else void resyncGame();
  }

  installMoustacheDefs();
  setGameHandler(onUpdate);
  setRollHandler(onRoll);
  renderAll();
  warnThreatened(false);
  if (gs.finished) queueMicrotask(() => go('results'));

  // Repaint the mic badges and signal bars when the channel, our peer connections or pings change.
  const repaintVoice = () => {
    if (gs && !destroyed) renderChips();
  };
  const offVoice = voice.onChange(repaintVoice);
  /**
   * A vote to abandon the game: a bar under the top for everyone in the game, with who asked, who
   * said yes so far and the time left; Yes and No for a player who hasn't answered.
   */
  const voteBar = $(root, '#vote-bar');
  let voteTick: ReturnType<typeof setInterval> | null = null;
  const paintVote = () => {
    const v = state.abandonVote;
    if (!v || v.gameId !== gs?.id) {
      voteBar.hidden = true;
      if (voteTick) clearInterval(voteTick);
      voteTick = null;
      return;
    }
    const me = state.user?.id;
    const mine = v.voters.find((x) => x.userId === me);
    const yes = v.voters.filter((x) => x.vote === true).length;
    const left = Math.max(0, Math.ceil((v.endsAt - serverTime()) / 1000));
    const who = v.startedBy === me ? 'You want' : `${esc(v.startedByName)} wants`;
    const html = `
      <div class="vote-text"><b>🗳️ ${who} to abandon the game</b><small>No winner, not in the match history · ${yes}/${v.voters.length} yes · ${left}s</small></div>
      <div class="vote-who">${v.voters.map((x) => `<span class="vote-chip ${x.vote === true ? 'yes' : x.vote === false ? 'no' : 'wait'}" title="${esc(x.username)}">${x.vote === true ? '✓' : x.vote === false ? '✗' : '…'} ${esc(x.username)}</span>`).join('')}</div>
      ${mine && mine.vote === null ? '<div class="vote-actions"><button class="btn btn-danger" id="vote-yes">Yes, abandon</button><button class="btn btn-ghost" id="vote-no">No, play on</button></div>' : ''}`;
    if (voteBar.dataset.html !== html) {
      voteBar.dataset.html = html;
      voteBar.innerHTML = html;
      const answer = (yes: boolean) => async () => {
        const r = await emit('game:abandonAnswer', { gameId: v.gameId, yes });
        if (!r.ok) showError(r.error);
      };
      voteBar.querySelector<HTMLButtonElement>('#vote-yes')?.addEventListener('click', answer(true));
      voteBar.querySelector<HTMLButtonElement>('#vote-no')?.addEventListener('click', answer(false));
    }
    if (voteBar.hidden) {
      voteBar.hidden = false;
      if (mine && mine.vote === null) {
        play('tap');
        vibrate([30, 60, 30]);
      }
    }
    voteTick ??= setInterval(paintVote, 1000);
  };
  paintVote();

  const offStore = subscribe((changed) => {
    if (changed.includes('abandonVote')) paintVote();
    if (changed.includes('voice') || changed.includes('net')) repaintVoice();
    if (changed.includes('forcedRoll') || changed.includes('isAdmin')) paintArmed();
  });
  // A small dot on the menu button while a roll is set, so an admin doesn't forget it (nobody else sees it).
  const paintArmed = () => $(root, '#menu').classList.toggle('armed', forcedNow() !== null);
  paintArmed();
  const offVolume = onVolumeChange(repaintVoice);
  const offHold = onHold(root, {
    find: (t) => t.closest<HTMLElement>('.pchip.holdable'),
    open: (chip) => {
      const seat = gs?.seats.find((s) => s.color === chip.dataset.color);
      if (seat && canAdjust(seat.userId)) openVolumeBubble(chip, seat.userId, seat.username, { topLimit: () => ($(root, '.game-top').getBoundingClientRect().bottom || 0) + 4, locate: () => root.querySelector<HTMLElement>(`.pchip[data-color=${chip.dataset.color}]`) });
    },
  });

  return () => {
    destroyed = true;
    chooser?.close();
    closeVolumeBubble();
    offHold();
    offVolume();
    setTempo(1);
    setGameHandler(null);
    setRollHandler(null);
    ro.disconnect();
    offVoice();
    offStore();
    if (voteTick) clearInterval(voteTick);
    offFs();
    offMute();
  };
}

/** A small token with its moustache, for the pickers (stacked tokens, wildcard entry). */
/** A small token for the choice bubble: its colour, moustache, and (power ups, golden token) its power badge and crown. */
function miniToken(color: Color, kills: number, marks: { power?: Power | null; golden?: boolean } = {}): string {
  const power = marks.power ? `<span class="tok-badge" aria-hidden="true">${POWER_INFO[marks.power].icon}</span>` : '';
  const crown = marks.golden ? `<span class="tok-crown" aria-hidden="true">${GOLDEN_INFO.icon}</span>` : '';
  return `<span class="mini-token t-${color}${marks.power ? ` pw-${marks.power}` : ''}${marks.golden ? ' golden' : ''}"><span class="tok-body"></span>${moustacheSvg(moustacheLevel(kills))}${power}${crown}</span>`;
}

/** A white flag on a pole, its cloth rippling (SVG path morph; still for reduced motion). */
function whiteFlag(): string {
  const a = 'M11 9 C20 3,29 15,40 9 C45 6,49 7,53 9 L53 35 C49 33,45 32,40 35 C29 41,20 29,11 35 Z';
  const b = 'M11 9 C20 15,29 3,40 9 C45 12,49 11,53 8 L53 34 C49 37,45 38,40 35 C29 29,20 41,11 35 Z';
  const wave = reducedMotion() ? '' : `<animate attributeName="d" dur="1.3s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" values="${a};${b};${a}"/>`;
  return `<svg viewBox="0 0 60 72" aria-hidden="true">
    <rect x="7" y="5" width="4" height="65" rx="2" fill="#8b5a2b"/>
    <circle cx="9" cy="5" r="4" fill="#f5b400"/>
    <path d="${a}" fill="#fff" stroke="#cbd5e1" stroke-width="1">${wave}</path>
    <path d="${a}" fill="url(#flag-fold)" opacity=".5">${wave.replace('dur="1.3s"', 'dur="1.3s" begin="-0.2s"')}</path>
    <defs><linearGradient id="flag-fold" x1="0" x2="1"><stop offset="0" stop-color="#94a3b8" stop-opacity="0"/><stop offset=".35" stop-color="#94a3b8" stop-opacity=".7"/><stop offset=".6" stop-color="#94a3b8" stop-opacity="0"/><stop offset=".85" stop-color="#94a3b8" stop-opacity=".6"/><stop offset="1" stop-color="#94a3b8" stop-opacity="0"/></linearGradient></defs>
  </svg>`;
}
