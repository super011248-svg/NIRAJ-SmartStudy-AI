import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Crown,
  Target,
  Download,
  FileText,
  Flame,
  Gamepad2,
  Gift,
  HelpCircle,
  History,
  Lock,
  LogIn,
  Sparkles,
  Star,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { useUsageLimits, XpHistoryEntry, XpHistorySource } from '../lib/UsageLimitContext';
import { STUDY_BADGE_LEVELS, StudyBadgeLevel } from '../lib/studyBadges';
import { StudyBadgeEmblem } from './StudyBadgeEmblem';
import { CertificateModal } from './CertificateModal';
import { XP_RULES } from '../lib/levelLimits';

type ModalTab = 'levels' | 'history';
type HistoryFilter = 'all' | 'daily_streak' | 'quiz' | 'play_learn' | 'note' | 'bonuses';

function formatXpHistoryTimestamp(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getXpSourceMeta(source: XpHistorySource): {
  label: string;
  icon: React.ReactNode;
  badgeClass: string;
} {
  switch (source) {
    case 'daily_streak':
      return {
        label: 'Daily Streak',
        icon: <Flame size={15} className="text-amber-500" />,
        badgeClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60',
      };
    case 'quiz':
      return {
        label: 'Smart Quiz',
        icon: <HelpCircle size={15} className="text-emerald-500" />,
        badgeClass: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60',
      };
    case 'play_learn':
      return {
        label: 'Play & Learn',
        icon: <Gamepad2 size={15} className="text-teal-500" />,
        badgeClass: 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800/60',
      };
    case 'note':
      return {
        label: 'Study Notes',
        icon: <FileText size={15} className="text-blue-500" />,
        badgeClass: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800/60',
      };
    case 'scan':
      return {
        label: 'Question Scan',
        icon: <Camera size={15} className="text-sky-500" />,
        badgeClass: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800/60',
      };
    case 'daily_goal':
      return {
        label: 'Daily Goal',
        icon: <Target size={15} className="text-emerald-500" />,
        badgeClass: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60',
      };
    case 'achievement':
      return {
        label: 'Achievement',
        icon: <Award size={15} className="text-amber-500" />,
        badgeClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60',
      };
    case 'pro_bonus':
    case 'plus_bonus':
      return {
        label: 'Membership Bonus',
        icon: <Crown size={15} className="text-purple-500" />,
        badgeClass: 'bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800/60',
      };
    case 'google_welcome':
      return {
        label: 'Google Bonus',
        icon: <LogIn size={15} className="text-indigo-500" />,
        badgeClass: 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800/60',
      };
    case 'app_review':
      return {
        label: 'App Review',
        icon: <Star size={15} className="text-amber-500" />,
        badgeClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60',
      };
    case 'guest_welcome':
      return {
        label: 'Welcome Bonus',
        icon: <User size={15} className="text-slate-500" />,
        badgeClass: 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700',
      };
    default:
      return {
        label: 'Study XP',
        icon: <Sparkles size={15} className="text-blue-500" />,
        badgeClass: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800/60',
      };
  }
}

export const StudyBadgesModal: React.FC = () => {
  const navigate = useNavigate();
  const [certLevel, setCertLevel] = useState<StudyBadgeLevel | null>(null);
  const [activeTab, setActiveTab] = useState<ModalTab>('levels');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const {
    studyXp,
    currentBadge,
    nextBadge,
    xpToNextBadge,
    badgeProgressPercent,
    badgesModalOpen,
    closeBadgesModal,
    xpHistory,
    todayEarnedXp,
    dailyStreakXpClaimedToday,
  } = useUsageLimits();

  useEffect(() => {
    if (!badgesModalOpen) {
      setActiveTab('levels');
      setHistoryFilter('all');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeBadgesModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [badgesModalOpen, closeBadgesModal]);

  const filteredHistory = useMemo<XpHistoryEntry[]>(() => {
    if (historyFilter === 'all') return xpHistory;
    if (historyFilter === 'bonuses') {
      return xpHistory.filter((item) =>
        ['guest_welcome', 'google_welcome', 'plus_bonus', 'pro_bonus', 'app_review', 'other'].includes(
          item.source
        )
      );
    }
    return xpHistory.filter((item) => item.source === historyFilter);
  }, [xpHistory, historyFilter]);

  return (
    <>
      <AnimatePresence>
      {badgesModalOpen && (
        <div key="study-badges-modal" className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeBadgesModal}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="study-badges-modal-title"
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full max-w-2xl max-h-[90vh] bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-gray-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Sticky Modal Header */}
            <div className="px-5 py-4 sm:px-6 border-b border-gray-100 dark:border-gray-800 space-y-3 shrink-0 bg-white dark:bg-[#1a1a1a]">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2
                    id="study-badges-modal-title"
                    className="text-lg sm:text-xl font-black text-gray-900 dark:text-white tracking-tight truncate"
                  >
                    Study Levels &amp; Badges
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    Level {currentBadge.level} of {STUDY_BADGE_LEVELS.length} Unlocked · {studyXp.toLocaleString()} XP
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab((prev) => (prev === 'history' ? 'levels' : 'history'))}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black transition-colors border ${
                      activeTab === 'history'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60 hover:bg-blue-100 dark:hover:bg-blue-950/70'
                    }`}
                  >
                    <History size={14} />
                    <span>XP History</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeBadgesModal();
                      navigate('/leaderboard');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-colors"
                  >
                    <Trophy size={14} />
                    <span className="hidden sm:inline">Top 100</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeBadgesModal}
                    aria-label="Close Study Levels & Badges"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              {/* Compact Section Switcher: Levels & Badges | XP History */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-[#121212] border border-gray-200/70 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setActiveTab('levels')}
                  className={`py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                    activeTab === 'levels'
                      ? 'bg-white dark:bg-[#222222] text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                  }`}
                >
                  <Award size={14} className={activeTab === 'levels' ? 'text-amber-500' : ''} />
                  <span>Levels &amp; Badges</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                    activeTab === 'history'
                      ? 'bg-white dark:bg-[#222222] text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                  }`}
                >
                  <History size={14} className={activeTab === 'history' ? 'text-blue-500' : ''} />
                  <span>XP History</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-[10px] font-black tabular-nums">
                    {xpHistory.length}
                  </span>
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto p-5 sm:p-6 space-y-6">
              {activeTab === 'history' ? (
                /* Compact XP History System */
                <div className="space-y-4">
                  {/* Compact XP Summary Strip */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/50">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                        Total XP
                      </p>
                      <p className="text-base sm:text-lg font-black text-gray-900 dark:text-white tabular-nums mt-0.5">
                        {studyXp.toLocaleString()}
                      </p>
                    </div>

                    <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        Earned Today
                      </p>
                      <p className="text-base sm:text-lg font-black text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
                        +{todayEarnedXp.toLocaleString()} XP
                      </p>
                    </div>

                    <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        Daily Streak
                      </p>
                      <p className="text-xs sm:text-sm font-black text-amber-800 dark:text-amber-300 mt-1 flex items-center gap-1">
                        <Flame size={14} className="text-amber-500 shrink-0" />
                        <span className="truncate">
                          {dailyStreakXpClaimedToday ? `+${XP_RULES.DAILY_STREAK_BONUS} Claimed` : `+${XP_RULES.DAILY_STREAK_BONUS}/day`}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Category Filters */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'daily_streak', label: 'Daily Streak' },
                        { id: 'quiz', label: 'Smart Quiz' },
                        { id: 'play_learn', label: 'Play & Learn' },
                        { id: 'note', label: 'Study Notes' },
                        { id: 'bonuses', label: 'Bonuses' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setHistoryFilter(f.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors border ${
                          historyFilter === f.id
                            ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 border-gray-900 dark:border-white'
                            : 'bg-gray-50 dark:bg-[#141414] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* XP History Entries List */}
                  {filteredHistory.length === 0 ? (
                    <div className="p-7 rounded-2xl bg-gray-50 dark:bg-[#141414] border border-gray-200/80 dark:border-gray-800 text-center space-y-2.5">
                      <div className="w-11 h-11 rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                        <History size={20} />
                      </div>
                      <h4 className="text-sm font-black text-gray-900 dark:text-white">
                        No XP records in this category yet
                      </h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm mx-auto leading-relaxed">
                        Complete a Smart Quiz, save Study Notes, or keep your Daily Study Streak active to see every XP reward logged here with exact date &amp; time.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          closeBadgesModal();
                          navigate('/quiz');
                        }}
                        className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-colors"
                      >
                        <HelpCircle size={14} />
                        Practice Smart Quiz (+XP)
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredHistory.map((item) => {
                        const meta = getXpSourceMeta(item.source);
                        const timeLabel = formatXpHistoryTimestamp(item.timestamp);
                        return (
                          <div
                            key={item.id}
                            className="p-3.5 rounded-2xl bg-gray-50/80 dark:bg-[#141414] border border-gray-200/75 dark:border-gray-800 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.badgeClass}`}
                              >
                                {meta.icon}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="text-xs sm:text-sm font-black text-gray-900 dark:text-white truncate">
                                    {item.title}
                                  </p>
                                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-gray-200/70 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                                    {meta.label}
                                  </span>
                                </div>
                                <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5 leading-snug">
                                  {item.detail}
                                </p>
                                {timeLabel && (
                                  <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1 flex items-center gap-1 tabular-nums">
                                    <Clock size={10} />
                                    <span>{timeLabel}</span>
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="shrink-0 text-right">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-black tabular-nums">
                                +{item.amount} XP
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="pt-1 flex items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-gray-400">
                    <span>Showing latest {filteredHistory.length} XP records</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('levels')}
                      className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      ← Back to Levels &amp; Badges
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Current Level Highlight Banner */}
                  <div
                    className={`p-5 rounded-2xl border ${currentBadge.unlockedCardClass} space-y-4`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center justify-between gap-3 flex-1 min-w-0">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-16 h-16 rounded-2xl bg-white/90 dark:bg-gray-900/70 border border-white/80 dark:border-gray-700/80 shadow-sm flex items-center justify-center shrink-0">
                            <StudyBadgeEmblem level={currentBadge.level} size={52} />
                          </div>
                          <div className="min-w-0">
                            <p className={`text-xs font-black uppercase tracking-wider truncate ${currentBadge.accentText}`}>
                              Current Level · Level {currentBadge.level}
                            </p>
                            <h3 className="text-xl font-black text-gray-900 dark:text-white leading-tight mt-0.5 truncate">
                              {currentBadge.title}
                            </h3>
                            <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5 font-medium truncate">
                              {currentBadge.badgeName}
                            </p>
                          </div>
                        </div>

                        {/* Direct Current-Level Certificate Icon Button */}
                        <button
                          type="button"
                          onClick={() => setCertLevel(currentBadge)}
                          title={`View & Download Level ${currentBadge.level} Certificate`}
                          aria-label={`View and download Level ${currentBadge.level} Certificate`}
                          className="shrink-0 flex flex-col items-center justify-center gap-1 min-w-[60px] min-h-[60px] px-2.5 py-2 rounded-2xl bg-white/95 dark:bg-gray-900/85 border border-black/10 dark:border-white/15 shadow-sm hover:shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer group"
                        >
                          <div className="relative flex items-center justify-center">
                            <Award size={22} className={`${currentBadge.accentText} group-hover:scale-110 transition-transform`} />
                            <span className="absolute -bottom-1 -right-1.5 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                              <Download size={9} strokeWidth={3} />
                            </span>
                          </div>
                          <span className="text-[9px] font-black uppercase tracking-wider text-gray-800 dark:text-gray-100 leading-none">
                            Certificate
                          </span>
                        </button>
                      </div>

                      <div className="sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-black/10 dark:border-white/10 shrink-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          Total Study XP
                        </p>
                        <p className="text-2xl font-black text-gray-900 dark:text-white tabular-nums">
                          {studyXp.toLocaleString()} XP
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('history')}
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <History size={11} />
                          Check XP History →
                        </button>
                      </div>
                    </div>

                    {/* Progress Bar to Next Level */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        {nextBadge ? (
                          <>
                            <span className="text-gray-700 dark:text-gray-200">
                              Next: Level {nextBadge.level} · {nextBadge.title}
                            </span>
                            <span className="tabular-nums text-gray-900 dark:text-white">
                              {xpToNextBadge.toLocaleString()} XP remaining
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-amber-700 dark:text-amber-300">
                              Maximum Mastery Achieved
                            </span>
                            <span className="tabular-nums text-amber-700 dark:text-amber-300">
                              100% Complete
                            </span>
                          </>
                        )}
                      </div>
                      <div className="w-full h-2.5 bg-white/80 dark:bg-gray-900/70 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${badgeProgressPercent}%` }}
                          className={`h-full rounded-full transition-all duration-500 ${currentBadge.progressBarClass}`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
                        <span>{currentBadge.xpLabel}</span>
                        <span>{nextBadge ? nextBadge.xpLabel : '25,000+ XP'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Level 10 Automatic 1-Week Free Weekly Reward Callout */}
                  <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center gap-3 text-xs">
                    <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                      <Gift size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-amber-800 dark:text-amber-300">
                        Level 10 Grand Reward (25,000+ XP)
                      </p>
                      <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80">
                        Reach Level 10 to automatically unlock <strong>1 Week (7 Days) FREE Weekly Plus &amp; Pro Membership</strong>! Tap any unlocked Level Card below to generate your official QR-verified Certificate.
                      </p>
                    </div>
                  </div>

                  {/* Complete 10-Level Showcase Grid */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
                        All 10 Study Levels &amp; Certificates
                      </h4>
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 tabular-nums">
                        {currentBadge.level}/10 Unlocked · Tap Unlocked for Certificate
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {STUDY_BADGE_LEVELS.map((badge) => {
                        const unlocked = studyXp >= badge.minXp;
                        const isCurrent = badge.level === currentBadge.level;
                        const xpNeeded = Math.max(0, badge.minXp - studyXp);

                        const cardInner = (
                          <>
                            <div
                              className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 ${
                                unlocked
                                  ? 'bg-white/90 dark:bg-gray-900/70 border border-white/80 dark:border-gray-700/70 shadow-sm'
                                  : 'bg-gray-100 dark:bg-gray-800/60 border border-gray-200/70 dark:border-gray-700/50'
                              }`}
                            >
                              <StudyBadgeEmblem level={badge.level} size={44} locked={!unlocked} />
                            </div>

                            <div className="flex-1 min-w-0 text-left">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-[11px] font-black uppercase tracking-wider ${
                                    unlocked ? badge.accentText : 'text-gray-400 dark:text-gray-500'
                                  }`}
                                >
                                  Level {badge.level}
                                  {isCurrent ? ' · Current' : ''}
                                </span>
                                {unlocked ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                                    <CheckCircle2 size={13} />
                                    Unlocked
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-400 dark:text-gray-500 shrink-0">
                                    <Lock size={12} />
                                    Locked
                                  </span>
                                )}
                              </div>

                              <h5
                                className={`font-black text-sm mt-0.5 truncate ${
                                  unlocked
                                    ? 'text-gray-900 dark:text-white'
                                    : 'text-gray-500 dark:text-gray-400'
                                }`}
                              >
                                {badge.title}
                              </h5>

                              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                                {badge.badgeName}
                              </p>

                              <div className="mt-2 pt-2 border-t border-black/5 dark:border-white/5 flex items-center justify-between gap-2 text-[11px] tabular-nums">
                                <span className="font-bold text-gray-700 dark:text-gray-300">
                                  {badge.xpLabel}
                                </span>
                                {unlocked ? (
                                  <span className="inline-flex items-center gap-1 font-black text-blue-600 dark:text-blue-400">
                                    <Award size={12} />
                                    Certificate →
                                  </span>
                                ) : (
                                  <span className="font-semibold text-gray-500 dark:text-gray-400">
                                    Need {xpNeeded.toLocaleString()} XP
                                  </span>
                                )}
                              </div>
                            </div>
                          </>
                        );

                        return unlocked ? (
                          <button
                            key={badge.level}
                            type="button"
                            onClick={() => setCertLevel(badge)}
                            className={`p-4 rounded-2xl border transition-all flex items-start gap-3.5 hover:shadow-md active:scale-[0.99] cursor-pointer ${badge.unlockedCardClass} ${isCurrent ? badge.currentRingClass : ''}`}
                          >
                            {cardInner}
                          </button>
                        ) : (
                          <div
                            key={badge.level}
                            className="p-4 rounded-2xl border transition-all flex items-start gap-3.5 bg-gray-50/80 dark:bg-[#151515] border-gray-200/80 dark:border-gray-800"
                          >
                            {cardInner}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Complete English "How to Earn XP" Guide */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-gray-50 dark:bg-[#141414] border border-gray-200/80 dark:border-gray-800 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
                        <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-white">
                          How to Earn XP
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('history')}
                        className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <History size={11} />
                        View XP History
                      </button>
                    </div>

                    <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                      Earn Study XP automatically across NIRAJ SmartStudy AI to unlock Levels 1–10, official QR-verified Certificates, Top 100 Leaderboard rank, and the Level 10 1-Week Free Membership reward:
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#1b1b1b] border border-gray-200/70 dark:border-gray-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <User size={14} className="text-slate-500 shrink-0" />
                          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">Guest Account Login</span>
                        </div>
                        <span className="font-black text-blue-600 dark:text-blue-400 shrink-0 tabular-nums">+{XP_RULES.GUEST_WELCOME_BONUS} XP · 1x</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#1b1b1b] border border-gray-200/70 dark:border-gray-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <LogIn size={14} className="text-blue-500 shrink-0" />
                          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">Google Sign-In Bonus</span>
                        </div>
                        <span className="font-black text-blue-600 dark:text-blue-400 shrink-0 tabular-nums">+{XP_RULES.GOOGLE_WELCOME_BONUS} XP · 1x</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#1b1b1b] border border-gray-200/70 dark:border-gray-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Flame size={14} className="text-amber-500 shrink-0" />
                          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">Daily Login &amp; Study Streak</span>
                        </div>
                        <span className="font-black text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">+{XP_RULES.DAILY_STREAK_BONUS} XP / day</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#1b1b1b] border border-gray-200/70 dark:border-gray-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Star size={14} className="text-amber-500 shrink-0" />
                          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">Share App Feedback &amp; Rating</span>
                        </div>
                        <span className="font-black text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">+{XP_RULES.REVIEW_BONUS} XP · 1x</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#1b1b1b] border border-gray-200/70 dark:border-gray-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <HelpCircle size={14} className="text-emerald-500 shrink-0" />
                          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">Smart Quiz (80%+ gives +{XP_RULES.HIGH_ACCURACY_BONUS})</span>
                        </div>
                        <span className="font-black text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">+{XP_RULES.PER_CORRECT_ANSWER} XP / ans</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#1b1b1b] border border-gray-200/70 dark:border-gray-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Gamepad2 size={14} className="text-teal-500 shrink-0" />
                          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">Play &amp; Learn Arena (4 Offline Games)</span>
                        </div>
                        <span className="font-black text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">Up to +80 XP / game</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#1b1b1b] border border-gray-200/70 dark:border-gray-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText size={14} className="text-orange-500 shrink-0" />
                          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">Save Study Notes (Unlimited XP · No Cap)</span>
                        </div>
                        <span className="font-black text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">+{XP_RULES.PER_SAVED_NOTE} XP / note</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#1b1b1b] border border-gray-200/70 dark:border-gray-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Crown size={14} className="text-emerald-600 shrink-0" />
                          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">Plus Membership Activation</span>
                        </div>
                        <span className="font-black text-purple-600 dark:text-purple-400 shrink-0 tabular-nums">+{XP_RULES.PLUS_MEMBERSHIP_BONUS} XP · 1x</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#1b1b1b] border border-gray-200/70 dark:border-gray-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Crown size={14} className="text-amber-500 shrink-0" />
                          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">Pro Membership Activation</span>
                        </div>
                        <span className="font-black text-purple-600 dark:text-purple-400 shrink-0 tabular-nums">+{XP_RULES.PRO_MEMBERSHIP_BONUS} XP · 1x</span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}

      </AnimatePresence>

      {/* Dynamic Certificate Preview / Generator Modal */}
      {certLevel && (
        <CertificateModal
          open={Boolean(certLevel)}
          levelNumber={certLevel.level}
          onClose={() => setCertLevel(null)}
        />
      )}
    </>
  );
};

export const BadgeUnlockCelebration: React.FC = () => {
  const { badgeUnlockEvent, dismissBadgeUnlock, openBadgesModal } = useUsageLimits();
  const [certLevel, setCertLevel] = useState<StudyBadgeLevel | null>(null);

  return (
    <>
      <AnimatePresence>
        {badgeUnlockEvent && (
          <div key={`badge-unlock-${badgeUnlockEvent.badge.level}`} className="fixed inset-0 z-[85] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={dismissBadgeUnlock}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.9, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 18 }}
              transition={{ duration: 0.22 }}
              className="relative z-10 w-full max-w-sm bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-3xl p-6 shadow-2xl text-center space-y-4"
            >
              <button
                type="button"
                onClick={dismissBadgeUnlock}
                aria-label="Close celebration"
                className="absolute top-4 right-4 p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <X size={18} />
              </button>

              <div className="flex flex-col items-center pt-2">
                <motion.div
                  initial={{ scale: 0.7, rotate: -10 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                  className={`w-24 h-24 rounded-3xl border ${badgeUnlockEvent.badge.unlockedCardClass} flex items-center justify-center shadow-lg`}
                >
                  <StudyBadgeEmblem level={badgeUnlockEvent.badge.level} size={74} />
                </motion.div>

                <p className={`text-xs font-black uppercase tracking-widest mt-4 ${badgeUnlockEvent.badge.accentText}`}>
                  New Badge Unlocked · Level {badgeUnlockEvent.badge.level}
                </p>
                <h3 className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                  {badgeUnlockEvent.badge.title}
                </h3>
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mt-1">
                  {badgeUnlockEvent.badge.badgeName} · {badgeUnlockEvent.studyXp.toLocaleString()} XP
                </p>
              </div>

              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                Congratulations! Generate your official NIRAJ SmartStudy AI Certificate of Achievement for Level {badgeUnlockEvent.badge.level}, or keep climbing toward Level 10 for 1 Week FREE Plus &amp; Pro!
              </p>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const target = badgeUnlockEvent.badge;
                    dismissBadgeUnlock();
                    setCertLevel(target);
                  }}
                  className="w-full min-h-[44px] py-2.5 px-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-md"
                >
                  <Award size={15} />
                  Generate Level {badgeUnlockEvent.badge.level} Certificate
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      dismissBadgeUnlock();
                      openBadgesModal();
                    }}
                    className="min-h-[42px] py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Award size={14} />
                    All 10 Levels
                  </button>
                  <button
                    type="button"
                    onClick={dismissBadgeUnlock}
                    className="min-h-[42px] py-2 px-3 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-100 rounded-xl text-xs font-bold transition-colors"
                  >
                    Awesome!
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {certLevel && (
        <CertificateModal
          open={Boolean(certLevel)}
          levelNumber={certLevel.level}
          onClose={() => setCertLevel(null)}
        />
      )}
    </>
  );
};
