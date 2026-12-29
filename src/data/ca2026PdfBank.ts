import rawMcqs from './ca2026Mcqs.json';
import rawKeyPoints from './ca2026KeyPoints.json';
import type { VerifiedGkQuestion } from './indianLeadersDb';

export interface Ca2026Mcq extends VerifiedGkQuestion {
  monthRange: string;
  questionHi?: string;
  optionsHi?: [string, string, string, string];
  explanationHi?: string;
  sourceRef?: string;
}

export interface Ca2026KeyPoint {
  id: string;
  categoryId: string;
  section: string;
  monthRange: string;
  textEn: string;
  textHi?: string;
  isStatic?: boolean;
}

export const CA_2026_MCQS: Ca2026Mcq[] = rawMcqs as Ca2026Mcq[];
export const CA_2026_KEY_POINTS: Ca2026KeyPoint[] = rawKeyPoints as Ca2026KeyPoint[];

export const CA_2026_BILINGUAL_MAP: Record<string, Ca2026Mcq> = Object.fromEntries(
  CA_2026_MCQS.map((item) => [item.id, item])
);

export const CA_2026_MONTH_RANGES: string[] = [
  'Jun–Nov 2026',
  'Apr–Sep 2026',
  'Mar–Aug 2026',
  'Jan–Jun 2026',
];

export function isCa2026McqId(id: string | undefined): boolean {
  return Boolean(id && id in CA_2026_BILINGUAL_MAP);
}

export function getLocalizedCa2026Mcq(item: VerifiedGkQuestion, lang: string): VerifiedGkQuestion {
  const entry = CA_2026_BILINGUAL_MAP[item.id];
  if (!entry) return item;
  const normalized = (lang || '').toLowerCase().trim();
  if (normalized === 'hindi' && entry.questionHi) {
    return {
      ...item,
      question: entry.questionHi,
      options:
        Array.isArray(entry.optionsHi) && entry.optionsHi.length === 4
          ? (entry.optionsHi as [string, string, string, string])
          : item.options,
      explanation: entry.explanationHi || item.explanation,
    };
  }
  return item;
}

export function getCa2026KeyPointText(item: Ca2026KeyPoint, lang: string): string {
  const normalized = (lang || '').toLowerCase().trim();
  if (normalized === 'hindi' && item.textHi) return item.textHi;
  return item.textEn;
}

export function needsLiveTranslationForCa2026(item: VerifiedGkQuestion, lang: string): boolean {
  const normalized = (lang || '').toLowerCase().trim();
  if (!normalized || normalized === 'english' || normalized === 'bilingual' || normalized === 'hinglish' || normalized === 'auto') {
    return false;
  }
  const entry = CA_2026_BILINGUAL_MAP[item.id];
  if (normalized === 'hindi') {
    return Boolean(entry && !entry.questionHi);
  }
  return true;
}

export function getCa2026KeyPointCounts(): Record<string, number> {
  const counts: Record<string, number> = { all: CA_2026_KEY_POINTS.length };
  for (const kp of CA_2026_KEY_POINTS) {
    counts[kp.categoryId] = (counts[kp.categoryId] || 0) + 1;
  }
  return counts;
}
