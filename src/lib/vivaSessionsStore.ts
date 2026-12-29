import { addDoc, collection, getDocs, limit, query, serverTimestamp, where } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type { VivaRubricScorecard } from './studyFeaturesApi';

export interface VivaSessionRecord {
  id: string;
  mode: 'viva' | 'interview' | 'speaking';
  topic: string;
  difficulty: string;
  language: string;
  durationSec: number;
  turnCount: number;
  scorecard: VivaRubricScorecard;
  createdAtMs: number;
}

const STORAGE_PREFIX = 'niraj_viva_sessions_v1__';

function getKey(uid?: string | null): string {
  return `${STORAGE_PREFIX}${uid || 'guest'}`;
}

export function loadVivaSessionsLocal(uid?: string | null): VivaSessionRecord[] {
  try {
    const raw = localStorage.getItem(getKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)).slice(0, 20)
      : [];
  } catch {
    return [];
  }
}

export async function saveVivaSession(
  user: User | null | undefined,
  record: Omit<VivaSessionRecord, 'id' | 'createdAtMs'>
): Promise<VivaSessionRecord> {
  const now = Date.now();
  const entry: VivaSessionRecord = {
    ...record,
    id: `viva_${now}_${Math.random().toString(36).slice(2, 6)}`,
    createdAtMs: now,
  };
  const next = [entry, ...loadVivaSessionsLocal(user?.uid)].slice(0, 20);
  try {
    localStorage.setItem(getKey(user?.uid), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }

  if (user?.uid && user.emailVerified) {
    try {
      await addDoc(collection(db, 'vivaSessions'), {
        userId: user.uid,
        mode: record.mode,
        topic: record.topic.slice(0, 120),
        difficulty: record.difficulty.slice(0, 20),
        language: record.language.slice(0, 40),
        durationSec: Math.max(0, Math.round(record.durationSec)),
        turnCount: Math.max(0, Math.round(record.turnCount)),
        overallScore: record.scorecard.overallScore,
        levelLabel: record.scorecard.levelLabel,
        weakTopics: record.scorecard.weakTopics.slice(0, 3),
        recapScript: record.scorecard.recapScript.slice(0, 500),
        createdAt: serverTimestamp(),
      });
    } catch {
      // non-blocking
    }
  }
  return entry;
}

export async function syncVivaSessionsFromCloud(user: User | null | undefined): Promise<VivaSessionRecord[]> {
  const local = loadVivaSessionsLocal(user?.uid);
  if (!user?.uid || !user.emailVerified) return local;
  try {
    const q = query(collection(db, 'vivaSessions'), where('userId', '==', user.uid), limit(15));
    const snap = await getDocs(q);
    if (snap.empty) return local;
    const remote: VivaSessionRecord[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, any>;
      const score = Number(data.overallScore) || 70;
      const lvl =
        data.levelLabel === 'Strong' || data.levelLabel === 'Needs Practice'
          ? data.levelLabel
          : 'Developing';
      return {
        id: d.id,
        mode: data.mode === 'interview' || data.mode === 'speaking' ? data.mode : 'viva',
        topic: String(data.topic || 'Viva Practice'),
        difficulty: String(data.difficulty || 'medium'),
        language: String(data.language || 'English'),
        durationSec: Number(data.durationSec) || 0,
        turnCount: Number(data.turnCount) || 0,
        scorecard: {
          overallScore: score,
          levelLabel: lvl,
          criteria: [],
          strengths: [],
          improvements: [],
          weakTopics: Array.isArray(data.weakTopics) ? data.weakTopics : [],
          recapScript: String(data.recapScript || ''),
        },
        createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
      };
    });
    const mergedMap = new Map<string, VivaSessionRecord>();
    for (const r of remote) mergedMap.set(r.id, r);
    for (const l of local) {
      if (!mergedMap.has(l.id)) mergedMap.set(l.id, l);
    }
    const merged = Array.from(mergedMap.values())
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(0, 20);
    localStorage.setItem(getKey(user.uid), JSON.stringify(merged));
    return merged;
  } catch {
    return local;
  }
}
