import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ALL_PLAN_IDS,
  DEFAULT_MEMBERSHIP_PLANS,
  MembershipPlanConfig,
  MembershipPlanId,
  mergePlanWithDefaults,
  PromoCouponRecord,
  UserSubscriptionRecord,
} from './membershipConfig';

export async function fetchAllMembershipPlans(): Promise<Record<MembershipPlanId, MembershipPlanConfig>> {
  const result: Record<MembershipPlanId, MembershipPlanConfig> = {
    guest: { ...DEFAULT_MEMBERSHIP_PLANS.guest },
    free: { ...DEFAULT_MEMBERSHIP_PLANS.free },
    plus: { ...DEFAULT_MEMBERSHIP_PLANS.plus },
    pro: { ...DEFAULT_MEMBERSHIP_PLANS.pro },
  };
  try {
    const q = query(
      collection(db, 'subscriptionPlans'),
      where('public', '==', true),
      limit(10)
    );
    const snap = await getDocs(q);
    snap.docs.forEach((d) => {
      const id = d.id as MembershipPlanId;
      if (ALL_PLAN_IDS.includes(id)) {
        result[id] = mergePlanWithDefaults(id, d.data() as Partial<MembershipPlanConfig>);
      }
    });
  } catch (err) {
    // Gracefully fall back to default config if offline or not yet seeded
    console.warn('Using default membership plan config:', (err as Error)?.message || err);
  }
  return result;
}

export async function saveMembershipPlanAdmin(plan: MembershipPlanConfig): Promise<void> {
  const planId = plan.planId;
  const payload = {
    planId,
    name: String(plan.name || planId).trim().slice(0, 40),
    badgeText: String(plan.badgeText || '').trim().slice(0, 40),
    tagline: String(plan.tagline || '').trim().slice(0, 200),
    weeklyPriceInr: Math.max(0, Math.min(100000, Math.floor(Number(plan.weeklyPriceInr ?? (planId === 'pro' ? 39 : planId === 'plus' ? 19 : 0))))),
    monthlyPriceInr: Math.max(0, Math.min(100000, Math.floor(Number(plan.monthlyPriceInr) || 0))),
    yearlyPriceInr: Math.max(0, Math.min(1000000, Math.floor(Number(plan.yearlyPriceInr) || 0))),
    validityDaysWeekly: Math.max(0, Math.min(31, Math.floor(Number(plan.validityDaysWeekly ?? 7)))),
    validityDaysMonthly: Math.max(0, Math.min(366, Math.floor(Number(plan.validityDaysMonthly) || 30))),
    validityDaysYearly: Math.max(0, Math.min(3650, Math.floor(Number(plan.validityDaysYearly) || 365))),
    dailyCredits: Math.max(0, Math.min(100000, Math.floor(Number(plan.dailyCredits) || 0))),
    monthlyCredits: Math.max(0, Math.min(2000000, Math.floor(Number(plan.monthlyCredits) || 0))),
    dailyScanLimit: Math.max(0, Math.min(5000, Math.floor(Number(plan.dailyScanLimit) || 0))),
    dailyQuizLimit: Math.max(0, Math.min(5000, Math.floor(Number(plan.dailyQuizLimit) || 0))),
    maxQuizQuestions: Math.max(1, Math.min(200, Math.floor(Number(plan.maxQuizQuestions) || 5))),
    dailyPdfLimit: Math.max(0, Math.min(5000, Math.floor(Number(plan.dailyPdfLimit) || 0))),
    creditCosts: plan.creditCosts,
    features: plan.features,
    comparisonLabels: plan.comparisonLabels,
    highlights: (plan.highlights || []).map((h) => String(h).trim().slice(0, 160)).filter(Boolean).slice(0, 15),
    customFeatures: (plan.customFeatures || []).map((h) => String(h).trim().slice(0, 160)).filter(Boolean).slice(0, 15),
    public: true,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'subscriptionPlans', planId), payload);
    fetch('/api/subscriptions/refresh', { method: 'POST' }).catch(() => {});
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `subscriptionPlans/${planId}`);
  }
}

export async function fetchUserSubscription(userId: string): Promise<UserSubscriptionRecord | null> {
  if (!userId) return null;
  try {
    const snap = await getDoc(doc(db, 'userSubscriptions', userId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      userId: data.userId || userId,
      email: data.email,
      plan: data.plan === 'plus' || data.plan === 'pro' ? data.plan : 'free',
      billingCycle:
        data.billingCycle === 'weekly' || data.billingCycle === 'monthly' || data.billingCycle === 'yearly'
          ? data.billingCycle
          : 'none',
      status: data.status || 'active',
      paymentStatus: data.paymentStatus || 'unpaid',
      paymentProvider: data.paymentProvider,
      paymentReference: data.paymentReference,
      amountPaidInr: typeof data.amountPaidInr === 'number' ? data.amountPaidInr : undefined,
      couponCode: data.couponCode,
      startsAt: data.startsAt,
      expiresAt: data.expiresAt,
      updatedAt:
        typeof data.updatedAt?.toDate === 'function'
          ? data.updatedAt.toDate().toISOString()
          : typeof data.updatedAt === 'string'
            ? data.updatedAt
            : undefined,
    };
  } catch {
    return null;
  }
}

export async function fetchAllUserSubscriptionsAdmin(): Promise<UserSubscriptionRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'userSubscriptions'), limit(300)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        userId: data.userId || d.id,
        email: data.email,
        plan: data.plan === 'plus' || data.plan === 'pro' ? data.plan : 'free',
        billingCycle:
          data.billingCycle === 'weekly' || data.billingCycle === 'monthly' || data.billingCycle === 'yearly'
            ? data.billingCycle
            : 'none',
        status: data.status || 'active',
        paymentStatus: data.paymentStatus || 'unpaid',
        paymentProvider: data.paymentProvider,
        paymentReference: data.paymentReference,
        amountPaidInr: typeof data.amountPaidInr === 'number' ? data.amountPaidInr : undefined,
        couponCode: data.couponCode,
        startsAt: data.startsAt,
        expiresAt: data.expiresAt,
        updatedAt:
          typeof data.updatedAt?.toDate === 'function'
            ? data.updatedAt.toDate().toISOString()
            : typeof data.updatedAt === 'string'
              ? data.updatedAt
              : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'userSubscriptions');
    return [];
  }
}

export async function saveUserSubscriptionAdmin(record: UserSubscriptionRecord): Promise<void> {
  const payload: Record<string, unknown> = {
    userId: record.userId.trim(),
    plan: record.plan,
    billingCycle: record.billingCycle,
    status: record.status,
    paymentStatus: record.paymentStatus,
    updatedAt: serverTimestamp(),
  };
  if (record.email && record.email.includes('@')) payload.email = record.email.trim().slice(0, 254);
  if (record.paymentProvider) payload.paymentProvider = record.paymentProvider.trim().slice(0, 40);
  if (record.paymentReference) payload.paymentReference = record.paymentReference.trim().slice(0, 120);
  if (typeof record.amountPaidInr === 'number') {
    payload.amountPaidInr = Math.max(0, Math.min(1000000, Math.floor(record.amountPaidInr)));
  }
  if (record.couponCode) payload.couponCode = record.couponCode.trim().toUpperCase().slice(0, 32);
  if (record.startsAt) payload.startsAt = record.startsAt.slice(0, 64);
  if (record.expiresAt) payload.expiresAt = record.expiresAt.slice(0, 64);

  try {
    await setDoc(doc(db, 'userSubscriptions', record.userId.trim()), payload);
    fetch('/api/subscriptions/refresh', { method: 'POST' }).catch(() => {});
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userSubscriptions/${record.userId}`);
  }
}

export async function fetchPromoCouponRecord(
  rawCode: string
): Promise<{ valid: boolean; coupon?: PromoCouponRecord; message: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 3 || code.length > 32) {
    return { valid: false, message: 'Enter a valid coupon code (3–32 alphanumeric characters).' };
  }
  try {
    const snap = await getDoc(doc(db, 'promoCoupons', code));
    if (!snap.exists()) {
      return { valid: false, message: 'Coupon code not found.' };
    }
    const data = snap.data() as PromoCouponRecord;
    if (!data.active) {
      return { valid: false, message: 'This coupon is currently inactive.' };
    }
    if (data.expiresAt && Date.parse(data.expiresAt) < Date.now()) {
      return { valid: false, message: 'This coupon has expired.' };
    }
    if (typeof data.maxUses === 'number' && (data.usedCount || 0) >= data.maxUses) {
      return { valid: false, message: 'Coupon redemption limit reached.' };
    }
    const normalized: PromoCouponRecord = {
      ...data,
      code,
      applicablePlans:
        Array.isArray(data.applicablePlans) && data.applicablePlans.length > 0
          ? data.applicablePlans
          : ['plus', 'pro'],
      applicableCycles:
        Array.isArray(data.applicableCycles) && data.applicableCycles.length > 0
          ? data.applicableCycles
          : ['weekly', 'monthly', 'yearly'],
    };
    return {
      valid: true,
      coupon: normalized,
      message:
        normalized.discountPercent >= 100
          ? '100% OFF applied — Payable Amount ₹0!'
          : `${normalized.discountPercent}% OFF applied!`,
    };
  } catch {
    return { valid: false, message: 'Please sign in with Google to validate promo coupons.' };
  }
}

export async function validatePromoCoupon(
  rawCode: string,
  targetPlan: 'plus' | 'pro',
  targetCycle?: 'weekly' | 'monthly' | 'yearly'
): Promise<{ valid: boolean; coupon?: PromoCouponRecord; message: string }> {
  const base = await fetchPromoCouponRecord(rawCode);
  if (!base.valid || !base.coupon) return base;
  const data = base.coupon;
  if (Array.isArray(data.applicablePlans) && !data.applicablePlans.includes(targetPlan)) {
    return {
      valid: false,
      message: `Coupon "${data.code}" applies only to ${data.applicablePlans.map((p) => p.toUpperCase()).join(', ')} plan.`,
    };
  }
  if (
    targetCycle &&
    Array.isArray(data.applicableCycles) &&
    data.applicableCycles.length > 0 &&
    !data.applicableCycles.includes(targetCycle)
  ) {
    return {
      valid: false,
      message: `Coupon "${data.code}" applies only to ${data.applicableCycles.map((c) => c.toUpperCase()).join(', ')} plans.`,
    };
  }
  return base;
}

export async function fetchAllPromoCouponsAdmin(): Promise<PromoCouponRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'promoCoupons'), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        code: data.code || d.id,
        discountPercent: Math.max(1, Math.min(100, Number(data.discountPercent) || 10)),
        applicablePlans: Array.isArray(data.applicablePlans) ? data.applicablePlans : ['plus', 'pro'],
        applicableCycles:
          Array.isArray(data.applicableCycles) && data.applicableCycles.length > 0
            ? data.applicableCycles
            : ['weekly', 'monthly', 'yearly'],
        active: Boolean(data.active),
        maxUses: Number(data.maxUses) || 100,
        usedCount: Number(data.usedCount) || 0,
        expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : '',
        description: typeof data.description === 'string' ? data.description : '',
        createdAt:
          typeof data.createdAt?.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : '',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'promoCoupons');
    return [];
  }
}

export async function savePromoCouponAdmin(coupon: {
  code: string;
  discountPercent: number;
  applicablePlans: Array<'plus' | 'pro'>;
  applicableCycles?: Array<'weekly' | 'monthly' | 'yearly'>;
  active: boolean;
  maxUses: number;
  expiresAt?: string;
  description?: string;
}): Promise<void> {
  const cleanCode = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  if (cleanCode.length < 3) {
    throw new Error('Coupon code must be at least 3 characters (A-Z, 0-9).');
  }
  const ref = doc(db, 'promoCoupons', cleanCode);
  const existing = await getDoc(ref).catch(() => null);
  const cycles =
    coupon.applicableCycles && coupon.applicableCycles.length > 0
      ? coupon.applicableCycles
      : (['weekly', 'monthly', 'yearly'] as Array<'weekly' | 'monthly' | 'yearly'>);
  const payload: Record<string, unknown> = {
    code: cleanCode,
    discountPercent: Math.max(1, Math.min(100, Math.floor(coupon.discountPercent))),
    applicablePlans: coupon.applicablePlans.length > 0 ? coupon.applicablePlans : ['plus', 'pro'],
    applicableCycles: cycles,
    active: Boolean(coupon.active),
    maxUses: Math.max(1, Math.min(1000000, Math.floor(coupon.maxUses))),
    usedCount: existing?.exists() ? Number(existing.data()?.usedCount || 0) : 0,
    expiresAt: (coupon.expiresAt || '').trim().slice(0, 64),
    description: (coupon.description || '').trim().slice(0, 200),
    createdAt: existing?.exists() ? existing.data()?.createdAt || serverTimestamp() : serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `promoCoupons/${cleanCode}`);
  }
}

export async function deletePromoCouponAdmin(code: string): Promise<void> {
  const cleanCode = code.trim().toUpperCase();
  try {
    await deleteDoc(doc(db, 'promoCoupons', cleanCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `promoCoupons/${cleanCode}`);
  }
}
