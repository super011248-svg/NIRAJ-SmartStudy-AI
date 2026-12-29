import type { AIEngineSource, KnowledgeEntry } from '../../src/types/hybridAi';

export interface CandidateSubmission {
  normalizedQuery: string;
  subject: string;
  answer: string;
  source: AIEngineSource;
}

export interface KnowledgeGapRecord {
  normalizedQuery: string;
  sampleQuery: string;
  subject: string;
  count: number;
  lastSeenAt: string;
}

type QueuePersistFn = (sub: CandidateSubmission) => KnowledgeEntry;

let persistCandidateFn: QueuePersistFn | null = null;
const knowledgeGaps = new Map<string, KnowledgeGapRecord>();

export function configureKnowledgeQueuePersist(fn: QueuePersistFn): void {
  persistCandidateFn = fn;
}

// Queues candidate knowledge for admin validation/approval instead of auto-trusting
export async function queueCandidateKnowledge(
  sub: CandidateSubmission
): Promise<KnowledgeEntry> {
  if (persistCandidateFn) {
    return persistCandidateFn(sub);
  }
  const now = new Date().toISOString();
  return {
    id: `cand_${Date.now()}`,
    version: 1,
    normalizedQuery: sub.normalizedQuery,
    subject: sub.subject,
    answer: sub.answer,
    status: 'CANDIDATE',
    source: sub.source,
    createdAt: now,
    updatedAt: now,
  };
}

// Tracks repeated queries where Native AI lacked confidence (in-memory bounded log)
export function logKnowledgeGap(query: string, subject?: string): void {
  const cleanSubject = (subject || 'General').trim().slice(0, 80);
  const norm = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm || norm.length < 4) return;

  const key = `${cleanSubject.toLowerCase()}::${norm}`;
  const existing = knowledgeGaps.get(key);
  const now = new Date().toISOString();
  if (existing) {
    existing.count += 1;
    existing.lastSeenAt = now;
    return;
  }

  // Keep map bounded
  if (knowledgeGaps.size >= 500) {
    const oldestKey = knowledgeGaps.keys().next().value;
    if (oldestKey) knowledgeGaps.delete(oldestKey);
  }

  knowledgeGaps.set(key, {
    normalizedQuery: norm,
    sampleQuery: query.trim().slice(0, 200),
    subject: cleanSubject,
    count: 1,
    lastSeenAt: now,
  });
}

export function getTopKnowledgeGaps(limit = 20): KnowledgeGapRecord[] {
  return Array.from(knowledgeGaps.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
