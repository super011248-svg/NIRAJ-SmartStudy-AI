import React, { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Navigate,
  Link,
  useNavigate,
  useLocation
} from 'react-router-dom';
import {
  getRecentGoogleAccounts,
  logOut,
  removeRecentGoogleAccount,
  signIn,
  type RecentGoogleAccount,
} from './firebase';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { MembershipProvider } from './lib/MembershipContext';
import { UsageLimitProvider, useUsageLimits } from './lib/UsageLimitContext';
import { AdminAuthProvider, useAdminAuth } from './lib/AdminAuthContext';
import { AppConfigProvider } from './lib/appConfigService';
import { NotificationCenterProvider } from './lib/NotificationCenterContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AdminPaymentNotificationWatcher } from './components/AdminPaymentNotificationWatcher';
import { AchievementUnlockToast } from './components/AchievementUnlockToast';
import { VoiceStudioProvider } from './lib/VoiceStudioContext';
import { ExamModeProvider } from './lib/ExamModeContext';
import { DEFAULT_BLOCKED_MESSAGE_HI } from './lib/activityTracker';
import { SplashScreen, APP_ICON_PATH } from './components/SplashScreen';
import { isVerifiedOwnerUser } from './lib/ownerConfig';
import { motion, AnimatePresence } from 'motion/react';
import { LogIn, LogOut, ShieldOff } from 'lucide-react';

import { ScanQuestion } from './components/ScanQuestion';
import { DoubtChat } from './components/DoubtChat';
import { NotesSummarizer } from './components/NotesSummarizer';
import { QuizMode } from './components/QuizMode';
import { VoiceAssistant } from './components/VoiceAssistant';
import { VoiceLearning } from './components/VoiceLearning';
import { Translator } from './components/Translator';
import { NotesStorage } from './components/NotesStorage';
import { Settings } from './components/Settings';
import CurrentAffairsHub from './components/CurrentAffairsHub';
import { BookLibraryPage } from './components/BookLibraryPage';
import { SchoolQuizPage } from './components/SchoolQuizPage';
import MembershipPlansPage from './components/MembershipPlansPage';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminUserProfile } from './components/AdminUserProfile';
import CertificatesPage from './components/CertificatesPage';
import VerifyCertificatePage from './components/VerifyCertificatePage';
import { LegalPoliciesPage } from './components/LegalPoliciesPage';
import { LeaderboardPage } from './components/LeaderboardPage';
import { AchievementsPage } from './components/AchievementsPage';
import { StudyDiagramGenerator } from './components/StudyDiagramGenerator';
import { VoiceStudioPage } from './components/VoiceStudioPage';
import { PomodoroTimetablePage } from './components/PomodoroTimetablePage';
import { FlashcardsPage } from './components/FlashcardsPage';
import { PlayLearnArena } from './components/PlayLearnArena';

const SafeVoiceAssistant = () => (
  <ErrorBoundary>
    <VoiceAssistant />
  </ErrorBoundary>
);


const RouteLoadingFallback = () => (
  <div className="min-h-[60vh] flex items-center justify-center p-6">
    <div className="flex flex-col items-center gap-3 text-slate-400">
      <div className="w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      <span className="text-xs font-medium tracking-wide">Loading...</span>
    </div>
  </div>
);

// --- Login Screen ---
const LoginScreen = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentAccounts, setRecentAccounts] = useState<RecentGoogleAccount[]>(() =>
    getRecentGoogleAccounts()
  );
  const { guestId, guestUsername } = useUsageLimits();
  const navigate = useNavigate();

  const handleLogin = async (loginHint?: string) => {
    setLoading(true);
    setError(null);
    try {
      await signIn(loginHint ? { loginHint } : undefined);
      setRecentAccounts(getRecentGoogleAccounts());
      navigate('/');
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        console.error(err);
        setError(err.message || "Login failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const blockedLogoutNotice = (() => {
    if (typeof window === 'undefined') return '';
    try {
      return sessionStorage.getItem('niraj_blocked_logout_notice') || '';
    } catch {
      return '';
    }
  })();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#121212] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md space-y-8 text-center">
        <div className="flex flex-col items-center">
          <div
            className="w-24 h-24 rounded-full p-[2px] shadow-xl shadow-blue-500/25 mb-6"
            style={{
              background:
                'linear-gradient(135deg, rgba(56,189,248,0.85) 0%, rgba(15,23,42,0.95) 52%, rgba(251,191,36,0.85) 100%)',
            }}
          >
            <img
              src={APP_ICON_PATH}
              alt="NIRAJ SmartStudy AI"
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover bg-[#050814]"
            />
          </div>
          <h1 className="text-3xl font-bold">Welcome Back</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2">Sign in to sync your notes and progress</p>
        </div>

        <div className="space-y-4">
          {blockedLogoutNotice && (
            <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-2xl text-center space-y-1">
              <p className="text-xs font-extrabold text-red-700 dark:text-red-300">
                You Are Blocked (अकाउंट ब्लॉक है)
              </p>
              <p className="text-xs text-red-600 dark:text-red-300/90 leading-relaxed">
                {blockedLogoutNotice}
              </p>
            </div>
          )}

          <button 
            onClick={async () => {
              try {
                sessionStorage.removeItem('niraj_blocked_logout_notice');
              } catch {}
              await handleLogin();
            }}
            disabled={loading}
            className="w-full py-4 bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-2xl flex items-center justify-center gap-3 font-bold shadow-sm hover:shadow-md transition-all active:scale-95 disabled:opacity-50"
          >
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
            Continue with Google
          </button>

          {recentAccounts.length > 0 && (
            <div className="p-3 bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-gray-800 rounded-2xl text-left space-y-2">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 px-1">
                Saved Gmail Accounts on This Device
              </p>
              <div className="space-y-1.5">
                {recentAccounts.map((acc) => (
                  <div
                    key={acc.email}
                    className="flex items-center gap-2 p-2 rounded-xl bg-gray-50 dark:bg-[#141414] border border-gray-200/80 dark:border-gray-800"
                  >
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleLogin(acc.email)}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left hover:opacity-90 disabled:opacity-50"
                    >
                      <img
                        src={
                          acc.photoURL ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(acc.displayName)}`
                        }
                        alt={acc.displayName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover shrink-0 border border-gray-200 dark:border-gray-700"
                      />
                      <div className="min-w-0">
                        <p
                          data-no-translate="true"
                          translate="no"
                          className="text-xs font-bold text-gray-900 dark:text-white truncate notranslate"
                        >
                          {acc.displayName}
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                          {acc.email}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${acc.email}`}
                      onClick={() => setRecentAccounts(removeRecentGoogleAccount(acc.email))}
                      className="px-2 py-1 text-xs font-bold text-gray-400 hover:text-red-500 rounded-lg transition-colors shrink-0"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-2xl text-center"
            >
              <p className="text-xs text-red-600 dark:text-red-400 font-bold mb-2">{error}</p>
              <button 
                onClick={() => void handleLogin()}
                className="text-[10px] font-black uppercase tracking-widest text-blue-600 dark:text-blue-400 underline"
              >
                Try Again
              </button>
            </motion.div>
          )}
          
          <button 
            onClick={() => navigate('/')}
            className="w-full py-3.5 px-4 bg-gray-100/80 dark:bg-[#1a1a1a] hover:bg-gray-200/80 dark:hover:bg-[#242424] border border-gray-200/80 dark:border-gray-800 rounded-2xl text-gray-700 dark:text-gray-200 font-semibold hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            <span>Continue as Guest</span>
            <span className="block text-[11px] font-medium text-gray-500 dark:text-gray-400 mt-0.5">
              Name:{' '}
              <span data-no-translate="true" translate="no" className="notranslate">
                {guestUsername}
              </span>{' '}
              (editable in Profile)
            </span>
            <span className="block text-[10px] font-mono text-gray-400 dark:text-gray-500 mt-0.5">
              Permanent Guest ID: {guestId}
            </span>
          </button>
        </div>

        <div className="pt-6 space-y-2.5 text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] font-medium text-gray-500 dark:text-gray-400">
            <Link to="/privacy" className="hover:text-blue-600 dark:hover:text-blue-400 underline-offset-2 hover:underline">
              Privacy Policy
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/terms" className="hover:text-blue-600 dark:hover:text-blue-400 underline-offset-2 hover:underline">
              Terms
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/data-safety" className="hover:text-blue-600 dark:hover:text-blue-400 underline-offset-2 hover:underline">
              Data Safety
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/child-safety" className="hover:text-blue-600 dark:hover:text-blue-400 underline-offset-2 hover:underline">
              Child Safety
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/payment-policy" className="hover:text-blue-600 dark:hover:text-blue-400 underline-offset-2 hover:underline">
              Payment Policy
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/delete-account" className="text-red-500 hover:text-red-600 dark:text-red-400 underline-offset-2 hover:underline">
              Delete Account
            </Link>
          </div>
          <div className="flex items-center justify-center gap-2 text-xs text-gray-400">
            <span>NIRAJ SmartStudy AI</span>
            <span aria-hidden="true">·</span>
            <span>Learn · Practice · Succeed</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Blocked Account Gate (Real-time Admin Block Enforcement) ---
const BlockedAccountGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isBlocked, blockedReason, guestUsername } = useUsageLimits();
  const { user } = useAuth();
  const { isAdminAuthenticated, openLoginModal } = useAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const lastTapRef = useRef<number>(0);

  // Admin routes always remain accessible
  if (!isBlocked || location.pathname.startsWith('/admin')) {
    return <>{children}</>;
  }

  const canOpenAdminByDoubleTap = isVerifiedOwnerUser(user);

  const handleBrandTap = () => {
    if (!canOpenAdminByDoubleTap) {
      lastTapRef.current = 0;
      return;
    }
    const now = Date.now();
    if (now - lastTapRef.current <= 420) {
      lastTapRef.current = 0;
      if (isAdminAuthenticated) navigate('/admin');
      else openLoginModal();
    } else {
      lastTapRef.current = now;
    }
  };

  const hasCustomReason = Boolean(
    blockedReason &&
      blockedReason.trim().length > 0 &&
      blockedReason.trim() !== DEFAULT_BLOCKED_MESSAGE_HI
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0f1117] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white dark:bg-[#171a21] border border-red-200 dark:border-red-900/60 rounded-3xl p-7 text-center shadow-2xl space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center">
          <ShieldOff size={32} />
        </div>
        <div className="space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-red-600 dark:text-red-400">
            You Are Blocked
          </p>
          <h1 className="text-xl font-black text-slate-900 dark:text-white leading-snug">
            आपका अकाउंट ब्लॉक किया गया है
          </h1>
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 leading-relaxed bg-red-50/80 dark:bg-red-950/35 border border-red-200/80 dark:border-red-900/60 px-4 py-3.5 rounded-2xl">
            {DEFAULT_BLOCKED_MESSAGE_HI}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Account: <span className="font-semibold text-slate-700 dark:text-slate-200">{user?.email || guestUsername}</span>
          </p>
          {hasCustomReason && (
            <p className="text-xs bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 px-3.5 py-2.5 rounded-xl">
              <span className="font-bold">कारण / Note:</span> {blockedReason}
            </p>
          )}
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            You have been blocked by the administrator. We apologize for the inconvenience.
          </p>
        </div>
        <div className="space-y-2.5 pt-1">
          {user && (
            <button
              type="button"
              onClick={async () => {
                try {
                  sessionStorage.setItem(
                    'niraj_blocked_logout_notice',
                    hasCustomReason
                      ? `${DEFAULT_BLOCKED_MESSAGE_HI} (${blockedReason})`
                      : DEFAULT_BLOCKED_MESSAGE_HI
                  );
                } catch {}
                await logOut();
                navigate('/login');
              }}
              className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut size={16} />
              Log Out (लॉगआउट करें)
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              try {
                await signIn();
              } catch {
                // Ignore popup cancel
              }
            }}
            className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn size={16} />
            Switch Google Account
          </button>
        </div>
        <div
          onClick={handleBrandTap}
          className={`pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-400 select-none ${
            canOpenAdminByDoubleTap ? 'cursor-pointer' : ''
          }`}
        >
          NIRAJ SmartStudy AI
        </div>
      </div>
    </div>
  );
};

const PUBLIC_LEGAL_PATHS = new Set([
  '/privacy',
  '/terms',
  '/data-safety',
  '/child-safety',
  '/payment-policy',
  '/delete-account',
]);

const isPublicStandalonePath = (): boolean => {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname;
  return (
    p === '/v' ||
    p.startsWith('/v/') ||
    p.startsWith('/verify-certificate') ||
    PUBLIC_LEGAL_PATHS.has(p)
  );
};

// --- App Routes ---
const AppRoutes = () => {
  const isVerifyLanding = isPublicStandalonePath();
  const [showSplash, setShowSplash] = useState(() => {
    if (isVerifyLanding) return false;
    try {
      if (sessionStorage.getItem('niraj_splash_shown_v1') === 'true') {
        return false;
      }
    } catch {
      // ignore
    }
    return true;
  });
  const { user } = useAuth();

  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const timer = window.setTimeout(() => {
      import('./lib/bookLibraryOfflineCache')
        .then((mod) => mod.syncAllLibraryOfflineInBackground())
        .catch(() => undefined);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSplashComplete = () => {
    try {
      sessionStorage.setItem('niraj_splash_shown_v1', 'true');
    } catch {
      // ignore
    }
    setShowSplash(false);
  };

  return (
    <>
      <AnimatePresence>
        {showSplash && <SplashScreen key="splash-screen" onComplete={handleSplashComplete} />}
      </AnimatePresence>

      <Router>
        <AdminLoginModal />
        <AdminPaymentNotificationWatcher />
        <AchievementUnlockToast />
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            {/* Public QR Certificate Verification routes — instant load, zero login required */}
            <Route path="/v" element={<VerifyCertificatePage />} />
            <Route path="/v/:certificateId" element={<VerifyCertificatePage />} />
            <Route path="/verify-certificate" element={<VerifyCertificatePage />} />
            <Route path="/verify-certificate/:certificateId" element={<VerifyCertificatePage />} />

            {/* Public Google Play Store Compliance & Account Deletion routes */}
            <Route path="/privacy" element={<LegalPoliciesPage section="privacy" />} />
            <Route path="/terms" element={<LegalPoliciesPage section="terms" />} />
            <Route path="/data-safety" element={<LegalPoliciesPage section="data-safety" />} />
            <Route path="/child-safety" element={<LegalPoliciesPage section="child-safety" />} />
            <Route path="/payment-policy" element={<LegalPoliciesPage section="payment-policy" />} />
            <Route path="/delete-account" element={<LegalPoliciesPage section="delete-account" />} />

            <Route
              path="*"
              element={
                <BlockedAccountGate>
                  <Routes>
                    <Route path="/login" element={user ? <Navigate to="/" /> : <LoginScreen />} />
                    
                    <Route path="/" element={<Layout><Dashboard /></Layout>} />
                    <Route path="/scan" element={<Layout><ScanQuestion /></Layout>} />
                    <Route path="/doubt" element={<Layout><DoubtChat /></Layout>} />
                    <Route path="/summarize" element={<Layout><NotesSummarizer /></Layout>} />
                    <Route path="/quiz" element={<Layout><QuizMode /></Layout>} />
                    <Route path="/exam-mode" element={<Navigate to="/quiz?tab=exam" replace />} />
                    <Route path="/translator" element={<Layout><Translator /></Layout>} />
                    <Route path="/voice-assistant" element={<Layout><SafeVoiceAssistant /></Layout>} />
                    <Route path="/voice-studio" element={<Layout><VoiceStudioPage /></Layout>} />
                    <Route path="/voice-learning" element={<Layout><VoiceLearning /></Layout>} />
                    <Route path="/diagrams" element={<Layout><StudyDiagramGenerator /></Layout>} />
                    <Route path="/notes" element={<Layout><NotesStorage /></Layout>} />
                    <Route path="/study-notes" element={<Navigate to="/quiz?tab=exam" replace />} />
                    <Route path="/flashcards" element={<Layout><FlashcardsPage /></Layout>} />
                    <Route path="/play-learn" element={<Layout><PlayLearnArena /></Layout>} />
                    <Route path="/pomodoro" element={<Layout><PomodoroTimetablePage /></Layout>} />
                    <Route path="/storage" element={<Navigate to="/admin?tab=smart_storage" replace />} />
                    <Route path="/book-library" element={<Layout><BookLibraryPage /></Layout>} />
                    <Route path="/library" element={<Navigate to="/book-library" replace />} />
                    <Route path="/school-quiz" element={<Layout><SchoolQuizPage /></Layout>} />
                    <Route path="/current-affairs" element={<Layout><CurrentAffairsHub /></Layout>} />
                    <Route path="/certificates" element={<Layout><CertificatesPage /></Layout>} />
                    <Route path="/leaderboard" element={<Layout><LeaderboardPage /></Layout>} />
                    <Route path="/achievements" element={<Layout><AchievementsPage /></Layout>} />
                    <Route path="/plans" element={<Layout><MembershipPlansPage /></Layout>} />
                    <Route path="/settings" element={<Layout><Settings /></Layout>} />

                    <Route path="/admin" element={<AdminDashboard />} />
                    <Route path="/admin/users/:userId" element={<AdminUserProfile />} />

                    <Route path="*" element={<Navigate to="/" />} />
                  </Routes>
                </BlockedAccountGate>
              }
            />
          </Routes>
        </Suspense>
        </Router>
    </>
  );
};

// --- Main App ---
export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppConfigProvider>
          <MembershipProvider>
            <UsageLimitProvider>
              <AdminAuthProvider>
                <NotificationCenterProvider>
                  <ExamModeProvider>
                    <VoiceStudioProvider>
                      <AppRoutes />
                    </VoiceStudioProvider>
                  </ExamModeProvider>
                </NotificationCenterProvider>
              </AdminAuthProvider>
            </UsageLimitProvider>
          </MembershipProvider>
        </AppConfigProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

