import { getTodayDateKey, XP_RULES } from './levelLimits';
import { getOrCreateGuestIdentity } from './guestIdentity';

export const GAMIFICATION_UPDATED_EVENT = 'niraj-gamification-updated';
export const ACHIEVEMENT_UNLOCKED_EVENT = 'niraj-achievement-unlocked';

export type AchievementCategory = 'daily' | 'quiz' | 'scan' | 'level';
export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface AchievementBadgeDef {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  tier: AchievementTier;
  xpBonus: number;
  target: number;
  unitLabel: string;
}

export interface AchievementProgress extends AchievementBadgeDef {
  current: number;
  percent: number;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface DailyGoalItem {
  id: 'scan_goal' | 'quiz_goal' | 'study_goal';
  title: string;
  subtitle: string;
  current: number;
  target: number;
  completed: boolean;
  rewardXp: number;
  route: string;
  ctaLabel: string;
}

export interface StoredGamificationData {
  scansCompleted: number;
  dailyGoalDaysCompleted: number;
  perfectQuizzes: number;
  highAccuracyQuizzes: number;
  todayDate: string;
  todayScans: number;
  todayQuizzes: number;
  todayStudyReviews: number;
  todayClaimedGoalIds: string[];
  unlockedBadges: Record<string, string>;
}

export const ACHIEVEMENT_BADGES: AchievementBadgeDef[] = [
  // Daily Study Goals & Streaks
  {
    id: 'daily_first',
    title: 'First Spark',
    description: 'Complete all 3 daily study goals for the first time.',
    category: 'daily',
    tier: 'bronze',
    xpBonus: 40,
    target: 1,
    unitLabel: 'goal days',
  },
  {
    id: 'daily_five',
    title: 'Consistent Learner',
    description: 'Finish all 3 daily study goals on 5 different days.',
    category: 'daily',
    tier: 'silver',
    xpBonus: 100,
    target: 5,
    unitLabel: 'goal days',
  },
  {
    id: 'streak_3',
    title: '3-Day Momentum',
    description: 'Study 3 days in a row without breaking your streak.',
    category: 'daily',
    tier: 'bronze',
    xpBonus: 50,
    target: 3,
    unitLabel: 'day streak',
  },
  {
    id: 'streak_7',
    title: 'Week Warrior',
    description: 'Maintain a 7-day daily study streak.',
    category: 'daily',
    tier: 'gold',
    xpBonus: 120,
    target: 7,
    unitLabel: 'day streak',
  },
  {
    id: 'streak_30',
    title: 'Monthly Master',
    description: 'Keep studying for 30 consecutive days.',
    category: 'daily',
    tier: 'platinum',
    xpBonus: 250,
    target: 30,
    unitLabel: 'day streak',
  },

  // Quizzes
  {
    id: 'quiz_1',
    title: 'Quiz Starter',
    description: 'Complete your first Smart Quiz.',
    category: 'quiz',
    tier: 'bronze',
    xpBonus: 30,
    target: 1,
    unitLabel: 'quizzes',
  },
  {
    id: 'quiz_5',
    title: 'Quiz Regular',
    description: 'Complete 5 Smart Quizzes across any subject.',
    category: 'quiz',
    tier: 'silver',
    xpBonus: 75,
    target: 5,
    unitLabel: 'quizzes',
  },
  {
    id: 'quiz_20',
    title: 'Quiz Champion',
    description: 'Complete 20 Smart Quizzes and sharpen your exam speed.',
    category: 'quiz',
    tier: 'gold',
    xpBonus: 150,
    target: 20,
    unitLabel: 'quizzes',
  },
  {
    id: 'quiz_high_acc',
    title: 'Sharp Shooter',
    description: 'Score 80% or higher on a Smart Quiz.',
    category: 'quiz',
    tier: 'silver',
    xpBonus: 60,
    target: 1,
    unitLabel: 'high scores',
  },
  {
    id: 'quiz_perfect',
    title: 'Perfect Score',
    description: 'Achieve 100% accuracy in a Smart Quiz.',
    category: 'quiz',
    tier: 'platinum',
    xpBonus: 180,
    target: 1,
    unitLabel: 'perfect quizzes',
  },

  // Scanning Questions
  {
    id: 'scan_1',
    title: 'First Scan',
    description: 'Scan and solve your first question with the camera solver.',
    category: 'scan',
    tier: 'bronze',
    xpBonus: 30,
    target: 1,
    unitLabel: 'scans',
  },
  {
    id: 'scan_5',
    title: 'Curious Scanner',
    description: 'Solve 5 questions using Quick Solve or Snap-to-Study.',
    category: 'scan',
    tier: 'silver',
    xpBonus: 75,
    target: 5,
    unitLabel: 'scans',
  },
  {
    id: 'scan_15',
    title: 'Photo Solver Pro',
    description: 'Scan and understand 15 textbook or notebook questions.',
    category: 'scan',
    tier: 'gold',
    xpBonus: 140,
    target: 15,
    unitLabel: 'scans',
  },
  {
    id: 'scan_30',
    title: 'Homework Finisher',
    description: 'Solve 30 scanned questions and build visual mastery.',
    category: 'scan',
    tier: 'platinum',
    xpBonus: 220,
    target: 30,
    unitLabel: 'scans',
  },

  // Levels
  {
    id: 'level_2',
    title: 'Rising Learner',
    description: 'Unlock Level 2 (500 Study XP).',
    category: 'level',
    tier: 'bronze',
    xpBonus: 50,
    target: 2,
    unitLabel: 'level',
  },
  {
    id: 'level_5',
    title: 'Crown Achiever',
    description: 'Unlock Level 5 (4,500 Study XP).',
    category: 'level',
    tier: 'gold',
    xpBonus: 160,
    target: 5,
    unitLabel: 'level',
  },
];

export interface GamificationMetricsInput {
  streak: number;
  quizzesCompleted: number;
  currentLevel: number;
  flashcardsReviewedToday: number;
  notesSavedToday?: number;
}

const DEFAULT_DATA = (): StoredGamificationData => ({
  scansCompleted: 0,
  dailyGoalDaysCompleted: 0,
  perfectQuizzes: 0,
  highAccuracyQuizzes: 0,
  todayDate: getTodayDateKey(),
  todayScans: 0,
  todayQuizzes: 0,
  todayStudyReviews: 0,
  todayClaimedGoalIds: [],
  unlockedBadges: {},
});

function getScopeKey(uid?: string | null): string {
  const id = uid && uid.trim() ? uid.trim() : getOrCreateGuestIdentity().id;
  return `niraj_gamification_v1_${id}`;
}

function normalizeToday(raw: StoredGamificationData): StoredGamificationData {
  const today = getTodayDateKey();
  if (raw.todayDate === today) return raw;
  return {
    ...raw,
    todayDate: today,
    todayScans: 0,
    todayQuizzes: 0,
    todayStudyReviews: 0,
    todayClaimedGoalIds: [],
  };
}

export function loadGamificationData(uid?: string | null): StoredGamificationData {
  if (typeof window === 'undefined') return DEFAULT_DATA();
  try {
    const raw = localStorage.getItem(getScopeKey(uid));
    if (!raw) return DEFAULT_DATA();
    const parsed = JSON.parse(raw);
    return normalizeToday({
      scansCompleted: Math.max(0, Number(parsed?.scansCompleted) || 0),
      dailyGoalDaysCompleted: Math.max(0, Number(parsed?.dailyGoalDaysCompleted) || 0),
      perfectQuizzes: Math.max(0, Number(parsed?.perfectQuizzes) || 0),
      highAccuracyQuizzes: Math.max(0, Number(parsed?.highAccuracyQuizzes) || 0),
      todayDate: typeof parsed?.todayDate === 'string' ? parsed.todayDate : getTodayDateKey(),
      todayScans: Math.max(0, Number(parsed?.todayScans) || 0),
      todayQuizzes: Math.max(0, Number(parsed?.todayQuizzes) || 0),
      todayStudyReviews: Math.max(0, Number(parsed?.todayStudyReviews) || 0),
      todayClaimedGoalIds: Array.isArray(parsed?.todayClaimedGoalIds)
        ? parsed.todayClaimedGoalIds.filter((x: unknown) => typeof x === 'string')
        : [],
      unlockedBadges:
        parsed?.unlockedBadges && typeof parsed.unlockedBadges === 'object'
          ? parsed.unlockedBadges
          : {},
    });
  } catch {
    return DEFAULT_DATA();
  }
}

export function saveGamificationData(data: StoredGamificationData, uid?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getScopeKey(uid), JSON.stringify(data));
    window.dispatchEvent(new CustomEvent(GAMIFICATION_UPDATED_EVENT));
  } catch {
    // Ignore storage quota issues
  }
}

export function getAchievementProgressList(
  data: StoredGamificationData,
  metrics: Pick<GamificationMetricsInput, 'streak' | 'quizzesCompleted' | 'currentLevel'>
): AchievementProgress[] {
  return ACHIEVEMENT_BADGES.map((badge) => {
    let current = 0;
    if (badge.id.startsWith('daily_')) current = data.dailyGoalDaysCompleted;
    else if (badge.id.startsWith('streak_')) current = Math.max(0, metrics.streak);
    else if (badge.id === 'quiz_high_acc') current = data.highAccuracyQuizzes;
    else if (badge.id === 'quiz_perfect') current = data.perfectQuizzes;
    else if (badge.id.startsWith('quiz_')) current = Math.max(0, metrics.quizzesCompleted);
    else if (badge.id.startsWith('scan_')) current = data.scansCompleted;
    else if (badge.id.startsWith('level_')) current = Math.max(1, metrics.currentLevel);

    const unlockedAt = data.unlockedBadges[badge.id];
    const unlocked = Boolean(unlockedAt) || current >= badge.target;
    const clampedCurrent = Math.min(badge.target, current);
    const percent = Math.min(100, Math.round((clampedCurrent / Math.max(1, badge.target)) * 100));
    return {
      ...badge,
      current: clampedCurrent,
      percent,
      unlocked,
      unlockedAt,
    };
  });
}

export function buildDailyGoalsList(
  data: StoredGamificationData,
  flashcardsReviewedToday: number
): DailyGoalItem[] {
  const studyProgress = Math.max(data.todayStudyReviews, Math.max(0, flashcardsReviewedToday));
  return [
    {
      id: 'scan_goal',
      title: 'Scan a Question',
      subtitle: 'Solve 1 textbook or notebook photo',
      current: Math.min(1, data.todayScans),
      target: 1,
      completed: data.todayScans >= 1,
      rewardXp: XP_RULES.DAILY_GOAL_COMPLETE_BONUS,
      route: '/scan',
      ctaLabel: 'Scan',
    },
    {
      id: 'quiz_goal',
      title: 'Complete a Quiz',
      subtitle: 'Finish 1 Smart Quiz session today',
      current: Math.min(1, data.todayQuizzes),
      target: 1,
      completed: data.todayQuizzes >= 1,
      rewardXp: XP_RULES.DAILY_GOAL_COMPLETE_BONUS,
      route: '/quiz',
      ctaLabel: 'Quiz',
    },
    {
      id: 'study_goal',
      title: 'Review 5 Cards',
      subtitle: 'Practice flashcards to lock in memory',
      current: Math.min(5, studyProgress),
      target: 5,
      completed: studyProgress >= 5,
      rewardXp: XP_RULES.DAILY_GOAL_COMPLETE_BONUS,
      route: '/flashcards',
      ctaLabel: 'Review',
    },
  ];
}

export type BonusAwardCallback = (params: {
  source: 'daily_goal' | 'achievement';
  title: string;
  detail: string;
  earnedXp: number;
  toastLabel?: string;
}) => Promise<unknown>;

function emitBadgeUnlock(badge: AchievementBadgeDef) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(ACHIEVEMENT_UNLOCKED_EVENT, {
      detail: { badge },
    })
  );
}

/**
 * Evaluates newly completed daily study goals and newly earned achievement badges,
 * persists updates, emits celebration events, and awards bonus Study XP.
 */
export async function evaluateAndRewardGamification(params: {
  uid?: string | null;
  data: StoredGamificationData;
  metrics: GamificationMetricsInput;
  awardBonus?: BonusAwardCallback;
}): Promise<{
  updated: StoredGamificationData;
  newBadges: AchievementBadgeDef[];
  trifectaUnlocked: boolean;
}> {
  const next: StoredGamificationData = {
    ...params.data,
    todayClaimedGoalIds: [...params.data.todayClaimedGoalIds],
    unlockedBadges: { ...params.data.unlockedBadges },
  };

  const goals = buildDailyGoalsList(next, params.metrics.flashcardsReviewedToday);
  const rewardsQueue: Parameters<BonusAwardCallback>[0][] = [];

  for (const g of goals) {
    if (g.completed && !next.todayClaimedGoalIds.includes(g.id)) {
      next.todayClaimedGoalIds.push(g.id);
      rewardsQueue.push({
        source: 'daily_goal',
        title: `Daily Goal: ${g.title}`,
        detail: g.subtitle,
        earnedXp: g.rewardXp,
        toastLabel: `Daily Goal Done: ${g.title}`,
      });
    }
  }

  let trifectaUnlocked = false;
  const allThreeDone = goals.every((g) => g.completed);
  if (allThreeDone && !next.todayClaimedGoalIds.includes('trifecta_bonus')) {
    next.todayClaimedGoalIds.push('trifecta_bonus');
    next.dailyGoalDaysCompleted += 1;
    trifectaUnlocked = true;
    rewardsQueue.push({
      source: 'daily_goal',
      title: 'All 3 Daily Study Goals Complete',
      detail: 'Completed Scan, Quiz, and Flashcard goals today',
      earnedXp: XP_RULES.DAILY_TRIFECTA_BONUS,
      toastLabel: 'All 3 Daily Goals Complete!',
    });
  }

  const nowIso = new Date().toISOString();
  const newBadges: AchievementBadgeDef[] = [];
  const progressList = getAchievementProgressList(next, {
    streak: params.metrics.streak,
    quizzesCompleted: params.metrics.quizzesCompleted,
    currentLevel: params.metrics.currentLevel,
  });

  for (const item of progressList) {
    if (item.current >= item.target && !next.unlockedBadges[item.id]) {
      next.unlockedBadges[item.id] = nowIso;
      newBadges.push(item);
      rewardsQueue.push({
        source: 'achievement',
        title: `Badge Unlocked: ${item.title}`,
        detail: item.description,
        earnedXp: item.xpBonus,
        toastLabel: `Badge: ${item.title}`,
      });
    }
  }

  saveGamificationData(next, params.uid);

  if (params.awardBonus) {
    for (const r of rewardsQueue) {
      await params.awardBonus(r);
    }
  }

  if (newBadges.length > 0) {
    newBadges.forEach((b) => emitBadgeUnlock(b));
  }

  return { updated: next, newBadges, trifectaUnlocked };
}

export async function recordScanForGamification(params: {
  uid?: string | null;
  streak: number;
  quizzesCompleted: number;
  currentLevel: number;
  flashcardsReviewedToday: number;
  awardBonus?: BonusAwardCallback;
}): Promise<void> {
  const data = loadGamificationData(params.uid);
  data.scansCompleted += 1;
  data.todayScans += 1;
  await evaluateAndRewardGamification({
    uid: params.uid,
    data,
    metrics: {
      streak: params.streak,
      quizzesCompleted: params.quizzesCompleted,
      currentLevel: params.currentLevel,
      flashcardsReviewedToday: params.flashcardsReviewedToday,
    },
    awardBonus: params.awardBonus,
  });
}

export async function recordQuizForGamification(params: {
  uid?: string | null;
  accuracy: number;
  streak: number;
  quizzesCompleted: number;
  currentLevel: number;
  flashcardsReviewedToday: number;
  awardBonus?: BonusAwardCallback;
}): Promise<void> {
  const data = loadGamificationData(params.uid);
  data.todayQuizzes += 1;
  if (params.accuracy >= 80) {
    data.highAccuracyQuizzes += 1;
  }
  if (params.accuracy >= 100) {
    data.perfectQuizzes += 1;
  }
  await evaluateAndRewardGamification({
    uid: params.uid,
    data,
    metrics: {
      streak: params.streak,
      quizzesCompleted: params.quizzesCompleted,
      currentLevel: params.currentLevel,
      flashcardsReviewedToday: params.flashcardsReviewedToday,
    },
    awardBonus: params.awardBonus,
  });
}
