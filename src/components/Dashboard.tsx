import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  BrainCircuit, 
  FileText, 
  HelpCircle, 
  Calendar, 
  ArrowRight,
  Zap,
  Award,
  Clock,
  Sparkles,
  Heart,
  Mic,
  Languages,
  BookOpen,
  Share2,
  Volume2,
  TrendingUp,
  Newspaper,
  Trophy,
  Crown,
  Coins,
  Globe2,
  MessageCircle,
  ExternalLink,
  Layers,
  AudioLines,
  Sun,
  Sunset,
  Moon,
  Timer,
  Search,
  X,
  Settings as SettingsIcon,
} from 'lucide-react';
import { Logo } from './Logo';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, limit } from 'firebase/firestore';
import { StudyNote } from '../types';
import { useLanguage } from '../lib/LanguageContext';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { AppFeatureId } from '../lib/levelLimits';
import {
  syncStreakStatus,
  toMillis,
  toDateSafe,
  getGuestNotes,
  getGuestQuizResults,
} from '../lib/studyUtils';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';
import { useOnlineStatus, getTimeOfDayGreeting } from '../lib/useOnlineStatus';
import { useAppConfig } from '../lib/appConfigService';
import { OFFICIAL_WEBSITE_URL, WHATSAPP_CHANNEL_URL } from '../constants';

export const Dashboard: React.FC = () => {
  const { t } = useLanguage();
  const { user, authReady, displayName: googleDisplayName } = useAuth();
  const { activePlanConfig, credits } = useMembership();
  const { studyXp, openLimitModal, openBadgesModal, guestId, guestUsername } = useUsageLimits();
  const { isAdminAuthenticated, openLoginModal } = useAdminAuth();
  const { config: appConfig, isFeatureEnabled } = useAppConfig();
  const isOnline = useOnlineStatus();
  const [timeGreeting, setTimeGreeting] = useState<string>(() => getTimeOfDayGreeting());
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const lastBrandTapRef = useRef<number>(0);
  const uid = user?.uid;
  const canOpenAdminByDoubleTap = isVerifiedOwnerUser(user);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const updateGreeting = () => setTimeGreeting(getTimeOfDayGreeting());
    updateGreeting();
    const timer = window.setInterval(updateGreeting, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleBrandBannerTap = () => {
    // Strictly allow double-tap admin access ONLY when signed in with Owner Gmail (nirajkannaujiya920@gmail.com)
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
  const [stats, setStats] = useState({
    streak: 0,
    notesCount: 0,
    quizzesCount: 0
  });
  const [recentNotes, setRecentNotes] = useState<StudyNote[]>([]);

  const handleShare = async (note: StudyNote) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: note.title,
          text: `Check out my study notes on "${note.title}":\n\n${note.summary || (typeof note.content === 'string' ? note.content.substring(0, 100) : '')}...`,
          url: window.location.origin
        });
      } catch (error) {
        console.log('Error sharing:', error);
      }
    }
  };

  useEffect(() => {
    if (!authReady) return;

    let cancelled = false;
    const syncStreak = async () => {
      try {
        const { streak } = await syncStreakStatus(user);
        if (!cancelled) {
          setStats((prev) => ({ ...prev, streak }));
        }
      } catch (err) {
        console.error('Failed to sync streak stats:', err);
      }
    };

    syncStreak();

    const handleStreakEvent = (e: Event) => {
      const nextStreak = (e as CustomEvent<{ streak?: number }>)?.detail?.streak;
      if (typeof nextStreak === 'number' && !cancelled) {
        setStats((prev) => ({ ...prev, streak: nextStreak }));
      }
    };
    window.addEventListener('niraj-streak-updated', handleStreakEvent);

    if (!uid) {
      const loadGuestStats = () => {
        const guestNotes = getGuestNotes();
        const guestQuizzes = getGuestQuizResults();
        setRecentNotes(guestNotes.slice(0, 3));
        setStats((prev) => ({
          ...prev,
          notesCount: guestNotes.length,
          quizzesCount: guestQuizzes.length,
        }));
      };
      loadGuestStats();
      window.addEventListener('niraj-notes-updated', loadGuestStats);
      window.addEventListener('niraj-quiz-updated', loadGuestStats);
      return () => {
        cancelled = true;
        window.removeEventListener('niraj-streak-updated', handleStreakEvent);
        window.removeEventListener('niraj-notes-updated', loadGuestStats);
        window.removeEventListener('niraj-quiz-updated', loadGuestStats);
      };
    }

    // Notes Activity (sort client-side to avoid Firestore composite index failures)
    const notesQuery = query(
      collection(db, 'notes'),
      where('userId', '==', uid),
      limit(100)
    );

    const unsubscribeNotes = onSnapshot(
      notesQuery,
      (snapshot) => {
        const notes = snapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() } as StudyNote))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setRecentNotes(notes.slice(0, 3));

        setStats((prev) => ({
          ...prev,
          notesCount: snapshot.size,
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notes');
      }
    );

    const quizQuery = query(
      collection(db, 'quizResults'),
      where('userId', '==', uid),
      limit(100)
    );

    const unsubscribeQuizzes = onSnapshot(
      quizQuery,
      (snapshot) => {
        setStats((prev) => ({ ...prev, quizzesCount: snapshot.size }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'quizResults');
      }
    );

    return () => {
      cancelled = true;
      window.removeEventListener('niraj-streak-updated', handleStreakEvent);
      unsubscribeNotes();
      unsubscribeQuizzes();
    };
  }, [authReady, uid, user]);

  const rawFeatures: Array<{
    featureId?: AppFeatureId | 'certificates' | 'leaderboard';
    name: string;
    path: string;
    icon: React.FC<{ size?: number; className?: string }>;
    color: string;
    desc: string;
    keywords: string;
  }> = [
    { featureId: 'scan', name: t('scan'), path: '/scan', icon: Camera, color: 'bg-blue-500', desc: '7-Part Photo Solver', keywords: 'scan photo homework math camera solver question' },
    { featureId: 'doubt', name: t('ask'), path: '/doubt', icon: BrainCircuit, color: 'bg-purple-500', desc: 'AI Teacher Chat', keywords: 'ask doubt teacher chat help question solution' },
    { featureId: 'smart_quiz', name: t('smartQuiz'), path: '/quiz', icon: HelpCircle, color: 'bg-green-500', desc: '15 Modes · Up to 100 Qs', keywords: 'quiz mcq exam test practice mock paper' },
    { featureId: 'current_affairs', name: 'Current Affairs & GK', path: '/current-affairs', icon: Newspaper, color: 'bg-rose-600', desc: 'Live 2026 GK, CMs & Exams', keywords: 'current affairs gk news upsc ssc railway exams' },
    { featureId: 'summarizer', name: t('summarizer'), path: '/summarize', icon: FileText, color: 'bg-orange-500', desc: '9 Modes + PDF Export', keywords: 'summarize notes pdf chapter revision short' },
    { name: 'Pomodoro & Timetable', path: '/pomodoro', icon: Timer, color: 'bg-teal-600', desc: 'Focus Timer, Loud Alarm & Schedule', keywords: 'pomodoro study timer alarm clock timetable schedule routine' },
    { featureId: 'study_diagram', name: 'NIRAJ Study Diagram', path: '/diagrams', icon: Layers, color: 'bg-cyan-600', desc: '2D, Handwritten & 3D Models', keywords: 'diagram 3d flowchart biology science mindmap chart' },
    { featureId: 'voice_explain', name: t('voiceExplain') || 'Voice Explain', path: '/voice-learning', icon: Volume2, color: 'bg-indigo-600', desc: 'Type topic or name & listen', keywords: 'voice explain audio listen speak topic lecture' },
    { featureId: 'translator', name: t('translator'), path: '/translator', icon: Languages, color: 'bg-red-500', desc: 'Indian & Global Languages', keywords: 'translator hindi english language translate' },
    { featureId: 'certificates', name: t('certificates') || 'Certificates', path: '/certificates', icon: Award, color: 'bg-amber-600', desc: 'QR-Verified Level Awards', keywords: 'certificate award badge level achievement qr' },
    { featureId: 'leaderboard', name: t('leaderboard') || 'All Users Leaderboard', path: '/leaderboard', icon: Trophy, color: 'bg-yellow-600', desc: 'Live All-Users XP Ranks', keywords: 'leaderboard rank top students xp competition' },
  ];
  const features = rawFeatures.filter((f) => isFeatureEnabled(f.featureId));

  // Complete searchable catalog for the top Home Search Bar (includes Live AI, Voice Studio, Notes, Storage, Plans, Settings, XP)
  const searchableTools: Array<{
    id: string;
    name: string;
    desc: string;
    icon: React.FC<{ size?: number; className?: string }>;
    color: string;
    keywords: string;
    path?: string;
    action?: () => void;
  }> = [
    ...(isFeatureEnabled('voice_assistant')
      ? [{
          id: 'live-ai',
          name: 'Talk to NIRAJ AI (Live Voice & Video Call)',
          desc: 'Live Voice Call, Video Call, Smart Whiteboard & Memory',
          icon: Mic,
          color: 'bg-amber-500',
          keywords: 'live ai voice assistant talk camera video call smart whiteboard teacher',
          path: '/voice-assistant',
        }]
      : []),
    ...features.map((f) => ({
      id: f.path,
      name: f.name,
      desc: f.desc,
      icon: f.icon,
      color: f.color,
      keywords: f.keywords,
      path: f.path,
    })),
    {
      id: 'voice-studio',
      name: 'AI Voice Studio & Voices',
      desc: 'NIRAJ VOICE, Indian Teachers & Global Voices',
      icon: AudioLines,
      color: 'bg-sky-600',
      keywords: 'voice studio niraj voice indian teacher global voices speech audio',
      path: '/voice-studio',
    },
    {
      id: 'saved-notes',
      name: t('notes') || 'Saved Notes',
      desc: 'Your saved chapters, summaries & study material',
      icon: BookOpen,
      color: 'bg-blue-600',
      keywords: 'notes saved library bookmarks revision',
      path: '/notes',
    },
    {
      id: 'plans',
      name: 'Plans & AI Credits',
      desc: `${activePlanConfig.name} Plan · Plus & Pro Subscriptions`,
      icon: Crown,
      color: 'bg-amber-500',
      keywords: 'plan membership subscription pro plus free credits upgrade pricing',
      path: '/plans',
    },
    {
      id: 'xp-levels',
      name: 'Study XP & Levels',
      desc: 'Levels 1–10, Badges & Level 10 Free Reward',
      icon: TrendingUp,
      color: 'bg-emerald-600',
      keywords: 'xp level badge master student reward progress',
      action: openBadgesModal,
    },
    {
      id: 'settings',
      name: t('settings') || 'Settings',
      desc: 'Account, Language, AI Voice Studio & Permissions',
      icon: SettingsIcon,
      color: 'bg-slate-700',
      keywords: 'settings language profile permissions account preferences',
      path: '/settings',
    },
  ];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSearchTools = normalizedQuery
    ? searchableTools.filter((item) =>
        `${item.name} ${item.desc} ${item.keywords}`.toLowerCase().includes(normalizedQuery)
      )
    : [];

  return (
    <div className="space-y-5">
      {/* Compact Active Membership & Daily Credits Strip (Above Search Bar) */}
      <Link
        to="/plans"
        className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50/80 dark:from-amber-950/35 dark:to-orange-950/20 border border-amber-200/90 dark:border-amber-800/60 hover:border-amber-400 dark:hover:border-amber-600 shadow-sm transition-all active:scale-[0.99] group"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Crown size={16} />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 truncate">
              Active Membership &amp; Credits
            </p>
            <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate tabular-nums">
              {activePlanConfig.name} Plan · {credits.dailyRemaining}/{credits.dailyLimit} Daily Credits
            </p>
          </div>
        </div>
        <ArrowRight size={15} className="text-amber-600 dark:text-amber-400 shrink-0 transition-transform group-hover:translate-x-0.5" />
      </Link>

      {/* Top Feature & Tool Search Bar (Above Good Morning / Greeting) */}
      <section ref={searchContainerRef} className="relative z-20">
        <div
          className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-white dark:bg-[#141824] border transition-all shadow-sm ${
            isSearchFocused
              ? 'border-blue-500 dark:border-blue-400 ring-2 ring-blue-500/15'
              : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <Search size={18} className="text-slate-400 dark:text-slate-500 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchFocused(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearchQuery('');
                setIsSearchFocused(false);
              } else if (e.key === 'Enter' && filteredSearchTools.length > 0) {
                const top = filteredSearchTools[0];
                setSearchQuery('');
                setIsSearchFocused(false);
                if (top.path) navigate(top.path);
                else if (top.action) top.action();
              }
            }}
            placeholder="Search tools & features (Scan, Quiz, Pomodoro, GK, Voice...)"
            aria-label="Search features and tools"
            className="w-full bg-transparent text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Instant Search Results Dropdown */}
        {isSearchFocused && normalizedQuery.length > 0 && (
          <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden max-h-80 overflow-y-auto">
            {filteredSearchTools.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredSearchTools.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setIsSearchFocused(false);
                      if (tool.path) navigate(tool.path);
                      else if (tool.action) tool.action();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 ${tool.color} rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm`}>
                        <tool.icon size={17} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {tool.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {tool.desc}
                        </p>
                      </div>
                    </div>
                    <ArrowRight size={15} className="text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="px-4 py-6 text-center">
                <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  No tool found for &ldquo;{searchQuery}&rdquo;
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Try Scan, Ask AI, Quiz, Pomodoro, GK, Diagram, or Voice Studio
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Welcome Header — Online: Good Morning/Afternoon/Evening/Night | Offline: Welcome Back */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {timeGreeting.includes('Morning') ? (
              <Sun className="w-5 h-5 text-amber-500 shrink-0" />
            ) : timeGreeting.includes('Afternoon') ? (
              <Sun className="w-5 h-5 text-orange-500 shrink-0" />
            ) : timeGreeting.includes('Evening') ? (
              <Sunset className="w-5 h-5 text-rose-500 shrink-0" />
            ) : (
              <Moon className="w-5 h-5 text-indigo-400 shrink-0" />
            )}
            <h2 className="text-2xl font-bold truncate">
              {isOnline ? timeGreeting : 'Welcome Back'},{' '}
              <span data-no-translate="true" translate="no" className="notranslate">
                {(googleDisplayName || user?.displayName)?.split(' ')[0] || guestUsername}
              </span>
              !
            </h2>
          </div>
          {!user && (
            <p className="text-[11px] font-mono text-gray-500 dark:text-gray-400 mt-0.5 truncate">
              Permanent Guest ID:{' '}
              <span
                data-no-translate="true"
                translate="no"
                className="font-semibold text-gray-700 dark:text-gray-300 notranslate"
              >
                {guestId}
              </span>
            </p>
          )}
          <p className="text-gray-500 dark:text-gray-400">
            {appConfig.welcomeSubtitle || t('readyToStudy')}
          </p>
          {appConfig.heroDescription && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-xl">
              {appConfig.heroDescription}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <div
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full font-bold text-sm transition-colors tabular-nums border ${
              stats.streak >= 7
                ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/35'
                : stats.streak > 0
                  ? 'bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border-orange-200/80 dark:border-orange-800/60'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Zap
              size={15}
              fill="currentColor"
              className={
                stats.streak >= 7
                  ? 'text-amber-500'
                  : stats.streak > 0
                    ? 'text-orange-500'
                    : 'text-slate-400'
              }
            />
            <span>{stats.streak.toLocaleString()} Day Streak</span>
          </div>
          <button
            type="button"
            onClick={openBadgesModal}
            title="View Study Levels & Badges"
            className="flex items-center gap-2 bg-blue-50 dark:bg-blue-950/35 hover:bg-blue-100 dark:hover:bg-blue-900/45 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60 px-3.5 py-1.5 rounded-full font-bold text-sm tabular-nums transition-colors"
          >
            <Award size={15} />
            <span>{studyXp.toLocaleString()} XP</span>
          </button>
          <Link
            to="/leaderboard"
            aria-label="Open Leaderboard"
            title="Open Leaderboard"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-500/35 transition-colors active:scale-95 shrink-0"
          >
            <Trophy size={16} />
          </Link>
        </div>
      </section>

      {/* Flagship Quick Access AI Assistant Hero */}
      <section>
        <div className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-sm">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 w-72 h-72 rounded-full blur-3xl opacity-25 dark:opacity-20"
            style={{ background: 'radial-gradient(circle, rgba(245,158,11,0.55) 0%, rgba(56,189,248,0.2) 55%, transparent 75%)' }}
          />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-xl">
              <div className="flex items-center gap-2.5">
                <Logo size="sm" className="border-amber-500/70" />
                <span className="text-xs font-semibold tracking-wide text-amber-600 dark:text-amber-400">
                  Live Voice &amp; Camera AI
                </span>
              </div>
              <h3 className="text-2xl sm:text-[1.7rem] font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight text-balance">
                Talk to NIRAJ AI
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Experience a natural human-like study session with live voice, camera vision, and long-term memory across every subject.
              </p>
            </div>
            <Link
              to="/voice-assistant"
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-2xl font-bold text-sm shadow-md shadow-amber-500/20 transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Mic size={18} />
              <span>Start Live Session</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* Main Features Grid */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Zap size={18} className="text-amber-500" />
            Quick Tools
          </h3>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {features.length + 1} Modules
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-4">
          {features.map((feature) => (
            <Link
              key={feature.path}
              to={feature.path}
              className="flex flex-col h-full p-4 sm:p-5 bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99] group"
            >
              <div className={`w-11 h-11 ${feature.color} rounded-xl flex items-center justify-center text-white mb-3.5 shadow-sm`}>
                <feature.icon size={21} />
              </div>
              <h4 className="font-bold text-sm sm:text-[15px] text-slate-900 dark:text-white mb-1 leading-snug">
                {feature.name}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {feature.desc}
              </p>
            </Link>
          ))}
          <button
            type="button"
            onClick={openBadgesModal}
            className="flex flex-col w-full h-full text-left p-4 sm:p-5 bg-white dark:bg-[#141824] border border-emerald-200/90 dark:border-emerald-800/60 hover:border-emerald-400 dark:hover:border-emerald-600 rounded-2xl transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99] group"
          >
            <div className="w-11 h-11 bg-emerald-600 rounded-xl flex items-center justify-center text-white mb-3.5 shadow-sm">
              <TrendingUp size={21} />
            </div>
            <h4 className="font-bold text-sm sm:text-[15px] mb-1 text-slate-900 dark:text-white leading-snug">
              Study XP &amp; Levels
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Unlock Levels 1–10, Certificates &amp; Level 10 1-Week Free Reward
            </p>
            <div className="mt-auto pt-3 flex items-center text-emerald-600 dark:text-emerald-400 text-xs font-bold">
              <span>How to Earn XP</span>
              <ArrowRight size={12} className="ml-1 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>
      </section>

      {/* Recent Activity */}
      <div className="grid gap-6">
        <section className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-6 border border-gray-200 dark:border-gray-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold flex items-center gap-2">
              <Clock size={20} className="text-blue-500" />
              {t('recentActivity')}
            </h3>
            <Link to="/notes" className="text-xs text-blue-600 dark:text-blue-400 font-bold">View All</Link>
          </div>
          <div className="space-y-3">
            {recentNotes.length > 0 ? (
              recentNotes.map((note, idx) => (
                <div key={`${note.id || 'recent-note'}-${idx}`} className="p-3 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-100 dark:border-gray-800 flex items-center justify-between group/item">
                  <div className="flex-1 min-w-0 pr-2">
                    <p className="font-medium text-sm line-clamp-1">{note.title}</p>
                    <p className="text-[10px] text-gray-400">
                      {toDateSafe(note.createdAt)?.toLocaleDateString() || 'Today'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => handleShare(note)}
                      className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors opacity-0 group-hover/item:opacity-100"
                      title="Share Note"
                    >
                      <Share2 size={14} />
                    </button>
                    <div className="text-[10px] bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full font-bold">
                      {note.subject}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-gray-500 text-center py-4 italic">{t('noActivity')}</p>
            )}
          </div>
        </section>

        {/* Flagship Executive Brand Showcase (Matches Splash Screen Sapphire/Gold Identity) */}
        <div
          onClick={handleBrandBannerTap}
          className={`relative overflow-hidden rounded-3xl bg-[#070B16] border border-slate-800/90 p-7 sm:p-8 text-white text-center select-none transition-transform ${
            canOpenAdminByDoubleTap ? 'cursor-pointer active:scale-[0.99]' : ''
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 top-1/2 -translate-y-1/2 w-56 h-56 rounded-full blur-3xl opacity-30"
            style={{ background: 'radial-gradient(circle, rgba(37,99,235,0.7) 0%, transparent 72%)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 top-1/2 -translate-y-1/2 w-56 h-56 rounded-full blur-3xl opacity-25"
            style={{ background: 'radial-gradient(circle, rgba(245,158,11,0.65) 0%, transparent 72%)' }}
          />
          <div className="relative z-10 flex flex-col items-center">
            <Logo size="lg" className="mb-3.5 shadow-xl" />
            <h4 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              <span className="text-white">NIRAJ </span>
              <span className="bg-gradient-to-r from-sky-400 via-blue-300 to-amber-300 bg-clip-text text-transparent">
                SmartStudy AI
              </span>
            </h4>
            <div
              aria-hidden="true"
              className="mt-2.5 mb-3.5 h-[1.5px] w-36 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, #38BDF8 30%, #F8FAFC 50%, #FBBF24 70%, transparent 100%)',
              }}
            />
            <p className="text-xs sm:text-sm text-slate-300 font-medium">
              Crafted by{' '}
              <span
                data-no-translate="true"
                translate="no"
                className="font-bold text-amber-300 notranslate"
              >
                Niraj Kumar Kannaujiya
              </span>
            </p>
            <p className="mt-1 text-[11px] font-medium tracking-wider text-slate-400">
              Founder &amp; Developer · Learn · Practice · Succeed
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
