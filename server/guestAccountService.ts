import crypto from "crypto";
import fs from "fs";
import path from "path";
import { savePaymentProofFile } from "./paymentStorage.ts";

const DATA_DIR = path.resolve(process.cwd(), ".data");
const GUEST_ACCOUNTS_FILE = path.resolve(DATA_DIR, "guest-accounts.json");

export type GuestBillingCycle = "weekly" | "monthly" | "yearly";
export type GuestPaidPlanId = "plus" | "pro";
export type GuestPaymentStatus = "pending" | "under_review" | "approved" | "rejected" | "cancelled" | "revoked";

export interface GuestPaymentRequest {
  id: string;
  submissionId: string;
  guestId: string;
  userId: string; // equals guestId before binding, or Google uid after binding
  userName: string;
  userEmail: string; // optional contact email or bound Google email
  planId: GuestPaidPlanId;
  billingCycle: GuestBillingCycle;
  durationDays: number;
  amountInr: number;
  couponCode: string;
  utrNumber: string;
  paymentDate: string;
  screenshotUrl: string;
  status: GuestPaymentStatus;
  adminReason: string;
  reviewedBy?: string;
  reviewedAt?: string;
  activatedAt?: string;
  expiresAt?: string;
  boundToUid?: string;
  boundToEmail?: string;
  boundAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GuestSubscriptionEntry {
  guestId: string;
  plan: GuestPaidPlanId;
  billingCycle: GuestBillingCycle;
  status: "active" | "expired" | "cancelled" | "revoked";
  paymentStatus: "paid" | "admin_granted";
  paymentProvider: "manual_upi" | "promo_100";
  paymentReference: string;
  amountPaidInr: number;
  couponCode?: string;
  startsAt: string;
  expiresAt: string;
  updatedAt: string;
  boundToUid?: string;
  boundToEmail?: string;
}

export interface GuestBindingRecord {
  guestId: string;
  uid: string;
  email: string;
  displayName?: string;
  transferredPlan?: GuestPaidPlanId;
  transferredRequestsCount: number;
  boundAt: string;
}

export interface BoundUserEntitlement {
  uid: string;
  email: string;
  fromGuestId: string;
  plan: GuestPaidPlanId;
  billingCycle: GuestBillingCycle;
  status: "active" | "expired" | "cancelled" | "revoked";
  paymentReference: string;
  amountPaidInr: number;
  startsAt: string;
  expiresAt: string;
  boundAt: string;
}

interface GuestStoreSchema {
  requests: GuestPaymentRequest[];
  subscriptions: Record<string, GuestSubscriptionEntry>;
  bindings: Record<string, GuestBindingRecord>;
  boundUserEntitlements: Record<string, BoundUserEntitlement>;
  utrIndex: Record<string, string>; // normalized UTR -> requestId
}

const DEFAULT_STORE: GuestStoreSchema = {
  requests: [],
  subscriptions: {},
  bindings: {},
  boundUserEntitlements: {},
  utrIndex: {},
};

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

function readStore(): GuestStoreSchema {
  try {
    if (!fs.existsSync(GUEST_ACCOUNTS_FILE)) return { ...DEFAULT_STORE, requests: [], subscriptions: {}, bindings: {}, boundUserEntitlements: {}, utrIndex: {} };
    const raw = fs.readFileSync(GUEST_ACCOUNTS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<GuestStoreSchema>;
    return {
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      subscriptions: parsed.subscriptions && typeof parsed.subscriptions === "object" ? parsed.subscriptions : {},
      bindings: parsed.bindings && typeof parsed.bindings === "object" ? parsed.bindings : {},
      boundUserEntitlements:
        parsed.boundUserEntitlements && typeof parsed.boundUserEntitlements === "object"
          ? parsed.boundUserEntitlements
          : {},
      utrIndex: parsed.utrIndex && typeof parsed.utrIndex === "object" ? parsed.utrIndex : {},
    };
  } catch {
    return { ...DEFAULT_STORE, requests: [], subscriptions: {}, bindings: {}, boundUserEntitlements: {}, utrIndex: {} };
  }
}

function writeStore(store: GuestStoreSchema): void {
  ensureDir(DATA_DIR);
  const tmp = `${GUEST_ACCOUNTS_FILE}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, GUEST_ACCOUNTS_FILE);
}

export function normalizeGuestId(raw: string): string {
  const clean = String(raw || "").trim();
  if (!/^guest_[a-zA-Z0-9_-]{6,64}$/.test(clean)) return "";
  return clean;
}

export function normalizeUtr(raw: string): string {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 32);
}

export function getActiveGuestSubscription(guestId: string): GuestSubscriptionEntry | null {
  const cleanId = normalizeGuestId(guestId);
  if (!cleanId) return null;
  const store = readStore();
  const entry = store.subscriptions[cleanId];
  if (!entry || entry.status !== "active") return null;
  if (entry.boundToUid) return null; // Already migrated to Google account
  const expMs = Date.parse(entry.expiresAt);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    return null;
  }
  return entry;
}

export function getActiveBoundUserEntitlement(uid: string): BoundUserEntitlement | null {
  const cleanUid = String(uid || "").trim();
  if (!cleanUid) return null;
  const store = readStore();
  const entry = store.boundUserEntitlements[cleanUid];
  if (!entry || entry.status !== "active") return null;
  const expMs = Date.parse(entry.expiresAt);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    return null;
  }
  return entry;
}

export function getGuestBinding(guestId: string): GuestBindingRecord | null {
  const cleanId = normalizeGuestId(guestId);
  if (!cleanId) return null;
  const store = readStore();
  return store.bindings[cleanId] || null;
}

export function submitGuestPaymentRequest(params: {
  guestId: string;
  userName?: string;
  contactEmail?: string;
  planId: GuestPaidPlanId;
  billingCycle: GuestBillingCycle;
  durationDays: number;
  amountInr: number;
  couponCode?: string;
  utrNumber?: string;
  paymentDate?: string;
  screenshotDataUrl?: string;
}): GuestPaymentRequest {
  const cleanGuestId = normalizeGuestId(params.guestId);
  if (!cleanGuestId) {
    throw new Error("Valid Guest ID is required.");
  }

  const planId: GuestPaidPlanId = params.planId === "pro" ? "pro" : "plus";
  const billingCycle: GuestBillingCycle =
    params.billingCycle === "yearly" ? "yearly" : params.billingCycle === "weekly" ? "weekly" : "monthly";
  const durationDays = Math.max(1, Math.min(3650, Math.floor(Number(params.durationDays) || 30)));
  const amountInr = Math.max(0, Math.min(1_000_000, Math.floor(Number(params.amountInr) || 0)));
  const couponCode = String(params.couponCode || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 32);
  const paymentDate =
    typeof params.paymentDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.paymentDate.trim())
      ? params.paymentDate.trim()
      : new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const isPromoZero = amountInr === 0 && Boolean(couponCode);

  const cleanUtr = isPromoZero
    ? `PROMO100${couponCode}${Date.now().toString(36).toUpperCase().slice(-5)}`.slice(0, 32)
    : normalizeUtr(params.utrNumber || "");

  if (!isPromoZero && cleanUtr.length < 8) {
    throw new Error("Kripya sahi 12-digit UTR / UPI Transaction Reference Number enter karein.");
  }

  const store = readStore();
  if (!isPromoZero && store.utrIndex[cleanUtr]) {
    throw new Error(`UTR "${cleanUtr}" pehle hi submit ho chuka hai. Duplicate UTR allowed nahi hai.`);
  }

  let screenshotUrl = "";
  if (!isPromoZero) {
    if (!params.screenshotDataUrl || !params.screenshotDataUrl.trim()) {
      throw new Error("Kripya UPI payment ka clear screenshot (JPG/PNG) upload karein.");
    }
    const saved = savePaymentProofFile(cleanGuestId, params.screenshotDataUrl);
    screenshotUrl = saved.url;
  }

  const nowIso = new Date().toISOString();
  const dateCompact = paymentDate.replace(/-/g, "");
  const rand = crypto.randomInt(1000, 9999);
  const submissionId = `GPAY-${dateCompact}-${rand}`;
  const requestId = `greq_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;

  const cleanEmail = String(params.contactEmail || "").trim().slice(0, 200);
  const reqRecord: GuestPaymentRequest = {
    id: requestId,
    submissionId,
    guestId: cleanGuestId,
    userId: cleanGuestId,
    userName: String(params.userName || "Guest Student").trim().slice(0, 100) || "Guest Student",
    userEmail: cleanEmail,
    planId,
    billingCycle,
    durationDays,
    amountInr,
    couponCode,
    utrNumber: cleanUtr,
    paymentDate,
    screenshotUrl,
    status: "pending",
    adminReason: "",
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.requests.unshift(reqRecord);
  if (!isPromoZero) {
    store.utrIndex[cleanUtr] = requestId;
  }
  writeStore(store);
  return reqRecord;
}

export function listGuestPaymentRequests(guestId: string): GuestPaymentRequest[] {
  const cleanId = normalizeGuestId(guestId);
  if (!cleanId) return [];
  const store = readStore();
  return store.requests.filter((r) => r.guestId === cleanId || r.userId === cleanId);
}

export function listAllGuestPaymentRequestsAdmin(): GuestPaymentRequest[] {
  const store = readStore();
  return [...store.requests].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function performAdminGuestPaymentAction(params: {
  requestId: string;
  action: "under_review" | "approved" | "rejected" | "cancelled" | "revoked";
  adminEmail: string;
  reason?: string;
}): GuestPaymentRequest {
  const store = readStore();
  const idx = store.requests.findIndex((r) => r.id === params.requestId);
  if (idx < 0) {
    throw new Error("Guest payment request not found.");
  }

  const req = store.requests[idx];
  const nowIso = new Date().toISOString();
  const safeReason = String(params.reason || "").trim().slice(0, 400);

  if (params.action === "approved") {
    const expiresAt = new Date(Date.now() + (req.durationDays || 30) * 24 * 60 * 60 * 1000).toISOString();
    req.status = "approved";
    req.adminReason =
      safeReason ||
      (req.amountInr === 0
        ? "Approved 100% OFF promo redemption."
        : "Verified against bank/UPI transaction record.");
    req.reviewedBy = params.adminEmail;
    req.reviewedAt = nowIso;
    req.activatedAt = nowIso;
    req.expiresAt = expiresAt;
    req.updatedAt = nowIso;

    const subEntry: GuestSubscriptionEntry = {
      guestId: req.guestId,
      plan: req.planId,
      billingCycle: req.billingCycle,
      status: "active",
      paymentStatus: req.amountInr === 0 ? "admin_granted" : "paid",
      paymentProvider: req.amountInr === 0 ? "promo_100" : "manual_upi",
      paymentReference: `${req.utrNumber} (${req.submissionId})`,
      amountPaidInr: req.amountInr,
      couponCode: req.couponCode || undefined,
      startsAt: nowIso,
      expiresAt,
      updatedAt: nowIso,
      boundToUid: req.boundToUid,
      boundToEmail: req.boundToEmail,
    };
    store.subscriptions[req.guestId] = subEntry;

    // If the guest already bound their account before admin approval, activate directly on their Google UID too!
    if (req.boundToUid) {
      store.boundUserEntitlements[req.boundToUid] = {
        uid: req.boundToUid,
        email: req.boundToEmail || req.userEmail,
        fromGuestId: req.guestId,
        plan: req.planId,
        billingCycle: req.billingCycle,
        status: "active",
        paymentReference: subEntry.paymentReference,
        amountPaidInr: req.amountInr,
        startsAt: nowIso,
        expiresAt,
        boundAt: req.boundAt || nowIso,
      };
    }
  } else if (params.action === "under_review") {
    req.status = "under_review";
    req.adminReason = safeReason || "Payment is under manual UPI/Bank verification.";
    req.reviewedBy = params.adminEmail;
    req.reviewedAt = nowIso;
    req.updatedAt = nowIso;
  } else {
    if (!safeReason && params.action !== "cancelled") {
      throw new Error("Please enter a reason before rejecting or revoking this request.");
    }
    req.status = params.action;
    req.adminReason = safeReason || `Marked ${params.action} by admin.`;
    req.reviewedBy = params.adminEmail;
    req.reviewedAt = nowIso;
    req.updatedAt = nowIso;

    if (params.action === "cancelled" || params.action === "revoked") {
      const sub = store.subscriptions[req.guestId];
      if (sub && sub.paymentReference.includes(req.submissionId)) {
        sub.status = params.action;
        sub.updatedAt = nowIso;
      }
      if (req.boundToUid) {
        const bound = store.boundUserEntitlements[req.boundToUid];
        if (bound && bound.paymentReference.includes(req.submissionId)) {
          bound.status = params.action;
        }
      }
    }
  }

  store.requests[idx] = req;
  writeStore(store);
  return req;
}

export function bindGuestAccountToGoogleUser(params: {
  guestId: string;
  uid: string;
  email: string;
  displayName?: string;
}): GuestBindingRecord {
  const cleanGuestId = normalizeGuestId(params.guestId);
  if (!cleanGuestId) {
    throw new Error("Invalid Guest ID.");
  }
  const cleanUid = String(params.uid || "").trim();
  const cleanEmail = String(params.email || "").trim().toLowerCase();
  if (!cleanUid || !cleanEmail) {
    throw new Error("Verified Google account credentials are required.");
  }

  const store = readStore();
  const existing = store.bindings[cleanGuestId];
  if (existing && existing.uid !== cleanUid) {
    throw new Error(`This Guest ID is already bound to another Google account (${existing.email}).`);
  }

  const nowIso = new Date().toISOString();
  let transferredRequestsCount = 0;
  let transferredPlan: GuestPaidPlanId | undefined;

  for (const r of store.requests) {
    if (r.guestId === cleanGuestId) {
      r.userId = cleanUid;
      r.userEmail = cleanEmail;
      r.boundToUid = cleanUid;
      r.boundToEmail = cleanEmail;
      r.boundAt = nowIso;
      r.updatedAt = nowIso;
      transferredRequestsCount += 1;
    }
  }

  const guestSub = store.subscriptions[cleanGuestId];
  if (guestSub) {
    guestSub.boundToUid = cleanUid;
    guestSub.boundToEmail = cleanEmail;
    guestSub.updatedAt = nowIso;

    const expMs = Date.parse(guestSub.expiresAt);
    if (guestSub.status === "active" && Number.isFinite(expMs) && expMs > Date.now()) {
      const existingBound = store.boundUserEntitlements[cleanUid];
      const rank = (p: string) => (p === "pro" ? 2 : p === "plus" ? 1 : 0);
      const shouldReplace =
        !existingBound ||
        existingBound.status !== "active" ||
        rank(guestSub.plan) >= rank(existingBound.plan) ||
        Date.parse(guestSub.expiresAt) > Date.parse(existingBound.expiresAt);

      if (shouldReplace) {
        store.boundUserEntitlements[cleanUid] = {
          uid: cleanUid,
          email: cleanEmail,
          fromGuestId: cleanGuestId,
          plan: guestSub.plan,
          billingCycle: guestSub.billingCycle,
          status: "active",
          paymentReference: guestSub.paymentReference,
          amountPaidInr: guestSub.amountPaidInr,
          startsAt: guestSub.startsAt,
          expiresAt: guestSub.expiresAt,
          boundAt: nowIso,
        };
      }
      transferredPlan = guestSub.plan;
    }
  }

  const record: GuestBindingRecord = {
    guestId: cleanGuestId,
    uid: cleanUid,
    email: cleanEmail,
    displayName: params.displayName?.trim().slice(0, 100),
    transferredPlan,
    transferredRequestsCount,
    boundAt: existing?.boundAt || nowIso,
  };
  store.bindings[cleanGuestId] = record;
  writeStore(store);
  return record;
}
