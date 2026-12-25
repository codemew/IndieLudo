import type { Cell } from '../../shared/board.js';
import { avatarFace } from '../../shared/avatars.js';
import { isOut } from '../../shared/games.js';
import { LAST_SQUARE, outcomeOf, squareAt, stepsOf, type SnakesEvent, type SnakesState, type Surprise } from '../../shared/snakes.js';
import { LADDER_MS, ROLL_MS, SHIFT_MS, SNAKE_MS, SNAKES_STEP_MS, SURPRISE_MS } from '../../shared/tables.js';
import type { Color, Seat } from '../../shared/types.js';
import { fly, follow, hop, sleep } from '../board/animate.js';
import { BoardDice } from '../board/boardDice.js';
import { PieceLayer } from '../board/pieces.js';
import { boxHtml } from '../board/props.js';
import { ladderLine, snakeCurve, snakeHead, snakesBoardSvg, snakesSlices } from '../board/serpents.js';
import { vibrate } from '../haptics.js';
import { play, playStep } from '../sound.js';
import { tableScreen, type Shell, type TableGame } from '../tableShell.js';
import { $, el, esc, setHtml } from '../ui.js';

type PublicSnakes = SnakesState & { serverNow: number };

export const SURPRISE_INFO: Record<Surprise, { icon: string; name: string; text: string }> = {
  rocket: { icon: '🚀', name: 'Rocket!', text: 'Up 10 squares' },
  banana: { icon: '🍌', name: 'Banana peel!', text: 'Slips back 4 squares' },
  antidote: { icon: '🧪', name: 'Antidote!', text: 'The next snake won’t bite' },
  swap: { icon: '🔀', name: 'Swap!', text: 'Changes places' },
  freeze: { icon: '❄️', name: 'Freeze!', text: 'Misses a turn' },
  again: { icon: '🎲', name: 'Lucky roll!', text: 'Rolls again' },
};

/** Where a piece stands: on its square, or in the row of pieces waiting at the start. */
export function snakesCell(s: Pick<SnakesState, 'seats' | 'pos'>, color: Color, n = s.pos[color] ?? 0): Cell {
  if (n > 0) return squareAt(n);
  return [0.05 + s.seats.findIndex((x) => x.color === color) * 0.68, 10.02];
}

const gift = (n: number): string => {
  const [x, y] = squareAt(n);
  return `<div class="gift" data-square="${n}">${boxHtml({ x: x + 0.24, y: y + 0.36, w: 0.52, d: 0.5, h: 0.42, cls: 'gift-box', top: '<b></b>' })}</div>`;
};

function makeSnakes(sh: Shell<PublicSnakes>): TableGame<PublicSnakes, SnakesEvent> {
  const { stage, root, acts } = sh;
  const pieces = new PieceLayer($(root, '#tokens'));
  const props = $(root, '#props');
  const marks = $(root, '#marks');
  const dice = new BoardDice($(root, '#props'), { x: 7.95, y: 10.5, size: 0.84 });
  let thrown = '';

  for (const seat of sh.now().seats) {
    const human = seat.controller !== 'bot';
    pieces.add(seat.color, { label: `${seat.username}'s piece`, face: human ? avatarFace(seat.avatar, seat.username) : '🤖' });
  }

  const place = (s: PublicSnakes): void => {
    const cells = new Map<Color, Cell>();
    for (const { color } of s.seats) if (!s.surrendered?.includes(color)) cells.set(color, snakesCell(s, color));
    pieces.place(cells, s.finished ? null : s.seats[s.turn.seat].color);
    for (const { color } of s.seats) {
      const b = pieces.get(color)!;
      b.classList.toggle('iced', s.frozen.includes(color));
      b.classList.toggle('shielded', Boolean(s.antidotes[color]));
    }
  };

  const boxes = (s: PublicSnakes): void => {
    const have = new Set([...props.querySelectorAll<HTMLElement>('.gift')].map((b) => Number(b.dataset.square)));
    for (const n of s.boxes) if (!have.delete(n)) props.appendChild(el(gift(n)));
    for (const n of have) props.querySelector(`.gift[data-square="${n}"]`)?.remove();
  };

  /** A big picture of what a box held, over the board. */
  const reveal = (kind: Surprise, who: string): void => {
    const info = SURPRISE_INFO[kind];
    const c = el(`<div class="reveal rv-${kind}"><span class="reveal-rays" aria-hidden="true"></span><span class="reveal-icon">${info.icon}</span><b>${info.name}</b><small>${esc(who)}</small></div>`);
    sh.hud.querySelectorAll('.reveal').forEach((x) => x.remove());
    sh.hud.appendChild(c);
    setTimeout(() => c.remove(), SURPRISE_MS + 200);
  };

  const mover = (color: Color): HTMLElement => pieces.get(color)!;

  async function walk(work: PublicSnakes, e: Extract<SnakesEvent, { type: 'move' }>): Promise<void> {
    const path = stepsOf(e.from, e.steps).map((n) => squareAt(n));
    await hop(mover(e.color), snakesCell(work, e.color, e.from), path, { stepMs: SNAKES_STEP_MS, startAt: pieces.spot(e.color), onStep: (i) => playStep(i) });
    work.pos[e.color] = e.to;
  }

  return {
    surrender: 'Your piece leaves the board, and the others play on.',
    sub: (s, seat: Seat) => {
      const n = s.pos[seat.color] ?? 0;
      const extra = `${s.antidotes[seat.color] ? ` 🧪${s.antidotes[seat.color]! > 1 ? s.antidotes[seat.color] : ''}` : ''}${s.frozen.includes(seat.color) ? ' ❄️' : ''}`;
      return `${n ? `<span class="at-sq">${n}</span>` : 'At the start'}${extra}`;
    },
    hint: (s) => (s.turn.phase === 'picking' ? 'Which die do you want?' : s.turn.sixes ? `🎲 Roll again! ${s.turn.sixes === 2 ? '(a third six loses the turn)' : ''}` : 'Roll the dice!'),

    async play(work, e, next) {
      const me = sh.me();
      switch (e.type) {
        case 'roll': {
          thrown = e.dice.join();
          play('dice');
          await dice.throw(e.dice, ROLL_MS);
          if (e.dice.length === 1 && e.dice[0] === 6) play('six');
          break;
        }
        case 'move':
          await walk(work, e);
          await sleep(60);
          break;
        case 'ladder': {
          play('ladder');
          vibrate(20);
          sh.ring(squareAt(e.from), e.color);
          await follow(mover(e.color), ladderLine([e.from, e.to]), LADDER_MS, 'climb');
          work.pos[e.color] = e.to;
          sh.burst(squareAt(e.to), e.color);
          break;
        }
        case 'snake': {
          const head = props.querySelector<HTMLElement>(`.snake-head[data-from="${e.from}"]`);
          play('snake');
          vibrate([30, 40, 60]);
          head?.classList.add('bite');
          const [x, y] = squareAt(e.from);
          stage.zoom(x, y, 1.1, SNAKE_MS);
          stage.jolt(5);
          await follow(mover(e.color), snakeCurve([e.from, e.to]), SNAKE_MS, 'swallow');
          head?.classList.remove('bite');
          work.pos[e.color] = e.to;
          sh.burst(squareAt(e.to), e.color);
          break;
        }
        case 'antidote': {
          play('safe');
          const head = props.querySelector<HTMLElement>(`.snake-head[data-from="${e.square}"]`);
          head?.classList.add('dizzy');
          work.antidotes[e.color] = Math.max(0, (work.antidotes[e.color] ?? 1) - 1);
          sh.callout('🧪 Antidote!', `The snake can’t hurt ${e.color === me ? 'you' : sh.nameOf(e.color)}`, 1100);
          await sleep(1100);
          head?.classList.remove('dizzy');
          break;
        }
        case 'surprise': {
          const box = props.querySelector<HTMLElement>(`.gift[data-square="${e.square}"]`);
          box?.classList.add('open');
          play('gift');
          const target = e.target ? sh.nameOf(e.target) : '';
          const info = SURPRISE_INFO[e.surprise];
          const text = e.surprise === 'freeze' ? `${e.target === me ? 'You miss' : `${target} misses`} a turn` : e.surprise === 'swap' ? `${sh.who(e.color)} and ${e.target === me ? 'you' : target} change places` : info.text;
          reveal(e.surprise, text);
          await sleep(SURPRISE_MS);
          box?.remove();
          work.boxes = work.boxes.filter((b) => b !== e.square);
          if (e.surprise === 'freeze' && e.target) work.frozen = [...work.frozen, e.target];
          if (e.surprise === 'antidote') work.antidotes[e.color] = (work.antidotes[e.color] ?? 0) + 1;
          break;
        }
        case 'shift': {
          const from = snakesCell(work, e.color, e.from);
          work.pos[e.color] = e.to;
          play(e.by === 'rocket' ? 'bonus' : e.by === 'banana' ? 'slurp' : 'portal');
          const flight = fly(mover(e.color), from, snakesCell(work, e.color), SHIFT_MS);
          // A swap is both at once: the first one leaves, and the other follows close behind.
          if (e.by === 'swap' && next?.type === 'shift') await sleep(SHIFT_MS * 0.35);
          else await flight;
          break;
        }
        case 'bump': {
          play('bump');
          vibrate(e.victim === me ? 60 : 20);
          stage.jolt(6);
          const from = squareAt(e.from);
          sh.burst(from, e.victim);
          work.pos[e.victim] = e.to;
          await fly(mover(e.victim), from, snakesCell(work, e.victim), 750);
          break;
        }
        case 'box': {
          const b = el(gift(e.square));
          b.classList.add('drop');
          props.appendChild(b);
          work.boxes = [...work.boxes, e.square];
          return;
        }
        case 'skip':
          play('error');
          sh.callout('❄️ Frozen', `${sh.who(e.color)} miss${e.color === me ? '' : 'es'} a turn`, 800);
          work.frozen = work.frozen.filter((c) => c !== e.color);
          await sleep(800);
          break;
        case 'again':
          if (e.color === me) play('bonus');
          await sleep(500);
          return;
        case 'penalty':
          play('penalty');
          sh.callout('Three sixes!', `${sh.who(e.color)} lose${e.color === me ? '' : 's'} the turn`, 1000);
          await sleep(1000);
          break;
        case 'surrender':
          work.surrendered = [...(work.surrendered ?? []), e.color];
          break;
        case 'rank': {
          const reached = work.pos[e.color] === LAST_SQUARE && !isOut(work, e.color);
          work.ranks.push(e.color);
          if (!reached) return;
          play('home');
          vibrate([20, 50, 20, 50, 60]);
          stage.zoom(...squareAt(LAST_SQUARE), 1.2, 900);
          sh.burst(squareAt(LAST_SQUARE), e.color);
          sh.callout(e.rank === 1 ? '🏆 First to 100!' : '🏁 Made it!', sh.who(e.color), 900);
          await sleep(900);
          break;
        }
        default:
          break;
      }
      sh.show(work);
    },

    render(s) {
      place(s);
      boxes(s);
      const dieKey = s.turn.dice.join();
      // The last throw stays lying there; after a reload there is only the one waiting to be chosen from.
      if (dieKey && dieKey !== thrown) dice.show(s.turn.dice);
      else if (!thrown) dice.show([]);
    },

    controls(s, mine) {
      const color = s.seats[s.turn.seat].color;
      const picking = s.turn.phase === 'picking' && sh.me() === color && !s.finished;
      if (!picking) {
        setHtml(marks, '');
        setHtml(acts, `<button class="btn btn-primary btn-act" data-act="roll" id="roll"${mine ? '' : ' disabled'}>🎲 Roll${s.rules.pickDie ? ' two dice' : ''}</button>`);
        return;
      }
      // Both choices, with where each would take you: on the buttons and on the board.
      const from = s.pos[color] ?? 0;
      const say = (d: number) => {
        const at = stepsOf(from, d).at(-1)!;
        const end = outcomeOf(s, color, d);
        const what = end > at ? '🪜' : end < at ? '🐍' : s.boxes.includes(at) ? '🎁' : s.rules.bumps && s.seats.some((x) => x.color !== color && !isOut(s, x.color) && s.pos[x.color] === at) ? '👊' : '';
        return { at, end, what };
      };
      setHtml(
        acts,
        s.turn.dice
          .map((d, i) => {
            const { at, end, what } = say(d);
            return `<button class="btn btn-act pick-die" data-act="pick" data-index="${i}"${mine ? '' : ' disabled'} aria-label="Use the ${d}: to square ${end}"><b class="pd-n">${d}</b><span>→ ${at}${what ? ` ${what}` : ''}${end !== at ? ` ${end}` : ''}</span></button>`;
          })
          .join(''),
      );
      setHtml(
        marks,
        s.turn.dice
          .map((d, i) => {
            const { at } = say(d);
            const [x, y] = squareAt(at);
            return `<button class="sq-mark p-${color}" data-index="${i}" style="left:${x * 10}%;top:${(y / 11) * 100}%" aria-label="Go to square ${at}" tabindex="-1"><b>${d}</b></button>`;
          })
          .join(''),
      );
    },
  };
}

export function snakesScreen(root: HTMLElement): () => void {
  return tableScreen<PublicSnakes, SnakesEvent>(root, 'snakes', {
    stage: (s) => ({
      cols: 10,
      rows: 11,
      cls: 'board-snakes',
      headroom: 1.1,
      html: `
        ${snakesBoardSvg(s.snakes, s.ladders)}
        ${snakesSlices(s.snakes, s.ladders).map((x, i) => `<div class="lie-layer" style="--i:${i + 1}">${x}</div>`).join('')}
        <div class="mark-layer" id="marks"></div>
        <div class="prop-layer" id="props">
          ${s.snakes.map(([from], i) => `<div class="stand snake-head" data-from="${from}" style="--x:${squareAt(from)[0]};--y:${squareAt(from)[1]};--late:${((from * 7) % 10) / 4}s" aria-hidden="true">${snakeHead(i)}</div>`).join('')}
          <div class="stand goal" style="--x:${squareAt(LAST_SQUARE)[0]};--y:${squareAt(LAST_SQUARE)[1]}" aria-hidden="true">🏆</div>
        </div>
        <div class="token-layer" id="tokens"></div>`,
    }),
    make: (sh) => {
      const game = makeSnakes(sh);
      const pick = (t: EventTarget | null) => {
        const b = (t as Element).closest<HTMLElement>('[data-act], .sq-mark');
        if (!b || !sh.canAct()) return;
        void sh.act(b.dataset.index === undefined ? { act: 'roll' } : { act: 'pick', index: Number(b.dataset.index) });
      };
      sh.acts.onclick = (e) => pick(e.target);
      $(root, '#marks').onclick = (e) => pick(e.target);
      return game;
    },
  });
}
