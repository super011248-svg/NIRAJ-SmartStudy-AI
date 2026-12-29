import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../firebase';

export type WeakTopicStatus = 'needs_review' | 'improving' | 'mastered';

export interface MissedQuestionSnapshot {
  question: string;
  studentAnswer?: string;
  correctAnswer: string;
  explanation?: string;
  missedAt: number;
}

export interface WeakTopicRecord {
  id: string;
  subject: string;
  topic: string;
  missCount: number;
  attemptCount: number;
  accuracyPct: number;
  status: WeakTopicStatus;
  lastMissedAt: number;
  lastCoachedAt?: number;
  recentMissed: MissedQuestionSnapshot[];
}

const STORAGE_PREFIX = 'niraj_weak_topics_v1__';
export const WEAK_TOPICS_UPDATED_EVENT = 'niraj-weak-topics-updated';

function normalizeTopicKey(subject: string, topic: string): string {
  return `${subject || 'General'}__${topic || 'Core Concept'}`
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 72) || 'general_core';
}

function getStorageKey(uid?: string | null): string {
  return `${STORAGE_PREFIX}${uid || 'guest'}`;
}

function computeStatus(accuracyPct: number, missCount: number): WeakTopicStatus {
  if (accuracyPct >= 80 && missCount <= 2) return 'mastered';
  if (accuracyPct >= 55) return 'improving';
  return 'needs_review';
}

export function loadWeakTopicsLocal(uid?: string | null): WeakTopicRecord[] {
  try {
    const raw = localStorage.getItem(getStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.id === 'string' && typeof x.topic === 'string')
      .sort((a, b) => a.accuracyPct - b.accuracyPct || b.missCount - a.missCount);
  } catch {
    return [];
  }
}

function saveWeakTopicsLocal(uid: string | null | undefined, items: WeakTopicRecord[]): void {
  try {
    localStorage.setItem(getStorageKey(uid), JSON.stringify(items.slice(0, 60)));
  } catch {
    // ignore quota
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WEAK_TOPICS_UPDATED_EVENT));
  }
}

export async function syncWeakTopicsFromCloud(user: User | null | undefined): Promise<WeakTopicRecord[]> {
  const local = loadWeakTopicsLocal(user?.uid);
  if (!user?.uid || !user.emailVerified) return local;
  try {
    const q = query(collection(db, 'userWeakTopics'), where('userId', '==', user.uid), limit(50));
    const snap = await getDocs(q);
    const map = new Map<string, WeakTopicRecord>();
    for (const item of local) map.set(item.id, item);
    snap.docs.forEach((d) => {
      const data = d.data() as Record<string, any>;
      const recId = String(data.topicKey || d.id);
      const existing = map.get(recId);
      const lastMissedAt = Number(data.lastMissedAt) || Date.now();
      if (!existing || lastMissedAt >= existing.lastMissedAt) {
        map.set(recId, {
          id: recId,
          subject: String(data.subject || 'General'),
          topic: String(data.topic || 'Concept'),
          missCount: Math.max(0, Number(data.missCount) || 0),
          attemptCount: Math.max(1, Number(data.attemptCount) || 1),
          accuracyPct: Math.min(100, Math.max(0, Number(data.accuracyPct) || 0)),
          status:
            data.status === 'mastered' || data.status === 'improving'
              ? data.status
              : 'needs_review',
          lastMissedAt,
          lastCoachedAt: data.lastCoachedAt ? Number(data.lastCoachedAt) : undefined,
          recentMissed: Array.isArray(data.recentMissed) ? data.recentMissed.slice(0, 5) : [],
        });
      }
    });
    const merged = Array.from(map.values()).sort(
      (a, b) => a.accuracyPct - b.accuracyPct || b.missCount - a.missCount
    );
    saveWeakTopicsLocal(user.uid, merged);
    return merged;
  } catch {
    return local;
  }
}

async function persistWeakTopicCloud(user: User | null | undefined, record: WeakTopicRecord): Promise<void> {
  if (!user?.uid || !user.emailVerified) return;
  try {
    const safeDocId = `${user.uid}_${record.id}`.slice(0, 120);
    await setDoc(
      doc(db, 'userWeakTopics', safeDocId),
      {
        userId: user.uid,
        topicKey: record.id,
        subject: record.subject.slice(0, 80),
        topic: record.topic.slice(0, 120),
        missCount: record.missCount,
        attemptCount: record.attemptCount,
        accuracyPct: record.accuracyPct,
        status: record.status,
        lastMissedAt: record.lastMissedAt,
        lastCoachedAt: record.lastCoachedAt || 0,
        recentMissed: record.recentMissed.slice(0, 5).map((m) => ({
          question: m.question.slice(0, 260),
          studentAnswer: (m.studentAnswer || '').slice(0, 140),
          correctAnswer: m.correctAnswer.slice(0, 180),
          explanation: (m.explanation || '').slice(0, 260),
          missedAt: m.missedAt,
        })),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // non-blocking offline-first fallback
  }
}

export function recordQuizWeakTopics(params: {
  user?: User | null;
  subject: string;
  topic: string;
  totalQuestions: number;
  correctCount: number;
  missed: Array<{ question: string; studentAnswer?: string; correctAnswer: string; explanation?: string }>;
}): WeakTopicRecord[] {
  const uid = params.user?.uid;
  const list = loadWeakTopicsLocal(uid);
  const key = normalizeTopicKey(params.subject, params.topic);
  const now = Date.now();
  const existing = list.find((item) => item.id === key);

  const newAttempts = Math.max(1, params.totalQuestions);
  const newMisses = params.missed.length;
  const attemptCount = (existing?.attemptCount || 0) + newAttempts;
  const missCount = (existing?.missCount || 0) + newMisses;
  const correctTotal = Math.max(0, attemptCount - missCount);
  const accuracyPct = Math.min(100, Math.round((correctTotal / attemptCount) * 100));

  const mergedMissed: MissedQuestionSnapshot[] = [
    ...params.missed.map((m) => ({
      question: m.question,
      studentAnswer: m.studentAnswer,
      correctAnswer: m.correctAnswer,
      explanation: m.explanation,
      missedAt: now,
    })),
    ...(existing?.recentMissed || []),
  ].slice(0, 6);

  const updated: WeakTopicRecord = {
    id: key,
    subject: params.subject.trim() || 'General',
    topic: params.topic.trim() || params.subject.trim() || 'Core Concept',
    missCount,
    attemptCount,
    accuracyPct,
    status: computeStatus(accuracyPct, newMisses),
    lastMissedAt: newMisses > 0 ? now : existing?.lastMissedAt || now,
    lastCoachedAt: existing?.lastCoachedAt,
    recentMissed: mergedMissed,
  };

  const next = [updated, ...list.filter((x) => x.id !== key)].sort(
    (a, b) => a.accuracyPct - b.accuracyPct || b.missCount - a.missCount
  );
  saveWeakTopicsLocal(uid, next);
  void persistWeakTopicCloud(params.user, updated);
  return next;
}

export function recordRetryOutcome(params: {
  user?: User | null;
  topicId: string;
  totalQuestions: number;
  correctCount: number;
}): WeakTopicRecord[] {
  const uid = params.user?.uid;
  const list = loadWeakTopicsLocal(uid);
  const existing = list.find((x) => x.id === params.topicId);
  if (!existing) return list;
  const now = Date.now();
  const retryPct = Math.round((params.correctCount / Math.max(1, params.totalQuestions)) * 100);
  const blendedAccuracy = Math.min(100, Math.round(existing.accuracyPct * 0.4 + retryPct * 0.6));
  const status: WeakTopicStatus =
    retryPct >= 75 ? 'mastered' : retryPct >= 50 ? 'improving' : 'needs_review';

  const updated: WeakTopicRecord = {
    ...existing,
    attemptCount: existing.attemptCount + params.totalQuestions,
    missCount: existing.missCount + Math.max(0, params.totalQuestions - params.correctCount),
    accuracyPct: blendedAccuracy,
    status,
    lastCoachedAt: now,
  };
  const next = list.map((x) => (x.id === params.topicId ? updated : x)).sort(
    (a, b) => a.accuracyPct - b.accuracyPct || b.missCount - a.missCount
  );
  saveWeakTopicsLocal(uid, next);
  void persistWeakTopicCloud(params.user, updated);
  return next;
}
