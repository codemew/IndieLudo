import express, { type NextFunction, type Request, type Response } from 'express';
import { adminRouter } from './admin.js';
import type { Ctx } from './context.js';
import { AppError } from './errors.js';
import type { Gate } from './gate.js';
import { isAvatarId } from '../shared/avatars.js';
import { safeEqual } from './lobbies.js';
import { RateLimiter } from './rateLimit.js';
import type { User } from './users.js';
import type { Device, ResolvedSession } from './sessions.js';

export const DEVICE_COOKIE = 'ludo_device';
const DEVICE_COOKIE_MAX_AGE = 10 * 365 * 24 * 3600;

export interface ApiOptions {
  /** Every gate attempt is answered after the same delay, right or wrong. */
  gateDelayMs?: number;
}

interface Locals {
  device?: Device;
  deviceToken?: string;
  deviceFromCookieOnly?: boolean;
  auth?: ResolvedSession;
}

function locals(res: Response): Locals {
  return res.locals as Locals;
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function setDeviceCookie(req: Request, res: Response, token: string): void {
  res.cookie(DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: req.secure,
    sameSite: 'strict',
    path: '/',
    maxAge: DEVICE_COOKIE_MAX_AGE * 1000,
  });
}

export function bearer(req: Request): string | undefined {
  const h = req.headers.authorization;
  return h?.startsWith('Bearer ') ? h.slice(7) : undefined;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function apiRouter(ctx: Ctx, opts: ApiOptions = {}): express.Router {
  const api = express.Router();
  // Parsed here, not in front of the router, so a too-large or broken body reaches the JSON
  // error handler below instead of Express's HTML error page.
  api.use(express.json({ limit: '4kb' }));
  const gateDelayMs = opts.gateDelayMs ?? 300;
  const signupLimiter = new RateLimiter(10, 60_000);
  const adminLoginLimiter = new RateLimiter(5, 60_000);
  const renameLimiter = new RateLimiter(5, 60_000);
  // Trying avatars on is cheap and harmless, so it has its own, roomier limit.
  const avatarLimiter = new RateLimiter(20, 60_000);

  // Device token from header (localStorage copy) or cookie. Each copy restores the other.
  api.use((req, res, next) => {
    const fromHeader = req.get('x-device-token') || undefined;
    const fromCookie = parseCookies(req.headers.cookie)[DEVICE_COOKIE];
    const l = locals(res);
    for (const token of [fromHeader, fromCookie]) {
      const device = token ? ctx.devices.resolve(token) : undefined;
      if (device) {
        l.device = device;
        l.deviceToken = token;
        l.deviceFromCookieOnly = token === fromCookie && token !== fromHeader;
        if (token !== fromCookie) setDeviceCookie(req, res, token!);
        break;
      }
    }
    const auth = ctx.sessions.resolve(bearer(req));
    if (auth) {
      l.auth = auth;
      if (auth.user) ctx.users.touch(auth.user.id);
    }
    next();
  });

  const requireDevice = (_req: Request, res: Response, next: NextFunction) => {
    if (!locals(res).device) throw new AppError('DEVICE_NOT_VERIFIED', 401);
    next();
  };

  // ---- Reachable before the gate ----

  api.get('/gate/status', (_req, res) => {
    const l = locals(res);
    // Hand the token back only when the page lost its localStorage copy.
    res.json({ verified: Boolean(l.device), deviceToken: l.deviceFromCookieOnly ? l.deviceToken : undefined });
  });

  /** Tries a code; a wrong one is answered here (with `status`), and false comes back. */
  const codeFits = async (gate: Gate, req: Request, res: Response, status: number): Promise<boolean> => {
    const started = Date.now();
    const result = gate.verify(req.body?.code, req.ip ?? '');
    await sleep(Math.max(0, gateDelayMs - (Date.now() - started)));
    if (result.ok) return true;
    if (result.retryAfterSec) res.set('Retry-After', String(result.retryAfterSec));
    res.status(result.retryAfterSec ? 429 : status).json({ error: 'INVALID_CODE', retryAfterSec: result.retryAfterSec });
    return false;
  };

  api.post('/gate/verify', async (req, res) => {
    if (!(await codeFits(ctx.gate, req, res, 401))) return;
    const { token } = ctx.devices.create(req.get('user-agent') ?? '', req.ip ?? '');
    setDeviceCookie(req, res, token);
    res.json({ deviceToken: token });
  });

  // ---- Verified device, no session yet ----

  api.post('/users', requireDevice, (req, res) => {
    if (!signupLimiter.hit(req.ip ?? '')) throw new AppError('RATE_LIMITED', 429);
    const user = ctx.users.create(req.body?.username);
    const { token } = ctx.sessions.create({ userId: user.id, deviceId: locals(res).device!.id, userAgent: req.get('user-agent') });
    res.status(201).json({ token, user: { id: user.id, username: user.username } });
  });

  api.post('/admin/login', requireDevice, (req, res) => {
    if (!adminLoginLimiter.hit(req.ip ?? '')) throw new AppError('RATE_LIMITED', 429);
    const password = req.body?.password;
    if (typeof password !== 'string' || !safeEqual(password, ctx.config.adminPassword)) throw new AppError('WRONG_PASSWORD', 403);
    const l = locals(res);
    // A signed-in player is elevated in place; otherwise an admin-only session is issued.
    if (l.auth) {
      ctx.sessions.setAdmin(l.auth.session.id, true);
      res.json({ token: bearer(req) });
      return;
    }
    const { token } = ctx.sessions.create({ userId: null, deviceId: l.device!.id, isAdmin: true, userAgent: req.get('user-agent') });
    res.json({ token });
  });

  // ---- Everything below needs a session ----

  api.use((_req, res, next) => {
    if (!locals(res).auth) throw new AppError('UNAUTHORIZED', 401);
    next();
  });

  const publicUser = (u: User) => ({
    id: u.id,
    username: u.username,
    avatar: u.avatar,
    gamesPlayed: u.games_played,
    wins: u.wins,
    showDevice: u.show_device !== 0,
  });

  api.get('/me', (_req, res) => {
    const { user, isAdmin, session } = locals(res).auth!;
    res.json({ user: user && { ...publicUser(user), canCreate: ctx.hosts.isTrusted(user.id) }, isAdmin, learning: ctx.devices.canLearn(session.device_id) });
  });

  // The learning code opens the chess school on this device, for good (or until an admin closes it).
  api.post('/learning/unlock', async (req, res) => {
    if (!(await codeFits(ctx.learningGate, req, res, 403))) return;
    ctx.devices.setLearning(locals(res).auth!.session.device_id, Date.now());
    res.json({ ok: true });
  });

  // Players edit their profile (a new name and/or an avatar); lobbies and games in progress show it right away.
  api.patch('/me', (req, res) => {
    const { user } = locals(res).auth!;
    if (!user) throw new AppError('NOT_FOUND', 404);
    const { username, avatar, showDevice } = (req.body ?? {}) as { username?: unknown; avatar?: unknown; showDevice?: unknown };
    if (username === undefined && avatar === undefined && showDevice === undefined) throw new AppError('NOTHING_TO_CHANGE');
    // Renaming is limited tightly (impersonation, churn); an avatar-only save has its own limit.
    if (!(username !== undefined ? renameLimiter : avatarLimiter).hit(String(user.id))) throw new AppError('RATE_LIMITED', 429);
    // Check both before changing either, so a bad avatar doesn't leave a half-done edit.
    if (avatar !== undefined && avatar !== '' && !isAvatarId(avatar)) throw new AppError('INVALID_AVATAR');
    if (showDevice !== undefined && typeof showDevice !== 'boolean') throw new AppError('BAD_PAYLOAD');
    let updated = user;
    if (username !== undefined) updated = ctx.users.rename(user.id, username);
    if (avatar !== undefined) updated = ctx.users.setAvatar(user.id, avatar);
    if (showDevice !== undefined) updated = ctx.users.setShowDevice(user.id, showDevice);
    const profile = { username: updated.username, avatar: updated.avatar };
    ctx.lobbies.updateUser(user.id, profile);
    ctx.games.updateUser(user.id, profile);
    ctx.tables.updateUser(user.id, profile);
    ctx.refreshPresence();
    res.json({ user: { ...publicUser(updated), canCreate: ctx.hosts.isTrusted(user.id) } });
  });

  // The match history: every finished match (or only mine), newest first, a page at a time.
  api.get('/history', (req, res) => {
    const { user } = locals(res).auth!;
    const before = req.query.before === undefined ? undefined : Number(req.query.before);
    if (before !== undefined && !Number.isSafeInteger(before)) throw new AppError('BAD_PAYLOAD');
    const mine = req.query.mine === '1';
    if (mine && !user) return void res.json({ matches: [], more: false });
    res.json(ctx.history.list({ before, ...(mine && { userId: user!.id }) }));
  });

  api.get('/history/:id', (req, res) => {
    const id = String(req.params.id);
    const match = id.length <= 64 ? ctx.history.get(id) : undefined;
    if (!match) throw new AppError('NO_GAME', 404);
    res.json({ match });
  });

  api.post('/logout', (_req, res) => {
    const { session } = locals(res).auth!;
    ctx.sessions.revoke(session.id);
    ctx.kickSessions([session.id]);
    res.json({ ok: true });
  });

  api.post('/admin/logout', (_req, res) => {
    const { session, user } = locals(res).auth!;
    if (user) ctx.sessions.setAdmin(session.id, false);
    else ctx.sessions.revoke(session.id);
    res.json({ ok: true });
  });

  api.use('/admin', (_req, res, next) => {
    if (!locals(res).auth!.isAdmin) throw new AppError('FORBIDDEN', 403);
    next();
  });
  api.use('/admin', adminRouter(ctx));

  api.use((_req, _res) => {
    throw new AppError('NOT_FOUND', 404);
  });

  api.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.status).json({ error: err.code });
      return;
    }
    if (err && typeof err === 'object' && 'type' in err && (err as { type: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'PAYLOAD_TOO_LARGE' });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: 'BAD_JSON' });
      return;
    }
    console.error('[api]', err);
    res.status(500).json({ error: 'INTERNAL' });
  });

  return api;
}
