import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { buildAuthHeaders } from './gemini';
import {
  AdminAuditLogRecord,
  BillingCycle,
  DEFAULT_UPI_SETTINGS,
  MembershipPlanId,
  NotificationType,
  PaymentRequestRecord,
  PaymentRequestStatus,
  RefundStatus,
  UpiSettingsConfig,
  UserNotificationRecord,
} from './membershipConfig';
import { saveUserSubscriptionAdmin } from './membershipService';

export function normalizeUtrNumber(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 30);
}

export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  amountInr?: number;
  note?: string;
}): string {
  const pa = encodeURIComponent(params.upiId.trim());
  const pn = encodeURIComponent(params.payeeName.trim());
  const tn = encodeURIComponent((params.note || 'NIRAJ SmartStudy AI Membership').trim());
  const amPart =
    typeof params.amountInr === 'number' && params.amountInr > 0
      ? `&am=${encodeURIComponent(String(params.amountInr))}`
      : '';
  return `upi://pay?pa=${pa}&pn=${pn}${amPart}&cu=INR&tn=${tn}`;
}

export async function fetchUpiSettings(): Promise<UpiSettingsConfig> {
  try {
    const snap = await getDoc(doc(db, 'upiSettings', 'official'));
    if (!snap.exists()) return { ...DEFAULT_UPI_SETTINGS };
    const data = snap.data();
    return {
      upiId: typeof data.upiId === 'string' && data.upiId.trim() ? data.upiId.trim() : DEFAULT_UPI_SETTINGS.upiId,
      payeeName:
        typeof data.payeeName === 'string' && data.payeeName.trim()
          ? data.payeeName.trim()
          : DEFAULT_UPI_SETTINGS.payeeName,
      merchantNote:
        typeof data.merchantNote === 'string' && data.merchantNote.trim()
          ? data.merchantNote.trim()
          : DEFAULT_UPI_SETTINGS.merchantNote,
      customQrUrl: typeof data.customQrUrl === 'string' ? data.customQrUrl.trim() : '',
      useDynamicAmountQr: typeof data.useDynamicAmountQr === 'boolean' ? data.useDynamicAmountQr : true,
      instructions:
        typeof data.instructions === 'string' && data.instructions.trim()
          ? data.instructions.trim()
          : DEFAULT_UPI_SETTINGS.instructions,
      public: true,
      updatedAt:
        typeof data.updatedAt?.toDate === 'function'
          ? data.updatedAt.toDate().toISOString()
          : typeof data.updatedAt === 'string'
            ? data.updatedAt
            : undefined,
      updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    };
  } catch {
    return { ...DEFAULT_UPI_SETTINGS };
  }
}

export async function saveUpiSettingsAdmin(
  config: Omit<UpiSettingsConfig, 'public' | 'updatedAt' | 'updatedBy'>,
  adminEmail: string
): Promise<void> {
  const payload = {
    upiId: config.upiId.trim().slice(0, 80),
    payeeName: config.payeeName.trim().slice(0, 80),
    merchantNote: config.merchantNote.trim().slice(0, 120),
    customQrUrl: (config.customQrUrl || '').trim().slice(0, 300),
    useDynamicAmountQr: Boolean(config.useDynamicAmountQr),
    instructions: config.instructions.trim().slice(0, 600),
    public: true,
    updatedBy: adminEmail.trim().slice(0, 120),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'upiSettings', 'official'), payload);
    await writeAdminAuditLog({
      action: 'upi_settings_updated',
      adminEmail,
      reason: `UPI ID: ${payload.upiId}, Payee: ${payload.payeeName}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'upiSettings/official');
  }
}

export async function fileToValidatedDataUrl(file: File): Promise<string> {
  const allowedTypes = new Set(['image/jpeg', 'image/jpg', 'image/png']);
  if (!allowedTypes.has(file.type.toLowerCase())) {
    throw new Error('Only JPG, JPEG, or PNG images are accepted.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Image size must be 2 MB or less.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadOfficialQrImageAdmin(file: File): Promise<string> {
  const imageData = await fileToValidatedDataUrl(file);
  const headers = await buildAuthHeaders();
  const resp = await fetch('/api/payments/upload-qr', {
    method: 'POST',
    headers,
    body: JSON.stringify({ imageData }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.ok || !data?.url) {
    throw new Error(data?.error || 'Failed to upload official QR code.');
  }
  return String(data.url);
}

export async function uploadPaymentProofImage(file: File): Promise<string> {
  const imageData = await fileToValidatedDataUrl(file);
  const headers = await buildAuthHeaders();
  const resp = await fetch('/api/payments/upload-proof', {
    method: 'POST',
    headers,
    body: JSON.stringify({ imageData }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.ok || !data?.url) {
    throw new Error(data?.error || 'Failed to upload payment screenshot.');
  }
  return String(data.url);
}

export async function getAuthedProofImageUrl(screenshotUrl: string): Promise<string> {
  if (!screenshotUrl) return '';
  if (!screenshotUrl.startsWith('/api/payments/proof/')) return screenshotUrl;
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return screenshotUrl;
    const sep = screenshotUrl.includes('?') ? '&' : '?';
    return `${screenshotUrl}${sep}token=${encodeURIComponent(token)}`;
  } catch {
    return screenshotUrl;
  }
}

export async function checkDuplicateUtr(utrRaw: string): Promise<boolean> {
  const clean = normalizeUtrNumber(utrRaw);
  if (clean.length < 6) return false;
  try {
    const snap = await getDoc(doc(db, 'utrRegistry', clean));
    return snap.exists();
  } catch (err: any) {
    // Hardened utrRegistry rules deny reading another user's existing UTR metadata.
    if (auth.currentUser && (err?.code === 'permission-denied' || String(err?.message || '').includes('permission-denied'))) {
      return true;
    }
    return false;
  }
}

export async function sendUserNotification(params: {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedId?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'userNotifications'), {
      userId: params.userId.trim(),
      type: params.type,
      title: params.title.trim().slice(0, 120),
      message: params.message.trim().slice(0, 500),
      relatedId: (params.relatedId || '').trim().slice(0, 80),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Notification write warning:', (err as Error)?.message || err);
  }
}

export async function writeAdminAuditLog(entry: {
  action: string;
  targetUserId?: string;
  targetUserEmail?: string;
  requestId?: string;
  planId?: string;
  amountInr?: number;
  utrNumber?: string;
  reason?: string;
  adminEmail: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'adminAuditLogs'), {
      action: entry.action.trim().slice(0, 60),
      targetUserId: (entry.targetUserId || '').trim().slice(0, 80),
      targetUserEmail: (entry.targetUserEmail || '').trim().slice(0, 180),
      requestId: (entry.requestId || '').trim().slice(0, 80),
      planId: (entry.planId || '').trim().slice(0, 20),
      amountInr: typeof entry.amountInr === 'number' ? Math.max(0, Math.floor(entry.amountInr)) : 0,
      utrNumber: (entry.utrNumber || '').trim().slice(0, 40),
      reason: (entry.reason || '').trim().slice(0, 400),
      adminEmail: entry.adminEmail.trim().slice(0, 180),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log warning:', (err as Error)?.message || err);
  }
}

export async function submitManualPaymentRequest(params: {
  userId: string;
  userName: string;
  userEmail: string;
  planId: 'plus' | 'pro';
  billingCycle: BillingCycle;
  durationDays: number;
  amountInr: number;
  couponCode?: string;
  utrNumber: string;
  paymentDate: string;
  screenshotFile: File;
}): Promise<{ submissionId: string; requestId: string }> {
  const cleanUtr = normalizeUtrNumber(params.utrNumber);
  if (cleanUtr.length < 8) {
    throw new Error('Kripya sahi 12-digit UTR / UPI Transaction Reference Number darj karein (minimum 8 characters).');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.paymentDate)) {
    throw new Error('Please select a valid Payment Date.');
  }

  // 1. Atomic duplicate UTR check
  const alreadyExists = await checkDuplicateUtr(cleanUtr);
  if (alreadyExists) {
    throw new Error(
      `UTR / Transaction ID "${cleanUtr}" pehle hi submit ho chuka hai. Ek hi Transaction ID dobara submit nahi ki ja sakti.`
    );
  }

  // 2. Upload screenshot to secure backend storage (validates JPG/PNG magic bytes & <= 2MB)
  const screenshotUrl = await uploadPaymentProofImage(params.screenshotFile);

  const dateCompact = params.paymentDate.replace(/-/g, '');
  const randomCode = Math.floor(1000 + Math.random() * 9000);
  const submissionId = `PAY-${dateCompact}-${randomCode}`;

  // 3. Reserve UTR in /utrRegistry/{cleanUtr} first (atomic create-only)
  try {
    await setDoc(doc(db, 'utrRegistry', cleanUtr), {
      utrNumber: cleanUtr,
      userId: params.userId,
      submissionId,
      planId: params.planId,
      amountInr: Math.max(1, Math.floor(params.amountInr)),
      createdAt: serverTimestamp(),
    });
  } catch {
    throw new Error(
      `UTR "${cleanUtr}" pehle se registered hai ya duplicate hai. Kripya apna sahi unique UTR number check karein.`
    );
  }

  // 4. Create /paymentRequests document with status = 'pending' (NEVER auto-approved!)
  const reqPayload: Record<string, unknown> = {
    submissionId,
    userId: params.userId.trim(),
    userName: (params.userName || 'Student').trim().slice(0, 100),
    userEmail: params.userEmail.trim().slice(0, 200),
    planId: params.planId,
    billingCycle: params.billingCycle,
    durationDays: Math.max(1, Math.min(3650, Math.floor(params.durationDays))),
    amountInr: Math.max(1, Math.min(1000000, Math.floor(params.amountInr))),
    couponCode: (params.couponCode || '').trim().toUpperCase().slice(0, 32),
    utrNumber: cleanUtr,
    paymentDate: params.paymentDate,
    screenshotUrl,
    status: 'pending',
    refundStatus: 'none',
    adminReason: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  let requestId = '';
  try {
    const created = await addDoc(collection(db, 'paymentRequests'), reqPayload);
    requestId = created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'paymentRequests');
  }

  // 5. Notify user cleanly
  await sendUserNotification({
    userId: params.userId,
    type: 'payment_submitted',
    title: 'Payment Verification Submitted',
    message: `Submission ${submissionId} for ${params.planId.toUpperCase()} (${params.billingCycle}) — ₹${params.amountInr} (UTR: ${cleanUtr}) is Pending Verification. Admin aapke bank/UPI record se verify karne ke baad membership activate karega.`,
    relatedId: submissionId,
  });

  return { submissionId, requestId };
}

export async function submitPromo100RedemptionRequest(params: {
  userId: string;
  userName: string;
  userEmail: string;
  planId: 'plus' | 'pro';
  billingCycle: BillingCycle;
  durationDays: number;
  couponCode: string;
}): Promise<{ submissionId: string; requestId: string; promoRef: string }> {
  const cleanCode = params.couponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  if (!cleanCode) {
    throw new Error('Valid 100% OFF promo code is required.');
  }
  const today = new Date().toISOString().slice(0, 10);
  const dateCompact = today.replace(/-/g, '');
  const randomCode = Math.floor(1000 + Math.random() * 9000);
  const submissionId = `PROMO-${dateCompact}-${randomCode}`;
  const promoRef = normalizeUtrNumber(`PROMO100${cleanCode.slice(0, 8)}${randomCode}`);

  const reqPayload: Record<string, unknown> = {
    submissionId,
    userId: params.userId.trim(),
    userName: (params.userName || 'Student').trim().slice(0, 100),
    userEmail: params.userEmail.trim().slice(0, 200),
    planId: params.planId,
    billingCycle: params.billingCycle,
    durationDays: Math.max(1, Math.min(3650, Math.floor(params.durationDays))),
    amountInr: 0,
    couponCode: cleanCode,
    utrNumber: promoRef,
    paymentDate: today,
    screenshotUrl: '',
    status: 'pending',
    refundStatus: 'none',
    adminReason: `100% OFF Promo Code (${cleanCode}) — ₹0 Payable redemption request.`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  let requestId = '';
  try {
    const created = await addDoc(collection(db, 'paymentRequests'), reqPayload);
    requestId = created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'paymentRequests');
  }

  await sendUserNotification({
    userId: params.userId,
    type: 'payment_submitted',
    title: '100% OFF Promo Request Submitted',
    message: `Request ${submissionId} for ${params.planId.toUpperCase()} (${params.billingCycle}) using 100% OFF promo code "${cleanCode}" (₹0 payable) submitted for quick Admin approval.`,
    relatedId: submissionId,
  });

  return { submissionId, requestId, promoRef };
}

export interface AdminUserDirectoryEntry {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
}

export async function fetchAdminUsersList(): Promise<AdminUserDirectoryEntry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(300)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        email: typeof data.email === 'string' ? data.email : '',
        displayName:
          typeof data.displayName === 'string' && data.displayName.trim()
            ? data.displayName.trim()
            : typeof data.email === 'string'
              ? data.email.split('@')[0]
              : 'Student',
        photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function adminDirectGrantMembership(params: {
  userId: string;
  userEmail: string;
  plan: MembershipPlanId;
  billingCycle: BillingCycle | 'none';
  durationDays: number;
  adminEmail: string;
  note?: string;
}): Promise<{ expiresAt?: string }> {
  const uid = params.userId.trim();
  const email = params.userEmail.trim();
  if (!uid) {
    throw new Error('Target User ID (UID) is required to activate membership.');
  }

  const nowIso = new Date().toISOString();
  const safeNote = (params.note || '').trim().slice(0, 300);

  if (params.plan === 'free' || params.plan === 'guest') {
    await saveUserSubscriptionAdmin({
      userId: uid,
      email,
      plan: 'free',
      billingCycle: 'none',
      status: 'active',
      paymentStatus: 'unpaid',
      paymentProvider: 'admin_direct',
      paymentReference: safeNote || 'Set to Free by Admin',
      amountPaidInr: 0,
      startsAt: nowIso,
      expiresAt: nowIso,
    });

    await sendUserNotification({
      userId: uid,
      type: 'membership_cancelled',
      title: 'Membership Updated to Free Plan',
      message: `Admin ne aapka account Free plan par set kar diya hai.${safeNote ? ` Note: ${safeNote}` : ''}`,
      relatedId: `ADMIN-FREE-${Date.now()}`,
    });

    await writeAdminAuditLog({
      action: 'admin_direct_set_free',
      targetUserId: uid,
      targetUserEmail: email,
      planId: 'free',
      amountInr: 0,
      reason: safeNote || 'Admin switched user to Free plan',
      adminEmail: params.adminEmail,
    });

    return {};
  }

  const days = Math.max(1, Math.min(3650, Math.floor(params.durationDays || 30)));
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  const cycle: BillingCycle =
    params.billingCycle === 'weekly' || params.billingCycle === 'yearly'
      ? params.billingCycle
      : 'monthly';

  await saveUserSubscriptionAdmin({
    userId: uid,
    email,
    plan: params.plan,
    billingCycle: cycle,
    status: 'active',
    paymentStatus: 'admin_granted',
    paymentProvider: 'admin_direct',
    paymentReference: safeNote || `Direct Admin Grant (${days} days)`,
    amountPaidInr: 0,
    startsAt: nowIso,
    expiresAt,
  });

  await sendUserNotification({
    userId: uid,
    type: 'membership_activated',
    title: `${params.plan.toUpperCase()} Membership Activated by Admin!`,
    message: `Badhai ho! Admin ne aapke account par ${params.plan.toUpperCase()} (${cycle}, ${days} days) membership active kar di hai — valid till ${new Date(expiresAt).toLocaleDateString('en-IN')}.${safeNote ? ` Note: ${safeNote}` : ''}`,
    relatedId: `ADMIN-GRANT-${Date.now()}`,
  });

  await writeAdminAuditLog({
    action: `admin_direct_grant_${params.plan}`,
    targetUserId: uid,
    targetUserEmail: email,
    planId: params.plan,
    amountInr: 0,
    reason: safeNote || `Direct Admin Activation (${cycle}, ${days}d) without payment required`,
    adminEmail: params.adminEmail,
  });

  return { expiresAt };
}

function mapPaymentDoc(id: string, data: any): PaymentRequestRecord {
  const toIso = (v: any) =>
    typeof v?.toDate === 'function' ? v.toDate().toISOString() : typeof v === 'string' ? v : new Date().toISOString();
  const cycle: BillingCycle =
    data.billingCycle === 'weekly'
      ? 'weekly'
      : data.billingCycle === 'yearly'
        ? 'yearly'
        : 'monthly';
  return {
    id,
    submissionId: String(data.submissionId || id),
    userId: String(data.userId || ''),
    userName: String(data.userName || 'Student'),
    userEmail: String(data.userEmail || ''),
    planId: data.planId === 'pro' ? 'pro' : 'plus',
    billingCycle: cycle,
    durationDays:
      Number(data.durationDays) || (cycle === 'yearly' ? 365 : cycle === 'weekly' ? 7 : 30),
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
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function fetchUserPaymentRequests(userId: string): Promise<PaymentRequestRecord[]> {
  if (!userId) return [];
  try {
    const q = query(
      collection(db, 'paymentRequests'),
      where('userId', '==', userId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPaymentDoc(d.id, d.data()))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchAllPaymentRequestsAdmin(): Promise<PaymentRequestRecord[]> {
  try {
    const q = query(collection(db, 'paymentRequests'), orderBy('createdAt', 'desc'), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPaymentDoc(d.id, d.data()));
  } catch {
    // Fallback without orderBy if composite index pending
    try {
      const snap = await getDocs(query(collection(db, 'paymentRequests'), limit(250)));
      return snap.docs
        .map((d) => mapPaymentDoc(d.id, d.data()))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'paymentRequests');
      return [];
    }
  }
}

export async function fetchUserNotifications(userId: string): Promise<UserNotificationRecord[]> {
  if (!userId) return [];
  try {
    const q = query(
      collection(db, 'userNotifications'),
      where('userId', '==', userId),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || userId),
          type: (data.type || 'payment_submitted') as NotificationType,
          title: String(data.title || 'Update'),
          message: String(data.message || ''),
          relatedId: typeof data.relatedId === 'string' ? data.relatedId : '',
          read: Boolean(data.read),
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : typeof data.createdAt === 'string'
                ? data.createdAt
                : new Date().toISOString(),
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'userNotifications', notifId), { read: true });
  } catch {
    // Ignore non-critical read mark failure
  }
}

export async function fetchAdminAuditLogs(): Promise<AdminAuditLogRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'adminAuditLogs'), limit(150)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          action: String(data.action || ''),
          targetUserId: typeof data.targetUserId === 'string' ? data.targetUserId : '',
          targetUserEmail: typeof data.targetUserEmail === 'string' ? data.targetUserEmail : '',
          requestId: typeof data.requestId === 'string' ? data.requestId : '',
          planId: typeof data.planId === 'string' ? data.planId : '',
          amountInr: typeof data.amountInr === 'number' ? data.amountInr : 0,
          utrNumber: typeof data.utrNumber === 'string' ? data.utrNumber : '',
          reason: typeof data.reason === 'string' ? data.reason : '',
          adminEmail: String(data.adminEmail || ''),
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : typeof data.createdAt === 'string'
                ? data.createdAt
                : new Date().toISOString(),
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function performAdminPaymentAction(params: {
  request: PaymentRequestRecord;
  action: 'under_review' | 'approved' | 'rejected' | 'cancelled' | 'revoked' | 'refund_updated';
  adminEmail: string;
  reason?: string;
  refundStatus?: RefundStatus;
  allRequests?: PaymentRequestRecord[];
}): Promise<void> {
  const { request, action, adminEmail } = params;
  const nowIso = new Date().toISOString();
  const safeReason = (params.reason || '').trim().slice(0, 400);

  if (action === 'approved') {
    // Hard duplicate UTR guard across previously approved requests
    const list = params.allRequests || (await fetchAllPaymentRequestsAdmin());
    const duplicateApproved = list.find(
      (r) =>
        r.id !== request.id &&
        normalizeUtrNumber(r.utrNumber) === normalizeUtrNumber(request.utrNumber) &&
        r.status === 'approved'
    );
    if (duplicateApproved) {
      throw new Error(
        `Duplicate UTR Blocked! UTR "${request.utrNumber}" was already approved for ${duplicateApproved.userEmail} (${duplicateApproved.submissionId}).`
      );
    }

    const durationDays =
      request.durationDays ||
      (request.billingCycle === 'yearly' ? 365 : request.billingCycle === 'weekly' ? 7 : 30);
    const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();

    await updateDoc(doc(db, 'paymentRequests', request.id), {
      status: 'approved',
      adminReason: safeReason || (request.amountInr === 0 ? 'Approved 100% OFF promo redemption.' : 'Verified against bank/UPI transaction history.'),
      reviewedBy: adminEmail,
      reviewedAt: nowIso,
      activatedAt: nowIso,
      expiresAt,
      updatedAt: serverTimestamp(),
    });

    await saveUserSubscriptionAdmin({
      userId: request.userId,
      email: request.userEmail,
      plan: request.planId,
      billingCycle: request.billingCycle,
      status: 'active',
      paymentStatus: request.amountInr === 0 ? 'admin_granted' : 'paid',
      paymentProvider: request.amountInr === 0 ? 'promo_100' : 'manual_upi',
      paymentReference: `${request.utrNumber} (${request.submissionId})`,
      amountPaidInr: request.amountInr,
      couponCode: request.couponCode || undefined,
      startsAt: nowIso,
      expiresAt,
    });

    await sendUserNotification({
      userId: request.userId,
      type: 'membership_activated',
      title: `${request.planId.toUpperCase()} Membership Activated!`,
      message: `Aapka payment ₹${request.amountInr} (UTR: ${request.utrNumber}) verify ho gaya hai. ${request.planId.toUpperCase()} (${request.billingCycle}) membership ${new Date(expiresAt).toLocaleDateString('en-IN')} tak active hai.`,
      relatedId: request.submissionId,
    });
  } else if (action === 'under_review') {
    await updateDoc(doc(db, 'paymentRequests', request.id), {
      status: 'under_review',
      adminReason: safeReason || 'Payment is under manual UPI/Bank verification.',
      reviewedBy: adminEmail,
      reviewedAt: nowIso,
      updatedAt: serverTimestamp(),
    });

    await sendUserNotification({
      userId: request.userId,
      type: 'payment_under_review',
      title: 'Payment Under Review',
      message: `Submission ${request.submissionId} (UTR: ${request.utrNumber}) ki jaanch chal rahi hai. Jaldi hi status update hoga.`,
      relatedId: request.submissionId,
    });
  } else if (action === 'rejected') {
    if (!safeReason) {
      throw new Error('Please enter a rejection reason so the user knows why the payment was rejected.');
    }
    await updateDoc(doc(db, 'paymentRequests', request.id), {
      status: 'rejected',
      adminReason: safeReason,
      reviewedBy: adminEmail,
      reviewedAt: nowIso,
      updatedAt: serverTimestamp(),
    });

    await sendUserNotification({
      userId: request.userId,
      type: 'payment_rejected',
      title: 'Payment Verification Rejected',
      message: `Submission ${request.submissionId} (UTR: ${request.utrNumber}) reject kiya gaya hai. Reason: ${safeReason}`,
      relatedId: request.submissionId,
    });
  } else if (action === 'cancelled' || action === 'revoked') {
    if (!safeReason) {
      throw new Error(`Please provide a reason before marking this membership as ${action}.`);
    }
    await updateDoc(doc(db, 'paymentRequests', request.id), {
      status: action,
      adminReason: safeReason,
      reviewedBy: adminEmail,
      reviewedAt: nowIso,
      updatedAt: serverTimestamp(),
    });

    // Immediately revoke premium access in backend-verified /userSubscriptions/{userId}
    await saveUserSubscriptionAdmin({
      userId: request.userId,
      email: request.userEmail,
      plan: 'free',
      billingCycle: 'none',
      status: 'cancelled',
      paymentStatus: request.refundStatus === 'refunded' ? 'refunded' : 'unpaid',
      paymentProvider: 'manual_upi',
      paymentReference: `${action.toUpperCase()}: ${request.submissionId}`,
      amountPaidInr: request.amountInr,
      startsAt: request.activatedAt || nowIso,
      expiresAt: nowIso,
    });

    await sendUserNotification({
      userId: request.userId,
      type: action === 'cancelled' ? 'membership_cancelled' : 'membership_revoked',
      title: action === 'cancelled' ? 'Membership Cancelled' : 'Premium Access Revoked',
      message: `Aapki ${request.planId.toUpperCase()} membership (${request.submissionId}) ${action} kar di gayi hai. Reason: ${safeReason}`,
      relatedId: request.submissionId,
    });
  } else if (action === 'refund_updated') {
    const nextRefund: RefundStatus = params.refundStatus || 'refunded';
    await updateDoc(doc(db, 'paymentRequests', request.id), {
      refundStatus: nextRefund,
      ...(nextRefund === 'refunded' ? { status: 'refunded' } : {}),
      adminReason: safeReason || request.adminReason || `Refund status updated to ${nextRefund}.`,
      reviewedBy: adminEmail,
      reviewedAt: nowIso,
      updatedAt: serverTimestamp(),
    });

    await sendUserNotification({
      userId: request.userId,
      type: 'refund_updated',
      title: `Refund Status: ${nextRefund.toUpperCase()}`,
      message: `Submission ${request.submissionId} (₹${request.amountInr}) ka refund status "${nextRefund}" update kiya gaya hai.${safeReason ? ` Note: ${safeReason}` : ''}`,
      relatedId: request.submissionId,
    });
  }

  await writeAdminAuditLog({
    action: `payment_${action}`,
    targetUserId: request.userId,
    targetUserEmail: request.userEmail,
    requestId: request.submissionId,
    planId: request.planId,
    amountInr: request.amountInr,
    utrNumber: request.utrNumber,
    reason: safeReason || action,
    adminEmail,
  });
}
