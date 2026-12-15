/**
 * Shared Types, Default Reward Rules & Pure IST (Asia/Kolkata) Cycle Helpers
 * for NIRAJ SmartStudy AI Ultimate Luxury XP Leaderboard & Membership Reward System.
 *
 * Pure TypeScript (zero browser-only or client-asset imports) so both Node 22
 * server.ts and the Vite React frontend can import safely.
 */

export type LeaderboardCategory = "weekly" | "monthly" | "overall";
export type RewardCategory = LeaderboardCategory | "manual";
export type RewardMembershipType = "pro" | "plus";
export type EffectivePlanTier = "free" | "plus" | "pro";
export type EntitlementStatus = "active" | "expired" | "revoked" | "pending" | "failed";
export type EntitlementSource = "PAID" | "LEADERBOARD_REWARD";
export type EntitlementBucket =
  | "purchased_plus"
  | "purchased_pro"
  | "weekly_reward"
  | "monthly_reward"
  | "overall_reward"
  | "admin_manual";
export type RecoveryPolicy = "skip_expired" | "record_only" | "admin_review";
export type AdminRole = "super_admin" | "reward_manager" | "content_manager" | "viewer";
export type ContentStatus = "published" | "draft" | "archived";

export interface WeeklyRewardRule {
  rank: number;
  membershipType: RewardMembershipType;
  durationDays: number;
  durationHours: number;
  enabled: boolean;
}

export interface MonthlyRewardRule {
  rank: number;
  membershipType: RewardMembershipType;
  durationDays: number;
  enabled: boolean;
}

export interface OverallRewardRule {
  rank: number;
  proDays: number; // 0 = Not Applicable
  plusDays: number; // 0 = Not Applicable
  simultaneousActivation: boolean;
  enabled: boolean;
}

export interface NotificationTemplateConfig {
  id:
    | "weekly_winner"
    | "monthly_winner"
    | "overall_winner"
    | "reward_activated"
    | "expiry_reminder"
    | "certificate_issued"
    | "hall_of_fame";
  label: string;
  titleTemplate: string;
  bodyTemplate: string;
  enabled: boolean;
  audience: "winner_only" | "all_participants" | "pro_and_plus";
  scheduleLeadHours: number; // used for expiry reminder etc.
}

export interface LeaderboardCmsAnnouncement {
  id: string;
  title: string;
  message: string;
  category: "weekly" | "monthly" | "overall" | "general";
  status: ContentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface LeaderboardCmsConfig {
  pageTitle: string;
  pageSubtitle: string;
  brandTagline: string;
  weeklyTitle: string;
  weeklyDescription: string;
  monthlyTitle: string;
  monthlyDescription: string;
  overallTitle: string;
  overallDescription: string;
  aboutHeading: string;
  aboutSummary: string;
  benefitsList: string[];
  dashboardCardTitle: string;
  dashboardCardSubtitle: string;
  showHallOfFame: boolean;
  showPastWinners: boolean;
  showCountdown: boolean;
  showDualMembershipCallout: boolean;
  announcements: LeaderboardCmsAnnouncement[];
}

export interface CertificateDisplayConfig {
  brandHeader: string;
  tagline: string;
  founderName: string;
  founderTitle: string;
  showOfficialSignature: boolean;
  showQrVerification: boolean;
  showRankBadge: boolean;
  showXpMetric: boolean;
  showAchievementDate: boolean;
  defaultWeeklyTemplateLevel: number;
  defaultMonthlyTemplateLevel: number;
  defaultOverallTemplateLevel: number;
  customFooterNote: string;
}

export interface RewardSystemConfig {
  version: number;
  updatedAt: string;
  updatedBy: string;
  automaticActivationEnabled: boolean;
  schedulerEnabled: boolean;
  timezone: "Asia/Kolkata";
  recoveryPolicy: RecoveryPolicy;
  maxRewardsPerUserPerCycle: number;
  protectPaidSubscriptions: boolean;
  weeklyRules: WeeklyRewardRule[];
  monthlyRules: MonthlyRewardRule[];
  overallRules: OverallRewardRule[];
  notifications: NotificationTemplateConfig[];
  cms: LeaderboardCmsConfig;
  certificates: CertificateDisplayConfig;
}

export interface RewardConfigVersionEntry {
  version: number;
  savedAt: string;
  savedBy: string;
  summary: string;
  config: RewardSystemConfig;
}

export interface EntitlementAuditEntry {
  at: string;
  actor: string;
  action: string;
  note?: string;
}

export interface MembershipEntitlementRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  rewardCategory: RewardCategory;
  leaderboardCycle: string;
  rank: number;
  membershipType: RewardMembershipType;
  entitlementSource?: "LEADERBOARD_REWARD";
  entitlementBucket?: "weekly_reward" | "monthly_reward" | "overall_reward" | "admin_manual";
  referenceId?: string;
  durationDays: number;
  durationHours: number;
  activatedAt: string;
  expiresAt: string;
  status: EntitlementStatus;
  source: "scheduler" | "admin_manual" | "system_retry";
  idempotencyKey: string;
  dualGroupId?: string;
  previousPlanSnapshot?: EffectivePlanTier;
  failureReason?: string;
  revokedAt?: string;
  revokedBy?: string;
  revokeReason?: string;
  createdAt: string;
  updatedAt: string;
  auditHistory: EntitlementAuditEntry[];
}

export interface PaidMembershipRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  membershipType: RewardMembershipType;
  entitlementSource: "PAID";
  entitlementBucket: "purchased_plus" | "purchased_pro";
  billingCycle: "weekly" | "monthly" | "yearly" | "custom" | "none";
  referenceId: string;
  amountPaidInr?: number;
  paymentProvider?: string;
  activatedAt: string;
  expiresAt: string;
  status: EntitlementStatus;
  verifiedVia: "firestore_subscription" | "verified_payment" | "authorized_admin";
  createdAt: string;
  updatedAt: string;
  auditHistory: EntitlementAuditEntry[];
}

export interface PaidSubscriptionSnapshot {
  plan: EffectivePlanTier;
  status: string;
  paymentStatus: string;
  billingCycle?: string;
  startsAt?: string;
  expiresAt?: string;
  referenceId?: string;
  isPaidActive: boolean;
}

export interface UserEffectiveMembershipSummary {
  userId: string;
  effectivePlan: EffectivePlanTier;
  effectiveSource: "paid_subscription" | "leaderboard_reward" | "free";
  paidProtectionActive: boolean;
  protectedPaidNote: string;
  paidSubscription: PaidSubscriptionSnapshot;
  activePaidPro: PaidMembershipRecord | null;
  activePaidPlus: PaidMembershipRecord | null;
  paidEntitlements: PaidMembershipRecord[];
  activeProEntitlements: MembershipEntitlementRecord[];
  activePlusEntitlements: MembershipEntitlementRecord[];
  activeEntitlements: MembershipEntitlementRecord[];
  expiredEntitlements: MembershipEntitlementRecord[];
  revokedOrFailedEntitlements: MembershipEntitlementRecord[];
  allEntitlements: MembershipEntitlementRecord[];
  weeklyRewards: MembershipEntitlementRecord[];
  monthlyRewards: MembershipEntitlementRecord[];
  overallRewards: MembershipEntitlementRecord[];
  hasDualActive: boolean;
  proExpiresAt: string | null;
  plusExpiresAt: string | null;
  transitionMessage: string;
  restoresToPlan: EffectivePlanTier;
  evaluatedAt: string;
}

export interface LeaderboardParticipantRecord {
  userId: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  lifetimeXp: number;
  weeklyXp: number;
  weeklyCycleKey: string;
  monthlyXp: number;
  monthlyCycleKey: string;
  level: number;
  badgeTitle: string;
  quizzesCompleted: number;
  notesSaved: number;
  streakDays: number;
  updatedAt: string;
}

export interface RankedLeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  xp: number;
  lifetimeXp: number;
  level: number;
  badgeTitle: string;
  rewardPreview: string;
  proDays: number;
  plusDays: number;
  hasDualReward: boolean;
  rewardStatus?: "granted" | "pending" | "eligible" | "none";
}

export interface CycleWinnerSnapshot {
  rank: number;
  userId: string;
  displayName: string;
  email?: string;
  xp: number;
  proDays: number;
  plusDays: number;
  entitlementIds: string[];
  certificateId?: string;
  rewardStatus: "granted" | "partial" | "failed" | "skipped_expired";
}

export interface LeaderboardCycleSnapshot {
  id: string;
  category: LeaderboardCategory;
  cycleKey: string;
  cycleLabel: string;
  finalizedAt: string;
  scheduledStartAt: string;
  scheduledEndAt?: string;
  status: "completed" | "missed_skipped" | "missed_review" | "failed";
  winners: CycleWinnerSnapshot[];
  totalParticipants: number;
  triggeredBy: string;
}

export interface RewardCertificateRecord {
  id: string;
  verificationCode: string;
  userId: string;
  winnerName: string;
  category: LeaderboardCategory;
  cycleKey: string;
  cycleLabel: string;
  rank: number;
  xp: number;
  membershipAwarded: string;
  templateLevel: number;
  achievementDate: string;
  issuedAt: string;
  status: "active" | "revoked";
  revokedAt?: string;
  revokedBy?: string;
  revokeReason?: string;
  founderName: string;
  customTitle?: string;
  customSubtitle?: string;
}

export interface HallOfFameEntry {
  id: string;
  category: LeaderboardCategory;
  cycleKey: string;
  cycleLabel: string;
  rank: number;
  userId: string;
  winnerName: string;
  photoURL?: string;
  xp: number;
  membershipSummary: string;
  certificateId?: string;
  status: ContentStatus;
  featuredNote?: string;
  achievedAt: string;
  updatedAt: string;
}

export interface RewardNotificationRecord {
  id: string;
  templateId: NotificationTemplateConfig["id"] | "custom";
  userId: string;
  userName?: string;
  title: string;
  message: string;
  category: RewardCategory | "system";
  entitlementId?: string;
  certificateId?: string;
  status: "delivered" | "scheduled" | "failed";
  scheduledFor?: string;
  deliveredAt?: string;
  read: boolean;
  errorMessage?: string;
  createdAt: string;
}

export interface SchedulerRunLog {
  id: string;
  jobType: "weekly_finalization" | "monthly_and_overall_finalization" | "expiry_reconciliation";
  cycleKey: string;
  scheduledForIst: string;
  executedAtIst: string;
  executedAtIso: string;
  status: "success" | "missed_skipped" | "missed_review" | "already_processed" | "failed";
  rewardsGranted: number;
  certificatesIssued: number;
  notificationsSent: number;
  expiredReconciled: number;
  details: string;
  triggeredBy: string;
}

export interface AdminRoleAssignment {
  id: string;
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RewardAuditLogEntry {
  id: string;
  adminId: string;
  adminEmail: string;
  role: AdminRole | "system";
  action: string;
  targetType:
    | "reward_config"
    | "entitlement"
    | "paid_membership"
    | "leaderboard_cycle"
    | "certificate"
    | "hall_of_fame"
    | "notification"
    | "cms"
    | "admin_role"
    | "scheduler";
  targetId: string;
  previousValue?: unknown;
  updatedValue?: unknown;
  reason?: string;
  status: "success" | "failure";
  timestamp: string;
}

export interface AdminRewardsDashboardAnalytics {
  totalRegisteredUsers: number;
  activeUsers: number;
  totalXpEarned: number;
  weeklyActiveParticipants: number;
  monthlyActiveParticipants: number;
  lifetimeTopPerformers: number;
  totalRewardsDistributed: number;
  activeProEntitlements: number;
  activePlusEntitlements: number;
  activePaidProCount: number;
  activePaidPlusCount: number;
  totalPaidRecords: number;
  expiredRewards: number;
  pendingRewards: number;
  failedRewards: number;
  revokedRewards: number;
  totalCertificatesGenerated: number;
  activeCertificates: number;
  hallOfFameCount: number;
  publishedHallOfFameCount: number;
  currentWeeklyCycleKey: string;
  currentMonthlyCycleKey: string;
  nextWeeklyRunIst: string;
  nextMonthlyRunIst: string;
  categoryDistribution: Array<{ category: string; pro: number; plus: number; total: number }>;
  cycleTrend: Array<{ label: string; rewards: number; participants: number; certificates: number }>;
  recentActivity: RewardAuditLogEntry[];
  recentDistributions: MembershipEntitlementRecord[];
}

// ============================================================================
// Pure IST (Asia/Kolkata, UTC+05:30) Time & Cycle Math
// ============================================================================

export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;

export interface IstDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  dayOfWeek: number; // 0=Sun, 1=Mon, ..., 6=Sat
  hours: number;
  minutes: number;
  seconds: number;
}

export function getIstDateParts(ms: number = Date.now()): IstDateParts {
  const shifted = new Date(ms + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
    seconds: shifted.getUTCSeconds(),
  };
}

export function istToUtcMs(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0
): number {
  return Date.UTC(year, month - 1, day, hour, minute, second, 0) - IST_OFFSET_MS;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Returns the Monday 00:00 IST timestamp of the week containing `ms`.
 */
export function getWeekStartIstMs(ms: number = Date.now()): number {
  const p = getIstDateParts(ms);
  const daysSinceMonday = (p.dayOfWeek + 6) % 7; // Mon=0, Tue=1, ..., Sun=6
  const todayMidnightIst = istToUtcMs(p.year, p.month, p.day, 0, 0, 0);
  return todayMidnightIst - daysSinceMonday * DAY_MS;
}

/**
 * Weekly cycle key: `W:YYYY-MM-DD` (Monday date in IST of that competitive week).
 */
export function getCurrentWeeklyCycleKey(ms: number = Date.now()): string {
  const mondayMs = getWeekStartIstMs(ms);
  const p = getIstDateParts(mondayMs);
  return `W:${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

export function getPreviousWeeklyCycleKey(ms: number = Date.now()): string {
  const mondayMs = getWeekStartIstMs(ms) - 7 * DAY_MS;
  const p = getIstDateParts(mondayMs);
  return `W:${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

export function parseWeeklyCycleStartMs(cycleKey: string): number {
  const match = /^W:(\d{4})-(\d{2})-(\d{2})$/.exec(cycleKey.trim());
  if (!match) {
    return getWeekStartIstMs(Date.now());
  }
  return istToUtcMs(Number(match[1]), Number(match[2]), Number(match[3]), 0, 0, 0);
}

/**
 * Fixed Weekly Reward Window for a completed weekly cycle:
 * - Starts: Following Monday 12:00 AM IST (7 days after cycle's Monday start)
 * - Expires: Wednesday 12:00 AM IST (startsAt + durationHours, default 48 hours)
 */
export function getWeeklyRewardWindowIst(
  cycleKey: string,
  durationHours = 48
): { startsAtMs: number; expiresAtMs: number } {
  const cycleStartMs = parseWeeklyCycleStartMs(cycleKey);
  const startsAtMs = cycleStartMs + 7 * DAY_MS; // Monday 12:00 AM IST
  const expiresAtMs = startsAtMs + durationHours * HOUR_MS; // Wednesday 12:00 AM IST for 48h
  return { startsAtMs, expiresAtMs };
}

/**
 * Monthly cycle key: `YYYY-MM` in IST.
 */
export function getCurrentMonthlyCycleKey(ms: number = Date.now()): string {
  const p = getIstDateParts(ms);
  return `${p.year}-${pad2(p.month)}`;
}

export function getPreviousMonthlyCycleKey(ms: number = Date.now()): string {
  const p = getIstDateParts(ms);
  const prevYear = p.month === 1 ? p.year - 1 : p.year;
  const prevMonth = p.month === 1 ? 12 : p.month - 1;
  return `${prevYear}-${pad2(prevMonth)}`;
}

/**
 * Fixed Monthly & Overall Reward Activation Timestamp for a completed monthly cycle `YYYY-MM`:
 * - Activates on the 1st of the following month at 12:00 AM IST.
 */
export function getMonthlyRewardActivationIstMs(cycleKey: string): number {
  const match = /^(\d{4})-(\d{2})$/.exec(cycleKey.trim());
  if (!match) {
    const p = getIstDateParts(Date.now());
    return istToUtcMs(p.year, p.month, 1, 0, 0, 0);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return istToUtcMs(nextYear, nextMonth, 1, 0, 0, 0);
}

export function getNextWeeklyFinalizationMs(ms: number = Date.now()): number {
  return getWeekStartIstMs(ms) + 7 * DAY_MS;
}

export function getNextMonthlyFinalizationMs(ms: number = Date.now()): number {
  const p = getIstDateParts(ms);
  const nextYear = p.month === 12 ? p.year + 1 : p.year;
  const nextMonth = p.month === 12 ? 1 : p.month + 1;
  return istToUtcMs(nextYear, nextMonth, 1, 0, 0, 0);
}

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatIstDateTime(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "—";
  const ms = typeof input === "number" ? input : Date.parse(input);
  if (!Number.isFinite(ms)) return "—";
  const p = getIstDateParts(ms);
  const hour12 = p.hours % 12 === 0 ? 12 : p.hours % 12;
  const ampm = p.hours >= 12 ? "PM" : "AM";
  return `${pad2(p.day)} ${MONTH_SHORT[p.month - 1]} ${p.year}, ${pad2(hour12)}:${pad2(
    p.minutes
  )} ${ampm} IST`;
}

export function formatCycleLabel(category: LeaderboardCategory, cycleKey: string): string {
  if (category === "weekly") {
    const startMs = parseWeeklyCycleStartMs(cycleKey);
    const endMs = startMs + 6 * DAY_MS;
    const s = getIstDateParts(startMs);
    const e = getIstDateParts(endMs);
    return `Week ${pad2(s.day)} ${MONTH_SHORT[s.month - 1]} – ${pad2(e.day)} ${
      MONTH_SHORT[e.month - 1]
    } ${e.year}`;
  }
  const match = /^(\d{4})-(\d{2})$/.exec(cycleKey);
  if (match) {
    const monthIdx = Math.max(0, Math.min(11, Number(match[2]) - 1));
    return category === "overall"
      ? `Overall Lifetime • ${MONTH_SHORT[monthIdx]} ${match[1]}`
      : `${MONTH_SHORT[monthIdx]} ${match[1]}`;
  }
  return cycleKey;
}

export function formatRemainingDuration(
  expiresAt: string | number | null | undefined,
  nowMs: number = Date.now()
): string {
  if (expiresAt === null || expiresAt === undefined) return "—";
  const expMs = typeof expiresAt === "number" ? expiresAt : Date.parse(expiresAt);
  if (!Number.isFinite(expMs)) return "—";
  const diff = expMs - nowMs;
  if (diff <= 0) return "Expired";
  const totalMinutes = Math.floor(diff / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) {
    return `${days}d ${hours}h remaining`;
  }
  if (hours > 0) {
    return `${hours}h ${mins}m remaining`;
  }
  return `${Math.max(1, mins)}m remaining`;
}

export function buildDefaultRewardConfig(updatedBy = "System Default"): RewardSystemConfig {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    updatedBy,
    automaticActivationEnabled: true,
    schedulerEnabled: true,
    timezone: "Asia/Kolkata",
    recoveryPolicy: "skip_expired",
    maxRewardsPerUserPerCycle: 2,
    protectPaidSubscriptions: true,
    weeklyRules: [
      { rank: 1, membershipType: "pro", durationDays: 2, durationHours: 48, enabled: true },
      { rank: 2, membershipType: "plus", durationDays: 2, durationHours: 48, enabled: true },
      { rank: 3, membershipType: "plus", durationDays: 2, durationHours: 48, enabled: true },
    ],
    monthlyRules: [
      { rank: 1, membershipType: "pro", durationDays: 7, enabled: true },
      { rank: 2, membershipType: "pro", durationDays: 7, enabled: true },
      { rank: 3, membershipType: "pro", durationDays: 7, enabled: true },
      { rank: 4, membershipType: "plus", durationDays: 7, enabled: true },
      { rank: 5, membershipType: "plus", durationDays: 7, enabled: true },
      { rank: 6, membershipType: "plus", durationDays: 2, enabled: true },
      { rank: 7, membershipType: "plus", durationDays: 2, enabled: true },
      { rank: 8, membershipType: "plus", durationDays: 2, enabled: true },
      { rank: 9, membershipType: "plus", durationDays: 2, enabled: true },
      { rank: 10, membershipType: "plus", durationDays: 2, enabled: true },
    ],
    overallRules: [
      { rank: 1, proDays: 10, plusDays: 10, simultaneousActivation: true, enabled: true },
      { rank: 2, proDays: 7, plusDays: 10, simultaneousActivation: true, enabled: true },
      { rank: 3, proDays: 7, plusDays: 10, simultaneousActivation: true, enabled: true },
      { rank: 4, proDays: 2, plusDays: 7, simultaneousActivation: true, enabled: true },
      { rank: 5, proDays: 2, plusDays: 7, simultaneousActivation: true, enabled: true },
      { rank: 6, proDays: 0, plusDays: 7, simultaneousActivation: false, enabled: true },
      { rank: 7, proDays: 0, plusDays: 7, simultaneousActivation: false, enabled: true },
      { rank: 8, proDays: 0, plusDays: 7, simultaneousActivation: false, enabled: true },
      { rank: 9, proDays: 0, plusDays: 7, simultaneousActivation: false, enabled: true },
      { rank: 10, proDays: 0, plusDays: 7, simultaneousActivation: false, enabled: true },
    ],
    notifications: [
      {
        id: "weekly_winner",
        label: "Weekly Leaderboard Winner",
        titleTemplate: "Weekly Leaderboard Rank #{{rank}} Achieved!",
        bodyTemplate:
          "Congratulations {{name}}! You finished #{{rank}} on the Weekly Leaderboard ({{cycle}}). Your {{reward}} reward is active from {{activatedAt}} to {{expiresAt}}.",
        enabled: true,
        audience: "winner_only",
        scheduleLeadHours: 0,
      },
      {
        id: "monthly_winner",
        label: "Monthly Leaderboard Winner",
        titleTemplate: "Monthly Top 10 Champion — Rank #{{rank}}!",
        bodyTemplate:
          "Outstanding work {{name}}! You placed #{{rank}} in the Monthly Leaderboard ({{cycle}}) and earned {{reward}}.",
        enabled: true,
        audience: "winner_only",
        scheduleLeadHours: 0,
      },
      {
        id: "overall_winner",
        label: "Overall Lifetime Leaderboard Winner",
        titleTemplate: "Overall Lifetime Elite — Rank #{{rank}}!",
        bodyTemplate:
          "Honoring {{name}}! As #{{rank}} on the Overall Lifetime Leaderboard ({{cycle}}), your {{reward}} entitlement has been activated automatically.",
        enabled: true,
        audience: "winner_only",
        scheduleLeadHours: 0,
      },
      {
        id: "reward_activated",
        label: "Membership Reward Activated",
        titleTemplate: "{{membership}} Membership Reward Activated",
        bodyTemplate:
          "Your {{membership}} reward entitlement ({{category}} Rank #{{rank}}) is now active until {{expiresAt}}.",
        enabled: true,
        audience: "winner_only",
        scheduleLeadHours: 0,
      },
      {
        id: "expiry_reminder",
        label: "Membership Expiry Reminder",
        titleTemplate: "Membership Reward Expiring Soon",
        bodyTemplate:
          "Heads up {{name}}! Your {{membership}} reward expires on {{expiresAt}}. Keep earning XP to maintain top rank!",
        enabled: true,
        audience: "winner_only",
        scheduleLeadHours: 12,
      },
      {
        id: "certificate_issued",
        label: "Premium Certificate Issued",
        titleTemplate: "Official Achievement Certificate Issued",
        bodyTemplate:
          "Your official NIRAJ SmartStudy AI certificate for {{category}} Rank #{{rank}} ({{cycle}}) is ready to view and download.",
        enabled: true,
        audience: "winner_only",
        scheduleLeadHours: 0,
      },
      {
        id: "hall_of_fame",
        label: "Hall of Fame Announcement",
        titleTemplate: "Inducted into the NIRAJ Hall of Fame!",
        bodyTemplate:
          "Congratulations {{name}}! Your Rank #{{rank}} achievement in {{cycle}} is now permanently featured in the NIRAJ SmartStudy AI Hall of Fame.",
        enabled: true,
        audience: "winner_only",
        scheduleLeadHours: 0,
      },
    ],
    cms: {
      pageTitle: "XP Leaderboard & Rewards",
      pageSubtitle: "Compete across Weekly, Monthly & Overall Lifetime cycles for automatic PRO & PLUS memberships.",
      brandTagline: "LEARN. COMPETE. ACHIEVE. EXCEL.",
      weeklyTitle: "Weekly Champions",
      weeklyDescription:
        "Top 3 learners every week automatically unlock 48-hour PRO & PLUS rewards every Monday at 12:00 AM IST.",
      monthlyTitle: "Monthly Top 10",
      monthlyDescription:
        "Top 10 monthly performers unlock 7-day PRO (#1–#3), 7-day PLUS (#4–#5), and 2-day PLUS (#6–#10) on the 1st at 12:00 AM IST.",
      overallTitle: "Overall Lifetime Elite",
      overallDescription:
        "Top 10 lifetime XP leaders earn simultaneous Dual PRO + PLUS memberships on the 1st of every month. Lifetime XP is never reset.",
      aboutHeading: "About NIRAJ XP Leaderboard & Automatic Membership Rewards",
      aboutSummary:
        "Earn Study XP through quizzes, daily streaks, saved notes, and active learning. Top performers across Weekly, Monthly, and Overall Lifetime leaderboards automatically receive verified PRO and PLUS membership entitlements, official Founder-signed certificates, and permanent Hall of Fame recognition.",
      benefitsList: [
        "Weekly Top 3: #1 earns PRO (48 Hours), #2–#3 earn PLUS (48 Hours) every Monday 12:00 AM IST → Wednesday 12:00 AM IST.",
        "Monthly Top 10: #1–#3 earn PRO (7 Days), #4–#5 earn PLUS (7 Days), #6–#10 earn PLUS (2 Days) on the 1st at 12:00 AM IST.",
        "Overall Lifetime Top 10 Dual Membership: #1 earns PRO 10d + PLUS 10d, #2–#3 earn PRO 7d + PLUS 10d, #4–#5 earn PRO 2d + PLUS 7d, #6–#10 earn PLUS 7d.",
        "Simultaneous Dual Protection: When PRO expires before PLUS, your remaining PLUS membership continues automatically without loss.",
        "Paid Plan Safety: Reward entitlements never shorten, overwrite, or downgrade your active paid subscription.",
        "Official Founder-Signed Certificates & Permanent Hall of Fame placement with QR verification.",
      ],
      dashboardCardTitle: "Membership Rewards",
      dashboardCardSubtitle: "Live PRO & PLUS leaderboard entitlements & automatic plan transitions",
      showHallOfFame: true,
      showPastWinners: true,
      showCountdown: true,
      showDualMembershipCallout: true,
      announcements: [],
    },
    certificates: {
      brandHeader: "NIRAJ SMARTSTUDY AI",
      tagline: "LEARN. COMPETE. ACHIEVE. EXCEL.",
      founderName: "NIRAJ KUMAR KANNAUJIYA",
      founderTitle: "FOUNDER & DEVELOPER",
      showOfficialSignature: true,
      showQrVerification: true,
      showRankBadge: true,
      showXpMetric: true,
      showAchievementDate: true,
      defaultWeeklyTemplateLevel: 6,
      defaultMonthlyTemplateLevel: 8,
      defaultOverallTemplateLevel: 10,
      customFooterNote: "Verified Official Leaderboard Achievement Certificate • Asia/Kolkata (IST)",
    },
  };
}
