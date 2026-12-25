import type { Side } from '../../shared/chess/rules.js';
import type { CoachNote, Drill } from '../../shared/chess/school.js';
import { openingOf } from '../../shared/chess/openings.js';
import { isSkill, skillOf } from '../../shared/chess/skills.js';
import { showError } from '../app.js';
import { chessFrame, sparkle } from '../chess/frame.js';
import { Solver, riddleOf } from '../chess/solver.js';
import { emit } from '../net.js';
import { go } from '../router.js';
import { play } from '../sound.js';
import { state } from '../store.js';

const BATCH = 8;

/** Exercises, one after the other: of one skill, a mix of what the player needs, or their own mistakes. */
export function drillScreen(root: HTMLElement, params?: Record<string, unknown>): () => void {
  const cards = params?.cards === true;
  const skill = isSkill(params?.skill) ? params.skill : undefined;
  const opening = typeof params?.opening === 'string' ? openingOf(params.opening) : undefined;
  const title = opening ? opening.name : cards ? 'Your mistakes' : skill ? skillOf(skill).name : 'Mixed exercises';
  let gone = false;
  let score = { ok: 0, done: 0, all: 0 };
  let rating = state.school?.puzzles ?? 0;
  const from = rating;
  const f = chessFrame(root, {
    eyebrow: cards ? '🩹 From your games' : '🧩 Exercises',
    title,
    side: 'w',
    back: () => go('school', { tab: cards ? 'plan' : opening ? 'openings' : 'skills' }),
    mine: (): Side | null => solver.mine(),
    onMove: (uci) => void solver.tried(uci),
  });
  const solver = new Solver(f);
  f.me.hidden = true;
  const marks: ('ok' | 'no' | '')[] = [];
  const bar = () => {
    f.them.innerHTML = `<span class="lesson-dots">${marks.map((m, i) => `<i class="${m || (i === score.done ? 'on' : '')}">${m === 'ok' ? '✓' : m === 'no' ? '✗' : ''}</i>`).join('')}</span>${cards ? '' : `<span class="drill-rating">🧩 ${rating}</span>`}`;
  };
  f.them.classList.add('ct-dots');

  async function run(): Promise<void> {
    f.say([{ tone: 'info', text: 'Looking for the right positions…' }]);
    f.buttons([]);
    const r = await emit<Drill[]>('chess:drill', { count: BATCH, ...(cards ? { cards: true } : opening ? { opening: opening.id } : skill ? { skill } : {}) });
    if (gone) return;
    if (!r.ok) {
      showError(r.error);
      return go('school');
    }
    const list = r.data ?? [];
    if (!list.length) return nothing();
    score = { ok: 0, done: 0, all: list.length };
    marks.splice(0, marks.length, ...list.map(() => '' as const));
    for (const d of list) {
      bar();
      const out = await solver.solve(riddleOf(d, f));
      if (gone) return;
      marks[score.done] = out.ok ? 'ok' : 'no';
      if (out.ok) score.ok++;
      const s = await emit<{ rating: number; learned?: string; tip?: string }>('chess:solved', { id: d.id, from: d.from, ok: out.ok });
      if (gone) return;
      if (s.ok && s.data) {
        rating = s.data.rating || rating;
        const { learned, tip } = s.data;
        const told = f.talk.querySelector('.cnote-main p')?.textContent ?? '';
        const notes: CoachNote[] = [];
        if (learned && isSkill(learned)) {
          play('insight');
          sparkle(root);
          notes.push({ tone: 'star', title: `${skillOf(learned).icon} Learned: ${skillOf(learned).name.toLowerCase()}`, text: tip ?? '' });
        } else if (tip) notes.push({ tone: 'info', title: 'Remember', text: tip });
        f.say([{ tone: out.found ? 'good' : 'info', title: out.ok ? '✓ Solved' : out.found ? 'Found it' : 'That was the way', text: told }, ...notes]);
      }
      score.done++;
      bar();
      await new Promise<void>((resolve) => f.buttons([{ id: 'on', label: score.done < score.all ? 'Next' : 'Finish', onClick: resolve }]));
      if (gone) return;
    }
    finished();
  }

  function finished(): void {
    if (score.ok === score.all) {
      play('win');
      sparkle(root);
    }
    const diff = rating - from;
    f.say([
      { tone: score.ok * 2 >= score.all ? 'star' : 'info', title: `${score.ok} of ${score.all} at the first try`, text: cards ? 'What you solved comes back in a few days, then later and later, until you know it for good. The others come back tomorrow.' : `${diff ? `Your exercise rating went ${diff > 0 ? 'up' : 'down'} by ${Math.abs(diff)}, to ${rating}. ` : ''}The next ones will be ${score.ok * 2 >= score.all ? 'a little harder' : 'a little easier'}.` },
    ]);
    f.buttons([{ id: 'more', label: 'More of them', onClick: () => void run() }, { id: 'home', label: 'Back to school', kind: 'ghost', onClick: () => go('school') }]);
  }

  function nothing(): void {
    f.board.set('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    f.them.innerHTML = '';
    f.say([{ tone: 'good', title: 'Nothing to do here', text: cards ? 'All your mistakes are dealt with for today. New ones come from your next games.' : 'You have seen all of these. Try another skill.' }]);
    f.buttons([{ id: 'home', label: 'Back to school', onClick: () => go('school') }]);
  }

  void run();
  return () => {
    gone = true;
    solver.destroy();
    f.destroy();
  };
}
