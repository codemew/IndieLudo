/** The learning code, which opens the chess school on a device: who sees it, what it opens, and for how long. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_PW, client, http, signup, startTestServer, verifiedDevice, type TestServer } from './serverHelpers.js';

let t: TestServer;
afterEach(async () => t?.close());

const unlock = (session: string, code: string) => http(t.base, 'POST', '/api/learning/unlock', { body: { code }, session });
const open = async (session: string) => (await http(t.base, 'GET', '/api/me', { session })).json.learning as boolean;
const now = () => t.server.ctx.learningGate.current;
const wrong = () => (now() === '000000' ? '000001' : '000000');
const admin = async () => (await http(t.base, 'POST', '/api/admin/login', { body: { password: ADMIN_PW }, device: await verifiedDevice(t) })).json.token as string;

describe('the learning code', () => {
  it('opens the school on this device, whoever plays on it; another device needs it as well', async () => {
    t = await startTestServer();
    const alice = await signup(t, 'alice');
    expect(await open(alice.token)).toBe(false);
    expect((await http(t.base, 'POST', '/api/learning/unlock', { body: { code: now() } })).status).toBe(401);
    const bad = await unlock(alice.token, wrong());
    expect([bad.status, bad.json.error]).toEqual([403, 'INVALID_CODE']);
    // The access code is another one.
    if (t.server.ctx.gate.current !== now()) expect((await unlock(alice.token, t.server.ctx.gate.current)).status).toBe(403);
    expect(await open(alice.token)).toBe(false);
    expect((await unlock(alice.token, `${now().slice(0, 3)} ${now().slice(3)}`)).status).toBe(200);
    expect(await open(alice.token)).toBe(true);
    // Somebody else on the same phone; and alice's brother on his own.
    const sister = await signup(t, 'sister', alice.device);
    expect(await open(sister.token)).toBe(true);
    const brother = await signup(t, 'brother');
    expect(await open(brother.token)).toBe(false);
  });

  it('stays the same while the server runs; a new one asks nobody again, a restart neither', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ludo-learning-'));
    try {
      t = await startTestServer({ dbPath: join(dir, 'db.sqlite') });
      const { token } = await signup(t, 'alice');
      const first = now();
      expect((await unlock(token, first)).status).toBe(200);
      expect(now()).toBe(first);
      do t.server.ctx.learningGate.rotate();
      while (now() === first);
      expect(await open(token)).toBe(true);
      const bob = await signup(t, 'bob');
      expect((await unlock(bob.token, first)).status).toBe(403);
      expect((await unlock(bob.token, now())).status).toBe(200);
      await t.close();
      t = await startTestServer({ dbPath: join(dir, 'db.sqlite') });
      expect(await open(token)).toBe(true);
      const c = await client(t, 'carol');
      expect(await c.emit('chess:home')).toEqual({ ok: false, error: 'LEARNING_LOCKED' });
      c.close();
    } finally {
      await t.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('is shown to admins only, and printed nowhere', async () => {
    const logs: string[] = [];
    t = await startTestServer({ gate: { maxFailsPerIp: 1000, globalFailRotateThreshold: 3 } }, { log: (m) => logs.push(m) });
    const c = await client(t, 'alice');
    expect((await http(t.base, 'GET', '/api/admin/code', { session: c.token })).status).toBe(403);
    expect((await http(t.base, 'POST', '/api/admin/learning-code/rotate', { session: c.token })).status).toBe(403);
    expect((await http(t.base, 'DELETE', '/api/admin/devices/1/learning', { session: c.token })).status).toBe(403);
    expect(JSON.stringify([c.hello, (await http(t.base, 'GET', '/api/me', { session: c.token })).json])).not.toContain(now());
    c.close();
    const a = await admin();
    expect((await http(t.base, 'GET', '/api/admin/code', { session: a })).json).toEqual({ code: t.server.ctx.gate.current, learning: now() });
    const access = t.server.ctx.gate.current;
    expect((await http(t.base, 'POST', '/api/admin/learning-code/rotate', { session: a })).json.code).toBe(now());
    expect(t.server.ctx.gate.current).toBe(access);
    // Too many wrong ones: there is a new code, and the log says so without saying which.
    for (let i = 0; i < 4; i++) await unlock(c.token, wrong());
    expect(logs.filter((l) => l.includes('too many wrong learning codes'))).toHaveLength(1);
    expect(logs.join('\n')).not.toContain(now());
  });

  it('guessing locks out, as with the access code', async () => {
    t = await startTestServer();
    const { token } = await signup(t, 'alice');
    for (let i = 0; i < 5; i++) expect((await unlock(token, wrong())).status).toBe(403);
    const locked = await unlock(token, now());
    expect([locked.status, locked.headers.get('retry-after')]).toEqual([429, '60']);
    // Only here: the access code can still be entered.
    expect((await http(t.base, 'POST', '/api/gate/verify', { body: { code: t.server.ctx.gate.current } })).status).toBe(200);
  });

  it('an admin sees which devices have it, and can take it back', async () => {
    t = await startTestServer();
    const alice = await signup(t, 'alice');
    await unlock(alice.token, now());
    const a = await admin();
    const devices = (await http(t.base, 'GET', '/api/admin/devices', { session: a })).json as { id: number; learning_at: number | null }[];
    const mine = devices.filter((d) => d.learning_at);
    expect(mine).toHaveLength(1);
    expect((await http(t.base, 'DELETE', `/api/admin/devices/${mine[0].id}/learning`, { session: a })).status).toBe(200);
    expect(await open(alice.token)).toBe(false);
    expect((await http(t.base, 'DELETE', '/api/admin/devices/999/learning', { session: a })).status).toBe(404);
  });
});
