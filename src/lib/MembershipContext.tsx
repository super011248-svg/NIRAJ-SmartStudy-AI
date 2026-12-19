import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from './AuthContext';
import { getTodayDateKey } from './levelLimits';
import {
  BillingCycle,
  CreditActionKey,
  DEFAULT_MEMBERSHIP_PLANS,
  getMonthCycleKey,
  isSubscriptionActive,
  MembershipPlanConfig,
  MembershipPlanId,
  PaymentRequestRecord,
  PaymentRequestStatus,
  PlanFeatureKey,
  RefundStatus,
  resolveEffectivePlan,
  UserSubscriptionRecord,
} from './membershipConfig';
import { fetchAllMembershipPlans } from './membershipService';
import { getOrCreateGuestIdentity } from './guestIdentity';
import type {
  RewardCertificateRecord,
  RewardNotificationRecord,
  UserEffectiveMembershipSummary,
} from './leaderboardRewardsTypes';

export interface CreditStatusSnapshot {
  planId: MembershipPlanId;
  dailyLimit: number;
  dailyUsed: number;
  dailyRemaining: number;
  monthlyLimit: number;
  monthlyUsed: number;
  monthlyRemaining: number;
  dailyScanUsed: number;
  dailyScanLimit: number;
  dailyQuizUsed: number;
  dailyQuizLimit: number;
  dailyPdfUsed: number;
  dailyPdfLimit: number;
  dailyDiagramUsed: number;
  dailyDiagramLimit: number;
  daily3dDiagramUsed: number;
  daily3dDiagramLimit: number;
  cycleMonth: string;
  dateKey: string;
}

export interface MembershipContextValue {
  ready: boolean;
  plans: Record<MembershipPlanId, MembershipPlanConfig>;
  activePlan: MembershipPlanId;
  activePlanConfig: MembershipPlanConfig;
  subscription: UserSubscriptionRecord | null;
  pendingPaymentRequest: PaymentRequestRecord | null;
  latestPaymentRequest: PaymentRequestRecord | null;
  isExpiredSubscription: boolean;
  credits: CreditStatusSnapshot;
  gatewayConfigured: boolean;
  gatewayProvider: string | null;
  hasFeature: (feature: PlanFeatureKey) => boolean;
  getCreditCost: (action: CreditActionKey) => number;
  refreshPlans: () => Promise<void>;
  refreshCreditBalance: () => Promise<void>;
  recordLocalCreditHint: (delta: Partial<CreditStatusSnapshot>) => void;
  consumePdfExportQuota: () => { allowed: boolean; reason?: string };
  entitlementSummary: UserEffectiveMembershipSummary | null;
  rewardCertificates: RewardCertificateRecord[];
  rewardNotifications: RewardNotificationRecord[];
  refreshEntitlements: () => Promise<void>;
  markRewardNotificationRead: (id: string) => Promise<void>;
}

const MembershipContext = createContext<MembershipContextValue | null>(null);

const LOCAL_PDF_COUNT_KEY = 'niraj_pdf_export_count_v1';

export const MembershipProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;

  const [ready, setReady] = useState(false);
  const [plans, setPlans] = useState<Record<MembershipPlanId, MembershipPlanConfig>>(
    DEFAULT_MEMBERSHIP_PLANS
  );
  const [subscription, setSubscription] = useState<UserSubscriptionRecord | null>(null);
  const [pendingPaymentRequest, setPendingPaymentRequest] =
    useState<PaymentRequestRecord | null>(null);
  const [latestPaymentRequest, setLatestPaymentRequest] =
    useState<PaymentRequestRecord | null>(null);
  const [gatewayConfigured, setGatewayConfigured] = useState(false);
  const [gatewayProvider, setGatewayProvider] = useState<string | null>(null);
  const [entitlementSummary, setEntitlementSummary] =
    useState<UserEffectiveMembershipSummary | null>(null);
  const [rewardCertificates, setRewardCertificates] = useState<RewardCertificateRecord[]>([]);
  const [rewardNotifications, setRewardNotifications] = useState<RewardNotificationRecord[]>([]);

  const [creditUsage, setCreditUsage] = useState<{
    dailyUsed: number;
    monthlyUsed: number;
    dailyScanUsed: number;
    dailyQuizUsed: number;
    dailyPdfUsed: number;
    dailyDiagramUsed: number;
    daily3dDiagramUsed: number;
    bonusCreditsToday: number;
    bonusMonthlyCredits: number;
    bonusScanToday: number;
    bonusQuizToday: number;
    bonusPdfToday: number;
    bonusDiagramToday: number;
    dateKey: string;
    cycleMonth: string;
  }>(() => ({
    dailyUsed: 0,
    monthlyUsed: 0,
    dailyScanUsed: 0,
    dailyQuizUsed: 0,
    dailyPdfUsed: 0,
    dailyDiagramUsed: 0,
    daily3dDiagramUsed: 0,
    bonusCreditsToday: 0,
    bonusMonthlyCredits: 0,
    bonusScanToday: 0,
    bonusQuizToday: 0,
    bonusPdfToday: 0,
    bonusDiagramToday: 0,
    dateKey: getTodayDateKey(),
    cycleMonth: getMonthCycleKey(),
  }));

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const refreshPlans = useCallback(async () => {
    const loaded = await fetchAllMembershipPlans();
    setPlans(loaded);
  }, []);

  // Load dynamic plans from Firestore + payment gateway status from server on mount
  useEffect(() => {
    refreshPlans().catch(() => {});
    fetch('/api/subscriptions/gateway-status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setGatewayConfigured(Boolean(data.configured));
          setGatewayProvider(typeof data.provider === 'string' ? data.provider : null);
        }
      })
      .catch(() => {});
  }, [refreshPlans]);

  // Listen to verified /userSubscriptions/{uid} in real time for signed-in Google users
  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setSubscription(null);
      setReady(true);
      return;
    }

    const subRef = doc(db, 'userSubscriptions', uid);
    const unsub = onSnapshot(
      subRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setSubscription({
            userId: d.userId || uid,
            email: d.email,
            plan: d.plan === 'plus' || d.plan === 'pro' ? d.plan : 'free',
            billingCycle:
              d.billingCycle === 'weekly' ||
              d.billingCycle === 'monthly' ||
              d.billingCycle === 'yearly'
                ? d.billingCycle
                : 'none',
            status: d.status || 'active',
            paymentStatus: d.paymentStatus || 'unpaid',
            paymentProvider: d.paymentProvider,
            paymentReference: d.paymentReference,
            amountPaidInr: typeof d.amountPaidInr === 'number' ? d.amountPaidInr : undefined,
            couponCode: d.couponCode,
            startsAt: d.startsAt,
            expiresAt: d.expiresAt,
            updatedAt:
              typeof d.updatedAt?.toDate === 'function'
                ? d.updatedAt.toDate().toISOString()
                : undefined,
          });
        } else {
          setSubscription(null);
        }
        setReady(true);
      },
      () => {
        setSubscription(null);
        setReady(true);
      }
    );

    return () => unsub();
  }, [authReady, uid]);

  // Listen to signed-in user's manual paymentRequests in real time so "Under Process (Up to 24h)"
  // updates immediately upon submission and flips to verified active automatically upon approval.
  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setPendingPaymentRequest(null);
      setLatestPaymentRequest(null);
      return;
    }

    const toIsoSafe = (val: any): string => {
      if (typeof val?.toDate === 'function') return val.toDate().toISOString();
      if (typeof val === 'string' && val.trim()) return val;
      return new Date().toISOString();
    };

    const reqQuery = query(
      collection(db, 'paymentRequests'),
      where('userId', '==', uid),
      limit(20)
    );
    const unsub = onSnapshot(
      reqQuery,
      (snap) => {
        const rows: PaymentRequestRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            const cycle: BillingCycle =
              data.billingCycle === 'yearly'
                ? 'yearly'
                : data.billingCycle === 'weekly'
                  ? 'weekly'
                  : 'monthly';
            return {
              id: d.id,
              submissionId: String(data.submissionId || d.id),
              userId: String(data.userId || uid),
              userEmail: String(data.userEmail || ''),
              userName: String(data.userName || 'Student'),
              planId: (data.planId === 'pro' ? 'pro' : 'plus') as 'plus' | 'pro',
              billingCycle: cycle,
              durationDays:
                Number(data.durationDays) ||
                (cycle === 'yearly' ? 365 : cycle === 'weekly' ? 7 : 30),
              amountInr: Number(data.amountInr) || 0,
              couponCode: typeof data.couponCode === 'string' ? data.couponCode : '',
              utrNumber: String(data.utrNumber || ''),
              paymentDate: String(data.paymentDate || ''),
              screenshotUrl: String(data.screenshotUrl || ''),
              status: (data.status || 'pending') as PaymentRequestStatus,
              refundStatus: (data.refundStatus || 'none') as RefundStatus,
              adminReason: typeof data.adminReason === 'string' ? data.adminReason : '',
              reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : '',
              reviewedAt: typeof data.reviewedAt === 'string' ? data.reviewedAt : '',
              activatedAt: typeof data.activatedAt === 'string' ? data.activatedAt : '',
              expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : '',
              createdAt: toIsoSafe(data.createdAt),
              updatedAt: toIsoSafe(data.updatedAt),
            };
          })
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

        setLatestPaymentRequest(rows[0] ?? null);
        const pending =
          rows.find((r) => r.status === 'pending' || r.status === 'under_review') ?? null;
        setPendingPaymentRequest(pending);
      },
      () => {
        setPendingPaymentRequest(null);
        setLatestPaymentRequest(null);
      }
    );

    return () => unsub();
  }, [authReady, uid]);

  // Fetch authoritative server-verified credit balance & plan snapshot
  const refreshCreditBalance = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      const activeUser = userRef.current;
      if (activeUser) {
        const token = await activeUser.getIdToken().catch(() => null);
        if (token) headers['Authorization'] = `Bearer ${token}`;
      } else {
        const guest = getOrCreateGuestIdentity();
        headers['X-Guest-Id'] = guest.id;
      }
      const resp = await fetch('/api/subscriptions/status', {
        headers,
        cache: 'no-store',
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data?.credits) {
        const activePlanCfg = data?.planConfig;
        setCreditUsage((prev) => ({
          ...prev,
          dailyUsed: Number(data.credits.dailyUsed) || 0,
          monthlyUsed: Number(data.credits.monthlyUsed) || 0,
          dailyScanUsed: Number(data.credits.dailyScanUsed) || 0,
          dailyQuizUsed: Number(data.credits.dailyQuizUsed) || 0,
          dailyPdfUsed: Number(data.credits.dailyPdfUsed) || 0,
          dailyDiagramUsed: Number(data.credits.dailyDiagramUsed) || 0,
          daily3dDiagramUsed: Number(data.credits.daily3dDiagramUsed) || 0,
          bonusCreditsToday:
            typeof data.credits.dailyLimit === 'number' && activePlanCfg?.dailyCredits
              ? Math.max(0, data.credits.dailyLimit - activePlanCfg.dailyCredits)
              : prev.bonusCreditsToday,
          bonusMonthlyCredits:
            typeof data.credits.monthlyLimit === 'number' && activePlanCfg?.monthlyCredits
              ? Math.max(0, data.credits.monthlyLimit - activePlanCfg.monthlyCredits)
              : prev.bonusMonthlyCredits,
          bonusScanToday:
            typeof data.credits.dailyScanLimit === 'number' && activePlanCfg?.dailyScanLimit !== undefined
              ? Math.max(0, data.credits.dailyScanLimit - activePlanCfg.dailyScanLimit)
              : prev.bonusScanToday,
          bonusQuizToday:
            typeof data.credits.dailyQuizLimit === 'number' && activePlanCfg?.dailyQuizLimit !== undefined
              ? Math.max(0, data.credits.dailyQuizLimit - activePlanCfg.dailyQuizLimit)
              : prev.bonusQuizToday,
          bonusPdfToday:
            typeof data.credits.dailyPdfLimit === 'number' && activePlanCfg?.dailyPdfLimit !== undefined
              ? Math.max(0, data.credits.dailyPdfLimit - activePlanCfg.dailyPdfLimit)
              : prev.bonusPdfToday,
          bonusDiagramToday:
            typeof data.credits.dailyDiagramLimit === 'number' &&
            activePlanCfg?.dailyDiagramLimit !== undefined
              ? Math.max(0, data.credits.dailyDiagramLimit - activePlanCfg.dailyDiagramLimit)
              : prev.bonusDiagramToday,
          dateKey: data.credits.dateKey || getTodayDateKey(),
          cycleMonth: data.credits.cycleMonth || getMonthCycleKey(),
        }));
      }
      if (data?.plans) {
        setPlans(data.plans);
      }
      if (data?.entitlementSummary !== undefined) {
        setEntitlementSummary(data.entitlementSummary);
      }
    } catch {
      // Non-fatal when offline
    }
  }, []);

  const refreshEntitlements = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser) {
      setEntitlementSummary(null);
      setRewardCertificates([]);
      setRewardNotifications([]);
      return;
    }
    try {
      const token = await activeUser.getIdToken().catch(() => null);
      if (!token) return;
      const resp = await fetch('/api/entitlements/me', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!resp.ok) return;
      const data = await resp.json();
      setEntitlementSummary(data?.summary ?? null);
      setRewardCertificates(Array.isArray(data?.certificates) ? data.certificates : []);
      setRewardNotifications(Array.isArray(data?.notifications) ? data.notifications : []);
    } catch {
      // Non-fatal when offline
    }
  }, []);

  const markRewardNotificationRead = useCallback(async (id: string) => {
    const activeUser = userRef.current;
    if (!activeUser || !id) return;
    setRewardNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    try {
      const token = await activeUser.getIdToken().catch(() => null);
      if (!token) return;
      await fetch(`/api/entitlements/notifications/${encodeURIComponent(id)}/read`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    refreshCreditBalance().catch(() => {});
    refreshEntitlements().catch(() => {});
  }, [authReady, uid, subscription?.plan, subscription?.status, refreshCreditBalance, refreshEntitlements]);

  // Listen for live credit balance updates emitted after any server AI call
  useEffect(() => {
    const onCreditUpdate = (e: Event) => {
      const detail = (e as CustomEvent<Partial<CreditStatusSnapshot>>)?.detail;
      if (!detail) return;
      setCreditUsage((prev) => ({
        ...prev,
        dailyUsed: typeof detail.dailyUsed === 'number' ? detail.dailyUsed : prev.dailyUsed,
        monthlyUsed: typeof detail.monthlyUsed === 'number' ? detail.monthlyUsed : prev.monthlyUsed,
        dailyScanUsed:
          typeof detail.dailyScanUsed === 'number' ? detail.dailyScanUsed : prev.dailyScanUsed,
        dailyQuizUsed:
          typeof detail.dailyQuizUsed === 'number' ? detail.dailyQuizUsed : prev.dailyQuizUsed,
        dailyPdfUsed:
          typeof detail.dailyPdfUsed === 'number' ? detail.dailyPdfUsed : prev.dailyPdfUsed,
        dailyDiagramUsed:
          typeof detail.dailyDiagramUsed === 'number'
            ? detail.dailyDiagramUsed
            : prev.dailyDiagramUsed,
        daily3dDiagramUsed:
          typeof detail.daily3dDiagramUsed === 'number'
            ? detail.daily3dDiagramUsed
            : prev.daily3dDiagramUsed,
      }));
    };
    window.addEventListener('niraj-credits-updated', onCreditUpdate);
    return () => {
      window.removeEventListener('niraj-credits-updated', onCreditUpdate);
    };
  }, []);

  const basePlan = resolveEffectivePlan(Boolean(uid), subscription);
  const rewardEffectivePlan = entitlementSummary?.effectivePlan;
  const activePlan: MembershipPlanId =
    uid && rewardEffectivePlan === 'pro'
      ? 'pro'
      : uid && rewardEffectivePlan === 'plus' && basePlan !== 'pro'
        ? 'plus'
        : basePlan;
  const activePlanConfig = plans[activePlan] || DEFAULT_MEMBERSHIP_PLANS[activePlan];

  const isExpiredSubscription = Boolean(
    uid &&
      subscription &&
      (subscription.plan === 'plus' || subscription.plan === 'pro') &&
      !isSubscriptionActive(subscription)
  );

  const today = getTodayDateKey();
  const monthKey = getMonthCycleKey();
  const safeDailyUsed = creditUsage.dateKey === today ? creditUsage.dailyUsed : 0;
  const safeMonthlyUsed = creditUsage.cycleMonth === monthKey ? creditUsage.monthlyUsed : 0;
  const safeDailyScan = creditUsage.dateKey === today ? creditUsage.dailyScanUsed : 0;
  const safeDailyQuiz = creditUsage.dateKey === today ? creditUsage.dailyQuizUsed : 0;

  // Read local PDF counter for today
  const getTodayPdfCount = (): number => {
    try {
      const raw = localStorage.getItem(LOCAL_PDF_COUNT_KEY);
      if (!raw) return creditUsage.dailyPdfUsed;
      const parsed = JSON.parse(raw);
      if (parsed?.dateKey === today && parsed?.id === (uid || 'guest')) {
        return Math.max(Number(parsed.count) || 0, creditUsage.dailyPdfUsed);
      }
    } catch {}
    return creditUsage.dailyPdfUsed;
  };
  const safeDailyPdf = getTodayPdfCount();

  const safeDailyDiagram = creditUsage.dateKey === today ? creditUsage.dailyDiagramUsed : 0;
  const safeDaily3dDiagram = creditUsage.dateKey === today ? creditUsage.daily3dDiagramUsed : 0;

  const bonusCreditsToday = creditUsage.dateKey === today ? creditUsage.bonusCreditsToday : 0;
  const bonusMonthlyCredits = creditUsage.cycleMonth === monthKey ? creditUsage.bonusMonthlyCredits : 0;
  const bonusScanToday = creditUsage.dateKey === today ? creditUsage.bonusScanToday : 0;
  const bonusQuizToday = creditUsage.dateKey === today ? creditUsage.bonusQuizToday : 0;
  const bonusPdfToday = creditUsage.dateKey === today ? creditUsage.bonusPdfToday : 0;
  const bonusDiagramToday = creditUsage.dateKey === today ? creditUsage.bonusDiagramToday : 0;

  const effectiveDailyLimit = activePlanConfig.dailyCredits + bonusCreditsToday;
  const effectiveMonthlyLimit = activePlanConfig.monthlyCredits + bonusMonthlyCredits;
  const effectiveScanLimit = activePlanConfig.dailyScanLimit + bonusScanToday;
  const effectiveQuizLimit = activePlanConfig.dailyQuizLimit + bonusQuizToday;
  const effectivePdfLimit = activePlanConfig.dailyPdfLimit + bonusPdfToday;
  const effectiveDiagramLimit =
    Number(
      activePlanConfig.dailyDiagramLimit ??
        DEFAULT_MEMBERSHIP_PLANS[activePlan].dailyDiagramLimit ??
        2
    ) + bonusDiagramToday;

  const credits: CreditStatusSnapshot = {
    planId: activePlan,
    dailyLimit: effectiveDailyLimit,
    dailyUsed: safeDailyUsed,
    dailyRemaining: Math.max(0, effectiveDailyLimit - safeDailyUsed),
    monthlyLimit: effectiveMonthlyLimit,
    monthlyUsed: safeMonthlyUsed,
    monthlyRemaining: Math.max(0, effectiveMonthlyLimit - safeMonthlyUsed),
    dailyScanUsed: safeDailyScan,
    dailyScanLimit: effectiveScanLimit,
    dailyQuizUsed: safeDailyQuiz,
    dailyQuizLimit: effectiveQuizLimit,
    dailyPdfUsed: safeDailyPdf,
    dailyPdfLimit: effectivePdfLimit,
    dailyDiagramUsed: safeDailyDiagram,
    dailyDiagramLimit: effectiveDiagramLimit,
    daily3dDiagramUsed: safeDaily3dDiagram,
    daily3dDiagramLimit: Number(
      activePlanConfig.daily3dDiagramLimit ?? DEFAULT_MEMBERSHIP_PLANS[activePlan].daily3dDiagramLimit ?? 0
    ),
    cycleMonth: monthKey,
    dateKey: today,
  };

  const hasFeature = useCallback(
    (feature: PlanFeatureKey): boolean => {
      return Boolean(activePlanConfig.features?.[feature]);
    },
    [activePlanConfig]
  );

  const getCreditCost = useCallback(
    (action: CreditActionKey): number => {
      return Math.max(0, Number(activePlanConfig.creditCosts?.[action] ?? 1));
    },
    [activePlanConfig]
  );

  const recordLocalCreditHint = useCallback((delta: Partial<CreditStatusSnapshot>) => {
    setCreditUsage((prev) => ({
      ...prev,
      dailyUsed: typeof delta.dailyUsed === 'number' ? delta.dailyUsed : prev.dailyUsed,
      monthlyUsed: typeof delta.monthlyUsed === 'number' ? delta.monthlyUsed : prev.monthlyUsed,
      dailyScanUsed:
        typeof delta.dailyScanUsed === 'number' ? delta.dailyScanUsed : prev.dailyScanUsed,
      dailyQuizUsed:
        typeof delta.dailyQuizUsed === 'number' ? delta.dailyQuizUsed : prev.dailyQuizUsed,
      dailyPdfUsed:
        typeof delta.dailyPdfUsed === 'number' ? delta.dailyPdfUsed : prev.dailyPdfUsed,
    }));
  }, []);

  const consumePdfExportQuota = useCallback((): { allowed: boolean; reason?: string } => {
    if (!activePlanConfig.features.pdfExport || activePlanConfig.dailyPdfLimit <= 0) {
      return {
        allowed: false,
        reason:
          activePlan === 'guest'
            ? 'PDF Export requires a Free (Google Login), Plus, or Pro account.'
            : 'PDF Export is not enabled on your current plan. Upgrade to Plus or Pro.',
      };
    }
    const used = getTodayPdfCount();
    if (used >= effectivePdfLimit) {
      return {
        allowed: false,
        reason: `Daily PDF Export limit (${effectivePdfLimit}/${effectivePdfLimit}) reached for ${activePlanConfig.name} plan. Upgrade to Plus or Pro for higher limits.`,
      };
    }
    const nextCount = used + 1;
    try {
      localStorage.setItem(
        LOCAL_PDF_COUNT_KEY,
        JSON.stringify({ id: uid || 'guest', dateKey: today, count: nextCount })
      );
    } catch {}
    setCreditUsage((prev) => ({ ...prev, dailyPdfUsed: nextCount, dateKey: today }));
    return { allowed: true };
  }, [activePlan, activePlanConfig, today, uid]);

  return (
    <MembershipContext.Provider
      value={{
        ready,
        plans,
        activePlan,
        activePlanConfig,
        subscription,
        pendingPaymentRequest,
        latestPaymentRequest,
        isExpiredSubscription,
        credits,
        gatewayConfigured,
        gatewayProvider,
        hasFeature,
        getCreditCost,
        refreshPlans,
        refreshCreditBalance,
        recordLocalCreditHint,
        consumePdfExportQuota,
        entitlementSummary,
        rewardCertificates,
        rewardNotifications,
        refreshEntitlements,
        markRewardNotificationRead,
      }}
    >
      {children}
    </MembershipContext.Provider>
  );
};

export function useMembership(): MembershipContextValue {
  const ctx = useContext(MembershipContext);
  if (!ctx) {
    throw new Error('useMembership must be used within a MembershipProvider');
  }
  return ctx;
}
