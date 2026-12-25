import { moveFromSan, playLine, sanOf, squareOf, toFen, uciOf, type Pos, type Side } from '../../shared/chess/rules.js';
import { LESSONS, lessonOf, positionOf, type Step } from '../../shared/chess/lessons.js';
import type { CoachNote, Drill } from '../../shared/chess/school.js';
import { gameOf } from '../../shared/chess/games.js';
import { STAGES } from '../../shared/chess/skills.js';
import { showError } from '../app.js';
import { chessFrame, sparkle, type FrameButton } from '../chess/frame.js';
import { Solver, riddleOf } from '../chess/solver.js';
import { emit } from '../net.js';
import { go } from '../router.js';
import { play } from '../sound.js';
import { state, update } from '../store.js';
import { esc } from '../ui.js';
import { startTraining } from './training.js';

/** Where each lesson was left, so coming back from a game goes on there. */
const left = new Map<string, number>();

/** A lesson: things to look at, moves to find, questions, exercises, and positions to play out. */
export function lessonScreen(root: HTMLElement, params?: Record<string, unknown>): () => void {
  const lesson = lessonOf(String(params?.id ?? ''));
  if (!lesson) {
    queueMicrotask(() => go('school'));
    return () => {};
  }
  let gone = false;
  let step = Math.min(left.get(lesson.id) ?? 0, lesson.steps.length - 1);
  // Back from playing a position out: on to what comes next.
  if (params?.after) step++;
  let drill: { list: Drill[]; at: number; ok: number } | null = null;
  const stage = STAGES[lesson.stage - 1];
  const f = chessFrame(root, {
    eyebrow: `${stage.icon} ${stage.name}`,
    title: lesson.title,
    side: 'w',
    back: () => go('school', { tab: 'lessons' }),
    mine: (): Side | null => solver.mine(),
    onMove: (uci) => void solver.tried(uci),
  });
  const solver = new Solver(f);
  f.them.classList.add('ct-dots');
  f.me.hidden = true;

  const next: FrameButton = { id: 'next', label: 'Next', onClick: () => to(step + 1) };

  function to(n: number): void {
    step = n;
    left.set(lesson!.id, n);
    drill = null;
    play('tap');
    show();
  }

  function dots(): void {
    f.them.innerHTML = `<span class="lesson-dots" role="progressbar" aria-valuemin="0" aria-valuemax="${lesson!.steps.length}" aria-valuenow="${Math.min(step, lesson!.steps.length)}" aria-label="Part ${Math.min(step + 1, lesson!.steps.length)} of ${lesson!.steps.length}">${lesson!.steps.map((_, i) => `<i class="${i < step ? 'done' : i === step ? 'on' : ''}"></i>`).join('')}</span>`;
  }

  const place = (at: string, flip = false): Pos => {
    const p = positionOf(at);
    f.board.set(p);
    f.board.turn(flip || p.turn === 'b' ? 'b' : 'w');
    return p;
  };

  function show(): void {
    if (gone) return;
    dots();
    const s = lesson!.steps[step];
    if (!s) return finished();
    f.root.dataset.kind = s.kind;
    if (s.kind === 'show') {
      const p = positionOf(s.at);
      f.board.set(p);
      f.board.turn(s.flip ? 'b' : 'w');
      f.say([{ tone: 'idea', text: s.text, ...(s.marks && { marks: s.marks.split(' ').map(squareOf) }), ...(s.arrows && { arrows: s.arrows.split(' ').map((a) => [squareOf(a.slice(0, 2)), squareOf(a.slice(2))] as [number, number]) }) }]);
      f.board.refresh();
      return f.buttons([next]);
    }
    if (s.kind === 'find') return void find(s);
    if (s.kind === 'quiz') return quiz(s);
    if (s.kind === 'puzzles') return void puzzles(s);
    // To be played out against the computer.
    place(s.at);
    if (s.goal === 'win' && s.at.includes(' b ')) f.board.turn('w');
    f.say([{ tone: 'idea', title: '♟️ Play it out', text: s.text }]);
    f.buttons([{ id: 'play', label: 'Play it', onClick: () => void startTraining({ lesson: lesson!.id, step }) }, { ...next, label: 'Skip', kind: 'ghost' }]);
  }

  async function find(s: Extract<Step, { kind: 'find' }>): Promise<void> {
    const p = positionOf(s.at);
    const line = playLine(p, s.line).moves.map(uciOf);
    const here = step;
    await solver.solve({
      fen: toFen(p),
      moves: line,
      also: s.also?.map((x) => uciOf(moveFromSan(p, x)!)),
      ask: { tone: 'idea', title: `🔎 ${p.turn === 'w' ? 'White' : 'Black'} to move`, text: s.text },
      hint: s.hint,
      done: { tone: 'good', title: `✓ ${sanOf(p, moveFromSan(p, s.line.split(' ')[0])!)}`, text: s.why },
    });
    if (!gone && step === here) f.buttons([next]);
  }

  function quiz(s: Extract<Step, { kind: 'quiz' }>): void {
    if (s.at) place(s.at, s.at.includes(' b ') && !s.at.includes('8/8/8/8/8 b'));
    const ask: CoachNote = { tone: 'idea', title: '❓ What do you think?', text: s.text };
    f.say([ask]);
    const box = document.createElement('div');
    box.className = 'quiz';
    box.innerHTML = s.options.map((o, i) => `<button class="quiz-opt" data-i="${i}">${esc(o)}</button>`).join('');
    f.talk.appendChild(box);
    f.buttons([]);
    box.onclick = (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('.quiz-opt');
      if (!b || b.disabled) return;
      b.disabled = true;
      if (Number(b.dataset.i) !== s.right) {
        play('oops');
        b.classList.add('no');
        return;
      }
      play('insight');
      b.classList.add('yes');
      box.querySelectorAll<HTMLButtonElement>('.quiz-opt').forEach((x) => (x.disabled = true));
      const why = document.createElement('p');
      why.className = 'quiz-why';
      why.textContent = s.why;
      box.appendChild(why);
      f.talk.scrollTop = f.talk.scrollHeight;
      f.buttons([next]);
    };
  }

  async function puzzles(s: Extract<Step, { kind: 'puzzles' }>): Promise<void> {
    const here = step;
    f.buttons([]);
    const r = await emit<Drill[]>('chess:drill', { skill: s.skill, count: s.count });
    if (gone || step !== here) return;
    if (!r.ok || !r.data?.length) {
      if (!r.ok) showError(r.error);
      return f.buttons([next]);
    }
    drill = { list: r.data, at: 0, ok: 0 };
    for (const d of r.data) {
      drill.at++;
      f.title(`Exercise ${drill.at} of ${r.data.length}`, lesson!.title);
      const riddle = riddleOf(d, f);
      const out = await solver.solve(riddle);
      if (gone || step !== here) return;
      if (out.ok) drill.ok++;
      void emit('chess:solved', { id: d.id, from: d.from, ok: out.ok });
      await new Promise<void>((resolve) => f.buttons([{ id: 'on', label: drill!.at < r.data!.length ? 'Next one' : 'Next', onClick: resolve }]));
      if (gone || step !== here) return;
    }
    f.title(`${stage.icon} ${stage.name}`, lesson!.title);
    to(step + 1);
  }

  function finished(): void {
    left.delete(lesson!.id);
    void emit('chess:lesson', { id: lesson!.id });
    if (state.school && !state.school.lessons.includes(lesson!.id)) update({ school: { ...state.school, lessons: [...state.school.lessons, lesson!.id] } });
    play('win');
    sparkle(root);
    const i = LESSONS.indexOf(lesson!);
    const after = LESSONS[i + 1];
    const classic = lesson!.game ? gameOf(lesson!.game) : undefined;
    f.root.dataset.kind = 'done';
    f.say([
      { tone: 'star', title: `${lesson!.icon} ${lesson!.title}: done`, text: lesson!.gives },
      ...(classic ? [{ tone: 'info' as const, title: '🏛️ A classic game to go with it', text: `${classic.title}: ${classic.white} against ${classic.black}, ${classic.where}.` }] : []),
    ]);
    f.buttons([
      ...(after ? [{ id: 'after', label: `Next: ${after.title}`, onClick: () => reopen(after.id) }] : []),
      ...(classic ? [{ id: 'classic', label: '🏛️ Look at the game', kind: 'ghost' as const, onClick: () => go('classic', { id: classic.id }) }] : []),
      { id: 'home', label: 'Back to school', kind: 'ghost' as const, onClick: () => go('school') },
    ]);
  }

  /** The same screen again with another lesson (the router keeps a screen that is showing already). */
  function reopen(id: string): void {
    go('school');
    go('lesson', { id });
  }

  show();
  return () => {
    gone = true;
    solver.destroy();
    f.destroy();
  };
}

