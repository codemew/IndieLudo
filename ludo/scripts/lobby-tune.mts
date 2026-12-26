/**
 * The lobby music: an original tune written for this app, note by note, below. No samples and no
 * existing melody are used, so there is nothing to license.
 *
 *   npx tsx scripts/lobby-tune.mts
 *
 * writes src/client/music/lobby.mid (the score, for any MIDI player) and lobby.mp3 (what the app
 * plays; needs ffmpeg). Only needed to change the tune: the results are part of the repository.
 *
 * 120 beats a minute, 28 bars, 56 seconds. The app fades each repeat in over the last four seconds
 * of the one before (lobbyMusic.ts). Those are two bars here, and the last two bars stand on the
 * same chord as the first two, so the beat goes on through the seam.
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const BPM = 120;
const BARS = 28;
/** Everything is counted in sixteenth notes. */
const STEPS = 16;
const STEP_S = 60 / BPM / 4;
const RATE = 44_100;

type Part = 'lead' | 'marimba' | 'flute' | 'bells' | 'uke' | 'bass' | 'kick' | 'clap' | 'hat' | 'open' | 'shaker' | 'block' | 'crash' | 'tom';
interface Note {
  part: Part;
  /** In sixteenths from the start. */
  at: number;
  len: number;
  pitch: number;
  vel: number;
}
const notes: Note[] = [];
const add = (part: Part, bar: number, step: number, len: number, pitch: number, vel = 1) => notes.push({ part, at: bar * STEPS + step, len, pitch, vel });

const BASE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "Bb4" → its MIDI number (C4 is 60). */
function midi(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`not a note: ${name}`);
  return 12 * (Number(m[3]) + 1) + BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
/** A bar of melody: "C5:3 D5:3 -:2" is two notes of three sixteenths and a rest of two. It must fill the bar. */
function line(bar: number, text: string, play: (step: number, len: number, pitch: number) => void): void {
  let step = 0;
  for (const word of text.split(' ')) {
    const [name, len] = word.split(':');
    if (name !== '-') play(step, Number(len), midi(name));
    step += Number(len);
  }
  if (step !== STEPS) throw new Error(`bar ${bar + 1} has ${step} sixteenths: ${text}`);
}

// ---------- the score ----------

const CHORDS: Record<string, { root: string; tones: string[] }> = {
  F: { root: 'F2', tones: ['A3', 'C4', 'F4', 'A4'] },
  Dm: { root: 'D2', tones: ['A3', 'D4', 'F4', 'A4'] },
  Bb: { root: 'Bb1', tones: ['Bb3', 'D4', 'F4', 'Bb4'] },
  C: { root: 'C2', tones: ['G3', 'C4', 'E4', 'G4'] },
  C7: { root: 'C2', tones: ['Bb3', 'C4', 'E4', 'G4'] },
  Am: { root: 'A1', tones: ['A3', 'C4', 'E4', 'A4'] },
  A7: { root: 'A1', tones: ['G3', 'C#4', 'E4', 'A4'] },
  Gm: { root: 'G1', tones: ['G3', 'Bb3', 'D4', 'G4'] },
  G7: { root: 'G1', tones: ['F3', 'B3', 'D4', 'G4'] },
};
/** One chord a bar, or two of half a bar. */
const HOOK_CHORDS = ['F', 'Dm', 'Bb', 'C7', 'F', 'A7 Dm', 'Gm C7', 'F'];
const BRIDGE_CHORDS = ['Bb', 'C', 'Am', 'Dm', 'Bb', 'G7', 'C', 'C7'];
const HARMONY = ['F', 'F', ...HOOK_CHORDS, ...BRIDGE_CHORDS, ...HOOK_CHORDS, 'F', 'F'];

/** The hook: three, three and two, which wants to skip. */
const HOOK = [
  'C5:3 A4:3 C5:2 D5:2 C5:2 A4:2 F4:2',
  'D5:3 A4:3 D5:2 F5:4 -:2 E5:1 F5:1',
  'G5:3 F5:3 D5:2 Bb4:2 D5:2 F5:4',
  'E5:3 D5:3 C5:2 G4:4 -:2 A4:1 Bb4:1',
  'C5:3 A4:3 C5:2 D5:2 C5:2 F5:4',
  'G5:3 E5:3 C#5:2 D5:2 F5:2 A5:4',
  'G5:2 F5:2 D5:2 Bb4:2 E5:2 D5:2 C5:2 E5:2',
  'F5:6 -:2 C5:1 D5:1 F5:2 A5:2 F5:2',
];
/** The same a third or a sixth below, for the second time round. */
const HOOK_BELOW = [
  'A4:3 F4:3 A4:2 Bb4:2 A4:2 F4:2 C4:2',
  'F4:3 F4:3 F4:2 A4:4 -:2 C5:1 D5:1',
  'D5:3 D5:3 Bb4:2 F4:2 Bb4:2 D5:4',
  'C5:3 Bb4:3 G4:2 E4:4 -:2 F4:1 G4:1',
  'A4:3 F4:3 A4:2 Bb4:2 A4:2 C5:4',
  'E5:3 C#5:3 A4:2 A4:2 D5:2 F5:4',
  'D5:2 D5:2 Bb4:2 G4:2 C5:2 Bb4:2 G4:2 Bb4:2',
  'A4:6 -:2 A4:1 Bb4:1 A4:2 C5:2 A4:2',
];
/** The bridge asks… */
const BRIDGE_ASK = [
  'D5:6 F5:2 -:8',
  'E5:6 G5:2 -:8',
  'C5:6 E5:2 -:8',
  'A5:3 F5:3 D5:2 -:8',
  'D5:6 F5:2 Bb5:4 A5:4',
  'G5:3 F5:3 D5:2 B4:4 D5:4',
  'C5:3 E5:3 G5:2 Bb5:4 G5:4',
  'C5:2 -:1 C5:2 -:1 C5:2 -:8',
];
/** …and the marimba answers. */
const BRIDGE_ANSWER = [
  '-:8 F5:1 D5:1 Bb4:1 D5:1 F5:2 D5:2',
  '-:8 G5:1 E5:1 C5:1 E5:1 G5:2 E5:2',
  '-:8 E5:1 C5:1 A4:1 C5:1 E5:2 A5:2',
  '-:8 D5:1 F5:1 A5:1 F5:1 D5:2 A4:2',
  '-:16',
  '-:16',
  '-:16',
  '-:8 C5:1 D5:1 E5:1 F5:1 G5:1 A5:1 Bb5:1 C6:1',
];

HARMONY.forEach((bar, b) => {
  const halves = bar.split(' ');
  const stop = b === 17; // the last bar of the bridge: everyone stops, and the marimba runs back into the hook
  const last = b === BARS - 1;
  for (let half = 0; half < 2; half++) {
    const chord = CHORDS[halves[half] ?? halves[0]];
    const root = midi(chord.root);
    const tones = chord.tones.map(midi);
    if (last) continue;
    if (stop) {
      if (half === 0) for (const s of [0, 3, 6]) {
        add('bass', b, s, 2, root, 1);
        tones.forEach((p) => add('uke', b, s, 2, p, 0.95));
      }
      continue;
    }
    // The bass skips along with the hook: root, root, fifth, and the octave on the way up.
    const from = half * 8;
    add('bass', b, from, 3, root, 1);
    add('bass', b, from + 3, 2, root, 0.8);
    add('bass', b, from + 6, 2, root + (half ? 12 : 7), 0.9);
    // The ukulele only plays between the beats: that is what makes it bounce.
    for (const s of [2, 6]) tones.forEach((p) => add('uke', b, from + s, 2, p, s === 2 ? 0.8 : 1));
    add('uke', b, from + 7, 1, tones[3], 0.5);
  }
});

// Two bars to get going.
line(1, '-:8 C5:2 D5:2 F5:2 A5:2', (s, l, p) => add('marimba', 1, s, l, p, 0.9));
HOOK.forEach((text, i) => {
  line(2 + i, text, (s, l, p) => {
    add('marimba', 2 + i, s, l, p, 1);
    add('lead', 2 + i, s, l, p, 0.62);
  });
  line(18 + i, text, (s, l, p) => {
    add('lead', 18 + i, s, l, p, 1);
    add('marimba', 18 + i, s, l, p, 0.75);
    // Bells on top, only where the tune leans.
    if (l >= 3) add('bells', 18 + i, s, l, p + 12, 0.6);
  });
  line(18 + i, HOOK_BELOW[i], (s, l, p) => add('flute', 18 + i, s, l, p, 0.7));
});
BRIDGE_ASK.forEach((text, i) => line(10 + i, text, (s, l, p) => add('flute', 10 + i, s, l, p, 1)));
BRIDGE_ANSWER.forEach((text, i) => line(10 + i, text, (s, l, p) => add('marimba', 10 + i, s, l, p, 1)));
// Small bells run through the second half of the bridge.
for (const b of [14, 15, 16]) {
  const tones = CHORDS[HARMONY[b]].tones.map((t) => midi(t) + 12);
  // (Not beside the flute's long A in the first of these bars: they would rub.)
  for (let s = 0; s < (b === 14 ? 12 : STEPS); s += 2) add('bells', b, s, 2, tones[[0, 2, 1, 3, 2, 1, 3, 2][s / 2]], 0.34);
}
// The end: one more skip and a last chord. (Over it the next round is already coming in.)
line(26, 'C5:3 D5:3 F5:2 A5:2 G5:2 E5:2 G5:2', (s, l, p) => {
  add('marimba', 26, s, l, p, 1);
  add('lead', 26, s, l, p, 0.6);
});
for (const p of ['F4', 'A4', 'C5', 'F5']) add('marimba', 27, 0, 6, midi(p), 0.8);
for (const p of ['F5', 'C6', 'F6']) add('bells', 27, 0, 12, midi(p), 0.7);
CHORDS.F.tones.map(midi).forEach((p) => add('uke', 27, 0, 8, p, 1));
add('bass', 27, 0, 6, midi('F2'), 1);

// Drums. A light touch at first, all of it for the second hook.
for (let b = 0; b < BARS; b++) {
  const last = b === BARS - 1;
  const full = b >= 18 && b < 26;
  const bridge = b >= 10 && b < 18;
  if (last) {
    add('kick', b, 0, 2, 36, 1);
    add('clap', b, 0, 2, 39, 0.9);
    add('crash', b, 0, 8, 49, 0.7);
    continue;
  }
  if (b === 17) {
    for (const s of [0, 3, 6]) {
      add('kick', b, s, 2, 36, 1);
      add('clap', b, s, 2, 39, 0.8);
    }
    [8, 9, 10, 11, 12, 13, 14, 15].forEach((s, i) => add('tom', b, s, 1, [50, 50, 48, 48, 47, 47, 45, 45][i], 0.55 + i * 0.06));
    continue;
  }
  for (const s of bridge ? [0, 8] : [0, 6, 8]) add('kick', b, s, 2, 36, s === 6 ? 0.7 : 1);
  for (const s of [4, 12]) add('clap', b, s, 2, 39, bridge ? 0.7 : 0.95);
  for (let s = 0; s < STEPS; s += 2) add('hat', b, s, 1, 42, s % 4 === 2 ? 0.9 : 0.45);
  if (full || b < 2) for (let s = 0; s < STEPS; s++) add('shaker', b, s, 1, 70, s % 4 === 2 ? 0.8 : 0.4);
  if (!bridge) for (const s of [3, 11, 14]) add('block', b, s, 1, s === 14 ? 77 : 76, 0.7);
  if (b % 4 === 1 || full) add('open', b, 14, 2, 46, 0.7);
  if ([2, 10, 18].includes(b)) add('crash', b, 0, 8, 49, 0.8);
  // A little roll into each new part.
  if ([9, 25].includes(b)) [12, 13, 14, 15].forEach((s, i) => add('tom', b, s, 1, [50, 48, 47, 45][i], 0.6 + i * 0.1));
}

// ---------- the score as a MIDI file ----------

/** General MIDI's instruments (from 0) and drums for each part. */
const PROGRAM: Partial<Record<Part, number>> = { lead: 80, marimba: 12, flute: 73, bells: 9, uke: 24, bass: 33 };
function midiFile(): Buffer {
  const TICKS = 120; // a sixteenth
  const num = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => (n >> (8 * (bytes - 1 - i))) & 255);
  const wait = (n: number): number[] => {
    const out = [n & 127];
    while ((n >>= 7)) out.unshift((n & 127) | 128);
    return out;
  };
  const chunk = (id: string, body: number[]) => [...Buffer.from(id), ...num(body.length, 4), ...body];
  const text = (kind: number, s: string) => [0, 255, kind, s.length, ...Buffer.from(s)];
  const track = (name: string, list: Note[], channel: number, program?: number) => {
    const events = list.flatMap((n) => [
      { t: n.at * TICKS, on: 1, d: [0x90 | channel, n.pitch, Math.round(40 + 80 * n.vel)] },
      { t: Math.round((n.at + n.len * 0.92) * TICKS), on: 0, d: [0x80 | channel, n.pitch, 0] },
    ]);
    events.sort((a, b) => a.t - b.t || a.on - b.on);
    const body = [...text(3, name), ...(program === undefined ? [] : [0, 0xc0 | channel, program])];
    let now = 0;
    for (const e of events) {
      body.push(...wait(e.t - now), ...e.d);
      now = e.t;
    }
    return chunk('MTrk', [...body, 0, 255, 47, 0]);
  };
  const tunes = Object.keys(PROGRAM) as Part[];
  const tempo = chunk('MTrk', [...text(3, 'Lobby'), 0, 255, 81, 3, ...num(60_000_000 / BPM, 3), 0, 255, 47, 0]);
  const drums = notes.filter((n) => PROGRAM[n.part] === undefined);
  const tracks = [tempo, ...tunes.map((p, i) => track(p, notes.filter((n) => n.part === p), i, PROGRAM[p])), track('drums', drums, 9)];
  return Buffer.from([...chunk('MThd', [...num(1, 2), ...num(tracks.length, 2), ...num(TICKS * 4, 2)]), ...tracks.flat()]);
}

// ---------- the instruments ----------

const TOTAL = Math.round(BARS * STEPS * STEP_S * RATE);
const dry = [new Float32Array(TOTAL), new Float32Array(TOTAL)];
const wet = [new Float32Array(TOTAL), new Float32Array(TOTAL)];
let seed = 20_26;
const random = () => (seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff) / 0x7fffffff;
const TAU = 2 * Math.PI;

/** Mixes a voice in: `pan` from -1 to 1, `send` is how much of it goes into the room. */
function mix(at: number, seconds: number, gain: number, pan: number, send: number, voice: (t: number, i: number) => number): void {
  const from = Math.round(at * RATE);
  const n = Math.min(TOTAL - from, Math.round(seconds * RATE));
  const [l, r] = [Math.cos(((pan + 1) * Math.PI) / 4) * gain, Math.sin(((pan + 1) * Math.PI) / 4) * gain];
  for (let i = 0; i < n; i++) {
    // The last few milliseconds always go to nothing, so no voice ends in a click.
    const v = voice(i / RATE, i) * Math.min(1, (n - i) / 200);
    dry[0][from + i] += v * l;
    dry[1][from + i] += v * r;
    wet[0][from + i] += v * l * send;
    wet[1][from + i] += v * r * send;
  }
}
/** Noise through a band-pass filter: `q` high is a tone, low is a rush. */
function noise(freq: number, q: number, high = false): () => number {
  const w = (TAU * freq) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const c = Math.cos(w);
  const [b0, b1, b2] = high ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [alpha, 0, -alpha];
  const a0 = 1 + alpha;
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return () => {
    const x = random() * 2 - 1;
    const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - alpha) * y2) / a0;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  };
}
const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);
const held = (t: number, len: number, attack: number, release: number) => Math.min(1, t / attack) * (t < len ? 1 : Math.max(0, 1 - (t - len) / release));

const PLAY: Record<Part, (at: number, len: number, pitch: number, vel: number) => void> = {
  marimba(at, _len, pitch, vel) {
    const f = hz(pitch);
    const click = noise(2200, 1.2);
    mix(at, 0.9, 0.4 * vel, -0.12, 0.28, (t) => Math.sin(TAU * f * t) * Math.exp(-t * 6.5) + 0.34 * Math.sin(TAU * 3.93 * f * t) * Math.exp(-t * 20) + 0.1 * Math.sin(TAU * 9.2 * f * t) * Math.exp(-t * 48) + click() * 0.2 * Math.exp(-t * 160));
  },
  /** A soft square, as in an old game console, made of its first harmonics only so nothing whistles. */
  lead(at, len, pitch, vel) {
    const f = hz(pitch);
    const parts = Array.from({ length: Math.min(14, Math.floor(9000 / f)) }, (_, k) => k + 1).map((n) => ({ n, a: ((2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.3)) / (1 + ((n * f) / 3000) ** 2) }));
    let phase = 0;
    mix(at, len * 0.9 + 0.07, 0.55 * vel, 0.12, 0.28, (t) => {
      phase += (f * (1 + 0.0045 * Math.min(1, Math.max(0, t - 0.16) * 6) * Math.sin(TAU * 5.6 * t))) / RATE;
      let v = 0;
      for (const p of parts) v += p.a * Math.sin(TAU * p.n * phase);
      return v * held(t, len * 0.9, 0.006, 0.07) * (0.62 + 0.38 * Math.exp(-t * 9));
    });
  },
  flute(at, len, pitch, vel) {
    const f = hz(pitch);
    const breath = noise(f * 2, 1.4);
    let phase = 0;
    mix(at, len * 0.95 + 0.1, 0.22 * vel, 0.22, 0.38, (t) => {
      phase += (f * (1 - 0.02 * Math.exp(-t * 45) + 0.006 * Math.min(1, Math.max(0, t - 0.12) * 5) * Math.sin(TAU * 5.2 * t))) / RATE;
      const x = TAU * phase;
      return (Math.sin(x) + 0.28 * Math.sin(2 * x) + 0.1 * Math.sin(3 * x) + breath() * (0.05 + 0.3 * Math.exp(-t * 50))) * held(t, len * 0.95, 0.022, 0.1);
    });
  },
  bells(at, _len, pitch, vel) {
    const f = hz(pitch);
    mix(at, 1.3, 0.21 * vel, 0.4, 0.5, (t) => Math.sin(TAU * f * t) * Math.exp(-t * 4.2) + 0.4 * Math.sin(TAU * 2.76 * f * t) * Math.exp(-t * 9) + 0.14 * Math.sin(TAU * 5.4 * f * t) * Math.exp(-t * 20));
  },
  /** A plucked string: a burst of noise going round in a loop as long as one wave, duller each time. */
  uke(at, len, pitch, vel) {
    const loop = RATE / hz(pitch);
    const size = Math.floor(loop - 0.5);
    const part = loop - 0.5 - size;
    const string = new Float32Array(size + 1);
    let soft = 0;
    for (let i = 0; i <= size; i++) string[i] = soft = 0.45 * (random() * 2 - 1) + 0.55 * soft;
    // Only the swing of it: what is off the middle would stay in the loop and never sound.
    const middle = string.reduce((n, v) => n + v, 0) / (size + 1);
    for (let i = 0; i <= size; i++) string[i] -= middle;
    let p = 0;
    let was = 0;
    const gate = Math.max(0.09, len * 0.8);
    mix(at, gate + 0.16, 0.56 * vel, -0.3, 0.2, (t) => {
      const a = string[p];
      const b = string[(p + 1) % (size + 1)];
      const out = a + (b - a) * (1 - part);
      string[p] = 0.991 * (0.5 * out + 0.5 * was);
      was = out;
      p = (p + 1) % (size + 1);
      return out * (t < gate ? 1 : Math.exp(-(t - gate) * 34));
    });
  },
  /** Phones hardly play its lowest wave: the ones above it carry the tune of the bass there. */
  bass(at, len, pitch, vel) {
    const f = hz(pitch);
    mix(at, len * 0.8 + 0.08, 0.35 * vel, 0, 0.03, (t) => {
      const x = TAU * f * (t + 0.0011 * (1 - Math.exp(-t * 60)));
      return (Math.sin(x) + 0.8 * Math.sin(2 * x) * Math.exp(-t * 3.5) + 0.5 * Math.sin(3 * x) * Math.exp(-t * 6) + 0.2 * Math.sin(5 * x) * Math.exp(-t * 12)) * held(t, len * 0.8, 0.005, 0.08) * (0.55 + 0.45 * Math.exp(-t * 9));
    });
  },
  kick(at, _len, _pitch, vel) {
    mix(at, 0.32, 0.8 * vel, 0, 0.03, (t) => Math.sin(TAU * (49 * t + (105 / 30) * (1 - Math.exp(-30 * t)))) * Math.exp(-t * 13) + 0.25 * Math.sin(TAU * 1700 * t) * Math.exp(-t * 260));
  },
  clap(at, _len, _pitch, vel) {
    const hands = noise(1500, 1.1);
    const body = noise(230, 1.6);
    mix(at, 0.24, 1.25 * vel, 0.06, 0.3, (t) => {
      // Three hands, not quite together, and the room they are in.
      const e = [0, 0.011, 0.023].reduce((n, d) => n + (t >= d ? Math.exp(-(t - d) * 150) : 0), 0) + 0.45 * Math.exp(-t * 22);
      return hands() * e + body() * 0.5 * Math.exp(-t * 30);
    });
  },
  hat(at, _len, _pitch, vel) {
    const n = noise(8200, 0.8, true);
    mix(at, 0.07, 0.58 * vel, 0.28, 0.06, (t) => n() * Math.exp(-t * 85));
  },
  open(at, _len, _pitch, vel) {
    const n = noise(7400, 0.8, true);
    mix(at, 0.24, 0.42 * vel, 0.28, 0.1, (t) => n() * Math.exp(-t * 16));
  },
  shaker(at, _len, _pitch, vel) {
    const n = noise(6200, 1.6);
    mix(at, 0.08, 0.75 * vel, -0.4, 0.1, (t) => n() * Math.min(1, t / 0.018) * Math.exp(-t * 48));
  },
  block(at, _len, pitch, vel) {
    const f = pitch === 76 ? 1180 : 880;
    mix(at, 0.1, 0.25 * vel, 0.45, 0.35, (t) => (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * 2.4 * f * t)) * Math.exp(-t * 62));
  },
  crash(at, _len, _pitch, vel) {
    const n = noise(5200, 0.7, true);
    mix(at, 1.7, 0.3 * vel, -0.2, 0.3, (t) => n() * Math.min(1, t / 0.002) * Math.exp(-t * 3.2));
  },
  tom(at, _len, pitch, vel) {
    const f = hz(pitch) * 0.92;
    mix(at, 0.26, 0.42 * vel, (47.5 - pitch) / 6, 0.2, (t) => Math.sin(TAU * f * (t + 0.012 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 15));
  },
};

/** A small bright room: four echoes that feed themselves, then two that blur them. */
function room(x: Float32Array, spread: number): Float32Array {
  const out = new Float32Array(x.length);
  for (const [ms, back] of [[29.7, 0.74], [37.1, 0.72], [41.1, 0.7], [43.7, 0.68]]) {
    const line = new Float32Array(Math.round(((ms + spread) / 1000) * RATE));
    let dull = 0;
    for (let i = 0, p = 0; i < x.length; i++, p = (p + 1) % line.length) {
      dull = line[p] * 0.68 + dull * 0.32;
      line[p] = x[i] + dull * back;
      out[i] += dull * 0.25;
    }
  }
  for (const ms of [5.3, 1.9]) {
    const line = new Float32Array(Math.round((ms / 1000) * RATE));
    for (let i = 0, p = 0; i < out.length; i++, p = (p + 1) % line.length) {
      const y = line[p] - 0.6 * out[i];
      line[p] = out[i] + 0.6 * y;
      out[i] = y;
    }
  }
  return out;
}

export { BARS, BPM, STEPS, notes };

if (process.argv[1]?.endsWith('lobby-tune.mts')) {
  const strum = new Map<number, number>();
  for (const n of [...notes].sort((a, b) => a.at - b.at || a.pitch - b.pitch)) {
    let at = n.at * STEP_S;
    if (n.part === 'uke') {
      // The strings one after the other.
      const k = strum.get(n.at) ?? 0;
      strum.set(n.at, k + 1);
      at += k * 0.007;
    }
    PLAY[n.part](at, n.len * STEP_S, n.pitch, n.vel * (0.95 + 0.1 * random()));
  }
  const rooms = [room(wet[0], 0), room(wet[1], 1.3)];
  // As loud as the drums allow, with the peaks rounded rather than cut.
  const pcm = Buffer.alloc(TOTAL * 4);
  for (let i = 0; i < TOTAL; i++) for (const ch of [0, 1]) pcm.writeInt16LE(Math.round(32_767 * 0.86 * Math.tanh(1.3 * (dry[ch][i] + 0.5 * rooms[ch][i]))), i * 4 + ch * 2);
  const dir = new URL('../src/client/music/', import.meta.url).pathname;
  writeFileSync(`${dir}lobby.mid`, midiFile());
  const ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '112k', '-metadata', 'title=Lobby', `${dir}lobby.mp3`], { input: pcm, maxBuffer: 1 << 28 });
  if (ff.status !== 0) throw new Error(`ffmpeg: ${ff.stderr?.toString() || ff.error?.message}`);
  console.log(`${notes.length} notes, ${TOTAL / RATE} s`);
}
