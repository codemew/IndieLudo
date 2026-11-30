// @vitest-environment happy-dom
/** Portrait is locked on a phone only: a foldable opened up, or a tablet, turns freely. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { syncOrientationLock } from '../../../src/client/fullscreen.js';

function fake(w: number, h: number, installed = true) {
  const lock = vi.fn(async () => {});
  const unlock = vi.fn();
  vi.stubGlobal('screen', { width: w, height: h, orientation: { type: 'portrait-primary', lock, unlock, addEventListener() {} } });
  vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({ matches: installed && q.includes('display-mode'), media: q }) as MediaQueryList);
  return { lock, unlock };
}

describe('the orientation lock', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('a phone, or a foldable folded (cover screen): portrait', async () => {
    for (const [w, h] of [
      [390, 844],
      [416, 657],
    ]) {
      const { lock, unlock } = fake(w, h);
      await syncOrientationLock();
      expect(lock).toHaveBeenCalledWith('portrait');
      expect(unlock).not.toHaveBeenCalled();
    }
  });

  it('a foldable opened up (inner screen), or a tablet: unlocked', async () => {
    const { lock, unlock } = fake(840, 1113);
    await syncOrientationLock();
    expect(lock).not.toHaveBeenCalled();
    expect(unlock).toHaveBeenCalled();
  });

  it('nothing in a browser tab, where locking is not allowed', async () => {
    const { lock, unlock } = fake(390, 844, false);
    await syncOrientationLock();
    expect(lock).not.toHaveBeenCalled();
    expect(unlock).not.toHaveBeenCalled();
  });
});
