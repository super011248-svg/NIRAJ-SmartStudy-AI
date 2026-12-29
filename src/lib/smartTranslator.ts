import { translateCurrentAffairsItems, type LiveCurrentAffairItem } from './gemini';

export interface TranslatableStudyItem {
  id?: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subject?: string;
  chapter?: string;
  paribhasha?: string;
  keyPoints?: string[];
  formulaOrRule?: string;
  example?: string;
  examTip?: string;
  relatedFacts?: string[];
  date?: string;
  source?: string;
  sourceUrl?: string;
  examUtility?: string;
  isLiveVerified?: boolean;
}

const CACHE_KEY = 'niraj_smart_lang_cache_v1';
const DAILY_QUOTA_KEY = 'niraj_free_324_lang_quota_v1';
const FREE_DAILY_LIMIT = 3;

export function getLangSlug(lang: string): string {
  return (lang || 'hindi').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_') || 'hindi';
}

export function isBaseBilingualLang(lang: string): boolean {
  const s = (lang || '').toLowerCase().trim();
  return s === 'hindi' || s === 'english' || s === 'bilingual' || s === 'hinglish' || s === 'auto';
}

function quickHash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function readCache(): Record<string, TranslatableStudyItem[]> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCache(key: string, items: TranslatableStudyItem[]): void {
  try {
    const all = readCache();
    all[key] = items;
    const keys = Object.keys(all);
    if (keys.length > 35) {
      for (const oldKey of keys.slice(0, keys.length - 35)) {
        delete all[oldKey];
      }
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch {
    // Ignore quota issues
  }
}

export function canUseFree324Translation(): { allowed: boolean; used: number; limit: number } {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const raw = localStorage.getItem(DAILY_QUOTA_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const used = parsed && parsed.date === today ? Number(parsed.count || 0) : 0;
    return { allowed: used < FREE_DAILY_LIMIT, used, limit: FREE_DAILY_LIMIT };
  } catch {
    return { allowed: true, used: 0, limit: FREE_DAILY_LIMIT };
  }
}

function bumpFree324Usage(): void {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const raw = localStorage.getItem(DAILY_QUOTA_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const prev = parsed && parsed.date === today ? Number(parsed.count || 0) : 0;
    localStorage.setItem(DAILY_QUOTA_KEY, JSON.stringify({ date: today, count: prev + 1 }));
  } catch {
    // Ignore
  }
}

export async function smartTranslateStudyItems<T extends TranslatableStudyItem>(params: {
  items: T[];
  targetLanguage: string;
  hasProOrPlusTranslation: boolean;
}): Promise<{ items: T[]; fromCache: boolean; limitReached: boolean }> {
  const { items, targetLanguage, hasProOrPlusTranslation } = params;
  if (!Array.isArray(items) || items.length === 0) {
    return { items, fromCache: false, limitReached: false };
  }

  const langSlug = getLangSlug(targetLanguage);
  const sig = `${langSlug}__${quickHash(items.map((i) => i.question).join('|'))}`;
  const cached = readCache()[sig];
  if (Array.isArray(cached) && cached.length === items.length) {
    const merged = items.map((orig, idx) => ({ ...orig, ...cached[idx] })) as T[];
    return { items: merged, fromCache: true, limitReached: false };
  }

  // Enforce fair daily free preview for 324+ non-HI/EN languages
  if (!isBaseBilingualLang(targetLanguage) && !hasProOrPlusTranslation) {
    const quota = canUseFree324Translation();
    if (!quota.allowed) {
      return { items, fromCache: false, limitReached: true };
    }
  }

  const payload: LiveCurrentAffairItem[] = items.slice(0, 20).map((it, idx) => ({
    id: it.id || `tr_${idx}`,
    question: it.question,
    options: it.options,
    correctIndex: it.correctIndex,
    explanation: it.explanation,
    subject: it.subject || 'General',
    examUtility: it.examUtility || '',
    relatedFacts: Array.isArray(it.relatedFacts) ? it.relatedFacts : [],
    date: it.date || '',
    source: it.source || '',
    sourceUrl: it.sourceUrl,
    isLiveVerified: Boolean(it.isLiveVerified),
    // Pass optional Paribhasha A-to-Z fields through transparently for translation
    ...(it.chapter ? { chapter: it.chapter } : {}),
    ...(it.paribhasha ? { paribhasha: it.paribhasha } : {}),
    ...(it.keyPoints ? { keyPoints: it.keyPoints } : {}),
    ...(it.example ? { example: it.example } : {}),
    ...(it.examTip ? { examTip: it.examTip } : {}),
  } as LiveCurrentAffairItem));

  const res = await translateCurrentAffairsItems({
    items: payload,
    targetLanguage,
  });

  if (!isBaseBilingualLang(targetLanguage) && !hasProOrPlusTranslation) {
    bumpFree324Usage();
  }

  const translatedSlice = Array.isArray(res.items) && res.items.length > 0 ? res.items : payload;
  const merged = items.map((orig, idx) => {
    const tr = translatedSlice[idx] as any;
    if (!tr) return orig;
    return {
      ...orig,
      question: tr.question || orig.question,
      options: Array.isArray(tr.options) && tr.options.length === orig.options.length ? tr.options : orig.options,
      explanation: tr.explanation || orig.explanation,
      subject: tr.subject || orig.subject,
      chapter: tr.chapter || orig.chapter,
      paribhasha: tr.paribhasha || orig.paribhasha,
      keyPoints: Array.isArray(tr.keyPoints) && tr.keyPoints.length > 0 ? tr.keyPoints : orig.keyPoints,
      example: tr.example || orig.example,
      examTip: tr.examTip || orig.examTip,
      relatedFacts: Array.isArray(tr.relatedFacts) && tr.relatedFacts.length > 0 ? tr.relatedFacts : orig.relatedFacts,
    };
  }) as T[];

  writeCache(sig, merged);
  return { items: merged, fromCache: false, limitReached: false };
}
