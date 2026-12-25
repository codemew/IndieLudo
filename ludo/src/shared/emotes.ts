/** Quick reactions, shown as a bubble at the sender's place, and things to throw at another player. Everyone in the game sees them, whatever the game. */
export const REACTIONS = [
  { id: 'clap', icon: '👏', name: 'Applause' },
  { id: 'laugh', icon: '😂', name: 'Laughing' },
  { id: 'wow', icon: '😱', name: 'Shocked' },
  { id: 'cry', icon: '😭', name: 'Crying' },
  { id: 'angry', icon: '😤', name: 'Fuming' },
  { id: 'fire', icon: '🔥', name: 'On fire' },
  { id: 'please', icon: '🙏', name: 'Please, a six!' },
  { id: 'cool', icon: '😎', name: 'Too easy' },
] as const;

/** `splat`: what is left where it lands. */
export const THROWS = [
  { id: 'tomato', icon: '🍅', name: 'Tomato', splat: '💥' },
  { id: 'egg', icon: '🥚', name: 'Egg', splat: '🍳' },
  { id: 'chappal', icon: '🩴', name: 'Chappal', splat: '💫' },
  { id: 'flowers', icon: '💐', name: 'Flowers', splat: '🌸' },
  { id: 'heart', icon: '❤️', name: 'Heart', splat: '💖' },
  { id: 'water', icon: '🎈', name: 'Water balloon', splat: '💦' },
] as const;

export type ReactionId = (typeof REACTIONS)[number]['id'];
export type ThrowId = (typeof THROWS)[number]['id'];
export type EmoteId = ReactionId | ThrowId;

export const isThrow = (id: string): id is ThrowId => THROWS.some((t) => t.id === id);
export const isReaction = (id: string): id is ReactionId => REACTIONS.some((r) => r.id === id);

/** Emotes per person: a few in a row, then one every couple of seconds. */
export const EMOTE_LIMITS = { burst: 4, perSecond: 0.5 } as const;
