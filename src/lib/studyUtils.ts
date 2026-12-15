import {
  collection,
  query,
  where,
  getDocs,
  limit,
  Timestamp,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  auth,
  db,
  clampString,
  sanitizeTags,
  SCHEMA_LIMITS,
} from '../firebase';
import type { StudyNote, QuizResult } from '../types';
import { logUserActivity } from './activityTracker';

export interface StudyActivity {
  id: string;
  type: 'note' | 'quiz' | 'task' | 'translation' | 'summary' | 'visual';
  title: string;
  date: Date;
  details?: string;
}

const ACTIVE_DAYS_PREFIX = 'niraj_study_days_';
const STREAK_STATE_PREFIX = 'niraj_streak_state_v2_';
const GUEST_NOTES_KEY = 'niraj_guest_notes_v1';
const GUEST_QUIZZES_KEY = 'niraj_guest_quizzes_v1';
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export interface StoredStreakState {
  streak: number;
  lastActiveDate: string; // 'YYYY-MM-DD'
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffCalendarDays(fromDateKey: string, toDateKey: string): number {
  const fromParts = fromDateKey.split('-').map(Number);
  const toParts = toDateKey.split('-').map(Number);
  if (
    fromParts.length !== 3 ||
    toParts.length !== 3 ||
    fromParts.some(Number.isNaN) ||
    toParts.some(Number.isNaN)
  ) {
    return Number.NaN;
  }
  const fromUtc = Date.UTC(fromParts[0], fromParts[1] - 1, fromParts[2]);
  const toUtc = Date.UTC(toParts[0], toParts[1] - 1, toParts[2]);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function toDateSafe(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (typeof value?.toDate === 'function') {
    const d = value.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  }
  if (typeof value === 'object' && typeof value.seconds === 'number') {
    const d = new Date(value.seconds * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function toMillis(value: any): number {
  const d = toDateSafe(value);
  return d ? d.getTime() : 0;
}

function readLocalActiveDays(keySuffix: string): string[] {
  try {
    const raw = localStorage.getItem(`${ACTIVE_DAYS_PREFIX}${keySuffix}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writeLocalActiveDay(keySuffix: string, dateKey: string): string[] {
  const existing = new Set(readLocalActiveDays(keySuffix));
  existing.add(dateKey);
  // Keep last 400 days so storage stays compact
  const sorted = Array.from(existing).sort().slice(-400);
  try {
    localStorage.setItem(`${ACTIVE_DAYS_PREFIX}${keySuffix}`, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota issues
  }
  return sorted;
}

function addLocalDayKeysToDateSet(dayKeys: string[], target: Set<string>) {
  dayKeys.forEach((key) => {
    const parts = key.split('-').map(Number);
    if (parts.length === 3 && !parts.some(Number.isNaN)) {
      const localDate = new Date(parts[0], parts[1] - 1, parts[2]);
      if (!Number.isNaN(localDate.getTime())) {
        target.add(localDate.toDateString());
      }
    }
  });
}

function readLocalStreakState(keySuffix: string): StoredStreakState {
  try {
    const raw = localStorage.getItem(`${STREAK_STATE_PREFIX}${keySuffix}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      const streak =
        typeof parsed?.streak === 'number' && Number.isFinite(parsed.streak) && parsed.streak >= 0
          ? Math.floor(parsed.streak)
          : 0;
      const lastActiveDate =
        typeof parsed?.lastActiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.lastActiveDate)
          ? parsed.lastActiveDate
          : '';
      return { streak, lastActiveDate };
    }
  } catch {
    // Fall through to legacy migration
  }

  // Migrate smoothly from legacy active-days array if present
  const legacyDays = readLocalActiveDays(keySuffix).sort();
  if (legacyDays.length > 0) {
    const dates = new Set<string>();
    addLocalDayKeysToDateSet(legacyDays, dates);
    return {
      streak: calculateStreak(dates),
      lastActiveDate: legacyDays[legacyDays.length - 1],
    };
  }
  return { streak: 0, lastActiveDate: '' };
}

function writeLocalStreakState(keySuffix: string, state: StoredStreakState): void {
  const safeState: StoredStreakState = {
    streak: Number.isFinite(state.streak) && state.streak >= 0 ? Math.floor(state.streak) : 0,
    lastActiveDate: /^\d{4}-\d{2}-\d{2}$/.test(state.lastActiveDate) ? state.lastActiveDate : '',
  };
  try {
    localStorage.setItem(`${STREAK_STATE_PREFIX}${keySuffix}`, JSON.stringify(safeState));
  } catch {
    // Ignore storage quota issues
  }
}

/**
 * Returns the live streak count for a user/guest key without mutating state.
 * Immediately returns 0 if 1 or more full calendar days have been missed.
 * No upper cap — supports thousands or lakhs of consecutive days.
 */
export function getCurrentLocalStreak(keySuffix: string): number {
  const state = readLocalStreakState(keySuffix || 'guest');
  if (!state.lastActiveDate || state.streak <= 0) return 0;
  const diff = diffCalendarDays(state.lastActiveDate, getLocalDateKey());
  if (Number.isNaN(diff) || diff >= 2) {
    return 0;
  }
  return state.streak;
}

// --- Guest Notes Local Storage Fallback ---

export function getGuestNotes(): StudyNote[] {
  try {
    const raw = localStorage.getItem(GUEST_NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch {
    return [];
  }
}

function persistGuestNotes(notes: StudyNote[]) {
  try {
    localStorage.setItem(GUEST_NOTES_KEY, JSON.stringify(notes.slice(0, 100)));
  } catch {
    // Ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('niraj-notes-updated'));
  }
}

export function deleteGuestNote(id: string): void {
  const remaining = getGuestNotes().filter((n) => n.id !== id);
  persistGuestNotes(remaining);
}

export function clearGuestNotes(): void {
  persistGuestNotes([]);
}

export interface SaveStudyNoteInput {
  user: User | null;
  title: string;
  content: string;
  subject: string;
  summary?: string;
  imageUrl?: string;
  tags?: string[];
}

/**
 * Reliably saves a study note to Firestore for signed-in users
 * (validated strictly against firestore.rules) or localStorage for guests.
 */
export async function saveStudyNote(
  input: SaveStudyNoteInput
): Promise<{ savedTo: 'cloud' | 'local'; id: string }> {
  const safeTitle = clampString(
    (input.title || 'Untitled Note').trim() || 'Untitled Note',
    SCHEMA_LIMITS.TITLE_MAX
  );
  const safeContent = clampString(
    (input.content || '').trim() || safeTitle,
    SCHEMA_LIMITS.CONTENT_MAX
  );
  const safeSubject = clampString(
    (input.subject || 'General').trim() || 'General',
    SCHEMA_LIMITS.SUBJECT_MAX
  );
  const safeTags = input.tags ? sanitizeTags(input.tags) : undefined;
  const safeSummary =
    input.summary && input.summary.trim().length > 0
      ? clampString(input.summary.trim(), SCHEMA_LIMITS.SUMMARY_MAX)
      : undefined;
  const safeImageUrl =
    input.imageUrl && input.imageUrl.length <= SCHEMA_LIMITS.IMAGE_URL_MAX
      ? input.imageUrl
      : undefined;

  const currentUser = input.user || auth.currentUser;

  if (currentUser?.uid) {
    const payload: Record<string, unknown> = {
      userId: currentUser.uid,
      title: safeTitle,
      content: safeContent,
      subject: safeSubject,
      createdAt: serverTimestamp(),
    };
    if (safeSummary) payload.summary = safeSummary;
    if (safeImageUrl) payload.imageUrl = safeImageUrl;
    if (safeTags && safeTags.length > 0) payload.tags = safeTags;

    const ref = await addDoc(collection(db, 'notes'), payload);
    recordDailyActivity(currentUser).catch(() => {});
    void logUserActivity({
      category: 'note',
      title: safeTitle,
      prompt: safeSubject,
      response: safeContent,
      meta: `cloud:${ref.id}`,
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('niraj-xp-note-saved'));
    }
    return { savedTo: 'cloud', id: ref.id };
  }

  // Guest mode local persistence
  const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const localNote: StudyNote = {
    id,
    userId: 'guest',
    title: safeTitle,
    content: safeContent,
    subject: safeSubject,
    ...(safeSummary ? { summary: safeSummary } : {}),
    ...(safeImageUrl ? { imageUrl: safeImageUrl } : {}),
    ...(safeTags && safeTags.length > 0 ? { tags: safeTags } : {}),
    createdAt: new Date().toISOString(),
  };
  const existing = getGuestNotes();
  persistGuestNotes([localNote, ...existing]);
  recordDailyActivity(null).catch(() => {});
  void logUserActivity({
    category: 'note',
    title: safeTitle,
    prompt: safeSubject,
    response: safeContent,
    meta: `guest-note:${id}`,
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('niraj-xp-note-saved'));
  }
  return { savedTo: 'local', id };
}

// --- Quiz Results Persistence (Cloud + Guest Fallback) ---

export function getGuestQuizResults(): QuizResult[] {
  try {
    const raw = localStorage.getItem(GUEST_QUIZZES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => toMillis(b.timestamp || b.date) - toMillis(a.timestamp || a.date));
  } catch {
    return [];
  }
}

function persistGuestQuizResults(results: QuizResult[]) {
  try {
    localStorage.setItem(GUEST_QUIZZES_KEY, JSON.stringify(results.slice(0, 100)));
  } catch {
    // Ignore storage quota issues
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('niraj-quiz-updated'));
  }
}

export interface SaveQuizResultInput {
  user: User | null;
  subject: string;
  score: number;
  total: number;
  wrongCount: number;
  timedOutCount?: number;
  timeSpentSec?: number;
  avgTimeSec?: number;
  accuracy: number;
  studentClass?: string;
}

export async function saveQuizResult(
  input: SaveQuizResultInput
): Promise<{ savedTo: 'cloud' | 'local'; id: string }> {
  const safeTotal = Math.min(Math.max(1, Math.floor(input.total)), 500);
  const safeScore = Math.min(Math.max(0, Math.floor(input.score)), safeTotal);
  const safeWrong = Math.min(Math.max(0, Math.floor(input.wrongCount)), safeTotal);
  const safeTimedOut = Math.min(Math.max(0, Math.floor(input.timedOutCount ?? 0)), safeTotal);
  const safeTimeSpent = Math.min(Math.max(0, Math.round(input.timeSpentSec ?? 0)), 36000);
  const safeAvgTime = Math.min(Math.max(0, Number((input.avgTimeSec ?? 0).toFixed(1))), 600);
  const safeAccuracy = Math.min(Math.max(0, Math.round(input.accuracy)), 100);
  const safeSubject = clampString((input.subject || 'General').trim() || 'General', SCHEMA_LIMITS.QUIZ_SUBJECT_MAX);
  const safeClass = clampString((input.studentClass || '').trim(), SCHEMA_LIMITS.CLASS_MAX);

  const currentUser = input.user || auth.currentUser;

  if (currentUser?.uid) {
    const payload: Record<string, unknown> = {
      userId: currentUser.uid,
      subject: safeSubject,
      score: safeScore,
      total: safeTotal,
      wrongCount: safeWrong,
      timedOutCount: safeTimedOut,
      timeSpentSec: safeTimeSpent,
      avgTimeSec: safeAvgTime,
      accuracy: safeAccuracy,
      timestamp: serverTimestamp(),
      class: safeClass,
    };
    const ref = await addDoc(collection(db, 'quizResults'), payload);
    recordDailyActivity(currentUser).catch(() => {});
    void logUserActivity({
      category: 'quiz',
      title: `Quiz: ${safeSubject}`,
      prompt: safeClass ? `${safeSubject} (${safeClass})` : safeSubject,
      response: `Score: ${safeScore}/${safeTotal} (${safeAccuracy}% accuracy, ${safeWrong} wrong)`,
      meta: `${safeTimeSpent}s`,
    });
    return { savedTo: 'cloud', id: ref.id };
  }

  const id = `local-quiz-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const localResult: QuizResult = {
    id,
    userId: 'guest',
    subject: safeSubject,
    score: safeScore,
    total: safeTotal,
    wrongCount: safeWrong,
    timedOutCount: safeTimedOut,
    timeSpentSec: safeTimeSpent,
    avgTimeSec: safeAvgTime,
    accuracy: safeAccuracy,
    class: safeClass,
    date: new Date().toISOString(),
    timestamp: new Date().toISOString(),
  };
  const existing = getGuestQuizResults();
  persistGuestQuizResults([localResult, ...existing]);
  recordDailyActivity(null).catch(() => {});
  void logUserActivity({
    category: 'quiz',
    title: `Quiz: ${safeSubject}`,
    prompt: safeClass ? `${safeSubject} (${safeClass})` : safeSubject,
    response: `Score: ${safeScore}/${safeTotal} (${safeAccuracy}% accuracy, ${safeWrong} wrong)`,
    meta: `${safeTimeSpent}s`,
  });
  return { savedTo: 'local', id };
}

// --- Activity Dates & Daily Streak Engine ---

export async function getCombinedActivityDates(userId: string): Promise<Set<string>> {
  const dates = new Set<string>();

  // Always include locally tracked active days for this user
  addLocalDayKeysToDateSet(readLocalActiveDays(userId || 'guest'), dates);

  if (!auth.currentUser || auth.currentUser.uid !== userId) {
    return dates;
  }

  const collectFromCollection = async (
    colName: 'quizResults' | 'notes' | 'tasks',
    dateFields: string[]
  ) => {
    try {
      const snap = await getDocs(
        query(collection(db, colName), where('userId', '==', userId), limit(200))
      );
      snap.docs.forEach((d) => {
        const data = d.data();
        for (const field of dateFields) {
          const parsed = toDateSafe(data[field]);
          if (parsed) {
            dates.add(parsed.toDateString());
            break;
          }
        }
      });
    } catch (err) {
      console.warn(`Could not read ${colName} activity dates:`, err);
    }
  };

  await Promise.all([
    collectFromCollection('quizResults', ['timestamp', 'date']),
    collectFromCollection('notes', ['createdAt', 'timestamp']),
    collectFromCollection('tasks', ['createdAt', 'timestamp']),
  ]);

  return dates;
}

export function calculateStreak(activeDates: Set<string>): number {
  if (activeDates.size === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let streak = 0;
  const maxSteps = activeDates.size + 2; // Unlimited: scales with any number of active days
  for (let i = 0; i < maxSteps; i++) {
    const expected = new Date(today);
    expected.setDate(today.getDate() - i);
    if (activeDates.has(expected.toDateString())) {
      streak++;
    } else if (i === 0) {
      // If not yet marked today, check if active yesterday so streak isn't prematurely zeroed
      continue;
    } else {
      break;
    }
  }
  return streak;
}

function mergeStreakStates(a: StoredStreakState, b: StoredStreakState): StoredStreakState {
  if (!a.lastActiveDate && !b.lastActiveDate) {
    return { streak: 0, lastActiveDate: '' };
  }
  if (!a.lastActiveDate) return b;
  if (!b.lastActiveDate) return a;
  const diff = diffCalendarDays(a.lastActiveDate, b.lastActiveDate);
  if (Number.isNaN(diff)) return a.streak >= b.streak ? a : b;
  if (diff > 0) return b;
  if (diff < 0) return a;
  return {
    streak: Math.max(a.streak, b.streak),
    lastActiveDate: a.lastActiveDate,
  };
}

/**
 * Checks the user's current streak status on app load WITHOUT incrementing it.
 * - If 1 or more full days were missed (diff >= 2), the streak breaks and resets to 0.
 * - If active today or yesterday, preserves the full unlimited streak count.
 */
export async function syncStreakStatus(
  user: User | null
): Promise<{ streak: number; dates: Set<string>; broken: boolean }> {
  const activeUser = user || auth.currentUser;
  const uid = activeUser?.uid;
  const keySuffix = uid || 'guest';
  const todayKey = getLocalDateKey();

  const localDays = readLocalActiveDays(keySuffix);
  const dates = uid ? await getCombinedActivityDates(uid) : new Set<string>();
  addLocalDayKeysToDateSet(localDays, dates);

  let baseState = readLocalStreakState(keySuffix);
  let cloudSnapData: Record<string, any> | null = null;
  let userRef: ReturnType<typeof doc> | null = null;

  if (uid && activeUser?.email && EMAIL_REGEX.test(activeUser.email)) {
    try {
      userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        cloudSnapData = snap.data();
        const cloudStreak =
          typeof cloudSnapData.streak === 'number' && cloudSnapData.streak >= 0
            ? Math.floor(cloudSnapData.streak)
            : 0;
        const explicitStreakDate =
          typeof cloudSnapData.streakDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cloudSnapData.streakDate)
            ? cloudSnapData.streakDate
            : '';
        const cloudLastDate = explicitStreakDate ? null : toDateSafe(cloudSnapData.lastActive);
        const cloudKey = explicitStreakDate || (cloudLastDate ? getLocalDateKey(cloudLastDate) : '');
        if (cloudKey) {
          addLocalDayKeysToDateSet([cloudKey], dates);
          baseState = mergeStreakStates(baseState, {
            streak: cloudStreak,
            lastActiveDate: cloudKey,
          });
        }
      }
    } catch (err) {
      console.warn('Could not read cloud streak status:', err);
    }
  }

  let effectiveStreak = 0;
  let broken = false;

  if (baseState.lastActiveDate && baseState.streak > 0) {
    const diff = diffCalendarDays(baseState.lastActiveDate, todayKey);
    if (!Number.isNaN(diff) && diff <= 1) {
      effectiveStreak = baseState.streak;
    } else if (!Number.isNaN(diff) && diff >= 2) {
      // Missed at least one full day -> break streak and reset to 0!
      effectiveStreak = 0;
      broken = true;
    }
  }

  // Persist reset to 0 locally and in Firestore if streak broke
  writeLocalStreakState(keySuffix, {
    streak: effectiveStreak,
    lastActiveDate: broken ? '' : baseState.lastActiveDate,
  });

  if (
    broken &&
    userRef &&
    cloudSnapData &&
    cloudSnapData.streak !== 0 &&
    cloudSnapData.uid === uid &&
    typeof cloudSnapData.email === 'string' &&
    EMAIL_REGEX.test(cloudSnapData.email)
  ) {
    try {
      await updateDoc(userRef, {
        streak: 0,
      });
    } catch (err) {
      console.warn('Could not persist broken streak reset to Firestore:', err);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('niraj-streak-updated', { detail: { streak: effectiveStreak, broken } })
    );
  }

  return { streak: effectiveStreak, dates, broken };
}

/**
 * Marks today as an active study day and increments the unlimited daily streak.
 * - If active yesterday: streak = previous + 1 (unlimited: 1,000, 1,00,000+ days).
 * - If already active today: keeps current streak (or sets to 1 if previously 0).
 * - If 1 or more full days were missed: resets from 0 and starts fresh at 1 for today.
 */
export async function recordDailyActivity(
  user: User | null,
  totalPoints?: number
): Promise<{ streak: number; dates: Set<string> }> {
  const activeUser = user || auth.currentUser;
  const uid = activeUser?.uid;
  const keySuffix = uid || 'guest';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = getLocalDateKey(today);

  // Read previous streak BEFORE writing today into local active days
  let prevState = readLocalStreakState(keySuffix);

  // Mark today in local active-days history (for 30-day chart)
  const localDays = writeLocalActiveDay(keySuffix, todayKey);
  const dates = uid ? await getCombinedActivityDates(uid) : new Set<string>();
  addLocalDayKeysToDateSet(localDays, dates);
  dates.add(today.toDateString());

  let cloudSnapExists = false;
  let cloudData: Record<string, any> | null = null;
  let userRef: ReturnType<typeof doc> | null = null;

  if (uid && activeUser?.email && EMAIL_REGEX.test(activeUser.email)) {
    try {
      userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        cloudSnapExists = true;
        cloudData = snap.data();
        const cloudStreak =
          typeof cloudData.streak === 'number' && cloudData.streak >= 0
            ? Math.floor(cloudData.streak)
            : 0;
        const explicitStreakDate =
          typeof cloudData.streakDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cloudData.streakDate)
            ? cloudData.streakDate
            : '';
        const cloudLastDate = explicitStreakDate ? null : toDateSafe(cloudData.lastActive);
        const cloudKey = explicitStreakDate || (cloudLastDate ? getLocalDateKey(cloudLastDate) : '');
        if (cloudKey) {
          addLocalDayKeysToDateSet([cloudKey], dates);
          prevState = mergeStreakStates(prevState, {
            streak: cloudStreak,
            lastActiveDate: cloudKey,
          });
        }
      }
    } catch (err) {
      console.warn('Could not read user streak doc:', err);
    }
  }

  // Exact consecutive-day streak transition (unlimited upper bound!)
  let computedStreak = 1;
  if (prevState.lastActiveDate) {
    const diff = diffCalendarDays(prevState.lastActiveDate, todayKey);
    if (diff <= 0) {
      // Already active today — preserve unlimited count (or start at 1 if it was 0)
      computedStreak = prevState.streak > 0 ? prevState.streak : 1;
    } else if (diff === 1) {
      // Used yesterday -> consecutive day! Unlimited increment (no cap!)
      computedStreak = prevState.streak + 1;
    } else {
      // Missed 1 or more full days -> streak broke to 0 and restarts cleanly at 1 for today's activity
      computedStreak = 1;
    }
  } else {
    computedStreak = 1;
  }

  // Persist compact unlimited streak state locally
  writeLocalStreakState(keySuffix, {
    streak: computedStreak,
    lastActiveDate: todayKey,
  });

  // Sync with Firestore /users/{uid} so unlimited daily streak persists across devices
  if (uid && userRef && activeUser?.email && EMAIL_REGEX.test(activeUser.email)) {
    try {
      if (cloudSnapExists && cloudData) {
        const storedStreakDate =
          typeof cloudData.streakDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cloudData.streakDate)
            ? cloudData.streakDate
            : '';
        const shouldUpdate =
          storedStreakDate !== todayKey ||
          cloudData.streak !== computedStreak ||
          (typeof totalPoints === 'number' && cloudData.totalPoints !== Math.floor(totalPoints));

        if (
          shouldUpdate &&
          cloudData.uid === uid &&
          typeof cloudData.email === 'string' &&
          EMAIL_REGEX.test(cloudData.email)
        ) {
          const updatePayload: Record<string, unknown> = {
            streak: computedStreak,
            streakDate: todayKey,
            lastActive: serverTimestamp(),
          };
          if (typeof totalPoints === 'number' && totalPoints >= 0) {
            const existingCloudPoints = Math.max(0, Math.floor(Number(cloudData.totalPoints) || 0));
            updatePayload.totalPoints = Math.max(existingCloudPoints, Math.floor(totalPoints));
          }
          if (activeUser.displayName) {
            updatePayload.displayName = clampString(activeUser.displayName, 100);
          }
          if (activeUser.photoURL && activeUser.photoURL.length <= 1000) {
            updatePayload.photoURL = activeUser.photoURL;
          }
          await updateDoc(userRef, updatePayload);
        }
      } else if (!cloudSnapExists) {
        const joinedIso =
          activeUser.metadata?.creationTime &&
          Number.isFinite(Date.parse(activeUser.metadata.creationTime))
            ? new Date(activeUser.metadata.creationTime).toISOString()
            : new Date().toISOString();
        const createPayload: Record<string, unknown> = {
          uid,
          email: activeUser.email,
          streak: computedStreak,
          streakDate: todayKey,
          totalPoints:
            typeof totalPoints === 'number'
              ? Math.max(0, Math.floor(totalPoints))
              : 0,
          level: 'free',
          joinedAt: joinedIso,
          lastActive: serverTimestamp(),
        };
        if (activeUser.displayName) {
          createPayload.displayName = clampString(activeUser.displayName, 100);
        }
        if (activeUser.photoURL && activeUser.photoURL.length <= 1000) {
          createPayload.photoURL = activeUser.photoURL;
        }
        await setDoc(userRef, createPayload);
      }
    } catch (err) {
      console.warn('User profile streak sync skipped:', err);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('niraj-streak-updated', { detail: { streak: computedStreak, broken: false } })
    );
    window.dispatchEvent(new Event('niraj-xp-streak-active'));
  }

  return { streak: computedStreak, dates };
}

export async function getRecentActivity(userId: string): Promise<StudyActivity[]> {
  const activities: StudyActivity[] = [];
  if (!auth.currentUser || auth.currentUser.uid !== userId) {
    return activities;
  }

  try {
    const nt = await getDocs(
      query(collection(db, 'notes'), where('userId', '==', userId), limit(50))
    );
    nt.docs.forEach((d) => {
      const data = d.data();
      const date = toDateSafe(data.createdAt) || new Date();
      activities.push({
        id: d.id,
        type: 'note',
        title: data.title || 'New Note',
        date,
        details: data.subject,
      });
    });
  } catch (err) {
    console.warn('Failed to fetch recent notes activity:', err);
  }

  try {
    const qz = await getDocs(
      query(collection(db, 'quizResults'), where('userId', '==', userId), limit(50))
    );
    qz.docs.forEach((d) => {
      const data = d.data();
      const date = toDateSafe(data.timestamp) || toDateSafe(data.date) || new Date();
      activities.push({
        id: d.id,
        type: 'quiz',
        title: `Quiz: ${data.subject}`,
        date,
        details: `${data.score}/${data.total} Correct`,
      });
    });
  } catch (err) {
    console.warn('Failed to fetch recent quiz activity:', err);
  }

  return activities.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 10);
}
