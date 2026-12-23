import type {
  CustomRoadmap,
  CustomRoadmapSection,
  DatabaseData,
  EntityKey,
  PrepSheetEntry,
  PrepSheetEntryInput,
  ResumePrepItem,
  ResumePrepItemInput,
  RoadmapId,
  RoadmapItem,
  RoadmapItemInput,
  RoadmapNodeStatus,
  SavedSite,
  SavedSiteInput,
  TelegramStatus,
} from './schemas.ts';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const DEFAULT_HEADERS: Record<string, string> = {
  'X-Requested-With': 'CommandCenter',
};

const ACCESS_STORAGE_KEY = 'ccc_access_token';
const REFRESH_STORAGE_KEY = 'ccc_refresh_token';

function readStoredToken(key: string): string | null {
  try {
    const val = window.localStorage.getItem(key);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredToken(key: string, value: string | null): void {
  try {
    if (value && value.trim()) {
      window.localStorage.setItem(key, value.trim());
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota/privacy restrictions; HttpOnly cookies still apply.
  }
}

// Primary auth uses HttpOnly cookies; localStorage fallback ensures sessions
// persist seamlessly across reloads & preview iframes where third-party cookies are blocked.
let accessToken: string | null = typeof window !== 'undefined' ? readStoredToken(ACCESS_STORAGE_KEY) : null;
let refreshTimer: number | null = null;
let refreshInFlight: Promise<boolean> | null = null;
let unauthorizedHandler: (() => void) | null = null;

// Deduplicate simultaneous GET requests to keep initial loads snappy and lean.
const inFlightGets = new Map<string, Promise<unknown>>();

function clearRefreshTimer(): void {
  if (refreshTimer !== null) {
    window.clearTimeout(refreshTimer);
    refreshTimer = null;
  }
}

function scheduleProactiveRefresh(expiresInSec?: number): void {
  clearRefreshTimer();
  if (!expiresInSec || expiresInSec <= 60) return;
  // Clamp setTimeout delay below 32-bit signed int max (~24.8 days) and renew at least every 6 hours.
  const targetMs = Math.min(6 * 60 * 60 * 1000, Math.max(60_000, (expiresInSec - 300) * 1000));
  refreshTimer = window.setTimeout(() => {
    void refreshAccessToken();
  }, targetMs);
}

export function setAccessToken(token: string | null, expiresInSec?: number): void {
  accessToken = token && token.trim() ? token.trim() : null;
  writeStoredToken(ACCESS_STORAGE_KEY, accessToken);
  if (accessToken && expiresInSec) {
    scheduleProactiveRefresh(expiresInSec);
  } else {
    clearRefreshTimer();
  }
}

export function setRefreshToken(token: string | null): void {
  writeStoredToken(REFRESH_STORAGE_KEY, token);
}

export function hasStoredRefreshToken(): boolean {
  return Boolean(readStoredToken(REFRESH_STORAGE_KEY));
}

export function clearAccessToken(): void {
  accessToken = null;
  writeStoredToken(ACCESS_STORAGE_KEY, null);
  clearRefreshTimer();
}

export function clearAllTokens(): void {
  clearAccessToken();
  writeStoredToken(REFRESH_STORAGE_KEY, null);
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function buildHeaders(extra?: HeadersInit, hasJsonBody = false): Headers {
  const headers = new Headers(extra);
  Object.entries(DEFAULT_HEADERS).forEach(([k, v]) => {
    if (!headers.has(k)) headers.set(k, v);
  });
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  if (hasJsonBody && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return headers;
}

export interface AuthTokenResponse {
  authenticated: boolean;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  sessionId?: string;
}

/**
 * Single-flight silent refresh: if multiple requests hit 401 simultaneously,
 * only one POST /api/auth/refresh renews both the cookie and local fallback token.
 */
export async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  const task = (async () => {
    try {
      const headers = buildHeaders();
      const storedRefresh = readStoredToken(REFRESH_STORAGE_KEY);
      if (storedRefresh) {
        headers.set('X-Refresh-Token', storedRefresh);
      }
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers,
        credentials: 'include',
      });
      if (res.status === 401) {
        clearAllTokens();
        return false;
      }
      if (!res.ok) {
        // Transient server error or restart — keep stored tokens and retry later.
        return false;
      }
      const payload = (await res.json()) as AuthTokenResponse;
      if (payload.authenticated && payload.accessToken) {
        setAccessToken(payload.accessToken, payload.expiresIn);
        if (payload.refreshToken) {
          setRefreshToken(payload.refreshToken);
        }
        return true;
      }
      return Boolean(payload.authenticated);
    } catch {
      // Transient network hiccup — do NOT sign out the user!
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  refreshInFlight = task;
  return task;
}

interface RequestOptions {
  skipUnauthorizedCallback?: boolean;
  skipRefreshRetry?: boolean;
}

async function requestJson<T>(
  url: string,
  init: RequestInit = {},
  options: RequestOptions = {},
): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const canDedupe = method === 'GET' && !init.signal;

  if (canDedupe) {
    const existing = inFlightGets.get(url);
    if (existing) return existing as Promise<T>;
  }

  const execute = async (): Promise<T> => {
    const headers = buildHeaders(init.headers, typeof init.body === 'string');
    const res = await fetch(url, {
      ...init,
      headers,
      credentials: 'include',
    });

    // Transparently renew short-lived access token once and replay the original request
    if (res.status === 401 && !options.skipRefreshRetry) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return requestJson<T>(url, init, { ...options, skipRefreshRetry: true });
      }
    }

    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }

    if (!res.ok) {
      const errObj = payload as { error?: string; code?: string } | null;
      if (res.status === 401 && !options.skipUnauthorizedCallback) {
        clearAccessToken();
        unauthorizedHandler?.();
      }
      throw new ApiError(
        errObj?.error ?? `Request failed (HTTP ${res.status})`,
        res.status,
        errObj?.code,
      );
    }

    return payload as T;
  };

  if (!canDedupe) {
    return execute();
  }

  const promise = execute().finally(() => {
    if (inFlightGets.get(url) === promise) {
      inFlightGets.delete(url);
    }
  });
  inFlightGets.set(url, promise);
  return promise;
}

export interface AuthStatus {
  authEnabled: boolean;
  authenticated: boolean;
  hasRefreshSession: boolean;
  sessionId?: string | null;
}

export interface ActiveSession {
  id: string;
  device: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export function fetchAuthStatus(): Promise<AuthStatus> {
  return requestJson<AuthStatus>(
    '/api/auth/status',
    {},
    { skipUnauthorizedCallback: true, skipRefreshRetry: true },
  );
}

export async function loginWithPassword(password: string): Promise<AuthTokenResponse> {
  const result = await requestJson<AuthTokenResponse>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ password }),
    },
    { skipUnauthorizedCallback: true, skipRefreshRetry: true },
  );
  if (result.accessToken) {
    setAccessToken(result.accessToken, result.expiresIn);
  }
  if (result.refreshToken) {
    setRefreshToken(result.refreshToken);
  }
  return result;
}

export async function logoutSession(): Promise<{ ok: boolean }> {
  try {
    const headers: Record<string, string> = {};
    const storedRefresh = readStoredToken(REFRESH_STORAGE_KEY);
    if (storedRefresh) {
      headers['X-Refresh-Token'] = storedRefresh;
    }
    return await requestJson<{ ok: boolean }>(
      '/api/auth/logout',
      { method: 'POST', headers },
      { skipUnauthorizedCallback: true, skipRefreshRetry: true },
    );
  } finally {
    clearAllTokens();
  }
}

export async function logoutAllSessions(): Promise<{ ok: boolean }> {
  try {
    return await requestJson<{ ok: boolean }>('/api/auth/logout-all', { method: 'POST' });
  } finally {
    clearAllTokens();
  }
}

export function fetchSessions(): Promise<{ sessions: ActiveSession[] }> {
  return requestJson<{ sessions: ActiveSession[] }>('/api/auth/sessions');
}

export function revokeSession(sessionId: string): Promise<{ revokedId: string }> {
  return requestJson<{ revokedId: string }>(
    `/api/auth/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE' },
  );
}

export async function downloadDatabaseBackup(): Promise<void> {
  const doFetch = () =>
    fetch('/api/export', {
      method: 'GET',
      headers: buildHeaders(),
      credentials: 'include',
    });

  let res = await doFetch();
  if (res.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await doFetch();
    }
  }
  if (res.status === 401) {
    clearAccessToken();
    unauthorizedHandler?.();
    throw new ApiError('Unauthorized: Sign in required.', 401, 'UNAUTHORIZED');
  }
  if (!res.ok) {
    throw new ApiError(`Export failed (HTTP ${res.status})`, res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `career-command-center-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export function fetchBootstrap(
  forceRefresh = false,
): Promise<{ status: TelegramStatus; data: DatabaseData }> {
  return requestJson<{ status: TelegramStatus; data: DatabaseData }>(
    forceRefresh ? '/api/bootstrap?refresh=1' : '/api/bootstrap',
  );
}

export function fetchTelegramStatus(): Promise<TelegramStatus> {
  return requestJson<TelegramStatus>('/api/status');
}

export function fetchDatabase(forceRefresh = false): Promise<DatabaseData> {
  return requestJson<DatabaseData>(forceRefresh ? '/api/db?refresh=1' : '/api/db');
}

export function seedStarterData(replace = false): Promise<{
  seeded: boolean;
  mode: string;
  counts: Record<EntityKey, number>;
  data: DatabaseData;
}> {
  return requestJson('/api/seed', {
    method: 'POST',
    body: JSON.stringify({ replace }),
  });
}

export function createRecord<TInput, TItem>(
  entity: EntityKey,
  payload: TInput,
): Promise<{ item: TItem; data: DatabaseData }> {
  return requestJson<{ item: TItem; data: DatabaseData }>(`/api/${entity}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateRecord<TPatch, TItem>(
  entity: EntityKey,
  id: string,
  patch: TPatch,
): Promise<{ item: TItem; data: DatabaseData }> {
  return requestJson<{ item: TItem; data: DatabaseData }>(
    `/api/${entity}/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
  );
}

export function deleteRecord(
  entity: EntityKey,
  id: string,
): Promise<{ deletedId: string; data: DatabaseData }> {
  return requestJson<{ deletedId: string; data: DatabaseData }>(
    `/api/${entity}/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
  );
}

export function importRows(
  entity: EntityKey,
  rows: Array<Record<string, unknown>>,
): Promise<{
  imported: number;
  skipped: number;
  errors: Array<{ row: number; message: string }>;
  data: DatabaseData;
}> {
  return requestJson(`/api/import/${entity}`, {
    method: 'POST',
    body: JSON.stringify({ rows }),
  });
}

export function bulkUpdateTasks(
  ids: string[],
  patch: Partial<{
    title: string;
    category: string;
    date: string;
    priority: string;
    completed: boolean;
    notes: string;
  }>,
): Promise<{ updated: number; data: DatabaseData }> {
  return requestJson<{ updated: number; data: DatabaseData }>('/api/tasks/bulk-update', {
    method: 'POST',
    body: JSON.stringify({ ids, patch }),
  });
}

export type SmartAddTarget = 'auto' | EntityKey;

export interface SmartAddDraftItem {
  entity: EntityKey;
  summary: string;
  data: Record<string, unknown>;
}

export function analyzeSmartAdd(payload: {
  text: string;
  target: SmartAddTarget;
  todayIso: string;
}): Promise<{ items: SmartAddDraftItem[] }> {
  return requestJson<{ items: SmartAddDraftItem[] }>('/api/smart-add/analyze', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function commitSmartAdd(
  items: Array<{ entity: EntityKey; data: Record<string, unknown> }>,
): Promise<{
  created: number;
  byEntity: Record<EntityKey, number>;
  data: DatabaseData;
}> {
  return requestJson('/api/smart-add/commit', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export function upsertRoadmapNode(
  payload: RoadmapItemInput,
): Promise<{ item: RoadmapItem; data: DatabaseData }> {
  return requestJson<{ item: RoadmapItem; data: DatabaseData }>('/api/roadmap/upsert', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function bulkUpdateRoadmapStatus(payload: {
  roadmapId: RoadmapId;
  status: RoadmapNodeStatus;
  nodes: Array<{
    nodeKey: string;
    sectionKey: string;
    title: string;
    side: 'left' | 'right' | 'center';
  }>;
}): Promise<{ updated: number; data: DatabaseData }> {
  return requestJson('/api/roadmap/bulk-status', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function resetRoadmapTrack(
  roadmapId: RoadmapId,
  includeCustom = false,
): Promise<{ cleared: number; data: DatabaseData }> {
  return requestJson('/api/roadmap/reset', {
    method: 'POST',
    body: JSON.stringify({ roadmapId, includeCustom }),
  });
}

export function deleteRoadmapItem(
  id: string,
): Promise<{ deletedId: string; data: DatabaseData }> {
  return requestJson(`/api/roadmap/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createCustomRoadmap(payload: {
  title: string;
  shortTitle?: string;
  description?: string;
  sections?: CustomRoadmapSection[];
}): Promise<{ roadmap: CustomRoadmap; data: DatabaseData }> {
  return requestJson<{ roadmap: CustomRoadmap; data: DatabaseData }>('/api/roadmaps/create', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function saveCustomRoadmap(
  roadmapId: RoadmapId,
  patch: {
    title?: string;
    shortTitle?: string;
    description?: string;
    sections?: CustomRoadmapSection[];
  },
): Promise<{ roadmap: CustomRoadmap; data: DatabaseData }> {
  return requestJson<{ roadmap: CustomRoadmap; data: DatabaseData }>(
    `/api/roadmaps/${encodeURIComponent(roadmapId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
  );
}

export function deleteCustomRoadmap(
  roadmapId: RoadmapId,
): Promise<{ deletedId: string; data: DatabaseData }> {
  return requestJson<{ deletedId: string; data: DatabaseData }>(
    `/api/roadmaps/${encodeURIComponent(roadmapId)}`,
    {
      method: 'DELETE',
    },
  );
}

export function upsertResumePrepItem(
  payload: ResumePrepItemInput,
): Promise<{ item: ResumePrepItem; data: DatabaseData }> {
  return requestJson<{ item: ResumePrepItem; data: DatabaseData }>(
    '/api/resume-prep/upsert',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function reorderResumePrepItems(
  items: ResumePrepItemInput[],
): Promise<{ updated: number; data: DatabaseData }> {
  return requestJson<{ updated: number; data: DatabaseData }>(
    '/api/resume-prep/reorder',
    {
      method: 'POST',
      body: JSON.stringify({ items }),
    },
  );
}

export function resetResumePrep(
  includeCustom = false,
): Promise<{ cleared: number; data: DatabaseData }> {
  return requestJson('/api/resume-prep/reset', {
    method: 'POST',
    body: JSON.stringify({ includeCustom }),
  });
}

export function restoreHiddenResumePrep(): Promise<{
  restored: number;
  data: DatabaseData;
}> {
  return requestJson('/api/resume-prep/restore-hidden', {
    method: 'POST',
  });
}

export function deleteResumePrepItem(
  id: string,
): Promise<{ deletedId: string; data: DatabaseData }> {
  return requestJson(`/api/resume-prep/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createSavedSite(
  payload: SavedSiteInput,
): Promise<{ item: SavedSite; data: DatabaseData }> {
  return requestJson<{ item: SavedSite; data: DatabaseData }>('/api/sites', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateSavedSite(
  id: string,
  patch: Partial<SavedSiteInput>,
): Promise<{ item: SavedSite; data: DatabaseData }> {
  return requestJson<{ item: SavedSite; data: DatabaseData }>(
    `/api/sites/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
  );
}

export function deleteSavedSite(
  id: string,
): Promise<{ deletedId: string; data: DatabaseData }> {
  return requestJson(`/api/sites/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createPrepSheetRow(
  payload: PrepSheetEntryInput,
): Promise<{ item: PrepSheetEntry; data: DatabaseData }> {
  return requestJson<{ item: PrepSheetEntry; data: DatabaseData }>('/api/prep-sheet', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updatePrepSheetRow(
  id: string,
  patch: Partial<PrepSheetEntryInput>,
): Promise<{ item: PrepSheetEntry; data: DatabaseData }> {
  return requestJson<{ item: PrepSheetEntry; data: DatabaseData }>(
    `/api/prep-sheet/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
  );
}

export function deletePrepSheetRow(
  id: string,
): Promise<{ deletedId: string; data: DatabaseData }> {
  return requestJson(`/api/prep-sheet/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function bulkImportPrepSheet(
  rows: PrepSheetEntryInput[],
  mode: 'append' | 'replace' = 'append',
): Promise<{ imported: number; mode: string; data: DatabaseData }> {
  return requestJson('/api/prep-sheet/bulk-import', {
    method: 'POST',
    body: JSON.stringify({ rows, mode }),
  });
}

export function bulkUpdatePrepSheet(
  ids: string[],
  patch: Partial<PrepSheetEntryInput>,
): Promise<{ updated: number; data: DatabaseData }> {
  return requestJson('/api/prep-sheet/bulk-update', {
    method: 'POST',
    body: JSON.stringify({ ids, patch }),
  });
}

export function bulkDeletePrepSheet(
  ids: string[],
): Promise<{ deleted: number; data: DatabaseData }> {
  return requestJson('/api/prep-sheet/bulk-delete', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

