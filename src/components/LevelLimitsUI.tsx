import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crown,
  Download,
  Gift,
  Loader2,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import {
  SIGNED_IN_TIERS,
  TIER_CONFIG,
  TIER_ORDER,
  UserTier,
} from '../lib/levelLimits';
import { signIn } from '../firebase';
import {
  downloadLuxuryMembershipCertificate,
  formatBillingCycleLabel,
  formatMembershipDate,
  formatMembershipDateTime,
} from '../lib/membershipCertificateRenderer';
import { StudyBadgeEmblem } from './StudyBadgeEmblem';
import { BadgeUnlockCelebration, StudyBadgesModal } from './StudyBadgesModal';
import { CertificateModal } from './CertificateModal';

interface TierStyle {
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  textClass: string;
  subtleBgClass: string;
  borderClass: string;
  barClass: string;
}

const TIER_STYLES: Record<UserTier, TierStyle> = {
  guest: {
    icon: User,
    textClass: 'text-slate-600 dark:text-slate-300',
    subtleBgClass: 'bg-slate-100 dark:bg-slate-800/80',
    borderClass: 'border-slate-200 dark:border-slate-700',
    barClass: 'bg-slate-500',
  },
  free: {
    icon: Sparkles,
    textClass: 'text-blue-600 dark:text-blue-400',
    subtleBgClass: 'bg-blue-50 dark:bg-blue-950/40',
    borderClass: 'border-blue-200 dark:border-blue-800/70',
    barClass: 'bg-blue-600',
  },
  plus: {
    icon: TrendingUp,
    textClass: 'text-emerald-600 dark:text-emerald-400',
    subtleBgClass: 'bg-emerald-50 dark:bg-emerald-950/40',
    borderClass: 'border-emerald-200 dark:border-emerald-800/70',
    barClass: 'bg-emerald-600',
  },
  pro: {
    icon: Crown,
    textClass: 'text-amber-600 dark:text-amber-400',
    subtleBgClass: 'bg-amber-50 dark:bg-amber-950/40',
    borderClass: 'border-amber-200 dark:border-amber-800/70',
    barClass: 'bg-amber-500',
  },
};

export const HeaderUpgradeButton: React.FC = () => {
  const { tier, dailyRemaining, dailyLimit, openLimitModal } = useUsageLimits();

  const isDepleted = dailyRemaining === 0;
  const Icon = isDepleted ? Lock : tier === 'pro' ? Crown : TrendingUp;

  const stateClass = isDepleted
    ? 'border-red-300 dark:border-red-800/80 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60'
    : 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/55';

  return (
    <button
      type="button"
      onClick={() => openLimitModal('Membership & Daily Limits')}
      title={`${TIER_CONFIG[tier].name} Plan · ${dailyRemaining}/${dailyLimit} daily calls left · Upgrade Plus/Pro via Membership`}
      className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${stateClass}`}
    >
      <Icon
        size={14}
        className={
          isDepleted
            ? 'text-red-600 dark:text-red-400 shrink-0'
            : 'text-emerald-600 dark:text-emerald-400 shrink-0'
        }
      />
      <span>{tier === 'pro' ? 'Pro Active' : tier === 'plus' ? 'Plus Active' : 'Upgrade Plan'}</span>
    </button>
  );
};

export const SettingsLevelCard: React.FC = () => {
  const navigate = useNavigate();
  const [certModalOpen, setCertModalOpen] = useState(false);
  const {
    studyXp,
    currentBadge,
    nextBadge,
    xpToNextBadge,
    badgeProgressPercent,
    openBadgesModal,
  } = useUsageLimits();

  return (
    <div
      className={`w-full p-5 rounded-3xl border shadow-sm hover:shadow-md transition-all space-y-4 ${currentBadge.unlockedCardClass}`}
    >
      {/* Top Row: Level Identity (tap for Badges & Certificates) + Side Leaderboard Button */}
      <div className="flex items-start justify-between gap-2.5">
        <button
          type="button"
          onClick={openBadgesModal}
          aria-label="Open Study Levels, Titles, Badges & Certificates"
          className="flex items-center gap-3.5 min-w-0 flex-1 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-2xl"
        >
          <div className="w-14 h-14 rounded-2xl bg-white/95 dark:bg-gray-900/80 border border-white/80 dark:border-gray-700/70 shadow-sm flex items-center justify-center shrink-0">
            <StudyBadgeEmblem level={currentBadge.level} size={46} />
          </div>
          <div className="min-w-0">
            <p className={`text-[11px] font-black uppercase tracking-wider ${currentBadge.accentText}`}>
              Level {currentBadge.level} · {currentBadge.badgeName}
            </p>
            <h3 className="text-lg font-black text-gray-900 dark:text-white truncate mt-0.5">
              {currentBadge.title}
            </h3>
            <p className="text-xs font-black text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
              {studyXp.toLocaleString()} XP
              <span className="ml-1.5 text-[11px] font-semibold text-gray-500 dark:text-gray-400 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                · View Levels &amp; Certificates
              </span>
            </p>
          </div>
        </button>

        {/* Direct Certificate & Side Leaderboard Triggers */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setCertModalOpen(true)}
            title={`Download Level ${currentBadge.level} Certificate`}
            aria-label={`Download Level ${currentBadge.level} Certificate`}
            className="flex flex-col items-center justify-center gap-1 px-2.5 py-2.5 rounded-2xl bg-white/95 dark:bg-gray-900/85 border border-black/10 dark:border-white/15 hover:scale-105 active:scale-95 shadow-sm transition-all shrink-0"
          >
            <div className="relative flex items-center justify-center">
              <Award size={18} className={`${currentBadge.accentText} shrink-0`} />
              <span className="absolute -bottom-1 -right-1.5 w-3.5 h-3.5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                <Download size={8} strokeWidth={3} />
              </span>
            </div>
            <span className="text-[9px] font-black uppercase tracking-wider leading-none text-gray-800 dark:text-gray-100 whitespace-nowrap">
              Cert
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/leaderboard')}
            title="Open Top 100 Study XP Leaderboard"
            aria-label="Open Top 100 Study XP Leaderboard"
            className="flex flex-col items-center justify-center gap-1 px-3 py-2.5 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 hover:brightness-105 active:scale-95 text-slate-950 shadow-md shadow-amber-500/20 transition-all shrink-0"
          >
            <Trophy size={18} className="shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-wider leading-none whitespace-nowrap">
              Top 100
            </span>
          </button>
        </div>
      </div>

      {/* Progress Bar & Level 10 Reward Hint */}
      <button
        type="button"
        onClick={openBadgesModal}
        className="w-full text-left space-y-1.5 group"
      >
        <div className="w-full h-2.5 bg-white/80 dark:bg-gray-900/70 rounded-full overflow-hidden">
          <div
            style={{ width: `${badgeProgressPercent}%` }}
            className={`h-full rounded-full transition-all duration-500 ${currentBadge.progressBarClass}`}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-600 dark:text-gray-300 tabular-nums">
          <span className="truncate">
            {nextBadge
              ? `${xpToNextBadge.toLocaleString()} XP to Level ${nextBadge.level} (${nextBadge.title})`
              : 'Level 10 Master Student achieved!'}
          </span>
          <span className="inline-flex items-center gap-0.5 font-bold text-blue-600 dark:text-blue-400 shrink-0 group-hover:translate-x-0.5 transition-transform">
            <span>All 10 Levels</span>
            <ChevronRight size={13} />
          </span>
        </div>
      </button>

      {/* Level 10 Automatic 1-Week Free Weekly Reward Strip */}
      <div className="pt-2.5 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300 min-w-0">
          <Gift size={13} className="shrink-0" />
          <span className="truncate">
            Level 10 (25,000 XP) = 1 Week FREE Plus &amp; Pro Weekly
          </span>
        </span>
        <button
          type="button"
          onClick={() => navigate('/certificates')}
          className="font-black text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
        >
          Certificates →
        </button>
      </div>
      <CertificateModal
        open={certModalOpen}
        levelNumber={currentBadge.level}
        onClose={() => setCertModalOpen(false)}
      />
    </div>
  );
};

export const UsageFeedbackOverlays: React.FC = () => {
  const { user, displayName: googleDisplayName } = useAuth();
  const {
    plans,
    activePlan,
    activePlanConfig,
    subscription,
    pendingPaymentRequest,
    isExpiredSubscription,
  } = useMembership();
  const {
    isGuest,
    tier,
    tierInfo,
    studyXp,
    dailyUsed,
    dailyLimit,
    dailyRemaining,
    usagePercent,
    resetCountdown,
    limitModalOpen,
    closeLimitModal,
    levelUpEvent,
    dismissLevelUp,
    xpToast,
  } = useUsageLimits();

  const navigate = useNavigate();
  const [signingIn, setSigningIn] = useState(false);
  const [downloadingMemberCert, setDownloadingMemberCert] = useState(false);

  const isDepleted = dailyRemaining === 0;
  const style = TIER_STYLES[tier];
  const TierIcon = style.icon;

  const isPaidActive = activePlan === 'plus' || activePlan === 'pro';
  const nowMs = Date.now();
  const startsMs = subscription?.startsAt ? new Date(subscription.startsAt).getTime() : 0;
  const expiresMs = subscription?.expiresAt ? new Date(subscription.expiresAt).getTime() : 0;
  const remainingDays =
    isPaidActive && expiresMs > nowMs
      ? Math.max(1, Math.ceil((expiresMs - nowMs) / (1000 * 60 * 60 * 24)))
      : 0;
  const totalPlanDays =
    startsMs > 0 && expiresMs > startsMs
      ? Math.max(1, Math.round((expiresMs - startsMs) / (1000 * 60 * 60 * 24)))
      : subscription?.billingCycle === 'yearly'
        ? 365
        : subscription?.billingCycle === 'weekly'
          ? 7
          : 30;
  const validityPercent =
    isPaidActive && expiresMs > nowMs
      ? Math.min(100, Math.max(5, Math.round((remainingDays / Math.max(1, totalPlanDays)) * 100)))
      : 100;

  const membershipCertId = `NIRAJ-MEM-${(user?.uid || 'USER').slice(0, 6).toUpperCase()}-${activePlan.toUpperCase()}`;

  const handleDownloadSignedMemberCert = async () => {
    if (!isPaidActive || downloadingMemberCert) return;
    setDownloadingMemberCert(true);
    try {
      await downloadLuxuryMembershipCertificate({
        memberName: googleDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Student Member',
        memberEmail: user?.email || undefined,
        planId: activePlan,
        planName: activePlanConfig.name,
        billingCycle: subscription?.billingCycle || 'active',
        startsAt: subscription?.startsAt,
        expiresAt: subscription?.expiresAt,
        remainingDays,
        certificateId: membershipCertId,
        paymentReference: subscription?.paymentReference,
      });
    } catch (err) {
      console.error('Failed to generate signed membership certificate:', err);
    } finally {
      setDownloadingMemberCert(false);
    }
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signIn();
      closeLimitModal();
    } catch (err) {
      console.error('Google Sign-In failed:', err);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <>
      {/* Auto Level-Up Celebration Banner */}
      <AnimatePresence>
        {levelUpEvent && (
          <motion.div
            key="level-up-toast"
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-2rem)] max-w-md"
          >
            <div className="bg-white dark:bg-[#1e1e1e] border border-emerald-300 dark:border-emerald-700 rounded-2xl shadow-2xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                {levelUpEvent.to === 'pro' ? <Crown size={20} /> : <TrendingUp size={20} />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                  Tier Auto-Unlocked
                </p>
                <h4 className="font-black text-sm text-gray-900 dark:text-white mt-0.5">
                  {TIER_CONFIG[levelUpEvent.to].name} Tier Active ({levelUpEvent.newLimit} daily calls)!
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {levelUpEvent.reason}
                </p>
              </div>
              <button
                type="button"
                onClick={dismissLevelUp}
                aria-label="Dismiss level up notice"
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle XP Gain Toast */}
      <AnimatePresence>
        {xpToast && !levelUpEvent && (
          <motion.div
            key={xpToast.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[65] pointer-events-none"
          >
            <div className="bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-4 py-2 rounded-xl shadow-xl flex items-center gap-2 text-xs font-bold">
              <Award size={15} className="text-amber-400 dark:text-amber-600 shrink-0" />
              <span className="tabular-nums">+{xpToast.amount} XP</span>
              <span className="opacity-70">· {xpToast.label}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upgrade & Auto-Unlock Daily Limit Modal */}
      <AnimatePresence>
        {limitModalOpen && (
          <div key="limit-modal" className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeLimitModal}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              className="relative z-10 w-full max-w-md max-h-[88vh] flex flex-col bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-3xl shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl border ${style.borderClass} ${style.subtleBgClass} flex items-center justify-center`}>
                    {isDepleted ? (
                      <Lock size={18} className="text-red-600 dark:text-red-400" />
                    ) : (
                      <TierIcon size={18} className={style.textClass} />
                    )}
                  </div>
                  <div>
                    <h3 className="font-black text-base text-gray-900 dark:text-white">
                      {isDepleted ? 'Daily Limit Reached' : 'Membership & Study Access'}
                    </h3>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
                      {tierInfo.name} Plan · {studyXp.toLocaleString()} Study XP
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeLimitModal}
                  aria-label="Close modal"
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="p-5 space-y-4 overflow-y-auto">
                {/* 1. LUXURY PAYMENT VERIFICATION IN PROGRESS CARD (UP TO 24 HOURS) */}
                {pendingPaymentRequest && (
                  <div className="rounded-2xl bg-gradient-to-br from-[#16130b] via-[#1d180c] to-[#12100a] border border-amber-400/50 p-4 text-white space-y-3.5 shadow-lg">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold tracking-wide text-amber-300 flex items-center gap-1.5">
                          <Clock size={13} className="shrink-0" />
                          <span>Under Process · Verification Up to 24 Hours</span>
                        </p>
                        <h4 className="text-base font-black text-white mt-1 truncate">
                          {pendingPaymentRequest.planId === 'pro' ? 'Pro' : 'Plus'} Membership ·{' '}
                          {formatBillingCycleLabel(pendingPaymentRequest.billingCycle)}
                        </h4>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-[10px] text-amber-200/70">Amount</p>
                        <p className="text-sm font-black text-amber-300">
                          ₹{pendingPaymentRequest.amountInr}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-amber-400/20 text-[11px] tabular-nums">
                      <div>
                        <p className="text-slate-400">Submitted On</p>
                        <p className="font-bold text-slate-100 mt-0.5">
                          {formatMembershipDateTime(pendingPaymentRequest.createdAt)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">UTR / Reference</p>
                        <p className="font-mono font-bold text-amber-200 mt-0.5 truncate">
                          {pendingPaymentRequest.utrNumber || 'Submitted'}
                        </p>
                      </div>
                    </div>

                    <p className="text-[11px] text-amber-100/85 leading-relaxed">
                      Your payment proof is under verification (up to 24 hours). Once approved, your active membership card, validity dates, and Developer-signed certificate will unlock automatically here.
                    </p>
                  </div>
                )}

                {/* 2. LUXURY EXECUTIVE ACTIVE MEMBERSHIP PASS (OR EXPIRED / FREE SUMMARY) */}
                {isPaidActive ? (
                  <div
                    className={`rounded-2xl p-4 sm:p-5 text-white border shadow-lg space-y-4 ${
                      activePlan === 'pro'
                        ? 'bg-gradient-to-br from-[#0d111d] via-[#151b2e] to-[#0b0f19] border-amber-400/45'
                        : 'bg-gradient-to-br from-[#091815] via-[#0e241f] to-[#071210] border-emerald-400/45'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p
                          className={`text-[11px] font-bold tracking-wide flex items-center gap-1.5 ${
                            activePlan === 'pro' ? 'text-amber-300' : 'text-emerald-300'
                          }`}
                        >
                          <ShieldCheck size={13} className="shrink-0" />
                          <span>Verified Active Membership</span>
                        </p>
                        <h4 className="text-lg font-black tracking-tight text-white mt-0.5">
                          {activePlanConfig.name} Plan
                        </h4>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                          {formatBillingCycleLabel(subscription?.billingCycle)}
                          {subscription?.couponCode ? ` · Promo ${subscription.couponCode}` : ''}
                        </p>
                      </div>
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          activePlan === 'pro'
                            ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                            : 'bg-emerald-400/15 border-emerald-400/40 text-emerald-300'
                        }`}
                      >
                        <Crown size={20} />
                      </div>
                    </div>

                    {/* Activated Date / Expiry Date / Remaining Validity */}
                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-[11px] tabular-nums">
                      <div>
                        <p className="text-slate-400">Activated On</p>
                        <p className="font-bold text-white mt-0.5">
                          {formatMembershipDate(subscription?.startsAt, 'Active')}
                        </p>
                      </div>
                      <div className="border-l border-white/10 pl-2">
                        <p className="text-slate-400">Expires On</p>
                        <p className="font-bold text-white mt-0.5">
                          {formatMembershipDate(subscription?.expiresAt, 'Lifetime')}
                        </p>
                      </div>
                      <div className="border-l border-white/10 pl-2">
                        <p className="text-slate-400">Validity Left</p>
                        <p
                          className={`font-black mt-0.5 ${
                            activePlan === 'pro' ? 'text-amber-300' : 'text-emerald-300'
                          }`}
                        >
                          {remainingDays > 0
                            ? `${remainingDays} ${remainingDays === 1 ? 'Day' : 'Days'}`
                            : 'Active'}
                        </p>
                      </div>
                    </div>

                    {/* Validity Progress Bar */}
                    {subscription?.expiresAt && (
                      <div className="space-y-1">
                        <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${validityPercent}%` }}
                            className={`h-full rounded-full transition-all duration-500 ${
                              activePlan === 'pro'
                                ? 'bg-gradient-to-r from-amber-300 to-amber-500'
                                : 'bg-gradient-to-r from-emerald-300 to-emerald-500'
                            }`}
                          />
                        </div>
                      </div>
                    )}

                    {/* Direct Signed Membership Certificate Download */}
                    <button
                      type="button"
                      onClick={handleDownloadSignedMemberCert}
                      disabled={downloadingMemberCert}
                      className={`w-full min-h-[42px] py-2.5 px-3.5 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all disabled:opacity-60 ${
                        activePlan === 'pro'
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                          : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                      }`}
                    >
                      {downloadingMemberCert ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Preparing Signed Certificate...</span>
                        </>
                      ) : (
                        <>
                          <Download size={14} />
                          <span>Download Signed Membership Certificate</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : isExpiredSubscription ? (
                  <div className="rounded-2xl p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                        <Calendar size={14} />
                        Previous {subscription?.plan === 'pro' ? 'Pro' : 'Plus'} Plan Expired
                      </span>
                      <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                        Free Plan Active
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-rose-200/70 dark:border-rose-800/50 text-[11px] tabular-nums">
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Activated On: </span>
                        <span className="font-bold text-gray-900 dark:text-white">
                          {formatMembershipDate(subscription?.startsAt, '—')}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Expired On: </span>
                        <span className="font-bold text-rose-700 dark:text-rose-300">
                          {formatMembershipDate(subscription?.expiresAt, 'Expired')}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : !pendingPaymentRequest ? (
                  <div className="rounded-2xl p-4 bg-slate-50 dark:bg-[#151821] border border-gray-200 dark:border-gray-800 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                        Current Active Plan
                      </p>
                      <h4 className="text-base font-black text-gray-900 dark:text-white mt-0.5">
                        {isGuest ? 'Guest Access (Free)' : 'Free Plan (Google Account)'}
                      </h4>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 tabular-nums">
                        Validity: No Expiry · {dailyLimit} daily calls included
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        Active
                      </span>
                    </div>
                  </div>
                ) : null}

                {/* Today's Daily Usage Meter */}
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#161616] border border-gray-100 dark:border-gray-800 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-gray-700 dark:text-gray-200">Today&apos;s Tool Usage Limit</span>
                    <span className="tabular-nums text-gray-900 dark:text-white">
                      {dailyUsed} / {dailyLimit} used ({dailyRemaining} left)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${usagePercent}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${isDepleted ? 'bg-red-500' : style.barClass}`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
                    <span className="flex items-center gap-1">
                      <Clock size={12} />
                      Resets in {resetCountdown}
                    </span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      All tools work on every tier
                    </span>
                  </div>
                </div>

                {/* Weekly / Monthly / Yearly Clickable Plus & Pro Plan Cards */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold tracking-wide text-gray-500 dark:text-gray-400">
                      Upgrade Plans · Plus &amp; Pro Membership
                    </p>
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                      Tap a cycle to view
                    </span>
                  </div>

                  {(
                    [
                      {
                        cycle: 'weekly' as const,
                        title: 'Weekly Plan',
                        validity: `${plans.plus.validityDaysWeekly || 7} Days Validity`,
                        tag: 'Quick Boost',
                        plusPrice: plans.plus.weeklyPriceInr ?? 29,
                        proPrice: plans.pro.weeklyPriceInr ?? 59,
                        accentBg:
                          'from-sky-50 to-indigo-50/70 dark:from-sky-950/35 dark:to-indigo-950/25 border-sky-200/90 dark:border-sky-800/70 hover:border-sky-400 dark:hover:border-sky-500',
                        tagCls: 'text-sky-700 dark:text-sky-300 bg-sky-100/90 dark:bg-sky-900/50',
                        arrowCls: 'bg-sky-600 text-white group-hover:translate-x-0.5',
                      },
                      {
                        cycle: 'monthly' as const,
                        title: 'Monthly Plan',
                        validity: `${plans.plus.validityDaysMonthly || 30} Days Validity`,
                        tag: 'Most Popular',
                        plusPrice: plans.plus.monthlyPriceInr ?? 49,
                        proPrice: plans.pro.monthlyPriceInr ?? 99,
                        accentBg:
                          'from-emerald-50 to-teal-50/70 dark:from-emerald-950/35 dark:to-teal-950/25 border-emerald-200/90 dark:border-emerald-800/70 hover:border-emerald-400 dark:hover:border-emerald-500',
                        tagCls: 'text-emerald-700 dark:text-emerald-300 bg-emerald-100/90 dark:bg-emerald-900/50',
                        arrowCls: 'bg-emerald-600 text-white group-hover:translate-x-0.5',
                      },
                      {
                        cycle: 'yearly' as const,
                        title: 'Yearly Plan',
                        validity: `${plans.plus.validityDaysYearly || 365} Days Validity`,
                        tag: 'Premium Best Value',
                        plusPrice: plans.plus.yearlyPriceInr ?? 499,
                        proPrice: plans.pro.yearlyPriceInr ?? 999,
                        accentBg:
                          'from-amber-50 via-orange-50/70 to-yellow-50/50 dark:from-[#1b160c] dark:via-[#221a0d] dark:to-[#171209] border-amber-300/90 dark:border-amber-600/60 hover:border-amber-500',
                        tagCls: 'text-amber-800 dark:text-amber-300 bg-amber-200/80 dark:bg-amber-900/50',
                        arrowCls: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white group-hover:translate-x-0.5',
                      },
                    ] as const
                  ).map((item) => {
                    const isCurrentCycle =
                      isPaidActive && subscription?.billingCycle === item.cycle;
                    return (
                      <button
                        key={item.cycle}
                        type="button"
                        onClick={() => {
                          closeLimitModal();
                          navigate(`/plans?cycle=${item.cycle}`);
                        }}
                        className={`group w-full text-left p-3.5 rounded-2xl border bg-gradient-to-br transition-all shadow-xs hover:shadow-md active:scale-[0.99] flex items-center justify-between gap-3 ${item.accentBg}`}
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-sm text-gray-900 dark:text-white">
                              {item.title}
                            </span>
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-md ${item.tagCls}`}
                            >
                              {isCurrentCycle ? 'Active Cycle' : item.tag}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-600 dark:text-gray-400">
                            {item.validity} · Plus &amp; Pro Membership
                          </p>
                          <div className="flex items-center gap-3 pt-0.5 text-xs font-extrabold tabular-nums">
                            <span className="text-emerald-700 dark:text-emerald-300">
                              Plus: ₹{item.plusPrice}
                            </span>
                            <span className="text-gray-300 dark:text-gray-700">|</span>
                            <span className="text-amber-700 dark:text-amber-300">
                              Pro: ₹{item.proPrice}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform shadow-sm ${item.arrowCls}`}
                          aria-hidden="true"
                        >
                          <ArrowRight size={16} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Contextual Upgrade / Login Action (Strictly Upgrade Plan Focused) */}
                {isGuest && (
                  <button
                    type="button"
                    onClick={handleSignIn}
                    disabled={signingIn}
                    className="w-full min-h-[46px] py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <LogIn size={17} />
                    {signingIn ? 'Signing in...' : 'Sign Up / Login with Google (Free 25/day)'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    closeLimitModal();
                    navigate('/plans');
                  }}
                  className="w-full min-h-[46px] py-3 px-4 bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-95 text-white rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all shadow-md"
                >
                  <Crown size={16} />
                  <span>
                    {pendingPaymentRequest
                      ? 'View Verification Status & Plans'
                      : isPaidActive
                        ? 'Upgrade / Renew Membership & Plan History'
                        : `Explore All Plans (Plus ₹${plans.plus.monthlyPriceInr} · Pro ₹${plans.pro.monthlyPriceInr})`}
                  </span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 10-Level Study Levels & Badges Modal + New Badge Celebration Popup */}
      <StudyBadgesModal />
      <BadgeUnlockCelebration />
    </>
  );
};
