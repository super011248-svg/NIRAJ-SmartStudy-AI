import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type { Request } from "express";
import {
  ALL_PLAN_IDS,
  type CreditActionKey,
  DEFAULT_MEMBERSHIP_PLANS,
  getMonthCycleKey,
  isSubscriptionActive,
  type MembershipPlanConfig,
  type MembershipPlanId,
  mergePlanWithDefaults,
  type PlanFeatureKey,
  resolveEffectivePlan,
  type UserSubscriptionRecord,
} from "../src/lib/membershipConfig.ts";
import { leaderboardRewardsEngine } from "./leaderboardRewardsEngine.ts";
import type { UserEffectiveMembershipSummary } from "../src/lib/leaderboardRewardsTypes.ts";
import { getActiveBoundUserEntitlement, getActiveGuestSubscription } from "./guestAccountService.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(process.cwd(), ".data");
const CREDIT_LEDGER_FILE = path.resolve(DATA_DIR, "credit-ledger.json");

function ensureSafePath(target: string): string {
  const resolved = path.resolve(target);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error("Path traversal blocked.");
  }
  return resolved;
}

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  apiKey?: string;
}

let cachedFbConfig: FirebaseAppletConfig | null = null;

function loadFirebaseConfig(): FirebaseAppletConfig {
  if (cachedFbConfig) return cachedFbConfig;
  try {
    const cfgPath = path.resolve(__dirname, "..", "firebase-applet-config.json");
    cachedFbConfig = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as FirebaseAppletConfig;
    return cachedFbConfig;
  } catch {
    return {};
  }
}

// --- Firestore REST Value Decoder ---
function decodeFirestoreValue(val: any): any {
  if (!val || typeof val !== "object") return undefined;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("timestampValue" in val) return val.timestampValue;
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    const arr = val.arrayValue?.values;
    return Array.isArray(arr) ? arr.map(decodeFirestoreValue) : [];
  }
  if ("mapValue" in val) {
    const fields = val.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreFields(fields: Record<string, any> | undefined): Record<string, any> {
  const out: Record<string, any> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

// --- Plans Cache (from Firestore /subscriptionPlans) ---
const PLANS_TTL_MS = 15_000;
let cachedPlans: Record<MembershipPlanId, MembershipPlanConfig> = {
  guest: { ...DEFAULT_MEMBERSHIP_PLANS.guest },
  free: { ...DEFAULT_MEMBERSHIP_PLANS.free },
  plus: { ...DEFAULT_MEMBERSHIP_PLANS.plus },
  pro: { ...DEFAULT_MEMBERSHIP_PLANS.pro },
};
let plansExpiresAt = 0;

export function invalidateSubscriptionCache(): void {
  plansExpiresAt = 0;
  subCache.clear();
}

export async function getServerMembershipPlans(): Promise<
  Record<MembershipPlanId, MembershipPlanConfig>
> {
  if (Date.now() < plansExpiresAt) {
    return cachedPlans;
  }
  const cfg = loadFirebaseConfig();
  if (!cfg.projectId || !cfg.firestoreDatabaseId) {
    return cachedPlans;
  }

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents:runQuery${
    cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : ""
  }`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "subscriptionPlans" }],
          where: {
            fieldFilter: {
              field: { fieldPath: "public" },
              op: "EQUAL",
              value: { booleanValue: true },
            },
          },
          limit: 10,
        },
      }),
      signal: controller.signal,
    });
    if (resp.ok) {
      const rows = (await resp.json()) as Array<{
        document?: { name?: string; fields?: Record<string, any> };
      }>;
      const next: Record<MembershipPlanId, MembershipPlanConfig> = {
        guest: { ...DEFAULT_MEMBERSHIP_PLANS.guest },
        free: { ...DEFAULT_MEMBERSHIP_PLANS.free },
        plus: { ...DEFAULT_MEMBERSHIP_PLANS.plus },
        pro: { ...DEFAULT_MEMBERSHIP_PLANS.pro },
      };
      for (const row of Array.isArray(rows) ? rows : []) {
        const doc = row?.document;
        if (!doc?.name || !doc.fields) continue;
        const planId = String(doc.name).split("/").pop() as MembershipPlanId;
        if (ALL_PLAN_IDS.includes(planId)) {
          next[planId] = mergePlanWithDefaults(planId, decodeFirestoreFields(doc.fields));
        }
      }
      cachedPlans = next;
      plansExpiresAt = Date.now() + PLANS_TTL_MS;
    }
  } catch {
    // Keep last valid plans
  } finally {
    clearTimeout(timer);
  }
  return cachedPlans;
}

// --- Real Firebase ID Token Verification (Zero LocalStorage Trust) ---
export interface VerifiedIdentity {
  accountType: "google" | "guest";
  isAuthenticated: boolean;
  uid?: string;
  actorId: string;
  email?: string;
  emailVerified?: boolean;
  idToken?: string;
}

export const DEVELOPER_OWNER_EMAIL = "nirajkannaujiya920@gmail.com";
export const VERIFIED_DEVELOPER_EMAILS = new Set<string>([
  "nirajkannaujiya920@gmail.com",
  "mahaveerprasad9125425127@gmail.com",
]);

export function isVerifiedDeveloperEmail(
  email?: string,
  emailVerified?: boolean
): boolean {
  return (
    Boolean(emailVerified) &&
    VERIFIED_DEVELOPER_EMAILS.has(String(email || "").trim().toLowerCase())
  );
}

const tokenCache = new Map<
  string,
  { uid: string; email?: string; emailVerified: boolean; expiresAt: number }
>();

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email?: string; emailVerified: boolean } | null> {
  const hash = crypto.createHash("sha256").update(idToken).digest("hex");
  const cached = tokenCache.get(hash);
  if (cached && Date.now() < cached.expiresAt) {
    return { uid: cached.uid, email: cached.email, emailVerified: cached.emailVerified };
  }

  const cfg = loadFirebaseConfig();
  if (!cfg.apiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        cfg.apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        signal: controller.signal,
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const u = data?.users?.[0];
    if (!u?.localId) return null;
    const emailVerified = Boolean(u.emailVerified);
    tokenCache.set(hash, {
      uid: u.localId,
      email: u.email,
      emailVerified,
      expiresAt: Date.now() + 120_000,
    });
    if (tokenCache.size > 500) {
      const first = tokenCache.keys().next().value;
      if (first) tokenCache.delete(first);
    }
    return { uid: u.localId, email: u.email, emailVerified };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveRequestIdentity(req: Request): Promise<VerifiedIdentity> {
  const authHeader = String(req.headers.authorization || "");
  const queryToken = typeof req.query?.token === "string" ? req.query.token.trim() : "";
  const candidateToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : queryToken;

  if (candidateToken.length > 20 && candidateToken.length < 4096) {
    const verified = await verifyFirebaseIdToken(candidateToken);
    if (verified) {
      return {
        accountType: "google",
        isAuthenticated: true,
        uid: verified.uid,
        actorId: verified.uid,
        email: verified.email,
        emailVerified: verified.emailVerified,
        idToken: candidateToken,
      };
    }
  }

  const guestHeader = String(req.headers["x-guest-id"] || "").trim();
  if (/^guest_[a-zA-Z0-9_-]{6,64}$/.test(guestHeader)) {
    return { accountType: "guest", isAuthenticated: false, actorId: guestHeader };
  }

  const ip =
    (typeof req.headers["x-forwarded-for"] === "string"
      ? req.headers["x-forwarded-for"].split(",")[0].trim()
      : req.socket.remoteAddress) || "anonymous";
  const anonHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
  return { accountType: "guest", isAuthenticated: false, actorId: `guest_ip_${anonHash}` };
}

// --- Verified User Subscription Lookup ---
const subCache = new Map<string, { record: UserSubscriptionRecord | null; expiresAt: number }>();

async function fetchUserSubscriptionFromFirestore(
  uid: string,
  idToken: string
): Promise<UserSubscriptionRecord | null> {
  const cached = subCache.get(uid);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.record;
  }
  const cfg = loadFirebaseConfig();
  if (!cfg.projectId || !cfg.firestoreDatabaseId) return null;

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(
    cfg.firestoreDatabaseId
  )}/documents/userSubscriptions/${encodeURIComponent(uid)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: controller.signal,
    });
    if (resp.status === 404) {
      subCache.set(uid, { record: null, expiresAt: Date.now() + 15_000 });
      return null;
    }
    if (!resp.ok) return cached?.record ?? null;
    const doc = (await resp.json()) as { fields?: Record<string, any> };
    const decoded = decodeFirestoreFields(doc.fields) as Partial<UserSubscriptionRecord>;
    const record: UserSubscriptionRecord = {
      userId: decoded.userId || uid,
      email: decoded.email,
      plan: decoded.plan === "plus" || decoded.plan === "pro" ? decoded.plan : "free",
      billingCycle:
        decoded.billingCycle === "weekly" ||
        decoded.billingCycle === "monthly" ||
        decoded.billingCycle === "yearly"
          ? decoded.billingCycle
          : "none",
      status: decoded.status || "active",
      paymentStatus: decoded.paymentStatus || "unpaid",
      paymentProvider: decoded.paymentProvider,
      paymentReference: decoded.paymentReference,
      amountPaidInr: typeof decoded.amountPaidInr === "number" ? decoded.amountPaidInr : undefined,
      couponCode: decoded.couponCode,
      startsAt: decoded.startsAt,
      expiresAt: decoded.expiresAt,
    };
    subCache.set(uid, { record, expiresAt: Date.now() + 15_000 });
    return record;
  } catch {
    return cached?.record ?? null;
  } finally {
    clearTimeout(timer);
  }
}

// --- Server-Side AI Credit Ledger (Tamper-Proof, Survives LocalStorage Clears) ---
interface LedgerEntry {
  dateKey: string;
  cycleMonth: string;
  dailyUsed: number;
  monthlyUsed: number;
  dailyScanUsed: number;
  dailyQuizUsed: number;
  dailyPdfUsed: number;
  dailyDiagramUsed?: number;
  daily3dDiagramUsed?: number;
  bonusCreditsToday?: number;
  bonusMonthlyCredits?: number;
  bonusScanToday?: number;
  bonusQuizToday?: number;
  bonusPdfToday?: number;
  bonusDiagramToday?: number;
}

let creditLedger: Map<string, LedgerEntry> | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function loadLedger(): Map<string, LedgerEntry> {
  if (creditLedger) return creditLedger;
  creditLedger = new Map<string, LedgerEntry>();
  try {
    const safe = ensureSafePath(CREDIT_LEDGER_FILE);
    if (fs.existsSync(safe)) {
      const parsed = JSON.parse(fs.readFileSync(safe, "utf8"));
      if (parsed && typeof parsed === "object") {
        for (const [k, v] of Object.entries(parsed)) {
          if (v && typeof v === "object") {
            creditLedger.set(k, v as LedgerEntry);
          }
        }
      }
    }
  } catch {
    // start fresh
  }
  return creditLedger;
}

function scheduleLedgerFlush(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
      }
      const safe = ensureSafePath(CREDIT_LEDGER_FILE);
      const obj: Record<string, LedgerEntry> = {};
      for (const [k, v] of loadLedger().entries()) {
        obj[k] = v;
      }
      fs.writeFileSync(safe, JSON.stringify(obj), { mode: 0o600 });
    } catch {
      // non-fatal
    }
  }, 800);
}

function getNormalizedLedgerEntry(actorId: string): LedgerEntry {
  const ledger = loadLedger();
  const today = getTodayKey();
  const month = getMonthCycleKey();
  const existing = ledger.get(actorId);
  if (!existing) {
    const fresh: LedgerEntry = {
      dateKey: today,
      cycleMonth: month,
      dailyUsed: 0,
      monthlyUsed: 0,
      dailyScanUsed: 0,
      dailyQuizUsed: 0,
      dailyPdfUsed: 0,
      dailyDiagramUsed: 0,
      daily3dDiagramUsed: 0,
    };
    ledger.set(actorId, fresh);
    return fresh;
  }
  const sameDay = existing.dateKey === today;
  const sameMonth = existing.cycleMonth === month;
  const normalized: LedgerEntry = {
    dateKey: today,
    cycleMonth: month,
    dailyUsed: sameDay ? existing.dailyUsed : 0,
    monthlyUsed: sameMonth ? existing.monthlyUsed : 0,
    dailyScanUsed: sameDay ? existing.dailyScanUsed : 0,
    dailyQuizUsed: sameDay ? existing.dailyQuizUsed : 0,
    dailyPdfUsed: sameDay ? existing.dailyPdfUsed : 0,
    dailyDiagramUsed: sameDay ? Number(existing.dailyDiagramUsed) || 0 : 0,
    daily3dDiagramUsed: sameDay ? Number(existing.daily3dDiagramUsed) || 0 : 0,
    bonusCreditsToday: sameDay ? Number(existing.bonusCreditsToday) || 0 : 0,
    bonusMonthlyCredits: sameMonth ? Number(existing.bonusMonthlyCredits) || 0 : 0,
    bonusScanToday: sameDay ? Number(existing.bonusScanToday) || 0 : 0,
    bonusQuizToday: sameDay ? Number(existing.bonusQuizToday) || 0 : 0,
    bonusPdfToday: sameDay ? Number(existing.bonusPdfToday) || 0 : 0,
    bonusDiagramToday: sameDay ? Number(existing.bonusDiagramToday) || 0 : 0,
  };
  ledger.set(actorId, normalized);
  return normalized;
}

export interface ServerCreditSnapshot {
  planId: MembershipPlanId;
  planName: string;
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
  dateKey: string;
  cycleMonth: string;
}

export async function getServerSubscriptionStatus(req: Request): Promise<{
  identity: VerifiedIdentity;
  planId: MembershipPlanId;
  planConfig: MembershipPlanConfig;
  subscription: UserSubscriptionRecord | null;
  credits: ServerCreditSnapshot;
  plans: Record<MembershipPlanId, MembershipPlanConfig>;
  entitlementSummary: UserEffectiveMembershipSummary | null;
}> {
  const [identity, plans] = await Promise.all([
    resolveRequestIdentity(req),
    getServerMembershipPlans(),
  ]);

  let subscription: UserSubscriptionRecord | null = null;
  if (identity.accountType === "google" && identity.idToken) {
    subscription = await fetchUserSubscriptionFromFirestore(identity.actorId, identity.idToken);
  }

  const basePlanId = resolveEffectivePlan(identity.accountType === "google", subscription);
  let planId: MembershipPlanId = basePlanId;
  let entitlementSummary: UserEffectiveMembershipSummary | null = null;

  if (identity.accountType === "google" && identity.uid) {
    const isPaidActive =
      Boolean(subscription) &&
      (subscription?.plan === "plus" || subscription?.plan === "pro") &&
      isSubscriptionActive(subscription);

    // Mirror verified Firestore paid subscription into separate backend Paid Membership ledger
    // (never overwrites distinct purchases or other tiers; never modified by leaderboard rewards)
    if (
      subscription &&
      (subscription.plan === "plus" || subscription.plan === "pro") &&
      subscription.paymentStatus === "paid" &&
      subscription.expiresAt
    ) {
      leaderboardRewardsEngine.syncVerifiedPaidSubscription({
        userId: identity.uid,
        userEmail: identity.email || subscription.email,
        membershipType: subscription.plan,
        billingCycle:
          subscription.billingCycle === "weekly" ||
          subscription.billingCycle === "monthly" ||
          subscription.billingCycle === "yearly"
            ? subscription.billingCycle
            : "custom",
        referenceId:
          subscription.paymentReference ||
          `FIRESTORE:${subscription.plan.toUpperCase()}:${(subscription.startsAt || "").slice(0, 10)}`,
        amountPaidInr: subscription.amountPaidInr,
        paymentProvider: subscription.paymentProvider,
        activatedAt: subscription.startsAt,
        expiresAt: subscription.expiresAt,
        status: isPaidActive ? "active" : "expired",
        verifiedVia: "firestore_subscription",
        actorLabel: "verified_firestore_token",
      });
    }

    entitlementSummary = leaderboardRewardsEngine.computeEffectiveMembership(identity.uid, {
      plan: subscription?.plan === "pro" || subscription?.plan === "plus" ? subscription.plan : "free",
      status: subscription?.status || "none",
      paymentStatus: subscription?.paymentStatus || "unpaid",
      billingCycle: subscription?.billingCycle,
      startsAt: subscription?.startsAt,
      expiresAt: subscription?.expiresAt,
      referenceId: subscription?.paymentReference,
      isPaidActive,
    });

    // Strict server-side effective membership resolution: PRO > PLUS > FREE
    if (entitlementSummary.effectivePlan === "pro") {
      planId = "pro";
    } else if (entitlementSummary.effectivePlan === "plus") {
      planId = "plus";
    } else {
      planId = "free";
    }

    // Check if this Google account previously bound a paid Guest ID with an active Plus/Pro plan
    const bound = getActiveBoundUserEntitlement(identity.uid);
    if (bound) {
      const rank = (p: string) => (p === "pro" ? 2 : p === "plus" ? 1 : 0);
      if (rank(bound.plan) > rank(planId)) {
        planId = bound.plan;
        subscription = {
          userId: identity.uid,
          email: identity.email || bound.email,
          plan: bound.plan,
          billingCycle: bound.billingCycle,
          status: "active",
          paymentStatus: "paid",
          paymentProvider: "manual_upi",
          paymentReference: bound.paymentReference,
          amountPaidInr: bound.amountPaidInr,
          startsAt: bound.startsAt,
          expiresAt: bound.expiresAt,
        } as UserSubscriptionRecord;
      }
    }
  } else if (identity.accountType === "guest") {
    const activeGuestSub = getActiveGuestSubscription(identity.actorId);
    if (activeGuestSub) {
      planId = activeGuestSub.plan;
      subscription = {
        userId: activeGuestSub.guestId,
        email: "",
        plan: activeGuestSub.plan,
        billingCycle: activeGuestSub.billingCycle,
        status: "active",
        paymentStatus: activeGuestSub.paymentStatus,
        paymentProvider: activeGuestSub.paymentProvider,
        paymentReference: activeGuestSub.paymentReference,
        amountPaidInr: activeGuestSub.amountPaidInr,
        couponCode: activeGuestSub.couponCode,
        startsAt: activeGuestSub.startsAt,
        expiresAt: activeGuestSub.expiresAt,
      } as UserSubscriptionRecord;
    }
  }

  const planConfig = plans[planId] || DEFAULT_MEMBERSHIP_PLANS[planId];
  const entry = getNormalizedLedgerEntry(identity.actorId);

  const effectiveDailyLimit = planConfig.dailyCredits + (Number(entry.bonusCreditsToday) || 0);
  const effectiveMonthlyLimit = planConfig.monthlyCredits + (Number(entry.bonusMonthlyCredits) || 0);
  const effectiveScanLimit = planConfig.dailyScanLimit + (Number(entry.bonusScanToday) || 0);
  const effectiveQuizLimit = planConfig.dailyQuizLimit + (Number(entry.bonusQuizToday) || 0);
  const effectivePdfLimit = planConfig.dailyPdfLimit + (Number(entry.bonusPdfToday) || 0);
  const baseDiagramLimit = Number(
    planConfig.dailyDiagramLimit ?? DEFAULT_MEMBERSHIP_PLANS[planId].dailyDiagramLimit ?? 1
  );
  const effectiveDiagramLimit = baseDiagramLimit + (Number(entry.bonusDiagramToday) || 0);

  const credits: ServerCreditSnapshot = {
    planId,
    planName: planConfig.name,
    dailyLimit: effectiveDailyLimit,
    dailyUsed: entry.dailyUsed,
    dailyRemaining: Math.max(0, effectiveDailyLimit - entry.dailyUsed),
    monthlyLimit: effectiveMonthlyLimit,
    monthlyUsed: entry.monthlyUsed,
    monthlyRemaining: Math.max(0, effectiveMonthlyLimit - entry.monthlyUsed),
    dailyScanUsed: entry.dailyScanUsed,
    dailyScanLimit: effectiveScanLimit,
    dailyQuizUsed: entry.dailyQuizUsed,
    dailyQuizLimit: effectiveQuizLimit,
    dailyPdfUsed: entry.dailyPdfUsed,
    dailyPdfLimit: effectivePdfLimit,
    dailyDiagramUsed: Number(entry.dailyDiagramUsed) || 0,
    dailyDiagramLimit: effectiveDiagramLimit,
    daily3dDiagramUsed: Number(entry.daily3dDiagramUsed) || 0,
    daily3dDiagramLimit: Number(planConfig.daily3dDiagramLimit ?? DEFAULT_MEMBERSHIP_PLANS[planId].daily3dDiagramLimit ?? 0),
    dateKey: entry.dateKey,
    cycleMonth: entry.cycleMonth,
  };

  return { identity, planId, planConfig, subscription, credits, plans, entitlementSummary };
}

export async function enforceServerPlanAndCredits(
  req: Request,
  options: {
    action: CreditActionKey;
    requiredFeature?: PlanFeatureKey;
    isScan?: boolean;
    isQuiz?: boolean;
    isDiagram?: boolean;
    isHandwrittenDiagram?: boolean;
    is3dDiagram?: boolean;
    requestedQuizCount?: number;
  }
): Promise<
  | { allowed: true; identity: VerifiedIdentity; planId: MembershipPlanId; planConfig: MembershipPlanConfig; credits: ServerCreditSnapshot; cost: number }
  | { allowed: false; status: number; code: string; error: string; planId: MembershipPlanId; credits: ServerCreditSnapshot }
> {
  const state = await getServerSubscriptionStatus(req);
  const { identity, planId, planConfig } = state;
  const entry = getNormalizedLedgerEntry(identity.actorId);

  if (options.requiredFeature && !planConfig.features[options.requiredFeature]) {
    return {
      allowed: false,
      status: 403,
      code: "FEATURE_LOCKED",
      error: `This feature requires a higher membership plan than ${planConfig.name}. Upgrade to Plus or Pro in Plans & Upgrade.`,
      planId,
      credits: state.credits,
    };
  }

  const effectiveScanLimit = state.credits.dailyScanLimit;
  if (options.isScan && effectiveScanLimit > 0 && entry.dailyScanUsed >= effectiveScanLimit) {
    return {
      allowed: false,
      status: 429,
      code: "SCAN_LIMIT_REACHED",
      error: `Daily Scan & Solve limit (${effectiveScanLimit}/${effectiveScanLimit}) reached on ${planConfig.name} plan. Watch a Gift Ad or upgrade for more scans.`,
      planId,
      credits: state.credits,
    };
  }

  const effectiveQuizLimit = state.credits.dailyQuizLimit;
  if (options.isQuiz && effectiveQuizLimit > 0 && entry.dailyQuizUsed >= effectiveQuizLimit) {
    return {
      allowed: false,
      status: 429,
      code: "QUIZ_LIMIT_REACHED",
      error: `Daily Quiz limit (${effectiveQuizLimit}/${effectiveQuizLimit}) reached on ${planConfig.name} plan. Watch a Gift Ad or upgrade for more quizzes.`,
      planId,
      credits: state.credits,
    };
  }

  if (
    typeof options.requestedQuizCount === "number" &&
    options.requestedQuizCount > planConfig.maxQuizQuestions
  ) {
    return {
      allowed: false,
      status: 403,
      code: "QUIZ_SIZE_LOCKED",
      error: `${options.requestedQuizCount}-question quizzes require Plus or Pro membership (current ${planConfig.name} max: ${planConfig.maxQuizQuestions} questions).`,
      planId,
      credits: state.credits,
    };
  }

  if (options.is3dDiagram) {
    if ((planId !== "plus" && planId !== "pro") || !planConfig.features.diagram3d) {
      return {
        allowed: false,
        status: 403,
        code: "DIAGRAM_3D_LOCKED",
        error: "Realistic 3D Study Models & 2D-to-3D Conversion are available on Plus (5/day) and Pro (10/day) Memberships. Upgrade in Plans & Upgrade to unlock.",
        planId,
        credits: state.credits,
      };
    }
    const max3d = Number(planConfig.daily3dDiagramLimit ?? DEFAULT_MEMBERSHIP_PLANS[planId].daily3dDiagramLimit ?? 0);
    const used3d = Number(entry.daily3dDiagramUsed) || 0;
    if (max3d <= 0 || used3d >= max3d) {
      return {
        allowed: false,
        status: 429,
        code: "DIAGRAM_3D_LIMIT_REACHED",
        error: `Daily Realistic 3D Diagram limit (${max3d}/${max3d}) reached on ${planConfig.name} plan.${planId === "plus" ? " Upgrade to Pro for 10 3D models/day." : ""}`,
        planId,
        credits: state.credits,
      };
    }
  } else if (options.isDiagram) {
    if (options.isHandwrittenDiagram && planId !== "plus" && planId !== "pro") {
      return {
        allowed: false,
        status: 403,
        code: "DIAGRAM_HANDWRITTEN_LOCKED",
        error: "Handwritten Notebook Study Diagrams are strictly available on Plus and Pro Memberships. Upgrade to Plus or Pro in Plans & Upgrade to unlock.",
        planId,
        credits: state.credits,
      };
    }
    const maxDiag = state.credits.dailyDiagramLimit;
    const usedDiag = Number(entry.dailyDiagramUsed) || 0;
    if (maxDiag <= 0 || usedDiag >= maxDiag) {
      return {
        allowed: false,
        status: 429,
        code: "DIAGRAM_LIMIT_REACHED",
        error: `Daily NIRAJ Study Diagram limit (${maxDiag}/${maxDiag}) reached on ${planConfig.name} plan. Watch a Gift Ad or upgrade to Plus/Pro.`,
        planId,
        credits: state.credits,
      };
    }
  }

  const cost = Math.max(0, Number(planConfig.creditCosts?.[options.action] ?? 1));
  const effectiveDailyLimit = state.credits.dailyLimit;
  const effectiveMonthlyLimit = state.credits.monthlyLimit;
  if (entry.dailyUsed + cost > effectiveDailyLimit) {
    return {
      allowed: false,
      status: 429,
      code: "DAILY_CREDITS_EXHAUSTED",
      error: `Daily AI Credits exhausted (${entry.dailyUsed}/${effectiveDailyLimit} used on ${planConfig.name} plan). Tap the Gift button to watch an Ad and unlock more credits, or upgrade to Plus/Pro.`,
      planId,
      credits: state.credits,
    };
  }
  if (entry.monthlyUsed + cost > effectiveMonthlyLimit) {
    return {
      allowed: false,
      status: 429,
      code: "MONTHLY_CREDITS_EXHAUSTED",
      error: `Monthly AI Credits exhausted (${entry.monthlyUsed}/${effectiveMonthlyLimit} used on ${planConfig.name} plan). Tap the Gift button to watch an Ad or upgrade to Plus/Pro.`,
      planId,
      credits: state.credits,
    };
  }

  // Deduct atomically on server ledger
  entry.dailyUsed += cost;
  entry.monthlyUsed += cost;
  if (options.isScan) entry.dailyScanUsed += 1;
  if (options.isQuiz) entry.dailyQuizUsed += 1;
  if (options.is3dDiagram) {
    entry.daily3dDiagramUsed = (Number(entry.daily3dDiagramUsed) || 0) + 1;
  } else if (options.isDiagram) {
    entry.dailyDiagramUsed = (Number(entry.dailyDiagramUsed) || 0) + 1;
  }
  loadLedger().set(identity.actorId, entry);
  scheduleLedgerFlush();

  const updatedCredits: ServerCreditSnapshot = {
    ...state.credits,
    dailyUsed: entry.dailyUsed,
    dailyRemaining: Math.max(0, effectiveDailyLimit - entry.dailyUsed),
    monthlyUsed: entry.monthlyUsed,
    monthlyRemaining: Math.max(0, effectiveMonthlyLimit - entry.monthlyUsed),
    dailyScanUsed: entry.dailyScanUsed,
    dailyQuizUsed: entry.dailyQuizUsed,
    dailyDiagramUsed: Number(entry.dailyDiagramUsed) || 0,
    daily3dDiagramUsed: Number(entry.daily3dDiagramUsed) || 0,
  };

  return { allowed: true, identity: state.identity, planId, planConfig, credits: updatedCredits, cost };
}

// --- Payment Gateway Status & Real Server-Side Verification (NO FAKE PAYMENT SUCCESS) ---
export function getPaymentGatewayStatus(): {
  configured: boolean;
  provider: "razorpay" | "stripe" | null;
  requiredEnvVars: string[];
  message: string;
} {
  const hasRazorpay = Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
  );
  if (hasRazorpay) {
    return {
      configured: true,
      provider: "razorpay",
      requiredEnvVars: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"],
      message: "Razorpay live payment gateway is configured on the server.",
    };
  }
  const hasStripe = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  if (hasStripe) {
    return {
      configured: true,
      provider: "stripe",
      requiredEnvVars: ["STRIPE_SECRET_KEY"],
      message: "Stripe payment gateway is configured on the server.",
    };
  }
  return {
    configured: false,
    provider: null,
    requiredEnvVars: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "STRIPE_SECRET_KEY"],
    message:
      "Live payment gateway is not configured yet. Add RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET (or STRIPE_SECRET_KEY) in Settings > Secrets to enable verified online checkout. Premium access is never activated without verified payment or Admin approval.",
  };
}

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const bufA = Buffer.from(expected, "utf8");
  const bufB = Buffer.from(signature, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getSubscriptionActiveFlag(sub: UserSubscriptionRecord | null): boolean {
  return isSubscriptionActive(sub);
}
