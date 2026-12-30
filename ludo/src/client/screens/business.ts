import type { Cell } from '../../shared/board.js';
import { BOARD_COLS, BOARD_ROWS, CARDS, DEEDS, HOTEL, JAIL, JAIL_FINE, MAX_JAIL_TRIES, SQUARES, START, deedAt, rupees, siblings, squareCell } from '../../shared/businessBoard.js';
import { BOOM_ROUNDS, MAX_OFFERS, boomOf, canBuild, liquid, nextBid, ownedBy, turnColor, type BusinessEvent } from '../../shared/business.js';
import { isOut } from '../../shared/games.js';
import { ARRIVE_MS, BUSINESS_MS as MS, BUSINESS_STEP_MS, ROLL_MS, walkOf } from '../../shared/tables.js';
import type { Color, Seat } from '../../shared/types.js';
import { atTempo, fly, hop, reducedMotion, sleep } from '../board/animate.js';
import { BoardDice } from '../board/boardDice.js';
import { PieceLayer } from '../board/pieces.js';
import { landmarkOf } from '../board/landmarks.js';
import { SightLayer, paintModel, sightHtml, spinSights } from '../board/sights.js';
import { businessBoardSvg, decksHtml, homesSprite, ownStyle, route, townHtml, townSprites } from '../board/town.js';
import { carModel } from '../board/townModels.js';
import { VEHICLES, vehicleModel } from '../board/vehicles.js';
import { pictureOf } from '../board/flatten.js';
import { is3d, onLookChange, theme } from '../look.js';
import { Coach } from '../coach.js';
import { vibrate } from '../haptics.js';
import { play, playStep } from '../sound.js';
import { flyCoins, tableScreen, type Shell, type TableGame } from '../tableShell.js';
import { $, confirmDialog, el, esc, modal, setHtml } from '../ui.js';
import { storyOf } from './businessStory.js';
import { adviceFor, lessonFor } from './businessTips.js';
import { anyTrade, deedHtml, offerSide, openDeeds, openTrade, type PublicBusiness, type Sheet } from './businessSheets.js';

/** Everyone's vehicle as an emoji, for lists. */
const icon = (c: Color): string => VEHICLES[c]?.icon ?? '🚗';
/** Bots are called "Bot Yellow", and their tag is yellow already: the short name leaves room for the others. */
const tagName = (name: string): string => name.replace(/^Bot (?=.)/, '🤖 ');
/** How many lines of what happened are kept for looking back. */
const STORY_LINES = 60;

const WHY: Record<string, string> = { tax: 'Tax', card: 'Card', fine: 'Fine', repairs: 'Repairs', jackpot: 'Holiday jackpot!' };

function makeBusiness(sh: Shell<PublicBusiness>): TableGame<PublicBusiness, BusinessEvent> {
  const { stage, root, acts, hud } = sh;
  const pieces = new PieceLayer($(root, '#tokens'), BOARD_COLS);
  const sights = new SightLayer($(root, '#sights'), stage);
  const dice = new BoardDice($(root, '#props'), { x: 4.5, y: 7.7, size: 1.12 });
  const owners = $(root, '#owners');
  /** What is built where, as it is drawn now, and on the whole board. */
  const homes = new Map<number, number>();
  let grown = -1;
  const panel = el('<div class="bz-panel no-orbit" hidden></div>');
  hud.appendChild(panel);
  let sheet: Sheet | null = null;
  /** The square someone tapped to read its deed. */
  let looking: number | null = null;
  let thrown = false;

  // ---------- the drawing of the board, as one picture ----------

  const drawing = pictureOf($(root, '.town-svg') as unknown as SVGSVGElement, $<HTMLCanvasElement>(root, '.town-pic'));
  let drawn = '';
  const paintBoard = (): void => {
    const [w, h] = [stage.cellPx * BOARD_COLS, stage.cellPx * BOARD_ROWS];
    // Finer than the screen, since the leaning board shows its letters smaller and turned; the finer the screen, the less it takes.
    const dpr = window.devicePixelRatio || 1;
    const fine = dpr * (dpr >= 2.5 ? 1 : dpr >= 1.5 ? 1.2 : 1.5);
    const key = `${w}x${h}@${fine}${theme()}`;
    if (key === drawn) return;
    drawn = key;
    void drawing.paint(w, h, fine);
  };
  stage.onLayout(paintBoard);
  const offLook = onLookChange(paintBoard);
  paintBoard();

  // ---------- the vehicles ----------

  const cars = new Map<Color, { canvas: HTMLCanvasElement; yaw: number }>();
  const paintCar = (c: Color): void => {
    const car = cars.get(c)!;
    const unit = stage.cellPx;
    if (!unit) return;
    const up = is3d() ? 30 : 42;
    const size = is3d() ? { w: unit * 1.4, h: unit * 1.3, unit: unit * 1.04, foot: unit * 0.3 } : { w: unit, h: unit, unit: unit * 0.86, foot: unit * (0.5 - 0.2 * Math.cos((up * Math.PI) / 180)) };
    paintModel(car.canvas, [vehicleModel(c)!], { ...size, up, yaw: car.yaw, sharp: stage.zoomed });
  };
  const paintCars = (): void => cars.forEach((_, c) => paintCar(c));
  /** Turns a vehicle the way it drives, a little towards you, so that you see its side. */
  const steer = (c: Color, from: Cell, to: Cell): void => {
    const car = cars.get(c);
    if (!car) return;
    const yaw = to[0] > from[0] ? 20 : to[0] < from[0] ? 160 : to[1] > from[1] ? 62 : 298;
    if (yaw === car.yaw) return;
    car.yaw = yaw;
    paintCar(c);
  };
  for (const { color, username } of sh.now().seats) {
    const canvas = document.createElement('canvas');
    if (vehicleModel(color)) cars.set(color, { canvas, yaw: 0 });
    pieces.add(color, { label: `${username}'s ${VEHICLES[color]?.name ?? 'piece'}`, canvas, name: tagName(username), mine: color === sh.me() });
    pieces.get(color)!.querySelector('.name-tag')!.classList.add(`p-${color}`);
  }
  /** The two on the ring road lie flat on it: seen from straight above. */
  const paintRing = (): void => {
    const unit = stage.cellPx;
    if (unit) for (const c of root.querySelectorAll<HTMLCanvasElement>('[data-car]')) paintModel(c, [carModel(c.dataset.car!)], { w: unit * 0.6, h: unit * 0.4, unit, foot: unit * 0.2, yaw: 0, up: 89, sharp: stage.zoomed });
  };
  stage.onLayout(() => {
    paintCars();
    paintRing();
    pieces.arrangeTags();
  });
  // The names are as wide as their letters, and those may still be on their way.
  void document.fonts?.ready.then(() => !sh.gone() && pieces.arrangeTags());

  // ---------- hints for new players ----------

  const coach = new Coach($(root, '.table-dock'), () => adviceFor(sh.now(), sh.nameOf));
  const paintCoach = (): void => {
    const s = sh.now();
    const me = sh.me();
    coach.update((read) => (me && !s.auto ? lessonFor(s, me, sh.canAct(), read, sh.nameOf) : null), sh.canAct());
  };

  // ---------- what happened ----------

  const past: string[] = [];
  const tell = (e: BusinessEvent): void => {
    const s = storyOf(e, sh.who, sh.me());
    if (!s) return;
    const line = `${s.color ? `<i class="own-dot p-${s.color}"></i>` : ''}<span>${esc(s.text)}</span>`;
    past.push(line);
    if (past.length > STORY_LINES) past.shift();
    // A new round is only for the list: it comes right after something you'd rather read.
    if (e.type !== 'round' || e.boom) sh.story(line);
  };
  const openStory = (): void => {
    play('tap');
    void modal({ title: '📜 What happened', body: past.length ? `<ol class="story-list">${[...past].reverse().map((l) => `<li>${l}</li>`).join('')}</ol>` : '<p>Nothing yet: the game has only just begun.</p>', actions: [{ label: 'Close' }] });
  };

  // ---------- the board ----------

  const place = (s: PublicBusiness): void => {
    const cells = new Map<Color, Cell>();
    for (const { color } of s.seats) if (!s.surrendered?.includes(color)) cells.set(color, squareCell(s.pos[color] ?? 0));
    for (const [c, cell] of cells) steer(c, cell, route(s.pos[c] ?? 0, 1)[0]);
    pieces.place(cells, s.finished ? null : turnColor(s));
    for (const { color } of s.seats) pieces.get(color)!.classList.toggle('jailed', Boolean(s.jail[color]));
  };

  /** Owners, pledges and buildings; only squares that changed are touched. */
  const paintDeeds = (s: PublicBusiness): void => {
    s.owner.forEach((o, i) => {
      if (!deedAt(i)) return;
      sights.mark(i, o, s.mortgaged[i]);
      const key = o ? `${o}${s.mortgaged[i] ? '!' : ''}` : '';
      let mark = owners.querySelector<HTMLElement>(`[data-own="${i}"]`);
      if ((mark?.dataset.key ?? '') !== key) {
        mark?.remove();
        if (o) {
          const [c, r] = squareCell(i);
          mark = el(`<div class="own p-${o}${s.mortgaged[i] ? ' pledged' : ''}" data-own="${i}" data-key="${key}"><i class="own-tint" style="left:${(c / BOARD_COLS) * 100}%;top:${(r / BOARD_ROWS) * 100}%"></i><i class="own-strip" style="${ownStyle(i)}"></i></div>`);
          owners.appendChild(mark);
        }
      }
      const level = s.level[i];
      if ((homes.get(i) ?? 0) !== level) {
        homes.set(i, level);
        if (level) sights.put(`homes${i}`, homesSprite(i, level));
        else sights.drop(`homes${i}`);
      }
    });
    const built = s.level.reduce((a, b) => a + b, 0);
    if (built !== grown) {
      grown = built;
      for (const [key, sprite] of townSprites(built)) sights.put(key, sprite);
    }
  };

  const paintMiddle = (s: PublicBusiness): void => {
    setHtml($(root, '#bz-round'), s.rules.rounds ? `Round <b>${Math.min(s.round, s.rules.rounds)}</b> of ${s.rules.rounds}` : `Round <b>${s.round}</b>${boomOf(s) > 1 ? ` · 📈 rents ×${boomOf(s)}` : ''}`);
    const pot = $(root, '#bz-pot');
    pot.hidden = !s.rules.jackpot;
    setHtml(pot, `<span>🏖️</span><b>${rupees(s.pot)}</b>`);
    pot.classList.toggle('full', s.pot > 0);
  };

  // ---------- the panel over the middle ----------

  const paintPanel = (s: PublicBusiness): void => {
    const t = s.turn.phase;
    let html = '';
    let kind = '';
    if (s.finished) kind = '';
    else if (t === 'auction' && s.auction) {
      const a = s.auction;
      const d = deedAt(a.square)!;
      kind = 'auction';
      html = `<div class="auction-top"><span class="gavel" aria-hidden="true">🔨</span><div><small>Auction</small><b>${d.icon} ${esc(d.name)}</b><small>worth ${rupees(d.price)}</small></div></div>
        <div class="bid-now">${a.bidder ? `<b>${rupees(a.bid)}</b><small class="p-${a.bidder}"><i class="own-dot"></i>${esc(sh.who(a.bidder))}</small>` : '<b>No bid yet</b><small>from ₹100</small>'}</div>
        <div class="bidders">${s.seats.filter((x) => !isOut(s, x.color)).map((x) => `<span class="p-${x.color}${a.active.includes(x.color) ? '' : ' gone'}${a.next === x.color ? ' next' : ''}" title="${esc(x.username)}">${icon(x.color)}</span>`).join('')}</div>`;
    } else if (t === 'trade' && s.offer) {
      const o = s.offer;
      kind = 'offer';
      html = `<div class="offer-top"><b>${icon(o.from)} ${esc(sh.who(o.from))} → ${icon(o.to)} ${esc(sh.who(o.to))}</b></div>
        <div class="tr-cols"><section><h3>${o.to === sh.me() ? 'You get' : `${esc(sh.nameOf(o.to))} gets`}</h3>${offerSide(s, o.give, o.giveCash)}</section><section><h3>${o.to === sh.me() ? 'You give' : `${esc(sh.nameOf(o.to))} gives`}</h3>${offerSide(s, o.want, o.wantCash)}</section></div>`;
    } else if (t === 'buy') {
      kind = 'buy';
      html = deedHtml(s, s.pos[turnColor(s)]!, sh.nameOf, buyTip(s));
    } else if (t === 'debt' && s.debt) {
      const c = turnColor(s);
      kind = 'debt';
      html = `<div class="debt-card"><span>💸</span><b>${esc(sh.who(c))} owe${c === sh.me() ? '' : 's'} ${rupees(s.debt.amount)}</b><small>to ${s.debt.to ? esc(sh.who(s.debt.to, true)) : 'the bank'} · has ${rupees(s.cash[c] ?? 0)}</small></div>`;
    }
    if (looking !== null) {
      kind = 'look';
      html = lookHtml(s, looking);
    }
    panel.className = `bz-panel no-orbit pn-${kind || 'none'}`;
    panel.hidden = !html;
    setHtml(panel, html);
    spinSights(panel);
  };

  /** What buying it would mean, in a line: the money left, and the rest of its colour. */
  const buyTip = (s: PublicBusiness): string => {
    const c = turnColor(s);
    const i = s.pos[c]!;
    const left = (s.cash[c] ?? 0) - deedAt(i)!.price;
    const rest = siblings(i).filter((j) => j !== i);
    const mine = rest.filter((j) => s.owner[j] === c);
    const theirs = rest.find((j) => s.owner[j] && s.owner[j] !== c);
    const city = SQUARES[i].kind === 'city';
    const you = c === sh.me();
    const set =
      mine.length === rest.length ? (city ? `⭐ Completes the colour: double rent, and ${you ? 'you' : 'they'} can build` : `⭐ ${you ? 'You' : 'They'} would have them all`)
      : theirs !== undefined ? `${esc(sh.who(s.owner[theirs]!))} already ${s.owner[theirs] === sh.me() ? 'have' : 'has'} ${esc(SQUARES[theirs].name)}`
      : mine.length ? `${you ? 'You have' : 'They have'} ${mine.length} of ${rest.length + 1} of this ${city ? 'colour' : 'kind'}`
      : '';
    return `<b>${left >= 0 ? `Leaves ${you ? 'you' : esc(sh.nameOf(c))} ${rupees(left)}` : `${rupees(-left)} short`}</b>${set ? `<span>${set}</span>` : ''}`;
  };

  const lookHtml = (s: PublicBusiness, i: number): string => {
    const sq = SQUARES[i];
    const close = '<button class="icon-btn look-close" data-look="close" aria-label="Close">✕</button>';
    if (deedAt(i)) return deedHtml(s, i, sh.nameOf) + close;
    const text: Partial<Record<(typeof sq)['kind'], string>> = {
      start: 'Collect ₹2,000 each time you pass or land here.',
      jail: `Just visiting is free. In jail: roll a double, pay ${rupees(JAIL_FINE)}, or use a pass. After ${MAX_JAIL_TRIES} tries you pay and go.`,
      holiday: s.rules.jackpot ? `Everything paid to the bank in taxes and fines waits here: ${rupees(s.pot)} now.` : 'Put your feet up: nothing happens here.',
      gotojail: 'Straight to jail, without passing Start.',
      luck: 'Take a card from the Lucky dip.',
      news: 'Take a card from the News flash.',
      tax: sq.kind === 'tax' ? `Pay ${rupees(sq.amount)}${s.rules.jackpot ? ': it goes into the holiday jackpot' : ' to the bank'}.` : '',
    };
    return `<div class="look-card"><span>${sq.icon}</span><b>${esc(sq.name)}</b><p>${text[sq.kind] ?? ''}</p></div>${close}`;
  };

  const look = (i: number | null): void => {
    looking = i === looking ? null : i;
    owners.querySelectorAll('.looked').forEach((x) => x.remove());
    if (looking !== null) {
      const [c, r] = squareCell(looking);
      owners.appendChild(el(`<i class="looked" style="left:${(c / BOARD_COLS) * 100}%;top:${(r / BOARD_ROWS) * 100}%"></i>`));
      play('tap');
    }
    paintPanel(sh.now());
  };
  stage.plane.addEventListener('click', (e) => {
    const on = (e.target as Element).closest<SVGElement>('[data-sq], [data-near]');
    const i = sights.hit(e.clientX, e.clientY) ?? (on && Number(on.dataset.sq ?? on.dataset.near));
    if (i !== null) look(i);
    else if (looking !== null) look(looking);
  });
  panel.onclick = (e) => {
    if (looking !== null && (e.target as Element).closest('[data-look]')) look(looking);
  };

  // ---------- money ----------

  const chipBox = (c: Color): DOMRect | undefined => sh.chip(c)?.getBoundingClientRect();
  const tileBox = (i: number): DOMRect => stage.rect(...squareCell(i));
  const potBox = (): DOMRect => stage.rect(4, 9.4, 1, 1);

  /** A player's money changes: on their card, with the amount floating off it. */
  const pay = (work: PublicBusiness, c: Color, amount: number): void => {
    work.cash[c] = (work.cash[c] ?? 0) + amount;
    const chip = sh.chip(c);
    if (!chip || reducedMotion()) return;
    const f = el(`<span class="cash-pop ${amount < 0 ? 'less' : 'more'}">${amount < 0 ? '' : '+'}${rupees(amount)}</span>`);
    chip.appendChild(f);
    setTimeout(() => f.remove(), 1300);
  };
  const coins = (from: DOMRect | undefined, to: DOMRect | undefined, amount: number): void => {
    if (from && to) flyCoins(root, from, to, Math.min(9, 3 + Math.floor(Math.abs(amount) / 400)), Math.abs(amount) >= 1500 ? '💵' : '🪙');
  };

  const showCard = (deck: 'luck' | 'news', n: number): void => {
    const card = CARDS[deck][n];
    const c = el(`<div class="big-card bc-${deck}" style="--ms:${MS.card}ms"><div class="bc-turn"><div class="bc-back">${deck === 'luck' ? '🎁' : '📰'}</div><div class="bc-face"><small>${deck === 'luck' ? 'Lucky dip' : 'News flash'}</small><span>${card.icon}</span><p>${esc(card.text)}</p>${card.effect.do === 'money' ? `<b class="${card.effect.amount < 0 ? 'less' : 'more'}">${card.effect.amount > 0 ? '+' : ''}${rupees(card.effect.amount)}</b>` : ''}</div></div></div>`);
    hud.appendChild(c);
    setTimeout(() => c.remove(), MS.card + 100);
  };

  /** Someone has a new property: its landmark, large, with the price. */
  const showSale = (i: number, c: Color, price: number, how: string, ms: number): void => {
    hud.querySelectorAll('.sale-card').forEach((x) => x.remove());
    const card = el(`<div class="sale-card p-${c}" style="--ms:${ms}ms"><small>${how}</small>${sightHtml(i)}<b>${esc(SQUARES[i].name)}</b><span>${icon(c)} ${esc(sh.who(c))} · ${rupees(price)}</span></div>`);
    hud.appendChild(card);
    spinSights(card);
    setTimeout(() => card.remove(), ms);
  };
  /** The dice, added up, over the rug they lie on. */
  const showSum = (d: readonly number[], c: Color): void => {
    hud.querySelectorAll('.dice-sum').forEach((x) => x.remove());
    const [at, box] = [stage.rect(4, 6.2), hud.getBoundingClientRect()];
    const n = el(`<div class="dice-sum p-${c}" style="left:${(at.left + at.width / 2 - box.left).toFixed(0)}px;top:${(at.top + at.height / 2 - box.top).toFixed(0)}px"><b>${d.reduce((a, b) => a + b, 0)}</b>${d[0] === d[1] ? '<small>Double!</small>' : ''}</div>`);
    hud.appendChild(n);
    setTimeout(() => n.remove(), 1900);
  };

  const flash = (i: number, color: Color): void => {
    sh.ring(squareCell(i), color);
    sh.burst(squareCell(i), color);
  };

  /** A finished question's panel goes at once, not when the next state arrives. */
  const settle = (work: PublicBusiness): void => {
    delete work.auction;
    delete work.offer;
    delete work.debt;
    work.turn.phase = 'manage';
    paintPanel(work);
  };

  // The dock's buttons.
  const onAct = (b: HTMLButtonElement): void => {
    const act = b.dataset.act!;
    if (act === 'deeds') return void (sheet = openDeeds(sh));
    if (!sh.canAct()) return;
    if (act === 'trade') return void (sheet = openTrade(sh));
    if (act === 'bid') return void sh.act({ act, amount: Number(b.dataset.amount) });
    if (act === 'bankrupt') {
      const s = sh.now();
      const could = liquid(s, sh.me()!) >= (s.debt?.amount ?? 0);
      return void confirmDialog('Give in?', could ? 'You could still pay this by selling or pledging what you own. If you give in, you lose everything and are out of the game.' : 'You lose everything and are out of the game.', 'Go bankrupt', true).then((yes) => void (yes && sh.act({ act })));
    }
    void sh.act({ act: act as 'roll' });
  };
  acts.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-act]');
    if (b && !b.disabled) onAct(b);
  };

  return {
    out: '💥 out',
    surrender: 'Everything you own goes back to the bank, and the others play on.',
    destroy: () => {
      sheet?.close();
      sights.destroy();
      offLook();
    },
    extra: () => [
      ['📜 What happened', openStory],
      [
        Coach.on ? '💡 Turn the tips off' : '💡 Tips for new players',
        () => {
          Coach.set(!Coach.on);
          paintCoach();
        },
      ],
    ],
    onStory: openStory,
    sub: (s, seat: Seat) => `<b class="cash">${rupees(s.cash[seat.color] ?? 0)}</b> <span class="deeds-n">🏘️${ownedBy(s, seat.color).length}</span>${s.jail[seat.color] ? ' 🚔' : ''}`,
    hint(s) {
      const me = sh.me()!;
      const t = s.turn;
      switch (t.phase) {
        case 'roll':
          if (s.jail[me]) return `In jail · try ${s.jail[me]} of ${MAX_JAIL_TRIES}: roll a double, or pay`;
          return t.doubles ? 'A double! Roll again' : 'Roll the dice!';
        case 'buy': {
          const i = s.pos[me]!;
          return s.cash[me]! >= deedAt(i)!.price ? `Buy ${esc(SQUARES[i].name)}?` : `Too dear: raise ${rupees(deedAt(i)!.price - s.cash[me]!)} first?`;
        }
        case 'auction':
          return 'Your bid?';
        case 'trade':
          return `${esc(sh.nameOf(s.offer!.from))} offers you a trade`;
        case 'debt':
          return `Raise ${rupees(s.debt!.amount - s.cash[me]!)}: sell or pledge`;
        default: {
          const where = DEEDS.filter((i) => canBuild(s, me, i)).map((i) => SQUARES[i].name);
          return where.length ? `You can build in ${where.length > 2 ? `${where.length} cities` : where.map(esc).join(' and ')}` : 'Trade, or end your turn';
        }
      }
    },

    async play(work, e) {
      const me = sh.me();
      if (looking !== null) look(looking);
      // A throw and a walk are told once you have seen where they end.
      if (e.type !== 'roll' && e.type !== 'move') tell(e);
      switch (e.type) {
        case 'roll': {
          thrown = true;
          play('dice');
          work.turn.dice = e.dice;
          await dice.throw(e.dice, ROLL_MS);
          tell(e);
          showSum(e.dice, e.color);
          await sleep(MS.roll - ROLL_MS);
          break;
        }
        case 'move': {
          const el_ = pieces.get(e.color)!;
          const from = squareCell(e.from);
          let pause = 0;
          if (e.jump) {
            play('portal');
            await fly(el_, from, squareCell(e.to), MS.jump);
          } else {
            const path = route(e.from, walkOf(e), Boolean(e.back));
            // Where it is going can be seen before it gets there.
            const goal = el(`<i class="goal p-${e.color}" style="left:${(squareCell(e.to)[0] / BOARD_COLS) * 100}%;top:${(squareCell(e.to)[1] / BOARD_ROWS) * 100}%"></i>`);
            owners.appendChild(goal);
            if (path.length) steer(e.color, from, path[0]);
            const start = performance.now();
            await hop(el_, from, path, {
              stepMs: BUSINESS_STEP_MS,
              startAt: pieces.spot(e.color),
              onStep: (i, cell) => {
                playStep(i);
                if (path[i + 1]) steer(e.color, cell, path[i + 1]);
              },
            });
            goal.remove();
            // A slow phone is late by a frame or two at every square: the look at where it stopped is that much shorter.
            pause = Math.max(120, ARRIVE_MS - Math.max(0, performance.now() - start - atTempo(path.length * BUSINESS_STEP_MS)));
          }
          work.pos[e.color] = e.to;
          place(work);
          tell(e);
          if (pause) await sleep(pause);
          break;
        }
        case 'salary':
          play('cash');
          coins(tileBox(START), chipBox(e.color), e.amount);
          pay(work, e.color, e.amount);
          await sleep(MS.salary);
          break;
        case 'rent': {
          settle(work);
          play(e.color === me ? 'pay' : 'cash');
          if (e.color === me || e.to === me) vibrate(e.color === me ? [30, 40, 30] : 25);
          sh.ring(squareCell(e.square), e.to);
          sh.callout(`💸 ${rupees(e.amount)} rent`, `${sh.who(e.color)} → ${sh.who(e.to, true)} · ${SQUARES[e.square].name}`, MS.rent);
          await sleep(250);
          pay(work, e.color, -e.amount);
          coins(chipBox(e.color), chipBox(e.to), e.amount);
          await sleep(650);
          pay(work, e.to, e.amount);
          sh.show(work);
          await sleep(MS.rent - 900);
          break;
        }
        case 'money':
          settle(work);
          play(e.amount > 0 ? 'cash' : 'pay');
          if (e.why === 'jackpot') {
            work.pot = 0;
            sh.callout('🏖️ Jackpot!', `${sh.who(e.color)}: ${rupees(e.amount)}`, 1300);
            sh.burst(squareCell(work.pos[e.color]!), e.color);
          } else if (e.amount < 0) {
            if (work.rules.jackpot) work.pot -= e.amount;
            if (e.why !== 'card') sh.callout(`🧾 ${WHY[e.why]}: ${rupees(-e.amount)}`, sh.who(e.color), MS.money);
          }
          pay(work, e.color, e.amount);
          if (e.amount > 0) coins(potBox(), chipBox(e.color), e.amount);
          else coins(chipBox(e.color), potBox(), e.amount);
          paintMiddle(work);
          await sleep(MS.money);
          break;
        case 'gift':
          play('bid');
          pay(work, e.color, -e.amount);
          pay(work, e.to, e.amount);
          coins(chipBox(e.color), chipBox(e.to), e.amount);
          await sleep(MS.gift);
          break;
        case 'card':
          play('card');
          showCard(e.deck, e.card);
          if (CARDS[e.deck][e.card].effect.do === 'pass') work.passes[e.color] = (work.passes[e.color] ?? 0) + 1;
          await sleep(MS.card);
          break;
        case 'jail':
          play('jail');
          vibrate(e.color === me ? [60, 40, 60] : 20);
          sh.callout('🚔 Go to jail!', sh.who(e.color), 1600);
          await fly(pieces.get(e.color)!, squareCell(e.from), squareCell(JAIL), 1400);
          work.pos[e.color] = JAIL;
          work.jail[e.color] = 1;
          place(work);
          await sleep(MS.jail - 1400);
          break;
        case 'jailRoll':
          sh.callout('No double', e.tries < MAX_JAIL_TRIES ? `${sh.who(e.color)} stay${e.color === me ? '' : 's'} in jail` : 'Last try!', MS.jailRoll);
          await sleep(MS.jailRoll);
          break;
        case 'free':
          play('free');
          if (e.how === 'pass') work.passes[e.color] = Math.max(0, (work.passes[e.color] ?? 1) - 1);
          work.jail[e.color] = 0;
          place(work);
          sh.callout('🔓 Free!', { double: 'Rolled a double', fine: `Paid ${rupees(JAIL_FINE)}`, pass: 'Used a pass' }[e.how], MS.free);
          await sleep(MS.free);
          break;
        case 'buy':
          settle(work);
          play('buy');
          pay(work, e.color, -e.price);
          coins(chipBox(e.color), tileBox(e.square), e.price);
          showSale(e.square, e.color, e.price, 'New owner', MS.buy);
          await sleep(500);
          work.owner[e.square] = e.color;
          paintDeeds(work);
          flash(e.square, e.color);
          await sleep(MS.buy - 500);
          break;
        case 'auction':
          settle(work);
          play('gavel');
          sh.callout('🔨 Auction!', `${SQUARES[e.square].name} goes to the highest bidder`, MS.auction);
          await sleep(MS.auction);
          break;
        case 'bid':
          play('bid');
          if (work.auction) work.auction = { ...work.auction, bid: e.amount, bidder: e.color };
          paintPanel(work);
          await sleep(MS.bid);
          break;
        case 'drop':
          if (work.auction) work.auction = { ...work.auction, active: work.auction.active.filter((c) => c !== e.color) };
          paintPanel(work);
          await sleep(MS.drop);
          break;
        case 'sold':
          settle(work);
          play('gavel');
          showSale(e.square, e.color, e.price, '🔨 Sold!', MS.sold);
          pay(work, e.color, -e.price);
          work.owner[e.square] = e.color;
          paintDeeds(work);
          flash(e.square, e.color);
          await sleep(MS.sold);
          break;
        case 'unsold':
          settle(work);
          sh.callout('🔨 No sale', SQUARES[e.square].name, MS.unsold);
          await sleep(MS.unsold);
          break;
        case 'build':
          play('build');
          pay(work, e.color, -e.amount);
          work.level[e.square] = e.level;
          paintDeeds(work);
          sights.rise(`homes${e.square}`);
          if (e.level === HOTEL) sh.callout('🏨 Grand opening!', SQUARES[e.square].name, 1100);
          else sh.callout('🏠 New house', `${SQUARES[e.square].name} · ${sh.who(e.color)}`, MS.build);
          await sleep(MS.build);
          sh.burst(squareCell(e.square), e.color);
          break;
        case 'sell':
          play('sell');
          pay(work, e.color, e.amount);
          work.level[e.square] = e.level;
          paintDeeds(work);
          await sleep(MS.sell);
          break;
        case 'mortgage':
        case 'redeem':
          play(e.type === 'mortgage' ? 'sell' : 'buy');
          pay(work, e.color, e.type === 'mortgage' ? e.amount : -e.amount);
          work.mortgaged[e.square] = e.type === 'mortgage';
          paintDeeds(work);
          await sleep(MS[e.type]);
          break;
        case 'offer':
          play('card');
          if (e.offer.to === me) vibrate(35);
          await sleep(MS.offer);
          break;
        case 'deal': {
          settle(work);
          play('deal');
          const { from, to, give, want, giveCash, wantCash } = e.offer;
          for (const i of give) work.owner[i] = to;
          for (const i of want) work.owner[i] = from;
          if (giveCash) (pay(work, from, -giveCash), pay(work, to, giveCash), coins(chipBox(from), chipBox(to), giveCash));
          if (wantCash) (pay(work, to, -wantCash), pay(work, from, wantCash), coins(chipBox(to), chipBox(from), wantCash));
          paintDeeds(work);
          for (const i of give) flash(i, to);
          for (const i of want) flash(i, from);
          sh.callout('🤝 Deal!', `${sh.nameOf(from)} & ${sh.nameOf(to)}`, MS.deal);
          await sleep(MS.deal);
          break;
        }
        case 'reject':
          settle(work);
          play('error');
          sh.callout('🙅 No deal', sh.nameOf(e.offer.to), MS.reject);
          await sleep(MS.reject);
          break;
        case 'debt':
          play('penalty');
          sh.callout('💸 Not enough money', `${sh.who(e.color)} owe${e.color === me ? '' : 's'} ${rupees(e.amount)}`, MS.debt);
          await sleep(MS.debt);
          break;
        case 'bankrupt':
          settle(work);
          play('bankrupt');
          vibrate(e.color === me ? [80, 60, 120] : 30);
          stage.jolt(8, 400);
          sh.callout('💥 Bankrupt!', e.to ? `${sh.nameOf(e.color)}’s property goes to ${sh.who(e.to, true)}` : sh.nameOf(e.color), MS.bankrupt);
          work.owner = work.owner.map((o) => (o === e.color ? e.to : o));
          work.level = work.level.map((n, i) => (work.owner[i] === e.to && sh.now().owner[i] === e.color ? 0 : n));
          work.cash[e.color] = 0;
          work.surrendered = [...new Set([...(work.surrendered ?? []), e.color])];
          paintDeeds(work);
          await sleep(MS.bankrupt);
          place(work);
          break;
        case 'round':
          work.round = e.round;
          paintMiddle(work);
          if (e.boom) sh.callout('📈 Property boom!', `All rents ×${e.boom} for the next ${BOOM_ROUNDS} rounds`, 1500);
          else if (work.rules.rounds && e.round === work.rules.rounds) sh.callout('⏳ Last round!', 'The richest player wins', 1500);
          if (e.boom || e.round === work.rules.rounds) play('round');
          return;
        case 'again':
          if (e.color === me) play('bonus');
          await sleep(MS.again);
          return;
        default:
          return;
      }
      sh.show(work);
    },

    render(s) {
      place(s);
      paintDeeds(s);
      paintMiddle(s);
      paintPanel(s);
      sheet?.refresh();
      if (!thrown) dice.show(s.turn.dice);
    },

    controls(s, mine) {
      const me = sh.me();
      const t = s.turn;
      const b = (act: string, label: string, opts: { cls?: string; off?: boolean; amount?: number; id?: string } = {}) =>
        `<button class="btn btn-act ${opts.cls ?? 'btn-primary'}" data-act="${act}"${opts.id ? ` id="${opts.id}"` : ''}${opts.amount === undefined ? '' : ` data-amount="${opts.amount}"`}${opts.off || !mine ? ' disabled' : ''}>${label}</button>`;
      const roll = b('roll', '🎲 Roll', { id: 'roll' });
      let main = roll;
      const deciding = me && !s.finished && (t.phase === 'auction' ? s.auction?.next : t.phase === 'trade' ? s.offer?.to : turnColor(s)) === me;
      if (deciding) {
        const cash = s.cash[me] ?? 0;
        if (t.phase === 'roll' && s.jail[me]) {
          main = b('roll', '🎲 Try', { id: 'roll' }) + b('fine', `Pay ${rupees(JAIL_FINE)}`, { cls: '', off: cash < JAIL_FINE }) + (s.passes[me] ? b('pass', '🎟️ Pass', { cls: '' }) : '');
        } else if (t.phase === 'buy') {
          const { price } = deedAt(s.pos[me]!)!;
          main = b('buy', `Buy<small>${rupees(price)}</small>`, { off: cash < price }) + b('decline', s.rules.auctions ? 'Auction' : 'Leave it', { cls: '' });
        } else if (t.phase === 'auction') {
          const next = nextBid(s);
          const jump = Math.ceil((next + deedAt(s.auction!.square)!.price * 0.15) / 50) * 50;
          main = b('bid', `Bid<small>${rupees(next)}</small>`, { amount: next, off: cash < next }) + b('bid', `Bid<small>${rupees(jump)}</small>`, { amount: jump, cls: 'btn-second', off: cash < jump }) + b('drop', 'Out', { cls: '' });
        } else if (t.phase === 'trade') main = b('accept', '🤝 Accept') + b('reject', 'No thanks', { cls: '' });
        else if (t.phase === 'debt') main = b('deeds', 'Raise money') + b('bankrupt', 'Give in', { cls: 'btn-danger' });
        else if (t.phase === 'manage') main = b('deeds', '🏗️ Build', {}) + b('end', 'End turn', { cls: 'btn-second', id: 'end' });
      }
      const trading = Boolean(me && !isOut(s, me) && !s.finished && (t.phase === 'roll' || t.phase === 'manage'));
      const canOffer = trading && mine && t.offers < MAX_OFFERS && anyTrade(s, me!);
      const side = `<button class="btn btn-side" data-act="deeds" id="deeds" aria-label="Everyone's property">🏘️</button>`;
      const trade = me ? `<button class="btn btn-side" data-act="trade" id="trade" aria-label="Offer a trade"${canOffer ? '' : ' disabled'}>🤝</button>` : '';
      setHtml(acts, me ? side + main + trade : side.replace('btn-side', 'btn-act').replace('🏘️<', '🏘️ Everyone’s property<'));
      sheet?.refresh();
      paintCoach();
    },
  };
}

export function businessScreen(root: HTMLElement): () => void {
  return tableScreen<PublicBusiness, BusinessEvent>(root, 'business', {
    stage: () => ({
      cols: BOARD_COLS,
      rows: BOARD_ROWS,
      cls: 'board-business',
      headroom: 1.15,
      tilt: 32,
      html: `
        ${businessBoardSvg()}
        <canvas class="town-pic" aria-hidden="true"></canvas>
        <div class="mark-layer" id="owners"></div>
        <div class="mark-layer bz-middle"><div id="bz-round"></div><div id="bz-pot"></div></div>
        <div class="prop-layer" id="sights"></div>
        <div class="prop-layer" id="props">${townHtml()}${decksHtml()}</div>
        <div class="token-layer" id="tokens"></div>`,
    }),
    make: makeBusiness,
  });
}
