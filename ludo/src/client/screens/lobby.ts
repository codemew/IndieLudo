import { BOARD_SIZES, type BoardSize } from '../../shared/board.js';
import { avatarFace } from '../../shared/avatars.js';
import { ROUND_CHOICES } from '../../shared/business.js';
import { BOT_LEVELS, CLOCKS } from '../../shared/chess/duel.js';
import { GAME_INFO, seatsFor, type GameKind } from '../../shared/games.js';
import { DEFAULT_BUSINESS_RULES, DEFAULT_CHESS_RULES, DEFAULT_SNAKES_RULES } from '../../shared/tables.js';
import { CHESS_COLORS, MAX_SPECTATORS, MOVE_SECONDS_MAX, MOVE_SECONDS_MIN, POWERS, TEAMMATE, type Color, type LobbyMember, type PublicLobby } from '../../shared/types.js';
import { gameCards, paintGameArt, screenOf } from '../gameArt.js';
import { openHowToPlay } from '../howToPlay.js';
import { POWER_INFO } from '../powerInfo.js';
import { showError } from '../app.js';
import { emit } from '../net.js';
import { go } from '../router.js';
import { play } from '../sound.js';
import { state, subscribe } from '../store.js';
import { $, COLOR_NAME, confirmDialog, el, esc } from '../ui.js';
import { voice } from '../voice.js';
import { pingText, signalBars } from '../netUi.js';
import { leaveLobby } from '../leaveUi.js';
import { askSwap, cancelSwap } from '../swapUi.js';
import { bindMuteButton, voiceBadge, voicePanel } from '../voiceUi.js';
import { onHold } from '../holdPress.js';
import { onVolumeChange, volumeOf, volumeText } from '../listenVolume.js';
import { canAdjust, closeVolumeBubble, openVolumeBubble } from '../volumeBubble.js';

/**
 * Seats laid out like the board. 4 players: red top-left, green top-right, blue bottom-left,
 * yellow bottom-right. 5 and 6: clockwise round the board, two to a row.
 */
const SEAT_ORDER: Record<BoardSize, Color[]> = {
  4: ['red', 'green', 'blue', 'yellow'],
  5: ['red', 'green', 'yellow', 'blue', 'purple'],
  6: ['red', 'green', 'yellow', 'blue', 'orange', 'purple'],
};

export function lobbyScreen(root: HTMLElement): () => void {
  root.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="back" aria-label="Home (you stay in the lobby)">‹</button>
      <div class="topbar-title">
        <div class="eyebrow">Lobby</div>
        <div class="lobby-name" id="lobby-name"></div>
      </div>
      <button class="icon-btn" id="mute" aria-label="Mute myself"></button>
    </header>
    <section class="lobby-body">
      <div class="lobby-rules">
        <p class="muted center" id="lobby-hint"></p>
        <div class="game-cards" id="game-pick" role="radiogroup" aria-label="Game">${gameCards({ radio: true, small: true })}</div>
        <p class="game-line center"><span class="muted small" id="game-line"></span> <button class="chip" id="how">📖 How to play</button></p>
        <div class="mode-switch" id="mode" data-for="ludo" role="radiogroup" aria-label="Game mode">
          <button class="mode-opt" data-teams="0" role="radio">🎲 Classic</button>
          <button class="mode-opt" data-teams="1" role="radio">🤝 Team-up</button>
        </div>
        <div class="mode-switch size-switch" id="size" role="radiogroup" aria-label="Players">
          ${BOARD_SIZES.map((n) => `<button class="mode-opt size-opt" data-size="${n}" role="radio">${n} players</button>`).join('')}
        </div>
        <label class="rule-check" id="share-rule" hidden>
          <input type="checkbox" id="share" />
          <span class="rule-box" aria-hidden="true"></span>
          <span class="rule-text"><b>Turn sharing</b><small>On your turn, use a roll on your teammate's tokens too</small></span>
        </label>
        <div class="rules-of" data-for="ludo">
        <label class="rule-check" id="powerups-rule">
          <input type="checkbox" id="powerups" />
          <span class="rule-box" aria-hidden="true"></span>
          <span class="rule-text"><b>⚡ Power ups</b><small>Power-ups on the stars: a token that lands on one keeps its power until it's captured or home:
            <span class="rule-powers">${POWERS.map((p) => `<span>${POWER_INFO[p].icon} ${POWER_INFO[p].name}</span>`).join('')}</span></small></span>
        </label>
        <label class="rule-check" id="golden-rule">
          <input type="checkbox" id="golden" />
          <span class="rule-box" aria-hidden="true"></span>
          <span class="rule-text"><b>👑 Golden token</b><small>One token each, picked at random: out of base on any roll, and a capture only sends it back to its start square</small></span>
        </label>
        ${ruleCheck('portals', '🌀 Portals', 'Pairs of portals on the track, in other places each game: land on one and come out of the other')}
        <div class="rule-slider" id="move-time-rule">
          <label for="move-time"><b>⏱ Time to move</b><small>After a roll, to pick which token moves (rolling keeps its own time)</small></label>
          <div class="slider-row">
            <input type="range" id="move-time" min="${MOVE_SECONDS_MIN}" max="${MOVE_SECONDS_MAX}" step="1" list="move-time-marks" aria-valuetext="5 seconds" />
            <output id="move-time-out" for="move-time">5s</output>
          </div>
          <datalist id="move-time-marks">${Array.from({ length: MOVE_SECONDS_MAX - MOVE_SECONDS_MIN + 1 }, (_, i) => `<option value="${MOVE_SECONDS_MIN + i}"></option>`).join('')}</datalist>
          <div class="slider-ticks" aria-hidden="true">${Array.from({ length: MOVE_SECONDS_MAX - MOVE_SECONDS_MIN + 1 }, (_, i) => `<span>${MOVE_SECONDS_MIN + i}</span>`).join('')}</div>
        </div>
        </div>
        <div class="rules-of" data-for="snakes" hidden>
          ${ruleCheck('surprises', '🎁 Surprise boxes', 'Rockets, banana peels, antidotes, swaps and freezes: nobody knows what is inside')}
          ${ruleCheck('bumps', '👊 Bumps', 'Land on someone to knock them back a row')}
          ${ruleCheck('pickDie', '🎲 Pick a die', 'Roll two dice and choose which one to use')}
          ${ruleCheck('freshBoard', '🗺️ New board every game', 'Snakes and ladders in other places each time, instead of the classic board')}
        </div>
        <div class="rules-of" data-for="business" hidden>
          <div class="mode-switch rounds-switch" id="rounds" role="radiogroup" aria-label="Length of the game">
            <span class="switch-cap" aria-hidden="true">Rounds</span>
            ${ROUND_CHOICES.map((n) => `<button class="mode-opt" data-rounds="${n}" role="radio" aria-label="${n ? `${n} rounds, then the richest wins` : 'No limit: the last one standing wins'}">${n || 'No limit'}</button>`).join('')}
          </div>
          ${ruleCheck('auctions', '🔨 Auctions', 'A square its player doesn’t buy goes to the highest bidder')}
          ${ruleCheck('jackpot', '🏖️ Holiday jackpot', 'Taxes and fines pile up for whoever lands on Holiday')}
        </div>
        <div class="rules-of" data-for="chess" hidden>
          <div class="mode-switch clock-switch" id="clock" role="radiogroup" aria-label="Time for each player">
            ${CLOCKS.map((c, i) => `<button class="mode-opt" data-clock="${i}" role="radio" aria-label="${c.minutes} minutes each, ${c.plus} seconds more per move">${c.minutes}+${c.plus}</button>`).join('')}
          </div>
          <p class="muted small center" id="clock-note"></p>
          <div class="mode-switch level-switch" id="bot-level" role="radiogroup" aria-label="How strong the bot plays">
            <span class="switch-cap" aria-hidden="true">🤖</span>
            ${BOT_LEVELS.map((n) => `<button class="mode-opt" data-level="${n}" role="radio" aria-label="The bot plays at ${n}">${n}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="lobby-people">
        <p class="muted small center mode-note" id="mode-note"></p>
        <div class="seat-grid" id="seats"></div>
        <div class="watchers" id="watchers"></div>
        <div class="lobby-voice" id="lobby-voice">
          <div class="menu-heading">🎙 Voice chat</div>
          <p class="muted small">Everyone in the lobby is in it, during matches too. Use the mic button to mute yourself. Can't hear someone? Tap Rejoin.</p>
        </div>
      </div>
    </section>
    <footer class="bottom-bar" id="actions"></footer>`;

  // Home without leaving: the seat (and the voice chat) stay yours, and the home screen's
  // "You're in" card brings you back. Leaving for good is the Leave button below.
  $(root, '#back').onclick = () => go('home');

  const act = async (event: Parameters<typeof emit>[0], payload: object = {}) => {
    play('tap');
    const r = await emit(event, payload);
    if (!r.ok) showError(r.error);
  };

  root.querySelectorAll<HTMLButtonElement>('#mode .mode-opt').forEach((b) => (b.onclick = () => void act('lobby:mode', { teams: b.dataset.teams === '1' })));
  const share = $<HTMLInputElement>(root, '#share');
  share.onchange = () => void act('lobby:share', { share: share.checked });
  const powerUps = $<HTMLInputElement>(root, '#powerups');
  powerUps.onchange = () => void act('lobby:rules', { powerUps: powerUps.checked });
  const golden = $<HTMLInputElement>(root, '#golden');
  golden.onchange = () => void act('lobby:rules', { golden: golden.checked });
  // The move time: the number follows the thumb while dragging; it is sent when let go.
  const moveTime = $<HTMLInputElement>(root, '#move-time');
  const moveOut = $<HTMLOutputElement>(root, '#move-time-out');
  const showMoveTime = (s: number) => {
    moveOut.textContent = `${s}s`;
    moveTime.setAttribute('aria-valuetext', `${s} seconds`);
  };
  let dragging = false;
  moveTime.oninput = () => {
    dragging = true;
    showMoveTime(Number(moveTime.value));
  };
  moveTime.onchange = () => {
    dragging = false;
    void act('lobby:rules', { moveSeconds: Number(moveTime.value) });
  };
  // Which game, and the other games' own rules.
  paintGameArt($(root, '#game-pick'));
  root.querySelectorAll<HTMLButtonElement>('#game-pick .game-card').forEach((b) => (b.onclick = () => void act('lobby:game', { game: b.dataset.game })));
  $(root, '#how').onclick = () => openHowToPlay(state.lobby?.game ?? 'ludo');
  const checks = [...root.querySelectorAll<HTMLInputElement>('input[data-rule]')];
  for (const c of checks) c.onchange = () => void act('lobby:rules', { [c.dataset.rule!]: c.checked });
  root.querySelectorAll<HTMLButtonElement>('#rounds .mode-opt').forEach((b) => (b.onclick = () => void act('lobby:rules', { rounds: Number(b.dataset.rounds) })));
  root.querySelectorAll<HTMLButtonElement>('#clock .mode-opt').forEach((b) => (b.onclick = () => void act('lobby:rules', { clock: Number(b.dataset.clock) })));
  root.querySelectorAll<HTMLButtonElement>('#bot-level .mode-opt').forEach((b) => (b.onclick = () => void act('lobby:rules', { level: Number(b.dataset.level) })));
  root.querySelectorAll<HTMLButtonElement>('.size-opt').forEach((b) => (b.onclick = () => void act('lobby:size', { size: Number(b.dataset.size) })));

  const render = () => {
    const lobby = state.lobby;
    if (!lobby) return;
    if (lobby.status === 'playing') {
      // game:state follows right after and opens the board; only jump now if we already have it.
      if (state.game?.id === lobby.gameId || state.table?.id === lobby.gameId) go(screenOf(lobby.game));
      return;
    }
    const me = state.user!.id;
    const isHost = lobby.hostId === me;
    const mine = lobby.members.find((m) => m.userId === me);
    const watching = !mine;
    $(root, '#lobby-name').textContent = lobby.name;
    $(root, '#lobby-hint').textContent = watching
      ? 'You are watching. Tap Sit here on an open seat to play.'
      : isHost
        ? 'Tap an open seat to move or add a bot, or ⇄ to swap colours with a player.'
        : 'Tap an open seat to move, or ⇄ to swap colours with a player.';

    // Which game: only its own rules are shown.
    const game: GameKind = lobby.game ?? 'ludo';
    root.querySelectorAll<HTMLButtonElement>('#game-pick .game-card').forEach((b) => {
      const on = b.dataset.game === game;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      b.disabled = !isHost;
    });
    $(root, '#game-line').textContent = `${GAME_INFO[game].tagline} · ⏱ ${GAME_INFO[game].minutes}`;
    root.querySelectorAll<HTMLElement>('[data-for]').forEach((x) => (x.hidden = x.dataset.for !== game));
    const rules: Record<string, boolean | number | undefined> = { portals: lobby.portals, ...DEFAULT_SNAKES_RULES, ...lobby.snakes, ...DEFAULT_BUSINESS_RULES, ...lobby.business };
    const chess = { ...DEFAULT_CHESS_RULES, ...lobby.chess };
    const pick = (sel: string, on: (b: HTMLElement) => boolean) =>
      root.querySelectorAll<HTMLButtonElement>(sel).forEach((b) => {
        b.classList.toggle('on', on(b));
        b.setAttribute('aria-checked', String(on(b)));
        b.disabled = !isHost;
      });
    pick('#clock .mode-opt', (b) => Number(b.dataset.clock) === chess.clock);
    pick('#bot-level .mode-opt', (b) => Number(b.dataset.level) === chess.level);
    const time = CLOCKS[chess.clock];
    $(root, '#clock-note').textContent = `${time.name}: ${time.minutes} minutes each, and ${time.plus} seconds more with every move.`;
    // The bot's strength matters only when one sits here.
    $(root, '#bot-level').hidden = !lobby.members.some((m) => m.isBot);
    for (const c of checks) {
      c.checked = Boolean(rules[c.dataset.rule!]);
      c.disabled = !isHost;
    }
    root.querySelectorAll<HTMLButtonElement>('#rounds .mode-opt').forEach((b) => {
      const on = Number(b.dataset.rounds) === (rules.rounds ?? 0);
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      b.disabled = !isHost;
    });

    // Classic or Team-up, and 4, 5 or 6 players: the host picks; everyone sees which.
    const size = lobby.size ?? 4;
    // Chess has two seats, White and Black; teams and board sizes are Ludo's.
    const seatCount = seatsFor(lobby);
    const teams = lobby.teams && game === 'ludo';
    $(root, '#size').hidden = game === 'chess';
    root.querySelectorAll<HTMLButtonElement>('#mode .mode-opt').forEach((b) => {
      const on = (b.dataset.teams === '1') === lobby.teams;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      // Team-up is 2 vs 2, so only on the 4-player board.
      b.disabled = !isHost || (b.dataset.teams === '1' && size !== 4);
    });
    root.querySelectorAll<HTMLButtonElement>('.size-opt').forEach((b) => {
      const n = Number(b.dataset.size);
      const on = n === size;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      b.disabled = !isHost || (!on && lobby.members.length > n);
    });
    // An optional rule of Team-up: the host ticks it, everyone sees it.
    $(root, '#share-rule').hidden = !teams;
    share.checked = Boolean(lobby.share);
    share.disabled = !isHost;
    // The other optional rules work in any mode and on any board.
    powerUps.checked = Boolean(lobby.powerUps);
    powerUps.disabled = !isHost;
    golden.checked = Boolean(lobby.golden);
    golden.disabled = !isHost;
    moveTime.disabled = !isHost;
    if (!dragging) {
      const s = lobby.moveSeconds ?? MOVE_SECONDS_MIN;
      moveTime.value = String(s);
      showMoveTime(s);
    }
    $(root, '#mode-note').hidden = game !== 'ludo';
    $(root, '#mode-note').textContent = lobby.teams
      ? `Team-up: 2 vs 2. Diagonal partners (Red + Yellow vs Green + Blue) win together when both are home. Needs all 4 seats.${lobby.share ? " Turn sharing: a roll can move your teammate's tokens too, and a partner who is home keeps rolling for the other." : ''}`
      : size === 4
        ? 'Classic: everyone for themselves.'
        : `Classic on the ${size}-player board: everyone for themselves. Team-up is for 4 players.`;

    const seats = $(root, '#seats');
    seats.innerHTML = '';
    seats.classList.toggle('seats-many', size > 4);
    for (const color of game === 'chess' ? CHESS_COLORS : SEAT_ORDER[size]) {
      const m = lobby.members.find((x) => x.color === color);
      seats.appendChild(seatCard(color, m, { me, isHost, watching, hostId: lobby.hostId, act, teams, myColor: mine?.color }));
    }
    renderWatchers($(root, '#watchers'), lobby, { me, isHost, act });
    paintLive();
    // Cards animate in on the first paint only, not every time the lobby changes.
    requestAnimationFrame(() => root.classList.add('settled'));

    const actions = $(root, '#actions');
    actions.innerHTML = '';
    const free = seatCount - lobby.members.length;
    const extras = el(`<div class="lobby-extras"></div>`);
    if (mine && lobby.spectators.length < MAX_SPECTATORS) {
      const b = el<HTMLButtonElement>(`<button class="chip" id="spectate">👀 Watch instead</button>`);
      b.onclick = () => act('lobby:spectate');
      extras.appendChild(b);
    }
    const leave = el<HTMLButtonElement>(`<button class="chip chip-danger" id="leave">🚪 Leave lobby</button>`);
    leave.onclick = () => void leaveLobby();
    extras.appendChild(leave);
    if (isHost && free > 0) {
      const b = el<HTMLButtonElement>(`<button class="chip" id="fill-bots">🤖 Fill open seats with bots</button>`);
      b.onclick = () => act('lobby:fillBots');
      extras.appendChild(b);
    }
    if (extras.childElementCount) actions.appendChild(extras);
    if (isHost) {
      const notReady = lobby.members.filter((m) => !m.isBot && m.userId !== me && !m.ready).length;
      const enough = teams ? lobby.members.length === 4 : lobby.members.length >= 2;
      const botBattle = enough && lobby.members.every((m) => m.isBot);
      const btn = el<HTMLButtonElement>(`<button class="btn btn-primary btn-xl" id="start">${botBattle ? '🤖 Start bot battle' : 'Start game'}</button>`);
      btn.disabled = !enough || notReady > 0;
      btn.onclick = () => act('lobby:start');
      const hint = !enough
        ? teams
          ? 'Team-up needs all 4 seats: fill the open ones with bots?'
          : `Need at least 2 ${watching ? 'bots or players' : 'players'} — add a bot?`
        : notReady
          ? `Waiting for ${notReady} player${notReady > 1 ? 's' : ''} to get ready`
          : botBattle
            ? 'Only bots playing: they battle at full speed while you watch.'
            : 'Everyone is ready!';
      actions.appendChild(el(`<p class="action-hint">${hint}</p>`));
      actions.appendChild(btn);
    } else if (watching) {
      actions.appendChild(el(`<p class="action-hint">👀 Watching · the next game starts when the host is ready</p>`));
    } else if (mine) {
      const btn = el<HTMLButtonElement>(`<button class="btn btn-xl ${mine.ready ? 'btn-ghost' : 'btn-primary'}">${mine.ready ? 'Not ready' : "I'm ready"}</button>`);
      btn.onclick = () => act('lobby:ready', { ready: !mine.ready });
      actions.appendChild(el(`<p class="action-hint">${mine.ready ? 'Waiting for the host to start…' : 'Tap ready when you are set'}</p>`));
      actions.appendChild(btn);
    }
  };

  /**
   * Ping, signal bars and mic badges change every few seconds. Update just those spans in place:
   * rebuilding the cards would replay their entrance animation (a visible flicker) and could
   * swallow a tap on a button that gets replaced mid-press.
   */
  const paintLive = () => {
    root.querySelectorAll<HTMLElement>('.seat[data-user], .watcher[data-user]').forEach((card) => {
      const userId = Number(card.dataset.user);
      const vc = card.querySelector('.seat-vc');
      const net = card.querySelector('.seat-net');
      const vcHtml = voiceBadge(userId);
      const netHtml = `${signalBars(userId)}${pingText(userId)}`;
      if (vc && vc.innerHTML !== vcHtml) vc.innerHTML = vcHtml;
      if (net && net.innerHTML !== netHtml) net.innerHTML = netHtml;
      // Tap and hold on someone else's card: their volume, for us only (volumeBubble.ts).
      if (canAdjust(userId)) {
        card.classList.add('holdable');
        card.tabIndex = 0;
        card.setAttribute('role', 'group');
        card.setAttribute('aria-describedby', `vvh-${userId}`);
        let hint = card.querySelector<HTMLElement>('.vol-hint');
        if (!hint) {
          hint = el(`<span class="sr-only vol-hint" id="vvh-${userId}" aria-hidden="true"></span>`);
          card.appendChild(hint);
        }
        hint.textContent = `Voice volume ${volumeText(volumeOf(userId))}. Hold or press Enter to change it, for you only.`;
      } else {
        card.classList.remove('holdable');
        for (const a of ['tabindex', 'role', 'aria-describedby']) card.removeAttribute(a);
        card.querySelector('.vol-hint')?.remove();
      }
    });
  };

  render();
  const offMute = bindMuteButton($<HTMLButtonElement>(root, '#mute'));
  const panel = voicePanel();
  $(root, '#lobby-voice').appendChild(panel.el);
  const offStore = subscribe((changed) => {
    if (changed.includes('lobby') || changed.includes('swapOut')) render();
    else if (changed.includes('voice') || changed.includes('net')) paintLive();
  });
  // Peer connection changes only affect the "connecting" pulse on the badges.
  const offVoice = voice.onChange(paintLive);
  const offVolume = onVolumeChange(paintLive);
  const offHold = onHold(root, {
    find: (t) => t.closest<HTMLElement>('.seat.holdable, .watcher.holdable'),
    open: (card) => {
      const userId = Number(card.dataset.user);
      const name = card.querySelector('.seat-name, .watcher-name')?.firstChild?.textContent?.trim() || 'Player';
      if (canAdjust(userId)) openVolumeBubble(card, userId, name, { locate: () => root.querySelector<HTMLElement>(`.seat[data-user="${userId}"], .watcher[data-user="${userId}"]`) });
    },
  });
  return () => {
    offVolume();
    offHold();
    closeVolumeBubble();
    offMute();
    offStore();
    offVoice();
    panel.destroy();
  };
}

/** An optional rule as a checkbox card; `rule` is its name in lobby:rules. */
function ruleCheck(rule: string, title: string, text: string): string {
  return `<label class="rule-check" id="${rule}-rule"><input type="checkbox" id="${rule}" data-rule="${rule}" /><span class="rule-box" aria-hidden="true"></span><span class="rule-text"><b>${title}</b><small>${text}</small></span></label>`;
}

function seatCard(
  color: Color,
  m: LobbyMember | undefined,
  ctx: { me: number; isHost: boolean; watching: boolean; hostId: number; act: (e: any, p?: object) => Promise<void>; teams: boolean; myColor?: Color },
): HTMLElement {
  if (!m) {
    const card = el(`
      <div class="seat seat-open s-${color}">
        <div class="seat-token"></div>
        <div class="seat-name">${COLOR_NAME[color]} · open</div>
        ${ctx.teams ? `<div class="seat-tags">${teamTag(color)}</div>` : ''}
        <div class="seat-actions"></div>
      </div>`);
    const actions = $(card, '.seat-actions');
    const sit = el<HTMLButtonElement>(`<button class="chip">Sit here</button>`);
    // From a seat that's a move; from the side it's sitting down.
    sit.onclick = () => ctx.act(ctx.watching ? 'lobby:sit' : 'lobby:color', { color });
    actions.appendChild(sit);
    if (ctx.isHost) {
      // In Team-up the host sees whether a bot here plays with them or against them.
      const label = ctx.teams && ctx.myColor ? (TEAMMATE[ctx.myColor] === color ? '＋ Bot teammate' : '＋ Bot opponent') : '＋ Bot';
      const bot = el<HTMLButtonElement>(`<button class="chip">${label}</button>`);
      bot.onclick = () => ctx.act('lobby:addBot', { color });
      actions.appendChild(bot);
    }
    return card;
  }
  const isMe = m.userId === ctx.me;
  const card = el(`
    <div class="seat s-${color} ${isMe ? 'seat-me' : ''} ${m.connected ? '' : 'seat-offline'}"${m.isBot || m.userId === null ? '' : ` data-user="${m.userId}"`}>
      <div class="seat-token${m.avatar && !m.isBot ? ' has-avatar' : ''}"${m.isBot || m.userId === null ? '' : ` data-talk="${m.userId}"`}>${m.isBot ? '🤖' : esc(avatarFace(m.avatar, m.username))}</div>
      <div class="seat-name">${esc(m.username)}${isMe ? ' <span class="you">you</span>' : ''}${m.isBot ? '' : ` <span class="seat-wins" title="${m.wins ?? 0} win${m.wins === 1 ? '' : 's'}">🏆 ${m.wins ?? 0}</span>`}<span class="seat-vc"></span></div>
      ${m.isBot ? '' : `<div class="seat-net"></div>`}
      <div class="seat-tags">
        ${ctx.teams ? teamTag(color) : ''}
        ${m.userId === ctx.hostId ? '<span class="tag">👑 host</span>' : ''}
        ${m.isBot ? '<span class="tag">bot</span>' : m.userId === ctx.hostId ? '' : m.ready ? '<span class="tag tag-ok">✓ ready</span>' : '<span class="tag">not ready</span>'}
        ${!m.isBot && !m.connected ? '<span class="tag tag-warn">offline</span>' : ''}
      </div>
      <div class="seat-actions"></div>
    </div>`);
  if (!isMe && !ctx.watching) {
    // Swap colours: a bot swaps at once; a player is asked.
    const asked = state.swapOut?.to === m.userId && m.userId !== null;
    const swap = el<HTMLButtonElement>(`<button class="chip${asked ? ' chip-wait' : ''}">${asked ? 'Asked · Cancel' : '⇄ Swap'}</button>`);
    swap.onclick = () => void (asked ? cancelSwap() : askSwap(color, m.userId));
    $(card, '.seat-actions').appendChild(swap);
  }
  if (ctx.isHost && !isMe) {
    const b = el<HTMLButtonElement>(`<button class="chip chip-danger">${m.isBot ? 'Remove' : 'Kick'}</button>`);
    b.onclick = async () => {
      if (m.isBot) return ctx.act('lobby:removeBot', { color });
      if (await confirmDialog(`Kick ${m.username}?`, 'They can rejoin with the password.', 'Kick', true)) await ctx.act('lobby:kick', { userId: m.userId });
    };
    $(card, '.seat-actions').appendChild(b);
  }
  return card;
}

/** Team-up: which pair this seat plays in, with both colours. */
function teamTag(color: Color): string {
  const [a, b] = color === 'red' || color === 'yellow' ? (['red', 'yellow'] as const) : (['green', 'blue'] as const);
  return `<span class="tag team-tag"><i class="team-dot d-${a}"></i><i class="team-dot d-${b}"></i>${COLOR_NAME[a]} + ${COLOR_NAME[b]}</span>`;
}

/** The people watching without a seat, with their mic badge and signal like the seats have. */
function renderWatchers(box: HTMLElement, lobby: PublicLobby, ctx: { me: number; isHost: boolean; act: (e: any, p?: object) => Promise<void> }): void {
  box.innerHTML = '';
  if (!lobby.spectators.length) return;
  box.appendChild(el(`<div class="menu-heading">👀 Watching (${lobby.spectators.length}/${MAX_SPECTATORS})</div>`));
  for (const s of lobby.spectators) {
    const isMe = s.userId === ctx.me;
    const row = el(`
      <div class="watcher ${isMe ? 'watcher-me' : ''} ${s.connected ? '' : 'seat-offline'}" data-user="${s.userId}">
        <span class="watcher-dot${s.avatar ? ' has-avatar' : ''}" data-talk="${s.userId}">${esc(avatarFace(s.avatar, s.username))}</span>
        <span class="watcher-name">${esc(s.username)}${isMe ? ' <span class="you">you</span>' : ''}${s.userId === lobby.hostId ? ' <span class="tag">👑 host</span>' : ''}<span class="seat-vc"></span></span>
        <span class="seat-net"></span>
      </div>`);
    if (ctx.isHost && !isMe) {
      const b = el<HTMLButtonElement>(`<button class="chip chip-danger">Kick</button>`);
      b.onclick = async () => {
        if (await confirmDialog(`Kick ${s.username}?`, 'They can rejoin with the password.', 'Kick', true)) await ctx.act('lobby:kick', { userId: s.userId });
      };
      row.appendChild(b);
    }
    box.appendChild(row);
  }
}
