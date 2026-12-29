import type { HybridRequest, HybridResponse, HybridSystemConfig } from '../../src/types/hybridAi';

interface CacheRecord {
  response: HybridResponse;
  expiresAt: number;
}

const requestCache = new Map<string, CacheRecord>();
const usageCounter = new Map<string, { count: number; windowStart: number }>();

const ONE_HOUR_MS = 1000 * 60 * 60;
const ONE_DAY_MS = ONE_HOUR_MS * 24;

function buildKey(query: string, subject?: string): string {
  return `${(subject || 'general').trim().toLowerCase()}_${query.trim().toLowerCase()}`;
}

export async function checkCache(
  query: string,
  subject?: string
): Promise<HybridResponse | null> {
  const key = buildKey(query, subject);
  const entry = requestCache.get(key);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.response;
  }
  if (entry) requestCache.delete(key);
  return null;
}

export async function saveCache(
  query: string,
  subject: string | undefined,
  response: HybridResponse,
  ttlMs = ONE_HOUR_MS
): Promise<void> {
  if (requestCache.size >= 1000) {
    const oldestKey = requestCache.keys().next().value;
    if (oldestKey) requestCache.delete(oldestKey);
  }
  requestCache.set(buildKey(query, subject), {
    response,
    expiresAt: Date.now() + ttlMs,
  });
}

export async function checkBudgetAndRateLimit(
  userId: string,
  config: HybridSystemConfig,
  currentMonthlyCostUsd = 0
): Promise<{ ok: boolean; reason?: string }> {
  if (config.monthlyBudgetUsd > 0 && currentMonthlyCostUsd >= config.monthlyBudgetUsd) {
    return {
      ok: false,
      reason: 'Monthly external AI budget reached.',
    };
  }

  const now = Date.now();
  const key = userId || 'anon';
  const userWindow = usageCounter.get(key) || { count: 0, windowStart: now };

  if (now - userWindow.windowStart > ONE_DAY_MS) {
    userWindow.count = 0;
    userWindow.windowStart = now;
  }

  if (userWindow.count >= config.dailyRequestLimitPerUser) {
    return {
      ok: false,
      reason: 'User daily request limit reached.',
    };
  }

  userWindow.count += 1;
  usageCounter.set(key, userWindow);
  return { ok: true };
}

export async function recordUsageAndLog(
  _req: HybridRequest,
  _res: HybridResponse
): Promise<void> {
  // Usage metrics are persisted atomically by hybridEngine.ts into data/hybrid-ai-store.json
}
