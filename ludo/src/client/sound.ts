import { KEYS, storage } from './storage.js';

/**
 * A small WebAudio synth, so there are no sound files to load: mallets, bells, brass, thuds, wood
 * and air, through a little room (reverb) and a compressor that keeps loud moments from
 * clipping. iOS only lets an
 * AudioContext start inside a user gesture, so unlock() runs on the splash tap (and
 * on the first pointerdown as a backup); after that, sounds can play from socket events.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** What is sent here comes back with the sound of a room (null where the browser can't). */
let room: GainNode | null = null;
let muted = storage.get(KEYS.muted) === '1';

export type Sfx =
  // Any game
  | 'dice' | 'step' | 'turn' | 'tap' | 'error' | 'win' | 'lose' | 'draw' | 'emote' | 'throw' | 'splat' | 'love'
  // Ludo
  | 'capture' | 'home' | 'penalty' | 'bonus' | 'safe' | 'six' | 'six2' | 'slurp' | 'firstBlood' | 'wildcard' | 'land' | 'friendlyFire' | 'powerUp' | 'shieldBreak' | 'orb' | 'ghost' | 'astronaut' | 'portal'
  // Snakes & Ladders
  | 'snake' | 'ladder' | 'gift' | 'bump'
  // Business
  | 'cash' | 'pay' | 'buy' | 'build' | 'sell' | 'gavel' | 'bid' | 'card' | 'jail' | 'free' | 'deal' | 'bankrupt' | 'round'
  // Chess
  | 'place' | 'take' | 'castle' | 'check' | 'checkmate' | 'promote' | 'oops' | 'insight';

export function unlock(): void {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.5;
      buildRoom(ctx, master);
    }
    if (ctx.state !== 'running') void ctx.resume();
    // A silent buffer played inside the gesture is what actually unlocks iOS.
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    /* audio unavailable */
  }
}

/** The way out: through a compressor, with a short reverb beside it. Both are left out where the browser lacks them. */
function buildRoom(c: AudioContext, out: GainNode): void {
  let end: AudioNode = c.destination;
  if (typeof c.createDynamicsCompressor === 'function') {
    const squash = c.createDynamicsCompressor();
    squash.threshold.value = -14;
    squash.ratio.value = 5;
    squash.connect(c.destination);
    end = squash;
  }
  out.connect(end);
  if (typeof c.createConvolver !== 'function') return;
  // A small wooden room: noise that dies away in under a second.
  const len = Math.floor(c.sampleRate * 0.9);
  const echo = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = echo.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4);
  }
  const verb = c.createConvolver();
  verb.buffer = echo;
  room = c.createGain();
  room.gain.value = 0.22;
  room.connect(verb).connect(out);
}

/** The page's one audio context (unlocked by the first tap), for other audio that needs Web Audio. */
export function audioContext(): AudioContext | null {
  return ctx;
}

export function installUnlockListeners(): void {
  const once = () => unlock();
  window.addEventListener('pointerdown', once, { once: true, capture: true });
  // iOS suspends the context when the page is backgrounded.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') {
      window.addEventListener('pointerdown', once, { once: true, capture: true });
      void ctx.resume().catch(() => {});
    }
  });
}

export function isMuted(): boolean {
  return muted;
}

const muteListeners = new Set<(muted: boolean) => void>();

export function setMuted(m: boolean): void {
  muted = m;
  storage.set(KEYS.muted, m ? '1' : '0');
  for (const fn of muteListeners) fn(m);
}

/** Called with the new setting whenever sound is muted or unmuted (the lobby music follows it). */
export function onMuteChange(fn: (muted: boolean) => void): () => void {
  muteListeners.add(fn);
  return () => muteListeners.delete(fn);
}

/** Into the mix, and (`wet`) into the room as well. */
function send(node: AudioNode, wet: boolean): void {
  node.connect(master!);
  if (wet && room) node.connect(room);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, endFreq?: number, wet = false): void {
  if (!ctx || !master) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  send(g, wet);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** `endFreq`: the filter sweeps there: air rushing past. */
function noise(start: number, dur: number, vol = 0.25, freq = 2500, type: BiquadFilterType = 'bandpass', endFreq?: number, wet = false): void {
  if (!ctx || !master) return;
  const t = ctx.currentTime + start;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  // A sweep swells and fades; anything else is struck and dies away.
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (endFreq ? Math.sin((Math.PI * i) / len) : 1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t);
  if (endFreq) filter.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  filter.Q.value = 1.2;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(filter).connect(g);
  send(g, wet);
  src.start(t);
}

/** Wood's main resonances (Hz, sharpness, level) for a die clack; real clacks are struck noise, not tones. */
const WOOD_MODES: [number, number, number][] = [
  [560, 6, 1],
  [1080, 9, 0.55],
  [1720, 12, 0.22],
];

/**
 * One die hitting the table: a few milliseconds of noise rung through the wood's resonances,
 * plus a soft low thud for body. `pitch` varies it a little per hit (edge vs face).
 */
function clack(start: number, vol: number, pitch: number): void {
  if (!ctx || !master) return;
  const t = ctx.currentTime + start;
  const len = Math.floor(ctx.sampleRate * 0.06);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  const decay = ctx.sampleRate * 0.004;
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / decay);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  for (const [freq, q, level] of WOOD_MODES) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq * pitch;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = vol * level;
    src.connect(bp).connect(g);
    send(g, true);
  }
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 260;
  const body = ctx.createGain();
  body.gain.value = vol * 0.6;
  src.connect(lp).connect(body).connect(master);
  src.start(t);
}

// ---------- instruments ----------

/** A wooden bar struck with a soft mallet (a marimba): the note, two octaves up for the strike, and a tick. */
function mallet(freq: number, start = 0, vol = 0.24, dur = 0.34): void {
  tone(freq, start, dur, 'sine', vol, undefined, true);
  tone(freq * 4, start, dur * 0.28, 'sine', vol * 0.3);
  tone(freq * 9.2, start, 0.03, 'sine', vol * 0.12);
}

/** A small metal bell: partials that don't line up, ringing on. */
function bell(freq: number, start = 0, vol = 0.14, dur = 0.9): void {
  [1, 2.76, 5.4].forEach((m, i) => tone(freq * m, start, dur / (1 + i * 0.9), 'sine', vol / (1 + i * 1.6), undefined, true));
}

/** Something heavy landing. */
function thud(start = 0, vol = 0.3, freq = 95): void {
  tone(freq, start, 0.3, 'sine', vol, freq * 0.45);
  noise(start, 0.09, vol * 0.5, 320, 'lowpass');
}

/** A short brass stab: two saws a hair apart per note, softened by a triangle below. */
function brass(freqs: number[], start: number, dur: number, vol = 0.05, bend = 1): void {
  for (const f of freqs) {
    tone(f, start, dur, 'sawtooth', vol, f * bend, true);
    tone(f * 1.006, start, dur, 'sawtooth', vol * 0.7, f * 1.006 * bend, true);
    tone(f / 2, start, dur, 'triangle', vol * 1.1, (f / 2) * bend);
  }
}

/** Coins dropped on a table: quick bright pings, each its own. */
function coins(start: number, n: number, vol = 0.09): void {
  for (let i = 0; i < n; i++) {
    const at = start + i * 0.055 + Math.random() * 0.03;
    bell(2100 + Math.random() * 1500, at, vol * (1 - (i / n) * 0.5), 0.28);
  }
}

/** The notes of a pentatonic scale going up: whatever is played, it sounds like a tune. */
const SCALE = [392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093];

/** A piece landing on its `i`th square: each a note higher than the last, so a long move climbs. */
export function playStep(i: number): void {
  if (!ready()) return;
  mallet(SCALE[Math.min(i, SCALE.length - 1)], 0, 0.2, 0.2);
  noise(0, 0.03, 0.12, 1500);
}

/** Whether a sound can play now; asks the browser to wake the audio up if not. */
function ready(): boolean {
  if (muted || !ctx) return false;
  if (ctx.state === 'running') return true;
  void ctx.resume().catch(() => {});
  return false;
}

const SOUNDS: Record<Sfx, () => void> = {
  dice() {
    // A wooden die bouncing on a table: clacks that come closer together and quieter as it
    // settles, like real bounces, over a faint rolling rumble. All of it is shaped noise,
    // so it sounds like wood rather than a synth, and it stays below the harsh treble.
    noise(0, 0.55, 0.08, 380, 'lowpass');
    let t = 0;
    let gap = 0.15;
    let v = 2.8;
    for (let i = 0; i < 7; i++) {
      clack(t, v, 0.9 + Math.random() * 0.25);
      t += gap * (0.9 + Math.random() * 0.2);
      gap *= 0.7;
      v *= 0.72;
    }
  },
  step: () => playStep(2),
  tap() {
    tone(1500, 0, 0.035, 'sine', 0.07, 1900);
    noise(0, 0.012, 0.05, 3200);
  },
  error() {
    mallet(196, 0, 0.2, 0.14);
    mallet(185, 0.1, 0.2, 0.2);
  },
  turn() {
    // Your turn: two bells, a fourth apart.
    bell(880, 0, 0.13, 0.5);
    bell(1175, 0.13, 0.13, 0.8);
  },
  win() {
    // A fanfare: a run up on mallets under brass, and a long chord with bells on top.
    [523, 659, 784, 1047].forEach((f, i) => mallet(f, i * 0.1, 0.24));
    brass([392, 523, 659], 0.42, 0.22, 0.045);
    brass([440, 587, 698], 0.66, 0.2, 0.045);
    brass([523, 659, 784, 1047], 0.88, 1.2, 0.05);
    [1568, 2093, 2637, 3136].forEach((f, i) => bell(f, 0.95 + i * 0.09, 0.07, 1));
    thud(0.88, 0.3, 80);
  },
  lose() {
    [523, 494, 440, 392].forEach((f, i) => mallet(f, i * 0.17, 0.18, 0.4));
  },
  draw() {
    // Neither up nor down: two notes that answer each other, then both at once, and a bell over them.
    mallet(523, 0, 0.2, 0.4);
    mallet(392, 0.2, 0.2, 0.4);
    [392, 523].forEach((f) => mallet(f, 0.46, 0.18, 0.7));
    bell(1047, 0.5, 0.05, 1.1);
  },
  emote() {
    // A bubble popping out.
    tone(420, 0, 0.11, 'sine', 0.18, 1150);
    tone(1500, 0.08, 0.06, 'sine', 0.06, 1900);
  },
  throw: () => noise(0, 0.42, 0.22, 500, 'bandpass', 2600),
  splat() {
    // Wet: a slap, a squelch, and drips.
    noise(0, 0.1, 0.4, 700, 'lowpass');
    tone(240, 0, 0.16, 'sine', 0.26, 70);
    noise(0.05, 0.22, 0.12, 1900, 'bandpass', 600);
    [0.2, 0.31, 0.38].forEach((t) => tone(900 + Math.random() * 500, t, 0.05, 'sine', 0.05, 1700));
  },
  love() {
    [784, 988, 1175, 1568].forEach((f, i) => bell(f, i * 0.07, 0.08, 0.7));
  },
  capture() {
    // A blow and a crash: the thump of the hit, the piece whistling away, and splinters.
    thud(0, 0.42, 130);
    noise(0, 0.14, 0.34, 1300, 'bandpass', undefined, true);
    clack(0.03, 2.2, 0.7);
    tone(1250, 0.07, 0.46, 'triangle', 0.09, 230);
    noise(0.06, 0.42, 0.1, 3400, 'bandpass', 700);
  },
  home() {
    [523, 659, 784, 1047].forEach((f, i) => mallet(f, i * 0.08, 0.24));
    [2093, 2637, 3136].forEach((f, i) => bell(f, 0.32 + i * 0.06, 0.06, 0.8));
  },
  penalty() {
    // Sad trombone: three falling notes and a long wobbling one.
    [392, 370, 349].forEach((f, i) => brass([f], i * 0.28, 0.26, 0.075, 0.97));
    brass([330], 0.84, 0.8, 0.085, 0.75);
  },
  slurp() {
    // A quick rising slurp and a little "mm".
    noise(0, 0.22, 0.2, 500, 'bandpass', 1500);
    tone(260, 0, 0.22, 'sine', 0.14, 620);
    tone(196, 0.26, 0.2, 'triangle', 0.1, 185);
  },
  safe() {
    // Landing on a star: a bright twinkle.
    [1568, 2093, 2637].forEach((f, i) => bell(f, i * 0.06, 0.08, 0.5));
  },
  six() {
    // First six: a rising whoosh into a chord.
    noise(0, 0.3, 0.2, 500, 'bandpass', 4200);
    tone(330, 0, 0.3, 'triangle', 0.14, 990);
    [523, 659, 784].forEach((f) => mallet(f, 0.28, 0.16, 0.45));
    bell(1568, 0.28, 0.07, 0.7);
  },
  six2() {
    // Second six: bigger, higher, with a crackle.
    noise(0, 0.36, 0.26, 400, 'bandpass', 5200);
    tone(440, 0, 0.32, 'sawtooth', 0.07, 1320);
    brass([523, 659], 0.28, 0.35, 0.04);
    [659, 831, 988, 1319].forEach((f, i) => mallet(f, 0.28 + i * 0.05, 0.16, 0.45));
    for (let i = 0; i < 6; i++) noise(0.3 + Math.random() * 0.4, 0.02, 0.14, 2500 + Math.random() * 2500);
  },
  firstBlood() {
    // A deep drum hit, then a short low brass stab: dramatic without being shrill.
    thud(0, 0.5, 110);
    thud(0.14, 0.34, 90);
    brass([196, 247, 294], 0.26, 0.6, 0.055, 0.98);
  },
  wildcard() {
    // A wildcard entry: a rising whoosh, a deep boom, an ominous minor stab and a steel clang.
    // Confident, and a warning to everyone else.
    noise(0, 0.7, 0.24, 160, 'lowpass', 1400);
    tone(90, 0, 0.7, 'sawtooth', 0.05, 360);
    thud(0.62, 0.5, 72);
    brass([147, 175, 220], 0.7, 0.95, 0.05, 0.985);
    // Steel: inharmonic partials, struck and ringing.
    [1180, 1923, 2711, 3602].forEach((f, i) => tone(f, 1.05, 0.9 - i * 0.15, 'sine', 0.09 - i * 0.015, undefined, true));
    noise(1.05, 0.05, 0.12, 4200);
  },
  land() {
    // The token thumps down in its base.
    thud(0, 0.42, 95);
    clack(0.02, 1.6, 0.6);
  },
  friendlyFire() {
    // "Oops": a sliding descending whistle and a thud.
    tone(1100, 0, 0.45, 'triangle', 0.13, 300);
    thud(0.42, 0.3, 120);
    brass([233], 0.55, 0.3, 0.06, 0.94);
  },
  bonus() {
    mallet(988, 0, 0.2, 0.2);
    mallet(1319, 0.09, 0.2, 0.2);
    bell(1976, 0.18, 0.09, 0.6);
  },
  powerUp() {
    // A token takes an orb: a shimmering rise into a bright chord.
    noise(0, 0.35, 0.12, 1200, 'bandpass', 7000);
    [440, 554, 659, 880, 1109].forEach((f, i) => tone(f, i * 0.045, 0.2, 'triangle', 0.09, f * 1.02, true));
    [880, 1109, 1319, 1760].forEach((f, i) => bell(f, 0.27 + i * 0.03, 0.06, 0.8));
  },
  shieldBreak() {
    // A shield takes the hit: a glassy clang and a falling shatter.
    [1500, 2210, 3050].forEach((f, i) => tone(f, 0, 0.5 - i * 0.1, 'sine', 0.1 - i * 0.02, undefined, true));
    noise(0.02, 0.25, 0.14, 5000);
    for (let i = 0; i < 7; i++) bell(2400 + Math.random() * 2600, 0.06 + Math.random() * 0.35, 0.03, 0.25);
    tone(700, 0.05, 0.3, 'triangle', 0.08, 300);
  },
  astronaut() {
    // Floating in space: a slow, wobbling low hum drifting down, radio beeps, and a soft hiss.
    tone(220, 0, 1.4, 'sine', 0.1, 140, true);
    tone(223, 0.03, 1.35, 'sine', 0.06, 143, true);
    tone(1320, 0.05, 0.07, 'square', 0.03);
    tone(1760, 0.16, 0.07, 'square', 0.025);
    tone(990, 0.9, 0.6, 'sine', 0.035, 1480, true);
    noise(0, 1.3, 0.035, 900, 'lowpass');
  },
  ghost() {
    // A cloaked token moved: one airy, wavering "whooo" that slides down and fades, with breath.
    tone(620, 0, 0.9, 'sine', 0.09, 300, true);
    tone(628, 0.02, 0.85, 'sine', 0.05, 306, true);
    tone(930, 0.05, 0.6, 'triangle', 0.025, 450);
    noise(0, 0.8, 0.07, 2400, 'bandpass', 700);
  },
  orb() {
    // A new orb appears on a star: a soft bubbling pop.
    tone(520, 0, 0.16, 'sine', 0.12, 1040);
    bell(1040, 0.1, 0.07, 0.5);
  },
  portal() {
    // Down a plughole and out of another: a falling swirl, a held breath, a rising one and a pop.
    noise(0, 0.42, 0.2, 2600, 'bandpass', 240, true);
    for (let i = 0; i < 6; i++) tone(980 / (1 + i * 0.22), i * 0.06, 0.09, 'sine', 0.09, undefined, true);
    noise(0.46, 0.3, 0.18, 260, 'bandpass', 3200, true);
    for (let i = 0; i < 6; i++) tone(420 * (1 + i * 0.24), 0.48 + i * 0.04, 0.08, 'sine', 0.09, undefined, true);
    mallet(1319, 0.76, 0.2);
  },
  snake() {
    // A hiss, a gulp, and a long slide down.
    noise(0, 0.5, 0.2, 6200, 'highpass');
    tone(170, 0.32, 0.12, 'sine', 0.24, 320);
    tone(1150, 0.45, 1.05, 'triangle', 0.1, 170, true);
    noise(0.45, 1, 0.12, 2600, 'bandpass', 380);
    thud(1.48, 0.28, 90);
  },
  ladder() {
    // Rung by rung, up a major scale, with a sparkle at the top.
    [523, 587, 659, 698, 784, 880, 988, 1047].forEach((f, i) => {
      mallet(f, i * 0.11, 0.2, 0.22);
      clack(i * 0.11, 0.5, 1.5);
    });
    [2093, 2637, 3136].forEach((f, i) => bell(f, 0.9 + i * 0.05, 0.07, 0.8));
  },
  gift() {
    noise(0, 0.12, 0.16, 3600);
    [659, 784, 988, 1319].forEach((f, i) => mallet(f, 0.1 + i * 0.06, 0.2, 0.3));
    bell(2637, 0.36, 0.08, 0.9);
  },
  bump() {
    thud(0, 0.36, 150);
    // A spring.
    for (let i = 0; i < 5; i++) tone(220 + i * 90, 0.05 + i * 0.055, 0.07, 'triangle', 0.13, 300 + i * 130);
  },
  cash() {
    // Money in: the drawer of a till, its bell, and coins.
    clack(0, 1.4, 1.3);
    bell(2349, 0.06, 0.14, 0.9);
    coins(0.14, 6);
  },
  pay() {
    // Money out: notes counted off, and a low note.
    for (let i = 0; i < 4; i++) noise(i * 0.07, 0.05, 0.16, 2600 + i * 250);
    mallet(330, 0.28, 0.16, 0.24);
    mallet(262, 0.38, 0.16, 0.3);
  },
  buy() {
    // A stamp on the deed, then the till.
    thud(0, 0.36, 140);
    clack(0.01, 1.8, 0.8);
    [659, 831, 988].forEach((f, i) => mallet(f, 0.16 + i * 0.07, 0.2, 0.35));
    coins(0.34, 4);
  },
  build() {
    // Three blows of a hammer, and it stands.
    [0, 0.15, 0.3].forEach((t, i) => {
      clack(t, 2.2, 1.1 + i * 0.12);
      bell(1700 + i * 130, t, 0.05, 0.16);
    });
    [523, 784, 1047].forEach((f, i) => mallet(f, 0.46 + i * 0.05, 0.18, 0.4));
  },
  sell() {
    noise(0, 0.3, 0.14, 900, 'lowpass');
    [0, 0.06, 0.15].forEach((t) => clack(t, 1.2, 0.7));
    coins(0.22, 3);
  },
  gavel() {
    // Going, going…
    clack(0, 3, 0.62);
    thud(0, 0.24, 150);
    clack(0.24, 3.2, 0.6);
    thud(0.24, 0.3, 140);
  },
  bid() {
    mallet(784, 0, 0.2, 0.16);
    mallet(1047, 0.06, 0.2, 0.24);
  },
  card() {
    // A card drawn and turned over.
    noise(0, 0.12, 0.2, 1800, 'bandpass', 4800);
    noise(0.16, 0.05, 0.24, 2400);
    bell(1319, 0.24, 0.07, 0.6);
    bell(1760, 0.32, 0.07, 0.7);
  },
  jail() {
    // The door slams: iron, twice, and an echo.
    thud(0, 0.46, 85);
    for (const t of [0, 0.13]) [420, 733, 1130, 1870].forEach((f, i) => tone(f, t, 0.8 - i * 0.14, 'square', 0.03 - i * 0.005, undefined, true));
    noise(0, 0.12, 0.3, 1600, 'bandpass', undefined, true);
    brass([165, 196], 0.4, 0.7, 0.04, 0.94);
  },
  free() {
    // Keys, and out into the sun.
    coins(0, 4, 0.07);
    [523, 659, 784, 1047, 1319].forEach((f, i) => mallet(f, 0.24 + i * 0.07, 0.2, 0.36));
  },
  deal() {
    // Shaken on it.
    [523, 659].forEach((f) => mallet(f, 0, 0.18));
    [587, 784].forEach((f) => mallet(f, 0.16, 0.18));
    [784, 1047].forEach((f) => mallet(f, 0.32, 0.2, 0.6));
    coins(0.4, 3);
  },
  bankrupt() {
    // Everything falls: the last coins, a long slide, and a door.
    coins(0, 5, 0.06);
    brass([294, 277, 233], 0.25, 0.9, 0.05, 0.7);
    thud(1.1, 0.46, 70);
  },
  round() {
    bell(1047, 0, 0.12, 1.1);
    bell(784, 0.22, 0.12, 1.3);
  },
  // ---------- chess: wood and felt ----------
  place() {
    clack(0, 0.34, 1.05);
    thud(0.004, 0.2, 150);
  },
  take() {
    // One piece knocks the other over.
    clack(0, 0.4, 1.5);
    clack(0.05, 0.3, 0.9);
    thud(0.055, 0.28, 120);
    clack(0.17, 0.12, 1.25);
  },
  castle() {
    clack(0, 0.32, 1);
    clack(0.15, 0.36, 0.85);
    thud(0.155, 0.24, 110);
  },
  check() {
    clack(0, 0.36, 1.1);
    thud(0.004, 0.22, 140);
    bell(880, 0.06, 0.13, 0.7);
    bell(1175, 0.16, 0.11, 0.9);
  },
  checkmate() {
    clack(0, 0.5, 0.8);
    thud(0.01, 0.5, 70);
    brass([196, 247, 294], 0.12, 0.5, 0.05);
    brass([262, 330, 392], 0.5, 1, 0.06);
  },
  promote() {
    clack(0, 0.3, 1);
    [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, 0.05 + i * 0.06, 0.1, 0.9));
  },
  oops() {
    // A low, soft "hm?": something to think about, not a punishment.
    mallet(311, 0, 0.2, 0.3);
    mallet(262, 0.16, 0.2, 0.5);
  },
  insight() {
    mallet(784, 0, 0.16, 0.24);
    bell(1175, 0.09, 0.12, 0.8);
    bell(1568, 0.18, 0.1, 1.1);
  },
};

/** Every effect there is (the tests play them all). */
export const ALL_SFX = Object.keys(SOUNDS) as Sfx[];

export function play(name: Sfx): void {
  if (ready()) SOUNDS[name]();
}
