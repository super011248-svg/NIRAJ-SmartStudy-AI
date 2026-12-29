import type {
  HybridMetricsSnapshot,
  HybridRequest,
  HybridResponse,
  HybridSystemConfig,
  KnowledgeEntry,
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
