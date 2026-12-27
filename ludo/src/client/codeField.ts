import { ApiError } from './api.js';
import { vibrate } from './haptics.js';
import { play } from './sound.js';
import { $, el, errorText } from './ui.js';

export interface CodeFieldOptions {
  /** The input's id; the line for errors below it gets `errorId`. */
  id: string;
  errorId: string;
  label: string;
  /** Asks the server; throws an ApiError when the code is wrong. */
  send: (code: string) => Promise<void>;
  /** The code was right (called a moment later, once that has been seen). */
  done: () => void;
}

/** Six digits to type: one real input behind six visual boxes, so paste and autofill just work. Sent with the last digit. */
export function codeField(o: CodeFieldOptions): { el: HTMLElement; destroy: () => void } {
  const root = el(`
    <div class="code-field">
      <label class="otp" for="${o.id}">
        <input id="${o.id}" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" aria-label="${o.label}" />
        <div class="otp-boxes">${'<span class="otp-box"></span>'.repeat(6)}</div>
      </label>
      <p class="form-error" id="${o.errorId}" role="alert"></p>
    </div>`);
  const input = $<HTMLInputElement>(root, 'input');
  const boxes = [...root.querySelectorAll<HTMLElement>('.otp-box')];
  const errorEl = $(root, '.form-error');
  const otp = $(root, '.otp');
  let busy = false;
  let gone = false;
  let lockTimer: ReturnType<typeof setInterval> | undefined;

  const paint = () => {
    const v = input.value;
    boxes.forEach((b, i) => {
      b.textContent = v[i] ?? '';
      b.classList.toggle('filled', i < v.length);
      b.classList.toggle('caret', i === Math.min(v.length, 5) && document.activeElement === input);
    });
  };

  const lockFor = (sec: number) => {
    input.disabled = true;
    let left = sec;
    const tick = () => {
      errorEl.textContent = `Too many attempts. Try again in ${left >= 60 ? `${Math.ceil(left / 60)} min` : `${left}s`}.`;
      if (left-- <= 0) {
        clearInterval(lockTimer);
        input.disabled = false;
        errorEl.textContent = '';
        input.focus();
      }
    };
    tick();
    lockTimer = setInterval(tick, 1000);
  };

  const submit = async () => {
    if (busy) return;
    busy = true;
    otp.classList.add('checking');
    try {
      await o.send(input.value);
      if (gone) return;
      otp.classList.add('ok');
      play('home');
      vibrate(30);
      setTimeout(() => !gone && o.done(), 450);
    } catch (e) {
      if (gone) return;
      const err = e as ApiError;
      otp.classList.remove('shake');
      void otp.offsetWidth;
      otp.classList.add('shake');
      play('error');
      vibrate([40, 40, 40]);
      input.value = '';
      paint();
      if (err.status === 429) lockFor(err.retryAfterSec ?? 60);
      else errorEl.textContent = err.code === 'NETWORK' ? 'No connection.' : err.code === 'INVALID_CODE' ? 'That code is not right.' : errorText(err.code);
    } finally {
      busy = false;
      otp.classList.remove('checking');
    }
  };

  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 6);
    errorEl.textContent = '';
    paint();
    if (input.value.length === 6) void submit();
  });
  input.addEventListener('focus', paint);
  input.addEventListener('blur', paint);
  setTimeout(() => input.focus(), 250);
  paint();
  return {
    el: root,
    destroy: () => {
      gone = true;
      clearInterval(lockTimer);
    },
  };
}
