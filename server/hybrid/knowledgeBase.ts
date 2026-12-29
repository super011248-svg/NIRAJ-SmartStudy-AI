import type { KnowledgeEntry } from '../../src/types/hybridAi';

export interface KnowledgeSearchResult {
  entry: KnowledgeEntry | null;
  score: number;
}

type KnowledgeProvider = () => KnowledgeEntry[];
type Normalizer = (input: string) => string;

let knowledgeProvider: KnowledgeProvider = () => [];
let normalizeFn: Normalizer = (input: string) =>
  input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function configureKnowledgeBaseProvider(
  provider: KnowledgeProvider,
  normalizer?: Normalizer
): void {
  knowledgeProvider = provider;
  if (normalizer) normalizeFn = normalizer;
}

const STOP_WORDS = new Set([
  'the', 'is', 'are', 'was', 'were', 'what', 'who', 'when', 'where', 'why', 'how',
  'a', 'an', 'of', 'in', 'on', 'at', 'to', 'for', 'and', 'or', 'by', 'with',
  'define', 'state', 'tell', 'me', 'about', 'ka', 'ki', 'ke', 'hai', 'kya', 'kaun',
]);

function meaningfulTokens(normalized: string): string[] {
  const tokens = normalized.split(' ').filter((t) => t.length >= 2);
  const filtered = tokens.filter((t) => !STOP_WORDS.has(t));
  return filtered.length > 0 ? filtered : tokens;
}

/**
 * Searches verified local KnowledgeEntry records persisted by the Hybrid AI store.
 * Returns the highest-scoring VERIFIED match with a normalized confidence score in [0, 1].
 */
export async function searchVerifiedKnowledge(
  query: string,
  subject?: string
): Promise<KnowledgeSearchResult> {
  const entries = knowledgeProvider();
  const norm = normalizeFn(query);
  if (!norm || entries.length === 0) {
    return { entry: null, score: 0 };
  }

  const qTokens = new Set(meaningfulTokens(norm));
  const subjectLower = subject?.trim().toLowerCase() || '';

  let bestEntry: KnowledgeEntry | null = null;
  let bestScore = 0;

  for (const entry of entries) {
    if (entry.status !== 'VERIFIED') continue;
    const eNorm = normalizeFn(entry.normalizedQuery);
    if (!eNorm) continue;

    // 1. Exact normalized match
    if (norm === eNorm) {
      return { entry, score: 1.0 };
    }

    let score = 0;

    // 2. Direct substring containment
    if (norm.includes(eNorm) || eNorm.includes(norm)) {
      const ratio = Math.min(norm.length, eNorm.length) / Math.max(norm.length, eNorm.length);
      score = Math.max(0.78, Math.min(0.96, ratio * 0.96));
    } else {
      // 3. Meaningful token overlap (Jaccard-weighted recall)
      const eTokens = meaningfulTokens(eNorm);
      if (eTokens.length === 0 || qTokens.size === 0) continue;

      let hits = 0;
      for (const tok of eTokens) {
        if (qTokens.has(tok)) {
          hits++;
        } else if (tok.length >= 4) {
          for (const qt of qTokens) {
            if (qt.length >= 4 && (qt.startsWith(tok.slice(0, 4)) || tok.startsWith(qt.slice(0, 4)))) {
              hits += 0.7;
              break;
            }
          }
        }
      }

      if (hits > 0) {
        const queryCoverage = hits / qTokens.size;
        const entryCoverage = hits / eTokens.length;
        // Favor queries where all core query terms appear inside the KB key,
        // while guarding against single generic token false matches on large KBs
        if (qTokens.size <= 1 && entryCoverage < 0.6) {
          score = entryCoverage * 0.65;
        } else {
          score = Math.min(0.92, Math.max(entryCoverage, queryCoverage * 0.85));
        }
      }
    }

    // Small subject alignment bonus (never exceeds 1.0)
    if (score > 0 && subjectLower && entry.subject.toLowerCase().includes(subjectLower)) {
      score = Math.min(1.0, score + 0.04);
    }

    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  return {
    entry: bestEntry,
    score: Number(bestScore.toFixed(3)),
  };
}
