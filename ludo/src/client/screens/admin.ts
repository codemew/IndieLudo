import type { AdminLobby, MatchSummary } from '../../shared/types.js';
import { durationText, whenText } from '../history.js';
import { enterApp, signOut } from '../app.js';
import { ApiError, api } from '../api.js';
import { go } from '../router.js';
import { state, update } from '../store.js';
import { KEYS, storage } from '../storage.js';
import { $, confirmDialog, el, errorText, esc, modal, timeAgo, toast } from '../ui.js';

interface AdminUser {
  id: number;
  username: string;
  created_at: number;
  last_seen: number;
  games_played: number;
  wins: number;
}
interface AdminSession {
  id: number;
  user_id: number | null;
  username: string | null;
  device_id: number;
  is_admin: number;
  user_agent: string;
  last_seen: number;
}
interface AdminDevice {
  id: number;
  user_agent: string;
  ip_first_seen: string;
  verified_at: number;
  last_seen: number;
  /** When it entered the learning code, if it did. */
  learning_at?: number | null;
}

/** Short, readable device label from a user agent string. */
function deviceLabel(ua: string): string {
  const os = /Android [\d.]+/.exec(ua)?.[0] ?? /iPhone|iPad/.exec(ua)?.[0] ?? /Windows|Mac OS X|Linux/.exec(ua)?.[0] ?? 'Unknown';
  const browser = /SamsungBrowser|CriOS|FxiOS|Firefox|Edg|Chrome|Safari/.exec(ua)?.[0] ?? '';
  return `${os}${browser ? ' · ' + browser.replace('CriOS', 'Chrome').replace('FxiOS', 'Firefox').replace('Edg', 'Edge') : ''}`;
}

export function adminLoginDialog(): void {
  const body = el(`
    <form class="form" autocomplete="off">
      <input class="input" type="password" placeholder="Admin password" maxlength="128" enterkeyhint="go" />
      <p class="form-error"></p>
    </form>`);
  const input = $<HTMLInputElement>(body, 'input');
  const errEl = $(body, '.form-error');
  const submit = async () => {
    try {
      const r = await api<{ token: string }>('POST', '/admin/login', { password: input.value });
      storage.set(KEYS.session, r.token);
      update({ isAdmin: true });
      if (state.user) go('admin');
      else await enterApp();
      return true;
    } catch (e) {
      errEl.textContent = errorText((e as ApiError).code);
      return false;
    }
  };
  const m = modal({ title: 'Admin login', body, actions: [{ label: 'Cancel' }, { label: 'Log in', kind: 'primary', onClick: submit }] });
  body.addEventListener('submit', (e) => {
    e.preventDefault();
    void submit().then((ok) => ok && m.close());
  });
}

type Tab = 'users' | 'lobbies' | 'history' | 'passwords' | 'devices' | 'sessions' | 'code';

interface CreateAccessInfo {
  source: 'config' | 'admin';
  hosts: { userId: number; username: string; grantedAt: number }[];
}

export function adminScreen(root: HTMLElement): void {
  let tab: Tab = 'users';
  root.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="back" aria-label="Back">‹</button>
      <div class="topbar-title"><div class="eyebrow">Admin</div><div class="lobby-name">Control panel</div></div>
      <button class="icon-btn" id="exit" aria-label="Leave admin">⏻</button>
    </header>
    <nav class="tabs">
      <button data-tab="users" class="active">Users</button>
      <button data-tab="lobbies">Lobbies</button>
      <button data-tab="history">History</button>
      <button data-tab="passwords">Passwords</button>
      <button data-tab="devices">Devices</button>
      <button data-tab="sessions">Sessions</button>
      <button data-tab="code">Codes</button>
    </nav>
    <section class="admin-body" id="panel"></section>`;
  const panel = $(root, '#panel');

  $(root, '#back').onclick = () => (state.user ? go('home') : void exitAdmin());
  $(root, '#exit').onclick = () => void exitAdmin();
  for (const b of root.querySelectorAll<HTMLButtonElement>('.tabs button')) {
    b.onclick = () => {
      tab = b.dataset.tab as Tab;
      root.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
      void load();
    };
  }

  async function exitAdmin(): Promise<void> {
    try {
      await api('POST', '/admin/logout');
    } catch {
      /* ignore */
    }
    update({ isAdmin: false });
    if (state.user) go('home');
    else signOut();
  }

  const guard = async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await fn();
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401 || err.status === 403) {
        toast('Admin session ended', 'error');
        await exitAdmin();
        return undefined;
      }
      toast(errorText(err.code), 'error');
      return undefined;
    }
  };

  async function load(): Promise<void> {
    panel.innerHTML = '<div class="loading"><span class="spinner"></span></div>';
    if (tab === 'users') return renderUsers('');
    if (tab === 'lobbies') return renderLobbies();
    if (tab === 'history') return renderHistory();
    if (tab === 'passwords') return renderPasswords();
    if (tab === 'devices') return renderDevices();
    if (tab === 'sessions') return renderSessions();
    return renderCode();
  }

  async function renderUsers(q: string): Promise<void> {
    const users = await guard(() => api<AdminUser[]>('GET', `/admin/users?q=${encodeURIComponent(q)}`));
    if (!users) return;
    // Another tab was picked while this one loaded: leave the panel to it.
    if (tab !== 'users') return;
    panel.innerHTML = `
      <input class="input search" placeholder="Search users" value="${esc(q)}" />
      <div class="admin-bar"><p class="muted small">${users.length} user${users.length === 1 ? '' : 's'}</p><button class="chip chip-danger" id="reset-all">↺ Reset everyone's stats</button></div>
      <ul class="admin-list">${users
        .map(
          (u) => `
        <li data-id="${u.id}">
          <div class="row-main"><b>${esc(u.username)}</b><span class="muted small">#${u.id} · seen ${timeAgo(u.last_seen)} · ${u.wins}/${u.games_played} wins</span></div>
          <div class="row-actions"><button class="chip" data-act="rename">Rename</button><button class="chip" data-act="reset">↺ Reset stats</button><button class="chip chip-danger" data-act="delete">Delete</button></div>
        </li>`,
        )
        .join('')}</ul>`;
    const search = $<HTMLInputElement>(panel, '.search');
    let t: ReturnType<typeof setTimeout>;
    search.oninput = () => {
      clearTimeout(t);
      t = setTimeout(() => void renderUsers(search.value).then(() => $<HTMLInputElement>(panel, '.search')?.focus()), 300);
    };
    $(panel, '#reset-all').onclick = async () => {
      if (!(await confirmDialog("Reset everyone's stats?", "Every player's wins and games played go back to 0. The match history stays. This cannot be undone.", 'Reset all', true))) return;
      const r = await guard(() => api<{ users: number }>('POST', '/admin/stats/reset'));
      if (r) toast(`Stats reset for ${r.users} player${r.users === 1 ? '' : 's'}`, 'success');
      void renderUsers(search.value);
    };
    panel.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => {
      const id = Number(b.closest('li')!.dataset.id);
      const user = users.find((u) => u.id === id)!;
      b.onclick = async () => {
        if (b.dataset.act === 'reset') {
          if (!(await confirmDialog(`Reset ${user.username}'s stats?`, `Their ${user.wins} win${user.wins === 1 ? '' : 's'} and ${user.games_played} game${user.games_played === 1 ? '' : 's'} played go back to 0. The match history stays.`, 'Reset', true))) return;
          if (await guard(() => api('POST', `/admin/users/${id}/reset-stats`))) toast(`${user.username}'s stats reset`, 'success');
          return void renderUsers(search.value);
        }
        if (b.dataset.act === 'delete') {
          if (!(await confirmDialog(`Delete ${user.username}?`, 'Their sessions end and they leave any lobby. This cannot be undone.', 'Delete', true))) return;
          if (await guard(() => api('DELETE', `/admin/users/${id}`))) toast('User deleted', 'success');
          return void renderUsers(search.value);
        }
        const body = el(`<form class="form"><input class="input" value="${esc(user.username)}" maxlength="16" /><p class="form-error"></p></form>`);
        modal({
          title: `Rename ${user.username}`,
          body,
          actions: [
            { label: 'Cancel' },
            {
              label: 'Save',
              kind: 'primary',
              onClick: async () => {
                try {
                  await api('PATCH', `/admin/users/${id}`, { username: $<HTMLInputElement>(body, 'input').value.trim() });
                  void renderUsers(search.value);
                  return true;
                } catch (e) {
                  $(body, '.form-error').textContent = errorText((e as ApiError).code);
                  return false;
                }
              },
            },
          ],
        });
      };
    });
  }

  async function renderLobbies(): Promise<void> {
    const lobbies = await guard(() => api<AdminLobby[]>('GET', '/admin/lobbies'));
    if (!lobbies) return;
    if (tab !== 'lobbies') return;
    panel.innerHTML = `
      <p class="muted small">Open lobbies. Closing one sends everyone in it home; a game in progress is stopped and not counted.</p>
      ${lobbies.length ? '' : '<p class="muted center">No lobbies right now.</p>'}
      <ul class="admin-list">${lobbies
        .map(
          (l) => `
        <li data-id="${esc(l.id)}">
          <div class="row-main">
            <b>${esc(l.name)} ${l.status === 'playing' ? '<span class="tag tag-ok">playing</span>' : '<span class="tag">waiting</span>'}</b>
            <span class="muted small">host ${esc(l.hostName)} · ${l.players}/${l.size ?? 4} · opened ${timeAgo(l.createdAt)}</span>
            <span class="muted small">${l.members.map((m) => `${m.isBot ? '🤖 ' : m.watching ? '👀 ' : ''}${esc(m.username)}${!m.isBot && !m.connected ? ' (offline)' : ''}`).join(', ')}</span>
          </div>
          <div class="row-actions"><button class="chip" data-act="password">🔑 Password</button><button class="chip chip-danger">Close lobby</button></div>
        </li>`,
        )
        .join('')}</ul>`;
    panel.querySelectorAll<HTMLButtonElement>('[data-act=password]').forEach((b) => {
      const id = b.closest('li')!.dataset.id!;
      const lobby = lobbies.find((l) => l.id === id)!;
      b.onclick = () => lobbyPasswordDialog(lobby.id, lobby.name);
    });
    panel.querySelectorAll<HTMLButtonElement>('.chip-danger').forEach((b) => {
      const id = b.closest('li')!.dataset.id!;
      const lobby = lobbies.find((l) => l.id === id)!;
      b.onclick = async () => {
        const playing = lobby.status === 'playing';
        if (!(await confirmDialog(`Close "${lobby.name}"?`, `Everyone in it goes back home${playing ? ' and the game in progress ends without a result' : ''}.`, 'Close lobby', true))) return;
        if (await guard(() => api('DELETE', `/admin/lobbies/${encodeURIComponent(id)}`))) toast('Lobby closed', 'success');
        void renderLobbies();
      };
    });
  }

  /** A new join password for one lobby: who is in it stays; new joiners need the new one. */
  function lobbyPasswordDialog(id: string, name: string): void {
    const body = el(`
      <form class="form" autocomplete="off">
        <p class="muted small">Players already in it stay. Anyone joining from now on needs the new password.</p>
        <input class="input" name="password" maxlength="64" placeholder="New lobby password" />
        <p class="form-error"></p>
      </form>`);
    const input = $<HTMLInputElement>(body, 'input');
    const save = async () => {
      if (!input.value) {
        $(body, '.form-error').textContent = 'Type the new password.';
        return false;
      }
      try {
        await api('PATCH', `/admin/lobbies/${encodeURIComponent(id)}`, { password: input.value });
        toast(`New password for ${name}`, 'success');
        return true;
      } catch (e) {
        const err = e as ApiError;
        $(body, '.form-error').textContent = errorText(err.code);
        return false;
      }
    };
    const m = modal({ title: `Password for "${name}"`, body, actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: save }] });
    body.addEventListener('submit', (e) => {
      e.preventDefault();
      void save().then((ok) => ok && m.close());
    });
  }

  /**
   * The creation password (the one in config.json until one is set here; a password set here
   * wins) and the accounts that entered it once and create lobbies without it.
   */
  /** Every finished match, newest first, a page at a time: delete one, or all of them. */
  async function renderHistory(older: MatchSummary[] = []): Promise<void> {
    const before = older.at(-1)?.endedAt;
    const page = await guard(() => api<{ matches: MatchSummary[]; more: boolean }>('GET', `/history${before ? `?before=${before}` : ''}`));
    if (!page) return;
    if (tab !== 'history') return;
    const matches = [...older, ...page.matches];
    // Plain text (confirmDialog escapes it); `places` is the same, escaped for the list.
    const placesText = (m: MatchSummary) => m.players.map((p) => `${p.won ? '👑 ' : ''}${p.username}`).join(' · ');
    const places = (m: MatchSummary) => esc(placesText(m));
    panel.innerHTML = `
      <div class="admin-bar"><p class="muted small">${matches.length}${page.more ? '+' : ''} match${matches.length === 1 ? '' : 'es'}</p>${matches.length ? '<button class="chip chip-danger" id="delete-all">🗑 Delete all</button>' : ''}</div>
      <ul class="admin-list">${
        matches
          .map(
            (m) => `
        <li data-id="${esc(m.id)}">
          <div class="row-main"><b>${esc(whenText(m.endedAt))}</b><span class="muted small">${m.teams ? 'Team-up' : 'Classic'} · ${m.players.length} players · ${durationText(m.endedAt - m.startedAt)}</span><span class="small">${places(m)}</span></div>
          <div class="row-actions"><button class="chip chip-danger" data-act="delete">Delete</button></div>
        </li>`,
          )
          .join('') || '<li><p class="muted">No finished matches.</p></li>'
      }</ul>
      ${page.more ? '<button class="btn btn-ghost" id="older">Show older matches</button>' : ''}`;
    panel.querySelector<HTMLButtonElement>('#older')?.addEventListener('click', () => void renderHistory(matches));
    panel.querySelector<HTMLButtonElement>('#delete-all')?.addEventListener('click', async () => {
      if (!(await confirmDialog('Delete the whole match history?', 'Every finished match disappears from the History, for everyone. Games being played now are kept. This cannot be undone.', 'Delete all', true))) return;
      const r = await guard(() => api<{ matches: number }>('DELETE', '/admin/history'));
      if (r) toast(`${r.matches} match${r.matches === 1 ? '' : 'es'} deleted`, 'success');
      void renderHistory();
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-act=delete]').forEach((b) => {
      const id = b.closest('li')!.dataset.id!;
      const m = matches.find((x) => x.id === id)!;
      b.onclick = async () => {
        if (!(await confirmDialog('Delete this match?', `${whenText(m.endedAt)}: ${placesText(m)}. It disappears from the History for everyone.`, 'Delete', true))) return;
        if (await guard(() => api('DELETE', `/admin/history/${encodeURIComponent(id)}`))) toast('Match deleted', 'success');
        void renderHistory();
      };
    });
  }

  async function renderPasswords(): Promise<void> {
    const info = await guard(() => api<CreateAccessInfo>('GET', '/admin/create-access'));
    if (!info) return;
    if (tab !== 'passwords') return;
    paintPasswords(info);
  }

  function paintPasswords(info: CreateAccessInfo): void {
    panel.innerHTML = `
      <div class="code-card pw-card">
        <p class="muted">Lobby creation password</p>
        <p><b>${info.source === 'admin' ? 'Set here in the admin panel' : 'From config.json'}</b></p>
        <form class="form" id="create-pw-form" autocomplete="off">
          <input class="input" type="password" name="pw" maxlength="128" placeholder="New creation password" autocomplete="new-password" />
          <input class="input" type="password" name="pw2" maxlength="128" placeholder="Type it again" autocomplete="new-password" />
          <p class="form-error"></p>
          <button class="btn btn-primary" type="submit">Save new creation password</button>
        </form>
        ${info.source === 'admin' ? '<button class="btn btn-ghost" id="use-config">Use the password from config.json again</button>' : ''}
        <p class="muted small">A new creation password (here, or back to config.json's) forgets every remembered host below: they type it once more. To change a lobby's join password, use 🔑 in Lobbies.</p>
      </div>
      <div class="menu-heading">Remembered hosts (${info.hosts.length})</div>
      <p class="muted small">These accounts entered the creation password once and create lobbies without it, on any phone.</p>
      <ul class="admin-list">${
        info.hosts.length
          ? info.hosts
              .map(
                (h) => `
        <li data-id="${h.userId}">
          <div class="row-main"><b>${esc(h.username)}</b><span class="muted small">#${h.userId} · remembered ${timeAgo(h.grantedAt)}</span></div>
          <div class="row-actions"><button class="chip chip-danger">Forget</button></div>
        </li>`,
              )
              .join('')
          : '<li class="muted">Nobody yet.</li>'
      }</ul>`;
    const form = $<HTMLFormElement>(panel, '#create-pw-form');
    form.onsubmit = async (e) => {
      e.preventDefault();
      const pw = $<HTMLInputElement>(form, '[name=pw]').value;
      const err = $(form, '.form-error');
      if (pw.length < 4) return void (err.textContent = 'Use at least 4 characters.');
      if (pw !== $<HTMLInputElement>(form, '[name=pw2]').value) return void (err.textContent = "The two don't match.");
      if (info.hosts.length && !(await confirmDialog('Change the creation password?', `The ${info.hosts.length} remembered host${info.hosts.length === 1 ? '' : 's'} will need to type the new one once.`, 'Change'))) return;
      const next = await guard(() => api<CreateAccessInfo>('PUT', '/admin/create-password', { password: pw }));
      if (next) {
        toast('Creation password changed', 'success');
        paintPasswords(next);
      }
    };
    panel.querySelector<HTMLButtonElement>('#use-config')?.addEventListener('click', async () => {
      if (!(await confirmDialog('Use config.json again?', 'The password set here is removed, and remembered hosts type the config.json one once.', 'Use config.json'))) return;
      const next = await guard(() => api<CreateAccessInfo>('PUT', '/admin/create-password', { password: null }));
      if (next) {
        toast('Using the config.json creation password', 'success');
        paintPasswords(next);
      }
    });
    panel.querySelectorAll<HTMLButtonElement>('.admin-list .chip-danger').forEach((b) => {
      const id = Number(b.closest('li')!.dataset.id);
      b.onclick = async () => {
        if (await guard(() => api('DELETE', `/admin/create-access/${id}`))) toast('Forgotten: they need the creation password again', 'success');
        void renderPasswords();
      };
    });
  }

  async function renderDevices(): Promise<void> {
    const devices = await guard(() => api<AdminDevice[]>('GET', '/admin/devices'));
    if (!devices) return;
    if (tab !== 'devices') return;
    panel.innerHTML = `
      <p class="muted small">Devices that entered the access code. Revoking one makes it enter the code again. 🦉 marks those that entered the learning code, too.</p>
      <ul class="admin-list">${devices
        .map(
          (d) => `
        <li data-id="${d.id}">
          <div class="row-main"><b>${esc(deviceLabel(d.user_agent))}${d.learning_at ? ' 🦉' : ''}</b><span class="muted small">#${d.id} · ${esc(d.ip_first_seen)} · seen ${timeAgo(d.last_seen)}</span></div>
          <div class="row-actions">${d.learning_at ? '<button class="chip" data-act="learning">Stop learning</button>' : ''}<button class="chip chip-danger">Revoke device</button></div>
        </li>`,
        )
        .join('')}</ul>`;
    panel.querySelectorAll<HTMLButtonElement>('.chip-danger').forEach((b) => {
      const id = Number(b.closest('li')!.dataset.id);
      b.onclick = async () => {
        if (!(await confirmDialog('Revoke device?', 'It will be signed out and must enter the access code again.', 'Revoke', true))) return;
        if (await guard(() => api('DELETE', `/admin/devices/${id}`))) toast('Device revoked', 'success');
        void renderDevices();
      };
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-act=learning]').forEach((b) => {
      const id = Number(b.closest('li')!.dataset.id);
      b.onclick = async () => {
        if (!(await confirmDialog('Stop learning on this device?', 'The chess school closes on it until the learning code is entered again. Nothing learned is lost.', 'Stop learning', true))) return;
        if (await guard(() => api('DELETE', `/admin/devices/${id}/learning`))) toast('The learning code is needed again there', 'success');
        void renderDevices();
      };
    });
  }

  async function renderSessions(): Promise<void> {
    const sessions = await guard(() => api<AdminSession[]>('GET', '/admin/sessions'));
    if (!sessions) return;
    if (tab !== 'sessions') return;
    panel.innerHTML = `
      <p class="muted small">Signed-in phones. Revoking a session signs that phone out (it keeps its device access).</p>
      <ul class="admin-list">${sessions
        .map(
          (s) => `
        <li data-id="${s.id}">
          <div class="row-main"><b>${s.username ? esc(s.username) : '(admin only)'}${s.is_admin ? ' 🛡️' : ''}</b><span class="muted small">${esc(deviceLabel(s.user_agent))} · device #${s.device_id} · seen ${timeAgo(s.last_seen)}</span></div>
          <div class="row-actions"><button class="chip chip-danger">Revoke</button></div>
        </li>`,
        )
        .join('')}</ul>`;
    panel.querySelectorAll<HTMLButtonElement>('.chip-danger').forEach((b) => {
      const id = Number(b.closest('li')!.dataset.id);
      b.onclick = async () => {
        if (await guard(() => api('DELETE', `/admin/sessions/${id}`))) toast('Session revoked', 'success');
        void renderSessions();
      };
    });
  }

  async function renderCode(): Promise<void> {
    const r = await guard(() => api<{ code: string; learning: string }>('GET', '/admin/code'));
    if (!r) return;
    if (tab !== 'code') return;
    const paint = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;
    panel.innerHTML = `
      <div class="code-card">
        <p class="muted">Current access code</p>
        <div class="code-big" id="code">${paint(r.code)}</div>
        <p class="muted small">New devices need this once. Devices that already entered a code stay verified when it changes.</p>
        <button class="btn btn-primary" id="new-code">Regenerate code</button>
      </div>
      <div class="code-card">
        <p class="muted">🦉 Current learning code</p>
        <div class="code-big" id="learning-code">${paint(r.learning)}</div>
        <p class="muted small">Opens the chess school (♟️ Chess → Learn against the computer) on a device, once. Only admins can see it. It changes at every start of the server and when you make a new one; devices that already entered it stay open.</p>
        <button class="btn btn-primary" id="new-learning-code">Regenerate learning code</button>
      </div>`;
    const renew = (button: string, url: string, shown: string) => {
      $(panel, button).onclick = async () => {
        const n = await guard(() => api<{ code: string }>('POST', url));
        if (!n) return;
        $(panel, shown).textContent = paint(n.code);
        toast('New code generated', 'success');
      };
    };
    renew('#new-code', '/admin/code/rotate', '#code');
    renew('#new-learning-code', '/admin/learning-code/rotate', '#learning-code');
  }

  void load();
}
