import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CalendarClock,
  CheckCircle2,
  Crown,
  Flame,
  Gift,
  History,
  Info,
  Layers,
  Megaphone,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../lib/AuthContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { useMembership } from '../lib/MembershipContext';
import {
  backfillAllUsersToLeaderboardAdmin,
  fetchTop100Leaderboard,
  getRankTierInfo,
  syncUserToLeaderboard,
  type XpLeaderboardEntry,
} from '../lib/leaderboardService';
import { getCurrentLocalStreak } from '../lib/studyUtils';
import { getStudyBadgeProgress } from '../lib/studyBadges';
import { XP_RULES } from '../lib/levelLimits';
import {
  buildDefaultRewardConfig,
  formatIstDateTime,
  formatRemainingDuration,
  type HallOfFameEntry,
  type LeaderboardCategory,
  type LeaderboardCmsConfig,
  type LeaderboardCycleSnapshot,
  type MonthlyRewardRule,
  type OverallRewardRule,
  type RankedLeaderboardEntry,
  type WeeklyRewardRule,
} from '../lib/leaderboardRewardsTypes';

const ADMIN_BACKFILL_EMAILS = new Set([
  'mahaveerprasad9125425127@gmail.com',
  'nirajsmartstudy.ai@gmail.com',
  'nirajsmartstudi.ai@gmail.com',
  'nirajkannaujiya920@gmail.com',
]);

interface HubResponse {
  currentWeeklyCycleKey: string;
  currentWeeklyLabel: string;
  currentMonthlyCycleKey: string;
  currentMonthlyLabel: string;
  nextWeeklyFinalizationIso: string;
  nextWeeklyFinalizationIst: string;
  nextMonthlyFinalizationIso: string;
  nextMonthlyFinalizationIst: string;
  rankings: {
    weekly: RankedLeaderboardEntry[];
    monthly: RankedLeaderboardEntry[];
    overall: RankedLeaderboardEntry[];
  };
  rules: {
    weekly: WeeklyRewardRule[];
    monthly: MonthlyRewardRule[];
    overall: OverallRewardRule[];
  };
  cms: LeaderboardCmsConfig;
  hallOfFame: HallOfFameEntry[];
  pastCycles: LeaderboardCycleSnapshot[];
}

function getInitials(name: string): string {
  const parts = (name || 'S').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getRewardBadgeText(
  category: LeaderboardCategory,
  rank: number,
  rules: HubResponse['rules']
): { text: string; isDual: boolean; hasReward: boolean } {
  if (category === 'weekly') {
    const r = rules.weekly.find((x) => x.rank === rank && x.enabled);
    if (!r) return { text: '', isDual: false, hasReward: false };
    return {
      text: `${r.membershipType.toUpperCase()} · ${r.durationHours}h`,
      isDual: false,
      hasReward: true,
    };
  }
  if (category === 'monthly') {
    const r = rules.monthly.find((x) => x.rank === rank && x.enabled);
    if (!r) return { text: '', isDual: false, hasReward: false };
    return {
      text: `${r.membershipType.toUpperCase()} · ${r.durationDays}d`,
      isDual: false,
      hasReward: true,
    };
  }
  const r = rules.overall.find((x) => x.rank === rank && x.enabled);
  if (!r) return { text: '', isDual: false, hasReward: false };
  if (r.proDays > 0 && r.plusDays > 0) {
    return {
      text: `PRO ${r.proDays}d + PLUS ${r.plusDays}d`,
      isDual: true,
      hasReward: true,
    };
  }
  if (r.proDays > 0) return { text: `PRO · ${r.proDays}d`, isDual: false, hasReward: true };
  if (r.plusDays > 0) return { text: `PLUS · ${r.plusDays}d`, isDual: false, hasReward: true };
  return { text: '', isDual: false, hasReward: false };
}

export const LeaderboardPage: React.FC = () => {
  const { user, displayName: googleDisplayName, photoURL: googlePhotoURL } = useAuth();
  const { studyXp, guestId, guestUsername, guestPhotoURL } = useUsageLimits();
  const { activePlan, entitlementSummary } = useMembership();

  const defaultCfg = useMemo(() => buildDefaultRewardConfig(), []);
  const [firestoreEntries, setFirestoreEntries] = useState<XpLeaderboardEntry[]>([]);
  const [hub, setHub] = useState<HubResponse | null>(null);
  const [activeTab, setActiveTab] = useState<LeaderboardCategory>('overall');
  const [activeSubView, setActiveSubView] = useState<
    'rankings' | 'benefits' | 'hall_of_fame' | 'past_winners'
  >('rankings');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const currentEntryId = user?.uid || guestId;
  const currentDisplayName = (user ? googleDisplayName || user.displayName : '') || guestUsername;
  const activeOwnPhotoURL = user ? googlePhotoURL || user.photoURL || null : guestPhotoURL;
  const isAdminViewer = Boolean(
    user?.emailVerified && user.email && ADMIN_BACKFILL_EMAILS.has(user.email.toLowerCase())
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const loadLeaderboard = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        await syncUserToLeaderboard({
          entryId: currentEntryId,
          displayName: currentDisplayName,
          accountType: user ? 'google' : 'guest',
          studyXp,
          streak: getCurrentLocalStreak(user ? user.uid : 'guest'),
          photoURL: activeOwnPhotoURL,
        }).catch(() => {});

        if (isAdminViewer) {
          await backfillAllUsersToLeaderboardAdmin().catch(() => {});
        }

        const [fsResult, hubResp] = await Promise.allSettled([
          fetchTop100Leaderboard(),
          fetch('/api/leaderboard/hub', { cache: 'no-store' }).then((r) =>
            r.ok ? (r.json() as Promise<HubResponse>) : null
          ),
        ]);

        if (fsResult.status === 'fulfilled') {
          setFirestoreEntries(fsResult.value.entries);
        }
        if (hubResp.status === 'fulfilled' && hubResp.value) {
          setHub(hubResp.value);
        }
      } catch (err: any) {
        setError(err?.message || 'Could not load the live leaderboard. Please try again.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [currentEntryId, currentDisplayName, user, studyXp, isAdminViewer]
  );

  useEffect(() => {
    loadLeaderboard(false);
  }, [loadLeaderboard]);

  const rules = hub?.rules ?? {
    weekly: defaultCfg.weeklyRules,
    monthly: defaultCfg.monthlyRules,
    overall: defaultCfg.overallRules,
  };
  const cms = hub?.cms ?? defaultCfg.cms;

  // Build unified normalized list for the active tab (merging server engine & Firestore xpLeaderboard for Overall)
  const displayEntries = useMemo(() => {
    const serverList = hub?.rankings?.[activeTab] ?? [];

    if (activeTab === 'overall') {
      const mergedMap = new Map<
        string,
        {
          id: string;
          displayName: string;
          xp: number;
          lifetimeXp: number;
          level: number;
          badgeTitle: string;
          streak: number;
          photoURL?: string;
        }
      >();

      for (const f of firestoreEntries) {
        mergedMap.set(f.entryId, {
          id: f.entryId,
          displayName: f.displayName,
          xp: f.studyXp,
          lifetimeXp: f.studyXp,
          level: f.level,
          badgeTitle: f.levelTitle || f.badgeName,
          streak: f.streak,
          photoURL: f.photoURL,
        });
      }
      for (const s of serverList) {
        const existing = mergedMap.get(s.userId);
        if (!existing || s.lifetimeXp > existing.lifetimeXp) {
          mergedMap.set(s.userId, {
            id: s.userId,
            displayName: s.displayName,
            xp: Math.max(s.lifetimeXp, existing?.lifetimeXp ?? 0),
            lifetimeXp: Math.max(s.lifetimeXp, existing?.lifetimeXp ?? 0),
            level: s.level,
            badgeTitle: s.badgeTitle,
            streak: existing?.streak ?? 0,
            photoURL: s.photoURL || existing?.photoURL,
          });
        } else if (s.photoURL) {
          existing.photoURL = s.photoURL;
        }
      }
      const ownBadge = getStudyBadgeProgress(studyXp).currentBadge;
      const existingMe = mergedMap.get(currentEntryId);
      if (existingMe) {
        if (studyXp > existingMe.xp) {
          existingMe.xp = studyXp;
          existingMe.lifetimeXp = Math.max(existingMe.lifetimeXp, studyXp);
          existingMe.level = ownBadge.level;
          existingMe.badgeTitle = ownBadge.title;
        }
        if (activeOwnPhotoURL) existingMe.photoURL = activeOwnPhotoURL;
      } else if (currentEntryId && studyXp > 0) {
        mergedMap.set(currentEntryId, {
          id: currentEntryId,
          displayName: currentDisplayName,
          xp: studyXp,
          lifetimeXp: studyXp,
          level: ownBadge.level,
          badgeTitle: ownBadge.title,
          streak: getCurrentLocalStreak(user ? user.uid : 'guest'),
          photoURL: activeOwnPhotoURL || undefined,
        });
      }
      return Array.from(mergedMap.values()).sort((a, b) => b.xp - a.xp);
    }

    // Weekly or Monthly: prefer live server cycle rankings; if empty, show current active participants gracefully
    if (serverList.length > 0) {
      return serverList.map((s) => ({
        id: s.userId,
        displayName: s.displayName,
        xp: s.userId === currentEntryId ? Math.max(s.xp, 0) : s.xp,
        lifetimeXp: s.userId === currentEntryId ? Math.max(s.lifetimeXp, studyXp) : s.lifetimeXp,
        level: s.userId === currentEntryId ? getStudyBadgeProgress(Math.max(s.lifetimeXp, studyXp)).currentBadge.level : s.level,
        badgeTitle: s.userId === currentEntryId ? getStudyBadgeProgress(Math.max(s.lifetimeXp, studyXp)).currentBadge.title : s.badgeTitle,
        streak: firestoreEntries.find((f) => f.entryId === s.userId)?.streak ?? 0,
        photoURL: s.userId === currentEntryId && activeOwnPhotoURL ? activeOwnPhotoURL : s.photoURL,
      }));
    }

    return firestoreEntries.slice(0, 50).map((f) => {
      const liveXp = f.entryId === currentEntryId ? Math.max(f.studyXp, studyXp) : f.studyXp;
      const liveBadge = getStudyBadgeProgress(liveXp).currentBadge;
      return {
        id: f.entryId,
        displayName: f.displayName,
        xp: liveXp,
        lifetimeXp: liveXp,
        level: f.entryId === currentEntryId ? liveBadge.level : f.level,
        badgeTitle: f.entryId === currentEntryId ? liveBadge.title : f.levelTitle || f.badgeName,
        streak: f.streak,
        photoURL: f.entryId === currentEntryId && activeOwnPhotoURL ? activeOwnPhotoURL : f.photoURL,
      };
    });
  }, [activeTab, hub, firestoreEntries, currentEntryId, currentDisplayName, activeOwnPhotoURL, studyXp, user]);

  const myRankIndex = useMemo(
    () => displayEntries.findIndex((e) => e.id === currentEntryId),
    [displayEntries, currentEntryId]
  );
  const myRank = myRankIndex >= 0 ? myRankIndex + 1 : null;
  const myTier = myRank ? getRankTierInfo(myRank) : null;
  const top3 = useMemo(() => displayEntries.slice(0, 3), [displayEntries]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return displayEntries
      .map((item, idx) => ({ item, rank: idx + 1 }))
      .filter(({ item, rank }) => {
        if (!q) return true;
        return (
          item.displayName.toLowerCase().includes(q) ||
          `#${rank}`.includes(q) ||
          String(rank) === q ||
          String(item.xp).includes(q)
        );
      });
  }, [displayEntries, search]);

  const podiumSlots = useMemo(
    () => [
      { rank: 2 as const, entry: top3[1] || null },
      { rank: 1 as const, entry: top3[0] || null },
      { rank: 3 as const, entry: top3[2] || null },
    ],
    [top3]
  );

  const cycleCountdownText = useMemo(() => {
    if (!hub) return 'Synced to Asia/Kolkata (IST)';
    const targetIso =
      activeTab === 'weekly' ? hub.nextWeeklyFinalizationIso : hub.nextMonthlyFinalizationIso;
    return formatRemainingDuration(targetIso, nowTick);
  }, [hub, activeTab, nowTick]);

  const cycleScheduleLabel = useMemo(() => {
    if (!hub) {
      return activeTab === 'weekly'
        ? 'Every Monday 12:00 AM IST → Wednesday 12:00 AM IST'
        : '1st of every month at 12:00 AM IST';
    }
    return activeTab === 'weekly'
      ? `Next Weekly Rewards: ${hub.nextWeeklyFinalizationIst}`
      : `Next Monthly & Overall Rewards: ${hub.nextMonthlyFinalizationIst}`;
  }, [hub, activeTab]);

  return (
    <div className="space-y-6 pb-12">
      {/* Luxury Navy & Gold Hero Header */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0B1020] text-white p-5 sm:p-7 border border-amber-500/35 shadow-2xl">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-64 h-64 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.22em] text-amber-400">
              <Crown size={14} />
              <span>NIRAJ SMARTSTUDY AI · {cms.brandTagline}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {cms.pageTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              {cms.pageSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAboutModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 text-slate-950 text-xs font-black transition-all shadow-md shadow-amber-500/20"
            >
              <Info size={14} />
              <span>Benefits &amp; Rules</span>
            </button>
            <Link
              to="/certificates"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-amber-400/25 text-amber-200 text-xs font-bold whitespace-nowrap transition-colors"
            >
              <Award size={14} />
              <span>Certificates</span>
            </Link>
            <button
              type="button"
              onClick={() => loadLeaderboard(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/10 border border-white/15 text-xs font-bold whitespace-nowrap transition-colors disabled:opacity-60"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span>{refreshing ? 'Syncing' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Executive Standing Metrics Strip (Hairline Dividers, Zero Clutter) */}
        <div className="relative z-10 mt-6 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/10 rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
          <div className="p-4">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Your {activeTab} Standing
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-black text-amber-300 tabular-nums">
                {myRank ? `#${myRank}` : '—'}
              </span>
              {myTier && (
                <span className="text-[11px] font-medium text-slate-300 truncate">
                  {myTier.shortLabel}
                </span>
              )}
            </div>
          </div>

          <div className="p-4">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Lifetime Study XP
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-white tabular-nums">
                {studyXp.toLocaleString()}
              </span>
              <span className="text-xs font-bold text-amber-400">XP</span>
            </div>
          </div>

          <div className="p-4">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Effective Membership
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl font-black text-emerald-400 uppercase">{activePlan}</span>
              <span className="text-[11px] font-medium text-slate-300 truncate">
                {entitlementSummary?.paidProtectionActive
                  ? 'Paid Protected'
                  : entitlementSummary?.hasDualActive
                    ? 'Dual PRO + PLUS'
                    : entitlementSummary?.effectiveSource === 'leaderboard_reward'
                      ? 'Bonus Reward'
                      : 'Standard'}
              </span>
            </div>
          </div>

          <div className="p-4 bg-amber-500/[0.04]">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-300 flex items-center gap-1.5">
              <CalendarClock size={12} />
              <span>IST Cycle Reset</span>
            </div>
            <div className="mt-1.5 text-base font-black text-white tabular-nums">
              {cycleCountdownText}
            </div>
            <div className="text-[10px] text-slate-400 truncate mt-0.5">{cycleScheduleLabel}</div>
          </div>
        </div>

        {/* Paid Subscription Protection Notice (only when user holds a verified paid plan) */}
        {entitlementSummary?.paidProtectionActive && (
          <div className="relative z-10 mt-3 px-4 py-2.5 rounded-xl bg-emerald-500/[0.08] border border-emerald-500/25 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 text-emerald-200">
              <ShieldCheck size={14} className="text-emerald-400 shrink-0" />
              <span>{entitlementSummary.protectedPaidNote}</span>
            </div>
            <span className="font-bold text-emerald-400 uppercase tracking-wider text-[10px] whitespace-nowrap">
              Priority: PRO &gt; PLUS &gt; FREE
            </span>
          </div>
        )}

        {/* Segmented Category Navigation: WEEKLY | MONTHLY | OVERALL LIFETIME */}
        <div className="relative z-10 mt-5 pt-4 border-t border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-white/[0.04] border border-white/10">
            {(
              [
                { id: 'weekly', label: 'Weekly', meta: 'Top 3' },
                { id: 'monthly', label: 'Monthly', meta: 'Top 10' },
                { id: 'overall', label: 'Overall Lifetime', meta: 'Dual Rewards' },
              ] as const
            ).map((tab) => {
              const isSelected = activeTab === tab.id && activeSubView === 'rankings';
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setActiveSubView('rankings');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-amber-400 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] font-semibold ${
                      isSelected ? 'text-slate-900/75' : 'text-slate-400'
                    }`}
                  >
                    · {tab.meta}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSubView('benefits')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${
                activeSubView === 'benefits'
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-white/[0.03] text-emerald-200 border-emerald-400/25 hover:bg-white/[0.08]'
              }`}
            >
              <Gift size={13} />
              <span>Reward Benefits</span>
            </button>
            {cms.showHallOfFame && (
              <button
                type="button"
                onClick={() => setActiveSubView('hall_of_fame')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${
                  activeSubView === 'hall_of_fame'
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-white/[0.03] text-amber-200 border-amber-400/25 hover:bg-white/[0.08]'
                }`}
              >
                <Sparkles size={13} />
                <span>Hall of Fame</span>
              </button>
            )}
            {cms.showPastWinners && (
              <button
                type="button"
                onClick={() => setActiveSubView('past_winners')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${
                  activeSubView === 'past_winners'
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-white/[0.03] text-slate-200 border-white/10 hover:bg-white/[0.08]'
                }`}
              >
                <History size={13} />
                <span>Past Winners</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Published Announcements from Admin CMS */}
      {cms.announcements && cms.announcements.length > 0 && (
        <section className="space-y-2">
          {cms.announcements.slice(0, 2).map((ann) => (
            <div
              key={ann.id}
              className="rounded-2xl px-4 py-3 bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs"
            >
              <Megaphone size={16} className="text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="font-black text-slate-900 dark:text-amber-200">{ann.title}</div>
                <p className="text-slate-700 dark:text-slate-300 mt-0.5">{ann.message}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Clean Cycle Overview Strip with Direct Link to Reward Benefits */}
      {activeSubView === 'rankings' && (
        <section className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em] text-amber-600 dark:text-amber-400">
                <Layers size={13} />
                <span>
                  {activeTab === 'weekly'
                    ? cms.weeklyTitle
                    : activeTab === 'monthly'
                      ? cms.monthlyTitle
                      : cms.overallTitle}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {activeTab === 'weekly'
                  ? cms.weeklyDescription
                  : activeTab === 'monthly'
                    ? cms.monthlyDescription
                    : cms.overallDescription}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setActiveSubView('benefits')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              <Gift size={13} />
              <span>View Reward Benefits</span>
            </button>
          </div>
        </section>
      )}

      {error && (
        <div className="rounded-2xl p-4 bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* VIEW 1: LIVE RANKINGS */}
      {activeSubView === 'rankings' && (
        <>
          {/* Executive Top 3 Podium */}
          {!loading && displayEntries.length > 0 && (
            <section className="grid grid-cols-3 gap-2.5 sm:gap-4 items-end">
              {podiumSlots.map(({ rank, entry }) => {
                const isFirst = rank === 1;
                const isSecond = rank === 2;
                return (
                  <motion.div
                    key={rank}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`rounded-2xl sm:rounded-3xl p-3 sm:p-5 text-center border relative overflow-hidden ${
                      isFirst
                        ? 'bg-gradient-to-b from-[#131C33] to-[#0B1020] text-white border-amber-400/60 shadow-xl shadow-slate-950/25 sm:py-6'
                        : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 shadow-sm'
                    }`}
                  >
                    {/* Subtle Top Rank Accent Hairline */}
                    <div
                      className={`absolute inset-x-0 top-0 h-1 ${
                        isFirst
                          ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500'
                          : isSecond
                            ? 'bg-slate-400/70'
                            : 'bg-amber-700/70'
                      }`}
                    />

                    <div className="flex items-center justify-center gap-1 text-[11px] font-black uppercase tracking-wider mb-2.5 tabular-nums">
                      {isFirst && <Crown size={13} className="text-amber-400" />}
                      <span
                        className={
                          isFirst
                            ? 'text-amber-300'
                            : isSecond
                              ? 'text-slate-500 dark:text-slate-300'
                              : 'text-amber-700 dark:text-amber-500'
                        }
                      >
                        Rank #{rank}
                      </span>
                    </div>

                    {entry ? (
                      <>
                        <div
                          className={`mx-auto rounded-2xl overflow-hidden flex items-center justify-center font-black ${
                            isFirst
                              ? 'w-14 h-14 sm:w-16 sm:h-16 border-2 border-amber-400 bg-slate-800 text-amber-300 text-base'
                              : 'w-11 h-11 sm:w-13 sm:h-13 border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm'
                          }`}
                        >
                          {entry.photoURL ? (
                            <img
                              src={entry.photoURL}
                              alt={entry.displayName}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span data-no-translate="true">{getInitials(entry.displayName)}</span>
                          )}
                        </div>
                        <div
                          data-no-translate="true"
                          translate="no"
                          className={`mt-2.5 font-extrabold text-xs sm:text-sm truncate notranslate ${
                            isFirst ? 'text-white' : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {entry.displayName}
                        </div>
                        <div
                          className={`text-[10px] font-medium truncate mt-0.5 ${
                            isFirst ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          Lv.{entry.level} · {entry.badgeTitle}
                        </div>
                        <div
                          className={`mt-2 text-sm sm:text-lg font-black tabular-nums ${
                            isFirst ? 'text-amber-300' : 'text-slate-900 dark:text-amber-400'
                          }`}
                        >
                          {entry.xp.toLocaleString()}{' '}
                          <span className="text-[10px] font-bold opacity-80">XP</span>
                        </div>
                      </>
                    ) : (
                      <div className="py-6 text-xs text-slate-400">Open Slot</div>
                    )}
                  </motion.div>
                );
              })}
            </section>
          )}

          {/* Executive Standings Table */}
          <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Users size={16} className="text-amber-500" />
                  <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight">
                    {activeTab === 'weekly'
                      ? 'Weekly'
                      : activeTab === 'monthly'
                        ? 'Monthly'
                        : 'Overall Lifetime'}{' '}
                    Standings
                  </h2>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                    · {displayEntries.length} learners
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Verified XP rankings · Automatic membership rewards never overwrite paid subscriptions
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search learner or #rank..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {loading ? (
              <div className="p-10 text-center text-xs text-slate-400">
                Loading verified leaderboard standings...
              </div>
            ) : filteredList.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                No learners found matching your filter. Earn XP through quizzes, notes, or daily streaks to appear here.
              </div>
            ) : (
              <div>
                {/* Crisp Table Column Header */}
                <div className="hidden sm:grid sm:grid-cols-12 gap-3 px-5 py-2.5 bg-slate-50 dark:bg-white/[0.02] border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                  <div className="col-span-1">Rank</div>
                  <div className="col-span-8">Learner</div>
                  <div className="col-span-3 text-right">Study XP</div>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredList.map(({ item, rank }) => {
                    const isMe = item.id === currentEntryId;
                    return (
                      <div
                        key={`${activeTab}_${item.id}`}
                        className={`px-4 sm:px-5 py-3.5 flex sm:grid sm:grid-cols-12 items-center justify-between gap-3 transition-colors ${
                          isMe
                            ? 'bg-amber-500/[0.08] border-l-2 border-l-amber-400'
                            : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.02]'
                        }`}
                      >
                        {/* Rank + Learner */}
                        <div className="flex items-center gap-3 min-w-0 sm:col-span-9">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black tabular-nums shrink-0 ${
                              rank === 1
                                ? 'bg-amber-400 text-slate-950'
                                : rank === 2
                                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                                  : rank === 3
                                    ? 'bg-amber-700/20 text-amber-800 dark:text-amber-400'
                                    : rank <= 10
                                      ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10'
                                      : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            #{rank}
                          </div>

                          <div
                            data-no-translate="true"
                            className="w-9 h-9 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs font-black text-slate-600 dark:text-amber-300 shrink-0"
                          >
                            {item.photoURL ? (
                              <img
                                src={item.photoURL}
                                alt={item.displayName}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              getInitials(item.displayName)
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                data-no-translate="true"
                                translate="no"
                                className="font-bold text-sm text-slate-900 dark:text-white truncate notranslate"
                              >
                                {item.displayName}
                              </span>
                              {isMe && (
                                <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="truncate">
                                Lv.{item.level} · {item.badgeTitle}
                              </span>
                              {item.streak > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="inline-flex items-center gap-0.5 text-orange-500 font-semibold tabular-nums shrink-0">
                                    <Flame size={11} />
                                    {item.streak}d
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* XP Column (Clean, zero reward badge clutter) */}
                        <div className="text-right shrink-0 sm:col-span-3">
                          <div className="text-sm font-black text-slate-900 dark:text-amber-300 tabular-nums">
                            {item.xp.toLocaleString()}{' '}
                            <span className="text-[10px] font-bold text-slate-400">XP</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {/* VIEW 1B: REWARD BENEFITS (Full Weekly, Monthly & Overall PRO + PLUS Breakdown) */}
      {activeSubView === 'benefits' && (
        <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.16em] text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Gift size={14} />
                <span>Automatic Membership Reward Benefits</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                Weekly, Monthly &amp; Overall Lifetime Rewards
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Top learners automatically unlock FREE PRO &amp; PLUS memberships — existing paid subscriptions are always protected.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSubView('rankings')}
              className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
            >
              Back to Rankings
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Weekly Top 3 Benefits */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 dark:bg-white/[0.03] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Weekly Top 3 Rewards
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Mon 12 AM – Wed 12 AM IST
                </span>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/50 dark:bg-white/[0.02] text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2">Rank</th>
                    <th className="px-4 py-2">Membership</th>
                    <th className="px-4 py-2 text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {rules.weekly.map((r) => (
                    <tr key={r.rank}>
                      <td className="px-4 py-2.5 font-black text-slate-900 dark:text-white">Rank #{r.rank}</td>
                      <td className={`px-4 py-2.5 font-black uppercase ${r.membershipType === 'pro' ? 'text-amber-600 dark:text-amber-400' : 'text-sky-600 dark:text-sky-400'}`}>
                        {r.membershipType}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-slate-600 dark:text-slate-300">
                        {r.durationHours} Hours ({Math.round(r.durationHours / 24)} Days)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Monthly Top 10 Benefits */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 dark:bg-white/[0.03] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  Monthly Top 10 Rewards
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Activates 1st at 12:00 AM IST
                </span>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/50 dark:bg-white/[0.02] text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2">Rank</th>
                    <th className="px-4 py-2">Membership</th>
                    <th className="px-4 py-2 text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {rules.monthly.map((r) => (
                    <tr key={r.rank}>
                      <td className="px-4 py-2 font-black text-slate-900 dark:text-white">Rank #{r.rank}</td>
                      <td className={`px-4 py-2 font-black uppercase ${r.membershipType === 'pro' ? 'text-amber-600 dark:text-amber-400' : 'text-sky-600 dark:text-sky-400'}`}>
                        {r.membershipType}
                      </td>
                      <td className="px-4 py-2 text-right font-semibold text-slate-600 dark:text-slate-300">
                        {r.durationDays} Days
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Overall Lifetime Top 10 Dual Membership Table */}
          <div className="rounded-2xl border border-amber-500/30 overflow-hidden">
            <div className="px-4 py-3 bg-amber-500/10 border-b border-amber-500/20 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Overall Lifetime Top 10 — Simultaneous Dual Membership (PRO + PLUS)
              </span>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Both activate together on the same date &amp; time
              </span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Overall Rank</th>
                  <th className="px-4 py-2.5">PRO Membership</th>
                  <th className="px-4 py-2.5">PLUS Membership</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {rules.overall.map((r) => (
                  <tr key={r.rank}>
                    <td className="px-4 py-2.5 font-black text-slate-900 dark:text-white">Rank #{r.rank}</td>
                    <td className="px-4 py-2.5 font-bold text-amber-600 dark:text-amber-400">
                      {r.proDays > 0 ? `${r.proDays} Days` : 'Not Applicable'}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-sky-600 dark:text-sky-400">
                      {r.plusDays > 0 ? `${r.plusDays} Days` : 'Not Applicable'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Paid Protection & Rules Summary */}
          <div className="rounded-2xl p-4 bg-emerald-500/[0.07] border border-emerald-500/25 space-y-2 text-xs">
            <div className="font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck size={15} />
              <span>Paid Membership Protection Guarantee</span>
            </div>
            <ul className="space-y-1 text-slate-700 dark:text-slate-300">
              {cms.benefitsList.map((b, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* VIEW 2: HALL OF FAME */}
      {activeSubView === 'hall_of_fame' && (
        <section className="rounded-3xl bg-[#0B1020] text-white border border-amber-500/30 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-400 flex items-center gap-1.5">
                <Crown size={14} />
                <span>Permanent Honor Roll</span>
              </div>
              <h2 className="text-xl font-black mt-1">NIRAJ SmartStudy AI Hall of Fame</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveSubView('rankings')}
              className="text-xs font-bold text-amber-300 hover:underline"
            >
              Back to Rankings
            </button>
          </div>

          {!hub || hub.hallOfFame.length === 0 ? (
            <div className="rounded-2xl p-6 bg-white/[0.03] border border-white/10 text-center text-xs text-slate-400">
              Official Hall of Fame inductees will appear permanently here after Weekly, Monthly, and Overall Lifetime cycles finalize.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {hub.hallOfFame.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl p-4 bg-white/[0.04] border border-amber-500/25 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase text-amber-300">
                      {entry.category} · Rank #{entry.rank}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">{entry.cycleLabel}</span>
                  </div>
                  <div data-no-translate="true" className="text-base font-black text-white">
                    {entry.winnerName}
                  </div>
                  <div className="text-xs font-bold text-emerald-400">{entry.membershipSummary}</div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-white/10 tabular-nums">
                    <span>{entry.xp.toLocaleString()} XP</span>
                    <span>{formatIstDateTime(entry.achievedAt)}</span>
                  </div>
                  {entry.featuredNote && (
                    <p className="text-[11px] text-amber-200/90 italic">{entry.featuredNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* VIEW 3: PAST WINNERS & FINALIZED CYCLES */}
      {activeSubView === 'past_winners' && (
        <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <History size={18} className="text-amber-500" />
                <span>Past Winners & Verified Cycle Archive</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Permanent historical snapshots of finalized Weekly, Monthly & Overall Lifetime cycles.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSubView('rankings')}
              className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
            >
              Back to Rankings
            </button>
          </div>

          {!hub || hub.pastCycles.length === 0 ? (
            <div className="rounded-2xl p-6 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              No finalized historical cycles yet. Completed Weekly (Monday 12:00 AM IST) and Monthly/Overall (1st at 12:00 AM IST) archives appear here automatically.
            </div>
          ) : (
            <div className="space-y-4">
              {hub.pastCycles.map((cycle) => (
                <div
                  key={cycle.id}
                  className="rounded-2xl p-4 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-black uppercase text-amber-600 dark:text-amber-400">
                        {cycle.category} Cycle
                      </span>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        {cycle.cycleLabel}
                      </h3>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      Finalized: {formatIstDateTime(cycle.finalizedAt)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {cycle.winners.map((w) => (
                      <div
                        key={`${cycle.id}_${w.userId}_${w.rank}`}
                        className="rounded-xl p-3 bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div
                            data-no-translate="true"
                            translate="no"
                            className="font-black text-slate-900 dark:text-white truncate notranslate"
                          >
                            #{w.rank} {w.displayName}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {w.xp.toLocaleString()} XP
                          </div>
                        </div>
                        <div className="text-right shrink-0 text-[10px] font-black text-amber-600 dark:text-amber-400">
                          {w.proDays > 0 && w.plusDays > 0
                            ? `PRO ${w.proDays}d + PLUS ${w.plusDays}d`
                            : w.proDays > 0
                              ? `PRO ${w.proDays}d`
                              : `PLUS ${w.plusDays}d`}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* About & Rewards Luxury Modal */}
      {showAboutModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl bg-[#0B1020] text-slate-100 border border-amber-500/35 shadow-2xl">
            <div className="sticky top-0 z-10 px-6 py-4 bg-[#0B1020]/95 backdrop-blur border-b border-amber-500/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy size={18} className="text-amber-400" />
                <h2 className="text-base font-black text-white">{cms.aboutHeading}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAboutModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <p className="text-slate-300 leading-relaxed">{cms.aboutSummary}</p>

              {/* Benefits List */}
              <div className="space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <ShieldCheck size={14} />
                  <span>Official Rules & Automatic Protection</span>
                </h3>
                <ul className="space-y-1.5">
                  {cms.benefitsList.map((b, i) => (
                    <li key={i} className="flex items-start gap-2 text-slate-200">
                      <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Weekly Top 3 — Full Row & Column Table */}
              <div className="rounded-2xl overflow-hidden border border-amber-500/25">
                <div className="px-4 py-2.5 bg-amber-500/15 text-amber-300 font-black uppercase tracking-wider text-[11px] flex flex-wrap items-center justify-between gap-2">
                  <span>Weekly Top 3 — Automatic Membership Table</span>
                  <span className="text-[10px] font-semibold text-amber-200/80 normal-case">
                    Monday 12:00 AM IST – Wednesday 12:00 AM IST
                  </span>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.04] text-slate-400">
                    <tr>
                      <th className="px-4 py-2">Rank</th>
                      <th className="px-4 py-2">Membership</th>
                      <th className="px-4 py-2">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 tabular-nums">
                    {rules.weekly.map((r) => (
                      <tr key={r.rank}>
                        <td className="px-4 py-2 font-black text-white">Rank #{r.rank}</td>
                        <td
                          className={`px-4 py-2 font-bold uppercase ${
                            r.membershipType === 'pro' ? 'text-amber-300' : 'text-sky-300'
                          }`}
                        >
                          {r.membershipType} Membership
                        </td>
                        <td className="px-4 py-2 text-emerald-300 font-bold">
                          {Math.round(r.durationHours / 24)} Days ({r.durationHours} Hours)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Monthly Top 10 — Full Row & Column Table */}
              <div className="rounded-2xl overflow-hidden border border-sky-500/25">
                <div className="px-4 py-2.5 bg-sky-500/15 text-sky-300 font-black uppercase tracking-wider text-[11px] flex flex-wrap items-center justify-between gap-2">
                  <span>Monthly Top 10 — Automatic Membership Table</span>
                  <span className="text-[10px] font-semibold text-sky-200/80 normal-case">
                    Activates 1st of Every Month at 12:00 AM IST
                  </span>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.04] text-slate-400">
                    <tr>
                      <th className="px-4 py-2">Rank</th>
                      <th className="px-4 py-2">Membership</th>
                      <th className="px-4 py-2">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 tabular-nums">
                    {rules.monthly.map((r) => (
                      <tr key={r.rank}>
                        <td className="px-4 py-2 font-black text-white">Rank #{r.rank}</td>
                        <td
                          className={`px-4 py-2 font-bold uppercase ${
                            r.membershipType === 'pro' ? 'text-amber-300' : 'text-sky-300'
                          }`}
                        >
                          {r.membershipType} Membership
                        </td>
                        <td className="px-4 py-2 text-emerald-300 font-bold">
                          {r.durationDays} Days
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Overall Dual Membership Reward Table */}
              <div className="rounded-2xl overflow-hidden border border-amber-500/25">
                <div className="px-4 py-2.5 bg-amber-500/15 text-amber-300 font-black uppercase tracking-wider text-[11px]">
                  Overall Lifetime Top 10 — Simultaneous Dual Membership Table
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.04] text-slate-400">
                    <tr>
                      <th className="px-4 py-2">Rank</th>
                      <th className="px-4 py-2">PRO Membership</th>
                      <th className="px-4 py-2">PLUS Membership</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 tabular-nums">
                    {rules.overall.map((r) => (
                      <tr key={r.rank}>
                        <td className="px-4 py-2 font-black text-white">Rank #{r.rank}</td>
                        <td className="px-4 py-2 text-amber-300 font-bold">
                          {r.proDays > 0 ? `${r.proDays} Days` : 'Not Applicable'}
                        </td>
                        <td className="px-4 py-2 text-sky-300 font-bold">
                          {r.plusDays > 0 ? `${r.plusDays} Days` : 'Not Applicable'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* How to Earn XP */}
              <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-1.5">
                <div className="font-black text-amber-300 flex items-center gap-1.5">
                  <Zap size={14} />
                  <span>How Study XP Is Calculated</span>
                </div>
                <p className="text-slate-300">
                  Daily Login &amp; Streak: +{XP_RULES.DAILY_STREAK_BONUS} XP · Quiz Correct Answer: +
                  {XP_RULES.PER_CORRECT_ANSWER} XP · High Score Bonus: +{XP_RULES.HIGH_ACCURACY_BONUS} XP ·
                  Save Study Notes: +{XP_RULES.PER_SAVED_NOTE} XP (Unlimited — no daily cap).
                  Lifetime XP has NO upper limit and NEVER resets or decreases!
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
