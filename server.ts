import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  codingProblemInputSchema,
  codingProblemPatchSchema,
  createEmptyDatabase,
  customRoadmapSectionSchema,
  ENTITY_KEYS,
  hackathonInputSchema,
  hackathonPatchSchema,
  interviewQuestionInputSchema,
  interviewQuestionPatchSchema,
  jobApplicationInputSchema,
  jobApplicationPatchSchema,
  ROADMAP_IDS,
  ROADMAP_NODE_STATUSES,
  prepSheetEntryInputSchema,
  prepSheetEntryPatchSchema,
  resumePrepItemInputSchema,
  roadmapItemInputSchema,
  savedSiteInputSchema,
  savedSitePatchSchema,
  taskInputSchema,
  taskPatchSchema,
  type CustomRoadmap,
  type DatabaseData,
  type EntityKey,
  type PrepSheetEntry,
  type ResumePrepItem,
  type RoadmapItem,
  type SavedSite,
} from './src/lib/schemas.ts';
import { buildSeedDatabase } from './src/lib/seed-data.ts';
import {
  analyzeSmartAddInput,
  SmartAddApiError,
  SmartAddConfigError,
} from './src/lib/smart-add.ts';
import {
  getTelegramStatus,
  isTelegramConfigured,
  mutateDB,
  readDB,
  TelegramApiError,
  TelegramConfigError,
  waitForPendingWrites,
} from './src/lib/telegram-db.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

// --- Persistent Restart-Safe Access + Sliding Refresh Token Auth ---
const DATA_DIR = path.join(__dirname, '.data');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const SECRET_FILE = path.join(DATA_DIR, 'session-secret');

function resolveSessionSecret(): string {
  const fromEnv = (process.env.SESSION_SECRET ?? '').trim();
  if (fromEnv.length >= 16) return fromEnv;

  // Derive deterministically from configured server secrets so sessions stay
  // valid across container recycles / Cloud Run restarts with ephemeral disks.
  const envSeed = [
    (process.env.APP_PASSWORD ?? '').trim(),
    (process.env.TELEGRAM_BOT_TOKEN ?? '').trim(),
  ]
    .filter(Boolean)
    .join('::');
  if (envSeed) {
    return crypto
      .createHmac('sha256', envSeed)
      .update('careeros-persistent-session-key-v1')
      .digest('hex');
  }

  try {
    if (fs.existsSync(SECRET_FILE)) {
      const saved = fs.readFileSync(SECRET_FILE, 'utf-8').trim();
      if (saved.length >= 32) return saved;
    }
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = resolveSessionSecret();
const ACCESS_COOKIE_NAME = 'ccc_access';
const REFRESH_COOKIE_NAME = 'ccc_refresh';
const ACCESS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const REFRESH_TTL_MS = 180 * 24 * 60 * 60 * 1000; // 180 days (sliding renewal)

// Brute-force protection on login
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;

// General per-IP API rate limiting (keeps single-instance Telegram store responsive)
const API_WINDOW_MS = 60 * 1000;
const MAX_API_REQUESTS = 120;
const SMART_ADD_WINDOW_MS = 60 * 1000;
const MAX_SMART_ADD_REQUESTS = 20;
const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;
const SAFE_REQUEST_ID_RE = /^[A-Za-z0-9._-]{1,64}$/;

let isShuttingDown = false;

interface SessionRecord {
  id: string;
  device: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: number;
  revoked: boolean;
}

interface PersistedAuthState {
  revokedBefore: number;
  revokedIds: Record<string, number>; // sid -> expiresAt
  sessions: SessionRecord[];
}

const sessions = new Map<string, SessionRecord>();
const revokedSessionIds = new Map<string, number>();
let revokedBefore = 0;

function loadAuthState(): void {
  try {
    if (!fs.existsSync(SESSIONS_FILE)) return;
    const raw = fs.readFileSync(SESSIONS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedAuthState>;
    const now = Date.now();
    if (typeof parsed.revokedBefore === 'number') {
      revokedBefore = parsed.revokedBefore;
    }
    if (parsed.revokedIds && typeof parsed.revokedIds === 'object') {
      for (const [sid, exp] of Object.entries(parsed.revokedIds)) {
        if (typeof exp === 'number' && exp > now) {
          revokedSessionIds.set(sid, exp);
        }
      }
    }
    if (Array.isArray(parsed.sessions)) {
      for (const rec of parsed.sessions) {
        if (rec && rec.id && !rec.revoked && rec.expiresAt > now) {
          sessions.set(rec.id, rec);
        }
      }
    }
  } catch {
    // Ignore corrupt or missing local session cache; signed tokens still work.
  }
}

let persistTimer: NodeJS.Timeout | null = null;
function schedulePersistAuthState(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const now = Date.now();
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
      const revokedIdsObj: Record<string, number> = {};
      for (const [sid, exp] of revokedSessionIds.entries()) {
        if (exp > now) revokedIdsObj[sid] = exp;
      }
      const payload: PersistedAuthState = {
        revokedBefore,
        revokedIds: revokedIdsObj,
        sessions: Array.from(sessions.values()).filter((s) => !s.revoked && s.expiresAt > now),
      };
      fs.writeFileSync(SESSIONS_FILE, JSON.stringify(payload), { mode: 0o600 });
    } catch {
      // Ephemeral read-only filesystems can ignore disk persistence safely.
    }
  }, 150);
  persistTimer.unref();
}

loadAuthState();

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const apiRateBuckets = new Map<string, { count: number; resetAt: number }>();
const smartAddRateBuckets = new Map<string, { count: number; resetAt: number }>();

function getConfiguredPassword(): string {
  return (process.env.APP_PASSWORD ?? '').trim();
}

function isAuthEnabled(): boolean {
  return getConfiguredPassword().length > 0;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function safeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf-8'), Buffer.from(b, 'utf-8'));
}

function summarizeUserAgent(uaHeader: string | undefined): string {
  if (!uaHeader) return 'Unknown browser';
  const browser = uaHeader.includes('Edg/')
    ? 'Edge'
    : uaHeader.includes('Chrome/')
      ? 'Chrome'
      : uaHeader.includes('Firefox/')
        ? 'Firefox'
        : uaHeader.includes('Safari/')
          ? 'Safari'
          : 'Browser';
  const os = uaHeader.includes('Windows')
    ? 'Windows'
    : uaHeader.includes('Mac OS')
      ? 'macOS'
      : uaHeader.includes('Android')
        ? 'Android'
        : uaHeader.includes('iPhone') || uaHeader.includes('iPad')
          ? 'iOS'
          : uaHeader.includes('Linux')
            ? 'Linux'
            : 'Device';
  return `${browser} · ${os}`;
}

function isSessionRevoked(sid: string, iat: number): boolean {
  if (iat <= revokedBefore) return true;
  if (revokedSessionIds.has(sid)) return true;
  const existing = sessions.get(sid);
  if (existing && (existing.revoked || existing.expiresAt <= Date.now())) return true;
  return false;
}

function revokeSessionId(sid: string): void {
  sessions.delete(sid);
  revokedSessionIds.set(sid, Date.now() + REFRESH_TTL_MS);
  schedulePersistAuthState();
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  let changed = false;
  for (const [id, rec] of sessions.entries()) {
    if (rec.revoked || rec.expiresAt <= now) {
      sessions.delete(id);
      changed = true;
    }
  }
  for (const [id, exp] of revokedSessionIds.entries()) {
    if (exp <= now) {
      revokedSessionIds.delete(id);
      changed = true;
    }
  }
  if (changed) schedulePersistAuthState();
}

function signTokenPayload(data: Record<string, unknown>): string {
  const payload = Buffer.from(JSON.stringify(data), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedPayload(
  token: string | undefined,
): Record<string, unknown> | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as Record<
      string,
      unknown
    >;
    return parsed;
  } catch {
    return null;
  }
}

function signAccessToken(sessionId: string): string {
  const now = Date.now();
  return signTokenPayload({
    typ: 'access',
    sid: sessionId,
    iat: now,
    exp: now + ACCESS_TTL_MS,
  });
}

function signRefreshToken(sessionId: string, device: string): string {
  const now = Date.now();
  return signTokenPayload({
    typ: 'refresh',
    sid: sessionId,
    dev: device,
    iat: now,
    exp: now + REFRESH_TTL_MS,
  });
}

function ensureSessionRecord(sid: string, device: string, iat: number, exp: number): SessionRecord {
  const nowIso = new Date().toISOString();
  const existing = sessions.get(sid);
  if (existing) {
    existing.lastUsedAt = nowIso;
    existing.expiresAt = Math.max(existing.expiresAt, exp);
    return existing;
  }
  const hydrated: SessionRecord = {
    id: sid,
    device: device || 'Browser',
    createdAt: new Date(iat).toISOString(),
    lastUsedAt: nowIso,
    expiresAt: exp,
    revoked: false,
  };
  sessions.set(sid, hydrated);
  schedulePersistAuthState();
  return hydrated;
}

function verifyAccessToken(token: string | undefined): { sid: string } | null {
  const parsed = verifySignedPayload(token);
  if (!parsed) return null;
  if (parsed.typ !== 'access' || typeof parsed.sid !== 'string' || typeof parsed.exp !== 'number') {
    return null;
  }
  const iat = typeof parsed.iat === 'number' ? parsed.iat : 0;
  if (parsed.exp <= Date.now()) return null;
  if (isSessionRevoked(parsed.sid, iat)) return null;
  ensureSessionRecord(parsed.sid, 'Browser', iat || Date.now(), parsed.exp);
  return { sid: parsed.sid };
}

function verifyRefreshToken(
  token: string | undefined,
): { sid: string; dev: string; iat: number; exp: number } | null {
  const parsed = verifySignedPayload(token);
  if (!parsed) return null;
  if (
    parsed.typ !== 'refresh' ||
    typeof parsed.sid !== 'string' ||
    typeof parsed.exp !== 'number'
  ) {
    return null;
  }
  const iat = typeof parsed.iat === 'number' ? parsed.iat : 0;
  if (parsed.exp <= Date.now()) return null;
  if (isSessionRevoked(parsed.sid, iat)) return null;
  const dev = typeof parsed.dev === 'string' && parsed.dev ? parsed.dev : 'Browser';
  return { sid: parsed.sid, dev, iat: iat || Date.now(), exp: parsed.exp };
}

function createSession(req: Request): {
  session: SessionRecord;
  accessToken: string;
  refreshToken: string;
} {
  pruneExpiredSessions();
  const id = crypto.randomUUID();
  const now = Date.now();
  const device = summarizeUserAgent(req.headers['user-agent']);

  const session: SessionRecord = {
    id,
    device,
    createdAt: new Date(now).toISOString(),
    lastUsedAt: new Date(now).toISOString(),
    expiresAt: now + REFRESH_TTL_MS,
    revoked: false,
  };
  sessions.set(id, session);
  schedulePersistAuthState();

  return {
    session,
    accessToken: signAccessToken(id),
    refreshToken: signRefreshToken(id, device),
  };
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      out[key] = decodeURIComponent(val);
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0]?.trim() === 'https') return true;
  return isProduction;
}

function appendSetCookie(res: Response, cookieStr: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', [cookieStr]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieStr]);
  }
}

function setAuthCookies(
  req: Request,
  res: Response,
  accessToken: string,
  refreshToken: string,
): void {
  const securePart = isHttpsRequest(req) ? '; Secure; SameSite=None; Partitioned' : '; SameSite=Lax';
  const accessMaxAge = Math.floor(ACCESS_TTL_MS / 1000);
  const refreshMaxAge = Math.floor(REFRESH_TTL_MS / 1000);

  appendSetCookie(
    res,
    `${ACCESS_COOKIE_NAME}=${encodeURIComponent(accessToken)}; Path=/; Max-Age=${accessMaxAge}; HttpOnly${securePart}`,
  );
  appendSetCookie(
    res,
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(refreshToken)}; Path=/; Max-Age=${refreshMaxAge}; HttpOnly${securePart}`,
  );
}

function clearAuthCookies(req: Request, res: Response): void {
  const securePart = isHttpsRequest(req) ? '; Secure; SameSite=None; Partitioned' : '; SameSite=Lax';
  appendSetCookie(
    res,
    `${ACCESS_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly${securePart}`,
  );
  appendSetCookie(
    res,
    `${REFRESH_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly${securePart}`,
  );
  appendSetCookie(
    res,
    `${REFRESH_COOKIE_NAME}=; Path=/api/auth; Max-Age=0; HttpOnly${securePart}`,
  );
}

function extractRefreshToken(req: Request): string | undefined {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[REFRESH_COOKIE_NAME]) return cookies[REFRESH_COOKIE_NAME];
  const headerVal = req.headers['x-refresh-token'];
  if (typeof headerVal === 'string' && headerVal.trim()) return headerVal.trim();
  return undefined;
}

function extractBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
  const token = authHeader.slice('Bearer '.length).trim();
  return token || undefined;
}

function extractAccessToken(req: Request): string | undefined {
  const bearer = extractBearerToken(req);
  if (bearer) return bearer;
  const cookies = parseCookies(req.headers.cookie);
  return cookies[ACCESS_COOKIE_NAME];
}

function getClientIp(req: Request): string {
  if (req.ip && req.ip.trim()) {
    return req.ip.trim();
  }
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0]!.trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function pruneExpiredRateLimits(): void {
  const now = Date.now();
  for (const [ip, entry] of loginAttempts.entries()) {
    if (entry.resetAt <= now) loginAttempts.delete(ip);
  }
  for (const [ip, entry] of apiRateBuckets.entries()) {
    if (entry.resetAt <= now) apiRateBuckets.delete(ip);
  }
  for (const [ip, entry] of smartAddRateBuckets.entries()) {
    if (entry.resetAt <= now) smartAddRateBuckets.delete(ip);
  }
}

// Periodically prune expired in-memory state so long-running servers stay bounded.
const cleanupTimer = setInterval(() => {
  pruneExpiredSessions();
  pruneExpiredRateLimits();
}, CLEANUP_INTERVAL_MS);
cleanupTimer.unref();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailedLogin(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearLoginAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

function smartAddRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const now = Date.now();
  const ip = getClientIp(req);
  let bucket = smartAddRateBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 1, resetAt: now + SMART_ADD_WINDOW_MS };
    smartAddRateBuckets.set(ip, bucket);
  } else {
    bucket.count += 1;
  }
  if (bucket.count > MAX_SMART_ADD_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: `Too many Smart Add analyses. Please wait ${retryAfterSec}s and try again.`,
      code: 'RATE_LIMITED',
    });
    return;
  }
  next();
}

function apiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  // Login already enforces its own stricter brute-force window.
  if (req.method === 'OPTIONS' || req.path === '/auth/login') {
    next();
    return;
  }

  const now = Date.now();
  const ip = getClientIp(req);
  let bucket = apiRateBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 1, resetAt: now + API_WINDOW_MS };
    apiRateBuckets.set(ip, bucket);
  } else {
    bucket.count += 1;
  }

  const remaining = Math.max(0, MAX_API_REQUESTS - bucket.count);
  const resetSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  res.setHeader('RateLimit-Limit', String(MAX_API_REQUESTS));
  res.setHeader('RateLimit-Remaining', String(remaining));
  res.setHeader('RateLimit-Reset', String(resetSec));

  if (bucket.count > MAX_API_REQUESTS) {
    res.setHeader('Retry-After', String(resetSec));
    res.status(429).json({
      error: 'Too many requests. Please slow down and try again shortly.',
      code: 'RATE_LIMITED',
    });
    return;
  }
  next();
}

function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.headers['x-request-id'];
  const id =
    typeof incoming === 'string' && SAFE_REQUEST_ID_RE.test(incoming.trim())
      ? incoming.trim()
      : crypto.randomUUID();
  res.setHeader('X-Request-Id', id);
  next();
}

interface AuthRequest extends Request {
  sessionId?: string;
}

function normalizeOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function getAllowedCorsOrigins(): Set<string> {
  const allowed = new Set<string>();
  const rawList = [
    ...(process.env.ALLOWED_ORIGINS ?? '').split(','),
    process.env.APP_URL ?? '',
  ];
  for (const entry of rawList) {
    const normalized = normalizeOrigin(entry);
    if (normalized) allowed.add(normalized);
  }
  return allowed;
}

function getExpectedHost(req: Request): string | undefined {
  const forwarded = req.headers['x-forwarded-host'];
  const raw =
    typeof forwarded === 'string' && forwarded.trim()
      ? forwarded.split(',')[0]
      : req.headers.host;
  return raw?.trim();
}

function isOriginMatchingHost(
  origin: string | undefined,
  expectedHost: string | undefined,
): boolean {
  if (!origin || !expectedHost) return false;
  try {
    return new URL(origin).host === expectedHost;
  } catch {
    return false;
  }
}

function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const originHeader = req.headers.origin;
  if (!originHeader) {
    next();
    return;
  }

  const normalizedOrigin = normalizeOrigin(originHeader);
  const expectedHost = getExpectedHost(req);
  const isSameOrigin = isOriginMatchingHost(originHeader, expectedHost);

  // Same-origin browser requests do not need cross-origin CORS headers.
  if (isSameOrigin) {
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
    return;
  }

  const allowedOrigins = getAllowedCorsOrigins();
  const isAllowed = Boolean(normalizedOrigin && allowedOrigins.has(normalizedOrigin));

  if (isAllowed && normalizedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
    res.append('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'X-Request-Id, RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset, Retry-After',
    );
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With, X-Request-Id, X-Refresh-Token',
      );
      res.setHeader('Access-Control-Max-Age', '600');
      res.status(204).end();
      return;
    }
    next();
    return;
  }

  // Reject disallowed cross-origin preflights explicitly.
  if (req.method === 'OPTIONS') {
    res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
    return;
  }

  next();
}

function requireCsrfHeaderOnMutations(req: Request, res: Response, next: NextFunction): void {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (extractBearerToken(req)) {
      next();
      return;
    }
    const xRequestedWith = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const expectedHost = getExpectedHost(req);

    const hasCustomHeader = xRequestedWith === 'CommandCenter';
    const originMatches = isOriginMatchingHost(origin, expectedHost);

    if (isAuthEnabled() && !hasCustomHeader && !originMatches) {
      res.status(403).json({ error: 'Forbidden: Missing CSRF verification header.' });
      return;
    }
  }
  next();
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!isAuthEnabled()) {
    next();
    return;
  }
  const token = extractAccessToken(req);
  const verified = verifyAccessToken(token);
  if (!verified) {
    res.status(401).json({
      error: 'Unauthorized: Sign in required.',
      code: 'UNAUTHORIZED',
    });
    return;
  }
  req.sessionId = verified.sid;
  const session = sessions.get(verified.sid);
  if (session) {
    session.lastUsedAt = new Date().toISOString();
  }
  next();
}

function handleRouteError(res: Response, err: unknown): void {
  if (err instanceof TelegramConfigError || err instanceof SmartAddConfigError) {
    res.status(503).json({ error: err.message, code: err.code });
    return;
  }
  if (err instanceof TelegramApiError) {
    res.status(err.statusCode).json({ error: err.message, code: 'TELEGRAM_ERROR' });
    return;
  }
  if (err instanceof SmartAddApiError) {
    res.status(err.statusCode).json({ error: err.message, code: 'SMART_ADD_ERROR' });
    return;
  }
  if (err instanceof z.ZodError) {
    res.status(400).json({
      error: err.issues[0]?.message ?? 'Validation failed.',
      issues: err.issues,
    });
    return;
  }
  console.error('Server error:', err);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
}

const inputSchemas = {
  tasks: taskInputSchema,
  dsa: codingProblemInputSchema,
  interview: interviewQuestionInputSchema,
  jobs: jobApplicationInputSchema,
  hackathons: hackathonInputSchema,
} as const;

const patchSchemas = {
  tasks: taskPatchSchema,
  dsa: codingProblemPatchSchema,
  interview: interviewQuestionPatchSchema,
  jobs: jobApplicationPatchSchema,
  hackathons: hackathonPatchSchema,
} as const;

function isEntityKey(value: string): value is EntityKey {
  return (ENTITY_KEYS as readonly string[]).includes(value);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Request tracing + gzip/deflate compression
app.use(requestIdMiddleware);
app.use(
  compression({
    threshold: 1024,
    filter: (req, res) => {
      if (req.headers['x-no-compression']) return false;
      return compression.filter(req, res);
    },
  }),
);

// Security headers (iframe-safe: never emit X-Frame-Options)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.path.startsWith('/api/auth') || req.path === '/api/export') {
    res.setHeader('Cache-Control', 'no-store');
  } else if (
    req.path === '/api/bootstrap' ||
    req.path === '/api/db' ||
    req.path === '/api/status'
  ) {
    // Allow browser conditional revalidation (ETag) without caching in shared proxies/CDNs.
    res.setHeader('Cache-Control', 'private, no-cache');
  }
  next();
});

// Load-balancer liveness & readiness probes (unauthenticated, no secrets exposed)
app.get('/healthz', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (isShuttingDown) {
    res.status(503).json({ status: 'draining' });
    return;
  }
  res.status(200).json({ status: 'ok', uptime: Math.floor(process.uptime()) });
});

app.get('/readyz', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (isShuttingDown) {
    res.status(503).json({ status: 'draining', telegramConfigured: isTelegramConfigured() });
    return;
  }
  res.status(200).json({ status: 'ready', telegramConfigured: isTelegramConfigured() });
});

// Strict allowlist CORS + general rate limiting on /api routes (never wildcard *)
app.use('/api', corsMiddleware);
app.use('/api', apiRateLimiter);

app.use(express.json({ limit: '5mb' }));

// --- Auth Endpoints (Persistent Access + Sliding Refresh Tokens) ---
app.get('/api/auth/status', (req, res) => {
  const enabled = isAuthEnabled();
  if (!enabled) {
    res.json({ authEnabled: false, authenticated: true, hasRefreshSession: false });
    return;
  }
  const verifiedAccess = verifyAccessToken(extractAccessToken(req));
  const verifiedRefresh = verifyRefreshToken(extractRefreshToken(req));
  res.json({
    authEnabled: true,
    authenticated: Boolean(verifiedAccess),
    hasRefreshSession: Boolean(verifiedRefresh),
    sessionId: verifiedAccess?.sid ?? verifiedRefresh?.sid ?? null,
  });
});

app.post('/api/auth/login', requireCsrfHeaderOnMutations, (req, res) => {
  if (!isAuthEnabled()) {
    res.json({ authenticated: true });
    return;
  }
  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    res.status(429).json({
      error: `Too many failed attempts. Try again in ${Math.ceil(limit.retryAfterSec / 60)} minute(s).`,
      code: 'RATE_LIMITED',
    });
    return;
  }

  const parsed = z.object({ password: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }
  if (!safeEqualString(parsed.data.password, getConfiguredPassword())) {
    recordFailedLogin(ip);
    res.status(401).json({ error: 'Incorrect password.' });
    return;
  }

  clearLoginAttempts(ip);
  const { session, accessToken, refreshToken } = createSession(req);
  setAuthCookies(req, res, accessToken, refreshToken);
  res.json({
    authenticated: true,
    accessToken,
    refreshToken,
    expiresIn: Math.floor(ACCESS_TTL_MS / 1000),
    sessionId: session.id,
  });
});

app.post('/api/auth/refresh', requireCsrfHeaderOnMutations, (req, res) => {
  if (!isAuthEnabled()) {
    res.json({ authenticated: true });
    return;
  }
  const incoming = extractRefreshToken(req);
  const verified = verifyRefreshToken(incoming);
  if (!verified) {
    clearAuthCookies(req, res);
    res.status(401).json({ error: 'Session expired. Please sign in again.', code: 'REFRESH_EXPIRED' });
    return;
  }

  const device = summarizeUserAgent(req.headers['user-agent']) || verified.dev;
  const nextRefreshToken = signRefreshToken(verified.sid, device);
  const nextAccessToken = signAccessToken(verified.sid);
  ensureSessionRecord(verified.sid, device, verified.iat, Date.now() + REFRESH_TTL_MS);

  setAuthCookies(req, res, nextAccessToken, nextRefreshToken);
  res.json({
    authenticated: true,
    accessToken: nextAccessToken,
    refreshToken: nextRefreshToken,
    expiresIn: Math.floor(ACCESS_TTL_MS / 1000),
    sessionId: verified.sid,
  });
});

app.post('/api/auth/logout', requireCsrfHeaderOnMutations, (req, res) => {
  const verifiedAccess = verifyAccessToken(extractAccessToken(req));
  const verifiedRefresh = verifyRefreshToken(extractRefreshToken(req));

  if (verifiedAccess?.sid) revokeSessionId(verifiedAccess.sid);
  if (verifiedRefresh?.sid) revokeSessionId(verifiedRefresh.sid);

  clearAuthCookies(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/logout-all', requireAuth, requireCsrfHeaderOnMutations, (req, res) => {
  revokedBefore = Date.now();
  sessions.clear();
  revokedSessionIds.clear();
  schedulePersistAuthState();
  clearAuthCookies(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/sessions', requireAuth, (req: AuthRequest, res) => {
  pruneExpiredSessions();
  const currentSid = req.sessionId;
  const list = Array.from(sessions.values())
    .sort((a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt))
    .map((s) => ({
      id: s.id,
      device: s.device,
      createdAt: s.createdAt,
      lastUsedAt: s.lastUsedAt,
      expiresAt: new Date(s.expiresAt).toISOString(),
      isCurrent: s.id === currentSid,
    }));
  res.json({ sessions: list });
});

app.delete('/api/auth/sessions/:sessionId', requireAuth, requireCsrfHeaderOnMutations, (req: AuthRequest, res) => {
  const sessionId = String(req.params.sessionId ?? '').trim();
  if (!sessionId || !sessions.has(sessionId)) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }
  revokeSessionId(sessionId);
  if (sessionId === req.sessionId) {
    clearAuthCookies(req, res);
  }
  res.json({ revokedId: sessionId });
});

// --- Fast Single Round-Trip Bootstrap Endpoint ---
app.get('/api/bootstrap', requireAuth, async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    if (forceRefresh && isTelegramConfigured()) {
      const data = await readDB(true);
      const status = await getTelegramStatus(isAuthEnabled());
      res.json({ status, data });
      return;
    }
    const status = await getTelegramStatus(isAuthEnabled());
    const data =
      status.configured && status.connected
        ? await readDB(false)
        : createEmptyDatabase();
    res.json({ status, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// --- Status & DB Endpoints ---
app.get('/api/status', async (_req, res) => {
  try {
    const status = await getTelegramStatus(isAuthEnabled());
    res.json(status);
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.get('/api/db', requireAuth, async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const data = await readDB(forceRefresh);
    res.json(data);
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.get('/api/export', requireAuth, async (_req, res) => {
  try {
    const data = await readDB(false);
    const filename = `career-command-center-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(data, null, 2));
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.post('/api/seed', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const replace = Boolean((req.body as { replace?: unknown } | undefined)?.replace);
    const { data, result } = await mutateDB((current) => {
      const seed = buildSeedDatabase();
      const totalExisting =
        current.tasks.length +
        current.dsa.length +
        current.interview.length +
        current.jobs.length +
        current.hackathons.length;

      if (replace || totalExisting === 0) {
        return {
          next: {
            ...seed,
            roadmap: current.roadmap,
            customRoadmaps: current.customRoadmaps ?? [],
            resumePrep: current.resumePrep ?? [],
            savedSites: current.savedSites ?? [],
            prepSheet: current.prepSheet ?? [],
          },
          result: {
            seeded: true,
            mode: replace ? 'replaced' : 'initialized',
            counts: {
              tasks: seed.tasks.length,
              dsa: seed.dsa.length,
              interview: seed.interview.length,
              jobs: seed.jobs.length,
              hackathons: seed.hackathons.length,
            },
          },
        };
      }

      const next: DatabaseData = {
        ...current,
        tasks: [...seed.tasks, ...current.tasks],
        dsa: [...seed.dsa, ...current.dsa],
        interview: [...seed.interview, ...current.interview],
        jobs: [...seed.jobs, ...current.jobs],
        hackathons: [...seed.hackathons, ...current.hackathons],
      };

      return {
        next,
        result: {
          seeded: true,
          mode: 'appended',
          counts: {
            tasks: seed.tasks.length,
            dsa: seed.dsa.length,
            interview: seed.interview.length,
            jobs: seed.jobs.length,
            hackathons: seed.hackathons.length,
          },
        },
      };
    });

    res.json({ ...result, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// --- Batch CSV Import Endpoint ---
app.post('/api/import/:entity', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const entityParam = String(req.params.entity ?? '');
    if (!isEntityKey(entityParam)) {
      res.status(400).json({ error: 'Invalid import entity.' });
      return;
    }

    const bodySchema = z.object({
      rows: z.array(z.record(z.string(), z.unknown())).min(1, 'No rows provided').max(500),
    });
    const parsedBody = bodySchema.parse(req.body);
    const schema = inputSchemas[entityParam];
    const now = new Date().toISOString();

    const validRecords: Array<Record<string, unknown>> = [];
    const errors: Array<{ row: number; message: string }> = [];

    parsedBody.rows.forEach((row, index) => {
      const check = schema.safeParse(row);
      if (check.success) {
        validRecords.push({
          ...check.data,
          id: crypto.randomUUID(),
          createdAt: now,
          updatedAt: now,
        });
      } else {
        errors.push({
          row: index + 1,
          message: check.error.issues[0]?.message ?? 'Invalid row values',
        });
      }
    });

    if (validRecords.length === 0) {
      res.status(400).json({
        error: 'None of the rows matched the required schema.',
        errors,
      });
      return;
    }

    const { data } = await mutateDB((current) => {
      const existing = current[entityParam] as Array<Record<string, unknown>>;
      const next = {
        ...current,
        [entityParam]: [...validRecords, ...existing],
      } as DatabaseData;
      return { next, result: validRecords.length };
    });

    res.status(201).json({
      imported: validRecords.length,
      skipped: errors.length,
      errors: errors.slice(0, 10),
      data,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// --- Atomic Bulk Update for Tasks (single Telegram write) ---
app.post('/api/tasks/bulk-update', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const bodySchema = z.object({
      ids: z.array(z.string().min(1)).min(1, 'Select at least one task').max(200),
      patch: taskPatchSchema.refine((p) => Object.keys(p).length > 0, {
        message: 'Patch cannot be empty',
      }),
    });
    const { ids, patch } = bodySchema.parse(req.body);
    const idSet = new Set(ids);
    const now = new Date().toISOString();

    const { data, result } = await mutateDB((current) => {
      let updatedCount = 0;
      const updatedTasks = current.tasks.map((task) => {
        if (!idSet.has(task.id)) return task;
        updatedCount += 1;
        return {
          ...task,
          ...patch,
          id: task.id,
          updatedAt: now,
        };
      });
      const next: DatabaseData = {
        ...current,
        tasks: updatedTasks,
      };
      return { next, result: updatedCount };
    });

    res.json({ updated: result, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// --- Smart Add Analyze & Atomic Commit Endpoints ---
app.post(
  '/api/smart-add/analyze',
  requireAuth,
  requireCsrfHeaderOnMutations,
  smartAddRateLimiter,
  async (req, res) => {
    try {
      const bodySchema = z.object({
        text: z
          .string()
          .trim()
          .min(3, 'Enter at least a short phrase to analyze.')
          .max(8000, 'Input is too long (max 8,000 characters).'),
        target: z.enum(['auto', ...ENTITY_KEYS]).default('auto'),
        todayIso: z
          .string()
          .trim()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      });
      const parsed = bodySchema.parse(req.body);
      const todayIso = parsed.todayIso ?? new Date().toISOString().slice(0, 10);

      const items = await analyzeSmartAddInput({
        text: parsed.text,
        target: parsed.target,
        todayIso,
      });

      res.json({ items });
    } catch (err) {
      handleRouteError(res, err);
    }
  },
);

app.post(
  '/api/smart-add/commit',
  requireAuth,
  requireCsrfHeaderOnMutations,
  async (req, res) => {
    try {
      const bodySchema = z.object({
        items: z
          .array(
            z.object({
              entity: z.enum(ENTITY_KEYS),
              data: z.record(z.string(), z.unknown()),
            }),
          )
          .min(1, 'Select at least one item to save.')
          .max(20, 'Save up to 20 items at a time.'),
      });
      const { items } = bodySchema.parse(req.body);
      const now = new Date().toISOString();

      const grouped: Record<EntityKey, Array<Record<string, unknown>>> = {
        tasks: [],
        dsa: [],
        interview: [],
        jobs: [],
        hackathons: [],
      };
      const byEntity: Record<EntityKey, number> = {
        tasks: 0,
        dsa: 0,
        interview: 0,
        jobs: 0,
        hackathons: 0,
      };

      for (let i = 0; i < items.length; i += 1) {
        const entry = items[i]!;
        const validated = inputSchemas[entry.entity].parse(entry.data);
        grouped[entry.entity].push({
          ...validated,
          id: crypto.randomUUID(),
          createdAt: now,
          updatedAt: now,
        });
        byEntity[entry.entity] += 1;
      }

      const { data } = await mutateDB((current) => {
        const next: DatabaseData = {
          ...current,
          tasks: [...grouped.tasks, ...current.tasks] as DatabaseData['tasks'],
          dsa: [...grouped.dsa, ...current.dsa] as DatabaseData['dsa'],
          interview: [...grouped.interview, ...current.interview] as DatabaseData['interview'],
          jobs: [...grouped.jobs, ...current.jobs] as DatabaseData['jobs'],
          hackathons: [...grouped.hackathons, ...current.hackathons] as DatabaseData['hackathons'],
        };
        return { next, result: items.length };
      });

      res.status(201).json({ created: items.length, byEntity, data });
    } catch (err) {
      handleRouteError(res, err);
    }
  },
);

// --- Interactive Roadmaps Endpoints (atomic Telegram db.json sync) ---
app.post('/api/roadmap/upsert', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const validated = roadmapItemInputSchema.parse(req.body);
    const now = new Date().toISOString();

    const { data, result } = await mutateDB((current) => {
      const existingList = current.roadmap ?? [];
      const idx = existingList.findIndex(
        (item) =>
          item.roadmapId === validated.roadmapId && item.nodeKey === validated.nodeKey,
      );
      if (idx >= 0) {
        const prev = existingList[idx]!;
        const updated: RoadmapItem = {
          ...prev,
          ...validated,
          id: prev.id,
          createdAt: prev.createdAt,
          updatedAt: now,
        };
        const nextList = [...existingList];
        nextList[idx] = updated;
        return { next: { ...current, roadmap: nextList }, result: updated };
      }

      const created: RoadmapItem = {
        ...validated,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      return {
        next: { ...current, roadmap: [created, ...existingList] },
        result: created,
      };
    });

    res.json({ item: result, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.post(
  '/api/roadmap/bulk-status',
  requireAuth,
  requireCsrfHeaderOnMutations,
  async (req, res) => {
    try {
      const bodySchema = z.object({
        roadmapId: z.string().trim().min(1).max(120),
        status: z.enum(ROADMAP_NODE_STATUSES),
        nodes: z
          .array(
            z.object({
              nodeKey: z.string().trim().min(1).max(160),
              sectionKey: z.string().trim().min(1).max(160),
              title: z.string().trim().min(1).max(200),
              side: z.enum(['left', 'right', 'center']).default('right'),
            }),
          )
          .min(1)
          .max(200),
      });
      const parsed = bodySchema.parse(req.body);
      const now = new Date().toISOString();

      const { data } = await mutateDB((current) => {
        const nextList = [...(current.roadmap ?? [])];
        for (const node of parsed.nodes) {
          const idx = nextList.findIndex(
            (item) =>
              item.roadmapId === parsed.roadmapId && item.nodeKey === node.nodeKey,
          );
          if (idx >= 0) {
            nextList[idx] = {
              ...nextList[idx]!,
              status: parsed.status,
              updatedAt: now,
            };
          } else {
            nextList.push({
              id: crypto.randomUUID(),
              roadmapId: parsed.roadmapId,
              nodeKey: node.nodeKey,
              sectionKey: node.sectionKey,
              title: node.title,
              side: node.side,
              status: parsed.status,
              priority: 'Medium',
              resourceUrl: '',
              notes: '',
              isCustom: false,
              hidden: false,
              createdAt: now,
              updatedAt: now,
            });
          }
        }
        return { next: { ...current, roadmap: nextList }, result: parsed.nodes.length };
      });

      res.json({ updated: parsed.nodes.length, data });
    } catch (err) {
      handleRouteError(res, err);
    }
  },
);

app.post('/api/roadmap/reset', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const bodySchema = z.object({
      roadmapId: z.string().trim().min(1).max(120),
      includeCustom: z.boolean().default(false),
    });
    const { roadmapId, includeCustom } = bodySchema.parse(req.body);

    const { data, result } = await mutateDB((current) => {
      const existing = current.roadmap ?? [];
      const nextList = existing.filter((item) => {
        if (item.roadmapId !== roadmapId) return true;
        if (!includeCustom && item.isCustom) return true;
        return false;
      });
      return {
        next: { ...current, roadmap: nextList },
        result: existing.length - nextList.length,
      };
    });

    res.json({ cleared: result, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.delete('/api/roadmap/:id', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const id = String(req.params.id ?? '').trim();
    if (!id) {
      res.status(400).json({ error: 'Missing roadmap item id.' });
      return;
    }

    let notFound = false;
    const { data } = await mutateDB((current) => {
      const list = current.roadmap ?? [];
      const filtered = list.filter((item) => item.id !== id);
      if (filtered.length === list.length) {
        notFound = true;
        return { next: current, result: false };
      }
      return { next: { ...current, roadmap: filtered }, result: true };
    });

    if (notFound) {
      res.status(404).json({ error: 'Roadmap item not found.' });
      return;
    }

    res.json({ deletedId: id, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// --- Dynamic Custom Roadmaps & Extra Sections Endpoints ---
function slugifyRoadmapId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString('hex');
  return cleaned ? `custom-${cleaned}-${suffix}` : `custom-roadmap-${suffix}`;
}

app.post('/api/roadmaps/create', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const bodySchema = z.object({
      title: z.string().trim().min(1, 'Roadmap title is required').max(120),
      shortTitle: z.string().trim().max(60).optional(),
      description: z.string().max(500).default(''),
      sections: z.array(customRoadmapSectionSchema).max(60).default([]),
    });
    const parsed = bodySchema.parse(req.body);
    const now = new Date().toISOString();
    const id = slugifyRoadmapId(parsed.title);

    const record: CustomRoadmap = {
      id,
      title: parsed.title,
      shortTitle: (parsed.shortTitle && parsed.shortTitle.trim()) || parsed.title.slice(0, 40),
      description: parsed.description.trim(),
      sections: parsed.sections,
      createdAt: now,
      updatedAt: now,
    };

    const { data } = await mutateDB((current) => {
      const existing = current.customRoadmaps ?? [];
      if (existing.some((r) => r.id === id)) {
        throw new Error('Roadmap ID collision; please retry.');
      }
      return {
        next: {
          ...current,
          customRoadmaps: [record, ...existing],
        },
        result: record,
      };
    });

    res.status(201).json({ roadmap: record, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.patch(
  '/api/roadmaps/:roadmapId',
  requireAuth,
  requireCsrfHeaderOnMutations,
  async (req, res) => {
    try {
      const roadmapId = String(req.params.roadmapId ?? '').trim();
      if (!roadmapId || roadmapId.length > 120) {
        res.status(400).json({ error: 'Invalid roadmap id.' });
        return;
      }

      const bodySchema = z.object({
        title: z.string().trim().min(1).max(120).optional(),
        shortTitle: z.string().trim().max(60).optional(),
        description: z.string().max(500).optional(),
        sections: z.array(customRoadmapSectionSchema).max(60).optional(),
      });
      const patch = bodySchema.parse(req.body);
      const isBuiltIn = (ROADMAP_IDS as readonly string[]).includes(roadmapId);
      const now = new Date().toISOString();

      let notFound = false;
      let savedRecord: CustomRoadmap | null = null;

      const { data } = await mutateDB((current) => {
        const list = [...(current.customRoadmaps ?? [])];
        const idx = list.findIndex((r) => r.id === roadmapId);

        if (idx >= 0) {
          const prev = list[idx]!;
          const updated: CustomRoadmap = {
            ...prev,
            title: isBuiltIn ? prev.title : (patch.title ?? prev.title),
            shortTitle: isBuiltIn
              ? prev.shortTitle
              : patch.shortTitle !== undefined
                ? patch.shortTitle.trim() || (patch.title ?? prev.title).slice(0, 40)
                : prev.shortTitle,
            description: isBuiltIn
              ? prev.description
              : (patch.description ?? prev.description),
            sections: patch.sections ?? prev.sections,
            updatedAt: now,
          };
          list[idx] = updated;
          savedRecord = updated;
          return { next: { ...current, customRoadmaps: list }, result: updated };
        }

        // Allow attaching extra custom sections onto built-in starter roadmaps
        if (isBuiltIn) {
          const created: CustomRoadmap = {
            id: roadmapId,
            title: roadmapId,
            shortTitle: roadmapId,
            description: '',
            sections: patch.sections ?? [],
            createdAt: now,
            updatedAt: now,
          };
          savedRecord = created;
          return {
            next: { ...current, customRoadmaps: [...list, created] },
            result: created,
          };
        }

        notFound = true;
        return { next: current, result: null };
      });

      if (notFound || !savedRecord) {
        res.status(404).json({ error: 'Roadmap not found.' });
        return;
      }

      res.json({ roadmap: savedRecord, data });
    } catch (err) {
      handleRouteError(res, err);
    }
  },
);

app.delete(
  '/api/roadmaps/:roadmapId',
  requireAuth,
  requireCsrfHeaderOnMutations,
  async (req, res) => {
    try {
      const roadmapId = String(req.params.roadmapId ?? '').trim();
      if (!roadmapId) {
        res.status(400).json({ error: 'Missing roadmap id.' });
        return;
      }
      if ((ROADMAP_IDS as readonly string[]).includes(roadmapId)) {
        res.status(400).json({ error: 'Built-in starter roadmaps cannot be deleted.' });
        return;
      }

      let notFound = false;
      const { data } = await mutateDB((current) => {
        const existingRoadmaps = current.customRoadmaps ?? [];
        const nextRoadmaps = existingRoadmaps.filter((r) => r.id !== roadmapId);
        if (nextRoadmaps.length === existingRoadmaps.length) {
          notFound = true;
          return { next: current, result: false };
        }
        const nextNodes = (current.roadmap ?? []).filter(
          (item) => item.roadmapId !== roadmapId,
        );
        return {
          next: {
            ...current,
            customRoadmaps: nextRoadmaps,
            roadmap: nextNodes,
          },
          result: true,
        };
      });

      if (notFound) {
        res.status(404).json({ error: 'Roadmap not found.' });
        return;
      }

      res.json({ deletedId: roadmapId, data });
    } catch (err) {
      handleRouteError(res, err);
    }
  },
);

// --- Resume Prep Endpoints (atomic Telegram db.json sync) ---
app.post(
  '/api/resume-prep/upsert',
  requireAuth,
  requireCsrfHeaderOnMutations,
  async (req, res) => {
    try {
      const validated = resumePrepItemInputSchema.parse(req.body);
      const now = new Date().toISOString();

      const { data, result } = await mutateDB((current) => {
        const list = current.resumePrep ?? [];
        const idx = list.findIndex((item) => item.questionKey === validated.questionKey);
        if (idx >= 0) {
          const prev = list[idx]!;
          const updated: ResumePrepItem = {
            ...prev,
            ...validated,
            id: prev.id,
            createdAt: prev.createdAt,
            updatedAt: now,
          };
          const nextList = [...list];
          nextList[idx] = updated;
          return { next: { ...current, resumePrep: nextList }, result: updated };
        }
        const created: ResumePrepItem = {
          ...validated,
          id: crypto.randomUUID(),
          createdAt: now,
          updatedAt: now,
        };
        return {
          next: { ...current, resumePrep: [created, ...list] },
          result: created,
        };
      });

      res.json({ item: result, data });
    } catch (err) {
      handleRouteError(res, err);
    }
  },
);

app.post(
  '/api/resume-prep/reorder',
  requireAuth,
  requireCsrfHeaderOnMutations,
  async (req, res) => {
    try {
      const bodySchema = z.object({
        items: z.array(resumePrepItemInputSchema).min(1).max(200),
      });
      const { items: incoming } = bodySchema.parse(req.body);
      const now = new Date().toISOString();

      const { data, result } = await mutateDB((current) => {
        const list = [...(current.resumePrep ?? [])];
        const indexByKey = new Map<string, number>();
        list.forEach((entry, idx) => indexByKey.set(entry.questionKey, idx));

        for (const item of incoming) {
          const existingIdx = indexByKey.get(item.questionKey);
          if (existingIdx !== undefined) {
            const prev = list[existingIdx]!;
            list[existingIdx] = {
              ...prev,
              sectionId: item.sectionId,
              sortOrder: item.sortOrder,
              updatedAt: now,
            };
          } else {
            const created: ResumePrepItem = {
              ...item,
              id: crypto.randomUUID(),
              createdAt: now,
              updatedAt: now,
            };
            indexByKey.set(created.questionKey, list.length);
            list.push(created);
          }
        }

        return {
          next: { ...current, resumePrep: list },
          result: incoming.length,
        };
      });

      res.json({ updated: result, data });
    } catch (err) {
      handleRouteError(res, err);
    }
  },
);

app.post(
  '/api/resume-prep/reset',
  requireAuth,
  requireCsrfHeaderOnMutations,
  async (req, res) => {
    try {
      const bodySchema = z.object({
        includeCustom: z.boolean().default(false),
      });
      const { includeCustom } = bodySchema.parse(req.body ?? {});

      const { data, result } = await mutateDB((current) => {
        const existing = current.resumePrep ?? [];
        const nextList = includeCustom
          ? []
          : existing.filter((item) => item.isCustom);
        return {
          next: { ...current, resumePrep: nextList },
          result: existing.length - nextList.length,
        };
      });

      res.json({ cleared: result, data });
    } catch (err) {
      handleRouteError(res, err);
    }
  },
);

app.post(
  '/api/resume-prep/restore-hidden',
  requireAuth,
  requireCsrfHeaderOnMutations,
  async (_req, res) => {
    try {
      const now = new Date().toISOString();
      const { data, result } = await mutateDB((current) => {
        let restored = 0;
        const nextList = (current.resumePrep ?? []).map((item) => {
          if (!item.hidden) return item;
          restored += 1;
          return { ...item, hidden: false, updatedAt: now };
        });
        return {
          next: { ...current, resumePrep: nextList },
          result: restored,
        };
      });
      res.json({ restored: result, data });
    } catch (err) {
      handleRouteError(res, err);
    }
  },
);

app.delete(
  '/api/resume-prep/:id',
  requireAuth,
  requireCsrfHeaderOnMutations,
  async (req, res) => {
    try {
      const id = String(req.params.id ?? '').trim();
      if (!id) {
        res.status(400).json({ error: 'Missing resume prep item id.' });
        return;
      }

      let notFound = false;
      const { data } = await mutateDB((current) => {
        const list = current.resumePrep ?? [];
        const filtered = list.filter((item) => item.id !== id);
        if (filtered.length === list.length) {
          notFound = true;
          return { next: current, result: false };
        }
        return { next: { ...current, resumePrep: filtered }, result: true };
      });

      if (notFound) {
        res.status(404).json({ error: 'Resume prep item not found.' });
        return;
      }

      res.json({ deletedId: id, data });
    } catch (err) {
      handleRouteError(res, err);
    }
  },
);

// --- Saved Sites / Platform Directory Endpoints (atomic Telegram db.json sync) ---
app.post('/api/sites', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const validated = savedSiteInputSchema.parse(req.body);
    const now = new Date().toISOString();
    const record: SavedSite = {
      ...validated,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };

    const { data } = await mutateDB((current) => ({
      next: {
        ...current,
        savedSites: [record, ...(current.savedSites ?? [])],
      },
      result: record,
    }));

    res.status(201).json({ item: record, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.patch('/api/sites/:id', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const id = String(req.params.id ?? '').trim();
    if (!id) {
      res.status(400).json({ error: 'Missing site id.' });
      return;
    }
    const patch = savedSitePatchSchema
      .refine((p) => Object.keys(p).length > 0, { message: 'Patch cannot be empty.' })
      .parse(req.body);
    const now = new Date().toISOString();

    let notFound = false;
    let updatedItem: SavedSite | null = null;
    const { data } = await mutateDB((current) => {
      const list = [...(current.savedSites ?? [])];
      const idx = list.findIndex((s) => s.id === id);
      if (idx === -1) {
        notFound = true;
        return { next: current, result: null };
      }
      const prev = list[idx]!;
      const nextItem: SavedSite = {
        ...prev,
        ...patch,
        id: prev.id,
        createdAt: prev.createdAt,
        updatedAt: now,
      };
      list[idx] = nextItem;
      updatedItem = nextItem;
      return { next: { ...current, savedSites: list }, result: nextItem };
    });

    if (notFound || !updatedItem) {
      res.status(404).json({ error: 'Saved site not found.' });
      return;
    }

    res.json({ item: updatedItem, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.delete('/api/sites/:id', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const id = String(req.params.id ?? '').trim();
    if (!id) {
      res.status(400).json({ error: 'Missing site id.' });
      return;
    }

    let notFound = false;
    const { data } = await mutateDB((current) => {
      const list = current.savedSites ?? [];
      const filtered = list.filter((s) => s.id !== id);
      if (filtered.length === list.length) {
        notFound = true;
        return { next: current, result: false };
      }
      return { next: { ...current, savedSites: filtered }, result: true };
    });

    if (notFound) {
      res.status(404).json({ error: 'Saved site not found.' });
      return;
    }

    res.json({ deletedId: id, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// --- Prep Sheet Tracker Endpoints (atomic Telegram db.json sync) ---
app.post('/api/prep-sheet', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const validated = prepSheetEntryInputSchema.parse(req.body);
    const now = new Date().toISOString();
    const record: PrepSheetEntry = {
      ...validated,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };

    const { data } = await mutateDB((current) => ({
      next: {
        ...current,
        prepSheet: [...(current.prepSheet ?? []), record],
      },
      result: record,
    }));

    res.status(201).json({ item: record, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.patch('/api/prep-sheet/:id', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const id = String(req.params.id ?? '').trim();
    if (!id) {
      res.status(400).json({ error: 'Missing row id.' });
      return;
    }
    const patch = prepSheetEntryPatchSchema
      .refine((p) => Object.keys(p).length > 0, { message: 'Patch cannot be empty.' })
      .parse(req.body);
    const now = new Date().toISOString();

    let notFound = false;
    let updatedItem: PrepSheetEntry | null = null;
    const { data } = await mutateDB((current) => {
      const list = [...(current.prepSheet ?? [])];
      const idx = list.findIndex((r) => r.id === id);
      if (idx === -1) {
        notFound = true;
        return { next: current, result: null };
      }
      const prev = list[idx]!;
      const nextItem: PrepSheetEntry = {
        ...prev,
        ...patch,
        id: prev.id,
        createdAt: prev.createdAt,
        updatedAt: now,
      };
      list[idx] = nextItem;
      updatedItem = nextItem;
      return { next: { ...current, prepSheet: list }, result: nextItem };
    });

    if (notFound || !updatedItem) {
      res.status(404).json({ error: 'Prep sheet row not found.' });
      return;
    }

    res.json({ item: updatedItem, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.delete('/api/prep-sheet/:id', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const id = String(req.params.id ?? '').trim();
    if (!id) {
      res.status(400).json({ error: 'Missing row id.' });
      return;
    }

    let notFound = false;
    const { data } = await mutateDB((current) => {
      const list = current.prepSheet ?? [];
      const filtered = list.filter((r) => r.id !== id);
      if (filtered.length === list.length) {
        notFound = true;
        return { next: current, result: false };
      }
      return { next: { ...current, prepSheet: filtered }, result: true };
    });

    if (notFound) {
      res.status(404).json({ error: 'Prep sheet row not found.' });
      return;
    }

    res.json({ deletedId: id, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.post('/api/prep-sheet/bulk-import', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const bodySchema = z.object({
      rows: z.array(prepSheetEntryInputSchema).min(1).max(500),
      mode: z.enum(['append', 'replace']).default('append'),
    });
    const { rows, mode } = bodySchema.parse(req.body);
    const now = new Date().toISOString();
    const created: PrepSheetEntry[] = rows.map((row) => ({
      ...row,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    }));

    const { data } = await mutateDB((current) => ({
      next: {
        ...current,
        prepSheet: mode === 'replace' ? created : [...(current.prepSheet ?? []), ...created],
      },
      result: created.length,
    }));

    res.status(201).json({ imported: created.length, mode, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.post('/api/prep-sheet/bulk-update', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const bodySchema = z.object({
      ids: z.array(z.string().min(1)).min(1).max(500),
      patch: prepSheetEntryPatchSchema.refine((p) => Object.keys(p).length > 0, {
        message: 'Patch cannot be empty.',
      }),
    });
    const { ids, patch } = bodySchema.parse(req.body);
    const idSet = new Set(ids);
    const now = new Date().toISOString();
    let updatedCount = 0;

    const { data } = await mutateDB((current) => {
      const nextList = (current.prepSheet ?? []).map((row) => {
        if (!idSet.has(row.id)) return row;
        updatedCount += 1;
        return { ...row, ...patch, id: row.id, createdAt: row.createdAt, updatedAt: now };
      });
      return { next: { ...current, prepSheet: nextList }, result: updatedCount };
    });

    res.json({ updated: updatedCount, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.post('/api/prep-sheet/bulk-delete', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const bodySchema = z.object({
      ids: z.array(z.string().min(1)).min(1).max(500),
    });
    const { ids } = bodySchema.parse(req.body);
    const idSet = new Set(ids);
    let deletedCount = 0;

    const { data } = await mutateDB((current) => {
      const list = current.prepSheet ?? [];
      const nextList = list.filter((row) => {
        if (idSet.has(row.id)) {
          deletedCount += 1;
          return false;
        }
        return true;
      });
      return { next: { ...current, prepSheet: nextList }, result: deletedCount };
    });

    res.json({ deleted: deletedCount, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// --- Generic CRUD Endpoints for All 5 Entities ---
app.post('/api/:entity', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const entityParam = String(req.params.entity ?? '');
    if (!isEntityKey(entityParam)) {
      res.status(404).json({ error: 'Collection not found.' });
      return;
    }
    const validated = inputSchemas[entityParam].parse(req.body);
    const now = new Date().toISOString();
    const record = {
      ...validated,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };

    const { data, result } = await mutateDB((current) => {
      const list = current[entityParam] as Array<Record<string, unknown>>;
      const next = {
        ...current,
        [entityParam]: [record, ...list],
      } as DatabaseData;
      return { next, result: record };
    });

    res.status(201).json({ item: result, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.patch('/api/:entity/:id', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const entityParam = String(req.params.entity ?? '');
    const id = String(req.params.id ?? '').trim();
    if (!isEntityKey(entityParam)) {
      res.status(404).json({ error: 'Collection not found.' });
      return;
    }
    if (!id) {
      res.status(400).json({ error: 'Missing record id.' });
      return;
    }

    const patch = patchSchemas[entityParam].parse(req.body);
    const now = new Date().toISOString();

    let notFound = false;
    const { data, result } = await mutateDB((current) => {
      const list = current[entityParam] as Array<Record<string, unknown>>;
      const index = list.findIndex((item) => item.id === id);
      if (index === -1) {
        notFound = true;
        return { next: current, result: null };
      }
      const updated = {
        ...list[index],
        ...patch,
        id,
        updatedAt: now,
      };
      const updatedList = [...list];
      updatedList[index] = updated;
      const next = {
        ...current,
        [entityParam]: updatedList,
      } as DatabaseData;
      return { next, result: updated };
    });

    if (notFound) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }

    res.json({ item: result, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.delete('/api/:entity/:id', requireAuth, requireCsrfHeaderOnMutations, async (req, res) => {
  try {
    const entityParam = String(req.params.entity ?? '');
    const id = String(req.params.id ?? '').trim();
    if (!isEntityKey(entityParam)) {
      res.status(404).json({ error: 'Collection not found.' });
      return;
    }
    if (!id) {
      res.status(400).json({ error: 'Missing record id.' });
      return;
    }

    let notFound = false;
    const { data } = await mutateDB((current) => {
      const list = current[entityParam] as Array<Record<string, unknown>>;
      const filtered = list.filter((item) => item.id !== id);
      if (filtered.length === list.length) {
        notFound = true;
        return { next: current, result: false };
      }
      const next = {
        ...current,
        [entityParam]: filtered,
      } as DatabaseData;
      return { next, result: true };
    });

    if (notFound) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }

    res.json({ deletedId: id, data });
  } catch (err) {
    handleRouteError(res, err);
  }
});

app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer(): Promise<void> {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    // Disable Vite HMR WebSocket inside Express middleware mode so preview iframes
    // never emit unhandled WebSocket connection errors.
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const assetsPath = path.join(distPath, 'assets');
    if (fs.existsSync(assetsPath)) {
      app.use(
        '/assets',
        express.static(assetsPath, {
          maxAge: '1y',
          immutable: true,
        }),
      );
    }
    if (fs.existsSync(distPath)) {
      app.use(
        express.static(distPath, {
          maxAge: '1h',
          index: false,
        }),
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Career Command Center server running on http://localhost:${PORT}`);
  });

  // Keep-alive timeouts tuned above typical 60s load-balancer idle timeouts
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  const shutdown = (signal: string): void => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`Received ${signal}; draining connections and pending writes...`);

    const forceTimer = setTimeout(() => {
      console.error('Graceful shutdown timed out; forcing exit.');
      process.exit(1);
    }, 10_000);
    forceTimer.unref();

    server.close(async () => {
      try {
        await waitForPendingWrites();
      } finally {
        clearTimeout(forceTimer);
        clearInterval(cleanupTimer);
        process.exit(0);
      }
    });
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
