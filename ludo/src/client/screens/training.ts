import { materialOf, moveFrom, parseFen, play as playMove, sanOf, toFen, type Side } from '../../shared/chess/rules.js';
import { takenBy } from '../../shared/chess/duel.js';
import { lessonOf, positionOf } from '../../shared/chess/lessons.js';
import { openingOf } from '../../shared/chess/openings.js';
import { HELPS, VERDICT_INFO, type CoachNote, type Report, type TrainingView } from '../../shared/chess/school.js';
import { skillOf } from '../../shared/chess/skills.js';
import { styleOf } from '../../shared/chess/styles.js';
import { trapOf } from '../../shared/chess/traps.js';
import { THEMES } from '../../shared/themes.js';
import { showError } from '../app.js';
import { sleep } from '../board/animate.js';
import { ChanceChart } from '../chess/chanceChart.js';
import { chessFrame, sparkle, takenHtml, type Frame, type FrameButton } from '../chess/frame.js';
import { stepCard, takeStep } from '../chess/steps.js';
import { setTheme } from '../look.js';
import { emit } from '../net.js';
import { go } from '../router.js';
import { play } from '../sound.js';
import { state, subscribe, update } from '../store.js';
import { centreIn, confirmDialog, el, esc, modal, setHtml } from '../ui.js';

/** Starts a training game and goes to it. */
export async function startTraining(req: object): Promise<boolean> {
  const r = await emit<TrainingView>('chess:start', req);
  if (!r.ok || !r.data) {
    showError(r.ok ? 'INTERNAL' : r.error);
    return false;
  }
  update({ training: r.data });
  go('training', undefined, true);
  return true;
}

/** Goes to a game that is there already: the one going on, or an old one to look at again. */
export async function openTraining(gameId: string): Promise<void> {
  const r = await emit<TrainingView>('chess:open', { gameId });
  if (!r.ok || !r.data) return showError(r.ok ? 'INTERNAL' : r.error);
  update({ training: r.data });
  go('training', undefined, true);
}

const END: Record<string, readonly [string, string]> = {
  mate: ['Checkmate!', 'You are mated'],
  resign: ['They gave up', 'You gave up'],
  goal: ['Done!', ''],
};
const DRAWN: Record<string, string> = { stalemate: 'Stalemate', material: 'A draw: not enough left to mate', fifty: 'A draw: fifty quiet moves', repetition: 'A draw: the same position three times' };

/** A game against the computer with the teacher beside it, and afterwards a look back at it. */
export function trainingScreen(root: HTMLElement): () => void {
  let v = state.training;
  if (!v) {
    queueMicrotask(() => go('school'));
    return () => {};
  }
  // Each game has another board, like everywhere else.
  setTheme(THEMES[[...v.id].reduce((n, c) => n + c.charCodeAt(0), 0) % THEMES.length].id);
  let gone = false;
  /** The moves on the board. */
  let shown: string[] = [];
  /** Looking back: the move on the board (-1: before the first), or null while playing. */
  let at: number | null = null;
  let chart: ChanceChart | null = null;
  let reported = false;
  let sent = false;

  const purpose = v.purpose;
  const name = (): string => {
    if (!v!.purpose) return `${styleOf(v!.style).name}, ${styleOf(v!.style).title.toLowerCase()}`;
    if (v!.purpose.kind === 'trap') return 'A trap';
    return v!.purpose.kind === 'opening' ? (openingOf(v!.purpose.id)?.name ?? '') : (lessonOf(v!.purpose.id)?.title ?? '');
  };
  const back = () => {
    if (!purpose) return go('school');
    // An exercise ends when you walk away from it; a game waits for you.
    if (v!.phase !== 'over') void emit('chess:resign', { gameId: v!.id });
    if (purpose.kind === 'lesson') return go('lesson', { id: purpose.id });
    go('school', { tab: purpose.kind === 'trap' ? 'traps' : 'openings' });
  };
  const f: Frame = chessFrame(root, {
    eyebrow: purpose?.kind === 'trap' ? '🪤 Trap' : purpose?.kind === 'opening' ? '📖 Opening' : purpose?.kind === 'lesson' ? '🎯 Lesson' : 'Training game',
    title: name(),
    side: v.you,
    back,
    menu: () => menu(),
    mine: (): Side | null => (at === null && !sent && v!.phase === 'you' ? v!.you : null),
    onMove: (uci) => void move(uci),
  });

  // ---------- what I do ----------

  async function move(uci: string): Promise<void> {
    shown.push(uci);
    sent = true;
    f.board.show({});
    f.board.refresh();
    const r = await emit('chess:move', { gameId: v!.id, version: v!.version, uci });
    sent = false;
    if (r.ok || gone) return f.board.refresh();
    // The server saw it differently: its word counts.
    showError(r.error);
    shown = [];
    const now = await emit<TrainingView>('chess:open', { gameId: v!.id });
    if (now.ok && now.data) update({ training: now.data });
  }

  const say = async (event: 'chess:again' | 'chess:keep' | 'chess:hint'): Promise<void> => {
    play('tap');
    const r = await emit(event, { gameId: v!.id, version: v!.version }, 12_000);
    if (!r.ok && r.error !== 'STALE_VERSION') showError(r.error);
  };

  function menu(): void {
    const body = el('<div class="menu-list"></div>');
    const m = modal({ title: name(), body, actions: [{ label: 'Close' }] });
    const item = (label: string, fn: () => void, cls = '') => {
      const b = el<HTMLButtonElement>(`<button class="menu-item ${cls}">${label}</button>`);
      b.onclick = () => {
        m.close();
        fn();
      };
      body.appendChild(b);
    };
    if (v!.phase !== 'over' && !purpose) {
      body.appendChild(el('<div class="menu-heading">🦉 How much should I talk?</div>'));
      for (const h of HELPS) item(`${h.icon} ${h.name}${h.id === v!.help ? ' ✓' : ''}<small class="muted"> · ${h.text}</small>`, () => void emit('chess:talk', { help: h.id }));
    }
    item('↺ Turn the board', () => f.board.turn(f.board.side === 'w' ? 'b' : 'w'));
    if (v!.phase !== 'over') item(purpose ? '⏹ Stop this exercise' : '🏳️ Give up', () => void giveUp(), 'danger-text');
  }

  async function giveUp(): Promise<void> {
    if (!purpose && !(await confirmDialog('Give up this game?', 'You can look at it together with the Professor afterwards.', 'Give up', true))) return;
    const r = await emit('chess:resign', { gameId: v!.id });
    if (!r.ok) return showError(r.error);
    // An exercise is simply over; there is nothing to look back at.
    if (purpose) back();
  }

  // ---------- showing it ----------

  function render(): void {
    const view = v!;
    const ucis = view.moves.map((m) => m.uci);
    const goesOn = shown.length <= ucis.length && shown.every((u, i) => u === ucis[i]);
    if (at === null) {
      if (goesOn && shown.length && ucis.length - shown.length <= 2) for (const u of ucis.slice(shown.length)) void f.board.move(u);
      else if (!goesOn || ucis.length !== shown.length) jump(ucis.length);
      shown = ucis;
    }
    cards(view);
    strip(view);
    if (at !== null) return look();
    if (view.phase === 'over') return void over(view);
    f.root.dataset.phase = view.phase;
    const notes: CoachNote[] = [...(view.hint ? [view.hint] : []), ...view.say];
    f.say(notes.length ? notes : [quiet(view)]);
    buttons(view);
    f.board.refresh();
  }

  /** The position after so many moves, at once. */
  function jump(plies: number): void {
    let p = parseFen(v!.start);
    let last: [number, number] | null = null;
    for (const m of v!.moves.slice(0, plies)) {
      const mv = moveFrom(p, m.uci)!;
      p = playMove(p, mv);
      last = [mv.from, mv.to];
    }
    f.board.set(p, { last });
  }

  const quiet = (view: TrainingView): CoachNote => {
    if (view.phase === 'judging') return { tone: 'info', text: 'Let me see…' };
    if (view.phase === 'cpu') return { tone: 'info', text: `${styleOf(view.style).name} is thinking.` };
    return { tone: 'info', text: view.help === 'after' ? 'I’ll keep quiet until the game is over. Good luck!' : 'Your move. What do they want? Checks, captures, threats?' };
  };

  function cards(view: TrainingView): void {
    const s = styleOf(view.style);
    const p = parseFen(view.fen);
    const taken = takenBy(view.moves, view.start);
    const mine = view.you === 'w' ? taken.white : taken.black;
    const theirs = view.you === 'w' ? taken.black : taken.white;
    const lead = materialOf(p.board, view.you) - materialOf(p.board, view.you === 'w' ? 'b' : 'w');
    const busy = view.phase === 'cpu' || view.phase === 'judging';
    setHtml(
      f.them,
      `<span class="ct-face">${s.face}</span><span class="ct-who"><b>${esc(s.name)}</b><small>${view.strength}${busy ? ' · <span class="dots" aria-label="thinking"><i></i><i></i><i></i></span>' : ''}</small></span>${takenHtml(theirs, -lead)}${view.chat ? `<span class="ct-chat">${esc(view.chat)}</span>` : ''}`,
    );
    setHtml(f.me, `<span class="ct-who"><b>${esc(state.user?.username ?? 'You')}</b><small>${view.opening ? `📖 ${esc(view.opening)}` : view.you === 'w' ? 'White' : 'Black'}</small></span>${takenHtml(mine, lead)}`);
  }

  function strip(view: TrainingView): void {
    f.strip.hidden = view.moves.length === 0;
    const from = parseFen(view.start);
    const now = at ?? view.moves.length - 1;
    setHtml(
      f.strip,
      view.moves
        .map((m, i) => {
          const ply = i + (from.turn === 'b' ? 1 : 0);
          const n = ply % 2 === 0 || i === 0 ? `<span class="mv-n">${from.full + Math.floor(ply / 2)}${ply % 2 ? '…' : '.'}</span>` : '';
          const mark = m.verdict && m.verdict !== 'best' && m.verdict !== 'good' ? `<i class="mv-v v-${m.verdict}">${VERDICT_INFO[m.verdict].mark}</i>` : '';
          return `${n}<button class="mv${i === now ? ' on' : ''}" data-ply="${i}"${view.phase === 'over' ? '' : ' tabindex="-1"'}${m.verdict ? ` title="${VERDICT_INFO[m.verdict].name}"` : ''}>${esc(m.san)}${mark}</button>`;
        })
        .join(''),
    );
    centreIn(f.strip, f.strip.querySelector<HTMLElement>('.mv.on'));
  }
  f.strip.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.mv');
    if (b && v!.phase === 'over') seek(Number(b.dataset.ply));
  };

  function buttons(view: TrainingView): void {
    const list: FrameButton[] = [];
    if (view.phase === 'wrong') {
      list.push({ id: 'again', label: '↩ Try again', onClick: () => void say('chess:again') }, { id: 'keep', label: 'Leave it', onClick: () => void say('chess:keep') });
    } else {
      const left = view.hintsLeft;
      list.push({ id: 'hint', label: left ? `💡 Hint<small> ${left} left</small>` : '💡 No more hints', kind: 'ghost', disabled: !left || view.phase !== 'you', onClick: () => void say('chess:hint') });
      if (purpose) list.push({ id: 'stop', label: view.purpose?.kind === 'trap' && view.moves.length > view.given + 2 ? 'Next' : 'Stop', kind: view.moves.length > view.given + 2 ? 'primary' : 'ghost', onClick: () => void stop() });
    }
    f.buttons(list);
  }

  async function stop(): Promise<void> {
    await emit('chess:resign', { gameId: v!.id });
    if (purpose?.kind === 'trap') return void (await nextTrap());
    back();
  }
  async function nextTrap(): Promise<void> {
    const next = state.school?.traps.find((t) => !t.learned && t.id !== purpose?.id);
    if (!next || !(await startTraining({ trap: next.id }))) go('school', { tab: 'traps' });
  }

  // ---------- afterwards ----------

  async function over(view: TrainingView): Promise<void> {
    f.root.dataset.phase = 'over';
    if (!view.result) return back();
    if (!reported) {
      reported = true;
      const { score } = view.result;
      await sleep(shown.length ? 900 : 0);
      if (gone) return;
      play(score === 1 ? 'win' : score === 0 ? 'lose' : 'draw');
      if (score === 1) sparkle(root);
    }
    f.say([]);
    const { result, report } = view;
    const title = result.score === 0.5 ? (DRAWN[result.how] ?? 'A draw') : (END[result.how]?.[result.score === 1 ? 0 : 1] ?? '');
    f.talk.innerHTML = report ? reportHtml(view, title, report) : `<h2 class="rp-title">${title}</h2>`;
    f.talk.scrollTop = 0;
    f.talk.querySelectorAll<HTMLElement>('[data-step]').forEach((b) => (b.onclick = () => void takeStep(report!.next[Number(b.dataset.step)])));
    f.talk.querySelectorAll<HTMLElement>('[data-ply]').forEach((b) => (b.onclick = () => seek(Number(b.dataset.ply))));
    f.buttons(
      purpose?.kind === 'lesson'
        ? [{ id: 'on', label: result.score === 1 ? 'Back to the lesson' : '↻ Once more', onClick: () => (result.score === 1 ? go('lesson', { id: purpose.id, after: true }) : void startTraining({ lesson: purpose.id, step: lessonOf(purpose.id)!.steps.findIndex((s) => s.kind === 'play' && toFen(positionOf(s.at)) === view.start) })) }, { id: 'look', label: '🔍 Look back', onClick: () => seek(firstMoment(view)) }]
        : [{ id: 'look', label: '🔍 Look back', onClick: () => seek(firstMoment(view)) }, { id: 'more', label: '♟️ Play again', kind: 'ghost', onClick: () => void startTraining({ style: view.style, side: view.you === 'w' ? 'b' : 'w' }) }],
    );
  }

  const firstMoment = (view: TrainingView): number => view.report?.moments[0] ?? 0;

  /** Looks at the game after a move; the last one is the end again. */
  function seek(ply: number): void {
    at = Math.max(-1, Math.min(v!.moves.length - 1, ply));
    render();
  }

  function look(): void {
    const view = v!;
    const i = at!;
    const m = view.moves[i];
    jump(i + 1);
    const before = positionBefore(i);
    const played = m && moveFrom(before, m.uci);
    const best = m?.best && m.best !== m.uci ? moveFrom(before, m.best) : undefined;
    const mine = m && i >= view.given && before.turn === view.you;
    const note: CoachNote = !m
      ? { tone: 'info', text: 'The start of the game.' }
      : {
          tone: m.note?.tone ?? 'info',
          title: `${before.full}${before.turn === 'w' ? '.' : '…'} ${m.san}${m.verdict ? ` · ${VERDICT_INFO[m.verdict].name}` : ''}`,
          text: `${m.note ? `${m.note.later && m.note.more ? m.note.more : m.note.text}` : mine ? 'A move without a problem.' : `${styleOf(view.style).name}’s move.`}${best ? ` Better was ${sanOf(before, best)}.` : ''}`,
          ...(!m.note?.later && m.note?.more && { more: m.note.more }),
        };
    if (!chart) chart = new ChanceChart(view.moves, view.you, view.report?.moments ?? [], seek);
    f.say([note]);
    f.talk.prepend(chart.el);
    chart.at(i);
    f.board.show(best ? { arrows: [[best.from, best.to]], tone: 'good' } : played && m.note?.arrows?.length ? { arrows: m.note.arrows, tone: 'bad' } : {});
    const moments = view.report?.moments ?? [];
    const next = moments.find((x) => x > i);
    f.buttons([
      { id: 'prev', label: '◀', kind: 'ghost', disabled: i < 0, onClick: () => seek(i - 1) },
      { id: 'next', label: '▶', kind: 'ghost', disabled: i >= view.moves.length - 1, onClick: () => seek(i + 1) },
      ...(next !== undefined ? [{ id: 'moment', label: '⚡ Key move', kind: 'primary' as const, onClick: () => seek(next) }] : []),
      {
        id: 'done',
        label: 'Summary',
        kind: 'ghost',
        onClick: () => {
          at = null;
          shown = [];
          render();
        },
      },
    ]);
  }

  function positionBefore(i: number) {
    let p = parseFen(v!.start);
    for (const m of v!.moves.slice(0, i)) p = playMove(p, moveFrom(p, m.uci)!);
    return p;
  }

  const offStore = subscribe((changed) => {
    if (gone) return;
    // Back after a lost connection: the game may have moved on.
    if (changed.includes('online') && state.online && v && v.phase !== 'over') void emit<TrainingView>('chess:open', { gameId: v.id }).then((r) => r.ok && r.data && update({ training: r.data }));
    if (!changed.includes('training') || !state.training || state.training.id !== v!.id) return;
    const was = v!;
    v = state.training;
    if (v.version < was.version) {
      v = was;
      return;
    }
    if (v.phase === 'wrong' && was.phase !== 'wrong') play('oops');
    else if (v.say.some((n) => n.tone === 'star') && !was.say.some((n) => n.tone === 'star')) {
      play('insight');
      sparkle(root);
    }
    if (at === null) render();
  });

  const keys = (e: KeyboardEvent) => {
    if (at === null || (e.target as Element).closest?.('.csq, input')) return;
    if (e.key === 'ArrowLeft') seek(at - 1);
    if (e.key === 'ArrowRight') seek(at + 1);
  };
  document.addEventListener('keydown', keys);
  // An old game is opened to be looked at: its result is known.
  if (v.phase === 'over') reported = true;
  jump(v.moves.length);
  shown = v.moves.map((m) => m.uci);
  render();
  return () => {
    gone = true;
    document.removeEventListener('keydown', keys);
    offStore();
    f.destroy();
  };
}

function reportHtml(view: TrainingView, title: string, r: Report): string {
  const diff = r.rating.after - r.rating.before;
  const bad = (['blunder', 'mistake', 'inaccuracy'] as const).map((k) => [k, r.counts[k] ?? 0] as const);
  const chips = (list: readonly string[], cls: string) => list.map((id) => `<span class="badge ${cls}">${skillOf(id as never).icon} ${skillOf(id as never).name}</span>`).join('');
  const trap = view.purpose?.kind === 'trap' ? trapOf(view.purpose.id) : undefined;
  return `
    <section class="report">
      <h2 class="rp-title">${title}</h2>
      <div class="rp-row">
        <div class="rp-stat"><b>${r.accuracy}%</b><small>accuracy</small></div>
        <div class="rp-stat"><b>${r.rating.after}${r.rating.counted && diff ? `<i class="${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '▲' : '▼'}${Math.abs(diff)}</i>` : ''}</b><small>${r.rating.counted ? 'your rating' : 'rating (not counted)'}</small></div>
        ${bad.map(([k, n]) => `<div class="rp-stat"><b class="v-${k}">${n}</b><small>${k === 'inaccuracy' ? 'not quite' : `${k}s`}</small></div>`).join('')}
      </div>
      <p class="rp-moral">🦉 ${esc(trap?.learn ?? r.moral)}</p>
      ${r.learned.length ? `<div class="rp-chips"><small>Learned in this game</small>${chips(r.learned, 'badge-ok')}</div>` : ''}
      ${r.missed.length ? `<div class="rp-chips"><small>To work on</small>${chips(r.missed.slice(0, 4), '')}</div>` : ''}
      <h3>What next?</h3>
      <div class="steps">${r.next.map((s, i) => stepCard(s, i)).join('')}</div>
    </section>`;
}

