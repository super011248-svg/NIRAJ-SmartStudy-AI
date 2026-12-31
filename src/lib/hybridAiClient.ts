import type {
  CircuitBreakerSnapshot,
  FullSystemHealthSnapshot,
  HybridFeedbackItem,
  HybridFeedbackStats,
  HybridMetricsSnapshot,
  HybridRequest,
  HybridResponse,
  HybridSystemConfig,
  HybridSystemStatus,
  KnowledgeEntry,
  ModelQuotaEntry,
} from '../types/hybridAi';

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

async function jsonReq<T>(url: string, init?: RequestInit, fetchFn: FetchLike = fetch): Promise<T> {
  const res = await fetchFn(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export function fetchHybridConfig(): Promise<HybridSystemConfig> {
  return jsonReq<HybridSystemConfig>('/api/hybrid/config');
}

export function saveHybridConfig(
  patch: Partial<HybridSystemConfig>,
  fetchFn?: FetchLike
): Promise<HybridSystemConfig> {
  return jsonReq<HybridSystemConfig>(
    '/api/hybrid/config',
    { method: 'POST', body: JSON.stringify(patch) },
    fetchFn
  );
}

export function runHybridQuery(payload: HybridRequest): Promise<HybridResponse> {
  return jsonReq<HybridResponse>('/api/hybrid/query', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchHybridKnowledge(): Promise<{ entries: KnowledgeEntry[] }> {
  return jsonReq<{ entries: KnowledgeEntry[] }>('/api/hybrid/knowledge');
}

export function upsertHybridKnowledge(
  payload: {
    id?: string;
    normalizedQuery: string;
    subject?: string;
    answer: string;
    status?: KnowledgeEntry['status'];
    verifiedBy?: string;
  },
  fetchFn?: FetchLike
): Promise<{ entry: KnowledgeEntry }> {
  return jsonReq<{ entry: KnowledgeEntry }>(
    '/api/hybrid/knowledge',
    { method: 'POST', body: JSON.stringify(payload) },
    fetchFn
  );
}

export function updateHybridKnowledgeStatus(
  id: string,
  status: KnowledgeEntry['status'],
  verifiedBy?: string,
  fetchFn?: FetchLike
): Promise<{ entry: KnowledgeEntry }> {
  return jsonReq<{ entry: KnowledgeEntry }>(
    `/api/hybrid/knowledge/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status, verifiedBy }) },
    fetchFn
  );
}

export function fetchHybridMetrics(): Promise<HybridMetricsSnapshot> {
  return jsonReq<HybridMetricsSnapshot>('/api/hybrid/metrics');
}

export function fetchHybridStatus(): Promise<HybridSystemStatus> {
  return jsonReq<HybridSystemStatus>('/api/hybrid/status');
}

export function submitHybridFeedback(payload: {
  requestId?: string;
  query: string;
  answer: string;
  subject?: string;
  rating: 'approved' | 'rejected';
  correction?: string;
  source?: HybridResponse['source'];
  userId?: string;
}): Promise<{ item: HybridFeedbackItem; stats: HybridFeedbackStats }> {
  return jsonReq<{ item: HybridFeedbackItem; stats: HybridFeedbackStats }>('/api/hybrid/feedback', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchHybridFeedbackStats(fetchFn?: FetchLike): Promise<HybridFeedbackStats> {
  return jsonReq<HybridFeedbackStats>('/api/hybrid/feedback/stats', undefined, fetchFn);
}

export function resetHybridCircuitBreaker(
  fetchFn?: FetchLike
): Promise<{ circuitBreaker: CircuitBreakerSnapshot }> {
  return jsonReq<{ circuitBreaker: CircuitBreakerSnapshot }>(
    '/api/hybrid/circuit/reset',
    { method: 'POST' },
    fetchFn
  );
}

export function fetchAdminSystemsHealth(
  fetchFn?: FetchLike
): Promise<FullSystemHealthSnapshot> {
  return jsonReq<FullSystemHealthSnapshot>('/api/admin/hybrid/systems', undefined, fetchFn);
}

export function resetAdminQuotaAndCircuit(
  fetchFn?: FetchLike
): Promise<{ circuitBreaker: CircuitBreakerSnapshot; quota: ModelQuotaEntry[] }> {
  return jsonReq<{ circuitBreaker: CircuitBreakerSnapshot; quota: ModelQuotaEntry[] }>(
    '/api/admin/hybrid/quota/reset',
    { method: 'POST' },
    fetchFn
  );
}
