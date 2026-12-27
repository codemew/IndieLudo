import { enterApp } from '../app.js';
import { api } from '../api.js';
import { codeField } from '../codeField.js';
import { KEYS, storage } from '../storage.js';
import { $ } from '../ui.js';

/** Access-code entry: what a new device sees first. */
export function gateScreen(root: HTMLElement): () => void {
  root.innerHTML = `
    <div class="center-stack gate">
      <div class="big-emoji">🔐</div>
      <h2>Enter access code</h2>
      <p class="muted">Ask the host for the 6-digit code shown on the server.</p>
    </div>`;
  const field = codeField({
    id: 'otp-input',
    errorId: 'gate-error',
    label: 'Access code',
    send: async (code) => {
      const r = await api<{ deviceToken: string }>('POST', '/gate/verify', { code });
      storage.set(KEYS.device, r.deviceToken);
    },
    done: () => void enterApp(),
  });
  $(root, '.gate').appendChild(field.el);
  return field.destroy;
}
