import { START_FEN, playLine, toFen, uciOf, type Side } from '../../shared/chess/rules.js';
import { gameOf } from '../../shared/chess/games.js';
import type { CoachNote } from '../../shared/chess/school.js';
import { chessFrame } from '../chess/frame.js';
import { Solver } from '../chess/solver.js';
import { go } from '../router.js';
import { centreIn, esc, setHtml } from '../ui.js';

const plyOf = (key: string): number => (parseInt(key, 10) - 1) * 2 + (key.endsWith('b') ? 1 : 0);

/** A classic game, move by move with notes; at its great moments the player looks for the move. */
export function classicScreen(root: HTMLElement, params?: Record<string, unknown>): () => void {
  const g = gameOf(String(params?.id ?? ''));
  if (!g) {
    queueMicrotask(() => go('school'));
    return () => {};
  }
  const { moves, before } = playLine(START_FEN, g.moves);
  const sans = g.moves.split(' ');
  const notes = new Map(Object.entries(g.notes).map(([k, v]) => [plyOf(k), v]));
  const asks = new Map(Object.entries(g.ask).map(([k, v]) => [plyOf(k), v]));
  /** How many moves are on the board, and up to where the reader has come. */
  let at = 0;
  let seen = 0;
  let gone = false;
  let asking = false;
  let playing: ReturnType<typeof setTimeout> | null = null;
  const f = chessFrame(root, {
    eyebrow: '🏛️ Classic game',
    title: g.title,
    side: g.hero,
    back: () => go('school', { tab: 'classics' }),
    mine: (): Side | null => solver.mine(),
    onMove: (uci) => void solver.tried(uci),
  });
  const solver = new Solver(f, () => [{ id: 'skip', label: 'Skip', kind: 'ghost', onClick: () => void solver.reveal() }]);
  const card = (name: string, won: boolean) => `<span class="ct-who"><b>${esc(name)}</b></span>${won ? '<span class="ct-lead">👑</span>' : ''}`;
  f.them.innerHTML = card(g.hero === 'w' ? g.black : g.white, g.result === (g.hero === 'w' ? '0-1' : '1-0'));
  f.me.innerHTML = card(g.hero === 'w' ? g.white : g.black, g.result === (g.hero === 'w' ? '1-0' : '0-1'));

  function strip(): void {
    f.strip.hidden = false;
    // What comes is not shown before it is played: there may be something to find.
    setHtml(f.strip, sans.slice(0, seen).map((s, i) => `${i % 2 ? '' : `<span class="mv-n">${i / 2 + 1}.</span>`}<button class="mv${i === at - 1 ? ' on' : ''}" data-ply="${i}">${esc(s)}${notes.has(i) || asks.has(i) ? '<i class="mv-v">•</i>' : ''}</button>`).join(''));
    centreIn(f.strip, f.strip.querySelector<HTMLElement>('.mv.on'));
  }
  f.strip.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.mv');
    if (!b || asking) return;
    stop();
    jump(Number(b.dataset.ply) + 1);
  };

  const words = (): CoachNote[] => {
    if (!at) return [{ tone: 'idea', title: `${g.white} – ${g.black}`, text: `${g.where}. ${g.about}` }];
    const i = at - 1;
    const n = `${Math.floor(i / 2) + 1}${i % 2 ? '…' : '.'} ${sans[i]}`;
    if (at === moves.length) return [{ tone: 'star', title: g.moral, text: `${n}. ${notes.get(i) ?? ''} ${g.result === '1/2-1/2' ? 'Draw.' : `${g.result === '1-0' ? g.white : g.black} won.`}` }];
    const told = notes.get(i) ?? asks.get(i)?.[1];
    return [{ tone: asks.has(i) ? 'good' : 'info', title: n, text: told ?? '' }];
  };

  function jump(n: number): void {
    at = Math.max(0, Math.min(moves.length, n));
    seen = Math.max(seen, at);
    f.board.set(at < moves.length ? before[at] : playLine(START_FEN, g!.moves).end, { last: at ? [moves[at - 1].from, moves[at - 1].to] : null });
    paint();
  }

  function paint(): void {
    strip();
    f.say(words());
    f.buttons([
      { id: 'prev', label: '◀', kind: 'ghost', disabled: !at, onClick: () => (stop(), jump(at - 1)) },
      { id: 'next', label: '▶', disabled: at >= moves.length, onClick: () => (stop(), void forward()) },
      { id: 'auto', label: playing ? '⏸ Pause' : '⏩ Play', kind: 'ghost', disabled: at >= moves.length, onClick: () => (playing ? (stop(), paint()) : start()) },
    ]);
  }

  async function forward(): Promise<void> {
    if (asking || at >= moves.length) return;
    const ask = at >= seen ? asks.get(at) : undefined;
    if (ask) {
      stop();
      asking = true;
      const here = at;
      await solver.solve({ fen: toFen(before[here]), moves: [uciOf(moves[here])], ask: { tone: 'idea', title: '🔎 Your turn', text: ask[0] }, done: { tone: 'good', title: sans[here], text: ask[1] } }, { flip: false });
      asking = false;
      if (gone) return;
      at = here + 1;
      seen = Math.max(seen, at);
      return paint();
    }
    const n = at;
    at++;
    seen = Math.max(seen, at);
    paint();
    await f.board.move(uciOf(moves[n]));
  }

  function start(): void {
    const tick = async (): Promise<void> => {
      await forward();
      if (gone || asking || playing === null) return;
      // A note takes a moment to read.
      const told = at > 0 && (notes.has(at - 1) || asks.has(at - 1));
      playing = at >= moves.length ? null : setTimeout(() => void tick(), told ? 4200 : 1100);
      paint();
    };
    playing = setTimeout(() => void tick(), 0);
    paint();
  }
  function stop(): void {
    if (playing) clearTimeout(playing);
    playing = null;
  }
  const keys = (e: KeyboardEvent) => {
    if (asking || (e.target as Element).closest?.('.csq')) return;
    if (e.key === 'ArrowLeft') jump(at - 1);
    if (e.key === 'ArrowRight') void forward();
  };
  document.addEventListener('keydown', keys);
  jump(0);
  return () => {
    gone = true;
    stop();
    document.removeEventListener('keydown', keys);
    solver.destroy();
    f.destroy();
  };
}
