import { DEEDS, GROUPS, HOTEL, SQUARES, STATION_RENT, UTILITY_RENT, deedAt, groupSquares, rupees, siblings } from '../../shared/businessBoard.js';
import {
  MAX_OFFERS,
  boomOf,
  buildCost,
  canBuild,
  canMortgage,
  canRedeem,
  canSell,
  canTrade,
  hasSet,
  mortgageValue,
  netWorth,
  offerProblem,
  ownedBy,
  playersIn,
  redeemCost,
  rentFor,
  type BusinessState,
  type Offer,
} from '../../shared/business.js';
import type { Color } from '../../shared/types.js';
import { landmarkOf } from '../board/landmarks.js';
import { sightHtml } from '../board/sights.js';
import { play } from '../sound.js';
import type { Shell } from '../tableShell.js';
import { $, el, esc, modal, setHtml } from '../ui.js';

export type PublicBusiness = BusinessState & { serverNow: number };

/** The colour class of a square: its group's, or its kind's. */
export const toneOf = (i: number): string => {
  const d = SQUARES[i];
  return d.kind === 'city' ? `g-${d.group}` : `g-${d.kind}`;
};
const buildings = (level: number): string => (level === HOTEL ? '🏨' : '🏠'.repeat(level));

/** The title deed of a square, as on the back of its card: its landmark, what it costs and what it earns. `tip`: a line about buying it. */
export function deedHtml(s: PublicBusiness, i: number, nameOf: (c: Color) => string, tip = ''): string {
  const d = deedAt(i)!;
  const level = s.level[i];
  const set = siblings(i);
  const owner = s.owner[i];
  const owned = owner ? set.filter((j) => s.owner[j] === owner).length : 0;
  const row = (label: string, value: string, on: boolean) => `<tr${on ? ' class="on"' : ''}><th scope="row">${label}</th><td>${value}</td></tr>`;
  let rows = '';
  if (d.kind === 'city') {
    const full = hasSet(s, i);
    rows =
      row('Rent', rupees(d.rent[0]), Boolean(owner) && !level && !full) +
      row('Whole colour', rupees(d.rent[0] * 2), full && !level) +
      [1, 2, 3, 4].map((n) => row('🏠'.repeat(n), rupees(d.rent[n]), level === n)).join('') +
      row('🏨 Hotel', rupees(d.rent[HOTEL]), level === HOTEL);
  } else if (d.kind === 'station') rows = STATION_RENT.map((r, n) => row(`${n + 1} station${n ? 's' : ''}`, rupees(r), owned === n + 1)).join('');
  else rows = UTILITY_RENT.map((r, n) => row(n ? 'Both' : 'One of them', `dice × ${rupees(r)}`, owned === n + 1)).join('');
  const boom = boomOf(s);
  return `
    <div class="deed ${toneOf(i)}${s.mortgaged[i] ? ' deed-pledged' : ''}">
      <header><span class="deed-icon">${d.icon}</span><b>${esc(d.name)}</b><span class="deed-price">${rupees(d.price)}</span></header>
      <div class="deed-view">${sightHtml(i)}<small>${esc(landmarkOf(i)?.name ?? '')}</small></div>
      <table>${rows}</table>
      <footer>${d.kind === 'city' ? `A house costs ${rupees(d.house)} · ` : ''}Pledge for ${rupees(mortgageValue(i))}${boom > 1 ? ` · 📈 rents ×${boom} now` : ''}</footer>
      ${owner ? `<div class="deed-owner p-${owner}"><i></i>${esc(nameOf(owner))}${s.mortgaged[i] ? ' · 🔒 pledged, no rent' : ''}</div>` : ''}
      ${tip ? `<div class="deed-tip">${tip}</div>` : ''}
    </div>`;
}

/** Whose each square of this one's colour is, as dots. */
const setDots = (s: BusinessState, i: number): string => `<span class="set-dots">${siblings(i).map((j) => `<i class="${s.owner[j] ? `p-${s.owner[j]}` : ''}${j === i ? ' me' : ''}"></i>`).join('')}</span>`;

const inOrder = (list: readonly number[]): number[] => {
  const key = (i: number) => {
    const d = SQUARES[i];
    return d.kind === 'city' ? GROUPS.indexOf(d.group) : d.kind === 'station' ? 20 : 30;
  };
  return [...list].sort((a, b) => key(a) - key(b) || a - b);
};

export interface Sheet {
  /** The game moved on: show it as it is now. */
  refresh: () => void;
  close: () => void;
  open: () => boolean;
}

/** Everyone's property, and the buttons to build, sell and pledge your own. */
export function openDeeds(sh: Shell<PublicBusiness>, start?: Color): Sheet {
  let tab = start ?? sh.me() ?? sh.now().seats[0].color;
  const body = el('<div class="props-sheet"></div>');
  const paint = () => {
    const s = sh.now();
    const mine = tab === sh.me();
    const can = mine && sh.canAct();
    const phase = s.turn.phase;
    const list = inOrder(ownedBy(s, tab));
    const btn = (act: string, i: number, label: string, on: boolean, hint: string) => `<button class="chip pr-btn" data-act="${act}" data-square="${i}"${on ? '' : ' disabled'} aria-label="${esc(hint)}" title="${esc(hint)}">${label}</button>`;
    const rows = list
      .map((i) => {
        const d = deedAt(i)!;
        const free = can && (phase === 'roll' || phase === 'manage');
        const raise = can && (free || phase === 'buy' || phase === 'debt');
        const rent = d.kind === 'utility' ? `dice × ${rupees(UTILITY_RENT[siblings(i).filter((j) => s.owner[j] === tab).length - 1])}` : rupees(rentFor(s, i, 0));
        const buttons = !mine
          ? ''
          : [
              hasSet(s, i) && s.level[i] < HOTEL && !s.mortgaged[i] ? btn('build', i, `＋${s.level[i] === 4 ? '🏨' : '🏠'} ${rupees(buildCost(i))}`, free && canBuild(s, tab, i), `Build in ${d.name} for ${rupees(buildCost(i))}`) : '',
              s.level[i] ? btn('sell', i, `− ${s.level[i] === HOTEL ? '🏨' : '🏠'} +${rupees(buildCost(i) / 2)}`, raise && canSell(s, tab, i), `Sell a building in ${d.name} for ${rupees(buildCost(i) / 2)}`) : '',
              s.mortgaged[i] ? btn('redeem', i, `🔓 ${rupees(redeemCost(i))}`, free && canRedeem(s, tab, i), `Pay ${d.name}'s pledge back for ${rupees(redeemCost(i))}`) : canMortgage(s, tab, i) ? btn('mortgage', i, `🔒 +${rupees(mortgageValue(i))}`, raise, `Pledge ${d.name} for ${rupees(mortgageValue(i))}`) : '',
            ].join('');
        return `<li class="prop-row ${toneOf(i)}${s.mortgaged[i] ? ' pledged' : ''}"><span class="pr-icon">${d.icon}</span><span class="pr-name"><b>${esc(d.name)}</b><small>${s.mortgaged[i] ? 'Pledged: no rent' : `Rent ${rent}`} ${buildings(s.level[i])}</small></span>${setDots(s, i)}<span class="pr-acts">${buttons}</span></li>`;
      })
      .join('');
    const debt = s.debt && phase === 'debt' && can ? `<p class="debt-line">You owe <b>${rupees(s.debt.amount)}</b> and have <b>${rupees(s.cash[tab] ?? 0)}</b>. Sell or pledge something: it is paid the moment you can.</p>` : '';
    setHtml(
      body,
      `<div class="who-tabs" role="tablist">${s.seats.map((x) => `<button class="who-btn p-${x.color}${x.color === tab ? ' on' : ''}" role="tab" aria-selected="${x.color === tab}" data-tab="${x.color}"><span class="own-dot"></span>${esc(sh.who(x.color))}</button>`).join('')}</div>
      ${debt}
      <p class="worth-line"><b>${rupees(s.cash[tab] ?? 0)}</b> in cash · worth <b>${rupees(netWorth(s, tab))}</b> in all${s.passes[tab] ? ` · 🎟️ ×${s.passes[tab]}` : ''}</p>
      ${rows ? `<ul class="prop-list">${rows}</ul>` : `<p class="muted center">${mine ? 'You own nothing yet: land on a free square to buy it.' : 'Nothing yet.'}</p>`}
      ${mine && list.length ? '<p class="muted small">Own a whole colour to double its rent and build houses on it, evenly. A pledged square earns nothing until you pay it back.</p>' : ''}`,
    );
  };
  body.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b || b.disabled) return;
    if (b.dataset.tab) {
      tab = b.dataset.tab as Color;
      play('tap');
      return paint();
    }
    if (b.dataset.act) void sh.act({ act: b.dataset.act as 'build', square: Number(b.dataset.square) });
  };
  paint();
  const m = modal({ title: '🏘️ Property', body, actions: [{ label: 'Close' }] });
  const open = () => m.root.isConnected && !m.root.classList.contains('out');
  return { refresh: () => open() && paint(), close: m.close, open };
}

const CASH_STEPS = [-1000, -100, 100, 1000] as const;

/** Puts an offer together: who with, what for what, and money on either side. */
export function openTrade(sh: Shell<PublicBusiness>, with_?: Color): Sheet {
  const me = sh.me()!;
  const others = () => playersIn(sh.now()).filter((c) => c !== me);
  let to = with_ ?? others().find((c) => ownedBy(sh.now(), c).length) ?? others()[0];
  const give = new Set<number>();
  const want = new Set<number>();
  /** What I add to it; negative: what they do. */
  let cash = 0;
  const body = el('<div class="trade-sheet"></div>');
  const offer = (): Offer => ({ from: me, to, give: [...give], want: [...want], giveCash: Math.max(0, cash), wantCash: Math.max(0, -cash) });
  const worth = (list: Iterable<number>, money: number) => [...list].reduce((n, i) => n + (sh.now().mortgaged[i] ? mortgageValue(i) : deedAt(i)!.price), money);
  const paint = () => {
    const s = sh.now();
    const pickList = (c: Color, on: Set<number>, side: string) => {
      const list = inOrder(ownedBy(s, c));
      if (!list.length) return '<p class="muted small center">No property</p>';
      return list
        .map((i) => {
          const ok = canTrade(s, c, i);
          return `<button class="tr-deed ${toneOf(i)}${on.has(i) ? ' on' : ''}" data-side="${side}" data-square="${i}" aria-pressed="${on.has(i)}"${ok ? '' : ' disabled title="Sell its colour’s buildings first"'}><span>${deedAt(i)!.icon}</span><b>${esc(deedAt(i)!.name)}</b>${s.mortgaged[i] ? '🔒' : ''}${setDots(s, i)}</button>`;
        })
        .join('');
    };
    const left = MAX_OFFERS - s.turn.offers;
    const problem = offerProblem(s, offer());
    setHtml(
      body,
      `<div class="who-tabs">${others().map((c) => `<button class="who-btn p-${c}${c === to ? ' on' : ''}" data-to="${c}" aria-pressed="${c === to}"><span class="own-dot"></span>${esc(sh.nameOf(c))}</button>`).join('')}</div>
      <div class="tr-cols">
        <section><h3>You give</h3>${pickList(me, give, 'give')}</section>
        <section><h3>You get</h3>${pickList(to, want, 'want')}</section>
      </div>
      <div class="tr-cash"><span>${CASH_STEPS.slice(0, 2).map((n) => `<button class="chip" data-cash="${n}" aria-label="${rupees(-n)} less from you">−${-n}</button>`).join('')}</span><b>${cash > 0 ? `You add ${rupees(cash)}` : cash < 0 ? `They add ${rupees(-cash)}` : 'No money'}</b><span>${CASH_STEPS.slice(2).map((n) => `<button class="chip" data-cash="${n}" aria-label="${rupees(n)} more from you">+${n}</button>`).join('')}</span></div>
      <p class="muted small center">You give ${rupees(worth(give, Math.max(0, cash)))} worth and get ${rupees(worth(want, Math.max(0, -cash)))} worth. ${left} offer${left === 1 ? '' : 's'} left this turn.</p>`,
    );
    const send = $<HTMLButtonElement>(m.root, '.modal-actions .btn-primary');
    send.disabled = Boolean(problem) || !sh.canAct() || left <= 0;
  };
  body.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b || b.disabled) return;
    play('tap');
    if (b.dataset.to) {
      to = b.dataset.to as Color;
      want.clear();
    }
    if (b.dataset.square) {
      const set = b.dataset.side === 'give' ? give : want;
      const i = Number(b.dataset.square);
      if (!set.delete(i)) set.add(i);
    }
    if (b.dataset.cash) cash += Number(b.dataset.cash);
    clamp();
    paint();
  };
  /** Only what is still theirs (or mine) to trade, and only money that is there. */
  const clamp = () => {
    const s = sh.now();
    for (const i of give) if (!canTrade(s, me, i)) give.delete(i);
    for (const i of want) if (!canTrade(s, to, i)) want.delete(i);
    cash = Math.max(-(s.cash[to] ?? 0), Math.min(s.cash[me] ?? 0, cash));
  };
  const m = modal({
    title: '🤝 Offer a trade',
    body,
    actions: [
      { label: 'Cancel' },
      {
        label: 'Send offer',
        kind: 'primary',
        onClick: () => {
          const o = offer();
          void sh.act({ act: 'offer', to: o.to, give: o.give, want: o.want, giveCash: o.giveCash, wantCash: o.wantCash });
        },
      },
    ],
  });
  paint();
  const open = () => m.root.isConnected && !m.root.classList.contains('out');
  return {
    refresh: () => {
      if (!open()) return;
      if (!others().includes(to)) return m.close();
      clamp();
      paint();
    },
    close: m.close,
    open,
  };
}

/** What is in an offer, one side, for the one who is asked. */
export function offerSide(s: PublicBusiness, list: readonly number[], money: number): string {
  const items = inOrder(list).map((i) => `<li class="tr-deed on ${toneOf(i)}"><span>${deedAt(i)!.icon}</span><b>${esc(deedAt(i)!.name)}</b>${s.mortgaged[i] ? '🔒' : ''}</li>`);
  if (money) items.push(`<li class="tr-deed on money"><span>💵</span><b>${rupees(money)}</b></li>`);
  return `<ul>${items.join('')}</ul>`;
}

/** Whether there is anything on the table to trade: two players with a square to give between them. */
export const anyTrade = (s: PublicBusiness, me: Color): boolean => DEEDS.some((i) => s.owner[i] === me && canTrade(s, me, i)) || playersIn(s).some((c) => c !== me && DEEDS.some((i) => canTrade(s, c, i)));

/** Cities of a colour, for its name in a sentence. */
export const groupName = (i: number): string => {
  const d = SQUARES[i];
  return d.kind === 'city' ? groupSquares(d.group).map((j) => SQUARES[j].name).join(', ') : '';
};
