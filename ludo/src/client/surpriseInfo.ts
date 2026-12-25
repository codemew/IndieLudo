import type { Surprise } from '../shared/snakes.js';

/** What was in the box, for people. */
export const SURPRISE_INFO: Record<Surprise, { icon: string; name: string; text: string }> = {
  rocket: { icon: '🚀', name: 'Rocket!', text: 'Up 10 squares' },
  banana: { icon: '🍌', name: 'Banana peel!', text: 'Slips back 4 squares' },
  antidote: { icon: '🧪', name: 'Antidote!', text: 'The next snake won’t bite' },
  swap: { icon: '🔀', name: 'Swap!', text: 'Changes places' },
  freeze: { icon: '❄️', name: 'Freeze!', text: 'Misses a turn' },
  again: { icon: '🎲', name: 'Lucky roll!', text: 'Rolls again' },
};
