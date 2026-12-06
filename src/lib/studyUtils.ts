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
import type { StudyNote } from '../types';

export interface StudyActivity {
  id: string;
  type: 'note' | 'quiz' | 'task' | 'translation' | 'summary' | 'visual';
  title: string;
  date: Date;
  details?: string;
}

const ACTIVE_DAYS_PREFIX = 'niraj_study_days_';
const GUEST_NOTES_KEY = 'niraj_guest_notes_v1';
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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
  for (let i = 0; i < 365; i++) {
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

/**
 * Marks today as an active study day locally and syncs daily streak to Firestore /users/{uid}.
 */
export async function recordDailyActivity(
  user: User | null,
  totalPoints?: number
): Promise<{ streak: number; dates: Set<string> }> {
  const activeUser = user || auth.currentUser;
  const uid = activeUser?.uid;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = getLocalDateKey(today);

  // 1. Mark today in local storage immediately
  const localDays = writeLocalActiveDay(uid || 'guest', todayKey);

  // 2. Collect combined activity dates (local + notes/quizzes/tasks)
  const dates = uid
    ? await getCombinedActivityDates(uid)
    : new Set<string>();
  addLocalDayKeysToDateSet(localDays, dates);
  dates.add(today.toDateString());

  let computedStreak = Math.max(calculateStreak(dates), 1);

  // 3. Sync with Firestore /users/{uid} so daily streak persists across devices
  if (uid && activeUser?.email && EMAIL_REGEX.test(activeUser.email)) {
    try {
      const userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);

      if (snap.exists()) {
        const data = snap.data();
        const prevStreak = typeof data.streak === 'number' && data.streak >= 0 ? Math.floor(data.streak) : 0;
        const lastActiveDate = toDateSafe(data.lastActive);
        let profileStreak = 1;

        if (lastActiveDate) {
          const lastMidnight = new Date(lastActiveDate);
          lastMidnight.setHours(0, 0, 0, 0);
          const diffDays = Math.round((today.getTime() - lastMidnight.getTime()) / 86400000);

          if (diffDays <= 0) {
            profileStreak = Math.max(prevStreak, 1);
          } else if (diffDays === 1) {
            profileStreak = Math.max(prevStreak, 1) + 1;
          } else {
            profileStreak = 1;
          }
          dates.add(lastMidnight.toDateString());
        }

        computedStreak = Math.max(computedStreak, profileStreak, 1);

        const lastKey = lastActiveDate ? getLocalDateKey(lastActiveDate) : '';
        const shouldUpdate =
          lastKey !== todayKey ||
          prevStreak !== computedStreak ||
          (typeof totalPoints === 'number' && data.totalPoints !== Math.floor(totalPoints));

        // Only update if existing doc conforms to owner uid/email rule
        if (shouldUpdate && data.uid === uid && typeof data.email === 'string' && EMAIL_REGEX.test(data.email)) {
          const updatePayload: Record<string, unknown> = {
            streak: Math.min(computedStreak, 100000),
            lastActive: serverTimestamp(),
          };
          if (typeof totalPoints === 'number' && totalPoints >= 0) {
            updatePayload.totalPoints = Math.min(Math.floor(totalPoints), 10000000);
          }
          if (activeUser.displayName) {
            updatePayload.displayName = clampString(activeUser.displayName, 100);
          }
          if (activeUser.photoURL && activeUser.photoURL.length <= 1000) {
            updatePayload.photoURL = activeUser.photoURL;
          }
          await updateDoc(userRef, updatePayload);
        }
      } else {
        const createPayload: Record<string, unknown> = {
          uid,
          email: activeUser.email,
          streak: Math.min(computedStreak, 100000),
          totalPoints: typeof totalPoints === 'number' ? Math.min(Math.max(0, Math.floor(totalPoints)), 10000000) : 1250,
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
      new CustomEvent('niraj-streak-updated', { detail: { streak: computedStreak } })
    );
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
