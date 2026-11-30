import { describe, expect, it } from 'vitest';
import { isPhoneScreen, isSideways } from '../../src/client/rotateHint.js';

describe('isSideways', () => {
  it('a phone turned sideways', () => {
    expect(isSideways({ orientationType: 'landscape-primary', screenW: 844, screenH: 390, typing: false })).toBe(true);
    // Without an orientation type, fall back on the screen's sides.
    expect(isSideways({ screenW: 844, screenH: 390, typing: false })).toBe(true);
  });

  it('an upright phone with the keyboard open is not sideways (the bug)', () => {
    expect(isSideways({ orientationType: 'portrait-primary', screenW: 390, screenH: 844, typing: true })).toBe(false);
    expect(isSideways({ orientationType: 'portrait-primary', screenW: 390, screenH: 844, typing: false })).toBe(false);
  });

  it('never while typing, and never on tablets or desktops', () => {
    expect(isSideways({ orientationType: 'landscape-primary', screenW: 844, screenH: 390, typing: true })).toBe(false);
    expect(isSideways({ orientationType: 'landscape-primary', screenW: 1180, screenH: 820, typing: false })).toBe(false);
  });
});

describe('foldables (Galaxy Z Fold8)', () => {
  it('the cover screen (about 416 x 657 CSS px) is a phone: turned sideways it asks to be held upright', () => {
    expect(isPhoneScreen(416, 657)).toBe(true);
    expect(isSideways({ orientationType: 'landscape-primary', screenW: 657, screenH: 416, typing: false })).toBe(true);
  });

  it('the inner screen (about 840 x 1113) is not: it plays either way round', () => {
    expect(isPhoneScreen(840, 1113)).toBe(false);
    expect(isSideways({ orientationType: 'landscape-primary', screenW: 1113, screenH: 840, typing: false })).toBe(false);
    // At a denser display setting too.
    expect(isSideways({ orientationType: 'landscape-primary', screenW: 933, screenH: 704, typing: false })).toBe(false);
  });
});
