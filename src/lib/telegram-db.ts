import {
  createEmptyDatabase,
  databaseSchema,
  type DatabaseData,
  type TelegramStatus,
} from './schemas.ts';

const TELEGRAM_API_BASE = 'https://api.telegram.org';
const CACHE_TTL_MS = 60_000;
const STALE_TTL_MS = 5 * 60_000;
const FETCH_TIMEOUT_MS = 15_000;
const MAX_READ_RETRIES = 2;

interface CachedState {
  data: DatabaseData;
  fetchedAt: number;
  pinnedMessageId: number | null;
  chatTitle: string | null;
}

interface TelegramResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
  parameters?: {
    retry_after?: number;
  };
}

interface TelegramChatResult {
  id: number | string;
  title?: string;
  pinned_message?: {
    message_id: number;
    document?: {
      file_id: string;
      file_name?: string;
      mime_type?: string;
      file_size?: number;
    };
  };
}

interface TelegramFileResult {
  file_id: string;
  file_path?: string;
}

interface TelegramMessageResult {
  message_id: number;
  document?: {
    file_id: string;
    file_name?: string;
  };
}

export class TelegramConfigError extends Error {
  public readonly code = 'NOT_CONFIGURED';
  constructor(message: string) {
    super(message);
    this.name = 'TelegramConfigError';
  }
}

export class TelegramApiError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 502, options?: ErrorOptions) {
    super(message, options);
    this.name = 'TelegramApiError';
    this.statusCode = statusCode;
  }
}

function normalizeChatId(raw: string): string {
  const unquoted = raw.trim().replace(/^["']|["']$/g, '').trim();
  // Private Telegram channel/supergroup IDs always start with -100;
  // automatically restore the leading minus sign if pasted without it.
  if (/^100\d{9,}$/.test(unquoted)) {
    return `-${unquoted}`;
  }
  return unquoted;
}

function getConfig(): { token: string; chatId: string } {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim().replace(/^["']|["']$/g, '').trim();
  const chatId = normalizeChatId(process.env.TELEGRAM_CHAT_ID ?? '');

  if (!token || !chatId) {
    throw new TelegramConfigError(
      'Telegram storage is not configured yet. Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Settings → Secrets (or .env).',
    );
  }
  return { token, chatId };
}

export function isTelegramConfigured(): boolean {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID ?? '').trim();
  return Boolean(token && chatId);
}

function sanitizeMessage(message: string, token: string): string {
  if (!token) return message;
  return message.split(token).join('[REDACTED]');
}

let cache: CachedState | null = null;
let inFlightFetch: Promise<CachedState> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function triggerBackgroundRefresh(token: string, chatId: string): void {
  if (inFlightFetch) return;
  const promise = fetchChatAndDb(token, chatId)
    .then((state) => {
      cache = state;
      return state;
    })
    .catch((err) => {
      console.warn(
        'Background Telegram refresh failed; keeping stale cache:',
        sanitizeMessage(err instanceof Error ? err.message : 'Unknown error', token),
      );
      return cache!;
    })
    .finally(() => {
      if (inFlightFetch === promise) {
        inFlightFetch = null;
      }
    });
  inFlightFetch = promise;
}

/**
 * Deduplicates concurrent upstream Telegram reads, serves stale cache immediately
 * while refreshing in the background (stale-while-revalidate), and falls back to
 * a recent cached snapshot if Telegram is momentarily unreachable.
 */
async function loadCachedState(
  token: string,
  chatId: string,
  forceRefresh = false,
): Promise<CachedState> {
  const age = cache ? Date.now() - cache.fetchedAt : Infinity;

  if (!forceRefresh && cache && age < CACHE_TTL_MS) {
    return cache;
  }

  // Serve slightly stale cache immediately and refresh asynchronously for fast responses.
  if (!forceRefresh && cache && age < STALE_TTL_MS) {
    triggerBackgroundRefresh(token, chatId);
    return cache;
  }

  if (!forceRefresh && inFlightFetch) {
    return inFlightFetch;
  }

  const promise = fetchChatAndDb(token, chatId)
    .then((state) => {
      cache = state;
      return state;
    })
    .catch((err) => {
      // On transient failure during a non-forced read, fall back to cached copy if present.
      if (!forceRefresh && cache) {
        console.warn(
          'Telegram read failed; serving last cached snapshot:',
          sanitizeMessage(err instanceof Error ? err.message : 'Unknown error', token),
        );
        return cache;
      }
      throw err;
    })
    .finally(() => {
      if (inFlightFetch === promise) {
        inFlightFetch = null;
      }
    });
  inFlightFetch = promise;
  return promise;
}

/** Serialize mutations in-process so concurrent writes never clobber each other. */
function runExclusive<T>(task: () => Promise<T>): Promise<T> {
  const resultPromise = writeQueue.then(task, task);
  writeQueue = resultPromise.then(
    () => undefined,
    () => undefined,
  );
  return resultPromise;
}

/** Resolves once all currently queued Telegram writes have finished (used on shutdown). */
export async function waitForPendingWrites(): Promise<void> {
  await writeQueue;
}

async function telegramRequest<T>(
  token: string,
  method: string,
  init: RequestInit = {},
  options: { retry?: boolean } = {},
): Promise<T> {
  const url = `${TELEGRAM_API_BASE}/bot${token}/${method}`;
  const methodName = method.split('?')[0];
  const maxAttempts = options.retry ? MAX_READ_RETRIES + 1 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch (err) {
      if (attempt < maxAttempts) {
        await sleep(250 * attempt + Math.floor(Math.random() * 150));
        continue;
      }
      const safeMsg = sanitizeMessage(
        err instanceof Error ? err.message : 'Network error reaching Telegram API',
        token,
      );
      throw new TelegramApiError(`Could not reach Telegram API: ${safeMsg}`, 502, {
        cause: err,
      });
    }

    let payload: TelegramResponse<T>;
    try {
      payload = (await response.json()) as TelegramResponse<T>;
    } catch (err) {
      if (attempt < maxAttempts && response.status >= 500) {
        await sleep(250 * attempt + Math.floor(Math.random() * 150));
        continue;
      }
      throw new TelegramApiError(
        `Invalid response from Telegram API (HTTP ${response.status})`,
        502,
        { cause: err },
      );
    }

    const isTransient = response.status === 429 || response.status >= 500;
    if ((!response.ok || !payload.ok || payload.result === undefined) && isTransient && attempt < maxAttempts) {
      const retryAfterSec = payload.parameters?.retry_after;
      const delayMs =
        typeof retryAfterSec === 'number' && retryAfterSec > 0
          ? Math.min(retryAfterSec * 1000, 5_000)
          : 300 * attempt + Math.floor(Math.random() * 200);
      await sleep(delayMs);
      continue;
    }

    if (!response.ok || !payload.ok || payload.result === undefined) {
      const desc = sanitizeMessage(payload.description ?? `HTTP ${response.status}`, token);
      const hint =
        desc.toLowerCase().includes('chat not found')
          ? ' Verify TELEGRAM_CHAT_ID starts with -100 and your bot is added as an Administrator of the private channel.'
          : '';
      const statusCode = response.status === 429 ? 429 : 502;
      throw new TelegramApiError(
        `Telegram API error (${methodName}): ${desc}.${hint}`.replace(/\.\./g, '.'),
        statusCode,
      );
    }

    return payload.result;
  }

  throw new TelegramApiError(`Telegram API error (${methodName}): Request failed.`);
}

async function fetchChatAndDb(token: string, chatId: string): Promise<CachedState> {
  const chat = await telegramRequest<TelegramChatResult>(
    token,
    `getChat?chat_id=${encodeURIComponent(chatId)}`,
    {},
    { retry: true },
  );

  const pinnedMsg = chat.pinned_message;
  const fileId = pinnedMsg?.document?.file_id;
  const chatTitle = chat.title ?? null;

  if (!pinnedMsg || !fileId) {
    const empty = createEmptyDatabase();
    return {
      data: empty,
      fetchedAt: Date.now(),
      pinnedMessageId: pinnedMsg?.message_id ?? null,
      chatTitle,
    };
  }

  const fileMeta = await telegramRequest<TelegramFileResult>(
    token,
    `getFile?file_id=${encodeURIComponent(fileId)}`,
    {},
    { retry: true },
  );

  if (!fileMeta.file_path) {
    throw new TelegramApiError('Telegram did not return a file path for pinned db.json.');
  }

  const fileUrl = `${TELEGRAM_API_BASE}/file/bot${token}/${fileMeta.file_path}`;
  let fileResponse: Response;
  try {
    fileResponse = await fetch(fileUrl, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    const safeMsg = sanitizeMessage(
      err instanceof Error ? err.message : 'Download failed',
      token,
    );
    throw new TelegramApiError(`Failed to download db.json from Telegram: ${safeMsg}`, 502, {
      cause: err,
    });
  }

  if (!fileResponse.ok) {
    throw new TelegramApiError(
      `Failed to download pinned db.json (HTTP ${fileResponse.status}).`,
      502,
    );
  }

  let parsedJson: unknown;
  try {
    const text = await fileResponse.text();
    parsedJson = JSON.parse(text);
  } catch (err) {
    throw new TelegramApiError(
      'Pinned db.json in the Telegram channel contains invalid JSON.',
      500,
      { cause: err },
    );
  }

  const validated = databaseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new TelegramApiError(
      'Pinned db.json does not match the expected Command Center schema.',
      500,
    );
  }

  const data: DatabaseData = {
    ...validated.data,
    meta: {
      ...validated.data.meta,
      lastMessageId: pinnedMsg.message_id,
    },
  };

  return {
    data,
    fetchedAt: Date.now(),
    pinnedMessageId: pinnedMsg.message_id,
    chatTitle,
  };
}

/**
 * Reads the JSON database from the pinned `db.json` document in the Telegram channel.
 * Uses an in-memory TTL cache to keep UI navigation fast.
 */
export async function readDB(forceRefresh = false): Promise<DatabaseData> {
  const { token, chatId } = getConfig();
  const nextState = await loadCachedState(token, chatId, forceRefresh);
  return structuredClone(nextState.data);
}

/**
 * Writes the full JSON database as a `db.json` document to Telegram,
 * pins the newly uploaded message, and best-effort deletes the previous pinned message.
 */
async function uploadAndPinDB(
  token: string,
  chatId: string,
  data: DatabaseData,
  previousPinnedId: number | null,
): Promise<DatabaseData> {
  const syncedAt = new Date().toISOString();
  const payloadToStore: DatabaseData = {
    ...data,
    meta: {
      version: 1,
      lastSyncedAt: syncedAt,
      lastMessageId: previousPinnedId,
    },
  };

  // Compact JSON shrinks payload size and speeds up Telegram uploads/downloads.
  const jsonBuffer = Buffer.from(JSON.stringify(payloadToStore), 'utf-8');
  const form = new FormData();
  form.append('chat_id', chatId);
  form.append('disable_notification', 'true');
  form.append(
    'caption',
    `Career Command Center · Tasks ${data.tasks.length} · DSA ${data.dsa.length} · Q&A ${data.interview.length} · Jobs ${data.jobs.length} · Hackathons ${data.hackathons.length}`,
  );
  form.append(
    'document',
    new Blob([jsonBuffer], { type: 'application/json' }),
    'db.json',
  );

  const sentMessage = await telegramRequest<TelegramMessageResult>(token, 'sendDocument', {
    method: 'POST',
    body: form,
  });

  await telegramRequest<boolean>(token, 'pinChatMessage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: sentMessage.message_id,
      disable_notification: true,
    }),
  });

  // Best-effort cleanup of the previous pinned document so the channel stays tidy.
  if (previousPinnedId && previousPinnedId !== sentMessage.message_id) {
    try {
      await telegramRequest<boolean>(token, 'deleteMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          message_id: previousPinnedId,
        }),
      });
    } catch (cleanupErr) {
      const msg =
        cleanupErr instanceof Error ? cleanupErr.message : 'Unable to delete previous message';
      console.warn('Telegram cleanup skipped:', sanitizeMessage(msg, token));
    }
  }

  const finalData: DatabaseData = {
    ...payloadToStore,
    meta: {
      version: 1,
      lastSyncedAt: syncedAt,
      lastMessageId: sentMessage.message_id,
    },
  };

  cache = {
    data: structuredClone(finalData),
    fetchedAt: Date.now(),
    pinnedMessageId: sentMessage.message_id,
    chatTitle: cache?.chatTitle ?? null,
  };

  return structuredClone(finalData);
}

export async function writeDB(data: DatabaseData): Promise<DatabaseData> {
  return runExclusive(async () => {
    const { token, chatId } = getConfig();
    const validated = databaseSchema.parse(data);
    const prevId = cache?.pinnedMessageId ?? null;
    return uploadAndPinDB(token, chatId, validated, prevId);
  });
}

/**
 * Performs an atomic read-modify-write under the in-process write mutex so
 * concurrent UI actions (rapid checkbox toggles, dropdown changes, imports)
 * never overwrite each other.
 */
export async function mutateDB<T>(
  updater: (current: DatabaseData) => Promise<{ next: DatabaseData; result: T }> | { next: DatabaseData; result: T },
): Promise<{ data: DatabaseData; result: T }> {
  return runExclusive(async () => {
    const { token, chatId } = getConfig();
    const freshState =
      cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS
        ? cache
        : await fetchChatAndDb(token, chatId);

    const workingCopy = structuredClone(freshState.data);
    const { next, result } = await updater(workingCopy);
    const saved = await uploadAndPinDB(token, chatId, next, freshState.pinnedMessageId);
    return { data: saved, result };
  });
}

export async function getTelegramStatus(authEnabled: boolean): Promise<TelegramStatus> {
  const emptyCounts = { tasks: 0, dsa: 0, interview: 0, jobs: 0, hackathons: 0 };

  if (!isTelegramConfigured()) {
    return {
      configured: false,
      connected: false,
      chatTitle: null,
      hasPinnedDb: false,
      lastSyncedAt: null,
      counts: emptyCounts,
      error: null,
      authEnabled,
    };
  }

  try {
    const { token, chatId } = getConfig();
    const state = await loadCachedState(token, chatId, false);

    return {
      configured: true,
      connected: true,
      chatTitle: state.chatTitle,
      hasPinnedDb: state.pinnedMessageId !== null,
      lastSyncedAt: state.data.meta.lastSyncedAt,
      counts: {
        tasks: state.data.tasks.length,
        dsa: state.data.dsa.length,
        interview: state.data.interview.length,
        jobs: state.data.jobs.length,
        hackathons: state.data.hackathons.length,
      },
      error: null,
      authEnabled,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to connect to Telegram Bot API.';
    return {
      configured: true,
      connected: false,
      chatTitle: null,
      hasPinnedDb: false,
      lastSyncedAt: null,
      counts: emptyCounts,
      error: message,
      authEnabled,
    };
  }
}
