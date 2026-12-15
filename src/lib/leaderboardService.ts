import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, clampString } from '../firebase';
import { getStudyBadgeProgress } from './studyBadges';

export interface XpLeaderboardEntry {
  entryId: string;
  displayName: string;
  accountType: 'google' | 'guest';
  studyXp: number;
  level: number;
  levelTitle: string;
  badgeName: string;
  streak: number;
  photoURL?: string;
  updatedAtMs: number;
}

export interface RankTierInfo {
  rank: number;
  title: string;
  shortLabel: string;
  tierKey: 'rank1' | 'rank2' | 'rank3' | 'top5' | 'top10' | 'top25' | 'top50' | 'top100' | 'unranked';
  badgeClass: string;
  rowAccentClass: string;
}

export function getRankTierInfo(rank: number): RankTierInfo {
  if (rank === 1) {
    return {
      rank,
      title: 'Supreme Champion · #1 Leader',
      shortLabel: '#1 Leader',
      tierKey: 'rank1',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/50',
      rowAccentClass: 'border-amber-300/80 dark:border-amber-600/60 bg-amber-50/70 dark:bg-amber-950/25',
    };
  }
  if (rank === 2) {
    return {
      rank,
      title: 'Grand Runner-Up · Top 2',
      shortLabel: 'Top 2',
      tierKey: 'rank2',
      badgeClass: 'bg-slate-400/15 text-slate-700 dark:text-slate-200 border-slate-400/50',
      rowAccentClass: 'border-slate-300 dark:border-slate-600 bg-slate-50/80 dark:bg-slate-900/40',
    };
  }
  if (rank === 3) {
    return {
      rank,
      title: 'Elite Podium · Top 3',
      shortLabel: 'Top 3',
      tierKey: 'rank3',
      badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-400/50',
      rowAccentClass: 'border-orange-300/80 dark:border-orange-700/60 bg-orange-50/60 dark:bg-orange-950/20',
    };
  }
  if (rank >= 4 && rank <= 5) {
    return {
      rank,
      title: 'Top 5 Legend',
      shortLabel: 'Top 5',
      tierKey: 'top5',
      badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-400/50',
      rowAccentClass: 'border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/50 dark:bg-indigo-950/20',
    };
  }
  if (rank >= 6 && rank <= 10) {
    return {
      rank,
      title: 'Top 10 Scholar',
      shortLabel: 'Top 10',
      tierKey: 'top10',
      badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-400/40',
      rowAccentClass: 'border-blue-100 dark:border-blue-900/50 bg-white dark:bg-[#191d26]',
    };
  }
  if (rank >= 11 && rank <= 25) {
    return {
      rank,
      title: 'Top 25 Achiever',
      shortLabel: 'Top 25',
      tierKey: 'top25',
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/40',
      rowAccentClass: 'border-gray-100 dark:border-gray-800 bg-white dark:bg-[#191d26]',
    };
  }
  if (rank >= 26 && rank <= 50) {
    return {
      rank,
      title: 'Top 50 Contender',
      shortLabel: 'Top 50',
      tierKey: 'top50',
      badgeClass: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-400/40',
      rowAccentClass: 'border-gray-100 dark:border-gray-800 bg-white dark:bg-[#191d26]',
    };
  }
  if (rank >= 51 && rank <= 100) {
    return {
      rank,
      title: 'Top 100 Rising Star',
      shortLabel: 'Top 100',
      tierKey: 'top100',
      badgeClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700',
      rowAccentClass: 'border-gray-100 dark:border-gray-800 bg-white dark:bg-[#191d26]',
    };
  }
  return {
    rank,
    title: 'Active Learner',
    shortLabel: 'Learner',
    tierKey: 'unranked',
    badgeClass: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700',
    rowAccentClass: 'border-gray-100 dark:border-gray-800 bg-white dark:bg-[#191d26]',
  };
}

const LEADERBOARD_SYNCED_KEY = 'niraj_leaderboard_doc_synced_v1';

export async function syncUserToLeaderboard(params: {
  entryId: string;
  displayName: string;
  accountType: 'google' | 'guest';
  studyXp: number;
  streak: number;
  photoURL?: string | null;
}): Promise<void> {
  const safeEntryId = params.entryId.trim();
  if (!safeEntryId || safeEntryId.length > 128) return;

  const safeXp = Math.max(0, Math.floor(Number.isFinite(params.studyXp) ? params.studyXp : 0));
  const safeStreak = Math.min(100_000, Math.max(0, Math.floor(params.streak || 0)));
  const safeName = clampString(params.displayName?.trim() || 'Student', 80) || 'Student';
  const { currentBadge } = getStudyBadgeProgress(safeXp);

  const ref = doc(db, 'xpLeaderboard', safeEntryId);

  const baseFields: Record<string, unknown> = {
    displayName: safeName,
    studyXp: safeXp,
    level: currentBadge.level,
    levelTitle: clampString(currentBadge.title, 80),
    badgeName: clampString(currentBadge.badgeName, 100),
    streak: safeStreak,
    public: true,
    updatedAt: serverTimestamp(),
  };

  if (
    params.accountType === 'google' &&
    typeof params.photoURL === 'string' &&
    params.photoURL.length > 0 &&
    params.photoURL.length <= 1000
  ) {
    baseFields.photoURL = params.photoURL;
  }

  const createPayload: Record<string, unknown> = {
    entryId: safeEntryId,
    accountType: params.accountType,
    ...baseFields,
  };

  const alreadySynced = (() => {
    try {
      return localStorage.getItem(LEADERBOARD_SYNCED_KEY) === safeEntryId;
    } catch {
      return false;
    }
  })();

  const markSynced = () => {
    try {
      localStorage.setItem(LEADERBOARD_SYNCED_KEY, safeEntryId);
    } catch {
      // Ignore storage errors
    }
  };

  try {
    if (alreadySynced) {
      await updateDoc(ref, baseFields);
    } else {
      await setDoc(ref, createPayload);
      markSynced();
    }
  } catch {
    try {
      if (alreadySynced) {
        await setDoc(ref, createPayload);
        markSynced();
      } else {
        await updateDoc(ref, baseFields);
        markSynced();
      }
    } catch {
      // Non-blocking background leaderboard sync
    }
  }

  // Mirror Study XP into the server-side Weekly / Monthly / Overall Leaderboard Engine
  try {
    fetch('/api/leaderboard/xp-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: safeEntryId,
        displayName: safeName,
        photoURL: params.photoURL || undefined,
        lifetimeXp: safeXp,
        streakDays: safeStreak,
      }),
    }).catch(() => {});
  } catch {
    // Non-blocking
  }
}

export async function backfillAllUsersToLeaderboardAdmin(): Promise<number> {
  try {
    const [usersRes, guestsRes, existingRes] = await Promise.allSettled([
      getDocs(query(collection(db, 'users'), limit(300))),
      getDocs(query(collection(db, 'guestSessions'), limit(300))),
      getDocs(query(collection(db, 'xpLeaderboard'), limit(500))),
    ]);

    const existingMap = new Map<string, { studyXp: number; displayName: string }>();
    if (existingRes.status === 'fulfilled') {
      existingRes.value.docs.forEach((d) => {
        const data = d.data();
        existingMap.set(d.id, {
          studyXp: Math.max(0, Math.floor(Number(data.studyXp) || 0)),
          displayName: String(data.displayName || ''),
        });
      });
    }

    const tasks: Array<Promise<void>> = [];

    if (usersRes.status === 'fulfilled') {
      usersRes.value.docs.forEach((d) => {
        const data = d.data();
        const entryId = d.id;
        const studyXp = Math.max(0, Math.floor(Number(data.studyXp) || 0));
        const rawName =
          typeof data.displayName === 'string' && data.displayName.trim()
            ? data.displayName.trim()
            : typeof data.email === 'string' && data.email.includes('@')
              ? data.email.split('@')[0]
              : 'Student';
        const safeName = clampString(rawName, 80) || 'Student';
        const streak = Math.max(0, Math.floor(Number(data.streak) || 0));
        const photoURL =
          typeof data.photoURL === 'string' && data.photoURL.length > 0 && data.photoURL.length <= 1000
            ? data.photoURL
            : undefined;

        const prev = existingMap.get(entryId);
        if (prev && prev.studyXp >= studyXp && prev.displayName === safeName) {
          return;
        }

        const finalXp = Math.max(studyXp, prev?.studyXp || 0);
        const { currentBadge } = getStudyBadgeProgress(finalXp);
        const ref = doc(db, 'xpLeaderboard', entryId);

        const baseFields: Record<string, unknown> = {
          displayName: safeName,
          studyXp: finalXp,
          level: currentBadge.level,
          levelTitle: clampString(currentBadge.title, 80),
          badgeName: clampString(currentBadge.badgeName, 100),
          streak,
          public: true,
          updatedAt: serverTimestamp(),
        };
        if (photoURL) baseFields.photoURL = photoURL;

        tasks.push(
          (prev
            ? updateDoc(ref, baseFields)
            : setDoc(ref, { entryId, accountType: 'google', ...baseFields })
          ).catch(() => {})
        );
      });
    }

    if (guestsRes.status === 'fulfilled') {
      guestsRes.value.docs.forEach((d) => {
        const data = d.data();
        const entryId = String(data.guestId || d.id);
        if (!entryId.startsWith('guest_')) return;
        const studyXp = Math.max(0, Math.floor(Number(data.studyXp) || 0));
        const safeName =
          clampString(
            typeof data.displayName === 'string' && data.displayName.trim()
              ? data.displayName.trim()
              : 'Guest Learner',
            80
          ) || 'Guest Learner';
        const streak = Math.max(0, Math.floor(Number(data.streak) || 0));

        const prev = existingMap.get(entryId);
        if (prev && prev.studyXp >= studyXp && prev.displayName === safeName) {
          return;
        }

        const finalXp = Math.max(studyXp, prev?.studyXp || 0);
        const { currentBadge } = getStudyBadgeProgress(finalXp);
        const ref = doc(db, 'xpLeaderboard', entryId);

        const baseFields: Record<string, unknown> = {
          displayName: safeName,
          studyXp: finalXp,
          level: currentBadge.level,
          levelTitle: clampString(currentBadge.title, 80),
          badgeName: clampString(currentBadge.badgeName, 100),
          streak,
          public: true,
          updatedAt: serverTimestamp(),
        };

        tasks.push(
          (prev
            ? updateDoc(ref, baseFields)
            : setDoc(ref, { entryId, accountType: 'guest', ...baseFields })
          ).catch(() => {})
        );
      });
    }

    if (tasks.length > 0) {
      await Promise.allSettled(tasks.slice(0, 120));
    }
    return tasks.length;
  } catch {
    return 0;
  }
}

export async function fetchTop100Leaderboard(): Promise<{
  entries: XpLeaderboardEntry[];
  totalRanked: number;
}> {
  const q = query(
    collection(db, 'xpLeaderboard'),
    where('public', '==', true),
    limit(500)
  );
  const snap = await getDocs(q);
  const all: XpLeaderboardEntry[] = snap.docs.map((d) => {
    const data = d.data();
    const updatedAtMs =
      typeof data.updatedAt?.toDate === 'function'
        ? data.updatedAt.toDate().getTime()
        : typeof data.updatedAt?.seconds === 'number'
          ? data.updatedAt.seconds * 1000
          : 0;
    const studyXp = Math.max(0, Math.floor(Number(data.studyXp) || 0));
    const badgeFallback = getStudyBadgeProgress(studyXp).currentBadge;
    return {
      entryId: String(data.entryId || d.id),
      displayName: String(data.displayName || 'Student'),
      accountType: data.accountType === 'guest' ? 'guest' : 'google',
      studyXp,
      level: Math.min(10, Math.max(1, Math.floor(Number(data.level) || badgeFallback.level))),
      levelTitle: String(data.levelTitle || badgeFallback.title),
      badgeName: String(data.badgeName || badgeFallback.badgeName),
      streak: Math.max(0, Math.floor(Number(data.streak) || 0)),
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
      updatedAtMs,
    };
  });

  all.sort((a, b) => {
    if (b.studyXp !== a.studyXp) return b.studyXp - a.studyXp;
    if (b.streak !== a.streak) return b.streak - a.streak;
    return b.updatedAtMs - a.updatedAtMs;
  });

  return {
    entries: all,
    totalRanked: all.length,
  };
}
