export interface OfflineKnowledgeEntry {
  id: string;
  question: string;
  keywords: string[];
  answer: string;
  category: string;
  source: 'builtin' | 'gemini-learned';
  hits?: number;
}

export const OFFLINE_BRAIN_STORAGE_KEY = 'niraj_offline_brain_v1';

interface StoredBrainPack {
  syncedAt: number;
  builtinCount: number;
  learnedCount: number;
  entries: OfflineKnowledgeEntry[];
}

function normalize(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function syncOfflineBrainFromServer(): Promise<StoredBrainPack | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return readOfflineBrainPack();
  }
  try {
    const res = await fetch('/api/knowledge/offline-pack');
    if (!res.ok) return readOfflineBrainPack();
    const data = await res.json();
    const pack: StoredBrainPack = {
      syncedAt: Date.now(),
      builtinCount: Number(data?.builtinCount) || 0,
      learnedCount: Number(data?.learnedCount) || 0,
      entries: Array.isArray(data?.entries) ? data.entries.slice(0, 400) : [],
    };
    try {
      localStorage.setItem(OFFLINE_BRAIN_STORAGE_KEY, JSON.stringify(pack));
    } catch {
      // Ignore quota errors
    }
    return pack;
  } catch {
    return readOfflineBrainPack();
  }
}

export function readOfflineBrainPack(): StoredBrainPack | null {
  try {
    const raw = localStorage.getItem(OFFLINE_BRAIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredBrainPack;
    if (!Array.isArray(parsed?.entries)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function lookupOfflineAnswer(query: string): OfflineKnowledgeEntry | null {
  const pack = readOfflineBrainPack();
  if (!pack || pack.entries.length === 0) return null;
  const normQuery = normalize(query);
  if (normQuery.length < 3) return null;
  const tokens = normQuery.split(' ').filter((t) => t.length >= 2);

  let best: OfflineKnowledgeEntry | null = null;
  let bestScore = 0;
  for (const entry of pack.entries) {
    const normQ = normalize(entry.question);
    let score = 0;
    if (normQ === normQuery) score = 100;
    else {
      let hits = 0;
      for (const t of tokens) {
        if (entry.keywords.includes(t)) hits += 1;
        else if (t.length >= 4 && entry.keywords.some((k) => k.includes(t) || t.includes(k))) {
          hits += 0.65;
        }
      }
      const ratio = hits / Math.max(1, tokens.length);
      if (hits >= 2 && ratio >= 0.45) score = ratio * 85 + hits * 4;
      else if (hits >= 1 && tokens.length <= 2 && ratio >= 0.5) score = 55;
    }
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  return bestScore >= 50 ? best : null;
}

export function saveLocalLearnedAnswer(question: string, answer: string, category = 'Local Cache'): void {
  const q = String(question || '').trim();
  const a = String(answer || '').trim();
  if (q.length < 6 || a.length < 24) return;
  const pack = readOfflineBrainPack() || {
    syncedAt: Date.now(),
    builtinCount: 0,
    learnedCount: 0,
    entries: [],
  };
  const normQ = normalize(q);
  if (pack.entries.some((e) => normalize(e.question) === normQ)) return;
  const entry: OfflineKnowledgeEntry = {
    id: `local_${Date.now().toString(36)}`,
    question: q.slice(0, 260),
    keywords: Array.from(new Set(normQ.split(' ').filter((t) => t.length >= 2))).slice(0, 14),
    answer: a.slice(0, 2000),
    category,
    source: 'gemini-learned',
    hits: 1,
  };
  pack.entries = [entry, ...pack.entries].slice(0, 400);
  pack.learnedCount = pack.entries.filter((e) => e.source === 'gemini-learned').length;
  try {
    localStorage.setItem(OFFLINE_BRAIN_STORAGE_KEY, JSON.stringify(pack));
  } catch {
    // ignore
  }
}
