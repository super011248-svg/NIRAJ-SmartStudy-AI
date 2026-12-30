import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  Bell, 
  Globe, 
  Star, 
  Info, 
  Shield,
  ChevronRight,
  LogOut,
  X,
  Heart,
  Volume2,
  ShieldCheck,
  Zap,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  User,
  Pencil,
  Mail,
  Copy,
  Check,
  Crown,
  Coins,
  ExternalLink,
  MessageCircle,
  Gift,
  Sun,
  Sunset,
  Moon,
  AudioLines,
  Trophy,
  Trash2,
  FileText,
  CreditCard,
  ShieldAlert,
  Database,
} from 'lucide-react';
import { PermissionManager } from './PermissionManager';
import { logOut } from '../firebase';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { checkApiStatus } from '../lib/gemini';
import { useLanguage } from '../lib/LanguageContext';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { useVoiceStudio } from '../lib/VoiceStudioContext';
import { SettingsLevelCard } from './LevelLimitsUI';
import { ProfileAccountModal } from './ProfileAccountModal';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { RATING_LABELS, submitAppRating } from '../lib/ratings';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';
import { PWAInstallButton } from './PWAInstallButton';
import { BindAccountCard } from './BindAccountCard';
import { OFFICIAL_WEBSITE_URL, WHATSAPP_CHANNEL_URL } from '../constants';

export const Settings: React.FC = () => {
  const { language, aiLanguage, t } = useLanguage();
  const isHi = language === 'hi';
  const { activePlanConfig, credits } = useMembership();
  const { selectedVoice } = useVoiceStudio();
  const [notifications, setNotifications] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('autoSpeak') || 'true');
    } catch {
      return true;
    }
  });
  const CONTACT_EMAIL = 'nirajsmartstudy.ai@gmail.com';
  const [showAbout, setShowAbout] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [showLevelPlanModal, setShowLevelPlanModal] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [showAppUiLanguage, setShowAppUiLanguage] = useState(false);
  const [showLanguage, setShowLanguage] = useState(false);
  const [showPermissions, setShowPermissions] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editGuestOnOpen, setEditGuestOnOpen] = useState(false);
  const [showRateModal, setShowRateModal] = useState(false);
  const [selectedStars, setSelectedStars] = useState<number>(0);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [reviewText, setReviewText] = useState<string>('');
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [rateThanks, setRateThanks] = useState(false);
  const [reviewBonusEarned, setReviewBonusEarned] = useState<number>(0);

  const handleCopyContactEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };
  const [apiStatus, setApiStatus] = useState<'checking' | 'connected' | 'busy' | 'error'>('checking');
  const [apiError, setApiError] = useState<string | null>(null);
  const { user, displayName: googleDisplayName, photoURL: googlePhotoURL } = useAuth();
  const resolvedAccountName = user
    ? (googleDisplayName || user.displayName || user.email?.split('@')[0] || 'Student').trim()
    : '';
  const resolvedGooglePhoto =
    googlePhotoURL ||
    user?.photoURL ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(resolvedAccountName || 'Student')}`;
  const {
    guestId,
    guestUsername,
    guestPhotoURL,
    awardAppReviewBonus,
    reviewXpBonusClaimed,
    currentBadge,
    studyXp,
  } = useUsageLimits();
  const { isAdminAuthenticated, openLoginModal } = useAdminAuth();
  const navigate = useNavigate();
  const lastBrandTapRef = useRef<number>(0);
  const [copiedGuestId, setCopiedGuestId] = useState(false);
  const canOpenAdminByDoubleTap = isVerifiedOwnerUser(user);

  const handleCopyGuestId = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(guestId);
      setCopiedGuestId(true);
      window.setTimeout(() => setCopiedGuestId(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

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

  const refreshApiStatus = React.useCallback(async () => {
    setApiStatus('checking');
    setApiError(null);
    const result = await checkApiStatus();
    setApiStatus(result.status);
    setApiError(result.connected ? null : (result.error || null));
  }, []);

  React.useEffect(() => {
    let active = true;
    checkApiStatus().then((result) => {
      if (!active) return;
      setApiStatus(result.status);
      setApiError(result.connected ? null : (result.error || null));
    });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await logOut();
    navigate('/login');
  };

  const handleRate = () => {
    setSelectedStars(0);
    setHoverStars(0);
    setReviewText('');
    setRatingSubmitted(false);
    setRatingError(null);
    setReviewBonusEarned(0);
    setShowRateModal(true);
  };

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStars < 1 || selectedStars > 5) {
      setRatingError('कृपया पहले 1 से 5 स्टार चुनें।');
      return;
    }
    setRatingSubmitting(true);
    setRatingError(null);
    try {
      await submitAppRating({
        rating: selectedStars,
        review: reviewText,
      });
      const bonusResult = await awardAppReviewBonus();
      setReviewBonusEarned(bonusResult.awarded ? bonusResult.earnedXp : 0);
      setRatingSubmitted(true);
      setRateThanks(true);
      window.setTimeout(() => setRateThanks(false), 4500);
    } catch (err: any) {
      setRatingError(err?.message || 'फीडबैक सबमिट नहीं हो पाया। कृपया दोबारा प्रयास करें।');
    } finally {
      setRatingSubmitting(false);
    }
  };

  const sections = [
    {
      title: t('preferences'),
      items: [
        { name: t('notifications'), icon: Bell, type: 'toggle', value: notifications, action: () => setNotifications(!notifications) },
        { name: t('autoSpeak'), icon: Volume2, type: 'toggle', value: autoSpeak, action: () => {
          const newValue = !autoSpeak;
          setAutoSpeak(newValue);
          localStorage.setItem('autoSpeak', JSON.stringify(newValue));
        } },
        { name: `${t('language')} (App UI)`, icon: Globe, type: 'select', value: language, action: () => setShowAppUiLanguage(true) },
        { name: 'AI Reply Language (Default)', icon: Globe, type: 'select', value: aiLanguage, action: () => setShowLanguage(true) },
        { name: 'AI Voice Studio', icon: AudioLines, type: 'select', value: selectedVoice?.personalityName || 'NIRAJ VOICE', noTranslateValue: true, action: () => navigate('/voice-studio') },
        { name: t('appPermissions'), icon: ShieldCheck, type: 'link', action: () => setShowPermissions(true) },
      ]
    },
    {
      title: t('support'),
      items: [
        { name: t('rateUs'), icon: MessageCircle, type: 'link', action: handleRate },
        { name: t('aboutApp'), icon: Info, type: 'link', action: () => setShowAbout(true) },
        { name: 'Contact Us (Gmail)', icon: Mail, type: 'link', action: () => setShowContact(true) },
      ]
    },
    {
      title: 'Policies & Account Safety (नीतियां व सुरक्षा)',
      items: [
        { name: 'Privacy Policy (गोपनीयता नीति)', icon: Shield, type: 'link', action: () => navigate('/privacy') },
        { name: 'Terms & Conditions (नियम व शर्तें)', icon: FileText, type: 'link', action: () => navigate('/terms') },
        { name: 'Data Safety Info (डेटा सुरक्षा)', icon: Database, type: 'link', action: () => navigate('/data-safety') },
        { name: 'Child & Student Safety (बाल सुरक्षा)', icon: ShieldAlert, type: 'link', action: () => navigate('/child-safety') },
        { name: 'Subscription & Payment Policy', icon: CreditCard, type: 'link', action: () => navigate('/payment-policy') },
        { name: 'Delete Account (अकाउंट डिलीट करें)', icon: Trash2, type: 'link', action: () => navigate('/delete-account') },
      ]
    }
  ];

  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTime(new Date());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const greetingInfo = useMemo(() => {
    const hour = currentTime.getHours();
    const rawName = (resolvedAccountName || guestUsername || 'Learner').trim();
    let displayFirstName = 'Learner';
    if (rawName) {
      if (!user && /^guest/i.test(rawName)) {
        displayFirstName = rawName;
      } else {
        const firstWord = rawName.split(/\s+/)[0] || rawName;
        displayFirstName = firstWord;
      }
    }

    const formattedDate = currentTime.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    });

    if (hour >= 5 && hour < 12) {
      return {
        label: 'Good Morning',
        name: displayFirstName,
        subtext: 'Wishing you a bright & productive study day!',
        dateText: formattedDate,
        Icon: Sun,
        badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-400/30',
        cardGradient:
          'from-amber-50 via-orange-50/70 to-white dark:from-amber-950/30 dark:via-[#1b1f29] dark:to-[#181b22] border-amber-200/80 dark:border-amber-500/25',
        iconBg: 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-amber-500/25',
      };
    }
    if (hour >= 12 && hour < 17) {
      return {
        label: 'Good Afternoon',
        name: displayFirstName,
        subtext: 'Keep your study focus sharp and momentum strong!',
        dateText: formattedDate,
        Icon: Sun,
        badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-400/30',
        cardGradient:
          'from-sky-50 via-blue-50/70 to-white dark:from-sky-950/30 dark:via-[#1b1f29] dark:to-[#181b22] border-sky-200/80 dark:border-sky-500/25',
        iconBg: 'bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sky-500/25',
      };
    }
    if (hour >= 17 && hour < 21) {
      return {
        label: 'Good Evening',
        name: displayFirstName,
        subtext: 'Great time to revise concepts & earn Study XP!',
        dateText: formattedDate,
        Icon: Sunset,
        badgeClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-400/30',
        cardGradient:
          'from-violet-50 via-fuchsia-50/60 to-white dark:from-violet-950/35 dark:via-[#1b1f29] dark:to-[#181b22] border-violet-200/80 dark:border-violet-500/25',
        iconBg: 'bg-gradient-to-br from-orange-500 to-violet-600 text-white shadow-violet-500/25',
      };
    }
    return {
      label: 'Good Night',
      name: displayFirstName,
      subtext: 'Late-night study session? Stay focused & rest well!',
      dateText: formattedDate,
      Icon: Moon,
      badgeClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-400/30',
      cardGradient:
        'from-indigo-50 via-slate-50 to-white dark:from-indigo-950/40 dark:via-[#181c26] dark:to-[#141720] border-indigo-200/80 dark:border-indigo-500/25',
      iconBg: 'bg-gradient-to-br from-indigo-500 to-slate-800 text-white shadow-indigo-500/25',
    };
  }, [currentTime, user, resolvedAccountName, guestUsername]);

  const GreetingIcon = greetingInfo.Icon;

  return (
    <div className="space-y-6 pb-10">
      {/* Dynamic Time-Based Personalized Greeting Banner */}
      <div
        className={`relative overflow-hidden rounded-3xl border bg-gradient-to-r ${greetingInfo.cardGradient} px-5 py-4 shadow-sm`}
      >
        <div className="flex items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-md ${greetingInfo.iconBg}`}
            >
              <GreetingIcon size={24} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-black uppercase tracking-wider ${greetingInfo.badgeClass}`}
                >
                  {greetingInfo.dateText}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-gray-900 dark:text-white truncate mt-0.5">
                {greetingInfo.label},{' '}
                <span
                  data-no-translate="true"
                  translate="no"
                  className="text-blue-600 dark:text-blue-400 notranslate"
                >
                  {greetingInfo.name}
                </span>
              </h1>
              <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
                {greetingInfo.subtext}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="text-2xl font-black leading-tight">{t('settings')}</h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            Manage your account and app preferences
          </p>
        </div>

        {/* Compact Master Student / Level, Certificates & Plan Trigger */}
        <button
          type="button"
          onClick={() => setShowLevelPlanModal(true)}
          aria-label="Open Study Level, Certificates and Membership Plan"
          className="inline-flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-300/80 dark:border-amber-600/50 hover:border-amber-400 dark:hover:border-amber-500 shadow-sm hover:shadow transition-all active:scale-[0.98] shrink-0"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <Trophy size={16} />
          </div>
          <div className="text-left leading-tight">
            <p className="text-xs font-extrabold text-amber-900 dark:text-amber-200 whitespace-nowrap">
              {currentBadge.title}
            </p>
            <p className="text-[10px] font-bold text-amber-700/90 dark:text-amber-400 tabular-nums whitespace-nowrap">
              Lvl {currentBadge.level} · {studyXp.toLocaleString()} XP
            </p>
          </div>
          <ChevronRight size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
        </button>
      </div>

      {rateThanks && (
        <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-2xl text-center text-xs font-bold text-green-700 dark:text-green-400">
          Thank you for sharing your feedback for NIRAJ SmartStudy AI!
        </div>
      )}

      {/* 1. Google / Guest Profile Card (FIRST AT THE TOP) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          setEditGuestOnOpen(false);
          setShowProfileModal(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setEditGuestOnOpen(false);
            setShowProfileModal(true);
          }
        }}
        aria-label="Manage account profile"
        className="w-full text-left bg-white dark:bg-[#1e1e1e] p-5 sm:p-6 rounded-3xl border border-gray-200 dark:border-gray-800 hover:border-blue-400 dark:hover:border-blue-500/60 shadow-sm hover:shadow-md transition-all active:scale-[0.99] flex items-center gap-4 group cursor-pointer"
      >
        {user ? (
          <img 
            src={resolvedGooglePhoto} 
            alt="Profile" 
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-full border-2 border-blue-500 p-0.5 object-cover shrink-0"
          />
        ) : guestPhotoURL ? (
          <img
            src={guestPhotoURL}
            alt={guestUsername}
            className="w-16 h-16 rounded-full border-2 border-blue-500 p-0.5 object-cover shrink-0"
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 border-2 border-blue-300 dark:border-blue-700 flex items-center justify-center shrink-0">
            <User size={28} />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <span className="inline-block text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
            {user ? 'Google Account' : 'Guest Account'}
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <h3
              data-no-translate="true"
              translate="no"
              className="font-bold text-lg truncate notranslate"
            >
              {user ? resolvedAccountName : guestUsername}
            </h3>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditGuestOnOpen(true);
                setShowProfileModal(true);
              }}
              title={user ? 'Edit Account Name' : 'Edit Guest Username'}
              aria-label={user ? 'Edit Account Name' : 'Edit Guest Username'}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-800/50 text-[11px] font-bold transition-colors shrink-0"
            >
              <Pencil size={11} />
              Edit
            </button>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
            {user?.email || 'Unique Guest Username · Tap Edit to change'}
          </p>
          {!user && (
            <div className="mt-1.5 flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-mono text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800/90 px-2 py-0.5 rounded-md truncate">
                Permanent ID:{' '}
                <span data-no-translate="true" translate="no" className="notranslate">
                  {guestId}
                </span>
              </span>
              <button
                type="button"
                onClick={handleCopyGuestId}
                title="Copy Permanent Guest ID"
                aria-label="Copy Permanent Guest ID"
                className="p-1 rounded-md text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors shrink-0"
              >
                {copiedGuestId ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
              </button>
            </div>
          )}
        </div>
        <span className="p-2 bg-gray-100 dark:bg-gray-800 group-hover:bg-blue-50 dark:group-hover:bg-blue-900/30 rounded-lg text-gray-500 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors shrink-0">
          <ChevronRight size={20} />
        </span>
      </div>

      {/* Bind Account (Convert Guest ID -> Google / Gmail with XP & Membership preserved) */}
      <BindAccountCard />

      {/* Install App (PWA Offline Access — Offline study pack auto-syncs silently in background) */}
      <PWAInstallButton variant="card" />

      {/* AI Status Card */}
      <div className="bg-white dark:bg-[#1e1e1e] p-6 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              apiStatus === 'connected' ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' : 
              apiStatus === 'busy' ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400' :
              apiStatus === 'error' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
            }`}>
              <Zap size={20} />
            </div>
            <div>
              <p className="text-xs font-black text-gray-400 uppercase tracking-widest">{t('aiStatus')}</p>
              <h4 className={`font-bold ${
                apiStatus === 'connected' ? 'text-green-600 dark:text-green-400' :
                apiStatus === 'busy' ? 'text-amber-600 dark:text-amber-400' :
                apiStatus === 'error' ? 'text-red-600 dark:text-red-400' : ''
              }`}>
                {apiStatus === 'connected' ? t('connected') : 
                 apiStatus === 'busy' ? 'BUSY — RETRY' :
                 apiStatus === 'error' ? t('error') : 'CHECKING...'}
              </h4>
            </div>
          </div>
          <button 
            onClick={refreshApiStatus}
            disabled={apiStatus === 'checking'}
            aria-label="Refresh AI connection status"
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors disabled:opacity-50"
          >
            <RefreshCw size={20} className={apiStatus === 'checking' ? 'animate-spin' : ''} />
          </button>
        </div>
        {apiError && apiStatus !== 'connected' && apiStatus !== 'checking' && (
          <div className="space-y-2 pt-1">
            <p className="text-xs text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-500/30 px-3 py-2.5 rounded-xl leading-relaxed font-medium">
              {isHi
                ? 'सर्वर व्यस्त है या दैनिक कोटा सीमा समाप्त हो गई है। कृपया नीचे दिए गए बटन से पुनः प्रयास करें या Native AI से सीधे पूछें।'
                : apiError}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={refreshApiStatus}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors shadow-sm"
              >
                <RefreshCw size={14} />
                {isHi ? 'पुनः प्रयास करें (Retry)' : 'Retry AI Connection'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/live-ai')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors shadow-sm"
              >
                <Zap size={14} />
                {isHi ? 'Native AI से पूछें' : 'Ask Native AI'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Settings Sections */}
      <div className="space-y-6">
        {sections.map((section, secIdx) => (
          <div key={`settings-sec-${secIdx}-${section.title}`} className="space-y-3">
            <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest px-2">{section.title}</h4>
            <div className="bg-white dark:bg-[#1e1e1e] rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
              {section.items.map((item, idx) => (
                <button
                  key={`settings-item-${secIdx}-${idx}-${item.name}`}
                  onClick={item.action}
                  className={`w-full flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${
                    idx !== section.items.length - 1 ? 'border-b border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 dark:bg-gray-800 rounded-xl flex items-center justify-center text-gray-500">
                      <item.icon size={20} />
                    </div>
                    <span className="font-bold">{item.name}</span>
                  </div>
                  
                  {item.type === 'toggle' && (
                    <div className={`w-12 h-6 rounded-full p-1 transition-colors ${item.value ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-700'}`}>
                      <div className={`w-4 h-4 bg-white rounded-full transition-transform ${item.value ? 'translate-x-6' : 'translate-x-0'}`} />
                    </div>
                  )}
                  
                  {item.type === 'select' && (
                    <span className="text-sm text-gray-400 flex items-center gap-1 max-w-[46%]">
                      <span
                        data-no-translate={(item as any).noTranslateValue ? 'true' : undefined}
                        translate={(item as any).noTranslateValue ? 'no' : undefined}
                        className={`truncate ${(item as any).noTranslateValue ? 'notranslate' : ''}`}
                      >
                        {item.value}
                      </span>
                      <ChevronRight size={16} className="shrink-0" />
                    </span>
                  )}
                  
                  {item.type === 'link' && <ChevronRight size={16} className="text-gray-300" />}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Official Website & WhatsApp Channel Links (Below Preferences, Permissions & About) */}
      <div className="space-y-3">
        <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest px-2">
          Official Links
        </h4>
        <div className="grid sm:grid-cols-2 gap-3">
          <a
            href={OFFICIAL_WEBSITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-blue-200 dark:border-blue-900/60 hover:border-blue-500 shadow-sm transition-all"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Globe size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-blue-600">Official Website</p>
                <p className="font-bold text-xs text-gray-900 dark:text-white truncate">niraj-smartstudy-ai-website</p>
              </div>
            </div>
            <ExternalLink size={15} className="text-blue-500 shrink-0" />
          </a>
          <a
            href={WHATSAPP_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-emerald-200 dark:border-emerald-900/60 hover:border-emerald-500 shadow-sm transition-all"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <MessageCircle size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-emerald-600">WhatsApp Channel</p>
                <p className="font-bold text-xs text-gray-900 dark:text-white truncate">Join Study Updates</p>
              </div>
            </div>
            <ExternalLink size={15} className="text-emerald-500 shrink-0" />
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button 
          onClick={handleLogout}
          className="w-full py-4 bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-red-100 dark:hover:bg-red-900/20 transition-all"
        >
          <LogOut size={20} />
          {t('signOut')}
        </button>
        <button
          onClick={() => navigate('/delete-account')}
          className="w-full py-4 bg-white dark:bg-[#1e1e1e] border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all"
        >
          <Trash2 size={18} />
          Delete Account
        </button>
      </div>

      {/* Branding */}
      <div
        onClick={handleBrandBannerTap}
        className={`text-center p-6 bg-gradient-to-r from-blue-600 to-purple-600 rounded-3xl text-white shadow-xl select-none transition-transform ${
          canOpenAdminByDoubleTap ? 'cursor-pointer active:scale-[0.99]' : ''
        }`}
      >
        <h4 className="text-lg font-black mb-1">NIRAJ SmartStudy AI</h4>
        <p className="text-xs opacity-95 flex items-center justify-center gap-1.5">
          {t('madeBy')} <span className="font-black text-yellow-300 tracking-wide">NIRAJ KUMAR KANNAUJIYA</span>
        </p>
        <div className="flex justify-center gap-1 mt-3">
          {[1,2,3,4,5].map(i => <Heart key={i} size={10} fill="currentColor" className="text-red-400" />)}
        </div>
      </div>

      <div className="text-center space-y-1">
        <p className="text-xs text-gray-400">{t('version')} 1.3.0 (SmartStudy AI)</p>
      </div>

      <div className="pt-8 border-t border-gray-100 dark:border-gray-800">
        <div
          onClick={handleBrandBannerTap}
          className={`p-8 bg-gradient-to-br from-blue-600 via-purple-600 to-pink-600 rounded-[2.5rem] text-white shadow-2xl shadow-blue-500/30 text-center relative overflow-hidden group select-none transition-transform ${
            canOpenAdminByDoubleTap ? 'cursor-pointer active:scale-[0.99]' : ''
          }`}
        >
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10" />
          <div className="relative z-10">
            <h4 className="text-2xl font-black mb-2 tracking-tighter">NIRAJ SmartStudy AI</h4>
            <div className="h-1 w-20 bg-yellow-400 mx-auto rounded-full mb-4 group-hover:w-32 transition-all duration-500" />
            <div className="space-y-3">
              <p className="text-sm font-bold opacity-95 flex flex-wrap items-center justify-center gap-2">
                Made with <Heart size={16} fill="white" className="text-red-400 animate-bounce" /> by
                <span className="bg-white/20 px-3.5 py-1 rounded-full backdrop-blur-md text-yellow-200 font-black text-xs uppercase tracking-widest">
                  Founder &amp; Developer
                </span>
              </p>
              <div className="pt-1">
                <p className="text-2xl font-black tracking-[0.18em] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.3)] uppercase">
                  NIRAJ KUMAR KANNAUJIYA
                </p>
                <p className="text-[11px] font-bold text-blue-100/85 uppercase tracking-[0.22em] mt-2">
                  Smart AI Learning Platform
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Modals */}
      <AnimatePresence>
        {showAbout && (
          <Modal key="settings-modal-about" title="About NIRAJ SmartStudy AI" onClose={() => setShowAbout(false)}>
            <div className="space-y-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300 max-h-[68vh] overflow-y-auto pr-2">
              {/* Creator Header */}
              <div className="p-4 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl text-white shadow-md">
                <p className="text-[11px] font-bold uppercase tracking-widest opacity-85">
                  Meet the Creator
                </p>
                <h4 className="font-black text-lg tracking-tight mt-0.5">
                  Niraj Kumar Kannaujiya
                </h4>
                <p className="text-xs opacity-90 mt-0.5">
                  Founder &amp; Developer of NIRAJ SmartStudy AI
                </p>
              </div>

              {/* About NIRAJ */}
              <div className="space-y-2">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  About NIRAJ
                </h4>
                <p>
                  NIRAJ SmartStudy AI को नीरज कुमार कन्नौजिया द्वारा विकसित किया गया है। वे उत्तर प्रदेश के मिर्ज़ापुर जिले के ग्राम रामपुर ढबही से संबंध रखते हैं और वर्तमान में वाराणसी में निवास करते हैं।
                </p>
                <p>
                  नीरज एक मेहनती, जिज्ञासु और नवाचार की सोच रखने वाले विद्यार्थी हैं। उन्होंने अपनी प्रारंभिक एवं माध्यमिक शिक्षा वाराणसी के प्रतिष्ठित शिक्षण संस्थानों—सरन अकादमी, नगर निगम हायर सेकेंडरी स्कूल (स्मार्ट स्कूल) और पीएम श्री गवर्नमेंट क्वींस इंटर कॉलेज—से प्राप्त की है। वर्तमान में भी वे पीएम श्री गवर्नमेंट क्वींस इंटर कॉलेज, वाराणसी में अपनी शिक्षा जारी रखे हुए हैं।
                </p>
                <p>
                  उन्हें टेक्नोलॉजी, आर्टिफिशियल इंटेलिजेंस (AI) और आधुनिक डिजिटल समाधानों के निर्माण में विशेष रुचि है। भले ही उन्हें पारंपरिक कोडिंग का अधिक अनुभव नहीं है, लेकिन अपनी रचनात्मक सोच, निरंतर सीखने की लगन और AI तकनीक की सहायता से वे अपने नए विचारों को वास्तविकता में बदलने का प्रयास करते हैं।
                </p>
              </div>

              {/* Achievements & Sports */}
              <div className="space-y-1.5">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  Achievements &amp; Sports
                </h4>
                <p>
                  नीरज कराटे में ब्लैक बेल्ट धारक हैं और ओपन नेशनल चैंपियनशिप में स्वर्ण पदक विजेता रह चुके हैं। खेलों में उनकी उपलब्धियाँ उनके अनुशासन, आत्मविश्वास, मेहनत और समर्पण को दर्शाती हैं।
                </p>
              </div>

              {/* Vision & Mission */}
              <div className="space-y-1.5">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  Vision &amp; Mission
                </h4>
                <p>
                  उनका उद्देश्य आर्टिफिशियल इंटेलिजेंस और आधुनिक तकनीक के माध्यम से शिक्षा को स्मार्ट, सरल, रोचक और सभी विद्यार्थियों के लिए सुलभ बनाना है।
                </p>
                <p>
                  इसी सोच के साथ उन्होंने NIRAJ SmartStudy AI की शुरुआत की, जहाँ विद्यार्थी अपने सवालों के जवाब प्राप्त कर सकते हैं और AI की सहायता से नए विषयों को आसानी से समझ सकते हैं।
                </p>
              </div>

              {/* Creator Message */}
              <div className="p-4 bg-blue-50/80 dark:bg-blue-950/30 rounded-2xl border border-blue-100 dark:border-blue-900/50 space-y-2">
                <h4 className="font-black text-blue-700 dark:text-blue-300 uppercase tracking-tight text-xs">
                  A Message from the Creator
                </h4>
                <p className="text-gray-700 dark:text-gray-200 italic">
                  &ldquo;मेरा मानना है कि सीखने की कोई सीमा नहीं होती। यदि सही मार्गदर्शन और सही तकनीक मिल जाए, तो हर विद्यार्थी अपनी क्षमता को पहचान सकता है।
                </p>
                <p className="text-gray-700 dark:text-gray-200 italic">
                  NIRAJ SmartStudy AI मेरा एक प्रयास है, ताकि तकनीक और शिक्षा को जोड़कर विद्यार्थियों के सीखने के अनुभव को बेहतर बनाया जा सके।&rdquo;
                </p>
                <p className="font-extrabold text-blue-700 dark:text-blue-300 text-xs pt-1">
                  Dream Big, Keep Learning &amp; Turn Your Ideas Into Reality!
                </p>
              </div>

              {/* All App Features & Newly Added Tools */}
              <div className="space-y-2.5">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  App Features &amp; Newly Added Tools
                </h4>
                <ul className="space-y-2 text-xs sm:text-sm">
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">AI Voice Studio (सभी 35 आवाज़ें + रियल प्रोफाइल फोटो):</span>{' '}
                    अब हर आवाज़ का अपना यूनिक प्रोफाइल फोटो है — डेवलपर की आधिकारिक <span className="font-semibold">NIRAJ AI (NIRAJ VOICE)</span> सभी Free व Paid यूज़र्स के लिए मुफ़्त है। साथ ही Indian Teachers (<span className="font-semibold">Sir / Mam</span> नाम के साथ), पुरुष, महिला, लड़कियाँ, छोटे बच्चे, कार्टून, ओरिजिनल स्टूडियो और ग्लोबल मल्टी-लैंग्वेज आवाज़ें Free (7), Plus (20) और Pro (सभी 35) प्लान के अनुसार उपलब्ध हैं। जिसे आप चुनते हैं, वही लाइव कॉल में अपनी असली आवाज़ और फोटो के साथ आता है!
                  </li>
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">Smart Translator (Text, Photo &amp; Camera + 4 Tone Styles):</span>{' '}
                    भारत की सभी भाषाओं और दुनिया की प्रमुख Global भाषाओं में Auto-Detect व वॉइस प्लेबैक के साथ तुरंत अनुवाद करें। <span className="font-semibold">प्राकृतिक (Natural)</span> टोन सभी Free यूज़र्स के लिए, <span className="font-semibold">सरल (Simple), औपचारिक (Formal) और फोटो/कैमरा अनुवाद</span> Plus व Pro मेंबर्स के लिए, तथा <span className="font-semibold">शैक्षणिक (Academic)</span> टोन Pro मेंबर्स के लिए उपलब्ध है।
                  </li>
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">NIRAJ Live AI (Voice Call Free · Live Video Call with Camera On/Off):</span>{' '}
                    रियल-टाइम Live Voice Call सभी विद्यार्थियों, अभिभावकों (Parents) और शिक्षकों (Teachers) के लिए मुफ़्त है। <span className="font-semibold">Live Video Call</span> (Plus &amp; Pro) में बड़ी स्क्रीन पर आपका चुना हुआ AI टीचर रहता है और आपका कैमरा बिना AI का चेहरा छिपाए अलग बॉक्स में दिखता है। आप कभी भी अपना <span className="font-semibold">Camera On / Off</span> कर सकते हैं — कैमरा बंद होने पर आपका अपना <span className="font-semibold">Profile Photo</span> (या फोटो न होने पर नाम का Short Letter/Initial) दिखाई देता है। यह ऐप बच्चों की सुरक्षा के लिए हमेशा सभ्य, सम्मानजनक और सही राह दिखाने वाली शिक्षा देता है।
                  </li>
                  <li className="p-2.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/25 border border-violet-200/70 dark:border-violet-800/50">
                    <span className="font-bold text-violet-900 dark:text-violet-200">Interactive Smart Whiteboard Classroom (Pro Membership Exclusive):</span>{' '}
                    Pro मेंबर्स के लिए लाइव डिजिटल स्मार्ट बोर्ड — जिस भी स्क्रीन (<span className="font-semibold">AI Screen</span> या <span className="font-semibold">Smart Whiteboard</span>) पर आप क्लिक करेंगे, वह तुरंत बड़ी फुल स्क्रीन हो जाएगी और दूसरी स्क्रीन छोटे बॉक्स में आ जाएगी! अब आप <span className="font-semibold">खुद बोर्ड पर हाथ से लिखकर या ड्रॉ करके AI टीचर से सवाल चेक</span> करवा सकते हैं (क्या सही है, क्या गलत है और आगे क्या करना है)। साथ ही बोलने पर मार्कर नोट्स, गणित सॉल्व, डायग्राम और <span className="font-semibold">&ldquo;बोर्ड साफ करो&rdquo;</span> बोलकर बोर्ड मिटाने की सुविधा।
                  </li>
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">Pomodoro Focus Timer, Loud Alarms &amp; 7-Day Study Timetable:</span>{' '}
                    कस्टम पोमोडोरो टाइमर, तेज़ स्टडी अलार्म ट्यून और इंटरैक्टिव 7-डे टाइम टेबल (Free: 4 विषय व 2 अलार्म; Plus: अनलिमिटेड विषय व 5 अलार्म; Pro: एम्बिएंट फोकस म्यूज़िक, एनालिटिक्स व एक्सपोर्ट/प्रिंट)।
                  </li>
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">Ask Doubt (Personal AI Teacher &amp; Scan-to-Solve):</span>{' '}
                    टीचर-स्टाइल में हिंदी, इंग्लिश, हिंग्लिश और कई भाषाओं में हर प्रश्न का स्टेप-बाय-स्टेप समाधान, किताब/कॉपी फोटो स्कैन सपोर्ट, मधुर वॉइस एक्सप्लेनेशन और नोट्स सेव विकल्प।
                  </li>
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">2D &amp; 3D AI Study Diagrams (Upgraded Daily Limits):</span>{' '}
                    साइंस, बायोलॉजी, फिजिक्स और ज्योग्राफी के HD 2D डायग्राम और इंटरैक्टिव 3D मॉडल बनाएं — अब बढ़ी हुई डेली लिमिट के साथ (Free: 2× 2D; Plus: 10× 2D व 5× 3D प्रतिदिन; Pro: 15× 2D व 10× 3D प्रतिदिन)।
                  </li>
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">Weekly, Monthly &amp; Overall Lifetime XP Leaderboard + Automatic Rewards:</span>{' '}
                    होम स्क्रीन पर Streak व XP के बगल में दिए गए Leaderboard आइकन से सीधे रैंकिंग देखें। Weekly (Top 3), Monthly (Top 10) और Overall Lifetime (Top 10 Dual PRO + PLUS) विजेताओं को बिना भुगतान के ऑटोमैटिक रिवॉर्ड मेंबरशिप, Hall of Fame और Past Winners Archive मिलता है।
                  </li>
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">Paid Membership Protection System &amp; Founder-Signed Certificates:</span>{' '}
                    आपका खरीदा हुआ Paid PLUS या PRO प्लान हमेशा सुरक्षित रहता है — लीडरबोर्ड रिवॉर्ड जीतने पर आपकी Paid वैलिडिटी कभी कम या रद्द नहीं होती। साथ ही Google नाम एडिट और स्पष्ट Founder सिग्नेचर वाले Membership व Level Certificates डाउनलोड करें।
                  </li>
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">Study XP, 10 Levels, Smart Quiz, Cloud Notes &amp; Splash Opening Audio:</span>{' '}
                    डेली स्ट्रीक, XP History, Subject/Mixed/GK/Current Affairs क्विज़, Mock Tests, PYQs, नोट्स समराइज़र, सुरक्षित क्लाउड नोट्स और प्रोफेशनल ओपनिंग एनिमेशन म्यूज़िक के साथ स्मूथ ऐप अनुभव।
                  </li>
                  <li className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200/70 dark:border-blue-800/50">
                    <span className="font-bold text-blue-900 dark:text-blue-200">6 New AI Study Accelerators (Smart Exam Tools):</span>{' '}
                    <span className="font-semibold">Adaptive Weak-Area Coach</span> (गलत प्रश्नों को ट्रैक करके वॉइस एक्सप्लेनेशन और टार्गेटेड रीट्राई), <span className="font-semibold">Snap-to-Study Camera Solver</span> (किताब/नोट्स फोटो → सारांश, डायग्राम, अनुवादित मुख्य शब्द व क्विक क्विज़), <span className="font-semibold">Daily Current Affairs Audio Brief</span> (2-मिनट का स्पोकन न्यूज़ डाइजेस्ट + 3 MCQs), <span className="font-semibold">Interactive Mind-Map Explorer</span> (हर नोड पर टैप करके वॉइस एक्सप्लेनेशन सुनें), <span className="font-semibold">Bilingual Spaced-Repetition Flashcards (SM-2)</span> और <span className="font-semibold">Live Oral Exam &amp; Viva Simulator</span>।
                  </li>
                  <li className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/50">
                    <span className="font-bold text-emerald-900 dark:text-emerald-200">Achievements, Daily Study Goals &amp; 16 Unlockable Badges:</span>{' '}
                    अलग <span className="font-semibold">Achievements</span> पेज पर अपने पॉइंट्स, 10 अनलॉकेबल लेवल्स, 3 डेली स्टडी गोल्स (<span className="font-semibold">Scan a Question, Complete a Quiz, Review 5 Cards</span>) और 16 बैज ट्रैक करें। हर सवाल स्कैन पर <span className="font-semibold">+20 XP</span>, हर डेली गोल पर <span className="font-semibold">+40 XP</span> और तीनों गोल पूरे करने पर <span className="font-semibold">+60 XP</span> बोनस व इंस्टेंट बैज अनलॉक नोटिफिकेशन मिलता है।
                  </li>
                  <li className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/70 dark:border-indigo-800/50">
                    <span className="font-bold text-indigo-900 dark:text-indigo-200">Guest Plus/Pro Checkout &amp; Bind Account (Guest → Gmail):</span>{' '}
                    अब Guest यूज़र्स भी बिना Google लॉगिन किए सीधे UPI स्क्रीनशॉट + UTR या 100% प्रोमो कोड से Plus/Pro मेंबरशिप खरीद सकते हैं। बाद में Settings या Checkout में <span className="font-semibold">Bind Account</span> दबाकर अपनी Guest ID को Gmail/Google अकाउंट में बदल सकते हैं — आपका पूरा Study XP, स्ट्रीक, बैज, नोट्स, फ्लैशकार्ड्स और एक्टिव/पेंडिंग मेंबरशिप सुरक्षित रूप से ट्रांसफर हो जाता है।
                  </li>
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">Faster Live AI Replies &amp; Up-to-Date Answers:</span>{' '}
                    तेज़ रिस्पॉन्स के साथ मधुर, स्वाभाविक आवाज़ में आमने-सामने बातचीत करें। इंटरनेट चालू रहने पर AI आज की ताज़ा ख़बरों, इवेंट्स और वास्तविक तथ्यों के साथ सटीक व तुरंत जवाब देता है।
                  </li>
                  <li className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#151821] border border-gray-100 dark:border-gray-800">
                    <span className="font-bold text-gray-900 dark:text-white">100% Automatic Offline Mode &amp; All Indian + Global Languages:</span>{' '}
                    इंटरनेट चालू रहने पर ऑफलाइन पैक बैकग्राउंड में अपने आप अपडेट होता है और नेट बंद होने पर ऑटोमैटिक ऑफलाइन चलता है (ताज़ा न्यूज़ को ऑफलाइन फ्लैशकार्ड मेमोरी से अलग रखा जाता है)। भारत की सभी भाषाओं व दुनिया की प्रमुख Global भाषाओं में App UI और लाइट/डार्क मोड सपोर्ट उपलब्ध है।
                  </li>
                </ul>
              </div>

              {/* Why Choose */}
              <div className="space-y-1.5 pb-1">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  Why Choose NIRAJ SmartStudy AI?
                </h4>
                <ul className="list-disc ml-5 space-y-1 text-xs sm:text-sm">
                  <li>छात्रों, अभिभावकों (Parents) और शिक्षकों (Teachers) के लिए सुरक्षित, सभ्य और भरोसेमंद मंच</li>
                  <li>AI आधारित स्मार्ट लर्निंग, मधुर आवाज़ और लाइव इंटरैक्टिव व्हाइटबोर्ड सहायता</li>
                  <li>एक ही ऐप में सभी ज़रूरी स्टडी टूल्स (All-in-One Study Solution)</li>
                  <li>स्कूल, बोर्ड और प्रतियोगी परीक्षाओं की तैयारी करने वाले हर छात्र के लिए उपयोगी</li>
                </ul>
              </div>

              {/* Contact Gmail */}
              <div className="p-3.5 bg-gray-50 dark:bg-[#151821] rounded-2xl border border-gray-200 dark:border-gray-800 space-y-2">
                <h4 className="font-black text-gray-900 dark:text-white text-xs uppercase tracking-tight">
                  Contact &amp; Support Gmail
                </h4>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('NIRAJ SmartStudy AI Support')}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline break-all"
                  >
                    <Mail size={14} className="shrink-0" />
                    <span>{CONTACT_EMAIL}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyContactEmail}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#1e222d] border border-gray-200 dark:border-gray-700 text-[11px] font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors shrink-0"
                  >
                    {copiedEmail ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                    <span>{copiedEmail ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>
          </Modal>
        )}

        {showPrivacy && (
          <Modal key="settings-modal-privacy" title="Privacy Policy – NIRAJ SmartStudy AI" onClose={() => setShowPrivacy(false)}>
            <div className="space-y-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300 max-h-[68vh] overflow-y-auto pr-2">
              <div className="p-4 bg-gradient-to-br from-slate-800 to-blue-900 rounded-2xl text-white shadow-md">
                <p className="text-[11px] font-bold uppercase tracking-widest opacity-80">
                  Privacy &amp; Data Protection
                </p>
                <h4 className="font-black text-base tracking-tight mt-0.5">
                  NIRAJ SmartStudy AI
                </h4>
                <p className="text-xs opacity-90 mt-1">
                  हम आपकी गोपनीयता (Privacy) और डेटा की सुरक्षा को सर्वोच्च प्राथमिकता देते हैं। यह नीति बताती है कि ऐप किस जानकारी का उपयोग कैसे करता है।
                </p>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  1. Information We Collect (एकत्र की जाने वाली जानकारी)
                </h4>
                <ul className="list-disc ml-5 space-y-1 text-xs sm:text-sm">
                  <li>
                    <span className="font-semibold text-gray-900 dark:text-white">अकाउंट जानकारी:</span>{' '}
                    Google लॉगिन करने पर आपका नाम, ईमेल और प्रोफ़ाइल फोटो; तथा Guest मोड में आपका यूनिक Guest यूज़रनेम (जिसे आप स्वयं बदल सकते हैं)।
                  </li>
                  <li>
                    <span className="font-semibold text-gray-900 dark:text-white">स्टडी प्रोग्रेस व नोट्स:</span>{' '}
                    आपका Study XP, लेवल, बैज, डेली स्ट्रीक, क्विज़ स्कोर, सेव किए गए नोट्स और ऐप उपयोग समय (Daily, Weekly व Monthly)।
                  </li>
                  <li>
                    <span className="font-semibold text-gray-900 dark:text-white">AI स्टडी एक्टिविटी:</span>{' '}
                    Ask Doubt, Live Voice Talk, Translator, Scan और Summarizer में किए गए स्टडी प्रश्न और उत्तर।
                  </li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  2. Camera, Microphone &amp; Storage Permissions
                </h4>
                <ul className="list-disc ml-5 space-y-1 text-xs sm:text-sm">
                  <li>
                    <span className="font-semibold text-gray-900 dark:text-white">Camera:</span>{' '}
                    केवल सवाल स्कैन करने (Scan &amp; Solve) और नोट्स की फोटो अपलोड करने के लिए।
                  </li>
                  <li>
                    <span className="font-semibold text-gray-900 dark:text-white">Microphone:</span>{' '}
                    केवल Live AI Voice Assistant और Voice Learning में आपकी आवाज़ सुनने के लिए।
                  </li>
                  <li>
                    <span className="font-semibold text-gray-900 dark:text-white">Storage &amp; Cloud Sync:</span>{' '}
                    आपके नोट्स, प्रोग्रेस और ऐप सेटिंग्स को सुरक्षित रखने के लिए।
                  </li>
                </ul>
                <p className="text-xs font-bold text-blue-600 dark:text-blue-400 pt-1">
                  आपकी अनुमति के बिना कोई भी कैमरा, माइक या निजी फ़ाइल एक्सेस नहीं की जाती।
                </p>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  3. AI Processing &amp; Usage
                </h4>
                <p className="text-xs sm:text-sm">
                  आपके प्रश्न, फोटो, टेक्स्ट और वॉइस इनपुट को सटीक उत्तर, अनुवाद, सारांश और क्विज़ तैयार करने के लिए सुरक्षित AI सर्वर के माध्यम से प्रोसेस किया जाता है। आपके डेटा का कोई अनुचित या व्यावसायिक दुरुपयोग नहीं किया जाता।
                </p>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  4. Data Security &amp; Cloud Protection
                </h4>
                <p className="text-xs sm:text-sm">
                  आपकी जानकारी को सुरक्षित क्लाउड प्रमाणीकरण (Authentication) और सख्त डेटाबेस सुरक्षा नियमों द्वारा संरक्षित किया जाता है, ताकि अनधिकृत एक्सेस से आपका डेटा सुरक्षित रहे। हम आपका व्यक्तिगत डेटा किसी तीसरे पक्ष को नहीं बेचते।
                </p>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  5. Account Safety &amp; Moderation
                </h4>
                <p className="text-xs sm:text-sm">
                  ऐप के सुरक्षित, स्वच्छ और शैक्षणिक वातावरण को बनाए रखने के लिए एडमिन किसी भी दुरुपयोग या नियम उल्लंघन की स्थिति में अकाउंट को अस्थायी रूप से ब्लॉक/अनब्लॉक करने या अनुचित रिकॉर्ड हटाने का अधिकार रखते हैं।
                </p>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight text-xs">
                  6. Your Controls &amp; Student Privacy
                </h4>
                <p className="text-xs sm:text-sm">
                  यह ऐप विद्यार्थियों की शिक्षा के लिए बनाया गया है। आप कभी भी अपने Google अकाउंट से साइन-आउट या स्विच कर सकते हैं, Guest यूज़रनेम एडिट कर सकते हैं, और अपने सेव किए गए नोट्स को प्रबंधित कर सकते हैं।
                </p>
              </div>

              <div className="p-4 bg-blue-50/70 dark:bg-blue-950/25 rounded-2xl border border-blue-100 dark:border-blue-900/50 space-y-2.5">
                <h4 className="font-black text-blue-700 dark:text-blue-300 text-xs uppercase tracking-tight">
                  7. Policy Updates &amp; Contact Us (संपर्क करें)
                </h4>
                <p className="text-xs leading-relaxed">
                  नई सुविधाओं के जुड़ने पर इस Privacy Policy में समय-समय पर सुधार किया जा सकता है। गोपनीयता, अकाउंट सहायता या किसी भी प्रश्न के लिए नीचे दिए गए आधिकारिक Gmail पर संपर्क करें:
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <a
                    href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Privacy Policy Inquiry – NIRAJ SmartStudy AI')}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline break-all"
                  >
                    <Mail size={14} className="shrink-0" />
                    <span>{CONTACT_EMAIL}</span>
                  </a>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyContactEmail}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#1b1f2a] border border-blue-200 dark:border-blue-800 text-[11px] font-bold text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
                    >
                      {copiedEmail ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                      <span>{copiedEmail ? 'Copied' : 'Copy'}</span>
                    </button>
                    <a
                      href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Privacy Policy Inquiry – NIRAJ SmartStudy AI')}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition-colors"
                    >
                      <Mail size={12} />
                      <span>Email</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </Modal>
        )}

        {showContact && (
          <Modal key="settings-modal-contact" title="Contact Support – NIRAJ SmartStudy AI" onClose={() => setShowContact(false)}>
            <div className="space-y-4 text-sm text-gray-600 dark:text-gray-300">
              <div className="p-4 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl text-white space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-widest opacity-80">
                  Official Support Gmail
                </p>
                <p className="text-base font-black break-all">{CONTACT_EMAIL}</p>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed">
                ऐप से जुड़ा कोई सुझाव, तकनीकी समस्या, अकाउंट सहायता या Privacy Policy से संबंधित प्रश्न हो, तो आप सीधे हमारे आधिकारिक Gmail पर ईमेल भेज सकते हैं।
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('NIRAJ SmartStudy AI – Support & Feedback')}`}
                  className="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <Mail size={15} />
                  <span>Send Email (Gmail)</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyContactEmail}
                  className="flex-1 py-3 px-4 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  {copiedEmail ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} />}
                  <span>{copiedEmail ? 'Gmail Copied!' : 'Copy Gmail Address'}</span>
                </button>
              </div>
              <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Official Links &amp; Community
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <a
                    href={OFFICIAL_WEBSITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 px-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Globe size={14} />
                    <span>Official Website</span>
                    <ExternalLink size={12} />
                  </a>
                  <a
                    href={WHATSAPP_CHANNEL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle size={14} />
                    <span>WhatsApp Channel</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            </div>
          </Modal>
        )}

        {showRateModal && (
          <Modal
            key="settings-modal-rate"
            title="Feedback"
            onClose={() => !ratingSubmitting && setShowRateModal(false)}
          >
            {ratingSubmitted ? (
              <div className="text-center py-4 space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/30 text-amber-500 flex items-center justify-center">
                  <CheckCircle2 size={34} />
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={24}
                      className={
                        star <= selectedStars
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-gray-300 dark:text-gray-700'
                      }
                    />
                  ))}
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-lg font-black text-gray-900 dark:text-white">
                    दिल से धन्यवाद! ({selectedStars}/5 Stars)
                  </h4>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                    आपका फीडबैक और सुझाव सुरक्षित रूप से डेवलपर तक पहुँच गए हैं। आपके सुझाव NIRAJ SmartStudy AI को और बेहतर बनाने में मदद करते हैं!
                  </p>
                </div>
                {reviewBonusEarned > 0 ? (
                  <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center gap-2 text-xs font-black text-emerald-700 dark:text-emerald-300">
                    <Gift size={16} className="shrink-0" />
                    <span>+{reviewBonusEarned} Study XP Feedback Bonus added automatically!</span>
                  </div>
                ) : (
                  <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                    One-time +20 XP feedback bonus was already claimed on this account.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setShowRateModal(false)}
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitRating} className="space-y-5">
                <div className="p-4 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl text-white text-center space-y-1 shadow-md">
                  <p className="text-[11px] font-bold uppercase tracking-widest opacity-90">
                    Feedback &amp; Suggestions · NIRAJ SmartStudy AI
                  </p>
                  <h4 className="font-black text-base">
                    अपना फीडबैक और सुझाव साझा करें
                  </h4>
                  <p className="text-xs opacity-90">
                    ऐप कैसा लगा, क्या बदलना चाहिए या क्या नया जोड़ना चाहिए — हमें बताएं!
                  </p>
                </div>

                {/* One-Time +20 XP Feedback Reward Banner */}
                <div
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                    reviewXpBonusClaimed
                      ? 'bg-gray-50 dark:bg-gray-800/60 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                      : 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {reviewXpBonusClaimed ? (
                    <>
                      <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
                      <span>One-time +20 XP Feedback Bonus already claimed (you can still share new suggestions)</span>
                    </>
                  ) : (
                    <>
                      <Gift size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Earn +20 Study XP automatically on your first feedback (one-time bonus)!</span>
                    </>
                  )}
                </div>

                {/* 5-Star Interactive Picker */}
                <div className="text-center space-y-2">
                  <div className="flex items-center justify-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (hoverStars || selectedStars);
                      return (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverStars(star)}
                          onMouseLeave={() => setHoverStars(0)}
                          onClick={() => {
                            setSelectedStars(star);
                            setRatingError(null);
                          }}
                          aria-label={`${star} star rating`}
                          className="p-1.5 rounded-xl transition-transform hover:scale-110 active:scale-95 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        >
                          <Star
                            size={34}
                            className={
                              active
                                ? 'text-amber-400 fill-amber-400 drop-shadow-xs transition-colors'
                                : 'text-gray-300 dark:text-gray-700 transition-colors'
                            }
                          />
                        </button>
                      );
                    })}
                  </div>
                  {(hoverStars || selectedStars) > 0 ? (
                    <p className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                      {hoverStars || selectedStars} / 5 Stars ·{' '}
                      {RATING_LABELS[hoverStars || selectedStars]}
                    </p>
                  ) : (
                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                      स्टार पर क्लिक करके अपनी रेटिंग चुनें (Tap a star to rate)
                    </p>
                  )}
                </div>

                {/* Review / Suggestions Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="app-review-textarea"
                      className="text-xs font-bold text-gray-800 dark:text-gray-200"
                    >
                      अपना फीडबैक और सुझाव लिखें (Your Feedback)
                    </label>
                    <span className="text-[11px] text-gray-400 tabular-nums">
                      {reviewText.length}/2000
                    </span>
                  </div>
                  <textarea
                    id="app-review-textarea"
                    rows={4}
                    maxLength={2000}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="ऐप कैसा लगा? इसमें क्या बदलना चाहिए, कौन-सा नया फीचर जोड़ना चाहिए या आपका कोई अच्छा सुझाव — यहाँ लिखें..."
                    className="w-full px-3.5 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#141720] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    Submitting as:{' '}
                    <span className="font-semibold text-gray-700 dark:text-gray-200">
                      {user?.displayName || user?.email || guestUsername}
                    </span>
                  </p>
                </div>

                {ratingError && (
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3 py-2 rounded-xl">
                    {ratingError}
                  </p>
                )}

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={ratingSubmitting}
                    onClick={() => setShowRateModal(false)}
                    className="px-4 py-3 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={ratingSubmitting || selectedStars < 1}
                    className="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-md transition-colors disabled:opacity-60"
                  >
                    {ratingSubmitting
                      ? 'Submitting...'
                      : selectedStars > 0
                        ? `Submit Feedback (${selectedStars}★)`
                        : 'Submit Feedback'}
                  </button>
                </div>
              </form>
            )}
          </Modal>
        )}

        {showPermissions && (
          <Modal key="settings-modal-permissions" title="Permissions" onClose={() => setShowPermissions(false)}>
            <PermissionManager />
          </Modal>
        )}

        {showLevelPlanModal && (
          <Modal
            key="settings-modal-level-plan"
            title={`${currentBadge.title} · Level, Certificates & Plan`}
            onClose={() => setShowLevelPlanModal(false)}
          >
            <div className="space-y-4">
              {/* Full Level, Study XP, Certificates & Top-100 Leaderboard Card */}
              <SettingsLevelCard />

              {/* Active Membership & Upgrade Plan Card */}
              <button
                type="button"
                onClick={() => {
                  setShowLevelPlanModal(false);
                  navigate('/plans');
                }}
                className="w-full text-left bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/20 p-4 rounded-2xl border border-amber-200 dark:border-amber-800/70 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Crown size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      Upgrade Plan &amp; Active Membership
                    </p>
                    <h4 className="font-black text-sm text-gray-900 dark:text-white truncate">
                      {activePlanConfig.name} Plan • {credits.dailyRemaining}/{credits.dailyLimit} Daily Credits
                    </h4>
                    <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
                      Weekly, Monthly &amp; Yearly Plus/Pro · Level 10 = 1 Week Free
                    </p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-amber-600 shrink-0" />
              </button>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Language Selector Modals (self-managed visibility outside AnimatePresence) */}
      <LanguageSelectorModal
        isOpen={showAppUiLanguage}
        onClose={() => setShowAppUiLanguage(false)}
        mode="app_ui"
        title="App UI Language"
      />

      <LanguageSelectorModal
        isOpen={showLanguage}
        onClose={() => setShowLanguage(false)}
        mode="ai_reply"
        title="Default AI Reply Language"
      />

      {/* Profile Account Popup */}
      <ProfileAccountModal
        isOpen={showProfileModal}
        onClose={() => {
          setShowProfileModal(false);
          setEditGuestOnOpen(false);
        }}
        placement="center"
        initialEditUsername={editGuestOnOpen}
      />
    </div>
  );
};

const Modal = ({ title, children, onClose }: { title: string, children: React.ReactNode, onClose: () => void }) => (
  <div className="fixed inset-0 z-[60] flex items-center justify-center p-6">
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="absolute inset-0 bg-black/60 backdrop-blur-sm"
    />
    <motion.div 
      initial={{ opacity: 0, scale: 0.9, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 20 }}
      className="bg-white dark:bg-[#1e1e1e] w-full max-w-lg max-h-[88vh] flex flex-col rounded-[32px] overflow-hidden shadow-2xl relative z-10"
    >
      <div className="p-5 sm:p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3 shrink-0">
        <h3 className="text-lg sm:text-xl font-black truncate">{title}</h3>
        <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors shrink-0">
          <X size={20} />
        </button>
      </div>
      <div className="p-5 sm:p-6 overflow-y-auto">
        {children}
      </div>
    </motion.div>
  </div>
);
