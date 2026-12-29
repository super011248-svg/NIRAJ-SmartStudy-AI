import React, { useEffect, useState } from 'react';
import { Award, X } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { FLASHCARDS_UPDATED_EVENT, getFlashcardStats } from '../lib/flashcardsStore';
import { getCurrentLocalStreak } from '../lib/studyUtils';
import {
  ACHIEVEMENT_UNLOCKED_EVENT,
  buildDailyGoalsList,
  evaluateAndRewardGamification,
  getAchievementProgressList,
  loadGamificationData,
  type AchievementBadgeDef,
} from '../lib/gamificationStore';

export const AchievementUnlockToast: React.FC = () => {
  const { user } = useAuth();
  const { quizzesCompleted, currentBadge, awardGamificationBonus } = useUsageLimits();
  const [queue, setQueue] = useState<AchievementBadgeDef[]>([]);

  useEffect(() => {
    const handler = (event: Event) => {
      const badge = (event as CustomEvent<{ badge?: AchievementBadgeDef }>)?.detail?.badge;
      if (!badge) return;
      setQueue((prev) => [...prev, badge]);
    };
    window.addEventListener(ACHIEVEMENT_UNLOCKED_EVENT, handler);
    return () => window.removeEventListener(ACHIEVEMENT_UNLOCKED_EVENT, handler);
  }, []);

  useEffect(() => {
    const check = () => {
      const data = loadGamificationData(user?.uid);
      const flashReviewed = getFlashcardStats().reviewedTodayCount;
      const streak = getCurrentLocalStreak(user?.uid || 'guest');
      const goals = buildDailyGoalsList(data, flashReviewed);
      const hasUnclaimedGoal = goals.some(
        (g) => g.completed && !data.todayClaimedGoalIds.includes(g.id)
      );
      const allDone =
        goals.every((g) => g.completed) && !data.todayClaimedGoalIds.includes('trifecta_bonus');
      const progressList = getAchievementProgressList(data, {
        streak,
        quizzesCompleted,
        currentLevel: currentBadge.level,
      });
      const hasUnclaimedBadge = progressList.some(
        (item) => item.current >= item.target && !data.unlockedBadges[item.id]
      );
      if (hasUnclaimedGoal || allDone || hasUnclaimedBadge) {
        void evaluateAndRewardGamification({
          uid: user?.uid,
          data,
          metrics: {
            streak,
            quizzesCompleted,
            currentLevel: currentBadge.level,
            flashcardsReviewedToday: flashReviewed,
          },
          awardBonus: awardGamificationBonus,
        });
      }
    };
    window.addEventListener(FLASHCARDS_UPDATED_EVENT, check);
    window.addEventListener('niraj-streak-updated', check);
    return () => {
      window.removeEventListener(FLASHCARDS_UPDATED_EVENT, check);
      window.removeEventListener('niraj-streak-updated', check);
    };
  }, [user?.uid, quizzesCompleted, currentBadge.level, awardGamificationBonus]);

  const current = queue[0] || null;

  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => {
      setQueue((prev) => prev.slice(1));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [current]);

  if (!current) return null;

  return (
    <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-[130] w-[calc(100%-2rem)] max-w-sm">
      <div className="flex items-center gap-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-3 shadow-xl border border-slate-700 dark:border-slate-200">
        <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
          <Award size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-amber-300 dark:text-amber-700 tabular-nums">
            Achievement Unlocked · +{current.xpBonus} XP
          </p>
          <p className="text-sm font-bold truncate">{current.title}</p>
        </div>
        <button
          type="button"
          aria-label="Dismiss achievement notification"
          onClick={() => setQueue((prev) => prev.slice(1))}
          className="p-1.5 rounded-lg opacity-70 hover:opacity-100 transition-opacity shrink-0"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};
