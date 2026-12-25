import { lessonOf } from '../../shared/chess/lessons.js';
import { openingOf } from '../../shared/chess/openings.js';
import { gameOf } from '../../shared/chess/games.js';
import type { Step } from '../../shared/chess/school.js';
import { skillOf } from '../../shared/chess/skills.js';
import { styleOf } from '../../shared/chess/styles.js';
import { go } from '../router.js';
import { startTraining } from '../screens/training.js';
import { play } from '../sound.js';
import { esc } from '../ui.js';

/** A suggestion of the teacher's: what it is called, and what it looks like. */
export function stepInfo(s: Step): { icon: string; kind: string; title: string } {
  switch (s.kind) {
    case 'cards':
      return { icon: '🩹', kind: 'Your mistakes', title: `Fix ${s.count} position${s.count === 1 ? '' : 's'} from your games` };
    case 'lesson':
      return { icon: lessonOf(s.id)?.icon ?? '🎓', kind: 'Lesson', title: lessonOf(s.id)?.title ?? '' };
    case 'style': {
      const x = styleOf(s.id);
      return { icon: x.face, kind: 'Next opponent', title: `Play ${x.name}, ${x.title.toLowerCase()}` };
    }
    case 'trap':
      return { icon: '🪤', kind: 'Trap', title: 'Can you avoid it?' };
    case 'opening':
      return { icon: '📖', kind: 'Opening', title: openingOf(s.id)?.name ?? '' };
    case 'drill':
      return { icon: skillOf(s.skill).icon, kind: 'Exercises', title: skillOf(s.skill).name };
    case 'game':
      return { icon: '🏛️', kind: 'Classic game', title: gameOf(s.id)?.title ?? '' };
  }
}

export function stepCard(s: Step, i: number): string {
  const x = stepInfo(s);
  return `<button class="step" data-step="${i}"><span class="step-icon">${x.icon}</span><span class="step-main"><small>${x.kind}</small><b>${esc(x.title)}</b><span>${esc(s.why)}</span></span><span class="step-go" aria-hidden="true">›</span></button>`;
}

/** Off to it. */
export async function takeStep(s: Step): Promise<void> {
  play('tap');
  switch (s.kind) {
    case 'cards':
      return go('drill', { cards: true });
    case 'lesson':
      return go('lesson', { id: s.id });
    case 'style':
      return go('school', { style: s.id });
    case 'trap':
      return void (await startTraining({ trap: s.id }));
    case 'opening':
      return go('school', { opening: s.id });
    case 'drill':
      return go('drill', { skill: s.skill });
    case 'game':
      return go('classic', { id: s.id });
  }
}
