import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  ALL_PLAN_IDS,
  AdminAuditLogRecord,
  BillingCycle,
  DEFAULT_MEMBERSHIP_PLANS,
  DEFAULT_UPI_SETTINGS,
  FEATURE_LABELS,
  MembershipPlanConfig,
  MembershipPlanId,
  PaymentRequestRecord,
  PaymentRequestStatus,
  PlanFeatureKey,
  PromoCouponRecord,
  RefundStatus,
  UpiSettingsConfig,
  UserSubscriptionRecord,
  computePromoPriceBreakdown,
  getPlanBasePrice,
  isSubscriptionActive,
} from '../lib/membershipConfig';
import {
  deletePromoCouponAdmin,
  fetchAllMembershipPlans,
  fetchAllPromoCouponsAdmin,
  fetchAllUserSubscriptionsAdmin,
  saveMembershipPlanAdmin,
  savePromoCouponAdmin,
} from '../lib/membershipService';
import {
  AdminUserDirectoryEntry,
  adminDirectGrantMembership,
  fetchAdminAuditLogs,
  fetchAdminUsersList,
  fetchAllPaymentRequestsAdmin,
  fetchUpiSettings,
  getAuthedProofImageUrl,
  normalizeUtrNumber,
  performAdminPaymentAction,
  saveUpiSettingsAdmin,
  uploadOfficialQrImageAdmin,
} from '../lib/manualPaymentService';
import {
  PhoneNotificationPermissionState,
  getPermissionBlockedHint,
  getPhoneNotificationPermission,
  isAdminPhoneAlertsEnabled,
  requestAdminPhoneNotificationPermission,
  sendTestAdminPhoneNotification,
  setAdminPhoneAlertsEnabled,
} from '../lib/adminPhoneNotifications';
import { AdminGuestPaymentsCard } from './AdminGuestPaymentsCard';

export type SubscriptionsSubTab = 'queue' | 'grant' | 'upi' | 'plans' | 'coupons' | 'audit';
type SubTab = SubscriptionsSubTab;
type StatusFilter = 'all' | 'actionable' | 'duplicate' | PaymentRequestStatus;
type SortMode = 'newest' | 'oldest' | 'amount_desc';
const DISCOUNT_PRESETS = [10, 20, 25, 30, 50, 75, 90, 100];
const QUICK_REASON_TEMPLATES = [
  { label: 'Verified in Bank/Paytm', text: 'UTR & amount verified in official bank/Paytm statement.' },
  { label: 'UTR Not Found', text: 'Submitted UTR number was not found in our bank/UPI statement.' },
  { label: 'Amount Mismatch', text: 'Paid amount does not match the selected membership plan price.' },
  { label: 'Invalid Screenshot', text: 'Payment screenshot is blurry, cropped, or missing UTR details.' },
  { label: 'Duplicate UTR', text: 'This UTR number has already been submitted or redeemed.' },
];

interface AdminSubscriptionsPanelProps {
  isFirestoreAdmin: boolean;
  adminEmail: string;
  onPendingCountChange?: (count: number) => void;
  initialSubTab?: SubscriptionsSubTab;
}

const STATUS_STYLE: Record<PaymentRequestStatus, { label: string; cls: string }> = {
  pending: {
    label: 'Pending Verification',
    cls: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  },
  under_review: {
    label: 'Under Review',
    cls: 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  },
  approved: {
    label: 'Approved & Active',
    cls: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  },
  rejected: {
    label: 'Rejected',
    cls: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  },
  cancelled: {
    label: 'Cancelled',
    cls: 'bg-slate-200 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  revoked: {
    label: 'Revoked',
    cls: 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
  },
  refunded: {
    label: 'Refunded',
    cls: 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800',
  },
};

export const AdminSubscriptionsPanel: React.FC<AdminSubscriptionsPanelProps> = ({
  isFirestoreAdmin,
  adminEmail,
  onPendingCountChange,
  initialSubTab,
}) => {
  const [subTab, setSubTab] = useState<SubTab>(initialSubTab || 'queue');

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [phoneNotifPerm, setPhoneNotifPerm] = useState<PhoneNotificationPermissionState>(() =>
    getPhoneNotificationPermission()
  );
  const [phoneAlertsOn, setPhoneAlertsOn] = useState<boolean>(() => isAdminPhoneAlertsEnabled());
  const [testingPhoneAlert, setTestingPhoneAlert] = useState(false);

  const handleTogglePhoneAlerts = async () => {
    if (phoneNotifPerm === 'unsupported') {
      setNotice({
        type: 'err',
        text: 'This browser does not support system phone notification bar alerts. Open the app in Chrome on Android or Desktop.',
      });
      return;
    }

    if (phoneNotifPerm !== 'granted') {
      const nextPerm = await requestAdminPhoneNotificationPermission();
      setPhoneNotifPerm(nextPerm);
      if (nextPerm === 'granted') {
        setPhoneAlertsOn(true);
        setAdminPhoneAlertsEnabled(true);
        setNotice({
          type: 'ok',
          text: 'Phone Notification Bar Alerts ENABLED! Ab jab bhi koi membership screenshot submit karega, verify hoga ya expire hoga, aapke phone ke notification bar mein turant alert aayega.',
        });
      } else {
        setNotice({
          type: 'err',
          text: getPermissionBlockedHint(nextPerm),
        });
      }
      return;
    }

    const nextEnabled = !phoneAlertsOn;
    setPhoneAlertsOn(nextEnabled);
    setAdminPhoneAlertsEnabled(nextEnabled);
    setNotice({
      type: 'ok',
      text: nextEnabled
        ? 'Phone Notification Bar Alerts ON kar diya gaya hai.'
        : 'Phone Notification Bar Alerts pause kar diya gaya hai.',
    });
  };

  const handleSendTestPhoneAlert = async () => {
    setTestingPhoneAlert(true);
    try {
      const res = await sendTestAdminPhoneNotification();
      setPhoneNotifPerm(res.permission);
      if (res.ok) {
        setPhoneAlertsOn(true);
        setNotice({
          type: 'ok',
          text: 'Test notification aapke phone ke Notification Bar mein bhej diya gaya hai!',
        });
      } else {
        setNotice({
          type: 'err',
          text: getPermissionBlockedHint(res.permission),
        });
      }
    } finally {
      setTestingPhoneAlert(false);
    }
  };

  // Payment requests & subscriptions
  const [requests, setRequests] = useState<PaymentRequestRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<UserSubscriptionRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [coupons, setCoupons] = useState<PromoCouponRecord[]>([]);
  const [plans, setPlans] = useState<Record<MembershipPlanId, MembershipPlanConfig>>({
    guest: { ...DEFAULT_MEMBERSHIP_PLANS.guest },
    free: { ...DEFAULT_MEMBERSHIP_PLANS.free },
    plus: { ...DEFAULT_MEMBERSHIP_PLANS.plus },
    pro: { ...DEFAULT_MEMBERSHIP_PLANS.pro },
  });

  // Payment queue filters
  const [queueSearch, setQueueSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [copiedUtr, setCopiedUtr] = useState<string | null>(null);

  // Selected request for inspection / review action
  const [activeRequest, setActiveRequest] = useState<PaymentRequestRecord | null>(null);
  const [proofImgUrl, setProofImgUrl] = useState<string>('');
  const [proofLoading, setProofLoading] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [selectedRefund, setSelectedRefund] = useState<RefundStatus>('none');
  const [actionBusy, setActionBusy] = useState(false);
  const [verifyChecks, setVerifyChecks] = useState({
    amountMatch: false,
    utrVerified: false,
    proofAuthentic: false,
    noDuplicate: true,
  });

  // UPI Settings form
  const [upiForm, setUpiForm] = useState<UpiSettingsConfig>({ ...DEFAULT_UPI_SETTINGS });
  const [upiSaving, setUpiSaving] = useState(false);
  const [qrUploading, setQrUploading] = useState(false);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);

  // Plan editor state
  const [editingPlanId, setEditingPlanId] = useState<MembershipPlanId>('plus');
  const [planSaving, setPlanSaving] = useState(false);

  // Coupon form state
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(20);
  const [couponPlans, setCouponPlans] = useState<Array<'plus' | 'pro'>>(['plus', 'pro']);
  const [couponCycles, setCouponCycles] = useState<BillingCycle[]>(['weekly', 'monthly', 'yearly']);
  const [couponMaxUses, setCouponMaxUses] = useState(100);
  const [couponExpiresAt, setCouponExpiresAt] = useState('');
  const [couponDesc, setCouponDesc] = useState('');
  const [couponSaving, setCouponSaving] = useState(false);

  // Direct Admin Grant Membership (No payment required!)
  const [directoryUsers, setDirectoryUsers] = useState<AdminUserDirectoryEntry[]>([]);
  const [grantSearch, setGrantSearch] = useState('');
  const [grantUserId, setGrantUserId] = useState('');
  const [grantUserEmail, setGrantUserEmail] = useState('');
  const [grantPlan, setGrantPlan] = useState<'plus' | 'pro' | 'free'>('plus');
  const [grantCycle, setGrantCycle] = useState<BillingCycle>('monthly');
  const [grantDays, setGrantDays] = useState(30);
  const [grantNote, setGrantNote] = useState('');
  const [grantBusy, setGrantBusy] = useState(false);

  const flashNotice = useCallback((type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  const loadAll = useCallback(async () => {
    if (!isFirestoreAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [reqs, subs, upi, planMap, couponList, logs, usersList] = await Promise.all([
        fetchAllPaymentRequestsAdmin(),
        fetchAllUserSubscriptionsAdmin(),
        fetchUpiSettings(),
        fetchAllMembershipPlans(),
        fetchAllPromoCouponsAdmin(),
        fetchAdminAuditLogs(),
        fetchAdminUsersList(),
      ]);
      setRequests(reqs);
      setSubscriptions(subs);
      setUpiForm(upi);
      setPlans(planMap);
      setCoupons(couponList);
      setAuditLogs(logs);
      setDirectoryUsers(usersList);
      const pendingCnt = reqs.filter((r) => r.status === 'pending' || r.status === 'under_review').length;
      onPendingCountChange?.(pendingCnt);
    } catch (err: any) {
      flashNotice('err', err?.message || 'Failed to load subscription & payment records.');
    } finally {
      setLoading(false);
    }
  }, [isFirestoreAdmin, flashNotice, onPendingCountChange]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Open request review modal & load authenticated proof image URL
  const openReviewModal = async (req: PaymentRequestRecord) => {
    setActiveRequest(req);
    setActionReason(req.adminReason || '');
    setSelectedRefund(req.refundStatus || 'none');
    const cleanUtr = normalizeUtrNumber(req.utrNumber);
    const hasDup = (utrOccurrences.get(cleanUtr) || 0) > 1;
    setVerifyChecks({
      amountMatch: req.status === 'approved',
      utrVerified: req.status === 'approved',
      proofAuthentic: req.status === 'approved',
      noDuplicate: !hasDup,
    });
    setProofImgUrl('');
    if (req.screenshotUrl) {
      setProofLoading(true);
      try {
        const authed = await getAuthedProofImageUrl(req.screenshotUrl);
        setProofImgUrl(authed);
      } catch {
        setProofImgUrl(req.screenshotUrl);
      } finally {
        setProofLoading(false);
      }
    }
  };

  // Duplicate UTR detector map across all payment requests
  const utrOccurrences = useMemo(() => {
    const map = new Map<string, number>();
    requests.forEach((r) => {
      const key = normalizeUtrNumber(r.utrNumber);
      if (key) map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [requests]);

  const kpis = useMemo(() => {
    const activePlus = subscriptions.filter((s) => isSubscriptionActive(s) && s.plan === 'plus').length;
    const activePro = subscriptions.filter((s) => isSubscriptionActive(s) && s.plan === 'pro').length;
    const pending = requests.filter((r) => r.status === 'pending').length;
    const underReview = requests.filter((r) => r.status === 'under_review').length;
    const approved = requests.filter((r) => r.status === 'approved').length;
    const rejected = requests.filter((r) => r.status === 'rejected').length;
    const cancelledRevoked = requests.filter(
      (r) => r.status === 'cancelled' || r.status === 'revoked' || r.status === 'refunded'
    ).length;
    const verifiedRevenue = requests
      .filter((r) => r.status === 'approved' && r.refundStatus !== 'refunded')
      .reduce((acc, r) => acc + (r.amountInr || 0), 0);
    const todayKey = new Date().toISOString().slice(0, 10);
    const todayRevenue = requests
      .filter(
        (r) =>
          r.status === 'approved' &&
          r.refundStatus !== 'refunded' &&
          (r.reviewedAt || r.createdAt || '').slice(0, 10) === todayKey
      )
      .reduce((acc, r) => acc + (r.amountInr || 0), 0);
    const duplicateCount = requests.filter(
      (r) => (utrOccurrences.get(normalizeUtrNumber(r.utrNumber)) || 0) > 1
    ).length;
    return {
      activePlus,
      activePro,
      pending,
      underReview,
      approved,
      rejected,
      cancelledRevoked,
      verifiedRevenue,
      todayRevenue,
      duplicateCount,
    };
  }, [requests, subscriptions, utrOccurrences]);

  const filteredRequests = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    const list = requests.filter((r) => {
      if (statusFilter === 'actionable') {
        if (r.status !== 'pending' && r.status !== 'under_review') return false;
      } else if (statusFilter === 'duplicate') {
        if ((utrOccurrences.get(normalizeUtrNumber(r.utrNumber)) || 0) <= 1) return false;
      } else if (statusFilter !== 'all' && r.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.userName.toLowerCase().includes(q) ||
        r.userEmail.toLowerCase().includes(q) ||
        r.utrNumber.toLowerCase().includes(q) ||
        r.submissionId.toLowerCase().includes(q) ||
        r.planId.toLowerCase().includes(q) ||
        r.userId.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortMode === 'oldest') return Date.parse(a.createdAt) - Date.parse(b.createdAt);
      if (sortMode === 'amount_desc') return (b.amountInr || 0) - (a.amountInr || 0);
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [requests, queueSearch, statusFilter, sortMode, utrOccurrences]);

  const handleExportPaymentsCsv = () => {
    const rows = [
      ['Submission ID', 'Status', 'Plan', 'Billing Cycle', 'Amount (INR)', 'UTR Number', 'User Name', 'User Email', 'Payment Date', 'Submitted At', 'Refund Status', 'Admin Note'],
      ...filteredRequests.map((r) => [
        r.submissionId,
        r.status,
        r.planId.toUpperCase(),
        r.billingCycle,
        String(r.amountInr || 0),
        r.utrNumber,
        r.userName,
        r.userEmail,
        r.paymentDate,
        r.createdAt,
        r.refundStatus,
        r.adminReason || '',
      ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NIRAJ-Payment-Verification-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyUtr = async (utr: string) => {
    try {
      await navigator.clipboard.writeText(utr);
      setCopiedUtr(utr);
      window.setTimeout(() => setCopiedUtr((prev) => (prev === utr ? null : prev)), 2000);
    } catch {
      // Ignore
    }
  };

  const handleDownloadProof = () => {
    if (!proofImgUrl || !activeRequest) return;
    const link = document.createElement('a');
    link.href = proofImgUrl;
    link.download = `PaymentProof-${activeRequest.submissionId}-${activeRequest.utrNumber}.png`;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleReviewAction = async (
    action: 'under_review' | 'approved' | 'rejected' | 'cancelled' | 'revoked' | 'refund_updated'
  ) => {
    if (!activeRequest) return;
    if ((action === 'rejected' || action === 'cancelled' || action === 'revoked') && !actionReason.trim()) {
      flashNotice('err', `Please enter an Admin Reason before choosing "${action.replace('_', ' ')}".`);
      return;
    }

    setActionBusy(true);
    try {
      await performAdminPaymentAction({
        request: activeRequest,
        action,
        adminEmail,
        reason: actionReason.trim(),
        refundStatus: selectedRefund,
        allRequests: requests,
      });
      flashNotice(
        'ok',
        action === 'approved'
          ? `Approved! ${activeRequest.planId.toUpperCase()} (${activeRequest.billingCycle}) membership activated for ${activeRequest.userEmail}.`
          : `Updated submission ${activeRequest.submissionId} -> ${action.replace('_', ' ').toUpperCase()}.`
      );
      setActiveRequest(null);
      await loadAll();
    } catch (err: any) {
      flashNotice('err', err?.message || 'Action failed. Please check details and try again.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleQrFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrUploading(true);
    try {
      const url = await uploadOfficialQrImageAdmin(file);
      setUpiForm((prev) => ({ ...prev, customQrUrl: url }));
      flashNotice('ok', 'Official QR image uploaded! Click "Save UPI Settings" to publish.');
    } catch (err: any) {
      flashNotice('err', err?.message || 'Could not upload QR image.');
    } finally {
      setQrUploading(false);
      if (qrFileInputRef.current) qrFileInputRef.current.value = '';
    }
  };

  const handleSaveUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpiSaving(true);
    try {
      await saveUpiSettingsAdmin(
        {
          upiId: upiForm.upiId,
          payeeName: upiForm.payeeName,
          merchantNote: upiForm.merchantNote,
          customQrUrl: upiForm.customQrUrl,
          useDynamicAmountQr: upiForm.useDynamicAmountQr,
          instructions: upiForm.instructions,
        },
        adminEmail
      );
      flashNotice('ok', 'Official UPI QR & payment settings updated live for all users.');
      await loadAll();
    } catch (err: any) {
      flashNotice('err', err?.message || 'Failed to save UPI settings.');
    } finally {
      setUpiSaving(false);
    }
  };

  const handleSavePlan = async () => {
    setPlanSaving(true);
    try {
      await saveMembershipPlanAdmin(plans[editingPlanId]);
      flashNotice('ok', `${plans[editingPlanId].name} plan pricing, credits & features saved live!`);
      await loadAll();
    } catch (err: any) {
      flashNotice('err', err?.message || 'Failed to save membership plan.');
    } finally {
      setPlanSaving(false);
    }
  };

  const updateEditingPlan = (updater: (plan: MembershipPlanConfig) => MembershipPlanConfig) => {
    setPlans((prev) => ({
      ...prev,
      [editingPlanId]: updater(prev[editingPlanId]),
    }));
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    if (couponPlans.length === 0) {
      flashNotice('err', 'Select at least one plan (Plus or Pro) for this promo code.');
      return;
    }
    if (couponCycles.length === 0) {
      flashNotice('err', 'Select at least one billing cycle (Weekly, Monthly, or Yearly).');
      return;
    }
    setCouponSaving(true);
    try {
      const clampedDiscount = Math.max(1, Math.min(100, Math.round(Number(couponDiscount) || 1)));
      await savePromoCouponAdmin({
        code: couponCode,
        discountPercent: clampedDiscount,
        applicablePlans: couponPlans,
        applicableCycles: couponCycles,
        active: true,
        maxUses: couponMaxUses,
        expiresAt: couponExpiresAt,
        description: couponDesc,
      });
      setCouponCode('');
      setCouponDesc('');
      flashNotice('ok', `Promo coupon "${couponCode.toUpperCase()}" (${clampedDiscount}% OFF) saved live!`);
      await loadAll();
    } catch (err: any) {
      flashNotice('err', err?.message || 'Failed to save promo coupon.');
    } finally {
      setCouponSaving(false);
    }
  };

  const handleDirectGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantUserId.trim()) {
      flashNotice('err', 'Please select a user from the list or paste their User UID.');
      return;
    }
    setGrantBusy(true);
    try {
      const res = await adminDirectGrantMembership({
        userId: grantUserId.trim(),
        userEmail: grantUserEmail.trim(),
        plan: grantPlan,
        billingCycle: grantPlan === 'free' ? 'none' : grantCycle,
        durationDays: grantDays,
        adminEmail,
        note: grantNote,
      });
      flashNotice(
        'ok',
        grantPlan === 'free'
          ? `User ${grantUserEmail || grantUserId} set to Free plan.`
          : `${grantPlan.toUpperCase()} (${grantCycle}, ${grantDays}d) activated immediately for ${grantUserEmail || grantUserId}${res.expiresAt ? ` until ${new Date(res.expiresAt).toLocaleDateString('en-IN')}` : ''}!`
      );
      setGrantNote('');
      await loadAll();
    } catch (err: any) {
      flashNotice('err', err?.message || 'Could not activate membership.');
    } finally {
      setGrantBusy(false);
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    try {
      await deletePromoCouponAdmin(code);
      flashNotice('ok', `Coupon ${code} deleted.`);
      await loadAll();
    } catch (err: any) {
      flashNotice('err', err?.message || 'Could not delete coupon.');
    }
  };

  const mergedGrantUsers = useMemo(() => {
    const map = new Map<
      string,
      { uid: string; email: string; displayName: string; sub?: UserSubscriptionRecord }
    >();
    directoryUsers.forEach((u) => {
      map.set(u.uid, { uid: u.uid, email: u.email, displayName: u.displayName });
    });
    subscriptions.forEach((s) => {
      const existing = map.get(s.userId);
      map.set(s.userId, {
        uid: s.userId,
        email: existing?.email || s.email || '',
        displayName: existing?.displayName || (s.email ? s.email.split('@')[0] : 'Student'),
        sub: s,
      });
    });
    const q = grantSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter((u) => {
        if (!q) return true;
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aPaid = a.sub && isSubscriptionActive(a.sub) ? 1 : 0;
        const bPaid = b.sub && isSubscriptionActive(b.sub) ? 1 : 0;
        if (bPaid !== aPaid) return bPaid - aPaid;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [directoryUsers, subscriptions, grantSearch]);

  if (!isFirestoreAdmin) {
    return (
      <div className="bg-white dark:bg-[#161922] border border-amber-200 dark:border-amber-800/70 rounded-2xl p-8 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Admin Google Sign-In Required for Payment Verification
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
          Connect your verified Admin Google account above (<span className="font-semibold">nirajkannaujiya920@gmail.com</span>) to review UPI screenshots, approve/reject Plus &amp; Pro payments, configure Official QR settings, and edit membership pricing.
        </p>
      </div>
    );
  }

  const editingPlan = plans[editingPlanId];

  return (
    <div className="space-y-5">
      {notice && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="p-1 opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Guest UPI Payment Requests (Without Google Login) */}
      <AdminGuestPaymentsCard />

      {/* Prominent Payment Verification Studio Header */}
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              Payment Verification
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manual UPI proof audit, UTR duplicate detection, instant activation, and membership billing controls
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleTogglePhoneAlerts()}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
              phoneNotifPerm === 'granted' && phoneAlertsOn
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50'
            }`}
            title="Enable or pause phone notification bar alerts when students submit membership payment screenshots"
          >
            {phoneNotifPerm === 'granted' && phoneAlertsOn ? (
              <BellRing size={13} />
            ) : phoneNotifPerm === 'granted' ? (
              <BellOff size={13} />
            ) : (
              <Bell size={13} />
            )}
            <span>
              {phoneNotifPerm === 'granted' && phoneAlertsOn
                ? 'Phone Alerts ON'
                : phoneNotifPerm === 'granted'
                  ? 'Phone Alerts Paused'
                  : 'Enable Phone Alerts'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void handleSendTestPhoneAlert()}
            disabled={testingPhoneAlert}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101319] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            title="Send a sample payment notification to your phone notification bar"
          >
            <BellRing size={13} className="text-indigo-500" />
            <span>{testingPhoneAlert ? 'Sending...' : 'Test Alert'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportPaymentsCsv}
            disabled={filteredRequests.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101319] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Download size={13} />
            <span>Export Ledger CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 text-xs font-bold text-white disabled:opacity-60"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Sync Payments</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-[#161922] border border-amber-200 dark:border-amber-900/60 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Needs Verification</p>
          <p className="mt-1.5 text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {kpis.pending + kpis.underReview}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
            {kpis.pending} pending · {kpis.underReview} review
          </p>
        </div>

        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Verified Revenue</p>
          <p className="mt-1.5 text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
            ₹{kpis.verifiedRevenue.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
            Today ₹{kpis.todayRevenue.toLocaleString('en-IN')} · {kpis.approved} paid
          </p>
        </div>

        <div className="bg-white dark:bg-[#161922] border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Active Plus</p>
          <p className="mt-1.5 text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {kpis.activePlus}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">₹{plans.plus.monthlyPriceInr}/mo plan</p>
        </div>

        <div className="bg-white dark:bg-[#161922] border border-violet-200 dark:border-violet-900/60 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-violet-600 dark:text-violet-400">Active Pro</p>
          <p className="mt-1.5 text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {kpis.activePro}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">₹{plans.pro.monthlyPriceInr}/mo plan</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSubTab('queue');
            setStatusFilter(kpis.duplicateCount > 0 ? 'duplicate' : 'all');
          }}
          className={`text-left bg-white dark:bg-[#161922] border rounded-2xl p-4 transition-colors ${
            kpis.duplicateCount > 0
              ? 'border-rose-300 dark:border-rose-800/80 hover:bg-rose-50/40 dark:hover:bg-rose-950/20'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">Duplicate UTR Risk</p>
          <p className="mt-1.5 text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {kpis.duplicateCount}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            {kpis.duplicateCount > 0 ? 'Tap to audit duplicates' : 'All UTRs unique'}
          </p>
        </button>

        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Rejected / Revoked</p>
          <p className="mt-1.5 text-2xl font-black tabular-nums text-rose-600 dark:text-rose-400">
            {kpis.rejected + kpis.cancelledRevoked}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
            {kpis.rejected} rej · {kpis.cancelledRevoked} rev/can
          </p>
        </div>
      </div>

      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-xl">
          {(
            [
              { id: 'queue', label: `Verification Queue (${requests.length})`, icon: CreditCard },
              { id: 'grant', label: 'Direct Activate', icon: UserCheck },
              { id: 'coupons', label: `Promo Codes (${coupons.length})`, icon: Tag },
              { id: 'upi', label: 'UPI QR Settings', icon: QrCode },
              { id: 'plans', label: 'Plans & Pricing', icon: Settings2 },
              { id: 'audit', label: `Audit Log (${auditLogs.length})`, icon: FileText },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  subTab === t.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon size={14} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: MANUAL UPI PAYMENT VERIFICATION QUEUE */}
      {subTab === 'queue' && (
        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3 bg-emerald-50/70 dark:bg-emerald-950/25 border-b border-emerald-200/80 dark:border-emerald-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs text-emerald-900 dark:text-emerald-200">
              <span className="font-black">Grant Plus or Pro Membership without payment:</span>{' '}
              <span className="opacity-85">Select any student account and activate their plan instantly at ₹0.</span>
            </div>
            <button
              type="button"
              onClick={() => setSubTab('grant')}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-colors whitespace-nowrap shrink-0"
            >
              <UserCheck size={14} />
              <span>Direct Activate</span>
            </button>
          </div>
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'actionable', label: `Pending & Review (${kpis.pending + kpis.underReview})` },
                  { id: 'duplicate', label: `Duplicate UTR (${kpis.duplicateCount})` },
                  { id: 'approved', label: `Approved (${kpis.approved})` },
                  { id: 'rejected', label: `Rejected (${kpis.rejected})` },
                  { id: 'cancelled', label: 'Cancelled' },
                  { id: 'revoked', label: 'Revoked' },
                  { id: 'refunded', label: 'Refunded' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    statusFilter === f.id
                      ? f.id === 'duplicate'
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-900 dark:bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-[#101319] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="Search user, email, UTR, ID..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="amount_desc">Highest Amount</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading manual UPI payment submissions...
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-2">
              <QrCode className="w-9 h-9 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No payment requests match this filter
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                When a student pays via Official UPI QR and submits their UTR number + payment screenshot, it will appear here immediately for your manual verification.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRequests.map((req, idx) => {
                const badge = STATUS_STYLE[req.status] || STATUS_STYLE.pending;
                const cleanUtr = normalizeUtrNumber(req.utrNumber);
                const isDup = (utrOccurrences.get(cleanUtr) || 0) > 1;
                return (
                  <div
                    key={`${req.id || 'req'}-${idx}`}
                    className="p-4 sm:p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wide ${
                            req.planId === 'pro'
                              ? 'bg-violet-600 text-white'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {req.planId} · {req.billingCycle}
                        </span>
                        <span className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                          ₹{req.amountInr}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {req.refundStatus !== 'none' && (
                          <span className="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 text-[10px] font-bold uppercase">
                            Refund: {req.refundStatus}
                          </span>
                        )}
                        {isDup && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-[10px] font-bold">
                            <AlertTriangle size={11} />
                            Duplicate UTR Alert
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span
                          data-no-translate="true"
                          translate="no"
                          className="font-bold text-slate-900 dark:text-white notranslate"
                        >
                          {req.userName}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 break-all">{req.userEmail}</span>
                        <Link
                          to={`/admin/users/${encodeURIComponent(req.userId)}`}
                          className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                        >
                          Profile <ExternalLink size={11} />
                        </Link>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                          UTR: {req.utrNumber}
                          <button
                            type="button"
                            onClick={() => handleCopyUtr(req.utrNumber)}
                            className="text-indigo-600 dark:text-indigo-400 hover:opacity-80"
                            title="Copy UTR"
                          >
                            {copiedUtr === req.utrNumber ? <Check size={12} /> : <Copy size={12} />}
                          </button>
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">ID: {req.submissionId}</span>
                        <span className="text-[11px] text-slate-500">
                          Paid: {req.paymentDate} · Submitted:{' '}
                          {new Date(req.createdAt).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {req.couponCode && (
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Coupon: {req.couponCode}
                          </span>
                        )}
                      </div>

                      {req.adminReason && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                          Admin Note: {req.adminReason}
                          {req.reviewedBy ? ` — ${req.reviewedBy}` : ''}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void openReviewModal(req)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors"
                      >
                        <Eye size={14} />
                        <span>Inspect Proof &amp; Verify</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 1B: DIRECT ADMIN MEMBERSHIP ACTIVATION (WITH OR WITHOUT PAYMENT) */}
      {subTab === 'grant' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Searchable Users Directory */}
          <div className="lg:col-span-7 bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <UserCheck size={16} className="text-emerald-500" />
                  Select User to Activate / Manage Membership
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Kisi bhi Google user ko bina payment ya payment ke saath direct Plus, Pro ya Free active karein.
                </p>
              </div>
              <div className="relative sm:w-56">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={grantSearch}
                  onChange={(e) => setGrantSearch(e.target.value)}
                  placeholder="Search name, email, UID..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
                />
              </div>
            </div>

            {mergedGrantUsers.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No matching Google users found. You can also enter a User UID manually on the right.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[460px] overflow-y-auto">
                {mergedGrantUsers.map((u, idx) => {
                  const active = u.sub && isSubscriptionActive(u.sub);
                  const currentPlan = active ? u.sub!.plan : 'free';
                  const isSelected = grantUserId === u.uid;
                  return (
                    <button
                      key={`${u.uid || 'grant'}-${idx}`}
                      type="button"
                      onClick={() => {
                        setGrantUserId(u.uid);
                        setGrantUserEmail(u.email);
                      }}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                        isSelected
                          ? 'bg-indigo-50 dark:bg-indigo-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            data-no-translate="true"
                            translate="no"
                            className="text-xs font-bold text-slate-900 dark:text-white truncate notranslate"
                          >
                            {u.displayName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              currentPlan === 'pro'
                                ? 'bg-violet-600 text-white'
                                : currentPlan === 'plus'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {currentPlan}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {u.email || 'No email'} · <span className="font-mono">{u.uid.slice(0, 12)}...</span>
                        </div>
                        {active && u.sub?.expiresAt && (
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                            Valid till {new Date(u.sub.expiresAt).toLocaleDateString('en-IN')} ({u.sub.billingCycle})
                          </div>
                        )}
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Select'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Instant Activation Form */}
          <form
            onSubmit={handleDirectGrant}
            className="lg:col-span-5 bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 h-fit"
          >
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Direct Membership Activation (No Payment Needed)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Instantly unlocks Plus or Pro features &amp; credits for the chosen user account.
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Target User UID *</label>
              <input
                type="text"
                required
                value={grantUserId}
                onChange={(e) => setGrantUserId(e.target.value)}
                placeholder="Click a user on the left or paste UID"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">User Email (for audit log)</label>
              <input
                type="email"
                value={grantUserEmail}
                onChange={(e) => setGrantUserEmail(e.target.value)}
                placeholder="student@gmail.com"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-500">Select Membership Tier *</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'plus', label: 'Plus', cls: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' },
                    { id: 'pro', label: 'Pro', cls: 'border-violet-500 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300' },
                    { id: 'free', label: 'Free (Reset)', cls: 'border-slate-400 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGrantPlan(opt.id)}
                    className={`py-2 px-2 rounded-xl border-2 text-xs font-bold transition-all ${
                      grantPlan === opt.id
                        ? opt.cls
                        : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {grantPlan !== 'free' && (
              <>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500">Billing Cycle &amp; Quick Duration</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { cycle: 'weekly' as BillingCycle, days: 7, label: 'Weekly (7d)' },
                        { cycle: 'monthly' as BillingCycle, days: 30, label: 'Monthly (30d)' },
                        { cycle: 'yearly' as BillingCycle, days: 365, label: 'Yearly (365d)' },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.cycle}
                        type="button"
                        onClick={() => {
                          setGrantCycle(opt.cycle);
                          setGrantDays(opt.days);
                        }}
                        className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition ${
                          grantCycle === opt.cycle && grantDays === opt.days
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 dark:bg-[#101319] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-500">Custom Validity Days (1 – 3650)</label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={grantDays}
                    onChange={(e) => setGrantDays(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-bold"
                  />
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Admin Note (Optional)</label>
              <input
                type="text"
                value={grantNote}
                onChange={(e) => setGrantNote(e.target.value)}
                placeholder="e.g., Special scholarship / Cash payment / Gift access"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={grantBusy || !grantUserId.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {grantBusy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              <span>
                {grantPlan === 'free'
                  ? 'Reset User to Free Plan'
                  : `Activate ${grantPlan.toUpperCase()} (${grantDays} Days) Now`}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* SUB-TAB 2: OFFICIAL UPI QR & PAYMENT SETTINGS */}
      {subTab === 'upi' && (
        <form
          onSubmit={handleSaveUpi}
          className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Official Manual UPI QR &amp; Payment Configuration
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Changes here update the QR code, Payee Name, UPI ID, and instructions on the Membership Plans checkout modal immediately.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Official UPI ID *
              </label>
              <input
                type="text"
                required
                value={upiForm.upiId}
                onChange={(e) => setUpiForm((p) => ({ ...p, upiId: e.target.value }))}
                placeholder="9125425127@pthdfc"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Payee / Account Holder Name *
              </label>
              <input
                type="text"
                required
                value={upiForm.payeeName}
                onChange={(e) => setUpiForm((p) => ({ ...p, payeeName: e.target.value }))}
                placeholder="Niraj Kumar Kannaujiya"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Merchant Transaction Note
              </label>
              <input
                type="text"
                value={upiForm.merchantNote}
                onChange={(e) => setUpiForm((p) => ({ ...p, merchantNote: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm"
              />
            </div>

            <div className="space-y-1.5 flex flex-col justify-end">
              <label className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] cursor-pointer">
                <input
                  type="checkbox"
                  checked={upiForm.useDynamicAmountQr}
                  onChange={(e) => setUpiForm((p) => ({ ...p, useDynamicAmountQr: e.target.checked }))}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Auto-fill exact Plan Amount (₹49 / ₹99 / ₹499 / ₹999) inside generated QR
                </span>
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Payment Instructions (Shown under QR Code)
            </label>
            <textarea
              rows={3}
              value={upiForm.instructions}
              onChange={(e) => setUpiForm((p) => ({ ...p, instructions: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs sm:text-sm"
            />
          </div>

          {/* Custom QR Upload / Reset */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#101319] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {upiForm.customQrUrl ? (
                <img
                  src={upiForm.customQrUrl}
                  alt="Custom Official UPI QR"
                  className="w-20 h-20 rounded-xl bg-white p-1.5 border border-slate-200 object-contain"
                />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <QrCode size={32} />
                </div>
              )}
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {upiForm.customQrUrl ? 'Custom Uploaded QR Active' : 'Auto-Generated Clean Official UPI QR Active'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md">
                  By default, a crisp clutter-free QR code is generated directly from {upiForm.upiId}. You may optionally upload your own cropped QR image (JPG/PNG, max 2 MB).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={qrFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg"
                onChange={handleQrFileUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={qrUploading}
                onClick={() => qrFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161922] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Upload size={13} />
                <span>{qrUploading ? 'Uploading...' : 'Upload Custom QR'}</span>
              </button>
              {upiForm.customQrUrl && (
                <button
                  type="button"
                  onClick={() => setUpiForm((p) => ({ ...p, customQrUrl: '' }))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <RotateCcw size={13} />
                  <span>Use Clean Auto-QR</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={upiSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold disabled:opacity-60"
            >
              <Save size={15} />
              <span>{upiSaving ? 'Saving...' : 'Save UPI QR Settings'}</span>
            </button>
          </div>
        </form>
      )}

      {/* SUB-TAB 3: DYNAMIC PLANS, PRICING, CREDITS & FEATURES EDITOR */}
      {subTab === 'plans' && (
        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-1.5">
              {ALL_PLAN_IDS.map((pid) => (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setEditingPlanId(pid)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase transition-colors ${
                    editingPlanId === pid
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-[#101319] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {plans[pid].name}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={planSaving}
              onClick={handleSavePlan}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
            >
              <Save size={14} />
              <span>{planSaving ? 'Saving...' : `Save ${editingPlan.name} Plan Live`}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Weekly Price (₹)</label>
              <input
                type="number"
                min={0}
                value={editingPlan.weeklyPriceInr}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, weeklyPriceInr: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Monthly Price (₹)</label>
              <input
                type="number"
                min={0}
                value={editingPlan.monthlyPriceInr}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, monthlyPriceInr: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Yearly Price (₹)</label>
              <input
                type="number"
                min={0}
                value={editingPlan.yearlyPriceInr}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, yearlyPriceInr: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Weekly Validity (Days)</label>
              <input
                type="number"
                min={1}
                value={editingPlan.validityDaysWeekly}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, validityDaysWeekly: Number(e.target.value) || 7 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Daily AI Credits</label>
              <input
                type="number"
                min={0}
                value={editingPlan.dailyCredits}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, dailyCredits: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Monthly AI Credits</label>
              <input
                type="number"
                min={0}
                value={editingPlan.monthlyCredits}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, monthlyCredits: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Daily Scan Limit</label>
              <input
                type="number"
                min={0}
                value={editingPlan.dailyScanLimit}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, dailyScanLimit: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Daily Quiz Limit</label>
              <input
                type="number"
                min={0}
                value={editingPlan.dailyQuizLimit}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, dailyQuizLimit: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Max Quiz Questions</label>
              <input
                type="number"
                min={1}
                max={200}
                value={editingPlan.maxQuizQuestions}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, maxQuizQuestions: Number(e.target.value) || 5 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Daily PDF Exports</label>
              <input
                type="number"
                min={0}
                value={editingPlan.dailyPdfLimit}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, dailyPdfLimit: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Daily 2D Diagram Limit</label>
              <input
                type="number"
                min={0}
                value={editingPlan.dailyDiagramLimit}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, dailyDiagramLimit: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Daily 3D Diagram Limit</label>
              <input
                type="number"
                min={0}
                value={editingPlan.daily3dDiagramLimit}
                onChange={(e) =>
                  updateEditingPlan((p) => ({ ...p, daily3dDiagramLimit: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-bold"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Feature Access Toggles ({editingPlan.name})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {(Object.keys(FEATURE_LABELS) as PlanFeatureKey[]).map((fKey) => (
                <label
                  key={fKey}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#101319] cursor-pointer text-xs"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(editingPlan.features[fKey])}
                    onChange={(e) =>
                      updateEditingPlan((p) => ({
                        ...p,
                        features: { ...p.features, [fKey]: e.target.checked },
                      }))
                    }
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-slate-700 dark:text-slate-200">{FEATURE_LABELS[fKey]}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: PROMO COUPONS (1% - 100% OFF · WEEKLY / MONTHLY / YEARLY) */}
      {subTab === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateCoupon}
            className="lg:col-span-5 bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus size={15} className="text-indigo-500" />
                Create / Update Promo Code (1% – 100% OFF)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Kisi bhi % ka off select ya type karein (100% = ₹0 Free redemption). Weekly, Monthly ya Yearly choose karein.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500">Promo Code *</label>
                <input
                  type="text"
                  required
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="NIRAJ50"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-mono uppercase"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500">Discount % (1–100) *</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={couponDiscount}
                  onChange={(e) =>
                    setCouponDiscount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-bold"
                />
              </div>
            </div>

            {/* Quick Percentage Selector Pills */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Quick Select Percentage:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {DISCOUNT_PRESETS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setCouponDiscount(pct)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                      couponDiscount === pct
                        ? pct === 100
                          ? 'bg-emerald-600 text-white'
                          : 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-[#101319] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    {pct}%{pct === 100 ? ' FREE' : ''}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500">Max Uses</label>
                <input
                  type="number"
                  min={1}
                  value={couponMaxUses}
                  onChange={(e) => setCouponMaxUses(Number(e.target.value) || 100)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500">Expiry Date (Optional)</label>
                <input
                  type="date"
                  value={couponExpiresAt}
                  onChange={(e) => setCouponExpiresAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
                />
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-slate-500">Plans:</span>
                {(['plus', 'pro'] as const).map((pid) => (
                  <label key={pid} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={couponPlans.includes(pid)}
                      onChange={(e) => {
                        setCouponPlans((prev) =>
                          e.target.checked ? [...new Set([...prev, pid])] : prev.filter((x) => x !== pid)
                        );
                      }}
                    />
                    <span className="uppercase font-semibold">{pid}</span>
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-slate-500">Billing Cycles:</span>
                {(['weekly', 'monthly', 'yearly'] as BillingCycle[]).map((cy) => (
                  <label key={cy} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={couponCycles.includes(cy)}
                      onChange={(e) => {
                        setCouponCycles((prev) =>
                          e.target.checked ? [...new Set([...prev, cy])] : prev.filter((x) => x !== cy)
                        );
                      }}
                    />
                    <span className="capitalize font-semibold">{cy}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Live Payable Preview after Discount */}
            <div className="rounded-xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Live Payable Preview ({couponDiscount}% OFF):
              </p>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {(['plus', 'pro'] as const).map((pid) => (
                  <div key={pid} className="space-y-0.5">
                    <div className="font-bold uppercase text-slate-800 dark:text-slate-200">{pid}</div>
                    {(['weekly', 'monthly', 'yearly'] as BillingCycle[]).map((cy) => {
                      const base = getPlanBasePrice(plans[pid], cy);
                      const calc = computePromoPriceBreakdown(base, couponDiscount);
                      const enabled = couponPlans.includes(pid) && couponCycles.includes(cy);
                      return (
                        <div
                          key={cy}
                          className={`flex justify-between ${enabled ? 'text-slate-700 dark:text-slate-300' : 'text-slate-400 line-through opacity-50'}`}
                        >
                          <span className="capitalize">{cy}:</span>
                          <span className="font-bold tabular-nums">
                            ₹{base} → <span className="text-emerald-600 dark:text-emerald-400">₹{calc.finalPrice}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={couponDesc}
              onChange={(e) => setCouponDesc(e.target.value)}
              placeholder="Short description (e.g., Festive 50% Student Offer)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
            />

            <button
              type="submit"
              disabled={couponSaving}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60"
            >
              {couponSaving ? 'Saving Promo Code...' : `Save Promo Code (${couponDiscount}% OFF)`}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
              Active Promo Coupons ({coupons.length})
            </div>
            {coupons.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">No promo coupons created yet.</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {coupons.map((c, idx) => (
                  <div key={`${c.code || 'coupon'}-${idx}`} className="p-4 flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-black text-sm text-indigo-600 dark:text-indigo-400">
                          {c.code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.discountPercent >= 100
                              ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                              : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {c.discountPercent}% OFF{c.discountPercent >= 100 ? ' (₹0 FREE)' : ''}
                        </span>
                        <span className="text-[11px] text-slate-500 uppercase">
                          {c.applicablePlans.join(' / ')}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize">
                          {(c.applicableCycles || ['weekly', 'monthly', 'yearly']).join(' · ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Used {c.usedCount}/{c.maxUses}
                        {c.expiresAt ? ` · Expires ${c.expiresAt}` : ''}
                        {c.description ? ` · ${c.description}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCoupon(c.code)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      title="Delete coupon"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 5: IMMUTABLE ADMIN AUDIT LOG */}
      {subTab === 'audit' && (
        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
            Immutable Payment &amp; Membership Audit Trail ({auditLogs.length})
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No admin audit events logged yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#101319] text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Time</th>
                    <th className="py-2.5 px-4">Action</th>
                    <th className="py-2.5 px-4">Admin</th>
                    <th className="py-2.5 px-4">Target / UTR</th>
                    <th className="py-2.5 px-4">Reason / Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {auditLogs.map((log, idx) => (
                    <tr key={`${log.id || 'log'}-${idx}`}>
                      <td className="py-2.5 px-4 whitespace-nowrap text-slate-500 tabular-nums">
                        {new Date(log.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-4 font-bold uppercase text-indigo-600 dark:text-indigo-400">
                        {log.action.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{log.adminEmail}</td>
                      <td className="py-2.5 px-4">
                        {log.targetUserEmail && <div className="font-semibold">{log.targetUserEmail}</div>}
                        {log.utrNumber && (
                          <div className="font-mono text-[11px] text-slate-500">
                            UTR: {log.utrNumber} {log.amountInr ? `· ₹${log.amountInr}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{log.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* PAYMENT PROOF INSPECTION & VERIFICATION MODAL */}
      {activeRequest && (
        <div className="fixed inset-0 z-[94] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div
            onClick={() => !actionBusy && setActiveRequest(null)}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-3xl bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#171a21]/95 backdrop-blur px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Manual UPI Verification · {activeRequest.submissionId}
                </p>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {activeRequest.planId.toUpperCase()} ({activeRequest.billingCycle}) · ₹{activeRequest.amountInr}
                </h3>
              </div>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setActiveRequest(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Left: Payment Screenshot Preview */}
              <div className="md:col-span-5 space-y-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#101319] p-3 text-center">
                  <p className="text-[11px] font-bold text-slate-500 mb-2 flex items-center justify-center gap-1.5">
                    <ImageIcon size={13} />
                    Submitted Payment Screenshot
                  </p>
                  {proofLoading ? (
                    <div className="h-56 flex items-center justify-center text-xs text-slate-400 gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Loading proof...
                    </div>
                  ) : proofImgUrl ? (
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(proofImgUrl)}
                      className="block w-full group relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700"
                    >
                      <img
                        src={proofImgUrl}
                        alt="Submitted payment screenshot"
                        className="w-full max-h-72 object-contain bg-white"
                      />
                      <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-black/70 text-white text-[10px] font-bold">
                        Click to Zoom
                      </span>
                    </button>
                  ) : (
                    <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                      No screenshot attached
                    </div>
                  )}
                </div>

                {proofImgUrl && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(proofImgUrl)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Eye size={13} /> Fullscreen
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadProof}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
                    >
                      <Download size={13} /> Download
                    </button>
                  </div>
                )}
              </div>

              {/* Right: Details & Admin Controls */}
              <div className="md:col-span-7 space-y-4">
                <div className="rounded-2xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">User Name</span>
                    <span
                      data-no-translate="true"
                      translate="no"
                      className="font-bold text-slate-900 dark:text-white notranslate"
                    >
                      {activeRequest.userName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Google Email</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 break-all">
                      {activeRequest.userEmail}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Selected Membership</span>
                    <span className="font-black uppercase text-indigo-600 dark:text-indigo-400">
                      {activeRequest.planId} · {activeRequest.billingCycle} ({activeRequest.durationDays}d)
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Expected Amount</span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400 text-sm">
                      ₹{activeRequest.amountInr}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">UTR / Transaction ID</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {activeRequest.utrNumber}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Payment Date</span>
                    <span className="font-semibold">{activeRequest.paymentDate}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Current Status</span>
                    <span className="font-bold uppercase">{activeRequest.status.replace('_', ' ')}</span>
                  </div>
                </div>

                {/* 4-Point Verification Checklist */}
                <div className="rounded-xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Payment Verification Checklist
                    </span>
                    <span className="text-[11px] font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {Object.values(verifyChecks).filter(Boolean).length}/4 Checked
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                    {(
                      [
                        { key: 'amountMatch', label: `Amount matches ₹${activeRequest.amountInr}` },
                        { key: 'utrVerified', label: 'UTR verified in Bank / Paytm' },
                        { key: 'proofAuthentic', label: 'Screenshot authentic & clear' },
                        { key: 'noDuplicate', label: 'No duplicate UTR conflict' },
                      ] as const
                    ).map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={verifyChecks[item.key]}
                          onChange={(e) =>
                            setVerifyChecks((prev) => ({ ...prev, [item.key]: e.target.checked }))
                          }
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                          {item.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Admin Note / Rejection / Cancellation Reason
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_REASON_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => setActionReason(tpl.text)}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] hover:border-indigo-400 text-[10px] font-semibold text-slate-600 dark:text-slate-300 transition-colors"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={actionReason}
                    onChange={(e) => setActionReason(e.target.value)}
                    placeholder="e.g., Verified in HDFC statement / UTR not found in bank statement / Amount mismatch..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Primary Verification Actions */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleReviewAction('approved')}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                  >
                    <CheckCircle2 size={14} />
                    Approve &amp; Activate
                  </button>

                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleReviewAction('under_review')}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold disabled:opacity-60"
                  >
                    <Clock size={14} />
                    Mark Under Review
                  </button>

                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleReviewAction('rejected')}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
                  >
                    <XCircle size={14} />
                    Reject Payment
                  </button>

                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleReviewAction('revoked')}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold disabled:opacity-60"
                  >
                    <Ban size={14} />
                    Revoke Access Now
                  </button>
                </div>

                {/* Cancel & Refund Controls */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleReviewAction('cancelled')}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel Membership
                  </button>

                  <div className="flex items-center gap-2">
                    <select
                      value={selectedRefund}
                      onChange={(e) => setSelectedRefund(e.target.value as RefundStatus)}
                      className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
                    >
                      <option value="none">Refund: None</option>
                      <option value="pending">Refund: Pending</option>
                      <option value="refunded">Refund: Refunded</option>
                    </select>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleReviewAction('refund_updated')}
                      className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold disabled:opacity-60"
                    >
                      Update Refund
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN SCREENSHOT LIGHTBOX */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[99] bg-black/90 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white"
          >
            <X size={20} />
          </button>
          <img
            src={lightboxUrl}
            alt="Fullscreen payment proof"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
