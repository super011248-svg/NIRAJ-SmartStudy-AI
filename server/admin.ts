import crypto from "crypto";
import fs from "fs";
import path from "path";
import type { Request, Response, NextFunction } from "express";

// --- Confined Server Data Storage ---
const DATA_DIR = path.resolve(process.cwd(), ".data");
const DIRECTORY_FILE = path.resolve(DATA_DIR, "admin-directory.json");
const CONFIG_FILE = path.resolve(DATA_DIR, "admin-config.json");

function ensureSafeFilePath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error("Invalid storage path outside data directory.");
  }
  return resolved;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

// --- Study Badges & Tier Computation (mirrors src/lib/studyBadges.ts & levelLimits.ts) ---
const STUDY_BADGE_LEVELS = [
  { level: 1, title: "Beginner Student", badgeName: "Bronze Shield Badge", requiredXp: 0 },
  { level: 2, title: "Curious Learner", badgeName: "Silver Wing Badge", requiredXp: 500 },
  { level: 3, title: "Active Reader", badgeName: "Gold Star Badge", requiredXp: 1200 },
  { level: 4, title: "Focused Scholar", badgeName: "Emerald Crest Badge", requiredXp: 2500 },
  { level: 5, title: "Quiz Challenger", badgeName: "Purple Crown Badge", requiredXp: 4500 },
  { level: 6, title: "Knowledge Seeker", badgeName: "Magenta Gem Badge", requiredXp: 7000 },
  { level: 7, title: "Smart Achiever", badgeName: "Royal Blue Medal Badge", requiredXp: 10500 },
  { level: 8, title: "Top Performer", badgeName: "Lime Champion Badge", requiredXp: 14500 },
  { level: 9, title: "Brilliant Mind", badgeName: "Diamond Halo Badge", requiredXp: 19000 },
  { level: 10, title: "Master Student", badgeName: "Golden Imperial Trophy Badge", requiredXp: 25000 },
] as const;

function computeBadgeInfo(studyXp: number) {
  const xp = Math.max(0, Math.floor(Number(studyXp) || 0));
  let currentIndex = 0;
  for (let i = STUDY_BADGE_LEVELS.length - 1; i >= 0; i--) {
    if (xp >= STUDY_BADGE_LEVELS[i].requiredXp) {
      currentIndex = i;
      break;
    }
  }
  const current = STUDY_BADGE_LEVELS[currentIndex];
  const next =
    currentIndex < STUDY_BADGE_LEVELS.length - 1 ? STUDY_BADGE_LEVELS[currentIndex + 1] : null;
  const xpToNextLevel = next ? Math.max(0, next.requiredXp - xp) : 0;
  const progressPercent = next
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((xp - current.requiredXp) / Math.max(1, next.requiredXp - current.requiredXp)) * 100
          )
        )
      )
    : 100;

  return {
    badgeLevel: current.level,
    badgeTitle: current.title,
    badgeName: current.badgeName,
    nextLevel: next ? next.level : null,
    nextLevelTitle: next ? next.title : null,
    nextLevelXp: next ? next.requiredXp : null,
    xpToNextLevel,
    badgeProgressPercent: progressPercent,
  };
}

export type StoredAccountType = "google" | "guest";
export type EffectivePlanTier = "guest" | "free" | "plus" | "pro";

function computePlanInfo(accountType: StoredAccountType, studyXp: number) {
  if (accountType === "guest") {
    return {
      tier: "guest" as EffectivePlanTier,
      planLabel: "Guest",
      planStatus: "Active · Guest Access",
      planDetail: "10 daily upgraded tool calls · Sign in with Google to unlock Free/Plus/Pro tiers",
      dailyLimit: 10,
      isUpgraded: false,
    };
  }
  if (studyXp >= 1500) {
    return {
      tier: "pro" as EffectivePlanTier,
      planLabel: "Pro",
      planStatus: "Upgraded · Pro Plan Active",
      planDetail: "Auto-unlocked at 1,500+ Study XP · 150 daily upgraded tool calls",
      dailyLimit: 150,
      isUpgraded: true,
    };
  }
  if (studyXp >= 500) {
    return {
      tier: "plus" as EffectivePlanTier,
      planLabel: "Plus",
      planStatus: "Upgraded · Plus Plan Active",
      planDetail: "Auto-unlocked at 500+ Study XP · 60 daily upgraded tool calls",
      dailyLimit: 60,
      isUpgraded: true,
    };
  }
  return {
    tier: "free" as EffectivePlanTier,
    planLabel: "Free",
    planStatus: "Active · Free Registered Plan",
    planDetail: "25 daily upgraded tool calls · Plus unlocks automatically at 500 XP",
    dailyLimit: 25,
    isUpgraded: false,
  };
}

// --- Admin Credentials & Session Management ---
// Default credentials configured per project spec; password stored ONLY as scrypt hash (never plaintext).
// Can be overridden via ADMIN_EMAIL / ADMIN_PASSWORD in Settings > Secrets, or updated inside Admin Panel.
const DEFAULT_ADMIN_EMAIL = "nirajsmartstudi.ai@gmail.com";
const DEFAULT_ADMIN_SALT = "niraj_admin_v1_90e3fade8cf74619";
const DEFAULT_ADMIN_HASH =
  "7102f5da28be52c145c20052972730d787545c80849ed92908f815fe77963a5a63a7fc6ab9db2a7eadf3799df7e84277575044604d1f58c95ea2f8de67ae1860";

interface StoredAdminConfig {
  email: string;
  passwordSalt: string;
  passwordHash: string;
  updatedAt: string;
}

const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString("hex");
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

let cachedAdminConfig: StoredAdminConfig | null = null;

function loadStoredAdminConfig(): StoredAdminConfig {
  if (cachedAdminConfig) return cachedAdminConfig;
  try {
    const safePath = ensureSafeFilePath(CONFIG_FILE);
    if (fs.existsSync(safePath)) {
      const parsed = JSON.parse(fs.readFileSync(safePath, "utf8"));
      if (
        typeof parsed?.email === "string" &&
        typeof parsed?.passwordSalt === "string" &&
        typeof parsed?.passwordHash === "string"
      ) {
        cachedAdminConfig = {
          email: parsed.email.trim().toLowerCase(),
          passwordSalt: parsed.passwordSalt,
          passwordHash: parsed.passwordHash,
          updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
        };
        return cachedAdminConfig;
      }
    }
  } catch (err) {
    console.warn("Could not read admin config file, using default:", (err as Error)?.message);
  }
  cachedAdminConfig = {
    email: DEFAULT_ADMIN_EMAIL,
    passwordSalt: DEFAULT_ADMIN_SALT,
    passwordHash: DEFAULT_ADMIN_HASH,
    updatedAt: new Date().toISOString(),
  };
  return cachedAdminConfig;
}

function saveStoredAdminConfig(config: StoredAdminConfig): void {
  ensureDataDir();
  const safePath = ensureSafeFilePath(CONFIG_FILE);
  fs.writeFileSync(safePath, JSON.stringify(config, null, 2), { mode: 0o600 });
  cachedAdminConfig = config;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isEnvOverrideActive(): boolean {
  return Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
}

const DEFAULT_ADMIN_EMAIL_ALIASES = new Set<string>([
  "nirajsmartstudi.ai@gmail.com",
  "nirajsmartstudy.ai@gmail.com",
  "nirajkannaujiya920@gmail.com",
  "mahaveerprasad9125425127@gmail.com",
]);

export function verifyAdminCredentials(emailInput: string, passwordInput: string): {
  valid: boolean;
  adminEmail: string;
  envManaged: boolean;
} {
  const normalizedEmail = emailInput.trim().toLowerCase();
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPassword = process.env.ADMIN_PASSWORD;

  if (envEmail && envPassword) {
    const emailMatch = safeEqualStrings(normalizedEmail, envEmail);
    const passMatch = safeEqualStrings(passwordInput, envPassword);
    return { valid: emailMatch && passMatch, adminEmail: envEmail, envManaged: true };
  }

  const stored = loadStoredAdminConfig();
  const emailMatch =
    safeEqualStrings(normalizedEmail, stored.email.toLowerCase()) ||
    DEFAULT_ADMIN_EMAIL_ALIASES.has(normalizedEmail);
  const computedHash = hashPassword(passwordInput, stored.passwordSalt);
  const hashMatch = safeEqualStrings(computedHash, stored.passwordHash);
  return {
    valid: emailMatch && hashMatch,
    adminEmail: emailMatch ? normalizedEmail : stored.email,
    envManaged: false,
  };
}

export function updateAdminCredentials(
  currentPassword: string,
  newEmail: string,
  newPassword?: string
): { ok: boolean; error?: string; email?: string } {
  if (isEnvOverrideActive()) {
    return {
      ok: false,
      error: "Admin credentials are managed via Settings > Secrets (ADMIN_EMAIL / ADMIN_PASSWORD).",
    };
  }
  const stored = loadStoredAdminConfig();
  const checkHash = hashPassword(currentPassword, stored.passwordSalt);
  if (!safeEqualStrings(checkHash, stored.passwordHash)) {
    return { ok: false, error: "Current password is incorrect." };
  }

  const trimmedEmail = newEmail.trim().toLowerCase();
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedEmail)) {
    return { ok: false, error: "Please enter a valid admin email address." };
  }

  let nextSalt = stored.passwordSalt;
  let nextHash = stored.passwordHash;
  if (typeof newPassword === "string" && newPassword.length > 0) {
    if (newPassword.length < 8 || newPassword.length > 128) {
      return { ok: false, error: "New password must be between 8 and 128 characters." };
    }
    nextSalt = crypto.randomBytes(16).toString("hex");
    nextHash = hashPassword(newPassword, nextSalt);
  }

  saveStoredAdminConfig({
    email: trimmedEmail,
    passwordSalt: nextSalt,
    passwordHash: nextHash,
    updatedAt: new Date().toISOString(),
  });
  return { ok: true, email: trimmedEmail };
}

interface AdminTokenPayload {
  role: "admin";
  email: string;
  iat: number;
  exp: number;
}

export function issueAdminToken(email: string): { token: string; expiresAt: number } {
  const now = Date.now();
  const exp = now + SESSION_TTL_MS;
  const payload: AdminTokenPayload = { role: "admin", email, iat: now, exp };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return { token: `${encoded}.${sig}`, expiresAt: exp };
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encoded)
    .digest("base64url");
  if (!safeEqualStrings(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as AdminTokenPayload;
    if (
      parsed?.role !== "admin" ||
      typeof parsed?.email !== "string" ||
      typeof parsed?.exp !== "number" ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface AdminAuthedRequest extends Request {
  adminSession?: AdminTokenPayload;
}

export function requireAdminAuth(
  req: AdminAuthedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Admin authentication required." });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: "Admin session expired or invalid. Please sign in again." });
    return;
  }
  req.adminSession = payload;
  next();
}

// --- Simple In-Memory Rate Limiter ---
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 12;

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    return { allowed: true };
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true };
}

export function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(ip: string): void {
  loginAttempts.delete(ip);
}

// --- User Directory Storage ---
export interface StoredUserRecord {
  id: string;
  accountType: StoredAccountType;
  displayName: string;
  email: string | null;
  photoURL: string | null;
  joinedAt: string;
  lastActiveAt: string;
  studyXp: number;
  dailyUsed: number;
  dailyUsageDate: string;
  quizzesCompleted: number;
  avgQuizAccuracy: number;
  streak: number;
  notesCount: number;
  dailyTimeDate?: string;
  dailyTimeSec?: number;
  weeklyTimeSec?: number;
  monthlyTimeSec?: number;
  blocked?: boolean;
  blockedReason?: string;
  deviceId?: string;
  deviceKey?: string;
  deviceLabel?: string;
  os?: string;
  browser?: string;
  region?: string;
  city?: string;
  country?: string;
  timezone?: string;
  trafficSource?: string;
  referrerHost?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  entryPath?: string;
}

export interface EnrichedAdminUser extends StoredUserRecord {
  daysUsingApp: number;
  badgeLevel: number;
  badgeTitle: string;
  badgeName: string;
  nextLevel: number | null;
  nextLevelTitle: string | null;
  nextLevelXp: number | null;
  xpToNextLevel: number;
  badgeProgressPercent: number;
  tier: EffectivePlanTier;
  planLabel: string;
  planStatus: string;
  planDetail: string;
  dailyLimit: number;
  isUpgraded: boolean;
  duplicateGuestCountOnDevice?: number;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{3,128}$/;
const VALID_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const VALID_DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

let userMap: Map<string, StoredUserRecord> | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function loadUserDirectory(): Map<string, StoredUserRecord> {
  if (userMap) return userMap;
  userMap = new Map<string, StoredUserRecord>();
  try {
    const safePath = ensureSafeFilePath(DIRECTORY_FILE);
    if (fs.existsSync(safePath)) {
      const parsed = JSON.parse(fs.readFileSync(safePath, "utf8"));
      if (Array.isArray(parsed?.users)) {
        for (const item of parsed.users) {
          if (item && typeof item.id === "string" && VALID_ID_REGEX.test(item.id)) {
            const rec = item as StoredUserRecord;
            if (rec.accountType === "guest" && rec.studyXp >= 25050 && (rec.quizzesCompleted || 0) < 25) {
              rec.studyXp = Math.max(0, rec.studyXp - 25050);
            }
            userMap.set(rec.id, rec);
          }
        }
      }
    }
  } catch (err) {
    console.warn("Could not read user directory, starting fresh:", (err as Error)?.message);
  }
  return userMap;
}

function scheduleDirectoryFlush(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    try {
      ensureDataDir();
      const safePath = ensureSafeFilePath(DIRECTORY_FILE);
      const map = loadUserDirectory();
      const payload = {
        updatedAt: new Date().toISOString(),
        users: Array.from(map.values()),
      };
      fs.writeFileSync(safePath, JSON.stringify(payload, null, 2), { mode: 0o600 });
    } catch (err) {
      console.warn("Failed to flush admin user directory:", (err as Error)?.message);
    }
  }, 500);
}

function clampInt(val: unknown, min: number, max: number, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(num)));
}

function sanitizeSafeUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return null;
  // Allow same-origin persistent profile avatar endpoints stored on server disk
  if (
    trimmed.startsWith("/api/profile/user-avatar/") ||
    trimmed.startsWith("/api/profile/guest-avatar/")
  ) {
    return /^\/api\/profile\/(user|guest)-avatar\/[a-zA-Z0-9_-]{3,128}(\?[a-zA-Z0-9=&_-]{0,80})?$/.test(
      trimmed
    )
      ? trimmed
      : null;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:" || u.protocol === "http:") {
      return u.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeIsoDate(raw: unknown, fallbackIso: string): string {
  if (typeof raw === "string" && raw.trim().length > 0 && raw.trim().length <= 64) {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed) && parsed > Date.parse("2020-01-01") && parsed <= Date.now() + 86_400_000) {
      return new Date(parsed).toISOString();
    }
  }
  if (typeof raw === "number" && Number.isFinite(raw) && raw > Date.parse("2020-01-01")) {
    return new Date(Math.min(raw, Date.now())).toISOString();
  }
  return fallbackIso;
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function upsertUserRecord(raw: Record<string, unknown>): StoredUserRecord | null {
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  if (!VALID_ID_REGEX.test(id)) return null;

  const accountType: StoredAccountType = raw.accountType === "google" ? "google" : "guest";
  const nowIso = new Date().toISOString();
  const todayKey = getTodayDateKey();
  const map = loadUserDirectory();
  const existing = map.get(id);

  // Prevent arbitrary memory growth beyond 5,000 tracked records
  if (!existing && map.size >= 5000) {
    return null;
  }

  const rawEmail = typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
  const validEmail =
    accountType === "google" && VALID_EMAIL_REGEX.test(rawEmail) && rawEmail.length <= 254
      ? rawEmail
      : existing?.email || null;

  const rawName = typeof raw.displayName === "string" ? raw.displayName.trim().slice(0, 100) : "";
  const displayName =
    rawName || existing?.displayName || (accountType === "guest" ? "Guest Student" : "Student");

  const photoURL = sanitizeSafeUrl(raw.photoURL) ?? existing?.photoURL ?? null;

  // Keep the earliest valid joining timestamp so daysUsingApp is always accurate
  const candidateJoinedAt = sanitizeIsoDate(raw.joinedAt, existing?.joinedAt || nowIso);
  let joinedAt = candidateJoinedAt;
  if (existing?.joinedAt) {
    const existingMs = Date.parse(existing.joinedAt);
    const candidateMs = Date.parse(candidateJoinedAt);
    if (Number.isFinite(existingMs) && Number.isFinite(candidateMs)) {
      joinedAt = existingMs <= candidateMs ? existing.joinedAt : candidateJoinedAt;
    } else {
      joinedAt = existing.joinedAt;
    }
  }

  const lastActiveAt = sanitizeIsoDate(raw.lastActiveAt, nowIso);
  const incomingDateKey =
    typeof raw.dailyUsageDate === "string" && VALID_DATE_KEY_REGEX.test(raw.dailyUsageDate)
      ? raw.dailyUsageDate
      : todayKey;

  const incomingTimeDateKey =
    typeof raw.dailyTimeDate === "string" && VALID_DATE_KEY_REGEX.test(raw.dailyTimeDate)
      ? raw.dailyTimeDate
      : todayKey;

  const incomingDailyTime =
    incomingTimeDateKey === todayKey
      ? clampInt(raw.dailyTimeSec, 0, 86_400, existing?.dailyTimeDate === todayKey ? existing?.dailyTimeSec ?? 0 : 0)
      : existing?.dailyTimeDate === todayKey
        ? existing?.dailyTimeSec ?? 0
        : 0;
  const incomingWeeklyTime = Math.max(
    incomingDailyTime,
    clampInt(raw.weeklyTimeSec, 0, 604_800, existing?.weeklyTimeSec ?? 0)
  );
  const incomingMonthlyTime = Math.max(
    incomingWeeklyTime,
    clampInt(raw.monthlyTimeSec, 0, 2_678_400, existing?.monthlyTimeSec ?? 0)
  );

  const incomingBlocked =
    typeof raw.blocked === "boolean" ? raw.blocked : existing?.blocked ?? false;
  const incomingBlockedReason =
    typeof raw.blockedReason === "string"
      ? raw.blockedReason.trim().slice(0, 300)
      : incomingBlocked
        ? existing?.blockedReason || ""
        : "";

  const resolvedAccountType = existing?.accountType === "google" ? "google" : accountType;
  const incomingQuizzes = clampInt(raw.quizzesCompleted, 0, 100_000, existing?.quizzesCompleted ?? 0);
  const sanitizeGuestXp = (xp: number): number => {
    const clean = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
    if (resolvedAccountType === "guest" && clean >= 25050 && incomingQuizzes < 25) {
      return Math.max(0, clean - 25050);
    }
    return clean;
  };
  const safeExistingXp = sanitizeGuestXp(existing?.studyXp ?? 0);
  const safeIncomingXp = sanitizeGuestXp(Number(raw.studyXp));

  const record: StoredUserRecord = {
    id,
    accountType: resolvedAccountType,
    displayName,
    email: validEmail,
    photoURL,
    joinedAt,
    lastActiveAt:
      existing && Date.parse(existing.lastActiveAt) > Date.parse(lastActiveAt)
        ? existing.lastActiveAt
        : lastActiveAt,
    studyXp: Math.max(safeExistingXp, safeIncomingXp),
    dailyUsed:
      incomingDateKey === todayKey
        ? clampInt(raw.dailyUsed, 0, 500, existing?.dailyUsed ?? 0)
        : 0,
    dailyUsageDate: todayKey,
    quizzesCompleted: clampInt(raw.quizzesCompleted, 0, 100_000, existing?.quizzesCompleted ?? 0),
    avgQuizAccuracy: clampInt(raw.avgQuizAccuracy, 0, 100, existing?.avgQuizAccuracy ?? 0),
    streak: clampInt(raw.streak, 0, Number.MAX_SAFE_INTEGER, existing?.streak ?? 0),
    notesCount: clampInt(raw.notesCount, 0, 100_000, existing?.notesCount ?? 0),
    dailyTimeDate: todayKey,
    dailyTimeSec: incomingDailyTime,
    weeklyTimeSec: incomingWeeklyTime,
    monthlyTimeSec: incomingMonthlyTime,
    blocked: incomingBlocked,
    blockedReason: incomingBlockedReason,
    deviceId:
      typeof raw.deviceId === "string" && /^DEV-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(raw.deviceId.trim())
        ? raw.deviceId.trim()
        : existing?.deviceId,
    deviceKey:
      typeof raw.deviceKey === "string" && /^DK-[A-F0-9]{8}$/.test(raw.deviceKey.trim().toUpperCase())
        ? raw.deviceKey.trim().toUpperCase()
        : existing?.deviceKey,
    deviceLabel:
      typeof raw.deviceLabel === "string" && raw.deviceLabel.trim()
        ? raw.deviceLabel.trim().slice(0, 64)
        : existing?.deviceLabel,
    os:
      typeof raw.os === "string" && raw.os.trim()
        ? raw.os.trim().slice(0, 48)
        : existing?.os,
    browser:
      typeof raw.browser === "string" && raw.browser.trim()
        ? raw.browser.trim().slice(0, 36)
        : existing?.browser,
    region:
      typeof raw.region === "string" && raw.region.trim()
        ? raw.region.trim().slice(0, 64)
        : existing?.region,
    city:
      typeof raw.city === "string" && raw.city.trim()
        ? raw.city.trim().slice(0, 64)
        : existing?.city,
    country:
      typeof raw.country === "string" && raw.country.trim()
        ? raw.country.trim().slice(0, 64)
        : existing?.country,
    timezone:
      typeof raw.timezone === "string" && raw.timezone.trim()
        ? raw.timezone.trim().slice(0, 64)
        : existing?.timezone,
    // Preserve first-touch traffic attribution (never overwrite a known source with empty/Direct Link)
    trafficSource: (() => {
      const incoming = typeof raw.trafficSource === "string" ? raw.trafficSource.trim().slice(0, 40) : "";
      if (existing?.trafficSource && existing.trafficSource !== "Direct Link") return existing.trafficSource;
      if (incoming) return incoming;
      return existing?.trafficSource;
    })(),
    referrerHost:
      existing?.referrerHost ||
      (typeof raw.referrerHost === "string" && raw.referrerHost.trim()
        ? raw.referrerHost.trim().slice(0, 80)
        : undefined),
    utmSource:
      existing?.utmSource ||
      (typeof raw.utmSource === "string" && raw.utmSource.trim()
        ? raw.utmSource.trim().slice(0, 60)
        : undefined),
    utmMedium:
      existing?.utmMedium ||
      (typeof raw.utmMedium === "string" && raw.utmMedium.trim()
        ? raw.utmMedium.trim().slice(0, 60)
        : undefined),
    utmCampaign:
      existing?.utmCampaign ||
      (typeof raw.utmCampaign === "string" && raw.utmCampaign.trim()
        ? raw.utmCampaign.trim().slice(0, 80)
        : undefined),
    entryPath:
      existing?.entryPath ||
      (typeof raw.entryPath === "string" && raw.entryPath.trim()
        ? raw.entryPath.trim().slice(0, 120)
        : undefined),
  };

  map.set(id, record);
  scheduleDirectoryFlush();
  return record;
}

export function enrichUserRecord(record: StoredUserRecord): EnrichedAdminUser {
  const joinedMs = Date.parse(record.joinedAt);
  const nowMs = Date.now();
  const daysUsingApp = Number.isFinite(joinedMs)
    ? Math.max(1, Math.floor(Math.max(0, nowMs - joinedMs) / 86_400_000) + 1)
    : 1;

  const todayKey = getTodayDateKey();
  const dailyUsed = record.dailyUsageDate === todayKey ? record.dailyUsed : 0;
  const dailyTimeSec = record.dailyTimeDate === todayKey ? (record.dailyTimeSec ?? 0) : 0;
  const weeklyTimeSec = Math.max(dailyTimeSec, record.weeklyTimeSec ?? 0);
  const monthlyTimeSec = Math.max(weeklyTimeSec, record.monthlyTimeSec ?? 0);
  const badge = computeBadgeInfo(record.studyXp);
  const plan = computePlanInfo(record.accountType, record.studyXp);

  return {
    ...record,
    dailyUsed,
    dailyTimeDate: todayKey,
    dailyTimeSec,
    weeklyTimeSec,
    monthlyTimeSec,
    blocked: Boolean(record.blocked),
    blockedReason: record.blockedReason || "",
    daysUsingApp,
    ...badge,
    ...plan,
  };
}

export function deleteUserRecords(ids: string[]): number {
  if (!Array.isArray(ids) || ids.length === 0) return 0;
  const map = loadUserDirectory();
  let removed = 0;
  for (const rawId of ids.slice(0, 500)) {
    const id = typeof rawId === "string" ? rawId.trim() : "";
    if (!id || !VALID_ID_REGEX.test(id)) continue;
    const existing = map.get(id);
    // Safety guard: never allow bulk cleanup to remove Google-authenticated accounts
    if (existing && existing.accountType === "guest") {
      map.delete(id);
      removed += 1;
    }
  }
  if (removed > 0) {
    scheduleDirectoryFlush();
  }
  return removed;
}

export function getAdminDashboardData() {
  const map = loadUserDirectory();
  const deviceGuestCounts = new Map<string, number>();
  for (const r of map.values()) {
    const groupKey = r.deviceKey || r.deviceId;
    if (r.accountType === "guest" && groupKey) {
      deviceGuestCounts.set(groupKey, (deviceGuestCounts.get(groupKey) || 0) + 1);
    }
  }
  const users = Array.from(map.values())
    .map((r) => {
      const enriched = enrichUserRecord(r);
      const groupKey = r.deviceKey || r.deviceId;
      if (groupKey) {
        enriched.duplicateGuestCountOnDevice = deviceGuestCounts.get(groupKey) || 0;
      }
      return enriched;
    })
    .sort((a, b) => Date.parse(b.lastActiveAt) - Date.parse(a.lastActiveAt));

  const todayKey = getTodayDateKey();
  let googleUsers = 0;
  let guestUsers = 0;
  let activeToday = 0;
  let plusUsers = 0;
  let proUsers = 0;
  let freeUsers = 0;
  let totalXp = 0;

  for (const u of users) {
    if (u.accountType === "google") googleUsers += 1;
    else guestUsers += 1;

    if (u.lastActiveAt.slice(0, 10) === todayKey) activeToday += 1;
    if (u.tier === "pro") proUsers += 1;
    else if (u.tier === "plus") plusUsers += 1;
    else if (u.tier === "free") freeUsers += 1;
    totalXp += u.studyXp;
  }

  return {
    stats: {
      totalUsers: users.length,
      googleUsers,
      guestUsers,
      activeToday,
      freeUsers,
      plusUsers,
      proUsers,
      upgradedUsers: plusUsers + proUsers,
      totalXp,
    },
    users,
  };
}

export function getAdminUserById(userId: string): EnrichedAdminUser | null {
  if (!VALID_ID_REGEX.test(userId)) return null;
  const map = loadUserDirectory();
  const record = map.get(userId);
  if (!record) return null;
  const enriched = enrichUserRecord(record);
  const groupKey = record.deviceKey || record.deviceId;
  if (groupKey) {
    let count = 0;
    for (const r of map.values()) {
      if (r.accountType === "guest" && (r.deviceKey || r.deviceId) === groupKey) count += 1;
    }
    enriched.duplicateGuestCountOnDevice = count;
  }
  return enriched;
}

export function getAdminMeta() {
  const envManaged = isEnvOverrideActive();
  const email = envManaged
    ? process.env.ADMIN_EMAIL!.trim().toLowerCase()
    : loadStoredAdminConfig().email;
  return { email, envManaged };
}
