import { isPhoneScreen } from './rotateHint.js';
import { ICONS } from './ui.js';

type FsDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

export function canFullscreen(): boolean {
  const d = document as FsDocument;
  return Boolean(d.fullscreenEnabled || d.webkitFullscreenEnabled);
}

export function isFullscreen(): boolean {
  const d = document as FsDocument;
  return Boolean(d.fullscreenElement || d.webkitFullscreenElement);
}

export function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isStandalone(): boolean {
  return window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export async function exitFullscreen(): Promise<void> {
  const d = document as FsDocument;
  try {
    if (d.exitFullscreen) await d.exitFullscreen();
    else await d.webkitExitFullscreen?.();
  } catch {
    /* already left */
  }
}

/** Calls fn whenever fullscreen is entered or left. Returns the unsubscribe function. */
export function onFullscreenChange(fn: () => void): () => void {
  document.addEventListener('fullscreenchange', fn);
  document.addEventListener('webkitfullscreenchange', fn);
  return () => {
    document.removeEventListener('fullscreenchange', fn);
    document.removeEventListener('webkitfullscreenchange', fn);
  };
}

type Lockable = ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void };

/**
 * Portrait on a phone, any way round on a bigger screen (a tablet, a foldable opened up: the game
 * has a landscape layout for those). Browsers allow a lock only in fullscreen or in the installed
 * app, which is when this applies it.
 */
export async function syncOrientationLock(): Promise<void> {
  if (!isFullscreen() && !isStandalone()) return;
  const o = screen.orientation as Lockable | undefined;
  try {
    if (isPhoneScreen()) await o?.lock?.('portrait');
    else o?.unlock?.();
  } catch {
    /* not supported (desktop, iOS) */
  }
}

/** Keeps the lock right as a foldable is opened or closed, and as fullscreen comes and goes. */
export function installOrientationLock(): void {
  let phone = isPhoneScreen();
  window.addEventListener('resize', () => {
    if (isPhoneScreen() === phone) return;
    phone = isPhoneScreen();
    void syncOrientationLock();
  });
  onFullscreenChange(() => void syncOrientationLock());
  void syncOrientationLock();
}

/** Must be called from a user gesture. Locks portrait on a phone, where the browser allows it. */
export async function enterFullscreen(): Promise<void> {
  if (isFullscreen() || !canFullscreen()) return;
  const el = document.documentElement as FsElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else await el.webkitRequestFullscreen?.();
  } catch {
    return;
  }
  await syncOrientationLock();
}

/**
 * Turns a button into a fullscreen on/off toggle that tracks the real state. Hidden when the
 * browser can't go fullscreen, or when the app is installed and already fullscreen.
 * Returns the cleanup function.
 */
export function bindFullscreenButton(btn: HTMLButtonElement): () => void {
  const paint = () => {
    // Chrome reports display-mode: fullscreen while API fullscreen is on, so check that first.
    btn.hidden = !canFullscreen() || (isStandalone() && !isFullscreen());
    btn.innerHTML = isFullscreen() ? ICONS.collapse : ICONS.expand;
    btn.setAttribute('aria-label', isFullscreen() ? 'Exit fullscreen' : 'Fullscreen');
  };
  paint();
  btn.onclick = () => void (isFullscreen() ? exitFullscreen() : enterFullscreen());
  return onFullscreenChange(paint);
}
