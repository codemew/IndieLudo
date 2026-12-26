/** The lobby music's score (scripts/lobby-tune.mts writes it) against what the player counts on. */
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CROSSFADE_S, TUNE_S } from '../../src/client/lobbyMusic.js';

vi.mock('../../src/client/music/lobby.mp3?url', () => ({ default: '/lobby.mp3' }));

/** The notes of a MIDI file: when each starts, in quarter notes, and its channel and pitch. */
function read(file: string) {
  const d = readFileSync(file);
  const perBeat = d.readUInt16BE(12);
  const notes: { at: number; channel: number; pitch: number }[] = [];
  let beatUs = 0;
  let end = 0;
  for (let p = 14; p < d.length; ) {
    const stop = p + 8 + d.readUInt32BE(p + 4);
    let now = 0;
    for (let i = p + 8; i < stop; ) {
      let n = 0;
      do n = (n << 7) | (d[i] & 127);
      while (d[i++] & 128);
      now += n;
      const kind = d[i++];
      if (kind === 255) {
        if (d[i] === 81) beatUs = d.readUIntBE(i + 2, 3);
        i += 2 + d[i + 1];
      } else if (kind >> 4 === 12) i++;
      else {
        if (kind >> 4 === 9) notes.push({ at: now / perBeat, channel: kind & 15, pitch: d[i] });
        i += 2;
      }
    }
    end = Math.max(end, now / perBeat);
    p = stop;
  }
  return { notes, end, beatS: beatUs / 1e6 };
}

describe('the lobby tune', () => {
  const { notes, end, beatS } = read('src/client/music/lobby.mid');
  const last = (TUNE_S - CROSSFADE_S) / beatS;

  it('is as long as the player thinks, in whole bars', () => {
    expect(beatS).toBe(0.5);
    expect(end * beatS).toBeGreaterThan(TUNE_S - 2);
    expect(end * beatS).toBeLessThanOrEqual(TUNE_S);
    expect(last % 4).toBe(0);
    // The sound made from it has the same length: 112,000 bits a second.
    expect(Math.abs((statSync('src/client/music/lobby.mp3').size * 8) / 112_000 - TUNE_S)).toBeLessThan(0.3);
  });

  it('where a repeat fades in over the end, both have the drum on the one and stand on the same chord', () => {
    const at = (beat: number) => notes.filter((n) => n.at === beat);
    for (const beat of [0, last]) expect(at(beat).some((n) => n.channel === 9 && n.pitch === 36)).toBe(true);
    const F_MAJOR = [5, 9, 0];
    // The bass (channel 5) and the ukulele (4) of the first two bars and of the last two.
    const under = (from: number) => notes.filter((n) => (n.channel === 4 || n.channel === 5) && n.at >= from && n.at < from + 8);
    for (const from of [0, last]) {
      expect(under(from).length).toBeGreaterThan(5);
      expect(under(from).every((n) => F_MAJOR.includes(n.pitch % 12))).toBe(true);
    }
  });
});
