import type { ModelQuotaEntry } from '../../src/types/hybridAi.ts';

export type GeminiErrorKind =
  | 'QUOTA_429'
  | 'TIMEOUT'
  | 'NETWORK'
  | 'AUTH'
  | 'NOT_FOUND'
  | 'EMPTY'
  | 'SERVER_5XX'
  | 'UNKNOWN';

interface InternalQuotaRecord {
  model: string;
  cooldownUntil: number | null;
  lastStatusCode?: number;
  lastErrorSummary?: string;
  consecutiveFailures: number;
  lastUpdatedAt: string;
}

const DEFAULT_QUOTA_COOLDOWN_MS = 10 * 60 * 1000; // 10 min default when RetryInfo is absent
const MAX_COOLDOWN_MS = 60 * 60 * 1000; // Cap in-memory cooldown at 60 min so upgrades recover cleanly
const quotaMap = new Map<string, InternalQuotaRecord>();

function normalizeModel(model: string): string {
  return String(model || '').trim() || 'gemini-helium';
}

export function isQuotaExhaustedError(err: unknown): boolean {
  const rec = err as { status?: number; code?: number; message?: string } | null;
  if (rec?.status === 429 || rec?.code === 429) return true;
  const msg = err instanceof Error ? err.message : String(err || '');
  return /\b429\b|RESOURCE_EXHAUSTED|quota exceeded|rate[- ]limit|per day limit/i.test(msg);
}

export function classifyGeminiError(err: unknown): GeminiErrorKind {
  if (isQuotaExhaustedError(err)) return 'QUOTA_429';
  const rec = err as { status?: number; name?: string; message?: string } | null;
  const msg = err instanceof Error ? err.message : String(err || '');
  if (rec?.name === 'AbortError' || /timeout|timed out|aborted/i.test(msg)) return 'TIMEOUT';
  if (/empty response/i.test(msg)) return 'EMPTY';
  if (rec?.status === 401 || rec?.status === 403 || /api[_ ]?key|unauthorized|permission_denied/i.test(msg)) {
    return 'AUTH';
  }
  if (rec?.status === 404 || /not found|model.*does not exist/i.test(msg)) return 'NOT_FOUND';
  if ((typeof rec?.status === 'number' && rec.status >= 500) || /\b50[0-9]\b|overloaded|unavailable/i.test(msg)) {
    return 'SERVER_5XX';
  }
  if (/fetch failed|ENOTFOUND|ECONNRESET|ECONNREFUSED|network/i.test(msg)) return 'NETWORK';
  return 'UNKNOWN';
}

export function summarizeGeminiError(err: unknown, fallbackContext?: string): string {
  const kind = classifyGeminiError(err);
  if (kind === 'QUOTA_429') {
    return fallbackContext || 'Gemini API quota temporarily reached (429) — cooling down.';
  }
  if (kind === 'TIMEOUT') return 'Gemini API request timed out.';
  if (kind === 'AUTH') return 'Gemini API key missing or rejected on server.';
  if (kind === 'NETWORK') return 'Network unreachable while contacting Gemini API.';
  if (kind === 'SERVER_5XX') return 'Gemini API temporarily unavailable (5xx).';
  if (kind === 'NOT_FOUND') return 'Configured Gemini model was not found.';
  if (kind === 'EMPTY') return 'Gemini returned an empty response.';
  const clean = (err instanceof Error ? err.message : String(err || '')).replace(/\s+/g, ' ').trim();
  return clean.length > 160 ? `${clean.slice(0, 157)}...` : clean || 'Unknown Gemini error.';
}

export function parseRetryDelayMs(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err || '');
  const secMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (secMatch?.[1]) {
    const ms = Number(secMatch[1]) * 1000;
    if (Number.isFinite(ms) && ms > 0) {
      return Math.min(ms, MAX_COOLDOWN_MS);
    }
  }
  const plainMatch = msg.match(/retry\s+in\s+(\d+)\s*s/i);
  if (plainMatch?.[1]) {
    const ms = Number(plainMatch[1]) * 1000;
    if (Number.isFinite(ms) && ms > 0) {
      return Math.min(ms, MAX_COOLDOWN_MS);
    }
  }
  return DEFAULT_QUOTA_COOLDOWN_MS;
}

export function isModelInCooldown(model: string): boolean {
  const key = normalizeModel(model);
  const rec = quotaMap.get(key);
  if (!rec || !rec.cooldownUntil) return false;
  if (Date.now() >= rec.cooldownUntil) {
    rec.cooldownUntil = null;
    rec.lastUpdatedAt = new Date().toISOString();
    return false;
  }
  return true;
}

export function getModelRetryAfterSec(model: string): number {
  const key = normalizeModel(model);
  const rec = quotaMap.get(key);
  if (!rec?.cooldownUntil) return 0;
  const remaining = Math.ceil((rec.cooldownUntil - Date.now()) / 1000);
  return remaining > 0 ? remaining : 0;
}

export function recordModelSuccess(model: string): void {
  const key = normalizeModel(model);
  quotaMap.set(key, {
    model: key,
    cooldownUntil: null,
    lastStatusCode: 200,
    lastErrorSummary: undefined,
    consecutiveFailures: 0,
    lastUpdatedAt: new Date().toISOString(),
  });
}

export function recordModelQuotaError(model: string, err: unknown, customCooldownMs?: number): number {
  const key = normalizeModel(model);
  const prev = quotaMap.get(key);
  const cooldownMs = Math.min(
    MAX_COOLDOWN_MS,
    Math.max(15_000, customCooldownMs ?? parseRetryDelayMs(err))
  );
  const until = Date.now() + cooldownMs;
  quotaMap.set(key, {
    model: key,
    cooldownUntil: until,
    lastStatusCode: 429,
    lastErrorSummary: summarizeGeminiError(err),
    consecutiveFailures: (prev?.consecutiveFailures ?? 0) + 1,
    lastUpdatedAt: new Date().toISOString(),
  });
  return cooldownMs;
}

export function recordModelFailure(model: string, err: unknown): GeminiErrorKind {
  const kind = classifyGeminiError(err);
  if (kind === 'QUOTA_429') {
    recordModelQuotaError(model, err);
    return kind;
  }
  const key = normalizeModel(model);
  const prev = quotaMap.get(key);
  const rec = err as { status?: number } | null;
  quotaMap.set(key, {
    model: key,
    cooldownUntil: prev?.cooldownUntil && prev.cooldownUntil > Date.now() ? prev.cooldownUntil : null,
    lastStatusCode: typeof rec?.status === 'number' ? rec.status : undefined,
    lastErrorSummary: summarizeGeminiError(err),
    consecutiveFailures: (prev?.consecutiveFailures ?? 0) + 1,
    lastUpdatedAt: new Date().toISOString(),
  });
  return kind;
}

export function getModelCooldownSnapshot(): ModelQuotaEntry[] {
  const now = Date.now();
  const entries: ModelQuotaEntry[] = [];
  for (const rec of quotaMap.values()) {
    const activeCooldown = Boolean(rec.cooldownUntil && rec.cooldownUntil > now);
    const retryAfterSec = activeCooldown && rec.cooldownUntil
      ? Math.max(1, Math.ceil((rec.cooldownUntil - now) / 1000))
      : 0;
    const status: ModelQuotaEntry['status'] = activeCooldown
      ? 'cooldown'
      : rec.consecutiveFailures >= 3
        ? 'unavailable'
        : 'available';
    entries.push({
      model: rec.model,
      status,
      cooldownUntil: activeCooldown ? rec.cooldownUntil : null,
      retryAfterSec,
      lastStatusCode: rec.lastStatusCode,
      lastErrorSummary: rec.lastErrorSummary,
      consecutiveFailures: rec.consecutiveFailures,
      lastUpdatedAt: rec.lastUpdatedAt,
    });
  }
  return entries.sort((a, b) => a.model.localeCompare(b.model));
}

export function areAnyTrackedModelsInCooldown(): boolean {
  const now = Date.now();
  for (const rec of quotaMap.values()) {
    if (rec.cooldownUntil && rec.cooldownUntil > now) return true;
  }
  return false;
}

export function resetAllModelCooldowns(): ModelQuotaEntry[] {
  quotaMap.clear();
  return [];
}
