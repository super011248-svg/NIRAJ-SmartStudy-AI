import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  BrainCircuit,
  FileText,
  HelpCircle,
  ArrowRight,
  ChevronRight,
  Flame,
  Award,
  Languages,
  Volume2,
  Newspaper,
  Trophy,
  Layers,
  Sun,
  Sunset,
  Moon,
  Timer,
  Gamepad2,
  Sparkles,
  Target,
  Network,
  GraduationCap,
  Headphones,
  Library,
} from 'lucide-react';
import { Logo } from './Logo';
import { Link, useNavigate } from 'react-router-dom';
import { useLanguage } from '../lib/LanguageContext';
import { useAuth } from '../lib/AuthContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { AppFeatureId } from '../lib/levelLimits';
import { syncStreakStatus } from '../lib/studyUtils';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';
import { useOnlineStatus, getTimeOfDayGreeting } from '../lib/useOnlineStatus';
import { useAppConfig } from '../lib/appConfigService';
import { DailyGoalWidget } from './DailyGoalWidget';

interface HomeToolItem {
  featureId?: AppFeatureId | 'certificates' | 'leaderboard';
  name: string;
  path: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  iconSurface: string;
  desc: string;
  tier: 'core' | 'more';
}

export const Dashboard: React.FC = () => {
  const { t } = useLanguage();
  const { user, authReady, displayName: googleDisplayName } = useAuth();
  const { studyXp, currentBadge, openBadgesModal, guestId, guestUsername } = useUsageLimits();
  const { isAdminAuthenticated, openLoginModal } = useAdminAuth();
  const { config: appConfig, isFeatureEnabled } = useAppConfig();
  const isOnline = useOnlineStatus();
  const [timeGreeting, setTimeGreeting] = useState<string>(() => getTimeOfDayGreeting());
  const navigate = useNavigate();
  const lastBrandTapRef = useRef<number>(0);
  const uid = user?.uid;
  const canOpenAdminByDoubleTap = isVerifiedOwnerUser(user);

  useEffect(() => {
    const updateGreeting = () => setTimeGreeting(getTimeOfDayGreeting());
    updateGreeting();
    const timer = window.setInterval(updateGreeting, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleBrandBannerTap = () => {
    if (!canOpenAdminByDoubleTap) {
      lastBrandTapRef.current = 0;
      return;
    }
    const now = Date.now();
    if (now - lastBrandTapRef.current <= 420) {
      lastBrandTapRef.current = 0;
      if (isAdminAuthenticated) {
        navigate('/admin');
      } else {
        openLoginModal();
      }
    } else {
      lastBrandTapRef.current = now;
    }
  };

  const [streak, setStreak] = useState(0);

  useEffect(() => {
    if (!authReady) return;

    let cancelled = false;
    const syncStreak = async () => {
      try {
        const res = await syncStreakStatus(user);
        if (!cancelled) {
          setStreak(res.streak);
        }
      } catch (err) {
        console.error('Failed to sync streak stats:', err);
      }
    };

    syncStreak();

    const handleStreakEvent = (e: Event) => {
      const nextStreak = (e as CustomEvent<{ streak?: number }>)?.detail?.streak;
      if (typeof nextStreak === 'number' && !cancelled) {
        setStreak(nextStreak);
      }
    };
    window.addEventListener('niraj-streak-updated', handleStreakEvent);

    return () => {
      cancelled = true;
      window.removeEventListener('niraj-streak-updated', handleStreakEvent);
    };
  }, [authReady, uid, user]);

  const firstName = (googleDisplayName || user?.displayName)?.split(' ')[0] || guestUsername;

  const rawTools: HomeToolItem[] = [
    {
      featureId: 'scan',
      name: t('scan'),
      path: '/scan',
      icon: Camera,
      iconSurface: 'bg-blue-500 text-white shadow-sm',
      desc: 'Photo step-by-step solver',
      tier: 'core',
    },
    {
      featureId: 'doubt',
      name: t('ask'),
      path: '/doubt',
      icon: BrainCircuit,
      iconSurface: 'bg-purple-500 text-white shadow-sm',
      desc: '24/7 AI teacher doubt chat',
      tier: 'core',
    },
    {
      featureId: 'smart_quiz',
      name: `${t('smartQuiz')} & Exam`,
      path: '/quiz',
      icon: HelpCircle,
      iconSurface: 'bg-green-500 text-white shadow-sm',
      desc: 'CBT tests, PYQs & model sets',
      tier: 'core',
    },
    {
      name: 'Play & Learn',
      path: '/play-learn',
      icon: Gamepad2,
      iconSurface: 'bg-emerald-600 text-white shadow-sm',
      desc: '4 offline games with Study XP',
      tier: 'core',
    },
    {
      name: 'Book Library',
      path: '/book-library',
      icon: Library,
      iconSurface: 'bg-blue-600 text-white shadow-sm',
      desc: 'Class 1–12 books & solutions',
      tier: 'core',
    },
    {
      name: 'School Quiz',
      path: '/school-quiz',
      icon: GraduationCap,
      iconSurface: 'bg-indigo-600 text-white shadow-sm',
      desc: 'Class 1–12 subject & chapter quiz',
      tier: 'core',
    },
    {
      featureId: 'current_affairs',
      name: 'Current Affairs & GK',
      path: '/current-affairs',
      icon: Newspaper,
      iconSurface: 'bg-rose-600 text-white shadow-sm',
      desc: '2026 GK & exams',
      tier: 'more',
    },
    {
      featureId: 'summarizer',
      name: t('summarizer'),
      path: '/summarize',
      icon: FileText,
      iconSurface: 'bg-orange-500 text-white shadow-sm',
      desc: 'Notes & A4 PDF',
      tier: 'more',
    },
    {
      name: 'Pomodoro & Schedule',
      path: '/pomodoro',
      icon: Timer,
      iconSurface: 'bg-teal-600 text-white shadow-sm',
      desc: 'Focus timer & alarm',
      tier: 'more',
    },
    {
      featureId: 'study_diagram',
      name: 'Study Diagrams',
      path: '/diagrams',
      icon: Layers,
      iconSurface: 'bg-cyan-600 text-white shadow-sm',
      desc: '2D & 3D visuals',
      tier: 'more',
    },
    {
      featureId: 'voice_explain',
      name: t('voiceExplain') || 'Voice Explain',
      path: '/voice-learning',
      icon: Volume2,
      iconSurface: 'bg-indigo-600 text-white shadow-sm',
      desc: 'Listen & revise',
      tier: 'more',
    },
    {
      featureId: 'translator',
      name: t('translator'),
      path: '/translator',
      icon: Languages,
      iconSurface: 'bg-red-500 text-white shadow-sm',
      desc: 'Hindi & global',
      tier: 'more',
    },
    {
      featureId: 'certificates',
      name: t('certificates') || 'Certificates',
      path: '/certificates',
      icon: Award,
      iconSurface: 'bg-amber-600 text-white shadow-sm',
      desc: 'Verified level awards',
      tier: 'more',
    },
    {
      featureId: 'leaderboard',
      name: t('leaderboard') || 'Leaderboard',
      path: '/leaderboard',
      icon: Trophy,
      iconSurface: 'bg-yellow-600 text-white shadow-sm',
      desc: 'Live XP rankings',
      tier: 'more',
    },
    {
      name: 'Achievements',
      path: '/achievements',
      icon: Target,
      iconSurface: 'bg-emerald-600 text-white shadow-sm',
      desc: 'Daily goals & badges',
      tier: 'more',
    },
  ];

  const enabledTools = rawTools.filter((item) => isFeatureEnabled(item.featureId));
  const coreTools = enabledTools.filter((item) => item.tier === 'core');
  const moreTools = enabledTools.filter((item) => item.tier === 'more');

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  return (
    <div className="space-y-6 sm:space-y-7 pb-4">
      {/* Executive Welcome Bar */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            {timeGreeting.includes('Morning') ? (
              <Sun size={14} className="text-amber-500 shrink-0" />
            ) : timeGreeting.includes('Afternoon') ? (
              <Sun size={14} className="text-orange-500 shrink-0" />
            ) : timeGreeting.includes('Evening') ? (
              <Sunset size={14} className="text-rose-500 shrink-0" />
            ) : (
              <Moon size={14} className="text-indigo-400 shrink-0" />
            )}
            <span>{todayFormatted}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{appConfig.welcomeSubtitle || t('readyToStudy')}</span>
          </div>

          <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight text-balance">
            {isOnline ? timeGreeting : 'Welcome Back'},{' '}
            <span data-no-translate="true" translate="no" className="notranslate">
              {firstName}
            </span>
          </h1>

          {!user && (
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              Guest ID:{' '}
              <span data-no-translate="true" translate="no" className="font-semibold text-slate-700 dark:text-slate-300 notranslate">
                {guestId}
              </span>
            </p>
          )}
          {appConfig.heroDescription && (
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl">
              {appConfig.heroDescription}
            </p>
          )}
        </div>

        {/* Sleek Unified Hairline KPI Strip (Zero Pill Clutter) */}
        <div className="grid grid-cols-3 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200/85 dark:border-slate-800/90 divide-x divide-slate-200/80 dark:divide-slate-800/80 overflow-hidden shrink-0">
          <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 text-center">
            <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tabular-nums inline-flex items-center justify-center gap-1">
              <Flame
                size={14}
                className={streak > 0 ? 'text-amber-500 shrink-0' : 'text-slate-400 shrink-0'}
              />
              {streak.toLocaleString()}d
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Streak
            </p>
          </div>

          <button
            type="button"
            onClick={openBadgesModal}
            className="px-3.5 sm:px-5 py-2.5 sm:py-3 text-center hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            title="View Study Levels & XP History"
          >
            <p className="text-sm sm:text-base font-bold text-blue-600 dark:text-sky-400 tabular-nums whitespace-nowrap">
              {studyXp.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
              XP · Lvl {currentBadge.level}
            </p>
          </button>

          <Link
            to="/leaderboard"
            className="px-3.5 sm:px-5 py-2.5 sm:py-3 text-center hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            title="Open Leaderboard"
          >
            <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white inline-flex items-center justify-center gap-1">
              <Trophy size={14} className="text-amber-500 shrink-0" />
              Top 100
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Ranks
            </p>
          </Link>
        </div>
      </section>

      {/* Flagship Smart Flashcards & Daily Study Goal Hero */}
      <DailyGoalWidget />

      {/* New AI Study Tools Quick-Launch Strip */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Sparkles size={17} className="text-indigo-500 shrink-0" />
            AI Study Accelerators
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">6 smart tools</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {[
            {
              title: 'Weak-Area Coach',
              desc: 'Voice fix + retry',
              path: '/quiz?tab=coach',
              icon: Target,
              surface: 'bg-indigo-600 text-white',
            },
            {
              title: 'Snap-to-Study',
              desc: 'Photo → diagram',
              path: '/scan?mode=snap',
              icon: Camera,
              surface: 'bg-blue-600 text-white',
            },
            {
              title: 'Daily Audio Brief',
              desc: '2-min live news',
              path: '/current-affairs',
              icon: Headphones,
              surface: 'bg-rose-600 text-white',
            },
            {
              title: 'Mind-Map Explorer',
              desc: 'Tap nodes to listen',
              path: '/diagrams?mode=mindmap',
              icon: Network,
              surface: 'bg-cyan-600 text-white',
            },
            {
              title: 'Smart Flashcards',
              desc: 'Bilingual SM-2',
              path: '/flashcards',
              icon: Layers,
              surface: 'bg-emerald-600 text-white',
            },
            {
              title: 'Viva Simulator',
              desc: 'Mock oral exam',
              path: '/voice-assistant?mode=viva',
              icon: GraduationCap,
              surface: 'bg-amber-500 text-slate-950',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className="group min-h-[84px] flex flex-col justify-between p-3 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200/85 dark:border-slate-800/90 hover:border-indigo-400/70 dark:hover:border-sky-500/50 transition-all active:scale-[0.98]"
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${item.surface}`}>
                  <Icon size={17} />
                </div>
                <div className="mt-2.5 min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {item.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Core Study Tools (4 Balanced Focal Cards) */}
      {coreTools.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-baseline justify-between gap-2 px-0.5">
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Core Study Studio
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Most used tools
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {coreTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.path}
                  to={tool.path}
                  className="group flex flex-col justify-between p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200/85 dark:border-slate-800/90 hover:border-blue-400/70 dark:hover:border-sky-500/50 transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99]"
                >
                  <div>
                    <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center mb-3.5 ${tool.iconSurface}`}>
                      <Icon size={20} />
                    </div>
                    <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                      {tool.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {tool.desc}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs font-semibold text-slate-400 group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors">
                    <span>Open</span>
                    <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* More Practice & Revision Tools (Compact Scannable Grid) */}
      {moreTools.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-baseline justify-between gap-2 px-0.5">
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              More Study Tools
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {moreTools.length} modules
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {moreTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.path}
                  to={tool.path}
                  className="group flex items-center gap-3 p-3.5 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200/80 dark:border-slate-800/85 hover:border-slate-300 dark:hover:border-slate-700 transition-colors active:scale-[0.99] min-h-[64px]"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tool.iconSurface}`}>
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {tool.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {tool.desc}
                    </p>
                  </div>
                  <ChevronRight
                    size={16}
                    className="text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 group-hover:translate-x-0.5 transition-all shrink-0"
                  />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Executive Brand Footer Card */}
      <div
        onClick={handleBrandBannerTap}
        className={`relative overflow-hidden rounded-3xl bg-[#070B16] border border-slate-800/90 px-6 py-7 sm:py-8 text-white text-center select-none transition-transform ${
          canOpenAdminByDoubleTap ? 'cursor-pointer active:scale-[0.99]' : ''
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 top-1/2 -translate-y-1/2 w-56 h-56 rounded-full blur-3xl opacity-25"
          style={{ background: 'radial-gradient(circle, rgba(37,99,235,0.75) 0%, transparent 72%)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-1/2 -translate-y-1/2 w-56 h-56 rounded-full blur-3xl opacity-20"
          style={{ background: 'radial-gradient(circle, rgba(245,158,11,0.65) 0%, transparent 72%)' }}
        />
        <div className="relative z-10 flex flex-col items-center">
          <Logo size="lg" className="mb-3 shadow-xl" />
          <h4 className="text-lg sm:text-xl font-extrabold tracking-tight">
            <span className="text-white">NIRAJ </span>
            <span className="bg-gradient-to-r from-sky-400 via-blue-300 to-amber-300 bg-clip-text text-transparent">
              SmartStudy AI
            </span>
          </h4>
          <div
            aria-hidden="true"
            className="mt-2 mb-3 h-[1px] w-32 rounded-full opacity-80"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, #38BDF8 30%, #F8FAFC 50%, #FBBF24 70%, transparent 100%)',
            }}
          />
          <p className="text-xs sm:text-sm text-slate-300 font-medium">
            Crafted by{' '}
            <span data-no-translate="true" translate="no" className="font-bold text-amber-300 notranslate">
              Niraj Kumar Kannaujiya
            </span>
          </p>
          <p className="mt-1 text-[11px] font-medium tracking-wider text-slate-400">
            Founder &amp; Developer · Learn · Practice · Succeed
          </p>
        </div>
      </div>
    </div>
  );
};
