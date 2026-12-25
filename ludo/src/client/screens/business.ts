import type { Cell } from '../../shared/board.js';
import { BOARD_COLS, BOARD_ROWS, CARDS, HOTEL, JAIL, JAIL_FINE, MAX_JAIL_TRIES, SQUARES, START, deedAt, rupees, squareCell } from '../../shared/businessBoard.js';
import { BOOM_ROUNDS, MAX_OFFERS, boomOf, liquid, nextBid, ownedBy, turnColor, type BusinessEvent } from '../../shared/business.js';
import { isOut } from '../../shared/games.js';
import { BUSINESS_STEP_MS, CARD_MS, JUMP_MS, MONEY_MS, ROLL_MS, walkOf } from '../../shared/tables.js';
import type { Color, Seat } from '../../shared/types.js';
import { fly, hop, reducedMotion, sleep } from '../board/animate.js';
import { BoardDice } from '../board/boardDice.js';
import { PieceLayer } from '../board/pieces.js';
import { businessBoardSvg, decksHtml, housesHtml, ownStyle, route, townHtml } from '../board/town.js';
import { vibrate } from '../haptics.js';
import { play, playStep } from '../sound.js';
import { flyCoins, tableScreen, type Shell, type TableGame } from '../tableShell.js';
import { $, confirmDialog, el, esc, setHtml } from '../ui.js';
import { anyTrade, deedHtml, offerSide, openDeeds, openTrade, type PublicBusiness, type Sheet } from './businessSheets.js';

/** Everyone's figure, by colour. */
export const FIGURES: Partial<Record<Color, string>> = { red: '🛺', green: '🐘', yellow: '🚕', blue: '🚂', purple: '🦚', orange: '🐅' };

const WHY: Record<string, string> = { tax: 'Tax', card: 'Card', fine: 'Fine', repairs: 'Repairs', jackpot: 'Holiday jackpot!' };

function makeBusiness(sh: Shell<PublicBusiness>): TableGame<PublicBusiness, BusinessEvent> {
  const { stage, root, acts, hud } = sh;
  const pieces = new PieceLayer($(root, '#tokens'));
  const dice = new BoardDice($(root, '#props'), { x: 4.5, y: 7.7, size: 1.12 });
  const owners = $(root, '#owners');
  const houses = $(root, '#houses');
  const town = $(root, '.town');
  const panel = el('<div class="bz-panel no-orbit" hidden></div>');
  hud.appendChild(panel);
  let sheet: Sheet | null = null;
  /** The square someone tapped to read its deed. */
  let looking: number | null = null;
  let thrown = false;

  for (const { color, username } of sh.now().seats) pieces.add(color, { label: `${username}'s piece`, figure: FIGURES[color] });

  // ---------- the board ----------

  const place = (s: PublicBusiness): void => {
    const cells = new Map<Color, Cell>();
    for (const { color } of s.seats) if (!s.surrendered?.includes(color)) cells.set(color, squareCell(s.pos[color] ?? 0));
    pieces.place(cells, s.finished ? null : turnColor(s));
    for (const { color } of s.seats) pieces.get(color)!.classList.toggle('jailed', Boolean(s.jail[color]));
  };

  /** Owners, pledges and buildings; only squares that changed are touched. */
  const paintDeeds = (s: PublicBusiness): void => {
    s.owner.forEach((o, i) => {
      if (!deedAt(i)) return;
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
      const plot = houses.querySelector<HTMLElement>(`[data-plot="${i}"]`);
      if (Number(plot?.dataset.level ?? 0) !== s.level[i]) {
        plot?.remove();
        if (s.level[i]) houses.appendChild(el(`<div class="plot" data-plot="${i}" data-level="${s.level[i]}">${housesHtml(i, s.level[i])}</div>`));
      }
    });
    const built = s.level.reduce((a, b) => a + b, 0);
    town.style.setProperty('--grow', (0.45 + Math.min(1, built / 24) * 0.75).toFixed(2));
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
        <div class="bidders">${s.seats.filter((x) => !isOut(s, x.color)).map((x) => `<span class="p-${x.color}${a.active.includes(x.color) ? '' : ' gone'}${a.next === x.color ? ' next' : ''}" title="${esc(x.username)}">${FIGURES[x.color]}</span>`).join('')}</div>`;
    } else if (t === 'trade' && s.offer) {
      const o = s.offer;
      kind = 'offer';
      html = `<div class="offer-top"><b>${FIGURES[o.from]} ${esc(sh.who(o.from))} → ${FIGURES[o.to]} ${esc(sh.who(o.to))}</b></div>
        <div class="tr-cols"><section><h3>${o.to === sh.me() ? 'You get' : `${esc(sh.nameOf(o.to))} gets`}</h3>${offerSide(s, o.give, o.giveCash)}</section><section><h3>${o.to === sh.me() ? 'You give' : `${esc(sh.nameOf(o.to))} gives`}</h3>${offerSide(s, o.want, o.wantCash)}</section></div>`;
    } else if (t === 'buy') {
      kind = 'buy';
      html = deedHtml(s, s.pos[turnColor(s)]!, sh.nameOf);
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
    const sq = (e.target as Element).closest<SVGElement>('[data-sq]');
    if (sq) look(Number(sq.dataset.sq));
    else if (looking !== null) look(looking);
  });
  panel.onclick = (e) => {
    if (looking !== null && (e.target as Element).closest('[data-look]')) look(looking);
  };

  // ---------- money ----------

  const chipBox = (c: Color): DOMRect | undefined => sh.chip(c)?.getBoundingClientRect();
  const tileBox = (i: number): DOMRect => stage.rect(...squareCell(i));
  const potBox = (): DOMRect => stage.rect(4, 10, 1, 1);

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
    const c = el(`<div class="big-card bc-${deck}" style="--ms:${CARD_MS}ms"><div class="bc-turn"><div class="bc-back">${deck === 'luck' ? '🎁' : '📰'}</div><div class="bc-face"><small>${deck === 'luck' ? 'Lucky dip' : 'News flash'}</small><span>${card.icon}</span><p>${esc(card.text)}</p>${card.effect.do === 'money' ? `<b class="${card.effect.amount < 0 ? 'less' : 'more'}">${card.effect.amount > 0 ? '+' : ''}${rupees(card.effect.amount)}</b>` : ''}</div></div></div>`);
    hud.appendChild(c);
    setTimeout(() => c.remove(), CARD_MS + 100);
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
    destroy: () => sheet?.close(),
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
        default:
          return 'Build something, trade, or end your turn';
      }
    },

    async play(work, e) {
      const me = sh.me();
      if (looking !== null) look(looking);
      switch (e.type) {
        case 'roll': {
          thrown = true;
          play('dice');
          work.turn.dice = e.dice;
          await dice.throw(e.dice, ROLL_MS);
          break;
        }
        case 'move': {
          const el_ = pieces.get(e.color)!;
          const from = squareCell(e.from);
          if (e.jump) {
            play('portal');
            await fly(el_, from, squareCell(e.to), JUMP_MS);
          } else {
            const path = route(e.from, walkOf(e), Boolean(e.back));
            await hop(el_, from, path, { stepMs: BUSINESS_STEP_MS, startAt: pieces.spot(e.color), onStep: (i) => playStep(i) });
            await sleep(120);
          }
          work.pos[e.color] = e.to;
          break;
        }
        case 'salary':
          play('cash');
          coins(tileBox(START), chipBox(e.color), e.amount);
          pay(work, e.color, e.amount);
          await sleep(MONEY_MS);
          break;
        case 'rent': {
          settle(work);
          play(e.color === me ? 'pay' : 'cash');
          if (e.color === me || e.to === me) vibrate(e.color === me ? [30, 40, 30] : 25);
          sh.ring(squareCell(e.square), e.to);
          pay(work, e.color, -e.amount);
          coins(chipBox(e.color), chipBox(e.to), e.amount);
          await sleep(500);
          pay(work, e.to, e.amount);
          sh.show(work);
          await sleep(450);
          break;
        }
        case 'money':
          settle(work);
          play(e.amount > 0 ? 'cash' : 'pay');
          if (e.why === 'jackpot') {
            work.pot = 0;
            sh.callout('🏖️ Jackpot!', rupees(e.amount), 1300);
            sh.burst(squareCell(work.pos[e.color]!), e.color);
          } else if (e.amount < 0) {
            if (work.rules.jackpot) work.pot -= e.amount;
            if (e.why !== 'card') sh.callout(`🧾 ${WHY[e.why]}`, rupees(e.amount), 1000);
          }
          pay(work, e.color, e.amount);
          if (e.amount > 0) coins(potBox(), chipBox(e.color), e.amount);
          else coins(chipBox(e.color), potBox(), e.amount);
          paintMiddle(work);
          await sleep(MONEY_MS);
          break;
        case 'gift':
          play('bid');
          pay(work, e.color, -e.amount);
          pay(work, e.to, e.amount);
          coins(chipBox(e.color), chipBox(e.to), e.amount);
          await sleep(300);
          break;
        case 'card':
          play('card');
          showCard(e.deck, e.card);
          if (CARDS[e.deck][e.card].effect.do === 'pass') work.passes[e.color] = (work.passes[e.color] ?? 0) + 1;
          await sleep(CARD_MS);
          break;
        case 'jail':
          play('jail');
          vibrate(e.color === me ? [60, 40, 60] : 20);
          sh.callout('🚔 Go to jail!', sh.who(e.color), 1200);
          await fly(pieces.get(e.color)!, squareCell(e.from), squareCell(JAIL), 1100);
          work.pos[e.color] = JAIL;
          work.jail[e.color] = 1;
          place(work);
          await sleep(200);
          break;
        case 'jailRoll':
          sh.callout('No double', e.tries < MAX_JAIL_TRIES ? `${sh.who(e.color)} stay${e.color === me ? '' : 's'} in jail` : 'Last try!', 800);
          await sleep(800);
          break;
        case 'free':
          play('free');
          if (e.how === 'pass') work.passes[e.color] = Math.max(0, (work.passes[e.color] ?? 1) - 1);
          work.jail[e.color] = 0;
          place(work);
          sh.callout('🔓 Free!', { double: 'Rolled a double', fine: `Paid ${rupees(JAIL_FINE)}`, pass: 'Used a pass' }[e.how], 700);
          await sleep(700);
          break;
        case 'buy':
          settle(work);
          play('buy');
          pay(work, e.color, -e.price);
          coins(chipBox(e.color), tileBox(e.square), e.price);
          await sleep(380);
          work.owner[e.square] = e.color;
          paintDeeds(work);
          flash(e.square, e.color);
          await sleep(420);
          break;
        case 'auction':
          settle(work);
          play('gavel');
          sh.callout('🔨 Auction!', SQUARES[e.square].name, 700);
          await sleep(700);
          break;
        case 'bid':
          play('bid');
          if (work.auction) work.auction = { ...work.auction, bid: e.amount, bidder: e.color };
          paintPanel(work);
          await sleep(450);
          break;
        case 'drop':
          if (work.auction) work.auction = { ...work.auction, active: work.auction.active.filter((c) => c !== e.color) };
          paintPanel(work);
          await sleep(300);
          break;
        case 'sold':
          settle(work);
          play('gavel');
          sh.callout('🔨 Sold!', `${SQUARES[e.square].name} to ${sh.who(e.color, true)} for ${rupees(e.price)}`, 1000);
          pay(work, e.color, -e.price);
          work.owner[e.square] = e.color;
          paintDeeds(work);
          flash(e.square, e.color);
          await sleep(900);
          break;
        case 'unsold':
          settle(work);
          await sleep(500);
          break;
        case 'build':
          play('build');
          pay(work, e.color, -e.amount);
          work.level[e.square] = e.level;
          paintDeeds(work);
          houses.querySelector(`[data-plot="${e.square}"] .box3:last-child`)?.classList.add('rise');
          if (e.level === HOTEL) sh.callout('🏨 Grand opening!', SQUARES[e.square].name, 1100);
          await sleep(550);
          sh.burst(squareCell(e.square), e.color);
          break;
        case 'sell':
          play('sell');
          pay(work, e.color, e.amount);
          work.level[e.square] = e.level;
          paintDeeds(work);
          await sleep(450);
          break;
        case 'mortgage':
        case 'redeem':
          play(e.type === 'mortgage' ? 'sell' : 'buy');
          pay(work, e.color, e.type === 'mortgage' ? e.amount : -e.amount);
          work.mortgaged[e.square] = e.type === 'mortgage';
          paintDeeds(work);
          await sleep(450);
          break;
        case 'offer':
          play('card');
          if (e.offer.to === me) vibrate(35);
          await sleep(400);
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
          sh.callout('🤝 Deal!', `${sh.nameOf(from)} & ${sh.nameOf(to)}`, 1200);
          await sleep(1200);
          break;
        }
        case 'reject':
          settle(work);
          play('error');
          sh.callout('🙅 No deal', sh.nameOf(e.offer.to), 700);
          await sleep(700);
          break;
        case 'debt':
          play('penalty');
          sh.callout('💸 Not enough money', `${sh.who(e.color)} owe${e.color === me ? '' : 's'} ${rupees(e.amount)}`, 1100);
          await sleep(700);
          break;
        case 'bankrupt':
          settle(work);
          play('bankrupt');
          vibrate(e.color === me ? [80, 60, 120] : 30);
          stage.jolt(8, 400);
          sh.callout('💥 Bankrupt!', e.to ? `${sh.nameOf(e.color)}’s property goes to ${sh.who(e.to, true)}` : sh.nameOf(e.color), 1600);
          work.owner = work.owner.map((o) => (o === e.color ? e.to : o));
          work.level = work.level.map((n, i) => (work.owner[i] === e.to && sh.now().owner[i] === e.color ? 0 : n));
          work.cash[e.color] = 0;
          work.surrendered = [...new Set([...(work.surrendered ?? []), e.color])];
          paintDeeds(work);
          await sleep(1600);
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
          await sleep(500);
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
    },
  };
}

export function businessScreen(root: HTMLElement): () => void {
  return tableScreen<PublicBusiness, BusinessEvent>(root, 'business', {
    stage: () => ({
      cols: BOARD_COLS,
      rows: BOARD_ROWS,
      cls: 'board-business',
      headroom: 0.9,
      tilt: 32,
      html: `
        ${businessBoardSvg()}
        <div class="mark-layer" id="owners"></div>
        <div class="mark-layer bz-middle"><div id="bz-round"></div><div id="bz-pot"></div></div>
        <div class="prop-layer" id="props">${townHtml()}${decksHtml()}<div class="houses" id="houses"></div></div>
        <div class="token-layer" id="tokens"></div>`,
    }),
    make: makeBusiness,
  });
}
