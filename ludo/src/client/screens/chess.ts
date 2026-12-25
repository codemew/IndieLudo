import { CLOCKS, END_TEXT, takenBy, type ChessEvent, type ChessState } from '../../shared/chess/duel.js';
import { inCheck, materialOf, parseFen, squareOf, toFen, type Side } from '../../shared/chess/rules.js';
import type { TableAction } from '../../shared/tables.js';
import type { Color, Seat } from '../../shared/types.js';
import { sleep } from '../board/animate.js';
import { ChessBoard, chessStage } from '../chess/board.js';
import { takenHtml } from '../chess/frame.js';
import { serverTime } from '../clock.js';
import { play } from '../sound.js';
import { tableScreen, type Shell, type TableGame } from '../tableShell.js';
import { esc, setHtml } from '../ui.js';

type PublicChess = ChessState & { serverNow: number };

const sideOf = (c: Color | undefined): Side => (c === 'black' ? 'b' : 'w');

/** "4:05", and tenths in the last twenty seconds. */
export function clockFace(ms: number): string {
  const s = Math.max(0, ms) / 1000;
  if (s < 20) return `0:${s < 10 ? '0' : ''}${(Math.floor(s * 10) / 10).toFixed(1)}`;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

/** Chess between two people: the board, the clocks and the draw offers. No help of any kind. */
function makeChess(sh: Shell<PublicChess>): TableGame<PublicChess, ChessEvent> {
  const { acts } = sh;
  let mine = false;
  let low = false;
  const me = sh.me();
  const board = new ChessBoard(sh.stage, {
    side: sideOf(me),
    mine: () => (mine && sh.canAct() ? sideOf(sh.me()) : null),
    onMove: (uci) => {
      sent = uci;
      void sh.act({ act: 'move', uci }).then(async () => {
        // Refused (or lost on the way): the piece goes back.
        await sleep(700);
        if (sent !== uci || sh.gone()) return;
        sent = null;
        if (sh.now().moves.at(-1)?.uci !== uci) place(sh.now());
      });
    },
  });
  /** My own move is on the board already when the server's word of it comes. */
  let sent: string | null = null;

  const left = (s: PublicChess, c: Color): number => {
    const running = !s.finished && s.seats[s.turn.seat].color === c;
    return (s.clock[c] ?? 0) - (running ? serverTime() - s.clockAt : 0);
  };
  const tick = setInterval(() => {
    const s = sh.now();
    if (!s || s.finished) return;
    for (const { color } of s.seats) {
      const face = sh.chip(color)?.querySelector<HTMLElement>('.ck');
      if (!face) continue;
      const ms = left(s, color);
      const text = clockFace(ms);
      if (face.textContent !== text) face.textContent = text;
      const urgent = ms < 20_000 && s.seats[s.turn.seat].color === color;
      face.classList.toggle('ck-low', urgent);
      if (urgent && color === sh.me() && !low) {
        low = true;
        play('error');
      }
    }
  }, 100);

  /** How many moves the board shows (-1: nothing yet). */
  let drawn = -1;
  function place(s: PublicChess): void {
    const last = s.moves.at(-1)?.uci;
    board.set(s.fen, { last: last ? [squareOf(last.slice(0, 2)), squareOf(last.slice(2, 4))] : null });
    drawn = s.moves.length;
  }

  return {
    out: '🏳️ gave up',
    surrender: 'Your opponent wins.',
    sub: (s, seat: Seat) => {
      const taken = takenBy(s.moves);
      const white = seat.color === 'white';
      const p = parseFen(s.fen);
      const lead = materialOf(p.board, white ? 'w' : 'b') - materialOf(p.board, white ? 'b' : 'w');
      return `<span class="ck">${clockFace(left(s, seat.color))}</span>${takenHtml(white ? taken.white : taken.black, lead)}`;
    },
    hint: (s) => (inCheck(parseFen(s.fen)) ? '❗ You are in check' : `You are ${sideOf(sh.me()) === 'w' ? 'White' : 'Black'}. Tap a piece, then a square.`),

    async play(work, e) {
      switch (e.type) {
        case 'chess': {
          const own = sent === e.uci;
          sent = null;
          work.moves.push({ uci: e.uci, san: e.san });
          if (!own) await board.move(e.uci);
          drawn = work.moves.length;
          break;
        }
        case 'drawOffer':
          play('bid');
          if (e.color !== sh.me()) sh.callout('🤝 A draw?', `${sh.nameOf(e.color)} offers a draw`, 1500);
          break;
        case 'drawRefused':
          if (e.color !== sh.me()) sh.callout('No draw', `${sh.nameOf(e.color)} plays on`, 1200);
          break;
        case 'gameOver':
          await sleep(500);
          break;
        default:
          break;
      }
    },

    render(s) {
      // What was just animated is there already; anything else (a reload, a gap) is set at once.
      if (drawn !== s.moves.length || toFen(board.pos).split(' ')[0] !== s.fen.split(' ')[0]) place(s);
      board.refresh();
      if (s.finished && s.end) sh.callout(s.end.winner ? `${s.end.winner === 'white' ? 'White' : 'Black'} wins` : 'A draw', END_TEXT[s.end.how], 1500);
    },

    controls(s, canAct) {
      mine = canAct;
      board.refresh();
      const seat = sh.me();
      if (!seat || s.finished) return setHtml(acts, s.finished ? '' : `<span class="muted small">${CLOCKS[s.rules.clock ?? 2].name} · ${CLOCKS[s.rules.clock ?? 2].minutes} min + ${CLOCKS[s.rules.clock ?? 2].plus} s</span>`);
      const bot = s.seats.some((x) => x.controller === 'bot');
      if (s.offer && s.offer !== seat) return setHtml(acts, `<span class="offer-text">🤝 ${esc(sh.nameOf(s.offer))} offers a draw</span><button class="btn btn-small btn-primary" data-say="accept">Accept</button><button class="btn btn-small" data-say="refuse">No</button>`);
      setHtml(acts, bot ? '' : `<button class="btn btn-small" data-say="offer"${s.offer || s.moves.length < 2 ? ' disabled' : ''}>🤝 ${s.offer ? 'Draw offered' : 'Offer a draw'}</button>`);
    },

    destroy() {
      clearInterval(tick);
      board.destroy();
    },
  };
}

export function chessScreen(root: HTMLElement): () => void {
  return tableScreen<PublicChess, ChessEvent>(root, 'chess', {
    stage: () => chessStage(),
    // My own card below the board, like at a real one.
    order: (s, me) => {
      const near = me ?? 'white';
      return [s.seats.find((x) => x.color !== near)!.color, near];
    },
    make: (sh) => {
      const game = makeChess(sh);
      sh.acts.onclick = (e) => {
        const b = (e.target as Element).closest<HTMLElement>('[data-say]');
        // A word about a draw may be said while the other one is thinking.
        const say: Record<string, TableAction> = { offer: { act: 'offer' }, accept: { act: 'accept' }, refuse: { act: 'refuse' } };
        if (b) void sh.act(say[b.dataset.say!]);
      };
      return game;
    },
  });
}
