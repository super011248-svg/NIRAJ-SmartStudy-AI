import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Award,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FileImage,
  HelpCircle,
  Info,
  ListChecks,
  Loader2,
  LogIn,
  MessageCircle,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Upload,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { signIn } from '../firebase';
import screenshotUploadGuideImg from '../assets/images/screenshot_upload_guide_1797158469623.jpg';
const UTR_PAYMENT_GUIDE_IMG = '/assets/aistudio/file_00000000c66c8211ada543cc368574ea_6fd290cb.png';
import { useMembership } from '../lib/MembershipContext';
import {
  CANONICAL_PAYMENT_BANNER_EN,
  getInstantPaymentBannerText,
  resolvePaymentBannerText,
} from '../lib/paymentBannerI18n';
import {
  ALL_PLAN_IDS,
  BillingCycle,
  COMPARISON_ROWS,
  DEFAULT_UPI_SETTINGS,
  MembershipPlanId,
  PaymentRequestRecord,
  PaymentRequestStatus,
  PromoCouponRecord,
  UpiSettingsConfig,
  UserNotificationRecord,
  computePromoPriceBreakdown,
  getPlanBasePrice,
  getPlanValidityDays,
} from '../lib/membershipConfig';
import { fetchPromoCouponRecord } from '../lib/membershipService';
import {
  buildUpiPaymentUri,
  fetchUpiSettings,
  fetchUserNotifications,
  fetchUserPaymentRequests,
  markNotificationRead,
  normalizeUtrNumber,
  submitManualPaymentRequest,
  submitPromo100RedemptionRequest,
} from '../lib/manualPaymentService';
import { getTodayDateKey } from '../lib/levelLimits';
import { useAppConfig } from '../lib/appConfigService';
import { WHATSAPP_CHANNEL_URL } from '../constants';
import {
  downloadLuxuryMembershipCertificate,
  formatMembershipDate,
  loadFounderSignaturePreviewDataUrl,
} from '../lib/membershipCertificateRenderer';
import { DashboardMembershipRewards } from './DashboardMembershipRewards';
import { BindAccountCard } from './BindAccountCard';
import { getOrCreateGuestIdentity } from '../lib/guestIdentity';
import { fetchGuestPaymentRequests, submitGuestPaymentProof } from '../lib/accountBinding';

const STATUS_BADGE_MAP: Record<
  PaymentRequestStatus,
  { label: string; cls: string }
> = {
  pending: {
    label: 'Pending Verification',
    cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  under_review: {
    label: 'Under Review',
    cls: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  },
  approved: {
    label: 'Approved & Active',
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  rejected: {
    label: 'Rejected',
    cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
  cancelled: {
    label: 'Cancelled',
    cls: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  },
  revoked: {
    label: 'Revoked',
    cls: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  },
  refunded: {
    label: 'Refunded',
    cls: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
  },
};

export default function MembershipPlansPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, displayName: googleDisplayName } = useAuth();
  const { aiLanguage, language } = useLanguage();
  const { config: appConfig } = useAppConfig();
  const whatsappChannelHref = appConfig.whatsappChannelUrl || WHATSAPP_CHANNEL_URL;
  const activeBannerLang = language || aiLanguage || 'English';
  const signInWithGoogle = () => signIn();
  const {
    plans,
    activePlan: activePlanId,
    activePlanConfig,
    subscription,
    credits,
    isExpiredSubscription: isExpiredPaidPlan,
    entitlementSummary,
    refreshPlans,
    refreshCreditBalance,
  } = useMembership();
  const refreshMembership = async () => {
    await Promise.all([refreshPlans(), refreshCreditBalance()]);
  };

  const initialCycleParam = searchParams.get('cycle');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(() =>
    initialCycleParam === 'weekly' || initialCycleParam === 'monthly' || initialCycleParam === 'yearly'
      ? initialCycleParam
      : 'monthly'
  );

  // Sync only when external URL query param genuinely changes
  useEffect(() => {
    const param = searchParams.get('cycle');
    if (
      (param === 'weekly' || param === 'monthly' || param === 'yearly') &&
      param !== billingCycle
    ) {
      setBillingCycle(param);
    }
  }, [searchParams]);

  const [couponInput, setCouponInput] = useState('');
  const [couponRecord, setCouponRecord] = useState<PromoCouponRecord | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  // Official UPI settings
  const [upiSettings, setUpiSettings] = useState<UpiSettingsConfig>(DEFAULT_UPI_SETTINGS);

  // Payment modal state
  const [selectedPaidPlan, setSelectedPaidPlan] = useState<'plus' | 'pro' | null>(null);
  const [guestContactEmail, setGuestContactEmail] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Unified instant billing-cycle switcher (prevents URL snapback & stale QR/pricing)
  const handleSelectBillingCycle = (nextCycle: BillingCycle) => {
    if (nextCycle === billingCycle) return;
    setBillingCycle(nextCycle);
    setQrDataUrl('');
    setFormError('');
    if (searchParams.get('cycle')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('cycle', nextCycle);
      setSearchParams(nextParams, { replace: true });
    }
  };

  // Synchronously derive effective coupon & message for the exact active billing cycle & plan (0ms lag!)
  const { appliedCoupon, couponMsg } = useMemo<{
    appliedCoupon: PromoCouponRecord | null;
    couponMsg: { ok: boolean; text: string } | null;
  }>(() => {
    if (couponError) {
      return { appliedCoupon: null, couponMsg: { ok: false, text: couponError } };
    }
    if (!couponRecord) {
      return { appliedCoupon: null, couponMsg: null };
    }
    const allowedCycles =
      Array.isArray(couponRecord.applicableCycles) && couponRecord.applicableCycles.length > 0
        ? couponRecord.applicableCycles
        : (['weekly', 'monthly', 'yearly'] as BillingCycle[]);
    const allowedPlans =
      Array.isArray(couponRecord.applicablePlans) && couponRecord.applicablePlans.length > 0
        ? couponRecord.applicablePlans
        : (['plus', 'pro'] as Array<'plus' | 'pro'>);

    if (!allowedCycles.includes(billingCycle)) {
      return {
        appliedCoupon: null,
        couponMsg: {
          ok: false,
          text: `Promo "${couponRecord.code}" (${couponRecord.discountPercent}% OFF) sirf ${allowedCycles
            .map((c) => c.toUpperCase())
            .join(' / ')} plan par laagu hai — ${billingCycle.toUpperCase()} par normal price lagega.`,
        },
      };
    }

    if (selectedPaidPlan && !allowedPlans.includes(selectedPaidPlan)) {
      return {
        appliedCoupon: null,
        couponMsg: {
          ok: false,
          text: `Promo "${couponRecord.code}" (${couponRecord.discountPercent}% OFF) sirf ${allowedPlans
            .map((p) => p.toUpperCase())
            .join(' / ')} plan par laagu hai.`,
        },
      };
    }

    const planNote =
      !selectedPaidPlan && allowedPlans.length === 1
        ? ` (${allowedPlans[0].toUpperCase()} plan par)`
        : '';
    return {
      appliedCoupon: couponRecord,
      couponMsg: {
        ok: true,
        text:
          couponRecord.discountPercent >= 100
            ? `${couponRecord.code}: 100% OFF applied on ${billingCycle.toUpperCase()}${planNote} — Payable Amount ₹0!`
            : `${couponRecord.code}: ${couponRecord.discountPercent}% OFF applied on ${billingCycle.toUpperCase()}${planNote}!`,
      },
    };
  }, [couponRecord, couponError, billingCycle, selectedPaidPlan]);

  // Verification form state
  const [utrInput, setUtrInput] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayDateKey());
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string>('');
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    submissionId: string;
    planName: string;
    amountInr: number;
    utrNumber: string;
    cycle: BillingCycle;
  } | null>(null);

  // User history & notifications
  const [paymentHistory, setPaymentHistory] = useState<PaymentRequestRecord[]>([]);
  const [notifications, setNotifications] = useState<UserNotificationRecord[]>([]);
  const [loadingUserData, setLoadingUserData] = useState(false);

  // Pinned Payment Screenshot Verification Banner (auto-translated to current app language)
  const [justSubmittedPending, setJustSubmittedPending] = useState<{
    submissionId: string;
    planName: string;
    amountInr: number;
    utrNumber: string;
    cycle: BillingCycle;
  } | null>(null);
  const [translatedBannerText, setTranslatedBannerText] = useState<string>(
    () => getInstantPaymentBannerText(activeBannerLang) || CANONICAL_PAYMENT_BANNER_EN
  );

  // Top Action Modals (About Plans, Plan Benefits, Free Plans, Verified Membership Certificate)
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showBenefitsModal, setShowBenefitsModal] = useState(false);
  const [showFreePlansModal, setShowFreePlansModal] = useState(false);
  const [showCertModal, setShowCertModal] = useState(false);
  const [activePaymentGuideTab, setActivePaymentGuideTab] = useState<'utr' | 'screenshot'>('utr');
  const [demoLightboxKind, setDemoLightboxKind] = useState<'utr' | 'screenshot' | null>(null);
  const [founderSignatureUrl, setFounderSignatureUrl] = useState<string | null>(null);
  const [downloadingCert, setDownloadingCert] = useState(false);

  useEffect(() => {
    if (!showCertModal) return;
    let cancelled = false;
    loadFounderSignaturePreviewDataUrl('#FDE68A').then((url) => {
      if (!cancelled) setFounderSignatureUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [showCertModal]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const PLAN_HISTORY_STORAGE_KEY = user?.uid
    ? `niraj_saved_plan_history_v1_${user.uid}`
    : 'niraj_saved_plan_history_v1_guest';

  type SavedPlanHistoryEntry = {
    id: string;
    plan: string;
    cycle: string;
    source: string;
    status: string;
    startsAt?: string;
    expiresAt?: string;
    amountInr?: number;
    reference?: string;
  };

  const [savedLocalPlanHistory, setSavedLocalPlanHistory] = useState<SavedPlanHistoryEntry[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PLAN_HISTORY_STORAGE_KEY);
      setSavedLocalPlanHistory(raw ? JSON.parse(raw) : []);
    } catch {
      setSavedLocalPlanHistory([]);
    }
  }, [PLAN_HISTORY_STORAGE_KEY]);

  const combinedPlanHistory = useMemo<SavedPlanHistoryEntry[]>(() => {
    const map = new Map<string, SavedPlanHistoryEntry>();

    // Preserve previously cached records for offline viewing
    savedLocalPlanHistory.forEach((entry) => {
      if (entry?.id) map.set(entry.id, entry);
    });

    // Current / past subscription record
    if (subscription && (subscription.plan === 'plus' || subscription.plan === 'pro')) {
      const subId = `sub-${subscription.plan}-${subscription.startsAt || subscription.updatedAt || 'active'}`;
      map.set(subId, {
        id: subId,
        plan: subscription.plan.toUpperCase(),
        cycle: subscription.billingCycle || 'monthly',
        source:
          subscription.paymentProvider === 'level10_reward'
            ? 'Level 10 Achievement Reward'
            : subscription.paymentStatus === 'admin_granted'
              ? 'Official Verified Grant'
              : 'Paid Membership',
        status: isExpiredPaidPlan ? 'Expired' : subscription.status === 'active' ? 'Active' : subscription.status,
        startsAt: subscription.startsAt,
        expiresAt: subscription.expiresAt,
        amountInr: subscription.amountPaidInr,
        reference: subscription.paymentReference,
      });
    }

    // UPI payment verification requests
    paymentHistory.forEach((item) => {
      const pid = `pay-${item.submissionId || item.id}`;
      map.set(pid, {
        id: pid,
        plan: item.planId.toUpperCase(),
        cycle: `${item.billingCycle} (${item.durationDays}d)`,
        source: 'UPI Membership Payment',
        status: STATUS_BADGE_MAP[item.status]?.label || item.status,
        startsAt: item.activatedAt || item.paymentDate,
        expiresAt: item.expiresAt,
        amountInr: item.amountInr,
        reference: item.utrNumber,
      });
    });

    // Leaderboard Reward Entitlements (Weekly / Monthly / Overall Dual / Manual)
    (entitlementSummary?.allEntitlements || []).forEach((ent) => {
      const eid = `rew-${ent.id}`;
      map.set(eid, {
        id: eid,
        plan: ent.membershipType.toUpperCase(),
        cycle: `${ent.durationDays} Days Reward`,
        source: `${ent.rewardCategory.toUpperCase()} Leaderboard${ent.rank ? ` #${ent.rank}` : ''}`,
        status: ent.status === 'active' ? 'Active' : ent.status.charAt(0).toUpperCase() + ent.status.slice(1),
        startsAt: ent.activatedAt,
        expiresAt: ent.expiresAt,
        amountInr: 0,
        reference: ent.leaderboardCycle || ent.id,
      });
    });

    return Array.from(map.values()).sort((a, b) => {
      const ta = a.startsAt ? new Date(a.startsAt).getTime() : 0;
      const tb = b.startsAt ? new Date(b.startsAt).getTime() : 0;
      return tb - ta;
    });
  }, [savedLocalPlanHistory, subscription, isExpiredPaidPlan, paymentHistory, entitlementSummary]);

  // Persist combined plan history automatically to localStorage so it remains saved offline
  useEffect(() => {
    if (!user?.uid || combinedPlanHistory.length === 0) return;
    try {
      const serialized = JSON.stringify(combinedPlanHistory.slice(0, 50));
      if (localStorage.getItem(PLAN_HISTORY_STORAGE_KEY) !== serialized) {
        localStorage.setItem(PLAN_HISTORY_STORAGE_KEY, serialized);
      }
    } catch {
      // Ignore storage quota issues
    }
  }, [PLAN_HISTORY_STORAGE_KEY, combinedPlanHistory, user?.uid]);

  const loadUserRecords = async () => {
    setLoadingUserData(true);
    try {
      const upi = await fetchUpiSettings();
      setUpiSettings(upi);
      if (user?.uid) {
        const [reqs, notifs] = await Promise.all([
          fetchUserPaymentRequests(user.uid),
          fetchUserNotifications(user.uid),
        ]);
        setPaymentHistory(reqs);
        setNotifications(notifs);
      } else {
        const guest = getOrCreateGuestIdentity();
        const guestReqs = await fetchGuestPaymentRequests(guest.id);
        setPaymentHistory(guestReqs as PaymentRequestRecord[]);
        setNotifications([]);
      }
    } finally {
      setLoadingUserData(false);
    }
  };

  useEffect(() => {
    void loadUserRecords();
  }, [user?.uid]);

  // Keep pinned verification banner auto-translated whenever app language changes
  useEffect(() => {
    let cancelled = false;
    const instant = getInstantPaymentBannerText(activeBannerLang);
    if (instant) {
      setTranslatedBannerText(instant);
      return;
    }
    setTranslatedBannerText(CANONICAL_PAYMENT_BANNER_EN);
    resolvePaymentBannerText(activeBannerLang).then((text) => {
      if (!cancelled && text) setTranslatedBannerText(text);
    });
    return () => {
      cancelled = true;
    };
  }, [activeBannerLang]);

  const getPriceBreakdown = (planId: 'plus' | 'pro', cycle: BillingCycle) => {
    const plan = plans[planId];
    const base = getPlanBasePrice(plan, cycle);
    const couponMatchesPlan = appliedCoupon?.applicablePlans.includes(planId);
    const couponMatchesCycle =
      !appliedCoupon?.applicableCycles?.length || appliedCoupon.applicableCycles.includes(cycle);
    const discountPct =
      appliedCoupon && couponMatchesPlan && couponMatchesCycle ? appliedCoupon.discountPercent : 0;
    return computePromoPriceBreakdown(base, discountPct);
  };

  const computeFinalPrice = (planId: 'plus' | 'pro', cycle: BillingCycle): number => {
    return getPriceBreakdown(planId, cycle).finalPrice;
  };

  // Generate crisp, zero-clutter official UPI QR whenever modal opens or cycle/amount/UPI changes
  useEffect(() => {
    if (!selectedPaidPlan) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    const amount = computeFinalPrice(selectedPaidPlan, billingCycle);
    // Clear stale QR immediately so a previous cycle's QR is NEVER shown for the newly selected cycle
    setQrDataUrl('');
    if (amount <= 0) {
      return;
    }
    const uri = buildUpiPaymentUri({
      upiId: upiSettings.upiId,
      payeeName: upiSettings.payeeName,
      amountInr: upiSettings.useDynamicAmountQr ? amount : undefined,
      note: `${upiSettings.merchantNote || 'NIRAJ SmartStudy AI'} - ${selectedPaidPlan.toUpperCase()} ${billingCycle}`,
    });

    QRCode.toDataURL(uri, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPaidPlan, billingCycle, upiSettings, appliedCoupon, plans]);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCheckingCoupon(true);
    setCouponError(null);
    try {
      const res = await fetchPromoCouponRecord(couponInput);
      if (res.valid && res.coupon) {
        setCouponRecord(res.coupon);
        setCouponError(null);
      } else {
        setCouponRecord(null);
        setCouponError(res.message);
      }
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setCouponRecord(null);
    setCouponError(null);
    setCouponInput('');
  };

  const openPaymentModal = (planId: 'plus' | 'pro', explicitCycle?: BillingCycle) => {
    if (explicitCycle && explicitCycle !== billingCycle) {
      handleSelectBillingCycle(explicitCycle);
    }
    setQrDataUrl('');
    setFormError('');
    setSubmittedReceipt(null);
    setUtrInput('');
    setPaymentDate(getTodayDateKey());
    setScreenshotFile(null);
    setScreenshotPreview('');
    setSelectedPaidPlan(planId);
  };

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = new Set(['image/jpeg', 'image/jpg', 'image/png']);
    if (!allowed.has(file.type.toLowerCase())) {
      setFormError('Sirf JPG, JPEG ya PNG format ka screenshot upload karein.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormError('Screenshot ka size 2 MB se kam hona chahiye.');
      return;
    }
    setScreenshotFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setScreenshotPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiSettings.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleDownloadQrOnly = () => {
    const src = upiSettings.customQrUrl || qrDataUrl;
    if (!src) return;
    const a = document.createElement('a');
    a.href = src;
    a.download = `NIRAJ_SmartStudy_AI_UPI_QR_${selectedPaidPlan || 'plan'}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadQrCard = () => {
    if (!selectedPaidPlan || !qrDataUrl) return;
    const amount = computeFinalPrice(selectedPaidPlan, billingCycle);
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clean branded white card
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top gradient header
    const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(1, '#4f46e5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, 130);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NIRAJ SmartStudy AI', 360, 58);
    ctx.font = '600 22px sans-serif';
    ctx.fillText(`Official UPI Payment · ${selectedPaidPlan.toUpperCase()} (${billingCycle.toUpperCase()})`, 360, 100);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(upiSettings.payeeName, 360, 190);
    ctx.fillStyle = '#475569';
    ctx.font = '24px monospace';
    ctx.fillText(`UPI ID: ${upiSettings.upiId}`, 360, 230);

    ctx.fillStyle = '#059669';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(`Amount: ₹${amount}`, 360, 286);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.drawImage(img, 140, 320, 440, 440);
      ctx.fillStyle = '#334155';
      ctx.font = '600 22px sans-serif';
      ctx.fillText('Scan with Paytm · Google Pay · PhonePe · BHIM UPI', 360, 815);
      ctx.fillStyle = '#64748b';
      ctx.font = '20px sans-serif';
      ctx.fillText('Payment ke baad UTR Number & Screenshot app mein submit karein', 360, 860);

      const data = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = data;
      a.download = `NIRAJ_UPI_Card_${selectedPaidPlan}_${amount}INR.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };
    img.src = upiSettings.customQrUrl || qrDataUrl;
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!selectedPaidPlan) return;

    const guest = !user ? getOrCreateGuestIdentity() : null;
    const planCfg = plans[selectedPaidPlan];
    const breakdown = getPriceBreakdown(selectedPaidPlan, billingCycle);
    const amountInr = breakdown.finalPrice;
    const durationDays = getPlanValidityDays(planCfg, billingCycle);

    // 100% OFF Promo Code redemption (₹0 payable — no UPI screenshot required!)
    if (amountInr === 0 && appliedCoupon) {
      setSubmittingPayment(true);
      try {
        if (user) {
          const result = await submitPromo100RedemptionRequest({
            userId: user.uid,
            userName: user.displayName || user.email?.split('@')[0] || 'Student',
            userEmail: user.email || '',
            planId: selectedPaidPlan,
            billingCycle,
            durationDays,
            couponCode: appliedCoupon.code,
          });
          setSubmittedReceipt({
            submissionId: result.submissionId,
            planName: planCfg.name,
            amountInr: 0,
            utrNumber: result.promoRef,
            cycle: billingCycle,
          });
        } else if (guest) {
          const result = await submitGuestPaymentProof({
            guestId: guest.id,
            userName: guest.username || 'Guest Student',
            contactEmail: guestContactEmail.trim(),
            planId: selectedPaidPlan,
            billingCycle,
            durationDays,
            amountInr: 0,
            couponCode: appliedCoupon.code,
          });
          setSubmittedReceipt({
            submissionId: result.submissionId,
            planName: planCfg.name,
            amountInr: 0,
            utrNumber: result.request?.utrNumber || appliedCoupon.code,
            cycle: billingCycle,
          });
        }
        await loadUserRecords();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Promo redemption failed. Please try again.');
      } finally {
        setSubmittingPayment(false);
      }
      return;
    }

    const cleanUtr = normalizeUtrNumber(utrInput);
    if (cleanUtr.length < 8) {
      setFormError('Kripya sahi 12-digit UTR / UPI Transaction Reference Number enter karein.');
      return;
    }
    if (!screenshotFile) {
      setFormError('Kripya UPI payment ka clear screenshot (JPG/JPEG/PNG) upload karein.');
      return;
    }

    setSubmittingPayment(true);
    try {
      let submissionId = '';
      if (user) {
        const result = await submitManualPaymentRequest({
          userId: user.uid,
          userName: user.displayName || user.email?.split('@')[0] || 'Student',
          userEmail: user.email || '',
          planId: selectedPaidPlan,
          billingCycle,
          durationDays,
          amountInr,
          couponCode: appliedCoupon?.code,
          utrNumber: cleanUtr,
          paymentDate,
          screenshotFile,
        });
        submissionId = result.submissionId;
      } else if (guest) {
        const result = await submitGuestPaymentProof({
          guestId: guest.id,
          userName: guest.username || 'Guest Student',
          contactEmail: guestContactEmail.trim(),
          planId: selectedPaidPlan,
          billingCycle,
          durationDays,
          amountInr,
          couponCode: appliedCoupon?.code,
          utrNumber: cleanUtr,
          paymentDate,
          screenshotFile,
        });
        submissionId = result.submissionId;
      }

      const receiptInfo = {
        submissionId,
        planName: planCfg.name,
        amountInr,
        utrNumber: cleanUtr,
        cycle: billingCycle,
      };
      setSubmittedReceipt(receiptInfo);
      setJustSubmittedPending(receiptInfo);
      setUtrInput('');
      setScreenshotFile(null);
      setScreenshotPreview('');
      // Close modal immediately and scroll to top so user instantly sees the pinned verification banner
      setSelectedPaidPlan(null);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      await loadUserRecords();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Payment submission failed. Please try again.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleMarkRead = async (notifId: string) => {
    await markNotificationRead(notifId);
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activePendingRequest = paymentHistory.find(
    (req) => req.status === 'pending' || req.status === 'under_review'
  );
  // Show pinned banner immediately on screenshot submit AND persist it until verification is complete
  const showPinnedVerificationBanner = Boolean(
    activePendingRequest ||
      (justSubmittedPending &&
        !paymentHistory.some(
          (r) =>
            r.submissionId === justSubmittedPending.submissionId &&
            r.status !== 'pending' &&
            r.status !== 'under_review'
        ))
  );

  const dailyPct =
    credits.dailyLimit > 0 ? Math.min(100, Math.round((credits.dailyUsed / credits.dailyLimit) * 100)) : 0;
  const monthlyPct =
    credits.monthlyLimit > 0
      ? Math.min(100, Math.round((credits.monthlyUsed / credits.monthlyLimit) * 100))
      : 0;

  const isPaidMemberActive = activePlanId === 'plus' || activePlanId === 'pro';
  const nowMs = Date.now();
  const expiresMs = subscription?.expiresAt ? new Date(subscription.expiresAt).getTime() : 0;
  const startsMs = subscription?.startsAt ? new Date(subscription.startsAt).getTime() : 0;
  const remainingDays =
    isPaidMemberActive && expiresMs > nowMs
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
  const remainingValidityPct =
    totalPlanDays > 0 ? Math.min(100, Math.max(4, Math.round((remainingDays / totalPlanDays) * 100))) : 100;

  const membershipCertId = `NIRAJ-MEM-${(user?.uid || 'USER').slice(0, 6).toUpperCase()}-${activePlanId.toUpperCase()}`;

  const handleDownloadMembershipCertificate = async () => {
    if (downloadingCert) return;
    setDownloadingCert(true);
    try {
      await downloadLuxuryMembershipCertificate({
        memberName: googleDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Student',
        memberEmail: user?.email || undefined,
        planId: activePlanId,
        planName: activePlanConfig.name,
        billingCycle: subscription?.billingCycle || 'active',
        startsAt: subscription?.startsAt,
        expiresAt: subscription?.expiresAt,
        remainingDays,
        certificateId: membershipCertId,
        paymentReference: subscription?.paymentReference,
      });
    } catch (err) {
      console.error('Failed to download membership certificate:', err);
    } finally {
      setDownloadingCert(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6 pb-24">
      {/* PINNED TOP PAYMENT VERIFICATION STATUS BANNER (Auto-Translated to Selected App Language) */}
      {showPinnedVerificationBanner && (
        <div
          role="status"
          aria-live="polite"
          className="sticky top-16 z-30 rounded-2xl border-2 border-amber-400/80 dark:border-amber-500/70 bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 dark:from-amber-950/95 dark:via-slate-900/95 dark:to-emerald-950/95 shadow-lg p-4 sm:p-5"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
              <Clock className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-900 dark:text-amber-200 text-[11px] font-black uppercase tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {activePendingRequest?.status === 'under_review'
                    ? 'Under Review'
                    : 'Verification In Progress'}
                </span>
                {(activePendingRequest || justSubmittedPending) && (
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {(activePendingRequest?.planId || justSubmittedPending?.planName || '').toUpperCase()} · ₹
                    {activePendingRequest?.amountInr ?? justSubmittedPending?.amountInr ?? 0} · UTR:{' '}
                    <span className="font-mono">
                      {activePendingRequest?.utrNumber || justSubmittedPending?.utrNumber}
                    </span>
                  </span>
                )}
              </div>
              <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-relaxed">
                {translatedBannerText}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TOP HEADER WITH CLICKABLE "ABOUT PLANS" & "PLAN BENEFITS" BOXES */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Crown className="w-6 h-6 text-amber-500 shrink-0" />
            <span>Upgrade Plan &amp; Membership</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Track your active plan validity, certificate, pending verification &amp; upgrade options
          </p>
        </div>

        <div className="grid grid-cols-3 sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAboutModal(true)}
            className="flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800/70 hover:border-indigo-500 text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-bold shadow-sm transition-all whitespace-nowrap"
          >
            <Info className="w-4 h-4 shrink-0" />
            <span>About Plans</span>
          </button>
          <button
            type="button"
            onClick={() => setShowBenefitsModal(true)}
            className="flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-500 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-bold shadow-sm transition-all whitespace-nowrap"
          >
            <ListChecks className="w-4 h-4 shrink-0" />
            <span>Plan Benefits</span>
          </button>
          <button
            type="button"
            onClick={() => setShowFreePlansModal(true)}
            className="flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800/70 hover:border-sky-500 text-sky-700 dark:text-sky-300 text-xs sm:text-sm font-bold shadow-sm transition-all whitespace-nowrap"
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>Free</span>
          </button>
        </div>
      </div>

      {/* PRIORITY #1: USER'S ACTIVE PAID PLAN (DAYS LEFT + CERTIFICATE) OR PENDING STATUS — ALWAYS SHOWN FIRST! */}
      {isPaidMemberActive ? (
        <div
          className={`rounded-3xl p-6 sm:p-7 text-white shadow-xl border ${
            activePlanId === 'pro'
              ? 'bg-gradient-to-br from-slate-900 via-violet-950 to-indigo-950 border-violet-500/40'
              : 'bg-gradient-to-br from-slate-900 via-emerald-950 to-teal-950 border-emerald-500/40'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-4 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                    activePlanId === 'pro' ? 'bg-violet-500 text-white' : 'bg-emerald-500 text-white'
                  }`}
                >
                  <Crown className="w-3.5 h-3.5" />
                  {activePlanConfig.name} Plan Active
                </span>
                <span className="text-xs font-semibold text-slate-300 capitalize">
                  {subscription?.billingCycle && subscription.billingCycle !== 'none'
                    ? `${subscription.billingCycle} Subscription`
                    : 'Verified Membership'}
                </span>
              </div>

              <div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                  {remainingDays > 0
                    ? `${remainingDays} ${remainingDays === 1 ? 'Day' : 'Days'} Remaining`
                    : 'Active Membership'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                  {subscription?.expiresAt ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                      <Calendar className="w-4 h-4" />
                      Valid till:{' '}
                      {new Date(subscription.expiresAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                      <ShieldCheck className="w-4 h-4" />
                      Active Verified Membership
                    </span>
                  )}
                  {subscription?.startsAt && (
                    <span className="text-slate-400">
                      Started:{' '}
                      {new Date(subscription.startsAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  )}
                </p>
              </div>

              {/* Validity Countdown Progress Bar */}
              {remainingDays > 0 && (
                <div className="space-y-1.5 max-w-md">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>Membership Validity</span>
                    <span className="font-bold text-white tabular-nums">
                      {remainingDays} / {totalPlanDays} days left
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        activePlanId === 'pro'
                          ? 'bg-gradient-to-r from-amber-400 via-violet-400 to-sky-400'
                          : 'bg-gradient-to-r from-emerald-400 to-teal-300'
                      }`}
                      style={{ width: `${remainingValidityPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Certificate & Refresh Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCertModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-black shadow-md transition-colors"
                >
                  <Award className="w-4 h-4" />
                  <span>View Membership Certificate</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/certificates')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Study Certificates</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void refreshMembership();
                    void loadUserRecords();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/15 text-slate-200 text-xs font-semibold transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* Live Credits Box */}
            <div className="bg-white/10 border border-white/15 rounded-2xl p-4 sm:p-5 min-w-[260px] space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Your Active Credits &amp; Quotas
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Daily AI Credits</span>
                  <span className="font-bold text-white tabular-nums">
                    {credits.dailyRemaining} / {credits.dailyLimit}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-sky-400"
                    style={{ width: `${Math.max(4, 100 - dailyPct)}%` }}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Monthly AI Credits</span>
                  <span className="font-bold text-white tabular-nums">
                    {credits.monthlyRemaining} / {credits.monthlyLimit}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-400 to-indigo-400"
                    style={{ width: `${Math.max(4, 100 - monthlyPct)}%` }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-200">
                <div className="bg-white/10 rounded-xl px-2.5 py-1.5">
                  <div className="text-slate-400">2D / Handwritten</div>
                  <div className="font-bold tabular-nums">{credits.dailyDiagramLimit}/day</div>
                </div>
                <div className="bg-white/10 rounded-xl px-2.5 py-1.5">
                  <div className="text-slate-400">3D Models</div>
                  <div className="font-bold tabular-nums">
                    {credits.daily3dDiagramLimit > 0 ? `${credits.daily3dDiagramLimit}/day` : 'Plus / Pro'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : showPinnedVerificationBanner ? (
        /* PRIORITY #1 (PENDING): Show Pending Verification Timeline FIRST before plans */
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-amber-950/90 to-slate-900 text-white p-6 sm:p-7 shadow-xl border border-amber-500/40">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-black uppercase tracking-wider">
                <Clock className="w-3.5 h-3.5" />
                Pending Payment Verification
              </div>
              <h2 className="text-xl sm:text-2xl font-black">
                {(activePendingRequest?.planId || justSubmittedPending?.planName || 'Upgraded').toUpperCase()} Plan Activation in Progress
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
                Aapka payment screenshot aur UTR verify ho raha hai. Details valid hone par{' '}
                <strong className="text-amber-300">24 ghante ke andar</strong> aapka upgraded plan aur membership certificate automatically active ho jayega.
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 pt-1">
                <span>
                  Amount: <strong className="text-white">₹{activePendingRequest?.amountInr ?? justSubmittedPending?.amountInr ?? 0}</strong>
                </span>
                <span>·</span>
                <span>
                  UTR: <strong className="font-mono text-white">{activePendingRequest?.utrNumber || justSubmittedPending?.utrNumber}</strong>
                </span>
                <span>·</span>
                <span>
                  Expected Activation: <strong className="text-emerald-300">Within 24 Hours</strong>
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void refreshMembership();
                void loadUserRecords();
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-black hover:bg-slate-100 transition shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              Check Verification Status
            </button>
          </div>
        </div>
      ) : (
        /* Free / Guest Current Account Summary Card */
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 shadow-xl border border-indigo-500/20">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-300">
                <Crown className="w-4 h-4 text-amber-400" />
                Current Plan: {activePlanConfig.name} (₹0 Always Free)
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Unlock Higher Daily Credits, Handwritten Diagrams &amp; Interactive 3D Models
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Choose <strong className="text-emerald-300">Plus (₹{plans.plus.monthlyPriceInr}/mo)</strong> or{' '}
                <strong className="text-violet-300">Pro (₹{plans.pro.monthlyPriceInr}/mo)</strong> below to upgrade anytime.
              </p>
              {isExpiredPaidPlan && (
                <div className="inline-block text-xs bg-rose-500/20 border border-rose-400/40 text-rose-200 rounded-lg px-3 py-1.5">
                  Your previous paid membership has expired. Renew anytime below.
                </div>
              )}
            </div>

            <div className="bg-white/10 border border-white/15 rounded-2xl p-4 min-w-[260px] space-y-2.5">
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Daily AI Credits</span>
                  <span className="font-semibold text-white tabular-nums">
                    {credits.dailyRemaining} / {credits.dailyLimit} left
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-sky-400"
                    style={{ width: `${Math.max(4, 100 - dailyPct)}%` }}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Monthly AI Credits</span>
                  <span className="font-semibold text-white tabular-nums">
                    {credits.monthlyRemaining} / {credits.monthlyLimit} left
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-400 to-indigo-400"
                    style={{ width: `${Math.max(4, 100 - monthlyPct)}%` }}
                  />
                </div>
              </div>
              {!user && (
                <button
                  onClick={() => signInWithGoogle()}
                  className="w-full inline-flex items-center justify-center gap-2 bg-white text-slate-900 font-bold text-xs py-2 px-3 rounded-xl hover:bg-slate-100 transition mt-1"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign in with Google (Free ₹0)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRIORITY #2 (BELOW ACTIVE/PENDING CARD): ALL PLANS (FREE, PLUS, PRO, GUEST) */}
      <div className="pt-2 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              {isPaidMemberActive ? 'Renew, Upgrade or Explore All Plans' : 'Choose Your Plan'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Free, Plus &amp; Pro tiers with flexible Weekly, Monthly &amp; Yearly validity
            </p>
          </div>
        </div>

        {/* Billing Cycle Toggle + Promo Coupon Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSelectBillingCycle('weekly')}
              aria-pressed={billingCycle === 'weekly'}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors duration-100 ${
                billingCycle === 'weekly'
                  ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-400/40'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Weekly (7d)
            </button>
            <button
              type="button"
              onClick={() => handleSelectBillingCycle('monthly')}
              aria-pressed={billingCycle === 'monthly'}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors duration-100 ${
                billingCycle === 'monthly'
                  ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-400/40'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Monthly (30d)
            </button>
            <button
              type="button"
              onClick={() => handleSelectBillingCycle('yearly')}
              aria-pressed={billingCycle === 'yearly'}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors duration-100 flex items-center gap-2 ${
                billingCycle === 'yearly'
                  ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-400/40'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Yearly (365d)
              <span className="text-[11px] font-bold bg-emerald-500 text-white px-2 py-0.5 rounded-full">
                Best Value
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none">
              <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setCouponInput(val);
                  if (!val.trim()) {
                    setCouponRecord(null);
                    setCouponError(null);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleApplyCoupon();
                  }
                }}
                placeholder="Promo Coupon Code"
                className="pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white w-full sm:w-48 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyCoupon}
              disabled={checkingCoupon || !couponInput.trim()}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition"
            >
              {checkingCoupon ? 'Checking...' : 'Apply'}
            </button>
            {(couponRecord || couponError) && (
              <button
                type="button"
                onClick={handleRemoveCoupon}
                className="text-xs text-rose-600 dark:text-rose-400 underline"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {/* OFFICIAL WHATSAPP CHANNEL FOR PROMO CODES */}
        <a
          href={whatsappChannelHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-500 transition-all group"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-emerald-900 dark:text-emerald-200">
                Official WhatsApp Channel · Get Exclusive Promo Codes
              </p>
              <p className="text-[11px] sm:text-xs text-emerald-800/85 dark:text-emerald-300/85 mt-0.5">
                इस Official WhatsApp Channel के ज़रिए आपको स्पेशल Promo Code और Discount Offers मिल सकते हैं।
              </p>
            </div>
          </div>
          <span className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 group-hover:bg-emerald-500 text-white text-xs font-bold shrink-0 whitespace-nowrap transition-colors">
            <span>Join WhatsApp Channel</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </span>
        </a>

        {couponMsg && (
          <div
            className={`text-sm px-4 py-2.5 rounded-xl border flex items-center gap-2 ${
              couponMsg.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            {couponMsg.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {couponMsg.text}
          </div>
        )}

        {/* PAID MEMBERSHIP PLAN CARDS (PLUS & PRO ONLY — FREE PLANS IN TOP "FREE" BOX) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {(['plus', 'pro'] as const).map((planId: MembershipPlanId) => {
            const plan = plans[planId];
            const isCurrent = activePlanId === planId;
            const isPaid = planId === 'plus' || planId === 'pro';
            const breakdown = isPaid
              ? getPriceBreakdown(planId, billingCycle)
              : { basePrice: 0, discountPercent: 0, discountAmount: 0, finalPrice: 0 };
            const basePrice = breakdown.basePrice;
            const finalPrice = breakdown.finalPrice;
            const hasDiscount = isPaid && breakdown.discountPercent > 0;
            const validityDays = getPlanValidityDays(plan, billingCycle);

            const cardAccent =
              planId === 'pro'
                ? 'border-violet-500/60 ring-1 ring-violet-500/20 bg-gradient-to-b from-violet-50/70 to-white dark:from-violet-950/30 dark:to-slate-900'
                : planId === 'plus'
                  ? 'border-emerald-500/60 ring-1 ring-emerald-500/20 bg-gradient-to-b from-emerald-50/70 to-white dark:from-emerald-950/30 dark:to-slate-900'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900';

            const badgeAccent =
              planId === 'pro'
                ? 'bg-violet-600 text-white'
                : planId === 'plus'
                  ? 'bg-emerald-600 text-white'
                  : planId === 'free'
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-600 text-white';

            return (
              <div
                key={planId}
                className={`rounded-3xl border p-5 flex flex-col justify-between shadow-sm hover:shadow-md transition ${cardAccent}`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full ${badgeAccent}`}>
                      {plan.badgeText || plan.name}
                    </span>
                    {isCurrent && (
                      <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-900/50 px-2.5 py-1 rounded-full border border-indigo-200 dark:border-indigo-700">
                        Active
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {plan.name} {isPaid ? 'Membership' : 'User'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{plan.tagline}</p>
                  </div>

                  <div className="pt-1">
                    {isPaid ? (
                      <div
                        key={`${planId}-${billingCycle}-${finalPrice}-${validityDays}`}
                        className="space-y-1"
                      >
                        <div className="flex items-baseline gap-2">
                          <span
                            data-no-translate="true"
                            translate="no"
                            className="notranslate text-3xl font-black text-slate-900 dark:text-white tabular-nums"
                          >
                            {`₹${finalPrice}`}
                          </span>
                          {hasDiscount && (
                            <span
                              data-no-translate="true"
                              translate="no"
                              className="notranslate text-sm line-through text-slate-400 tabular-nums"
                            >
                              {`₹${basePrice}`}
                            </span>
                          )}
                          <span
                            data-no-translate="true"
                            translate="no"
                            className="notranslate text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums"
                          >
                            {`/ ${validityDays} days`}
                          </span>
                        </div>
                        {hasDiscount && (
                          <div
                            data-no-translate="true"
                            translate="no"
                            className="notranslate text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums"
                          >
                            {`Promo ${appliedCoupon?.code}: -${breakdown.discountPercent}% (-₹${breakdown.discountAmount}) · Payable ₹${finalPrice}`}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-slate-900 dark:text-white">₹0</span>
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          हमेशा मुफ्त (Always Free)
                        </span>
                      </div>
                    )}
                    {isPaid && (
                      <p
                        data-no-translate="true"
                        translate="no"
                        className="notranslate text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums"
                      >
                        {`Weekly ₹${plan.weeklyPriceInr} · Monthly ₹${plan.monthlyPriceInr} · Yearly ₹${plan.yearlyPriceInr}`}
                      </p>
                    )}
                  </div>

                  {/* Usage Limits Summary */}
                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-100/80 dark:bg-slate-800/70 rounded-2xl p-3">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Daily Credits</div>
                      <div className="font-bold text-slate-900 dark:text-white tabular-nums">{plan.dailyCredits}</div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Monthly Credits</div>
                      <div className="font-bold text-slate-900 dark:text-white tabular-nums">{plan.monthlyCredits}</div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Diagrams / Day</div>
                      <div className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {plan.dailyDiagramLimit ?? 2} 2D{plan.features.diagram3d ? ` + ${plan.daily3dDiagramLimit ?? (planId === 'pro' ? 10 : 5)} 3D` : ''}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Daily Scans</div>
                      <div className="font-bold text-slate-900 dark:text-white tabular-nums">{plan.dailyScanLimit}/day</div>
                    </div>
                  </div>

                  {/* Highlights + Admin Custom Features */}
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {[...plan.highlights, ...(plan.customFeatures || [])].map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5 mt-4 border-t border-slate-200/70 dark:border-slate-800">
                  {planId === 'guest' && (
                    <div className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400 py-2.5">
                      {isCurrent ? 'Active without login' : 'Available without login'}
                    </div>
                  )}

                  {planId === 'free' && (
                    !user ? (
                      <button
                        type="button"
                        onClick={() => signInWithGoogle()}
                        className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold transition flex items-center justify-center gap-2"
                      >
                        <LogIn className="w-4 h-4" />
                        Google Login (Free ₹0)
                      </button>
                    ) : (
                      <div className="text-center text-xs font-semibold text-sky-600 dark:text-sky-400 py-2.5">
                        {isCurrent ? 'Your Active Free Google Account' : 'Included with Google Account'}
                      </div>
                    )
                  )}

                  {isPaid && (
                    <button
                      key={`pay-btn-${planId}-${billingCycle}-${finalPrice}`}
                      type="button"
                      onClick={() => openPaymentModal(planId, billingCycle)}
                      className={`w-full py-2.5 px-4 rounded-xl text-white text-sm font-bold shadow-sm transition flex items-center justify-center gap-2 ${
                        planId === 'pro'
                          ? 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:opacity-95'
                          : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95'
                      }`}
                    >
                      <QrCode className="w-4 h-4" />
                      <span data-no-translate="true" translate="no" className="notranslate tabular-nums">
                        {isCurrent
                          ? `Renew ${plan.name} · ${billingCycle.charAt(0).toUpperCase() + billingCycle.slice(1)} (₹${finalPrice})`
                          : `Pay ${plan.name} · ${billingCycle.charAt(0).toUpperCase() + billingCycle.slice(1)} (₹${finalPrice})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* USER IN-APP NOTIFICATIONS & PAYMENT HISTORY (For Signed-In Users) */}
      {user && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* In-App Notifications */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Membership Notifications
                </h3>
              </div>
              {unreadCount > 0 && (
                <span className="text-xs font-bold bg-rose-500 text-white px-2 py-0.5 rounded-full">
                  {unreadCount} new
                </span>
              )}
            </div>

            {loadingUserData ? (
              <div className="text-xs text-slate-500 py-6 text-center">Loading notifications...</div>
            ) : notifications.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
                Abhi koi membership notification nahi hai.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {notifications.map((n, idx) => (
                  <div
                    key={`${n.id || 'notif'}-${idx}`}
                    className={`rounded-2xl p-3 border text-xs space-y-1 transition ${
                      n.read
                        ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800'
                        : 'bg-indigo-50/80 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">{n.title}</span>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n.id)}
                          className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{n.message}</p>
                    <div className="text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Complete User Payment History */}
          <div className="lg:col-span-2 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Your Payment History &amp; Verification Status
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Account: {user.email} · User ID: <span className="font-mono">{user.uid.slice(0, 12)}...</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadUserRecords()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>

            {paymentHistory.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
                Abhi tak koi paid membership payment submit nahi kiya gaya hai.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-3">Submission ID</th>
                      <th className="py-2.5 pr-3">Plan</th>
                      <th className="py-2.5 pr-3">Amount</th>
                      <th className="py-2.5 pr-3">UTR Number</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5">Validity / Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paymentHistory.map((item, idx) => {
                      const badge = STATUS_BADGE_MAP[item.status] || STATUS_BADGE_MAP.pending;
                      return (
                        <tr key={`${item.id || 'pay'}-${idx}`} className="align-top">
                          <td className="py-3 pr-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {item.submissionId}
                            <div className="text-[10px] font-sans text-slate-400">
                              {item.paymentDate}
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="font-bold uppercase text-slate-900 dark:text-white">
                              {item.planId}
                            </span>
                            <div className="text-[10px] text-slate-500 capitalize">
                              {item.billingCycle} ({item.durationDays}d)
                            </div>
                          </td>
                          <td className="py-3 pr-3 font-bold text-slate-900 dark:text-white">
                            ₹{item.amountInr}
                          </td>
                          <td className="py-3 pr-3 font-mono text-slate-700 dark:text-slate-300">
                            {item.utrNumber}
                          </td>
                          <td className="py-3 pr-3">
                            <span className={`inline-block px-2 py-0.5 rounded-full border font-semibold text-[11px] ${badge.cls}`}>
                              {badge.label}
                            </span>
                            {item.refundStatus !== 'none' && (
                              <div className="text-[10px] text-purple-600 dark:text-purple-400 mt-1 font-semibold">
                                Refund: {item.refundStatus.toUpperCase()}
                              </div>
                            )}
                          </td>
                          <td className="py-3 text-slate-600 dark:text-slate-300">
                            {item.expiresAt && item.status === 'approved' && (
                              <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                Expires: {new Date(item.expiresAt).toLocaleDateString('en-IN')}
                              </div>
                            )}
                            {item.adminReason && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {item.adminReason}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* SAVED PLAN HISTORY (Paid Plans + Verified Subscriptions + Leaderboard Rewards) */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500" />
                  Saved Plan &amp; Membership History
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Aapke saare active, past, aur leaderboard reward plans automatically yahan save rehte hain (offline bhi viewable).
                </p>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 tabular-nums">
                {combinedPlanHistory.length} {combinedPlanHistory.length === 1 ? 'Record' : 'Records'}
              </span>
            </div>

            {combinedPlanHistory.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
                Jaise hi aap koi Weekly, Monthly ya Yearly Plus/Pro plan activate karenge ya Leaderboard reward jeetenge, uska complete record yahan permanently save ho jayega.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {combinedPlanHistory.map((entry) => {
                  const isActiveItem = entry.status.toLowerCase().includes('active') || entry.status.toLowerCase().includes('approved');
                  return (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded-md font-black text-[11px] ${
                              entry.plan === 'PRO'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {entry.plan}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white capitalize truncate">
                            {entry.cycle}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                            isActiveItem
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {entry.source}
                        {typeof entry.amountInr === 'number' && entry.amountInr > 0
                          ? ` · ₹${entry.amountInr}`
                          : entry.amountInr === 0
                            ? ' · Free Reward'
                            : ''}
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px] tabular-nums">
                        <div>
                          <span className="text-slate-400">Activated: </span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {formatMembershipDate(entry.startsAt, '—')}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400">Valid Till: </span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {formatMembershipDate(entry.expiresAt, 'No Expiry')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACTIVE ENTITLEMENTS & DUAL PRO/PLUS MEMBERSHIP REWARDS STATUS */}
      <DashboardMembershipRewards />

      {/* ABOUT MEMBERSHIP PLANS MODAL (Opens from top "About Plans" button) */}
      {showAboutModal && (
        <div
          onClick={() => setShowAboutModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto"
          >
            <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Info className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    About Membership Plans
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Transparent, safe &amp; student-friendly plans in NIRAJ SmartStudy AI
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAboutModal(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-500" />
                    1. Guest &amp; Free (हमेशा ₹0)
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    बिना Login के Guest मोड में ऐप आज़माएं। Google से Login करते ही <span className="font-semibold">Live Talking Voice Call (Free)</span>, आधिकारिक <span className="font-semibold">NIRAJ AI (NIRAJ VOICE)</span> + 6 फ्री AI आवाज़ें (कुल 7, सभी रियल फोटो के साथ), Smart Translator में <span className="font-semibold">प्राकृतिक (Natural)</span> टोन, Cloud Notes, Daily GK, Basic Quiz (10 Qs), 2D Diagrams (2/day), Pomodoro Timer (4 विषय) और 60 Daily AI Credits हमेशा मुफ़्त मिलते हैं।
                  </p>
                </div>

                <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 p-4 border border-emerald-200/70 dark:border-emerald-800/50 space-y-1.5">
                  <div className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-600" />
                    2. Plus Plan (₹{plans.plus.weeklyPriceInr}/wk · ₹{plans.plus.monthlyPriceInr}/mo · ₹{plans.plus.yearlyPriceInr}/yr)
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Board &amp; Competitive Exams के लिए बेस्ट। <span className="font-semibold">Live Camera Video Call</span> (कैमरा On/Off + बंद होने पर आपका Profile Photo/Name Initials), 250 Daily AI Credits, AI Voice Studio में <span className="font-semibold">20 मधुर आवाज़ें</span> (Girls, Mahila, Purush, Kids, Cartoon व Teachers), <span className="font-semibold">सरल + औपचारिक + फोटो/कैमरा अनुवाद</span>, 10× 2D व 5× 3D Diagrams/day, 100-Q Quizzes, Unlimited Timetable, Ad-Free और Founder-signed Certificate।
                  </p>
                </div>

                <div className="rounded-2xl bg-violet-50/70 dark:bg-violet-950/20 p-4 border border-violet-200/70 dark:border-violet-800/50 space-y-1.5">
                  <div className="font-bold text-violet-900 dark:text-violet-200 flex items-center gap-2">
                    <Crown className="w-4 h-4 text-violet-600" />
                    3. Pro Plan (₹{plans.pro.weeklyPriceInr}/wk · ₹{plans.pro.monthlyPriceInr}/mo · ₹{plans.pro.yearlyPriceInr}/yr)
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Topper लेवल तैयारी के लिए। Plus के सभी लाभ + <span className="font-semibold">Exclusive Interactive Smart Whiteboard Classroom</span> (AI Screen या Whiteboard जिस पर क्लिक करें वही बड़ा, खुद बोर्ड पर लिखकर/ड्रॉ करके AI टीचर से सवाल चेक करवाएं — नोट्स, गणित सॉल्व, डायग्राम व बोलकर बोर्ड साफ), AI Voice Studio की <span className="font-semibold">सभी 35 आवाज़ें (प्रोफाइल फोटो के साथ)</span>, <span className="font-semibold">शैक्षणिक (Academic) टोन</span>, 15× 2D व 10× 3D Models/day, 800 Daily Credits, Mock Tests, PYQs और Priority Support।
                  </p>
                </div>

                <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 p-4 border border-amber-200/70 dark:border-amber-800/50 space-y-1.5">
                  <div className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-600" />
                    4. 100% सुरक्षित UPI सत्यापन, Paid Protection &amp; Auto Offline
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Official UPI QR ({upiSettings.upiId}) पर भुगतान के बाद UTR और Screenshot सबमिट करें — Admin 24 घंटे के भीतर वेरिफाई करता है। आपका Paid प्लान Leaderboard Reward जीतने पर भी पूरी तरह सुरक्षित रहता है, Plan History सेव होती है और Offline Mode अपने आप अपडेट होता है।
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  Official Updates &amp; Membership Support:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="https://niraj-smartstudy-ai-website-af22e3a.vercel.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 font-bold"
                  >
                    Official Website
                  </a>
                  <a
                    href="https://whatsapp.com/channel/0029Vb9XJNQADTOAttfJPD16"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 font-bold"
                  >
                    WhatsApp Channel
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PLAN BENEFITS & 15-ROW COMPARISON MODAL (Opens from top "Plan Benefits" button) */}
      {showBenefitsModal && (
        <div
          onClick={() => setShowBenefitsModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-5xl w-full max-h-[88vh] overflow-hidden flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <ListChecks className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    Plan Benefits &amp; Full Comparison
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Guest vs Free vs Plus vs Pro features &amp; daily limits
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBenefitsModal(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-auto flex-1">
              {/* Free User vs Paid (Plus & Pro) Key Benefits Summary */}
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                  Free User vs Paid (Plus &amp; Pro) Benefits
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-sky-800/50 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-sky-700 dark:text-sky-300">
                        Free User (₹0 Always Free)
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300">
                        60 Credits/day
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                        <span><strong>100% Clean Study Mode:</strong> Zero distracting ads across chats, scans, diagrams &amp; tools within your daily quota</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                        <span>AI Voice Studio: Official Developer <strong>NIRAJ VOICE</strong> + 6 Free Voices (7 total)</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                        <span>Smart Translator (Natural Tone), Basic Scan (2/day), 2D Diagrams (2/day) &amp; 10-Q Quizzes</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                        <span>Live AI Voice Call (Free), <strong>Daily Goals &amp; 16 Badges</strong>, Scan (+20 XP) &amp; Smart Flashcards</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                        <span>Guest ID users can buy Plus/Pro directly &amp; use <strong>Bind Account</strong> to transfer to Gmail anytime</span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/50 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                        Plus Paid (₹{plans.plus.monthlyPriceInr}/mo)
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        250 Credits/day · Advanced
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span><strong>250 Daily / 6,000 Monthly Credits:</strong> Priority AI speed &amp; Founder-signed Certificates (5/level)</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>AI Voice Studio: <strong>20 Voices</strong> (Free 7 + 13 Expressive Girls, Mahila, Purush, Kids &amp; Teachers)</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>Smart Translator: <strong>Simple &amp; Formal</strong> + <strong>Photo &amp; Camera Translation</strong></span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span><strong>Live Camera Video Call</strong>, <strong>Snap-to-Study</strong>, Weak-Area Coach, Mind-Map Explorer, Viva Simulator &amp; 2D (10/d) + 3D (5/d)</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>Cloud Notes Sync, Daily Goals &amp; 16 Badges, Unlimited Timetable &amp; Guest Checkout + Bind Account</span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-violet-200/80 dark:border-violet-800/50 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-violet-700 dark:text-violet-300">
                        Pro Paid (₹{plans.pro.monthlyPriceInr}/mo)
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300">
                        800 Credits/day · VIP
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-violet-500 shrink-0 mt-0.5" />
                        <span><strong>EXCLUSIVE Interactive Smart Whiteboard:</strong> Tap-to-Swap AI ↔ Board, Write/Draw &amp; AI checks your steps live</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-violet-500 shrink-0 mt-0.5" />
                        <span>AI Voice Studio: <strong>ALL 35 Voices with Portraits</strong> (Indian Teachers, Kids, Cartoon &amp; Global)</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-violet-500 shrink-0 mt-0.5" />
                        <span>Smart Translator: <strong>All 4 Styles (+ Academic / शैक्षणिक)</strong> &amp; Priority Photo/Camera Translation</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-violet-500 shrink-0 mt-0.5" />
                        <span><strong>All 6 AI Study Accelerators</strong> + Daily Audio Brief + Priority Up-to-Date Answers + Hands-Free Viva</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-violet-500 shrink-0 mt-0.5" />
                        <span>800 Credits/day, 2D (15/day) &amp; 3D (10/day), Mock Tests, PYQs, 16 Badges, 10 Certs/Level &amp; Priority Support</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-bold">Feature</th>
                    <th className="py-3 px-3 font-bold text-center">Guest (₹0)</th>
                    <th className="py-3 px-3 font-bold text-center text-sky-600 dark:text-sky-400">
                      Free (₹0)
                    </th>
                    <th className="py-3 px-3 font-bold text-center text-emerald-600 dark:text-emerald-400">
                      Plus (₹{plans.plus.monthlyPriceInr}/mo)
                    </th>
                    <th className="py-3 px-3 font-bold text-center text-violet-600 dark:text-violet-400">
                      Pro (₹{plans.pro.monthlyPriceInr}/mo)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{row.label}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.hindiLabel}</div>
                      </td>
                      {ALL_PLAN_IDS.map((pid) => {
                        const val = plans[pid].comparisonLabels[row.key] || '—';
                        const isCheck = val === '✓';
                        const isDash = val === '—';
                        return (
                          <td key={pid} className="py-3 px-3 text-center">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                isCheck
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : isDash
                                    ? 'text-slate-400'
                                    : pid === 'pro'
                                      ? 'bg-violet-500/10 text-violet-700 dark:text-violet-300'
                                      : pid === 'plus'
                                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {val}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* OFFICIAL VERIFIED MEMBERSHIP CERTIFICATE MODAL */}
      {showCertModal && isPaidMemberActive && (
        <div
          onClick={() => setShowCertModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-950 border-2 border-amber-400/70 rounded-3xl shadow-2xl max-w-xl w-full p-6 sm:p-8 text-white relative overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setShowCertModal(false)}
              className="absolute top-4 right-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="border border-amber-400/35 rounded-2xl p-5 sm:p-6 text-center space-y-4 bg-gradient-to-b from-slate-900 to-[#090f20]">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 text-slate-950 flex items-center justify-center shadow-lg">
                <Award className="w-8 h-8" />
              </div>

              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-400">
                  NIRAJ SmartStudy AI · Official Verified
                </p>
                <h3 className="text-2xl font-black tracking-tight mt-1">
                  Membership Certificate
                </h3>
              </div>

              <div className="py-2 border-y border-white/10 space-y-1">
                <p className="text-xs text-slate-400">Proudly Awarded To</p>
                <p
                  data-no-translate="true"
                  translate="no"
                  className="text-xl sm:text-2xl font-black text-amber-200 notranslate"
                >
                  {googleDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Student'}
                </p>
                {user?.email && <p className="text-xs text-slate-400">{user.email}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3 text-left text-xs bg-white/5 rounded-2xl p-3.5 border border-white/10 tabular-nums">
                <div>
                  <div className="text-slate-400">Active Tier</div>
                  <div className="font-black text-white uppercase">{activePlanConfig.name} Membership</div>
                </div>
                <div>
                  <div className="text-slate-400">Validity Remaining</div>
                  <div className="font-black text-emerald-400">
                    {remainingDays > 0 ? `${remainingDays} Days Left` : 'Active'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Activated On</div>
                  <div className="font-bold text-slate-200">
                    {formatMembershipDate(subscription?.startsAt, 'Verified Active')}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Valid Till</div>
                  <div className="font-bold text-slate-200">
                    {formatMembershipDate(subscription?.expiresAt, 'Lifetime / Admin Granted')}
                  </div>
                </div>
                <div className="col-span-2 pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                  <span className="text-slate-400">Certificate ID</span>
                  <span className="font-mono font-bold text-amber-300 truncate">{membershipCertId}</span>
                </div>
              </div>

              {/* Official Developer Signature Preview */}
              <div className="pt-3 border-t border-white/10 flex flex-col items-center">
                {founderSignatureUrl ? (
                  <img
                    src={founderSignatureUrl}
                    alt="Niraj Kumar Kannaujiya Official Signature"
                    referrerPolicy="no-referrer"
                    className="h-12 max-w-[200px] object-contain mb-1"
                  />
                ) : (
                  <p className="font-serif italic text-xl text-amber-200 mb-1">
                    Niraj Kumar Kannaujiya
                  </p>
                )}
                <div className="w-44 h-px bg-amber-400/50 mb-1.5" />
                <p className="text-xs font-bold text-white">Niraj Kumar Kannaujiya</p>
                <p className="text-[11px] text-slate-400">Founder &amp; Developer · NIRAJ SmartStudy AI</p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleDownloadMembershipCertificate}
                  disabled={downloadingCert}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-xs sm:text-sm font-black shadow-md transition"
                >
                  {downloadingCert ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Preparing Signed PNG...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>Download Signed Certificate PNG</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FREE PLANS MODAL (GUEST USER & FREE GOOGLE USER) */}
      {showFreePlansModal && (
        <div
          onClick={() => setShowFreePlansModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    Free Plans (₹0 Always Free)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Guest Access &amp; Free Google Account details
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFreePlansModal(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
              {(['guest', 'free'] as const).map((planId) => {
                const plan = plans[planId];
                const isCurrent = activePlanId === planId;
                return (
                  <div
                    key={planId}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full ${
                            planId === 'free'
                              ? 'bg-sky-600 text-white'
                              : 'bg-slate-600 text-white'
                          }`}
                        >
                          {plan.badgeText || plan.name}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                            Current Active
                          </span>
                        )}
                      </div>

                      <div>
                        <h4 className="text-xl font-extrabold text-slate-900 dark:text-white">
                          {plan.name} User
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {plan.tagline}
                        </p>
                      </div>

                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                          ₹0
                        </span>
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          हमेशा मुफ्त (Always Free)
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 tabular-nums">
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Daily Credits</div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {plan.dailyCredits}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Monthly Credits</div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {plan.monthlyCredits}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Diagrams / Day</div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {plan.dailyDiagramLimit ?? 2}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Daily Scans</div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {plan.dailyScanLimit}/day
                          </div>
                        </div>
                      </div>

                      <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                        {[...plan.highlights, ...(plan.customFeatures || [])].map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                      {planId === 'guest' ? (
                        <div className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400 py-2">
                          {isCurrent ? 'Active without login' : 'Available without login'}
                        </div>
                      ) : !user ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowFreePlansModal(false);
                            signInWithGoogle();
                          }}
                          className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold transition flex items-center justify-center gap-2"
                        >
                          <LogIn className="w-4 h-4" />
                          Google Login (Free ₹0)
                        </button>
                      ) : (
                        <div className="text-center text-xs font-semibold text-sky-600 dark:text-sky-400 py-2">
                          {isCurrent
                            ? 'Your Active Free Google Account'
                            : 'Included with your Google Account'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MANUAL UPI QR PAYMENT & VERIFICATION MODAL */}
      {selectedPaidPlan && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Official UPI QR Payment
                </div>
                <h3
                  key={`modal-title-${selectedPaidPlan}-${billingCycle}-${computeFinalPrice(selectedPaidPlan, billingCycle)}`}
                  data-no-translate="true"
                  translate="no"
                  className="notranslate text-lg font-extrabold text-slate-900 dark:text-white tabular-nums"
                >
                  {`${plans[selectedPaidPlan].name} Membership · ${billingCycle.charAt(0).toUpperCase() + billingCycle.slice(1)} (₹${computeFinalPrice(selectedPaidPlan, billingCycle)})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPaidPlan(null)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {!user && (
                <BindAccountCard
                  compact
                  onBound={() => {
                    void loadUserRecords();
                    void refreshMembership();
                  }}
                />
              )}
              {submittedReceipt ? (
                /* Submission Confirmation Screen */
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-6 text-center space-y-4">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                  <h4 className="text-xl font-extrabold text-emerald-900 dark:text-emerald-200">
                    Payment Verification Submitted!
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    Aapka payment proof safaltapoorvak darj ho gaya hai. Abhi status{' '}
                    <strong>Pending Verification</strong> hai. Admin aapke real UPI/Bank transaction
                    record se UTR match karke aapki <strong>{submittedReceipt.planName}</strong>{' '}
                    membership activate karega.
                  </p>
                  <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-emerald-200 dark:border-emerald-800/60 text-left text-xs space-y-1.5 max-w-md mx-auto">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Submission ID:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {submittedReceipt.submissionId}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Selected Plan:</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {submittedReceipt.planName} ({submittedReceipt.cycle})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Amount Paid:</span>
                      <span className="font-bold text-emerald-600">₹{submittedReceipt.amountInr}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">UTR Number:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {submittedReceipt.utrNumber}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Status:</span>
                      <span className="font-bold text-amber-600">Pending Verification</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPaidPlan(null)}
                    className="px-6 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-sm font-bold"
                  >
                    Done &amp; View Payment History
                  </button>
                </div>
              ) : (
                <>
                  {/* Billing Cycle Switch inside Modal + Live Promo Code Controls */}
                  {(() => {
                    const bd = getPriceBreakdown(selectedPaidPlan, billingCycle);
                    const activeDays = getPlanValidityDays(plans[selectedPaidPlan], billingCycle);
                    return (
                      <div className="bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(['weekly', 'monthly', 'yearly'] as BillingCycle[]).map((cy) => {
                              const cyFinal = computeFinalPrice(selectedPaidPlan, cy);
                              const cyBase = getPlanBasePrice(plans[selectedPaidPlan], cy);
                              return (
                                <button
                                  key={`${cy}-${cyFinal}-${cyBase}`}
                                  type="button"
                                  aria-pressed={billingCycle === cy}
                                  onClick={() => handleSelectBillingCycle(cy)}
                                  data-no-translate="true"
                                  translate="no"
                                  className={`notranslate px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-colors duration-100 tabular-nums ${
                                    billingCycle === cy
                                      ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-400/40'
                                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {`${cy} (₹${cyFinal}${cyFinal < cyBase ? ` · was ₹${cyBase}` : ''})`}
                                </button>
                              );
                            })}
                          </div>
                          <div
                            key={`modal-payable-${selectedPaidPlan}-${billingCycle}-${bd.finalPrice}-${activeDays}`}
                            data-no-translate="true"
                            translate="no"
                            className="notranslate text-right"
                          >
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize tabular-nums">
                              {`${billingCycle} (${activeDays} Days) Payable`}
                            </div>
                            <div className="flex items-baseline justify-end gap-1.5">
                              {bd.discountPercent > 0 && (
                                <span className="text-xs line-through text-slate-400 tabular-nums">
                                  {`₹${bd.basePrice}`}
                                </span>
                              )}
                              <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {`₹${bd.finalPrice}`}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Inline Promo Code Input right inside the Payment Modal */}
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
                          <div className="relative flex-1 min-w-[150px]">
                            <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={couponInput}
                              onChange={(e) => {
                                const val = e.target.value.toUpperCase();
                                setCouponInput(val);
                                if (!val.trim()) {
                                  setCouponRecord(null);
                                  setCouponError(null);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleApplyCoupon();
                                }
                              }}
                              placeholder="Promo Code daalein"
                              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleApplyCoupon}
                            disabled={checkingCoupon || !couponInput.trim()}
                            className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                          >
                            {checkingCoupon ? 'Checking...' : 'Apply'}
                          </button>
                          {(couponRecord || couponError) && (
                            <button
                              type="button"
                              onClick={handleRemoveCoupon}
                              className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        {couponMsg && (
                          <div
                            className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-2 border ${
                              couponMsg.ok
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {couponMsg.ok ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{couponMsg.text}</span>
                          </div>
                        )}

                        {bd.discountPercent > 0 && (
                          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 text-emerald-800 dark:text-emerald-200">
                            <span>
                              Original: <strong>₹{bd.basePrice}</strong> · Promo <strong>{appliedCoupon?.code}</strong> (-{bd.discountPercent}% = -₹{bd.discountAmount})
                            </span>
                            <span className="font-black">
                              Payable: ₹{bd.finalPrice}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {computeFinalPrice(selectedPaidPlan, billingCycle) === 0 && appliedCoupon ? (
                    <form onSubmit={handleSubmitPayment} className="rounded-3xl bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-400/60 p-6 text-center space-y-4">
                      <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                      <h4 className="text-lg font-extrabold text-emerald-900 dark:text-emerald-200">
                        100% OFF Promo Code Applied — ₹0 Payable!
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 max-w-md mx-auto">
                        Promo code <strong>{appliedCoupon.code}</strong> se aapko <strong>100% discount</strong> mila hai ({plans[selectedPaidPlan].name} · <span className="uppercase">{billingCycle}</span>). Koi UPI payment ya screenshot upload karne ki zarurat nahi hai — niche click karke apna zero-payment activation request submit karein.
                      </p>
                      {formError && (
                        <div className="text-xs bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl px-3.5 py-2.5">
                          {formError}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={submittingPayment}
                        className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition"
                      >
                        {submittingPayment ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Submitting 100% OFF Redemption...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            Redeem 100% OFF ({plans[selectedPaidPlan].name} · {billingCycle}) — ₹0
                          </>
                        )}
                      </button>
                    </form>
                  ) : (
                    <>
                  {/* CLEAN OFFICIAL UPI SCANNER CARD (Cropped & Clutter-Free!) */}
                  <div className="rounded-3xl bg-gradient-to-b from-sky-50 to-white dark:from-slate-800 dark:to-slate-900 border-2 border-sky-400/50 p-5 text-center space-y-4 shadow-sm">
                    <div className="space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-900/50 px-3 py-1 rounded-full">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified Official Merchant QR
                      </div>
                      <div className="pt-1">
                        <span
                          key={`qr-pay-badge-${selectedPaidPlan}-${billingCycle}-${computeFinalPrice(selectedPaidPlan, billingCycle)}`}
                          data-no-translate="true"
                          translate="no"
                          className="notranslate inline-flex items-center gap-1.5 px-3.5 py-1 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-black shadow-sm tabular-nums"
                        >
                          {`Pay Exactly ₹${computeFinalPrice(selectedPaidPlan, billingCycle)} · ${plans[selectedPaidPlan].name} ${billingCycle.toUpperCase()} (${getPlanValidityDays(plans[selectedPaidPlan], billingCycle)} Days)`}
                        </span>
                      </div>
                      <div className="text-lg font-extrabold text-slate-900 dark:text-white pt-0.5">
                        {upiSettings.payeeName}
                      </div>
                      <div className="inline-flex items-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-200">
                        <span>UPI ID: {upiSettings.upiId}</span>
                        <button
                          type="button"
                          onClick={handleCopyUpi}
                          className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 font-sans font-semibold"
                        >
                          {copiedUpi ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedUpi ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>

                    {/* Clean White Framed QR Image (No phone bar / No bottom settings clutter!) */}
                    <div className="inline-block bg-white p-4 rounded-3xl shadow-md border-4 border-sky-500/80">
                      {upiSettings.customQrUrl ? (
                        <img
                          src={upiSettings.customQrUrl}
                          alt="Official UPI Payment QR Code"
                          className="w-56 h-56 sm:w-64 sm:h-64 object-contain rounded-xl"
                        />
                      ) : qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt={`Official UPI QR for ${upiSettings.payeeName}`}
                          className="w-56 h-56 sm:w-64 sm:h-64 object-contain"
                        />
                      ) : (
                        <div className="w-56 h-56 flex items-center justify-center text-slate-400 text-xs">
                          Generating QR...
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        Paytm
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        Google Pay
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        PhonePe
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        BHIM UPI
                      </span>
                    </div>

                    {/* Download QR & Save QR Card buttons */}
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={handleDownloadQrOnly}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold hover:opacity-90"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download QR Code
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadQrCard}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                      >
                        <FileImage className="w-3.5 h-3.5" />
                        Save QR Card Screenshot
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg mx-auto">
                      {upiSettings.instructions}
                      <span className="block mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Tip: Agar aap isi phone se scan nahi kar paa rahe hain, toh &quot;Save QR Card Screenshot&quot; download karke Paytm/GPay/PhonePe ke &quot;Scan from Gallery&quot; ya dusre phone se scan karein.
                      </span>
                    </p>
                  </div>

                  {/* STEP 2: PAYMENT SCREENSHOT & UTR VERIFICATION FORM */}
                  <form onSubmit={handleSubmitPayment} className="space-y-4">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                        2
                      </span>
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                        Payment Verification Form (UTR &amp; Screenshot Submit Karein)
                      </h4>
                    </div>

                    {/* Auto-filled Account & Plan Summary (Supports both Google & Guest ID checkout!) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div>
                        <span className="text-slate-500">User Name:</span>{' '}
                        <strong
                          data-no-translate="true"
                          translate="no"
                          className="text-slate-900 dark:text-white notranslate"
                        >
                          {user
                            ? googleDisplayName || user.displayName || 'Student'
                            : getOrCreateGuestIdentity().username}
                        </strong>
                      </div>
                      <div>
                        {user ? (
                          <>
                            <span className="text-slate-500">Google Email:</span>{' '}
                            <strong className="text-slate-900 dark:text-white break-all">{user.email}</strong>
                          </>
                        ) : (
                          <div className="space-y-1">
                            <span className="text-slate-500 block">Optional Gmail (for later sync):</span>
                            <input
                              type="email"
                              value={guestContactEmail}
                              onChange={(e) => setGuestContactEmail(e.target.value)}
                              placeholder="name@gmail.com (optional)"
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                            />
                          </div>
                        )}
                      </div>
                      <div>
                        <span className="text-slate-500">{user ? 'User ID:' : 'Permanent Guest ID:'}</span>{' '}
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          {user ? user.uid : getOrCreateGuestIdentity().id}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Selected Plan:</span>{' '}
                        <strong
                          key={`form-selected-${selectedPaidPlan}-${billingCycle}-${computeFinalPrice(selectedPaidPlan, billingCycle)}`}
                          data-no-translate="true"
                          translate="no"
                          className="notranslate text-indigo-600 dark:text-indigo-400 uppercase tabular-nums"
                        >
                          {`${selectedPaidPlan} (${billingCycle}) · ₹${computeFinalPrice(selectedPaidPlan, billingCycle)}`}
                        </strong>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          UTR / UPI Transaction Reference Number *
                        </label>
                        <input
                          type="text"
                          required
                          value={utrInput}
                          onChange={(e) => setUtrInput(e.target.value.toUpperCase())}
                          placeholder="e.g., 434512890123"
                          maxLength={30}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          Paytm/GPay/PhonePe receipt mein likha 12-digit UTR / Ref No.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Payment Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={paymentDate}
                          max={getTodayDateKey()}
                          onChange={(e) => setPaymentDate(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    {/* Visual Demo Guides: 1) Where to find 12-digit UTR  2) How to capture & upload valid Payment Screenshot */}
                    <div className="rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-slate-900/90 p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-800 dark:text-amber-300">
                          <HelpCircle className="w-4 h-4 shrink-0" />
                          <span>Payment Demo Guide (UTR &amp; Screenshot)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDemoLightboxKind(activePaymentGuideTab)}
                          className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
                        >
                          Full Size Zoom
                        </button>
                      </div>

                      {/* Segmented Guide Switcher */}
                      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => setActivePaymentGuideTab('utr')}
                          className={`px-2.5 py-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors truncate ${
                            activePaymentGuideTab === 'utr'
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          1. UTR कहाँ मिलेगा?
                        </button>
                        <button
                          type="button"
                          onClick={() => setActivePaymentGuideTab('screenshot')}
                          className={`px-2.5 py-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors truncate ${
                            activePaymentGuideTab === 'screenshot'
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          2. Screenshot कैसे Upload करें?
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDemoLightboxKind(activePaymentGuideTab)}
                        className="block w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 group"
                        aria-label={
                          activePaymentGuideTab === 'utr'
                            ? 'Zoom 12-digit UTR / UPI Transaction Reference Number Demo Guide'
                            : 'Zoom Payment Screenshot Capture and Upload Demo Guide'
                        }
                      >
                        <img
                          src={
                            activePaymentGuideTab === 'utr'
                              ? UTR_PAYMENT_GUIDE_IMG
                              : screenshotUploadGuideImg
                          }
                          alt={
                            activePaymentGuideTab === 'utr'
                              ? 'Step-by-step demo guide showing where to find the 12-digit UTR number in Google Pay, PhonePe, and Paytm'
                              : 'Step-by-step demo guide showing how to take a valid full-screen payment screenshot and upload it with UTR and Payment Date in NIRAJ SmartStudy AI'
                          }
                          referrerPolicy="no-referrer"
                          className="w-full h-auto object-cover group-hover:scale-[1.01] transition-transform"
                        />
                      </button>

                      {/* Dynamic App-Exact Payment Checklist */}
                      <div className="rounded-xl bg-white/90 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700/80 p-2.5 space-y-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                        <div className="font-bold text-slate-900 dark:text-white">
                          इस App में Verification के लिए क्या ज़रूरी है:
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          <div className="rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 px-2.5 py-1.5">
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              Auto-Filled (अपने आप भरा है):
                            </span>{' '}
                            Name, Google Email, Plan (
                            <span className="uppercase font-semibold">
                              {selectedPaidPlan} · {billingCycle}
                            </span>
                            ) और Amount (<strong className="tabular-nums">₹{computeFinalPrice(selectedPaidPlan, billingCycle)}</strong>)
                          </div>
                          <div className="rounded-lg bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/50 px-2.5 py-1.5">
                            <span className="font-bold text-indigo-700 dark:text-indigo-300">
                              आपको सिर्फ़ 3 चीज़ें देनी हैं:
                            </span>{' '}
                            <strong>12-Digit UTR</strong> · <strong>Payment Date</strong> · <strong>Clear Screenshot</strong> (JPG/PNG, Max 2 MB)
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-0.5">
                          <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 px-2.5 py-1.5 border border-slate-200/80 dark:border-slate-700/70">
                            <strong className="text-blue-700 dark:text-sky-300">Google Pay:</strong> View details → <strong>UPI Transaction ID</strong>
                          </div>
                          <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 px-2.5 py-1.5 border border-slate-200/80 dark:border-slate-700/70">
                            <strong className="text-purple-700 dark:text-purple-300">PhonePe:</strong> View more → <strong>UTR / UPI Ref ID</strong>
                          </div>
                          <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 px-2.5 py-1.5 border border-slate-200/80 dark:border-slate-700/70">
                            <strong className="text-sky-700 dark:text-cyan-300">Paytm / BHIM:</strong> View Details → <strong>UPI Ref. No. / UTR</strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Screenshot Upload Box */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Payment Screenshot Upload (JPG, JPEG, PNG · Max 2 MB) *
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePaymentGuideTab('screenshot');
                            setDemoLightboxKind('screenshot');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          <FileImage className="w-3.5 h-3.5" />
                          <span>सही Screenshot Demo देखें</span>
                        </button>
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/jpg"
                        onChange={handleScreenshotChange}
                        className="hidden"
                      />
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="cursor-pointer rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 bg-slate-50 dark:bg-slate-800/50 p-4 text-center transition"
                      >
                        {screenshotPreview ? (
                          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                            <img
                              src={screenshotPreview}
                              alt="Uploaded payment proof preview"
                              className="h-28 w-auto rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm object-contain"
                            />
                            <div className="text-left text-xs space-y-1">
                              <div className="font-bold text-emerald-600 dark:text-emerald-400">
                                Screenshot Selected
                              </div>
                              <div className="text-slate-600 dark:text-slate-300">
                                {screenshotFile?.name} ({Math.round((screenshotFile?.size || 0) / 1024)} KB)
                              </div>
                              <div className="text-indigo-600 dark:text-indigo-400 font-semibold">
                                Click to change image
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="py-3 space-y-1.5">
                            <Upload className="w-7 h-7 text-indigo-500 mx-auto" />
                            <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                              Click to Upload Payment Screenshot
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Accepted formats: JPG, JPEG, PNG (up to 2 MB)
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {formError && (
                      <div className="text-xs sm:text-sm bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl px-3.5 py-2.5 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{formError}</span>
                      </div>
                    )}

                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-3 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Important: Sirf screenshot ke aadhar par membership automatic active nahi hoti. Admin aapke UTR number ko real Bank/UPI record se verify karne ke baad membership activate karega. Duplicate UTR submit karna mana hai.
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingPayment}
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 disabled:opacity-50 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition"
                    >
                      {submittingPayment ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Submitting Payment Proof...
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          Submit Payment for Verification
                        </>
                      )}
                    </button>
                  </form>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Size Payment Demo Image Lightbox (UTR + Screenshot Guides) */}
      {demoLightboxKind && (
        <div
          className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setDemoLightboxKind(null)}
        >
          <div
            className="w-full max-w-4xl rounded-2xl bg-[#0F172A] border border-indigo-400/40 overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDemoLightboxKind('utr');
                    setActivePaymentGuideTab('utr');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    demoLightboxKind === 'utr'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  1. UTR कहाँ मिलेगा?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDemoLightboxKind('screenshot');
                    setActivePaymentGuideTab('screenshot');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    demoLightboxKind === 'screenshot'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  2. Screenshot कैसे Upload करें?
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDemoLightboxKind(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                aria-label="Close Payment Demo Preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 sm:p-4 space-y-3 max-h-[82vh] overflow-y-auto">
              <img
                src={
                  demoLightboxKind === 'utr'
                    ? UTR_PAYMENT_GUIDE_IMG
                    : screenshotUploadGuideImg
                }
                alt={
                  demoLightboxKind === 'utr'
                    ? 'Full size UTR / UPI Transaction Reference Number Demo Guide for Google Pay, PhonePe, and Paytm'
                    : 'Full size Payment Screenshot Capture and Upload Demo Guide for NIRAJ SmartStudy AI'
                }
                referrerPolicy="no-referrer"
                className="w-full h-auto rounded-xl border border-white/10 bg-white"
              />
              {demoLightboxKind === 'utr' ? (
                <p className="text-xs text-slate-300 leading-relaxed">
                  Payment successful होने के बाद Transaction Details खोलें — <strong>Google Pay</strong> में{' '}
                  <span className="text-amber-300 font-bold">UPI Transaction ID</span>, <strong>PhonePe</strong> में{' '}
                  <span className="text-amber-300 font-bold">UTR / UPI Reference ID</span>, और <strong>Paytm / BHIM</strong> में{' '}
                  <span className="text-amber-300 font-bold">UPI Ref. No. / UTR</span> के सामने 12 अंकों का नंबर (जैसे{' '}
                  <span className="font-mono text-white">434512890123</span>) लिखा होता है। हमारे App में Name, Email, Plan और Amount अपने आप भरे हैं — आपको सिर्फ़ <strong>12-Digit UTR</strong>, <strong>Payment Date</strong> और <strong>Clear Screenshot</strong> सबमिट करना है।
                </p>
              ) : (
                <p className="text-xs text-slate-300 leading-relaxed">
                  केवल <strong>Payment Successful</strong> वाली पूरी और साफ़ स्क्रीन का Screenshot (<strong>JPG / PNG, Max 2 MB</strong>) अपलोड करें जिसमें Amount, Date/Time, Payee (<strong>{upiSettings.payeeName}</strong>) और <strong>12-Digit UTR</strong> साफ़ दिख रहा हो। अधूरा, क्रॉप या धुंधला स्क्रीनशॉट और Duplicate UTR स्वीकार नहीं किया जाता। Admin Bank Verification के बाद 24 घंटे में Plan Active हो जाएगा।
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
        <button
          type="button"
          onClick={() => navigate('/payment-policy')}
          className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Subscription &amp; Payment Policy
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => navigate('/terms')}
          className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
        >
          Terms &amp; Conditions
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => navigate('/privacy')}
          className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
        >
          Privacy Policy
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => navigate('/delete-account')}
          className="text-red-600 dark:text-red-400 hover:underline"
        >
          Delete Account
        </button>
      </div>
    </div>
  );
}
