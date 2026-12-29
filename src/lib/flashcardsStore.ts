import {
  type FlashcardClassLevel,
  type FlashcardDeckId,
  type FlashcardItem,
} from '../data/flashcardDecks';
import { ALL_BUILTIN_FLASHCARDS } from '../data/flashcardDeckBuilder';
import { isVolatileStudyContent } from './volatilityGuard';
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../firebase';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export interface CardReviewProgress {
  cardId: string;
  repetitions: number;
  intervalDays: number;
  ease: number;
  dueAt: number;
  lastRatedAt: number;
  lastRating: ReviewRating;
}

export interface ExamCountdownConfig {
  examName: string;
  targetDate: string; // YYYY-MM-DD
}

export interface FlashcardStoreState {
  selectedClass: FlashcardClassLevel;
  progress: Record<string, CardReviewProgress>;
  bookmarks: string[];
  customCards: FlashcardItem[];
  overrides: Record<string, Partial<FlashcardItem>>;
  hiddenCardIds: string[];
  reviewedTodayDate: string;
  reviewedTodayCount: number;
  dailyGoal: number;
  countdown: ExamCountdownConfig;
}

const LEGACY_STORAGE_KEY = 'niraj_flashcards_srs_v1';
const CATALOG_STORAGE_KEY = 'niraj_flashcards_catalog_v1';
const PROGRESS_STORAGE_PREFIX = 'niraj_flashcards_progress_v2__';
export const FLASHCARDS_UPDATED_EVENT = 'niraj-flashcards-updated';

let activeFlashcardScope = 'default';

function getProgressStorageKey(): string {
  return `${PROGRESS_STORAGE_PREFIX}${activeFlashcardScope}`;
}

export function setFlashcardsAccountScope(scope: string): void {
  const safe = (scope || 'default').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'default';
  if (activeFlashcardScope === safe) return;
  activeFlashcardScope = safe;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FLASHCARDS_UPDATED_EVENT));
  }
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultCountdown(cls: FlashcardClassLevel = 'class_12'): ExamCountdownConfig {
  const year = new Date().getMonth() >= 2 ? new Date().getFullYear() + 1 : new Date().getFullYear();
  const label =
    cls === 'class_10'
      ? `Class 10 Board ${year}`
      : cls === 'competitive'
        ? `Target Exam ${year}`
        : `Class 12 Board ${year}`;
  return {
    examName: label,
    targetDate: `${year}-02-24`,
  };
}

function getDefaultState(): FlashcardStoreState {
  return {
    selectedClass: 'class_12',
    progress: {},
    bookmarks: [],
    customCards: [],
    overrides: {},
    hiddenCardIds: [],
    reviewedTodayDate: getTodayKey(),
    reviewedTodayCount: 0,
    dailyGoal: 10,
    countdown: getDefaultCountdown('class_12'),
  };
}

function isValidClassLevel(v: unknown): v is FlashcardClassLevel {
  return v === 'class_12' || v === 'class_10' || v === 'competitive';
}

function readSharedCatalog(): {
  customCards: FlashcardItem[];
  overrides: Record<string, Partial<FlashcardItem>>;
  hiddenCardIds: string[];
} {
  try {
    let raw = localStorage.getItem(CATALOG_STORAGE_KEY);
    // One-time migration of ONLY developer-authored cards/edits from legacy key (never progress)
    if (!raw) {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw) as Partial<FlashcardStoreState>;
        const migrated = {
          customCards: Array.isArray(legacyParsed.customCards) ? legacyParsed.customCards : [],
          overrides:
            legacyParsed.overrides && typeof legacyParsed.overrides === 'object'
              ? legacyParsed.overrides
              : {},
          hiddenCardIds: Array.isArray(legacyParsed.hiddenCardIds)
            ? legacyParsed.hiddenCardIds.filter((id): id is string => typeof id === 'string')
            : [],
        };
        raw = JSON.stringify(migrated);
        localStorage.setItem(CATALOG_STORAGE_KEY, raw);
      }
    }
    if (!raw) return { customCards: [], overrides: {}, hiddenCardIds: [] };
    const parsed = JSON.parse(raw) as Partial<FlashcardStoreState>;
    const customCards = Array.isArray(parsed.customCards)
      ? parsed.customCards.map((c) => ({
          ...c,
          classLevel: isValidClassLevel(c.classLevel) ? c.classLevel : 'class_12',
          isCustom: true,
        }))
      : [];
    const overrides =
      parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {};
    const hiddenCardIds = Array.isArray(parsed.hiddenCardIds)
      ? parsed.hiddenCardIds.filter((id): id is string => typeof id === 'string')
      : [];
    return { customCards, overrides, hiddenCardIds };
  } catch {
    return { customCards: [], overrides: {}, hiddenCardIds: [] };
  }
}

export function loadFlashcardState(): FlashcardStoreState {
  const catalog = readSharedCatalog();
  try {
    const raw = localStorage.getItem(getProgressStorageKey());
    if (!raw) {
      return {
        ...getDefaultState(),
        ...catalog,
      };
    }
    const parsed = JSON.parse(raw) as Partial<FlashcardStoreState>;
    const today = getTodayKey();
    const sameDay = parsed.reviewedTodayDate === today;
    const selectedClass: FlashcardClassLevel = isValidClassLevel(parsed.selectedClass)
      ? parsed.selectedClass
      : 'class_12';
    return {
      selectedClass,
      progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
      bookmarks: Array.isArray(parsed.bookmarks)
        ? parsed.bookmarks.filter((b) => typeof b === 'string')
        : [],
      ...catalog,
      reviewedTodayDate: today,
      reviewedTodayCount: sameDay ? Math.max(0, Number(parsed.reviewedTodayCount) || 0) : 0,
      dailyGoal: [5, 10, 20, 30].includes(Number(parsed.dailyGoal))
        ? Number(parsed.dailyGoal)
        : 10,
      countdown:
        parsed.countdown &&
        typeof parsed.countdown.examName === 'string' &&
        typeof parsed.countdown.targetDate === 'string'
          ? parsed.countdown
          : getDefaultCountdown(selectedClass),
    };
  } catch {
    return {
      ...getDefaultState(),
      ...catalog,
    };
  }
}

function saveFlashcardState(state: FlashcardStoreState): void {
  try {
    localStorage.setItem(
      CATALOG_STORAGE_KEY,
      JSON.stringify({
        customCards: state.customCards,
        overrides: state.overrides,
        hiddenCardIds: state.hiddenCardIds,
      })
    );
    localStorage.setItem(
      getProgressStorageKey(),
      JSON.stringify({
        selectedClass: state.selectedClass,
        progress: state.progress,
        bookmarks: state.bookmarks,
        reviewedTodayDate: state.reviewedTodayDate,
        reviewedTodayCount: state.reviewedTodayCount,
        dailyGoal: state.dailyGoal,
        countdown: state.countdown,
      })
    );
  } catch {
    // Ignore storage quota issues
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FLASHCARDS_UPDATED_EVENT));
  }
}

export function getAllFlashcards(
  state?: FlashcardStoreState,
  options?: { includeHidden?: boolean }
): FlashcardItem[] {
  const s = state || loadFlashcardState();
  const hiddenSet = new Set(s.hiddenCardIds);
  const resolvedBuiltIns = ALL_BUILTIN_FLASHCARDS.filter((c) =>
    options?.includeHidden ? true : !hiddenSet.has(c.id)
  ).map((c) => {
    const patch = s.overrides[c.id];
    return patch ? { ...c, ...patch, id: c.id, isCustom: false } : c;
  });
  return [...s.customCards, ...resolvedBuiltIns];
}

export function computeNextSm2(
  prev: CardReviewProgress | undefined,
  rating: ReviewRating,
  cardId: string
): CardReviewProgress {
  const now = Date.now();
  const baseEase = prev?.ease ?? 2.5;
  const reps = prev?.repetitions ?? 0;
  const prevInterval = prev?.intervalDays ?? 0;

  let nextReps = reps;
  let nextInterval = 1;
  let nextEase = baseEase;
  let dueOffsetMs = 0;

  if (rating === 'again') {
    nextReps = 0;
    nextInterval = 0;
    nextEase = Math.max(1.3, baseEase - 0.2);
    dueOffsetMs = 60 * 1000;
  } else if (rating === 'hard') {
    nextReps = Math.max(1, reps);
    nextInterval = prevInterval >= 2 ? Math.round(prevInterval * 1.2) : 1;
    nextEase = Math.max(1.3, baseEase - 0.15);
    dueOffsetMs = nextInterval * 24 * 60 * 60 * 1000;
  } else if (rating === 'good') {
    nextReps = reps + 1;
    if (nextReps === 1) nextInterval = 1;
    else if (nextReps === 2) nextInterval = 3;
    else nextInterval = Math.max(4, Math.round(prevInterval * baseEase));
    dueOffsetMs = nextInterval * 24 * 60 * 60 * 1000;
  } else {
    nextReps = reps + 1;
    if (nextReps === 1) nextInterval = 4;
    else if (nextReps === 2) nextInterval = 7;
    else nextInterval = Math.max(8, Math.round(prevInterval * (baseEase + 0.3)));
    nextEase = Math.min(3.0, baseEase + 0.15);
    dueOffsetMs = nextInterval * 24 * 60 * 60 * 1000;
  }

  return {
    cardId,
    repetitions: nextReps,
    intervalDays: nextInterval,
    ease: Number(nextEase.toFixed(2)),
    dueAt: now + dueOffsetMs,
    lastRatedAt: now,
    lastRating: rating,
  };
}

export function setSelectedFlashcardClass(cls: FlashcardClassLevel): FlashcardStoreState {
  const state = loadFlashcardState();
  state.selectedClass = cls;
  saveFlashcardState(state);
  return state;
}

export function toggleFlashcardBookmark(cardId: string): FlashcardStoreState {
  const state = loadFlashcardState();
  if (state.bookmarks.includes(cardId)) {
    state.bookmarks = state.bookmarks.filter((id) => id !== cardId);
  } else {
    state.bookmarks.push(cardId);
  }
  saveFlashcardState(state);
  return state;
}

export function recordCardReview(cardId: string, rating: ReviewRating): FlashcardStoreState {
  const state = loadFlashcardState();
  state.progress[cardId] = computeNextSm2(state.progress[cardId], rating, cardId);
  state.reviewedTodayDate = getTodayKey();
  state.reviewedTodayCount += 1;
  saveFlashcardState(state);
  return state;
}

export function addCustomFlashcard(params: {
  classLevel: FlashcardClassLevel;
  deck?: FlashcardDeckId | 'custom';
  examTag?: string;
  front: string;
  frontHi?: string;
  back: string;
  backHi?: string;
  definition?: string;
  definitionHi?: string;
  example?: string;
  subject: string;
  hint?: string;
}): FlashcardStoreState {
  const state = loadFlashcardState();
  const classLabel =
    params.classLevel === 'class_10'
      ? 'Class 10'
      : params.classLevel === 'competitive'
        ? 'Competitive'
        : 'Class 12';
  const card: FlashcardItem = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    classLevel: params.classLevel,
    deck: params.deck || 'custom',
    subject: params.subject.trim() || 'Personal Note',
    examTag: params.examTag?.trim() || `${classLabel} · Custom`,
    front: params.front.trim(),
    frontHi: params.frontHi?.trim() || undefined,
    back: params.back.trim(),
    backHi: params.backHi?.trim() || undefined,
    definition: params.definition?.trim() || undefined,
    definitionHi: params.definitionHi?.trim() || undefined,
    example: params.example?.trim() || undefined,
    hint: params.hint?.trim() || undefined,
    isCustom: true,
  };
  state.customCards.unshift(card);
  saveFlashcardState(state);
  return state;
}

export function addAutoFlashcards(params: {
  cards: Array<{
    front: string;
    frontHi?: string;
    back: string;
    backHi?: string;
    definition?: string;
    definitionHi?: string;
    example?: string;
    hint?: string;
    subject: string;
    classLevel?: FlashcardClassLevel;
  }>;
  sourceType: 'quiz_miss' | 'summary' | 'snap_scan' | 'mind_map' | 'manual';
  volatile?: boolean;
  user?: User | null;
}): { added: number; blocked: number; state: FlashcardStoreState } {
  const state = loadFlashcardState();
  if (isVolatileStudyContent({ volatile: params.volatile, sourceType: params.sourceType })) {
    return { added: 0, blocked: params.cards.length, state };
  }
  let added = 0;
  let blocked = 0;
  const existingFronts = new Set(
    state.customCards.map((c) => c.front.trim().toLowerCase())
  );

  for (const item of params.cards) {
    const front = (item.front || '').trim();
    const back = (item.back || '').trim();
    if (!front || !back) continue;
    if (isVolatileStudyContent({ text: `${front} ${back}` })) {
      blocked += 1;
      continue;
    }
    const key = front.toLowerCase();
    if (existingFronts.has(key)) continue;
    existingFronts.add(key);

    const cls: FlashcardClassLevel = item.classLevel || state.selectedClass || 'class_12';
    const card: FlashcardItem = {
      id: `auto-${params.sourceType}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      classLevel: cls,
      deck: 'custom',
      subject: (item.subject || 'General').trim().slice(0, 50),
      examTag:
        params.sourceType === 'quiz_miss'
          ? 'Auto · Missed Quiz'
          : params.sourceType === 'snap_scan'
            ? 'Auto · Snap Scan'
            : params.sourceType === 'mind_map'
              ? 'Auto · Mind Map'
              : 'Auto · Summary',
      front,
      frontHi: item.frontHi?.trim() || undefined,
      back,
      backHi: item.backHi?.trim() || undefined,
      definition: item.definition?.trim() || undefined,
      definitionHi: item.definitionHi?.trim() || undefined,
      example: item.example?.trim() || undefined,
      hint: item.hint?.trim() || undefined,
      isCustom: true,
      sourceType: params.sourceType,
    };
    state.customCards.unshift(card);
    added += 1;

    if (params.user?.uid && params.user.emailVerified) {
      void setDoc(
        doc(collection(db, 'userFlashcards'), `${params.user.uid}_${card.id}`.slice(0, 120)),
        {
          userId: params.user.uid,
          cardId: card.id,
          sourceType: params.sourceType,
          subject: card.subject,
          classLevel: cls,
          front: card.front.slice(0, 260),
          frontHi: (card.frontHi || '').slice(0, 280),
          back: card.back.slice(0, 340),
          backHi: (card.backHi || '').slice(0, 360),
          example: (card.example || '').slice(0, 240),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {
        // non-blocking offline-first fallback
      });
    }
  }

  if (added > 0) saveFlashcardState(state);
  return { added, blocked, state };
}

export function editCustomFlashcard(
  cardId: string,
  patch: Partial<Omit<FlashcardItem, 'id' | 'isCustom'>>
): FlashcardStoreState {
  const state = loadFlashcardState();
  state.customCards = state.customCards.map((c) =>
    c.id === cardId ? { ...c, ...patch, id: c.id, isCustom: true } : c
  );
  saveFlashcardState(state);
  return state;
}

export function deleteCustomFlashcard(cardId: string): FlashcardStoreState {
  const state = loadFlashcardState();
  state.customCards = state.customCards.filter((c) => c.id !== cardId);
  state.bookmarks = state.bookmarks.filter((id) => id !== cardId);
  delete state.progress[cardId];
  saveFlashcardState(state);
  return state;
}

// ---------- Admin Offline Card Editor Controls ----------

export function updateBuiltInCardOverride(
  cardId: string,
  patch: Partial<Omit<FlashcardItem, 'id' | 'isCustom'>>
): FlashcardStoreState {
  const state = loadFlashcardState();
  state.overrides[cardId] = { ...(state.overrides[cardId] || {}), ...patch };
  saveFlashcardState(state);
  return state;
}

export function restoreBuiltInCard(cardId: string): FlashcardStoreState {
  const state = loadFlashcardState();
  delete state.overrides[cardId];
  state.hiddenCardIds = state.hiddenCardIds.filter((id) => id !== cardId);
  saveFlashcardState(state);
  return state;
}

export function toggleHideBuiltInCard(cardId: string): FlashcardStoreState {
  const state = loadFlashcardState();
  if (state.hiddenCardIds.includes(cardId)) {
    state.hiddenCardIds = state.hiddenCardIds.filter((id) => id !== cardId);
  } else {
    state.hiddenCardIds.push(cardId);
  }
  saveFlashcardState(state);
  return state;
}

export function resetAllAdminCardEdits(): FlashcardStoreState {
  const state = loadFlashcardState();
  state.overrides = {};
  state.hiddenCardIds = [];
  saveFlashcardState(state);
  return state;
}

export function exportFlashcardPackJson(): string {
  const state = loadFlashcardState();
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      customCards: state.customCards,
      overrides: state.overrides,
      hiddenCardIds: state.hiddenCardIds,
    },
    null,
    2
  );
}

export function importFlashcardPackJson(rawJson: string): {
  ok: boolean;
  message: string;
  state?: FlashcardStoreState;
} {
  try {
    const parsed = JSON.parse(rawJson) as {
      customCards?: FlashcardItem[];
      overrides?: Record<string, Partial<FlashcardItem>>;
      hiddenCardIds?: string[];
    };
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, message: 'Invalid JSON pack format.' };
    }
    const state = loadFlashcardState();
    let importedCustom = 0;
    if (Array.isArray(parsed.customCards)) {
      const existingIds = new Set(state.customCards.map((c) => c.id));
      for (const c of parsed.customCards) {
        if (!c || typeof c.front !== 'string' || typeof c.back !== 'string') continue;
        const id =
          typeof c.id === 'string' && !existingIds.has(c.id)
            ? c.id
            : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        existingIds.add(id);
        state.customCards.unshift({
          ...c,
          id,
          classLevel: isValidClassLevel(c.classLevel) ? c.classLevel : 'class_12',
          deck: c.deck || 'custom',
          subject: String(c.subject || 'General'),
          examTag: String(c.examTag || 'Custom'),
          isCustom: true,
        });
        importedCustom += 1;
      }
    }
    if (parsed.overrides && typeof parsed.overrides === 'object') {
      state.overrides = { ...state.overrides, ...parsed.overrides };
    }
    if (Array.isArray(parsed.hiddenCardIds)) {
      const merged = new Set([...state.hiddenCardIds, ...parsed.hiddenCardIds.filter((x) => typeof x === 'string')]);
      state.hiddenCardIds = Array.from(merged);
    }
    saveFlashcardState(state);
    return {
      ok: true,
      message: `Imported ${importedCustom} custom card(s) & synced admin edits offline.`,
      state,
    };
  } catch {
    return { ok: false, message: 'Could not read JSON file. Please check the format.' };
  }
}

export function setDailyFlashcardGoal(goal: number): FlashcardStoreState {
  const state = loadFlashcardState();
  state.dailyGoal = [5, 10, 20, 30].includes(goal) ? goal : 10;
  saveFlashcardState(state);
  return state;
}

export function setExamCountdown(countdown: ExamCountdownConfig): FlashcardStoreState {
  const state = loadFlashcardState();
  state.countdown = {
    examName: countdown.examName.trim().slice(0, 48) || getDefaultCountdown(state.selectedClass).examName,
    targetDate: /^\d{4}-\d{2}-\d{2}$/.test(countdown.targetDate)
      ? countdown.targetDate
      : getDefaultCountdown(state.selectedClass).targetDate,
  };
  saveFlashcardState(state);
  return state;
}

export function resetFlashcardProgress(): FlashcardStoreState {
  const state = loadFlashcardState();
  state.progress = {};
  state.reviewedTodayCount = 0;
  saveFlashcardState(state);
  return state;
}

export interface FlashcardStats {
  selectedClass: FlashcardClassLevel;
  totalCards: number;
  classTotalCards: number;
  dueTodayCount: number;
  masteredCount: number;
  learningCount: number;
  bookmarkedCount: number;
  reviewedTodayCount: number;
  dailyGoal: number;
  goalPercent: number;
  daysUntilExam: number | null;
  examName: string;
  targetDate: string;
}

export function getFlashcardStats(
  state?: FlashcardStoreState,
  classFilter?: FlashcardClassLevel | 'all'
): FlashcardStats {
  const s = state || loadFlashcardState();
  const activeClass = classFilter ?? s.selectedClass;
  const allCards = getAllFlashcards(s);
  const scopedCards =
    activeClass === 'all' ? allCards : allCards.filter((c) => c.classLevel === activeClass);
  const now = Date.now();
  let dueTodayCount = 0;
  let masteredCount = 0;
  let learningCount = 0;
  let bookmarkedCount = 0;

  for (const card of scopedCards) {
    const p = s.progress[card.id];
    if (!p || p.dueAt <= now) dueTodayCount += 1;
    if (p && p.intervalDays >= 3) masteredCount += 1;
    else if (p) learningCount += 1;
    if (s.bookmarks.includes(card.id)) bookmarkedCount += 1;
  }

  let daysUntilExam: number | null = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s.countdown.targetDate)) {
    const targetMs = new Date(`${s.countdown.targetDate}T00:00:00`).getTime();
    if (!Number.isNaN(targetMs)) {
      const diffDays = Math.ceil((targetMs - now) / (1000 * 60 * 60 * 24));
      daysUntilExam = Math.max(0, diffDays);
    }
  }

  return {
    selectedClass: s.selectedClass,
    totalCards: allCards.length,
    classTotalCards: scopedCards.length,
    dueTodayCount,
    masteredCount,
    learningCount,
    bookmarkedCount,
    reviewedTodayCount: s.reviewedTodayCount,
    dailyGoal: s.dailyGoal,
    goalPercent: Math.min(100, Math.round((s.reviewedTodayCount / Math.max(1, s.dailyGoal)) * 100)),
    daysUntilExam,
    examName: s.countdown.examName,
    targetDate: s.countdown.targetDate,
  };
}
