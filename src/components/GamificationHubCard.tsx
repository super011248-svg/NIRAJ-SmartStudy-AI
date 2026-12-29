import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronRight,
  Flame,
  HelpCircle,
  Layers,
  Lock,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { FLASHCARDS_UPDATED_EVENT, getFlashcardStats } from '../lib/flashcardsStore';
import { getCurrentLocalStreak } from '../lib/studyUtils';
import {
  buildDailyGoalsList,
  evaluateAndRewardGamification,
  GAMIFICATION_UPDATED_EVENT,
  getAchievementProgressList,
  loadGamificationData,
  type AchievementCategory,
  type AchievementTier,
  type StoredGamificationData,
} from '../lib/gamificationStore';
import { XP_RULES } from '../lib/levelLimits';

const TIER_EMBLEM_STYLE: Record<AchievementTier, string> = {
  bronze: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/70',
  silver: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600',
  gold: 'bg-yellow-50 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300 border-yellow-300 dark:border-yellow-700/70',
  platinum: 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/70',
};

const CATEGORY_TABS: { id: 'all' | AchievementCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'daily', label: 'Daily Goals' },
  { id: 'quiz', label: 'Quizzes' },
  { id: 'scan', label: 'Scanning' },
  { id: 'level', label: 'Levels' },
];

function getGoalIcon(id: 'scan_goal' | 'quiz_goal' | 'study_goal') {
  if (id === 'scan_goal') return <Camera size={16} />;
  if (id === 'quiz_goal') return <HelpCircle size={16} />;
  return <Layers size={16} />;
}

function getBadgeIcon(category: AchievementCategory) {
  if (category === 'daily') return <Flame size={17} />;
  if (category === 'quiz') return <HelpCircle size={17} />;
  if (category === 'scan') return <Camera size={17} />;
  return <Trophy size={17} />;
}

export const GamificationHubCard: React.FC = () => {
  const { user } = useAuth();
  const {
    studyXp,
    currentBadge,
    nextBadge,
    xpToNextBadge,
    badgeProgressPercent,
    quizzesCompleted,
    openBadgesModal,
    awardGamificationBonus,
  } = useUsageLimits();

  const [gamData, setGamData] = useState<StoredGamificationData>(() =>
    loadGamificationData(user?.uid)
  );
  const [flashReviewedToday, setFlashReviewedToday] = useState<number>(
    () => getFlashcardStats().reviewedTodayCount
  );
  const [activeCategory, setActiveCategory] = useState<'all' | AchievementCategory>('all');
  const [showAllBadges, setShowAllBadges] = useState(false);

  const liveStreak = useMemo(
    () => getCurrentLocalStreak(user?.uid || 'guest'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user?.uid, gamData]
  );

  const syncAndEvaluate = useCallback(async () => {
    const freshData = loadGamificationData(user?.uid);
    const freshFlash = getFlashcardStats().reviewedTodayCount;
    setGamData(freshData);
    setFlashReviewedToday(freshFlash);

    const streak = getCurrentLocalStreak(user?.uid || 'guest');
    const goals = buildDailyGoalsList(freshData, freshFlash);
    const hasUnclaimedGoal = goals.some(
      (g) => g.completed && !freshData.todayClaimedGoalIds.includes(g.id)
    );
    const allDone =
      goals.every((g) => g.completed) && !freshData.todayClaimedGoalIds.includes('trifecta_bonus');

    const progressList = getAchievementProgressList(freshData, {
      streak,
      quizzesCompleted,
      currentLevel: currentBadge.level,
    });
    const hasUnclaimedBadge = progressList.some(
      (item) => item.current >= item.target && !freshData.unlockedBadges[item.id]
    );

    if (hasUnclaimedGoal || allDone || hasUnclaimedBadge) {
      await evaluateAndRewardGamification({
        uid: user?.uid,
        data: freshData,
        metrics: {
          streak,
          quizzesCompleted,
          currentLevel: currentBadge.level,
          flashcardsReviewedToday: freshFlash,
        },
        awardBonus: awardGamificationBonus,
      });
    }
  }, [user?.uid, quizzesCompleted, currentBadge.level, awardGamificationBonus]);

  useEffect(() => {
    void syncAndEvaluate();
    const onRefresh = () => {
      setGamData(loadGamificationData(user?.uid));
      setFlashReviewedToday(getFlashcardStats().reviewedTodayCount);
    };
    const onFlashRefresh = () => {
      void syncAndEvaluate();
    };
    window.addEventListener(GAMIFICATION_UPDATED_EVENT, onRefresh);
    window.addEventListener(FLASHCARDS_UPDATED_EVENT, onFlashRefresh);
    window.addEventListener('niraj-streak-updated', onFlashRefresh);
    return () => {
      window.removeEventListener(GAMIFICATION_UPDATED_EVENT, onRefresh);
      window.removeEventListener(FLASHCARDS_UPDATED_EVENT, onFlashRefresh);
      window.removeEventListener('niraj-streak-updated', onFlashRefresh);
    };
  }, [syncAndEvaluate, user?.uid]);

  const dailyGoals = useMemo(
    () => buildDailyGoalsList(gamData, flashReviewedToday),
    [gamData, flashReviewedToday]
  );
  const completedGoalsCount = dailyGoals.filter((g) => g.completed).length;

  const achievements = useMemo(
    () =>
      getAchievementProgressList(gamData, {
        streak: liveStreak,
        quizzesCompleted,
        currentLevel: currentBadge.level,
      }),
    [gamData, liveStreak, quizzesCompleted, currentBadge.level]
  );
  const unlockedBadgesCount = achievements.filter((a) => a.unlocked).length;

  const filteredBadges = useMemo(() => {
    const list =
      activeCategory === 'all'
        ? achievements
        : achievements.filter((a) => a.category === activeCategory);
    return [...list].sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.percent - a.percent);
  }, [achievements, activeCategory]);

  const visibleBadges = showAllBadges ? filteredBadges : filteredBadges.slice(0, 6);

  return (
    <section className="rounded-3xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
      {/* Top Row: Points, Level Progress & Total Badges */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Progress &amp; Achievements
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            {studyXp.toLocaleString()} points · Level {currentBadge.level} ({currentBadge.title}) ·{' '}
            {unlockedBadgesCount}/{achievements.length} badges unlocked
          </p>
        </div>

        <button
          type="button"
          onClick={openBadgesModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0"
        >
          <Award size={15} className="text-amber-500" />
          <span>View All 10 Levels &amp; XP Log</span>
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Horizontal Level Progress Meter */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            Level {currentBadge.level}: {currentBadge.badgeName}
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {nextBadge
              ? `${xpToNextBadge.toLocaleString()} XP to Level ${nextBadge.level}`
              : 'Max level reached'}
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-blue-600 dark:bg-sky-500 transition-all duration-300"
            style={{ width: `${Math.max(3, badgeProgressPercent)}%` }}
          />
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-slate-100 dark:border-slate-800/80" />

      {/* Two-Column Split: Daily Study Goals + Achievements */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Today's 3 Daily Study Goals */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Today&apos;s Daily Study Goals
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {completedGoalsCount}/3 done · +{XP_RULES.DAILY_TRIFECTA_BONUS} XP bonus
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50/50 dark:bg-[#0d111b]">
            {dailyGoals.map((goal) => (
              <div
                key={goal.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      goal.completed
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {goal.completed ? <CheckCircle2 size={17} /> : getGoalIcon(goal.id)}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        goal.completed
                          ? 'text-slate-500 dark:text-slate-400 line-through'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {goal.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                      {goal.current}/{goal.target} · +{goal.rewardXp} XP
                    </p>
                  </div>
                </div>

                {goal.completed ? (
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                    Done
                  </span>
                ) : (
                  <Link
                    to={goal.route}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                  >
                    {goal.ctaLabel}
                  </Link>
                )}
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {completedGoalsCount === 3
              ? `All daily goals completed today · +${XP_RULES.DAILY_TRIFECTA_BONUS} XP bonus earned`
              : `Finish all 3 goals today to earn an extra +${XP_RULES.DAILY_TRIFECTA_BONUS} XP. Scans earn +${XP_RULES.PER_QUESTION_SCAN} XP each.`}
          </p>
        </div>

        {/* Right: Achievement Badges Showcase */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Achievement Badges
            </h3>

            {/* Interactive Category Filter Buttons */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
              {CATEGORY_TABS.map((tab) => {
                const active = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveCategory(tab.id);
                      setShowAllBadges(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-[#121622] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {visibleBadges.map((badge) => (
              <div
                key={badge.id}
                className={`rounded-2xl border p-3.5 flex items-start gap-3 transition-colors ${
                  badge.unlocked
                    ? 'bg-white dark:bg-[#161b2a] border-slate-200 dark:border-slate-700'
                    : 'bg-slate-50/60 dark:bg-[#0d111b] border-slate-200/70 dark:border-slate-800/80'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    badge.unlocked
                      ? TIER_EMBLEM_STYLE[badge.tier]
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {badge.unlocked ? getBadgeIcon(badge.category) : <Lock size={15} />}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {badge.title}
                    </p>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {badge.unlocked ? 'Unlocked' : `+${badge.xpBonus} XP`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {badge.description}
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          badge.unlocked ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-blue-600 dark:bg-sky-500'
                        }`}
                        style={{ width: `${Math.max(badge.current > 0 ? 6 : 0, badge.percent)}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {badge.current}/{badge.target}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filteredBadges.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllBadges((prev) => !prev)}
              className="self-start text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline"
            >
              {showAllBadges
                ? 'Show fewer badges'
                : `Show all ${filteredBadges.length} badges`}
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
