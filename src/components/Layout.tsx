import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Home, 
  BookOpen, 
  Camera, 
  Settings, 
  Menu, 
  X, 
  Moon, 
  Sun,
  LogOut,
  User,
  BrainCircuit,
  Calendar,
  FileText,
  HelpCircle,
  Volume2,
  Zap,
  Sparkles,
  WifiOff,
  Languages,
  Newspaper,
  Crown,
  Globe2,
  Coins,
  ExternalLink,
  MessageCircle,
  Award,
  Trophy,
  Layers,
  AudioLines,
  Timer,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { logOut } from '../firebase';
import { Logo } from './Logo';
import { useLanguage } from '../lib/LanguageContext';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { AppFeatureId } from '../lib/levelLimits';
import { HeaderUpgradeButton, UsageFeedbackOverlays } from './LevelLimitsUI';
import { ProfileAccountModal } from './ProfileAccountModal';
import { DraggableAiButton } from './DraggableAiButton';
import { PWAInstallButton } from './PWAInstallButton';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { NotificationBellButton } from './NotificationBellButton';
import { useOnlineStatus } from '../lib/useOnlineStatus';
import { useAppConfig } from '../lib/appConfigService';
import { OFFICIAL_WEBSITE_URL, WHATSAPP_CHANNEL_URL } from '../constants';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { t } = useLanguage();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });
  
  const location = useLocation();
  const navigate = useNavigate();
  const { user, displayName: googleDisplayName, photoURL: googlePhotoURL } = useAuth();
  const { activePlanConfig, credits } = useMembership();
  const { guestPhotoURL, guestUsername } = useUsageLimits();
  const { language } = useLanguage();
  const { config: appConfig, isFeatureEnabled } = useAppConfig();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isLangModalOpen, setIsLangModalOpen] = useState(false);

  useEffect(() => {
    const root = window.document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  const rawNavItems: Array<{
    name: string;
    path: string;
    icon: React.FC<{ size?: number; className?: string }>;
    featureId?: AppFeatureId | 'certificates' | 'leaderboard';
  }> = [
    { name: t('home'), path: '/', icon: Home },
    { name: 'Current Affairs & GK', path: '/current-affairs', icon: Newspaper, featureId: 'current_affairs' },
    { name: t('ai'), path: '/voice-assistant', icon: Zap, featureId: 'voice_assistant' },
    { name: t('ask'), path: '/doubt', icon: BrainCircuit, featureId: 'doubt' },
    { name: t('smartQuiz'), path: '/quiz', icon: HelpCircle, featureId: 'smart_quiz' },
    { name: t('scan'), path: '/scan', icon: Camera, featureId: 'scan' },
    { name: t('summarizer'), path: '/summarize', icon: FileText, featureId: 'summarizer' },
    { name: t('translator'), path: '/translator', icon: Languages, featureId: 'translator' },
    { name: 'AI Voice Studio', path: '/voice-studio', icon: AudioLines },
    { name: t('voiceExplain') || 'Voice Explain', path: '/voice-learning', icon: Volume2, featureId: 'voice_explain' },
    { name: 'NIRAJ Study Diagram', path: '/diagrams', icon: Layers, featureId: 'study_diagram' },
    { name: t('notes'), path: '/notes', icon: BookOpen },
    { name: 'Pomodoro & Timetable', path: '/pomodoro', icon: Timer },
    { name: t('certificates') || 'Certificates', path: '/certificates', icon: Award, featureId: 'certificates' },
    { name: t('leaderboard') || 'All Users Leaderboard', path: '/leaderboard', icon: Trophy, featureId: 'leaderboard' },
    { name: 'Plans & Membership', path: '/plans', icon: Crown },
    { name: t('settings'), path: '/settings', icon: Settings },
  ];
  const navItems = rawNavItems.filter((item) => isFeatureEnabled(item.featureId));

  const handleLogout = async () => {
    await logOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#121212] text-gray-900 dark:text-white transition-colors duration-300">
      {/* Offline Mode Indicator */}
      <AnimatePresence>
        {!isOnline && (
          <motion.div
            key="offline-banner"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-amber-600 text-white text-center px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <WifiOff size={14} className="shrink-0" />
            <span>Offline Mode Active · Study Notes, Verified GK Quiz, 8 Preset Diagrams &amp; Planner ready without internet</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Admin Maintenance Notice Banner */}
      {appConfig.maintenanceEnabled && appConfig.maintenanceMessage.trim() && (
        <div className="bg-amber-600 text-white text-center px-4 py-2 text-xs font-bold">
          {appConfig.maintenanceMessage}
        </div>
      )}

      {/* Live Admin Announcement Banner */}
      {appConfig.announcementEnabled && appConfig.announcementText.trim() && (
        <div
          className={`text-white text-center px-4 py-2 text-xs font-bold ${
            appConfig.announcementType === 'warning'
              ? 'bg-rose-600'
              : appConfig.announcementType === 'info'
                ? 'bg-blue-600'
                : 'bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600'
          }`}
        >
          {appConfig.announcementRoute ? (
            <Link to={appConfig.announcementRoute} className="hover:underline inline-flex items-center gap-1.5">
              <Sparkles size={13} />
              <span>{appConfig.announcementText}</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Sparkles size={13} />
              <span>{appConfig.announcementText}</span>
            </span>
          )}
        </div>
      )}

      {/* Top Bar */}
      <header className="sticky top-0 left-0 right-0 h-16 bg-white dark:bg-[#1e1e1e] border-b border-gray-200 dark:border-gray-800 z-40 flex items-center justify-between gap-1 px-2 sm:px-4">
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button 
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Open menu"
            className="p-1.5 sm:p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg lg:hidden shrink-0"
          >
            <Menu size={22} />
          </button>
          <div className="flex items-center gap-2 shrink-0">
            <Logo size="sm" className="sm:hidden" />
            <Logo size="md" className="hidden sm:block" />
            <h1 className="font-black text-lg hidden sm:block tracking-tighter">
              {appConfig.heroTitle || 'NIRAJ SmartStudy AI'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <PWAInstallButton variant="compact" />
          <Link
            to="/plans"
            title={`${activePlanConfig.name} Plan • ${credits.dailyRemaining}/${credits.dailyLimit} Daily AI Credits`}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-100 transition-colors shrink-0"
          >
            <Coins size={13} />
            <span>{credits.dailyRemaining}</span>
            <span className="opacity-75">• {activePlanConfig.name}</span>
          </Link>
          <button
            type="button"
            onClick={() => setIsLangModalOpen(true)}
            aria-label="Change language"
            title={`App UI Language: ${language}`}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-600 dark:text-gray-300 shrink-0"
          >
            <Globe2 size={19} />
          </button>
          <NotificationBellButton />
          <HeaderUpgradeButton />
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            aria-label="Toggle dark mode"
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg shrink-0"
          >
            {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button
            type="button"
            onClick={() => setIsProfileOpen((prev) => !prev)}
            aria-label="Open profile menu"
            title={user ? `${user.displayName || 'Profile'} · Click to manage account` : 'Guest Profile · Click to Sign In'}
            className={`ml-0.5 sm:ml-1 rounded-full p-0.5 shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              isProfileOpen
                ? 'ring-2 ring-blue-500'
                : 'hover:ring-2 hover:ring-blue-400/70'
            }`}
          >
            {user ? (
              <img
                src={
                  googlePhotoURL ||
                  user.photoURL ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(googleDisplayName || user.displayName || 'Student')}`
                }
                alt="Profile"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full border border-gray-200 dark:border-gray-700 object-cover"
              />
            ) : guestPhotoURL ? (
              <img
                src={guestPhotoURL}
                alt={guestUsername}
                className="w-8 h-8 rounded-full border border-blue-400 dark:border-blue-600 object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center justify-center">
                <User size={16} />
              </div>
            )}
          </button>
        </div>
      </header>

      {/* Profile Account Popup */}
      <ProfileAccountModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        placement="top-right"
        showSettingsLink
      />

      {/* Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            key="sidebar-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/50 z-50 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={`fixed top-0 left-0 bottom-0 w-64 bg-white dark:bg-[#1e1e1e] border-r border-gray-200 dark:border-gray-800 z-50 transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-2 min-w-0">
            <Logo size="sm" />
            <span className="font-bold text-sm truncate">NIRAJ SmartStudy AI</span>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden p-2">
            <X size={20} />
          </button>
        </div>

        <nav className="p-4 space-y-1 overflow-y-auto h-[calc(100%-8.5rem)]">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setIsSidebarOpen(false)}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-colors text-sm ${
                location.pathname === item.path 
                  ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-semibold' 
                  : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400'
              }`}
            >
              <item.icon size={19} />
              <span className="truncate">{item.name}</span>
            </Link>
          ))}

          <div className="pt-3 mt-3 border-t border-gray-100 dark:border-gray-800 space-y-1">
            <a
              href={appConfig.officialWebsiteUrl || OFFICIAL_WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Globe2 size={16} />
                Official Website
              </span>
              <ExternalLink size={13} />
            </a>
            <a
              href={appConfig.whatsappChannelUrl || WHATSAPP_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <MessageCircle size={16} />
                WhatsApp Channel
              </span>
              <ExternalLink size={13} />
            </a>
          </div>
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200 dark:border-gray-800">
          <button 
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-4 py-3 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-xl transition-colors"
          >
            <LogOut size={20} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="pt-4 sm:pt-6 lg:pl-64 min-h-screen">
        <div className="max-w-4xl mx-auto p-4 sm:p-6 pb-24 lg:pb-6">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/80 dark:bg-[#1e1e1e]/80 backdrop-blur-lg border-t border-gray-200 dark:border-gray-800 lg:hidden z-40 px-6 py-3 flex items-center justify-between shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        {[
          { icon: Home, path: '/', label: t('home') },
          { icon: BookOpen, path: '/notes', label: t('notes') },
          { icon: BrainCircuit, path: '/doubt', label: t('ask') },
          { icon: Settings, path: '/settings', label: t('settings') }
        ].map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex flex-col items-center gap-1 transition-colors ${
              location.pathname === item.path ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400'
            }`}
          >
            <item.icon size={20} className={location.pathname === item.path ? 'animate-bounce' : ''} />
            <span className="text-[10px] font-bold uppercase tracking-widest">{item.label}</span>
          </Link>
        ))}
      </nav>

      {/* Draggable Floating AI Assistant Shortcut */}
      <DraggableAiButton />

      {/* Level-Up Toast, XP Gain Toast & Daily Limit Modal */}
      <UsageFeedbackOverlays />

      {/* App UI Language Selector Modal */}
      <LanguageSelectorModal
        isOpen={isLangModalOpen}
        onClose={() => setIsLangModalOpen(false)}
        mode="app_ui"
        title="App UI Language"
      />
    </div>
  );
};
