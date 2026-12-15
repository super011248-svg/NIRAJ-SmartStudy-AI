import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  DAY_MS,
  HOUR_MS,
  buildDefaultRewardConfig,
  formatCycleLabel,
  formatIstDateTime,
  formatRemainingDuration,
  getCurrentMonthlyCycleKey,
  getCurrentWeeklyCycleKey,
  getMonthlyRewardActivationIstMs,
  getNextMonthlyFinalizationMs,
  getNextWeeklyFinalizationMs,
  getPreviousMonthlyCycleKey,
  getPreviousWeeklyCycleKey,
  getWeeklyRewardWindowIst,
  type AdminRewardsDashboardAnalytics,
  type AdminRole,
  type AdminRoleAssignment,
  type CertificateDisplayConfig,
  type ContentStatus,
  type CycleWinnerSnapshot,
  type EffectivePlanTier,
  type HallOfFameEntry,
  type LeaderboardCategory,
  type LeaderboardCmsAnnouncement,
  type LeaderboardCmsConfig,
  type LeaderboardCycleSnapshot,
  type LeaderboardParticipantRecord,
  type MembershipEntitlementRecord,
  type NotificationTemplateConfig,
  type PaidMembershipRecord,
  type PaidSubscriptionSnapshot,
  type RankedLeaderboardEntry,
  type RewardAuditLogEntry,
  type RewardCategory,
  type RewardCertificateRecord,
  type RewardConfigVersionEntry,
  type RewardMembershipType,
  type RewardNotificationRecord,
  type RewardSystemConfig,
  type SchedulerRunLog,
  type UserEffectiveMembershipSummary,
} from "../src/lib/leaderboardRewardsTypes.ts";

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), ".data");
const DEFAULT_DB_FILE = path.join(DEFAULT_DATA_DIR, "leaderboard-rewards-db.json");

export type AdminPermission =
  | "view_dashboard"
  | "edit_reward_config"
  | "manage_user_rewards"
  | "manage_leaderboards"
  | "manage_certificates"
  | "manage_hall_of_fame"
  | "manage_notifications"
  | "manage_cms"
  | "manage_roles"
  | "view_audit_log";

const ROLE_PERMISSIONS: Record<AdminRole, Set<AdminPermission>> = {
  super_admin: new Set<AdminPermission>([
    "view_dashboard",
    "edit_reward_config",
    "manage_user_rewards",
    "manage_leaderboards",
    "manage_certificates",
    "manage_hall_of_fame",
    "manage_notifications",
    "manage_cms",
    "manage_roles",
    "view_audit_log",
  ]),
  reward_manager: new Set<AdminPermission>([
    "view_dashboard",
    "edit_reward_config",
    "manage_user_rewards",
    "manage_leaderboards",
    "manage_notifications",
    "view_audit_log",
  ]),
  content_manager: new Set<AdminPermission>([
    "view_dashboard",
    "manage_certificates",
    "manage_hall_of_fame",
    "manage_notifications",
    "manage_cms",
    "view_audit_log",
  ]),
  viewer: new Set<AdminPermission>(["view_dashboard", "view_audit_log"]),
};

export interface AdminActor {
  adminId: string;
  adminEmail: string;
  role: AdminRole;
}

interface RewardsDatabaseState {
  schemaVersion: number;
  config: RewardSystemConfig;
  configVersions: RewardConfigVersionEntry[];
  participants: Record<string, LeaderboardParticipantRecord>;
  paidEntitlements: PaidMembershipRecord[];
  entitlements: MembershipEntitlementRecord[];
  cycleSnapshots: LeaderboardCycleSnapshot[];
  certificates: RewardCertificateRecord[];
  hallOfFame: HallOfFameEntry[];
  notifications: RewardNotificationRecord[];
  schedulerLogs: SchedulerRunLog[];
  adminRoles: AdminRoleAssignment[];
  auditLogs: RewardAuditLogEntry[];
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
}

function planWeight(plan: EffectivePlanTier): number {
  if (plan === "pro") return 3;
  if (plan === "plus") return 2;
  return 1;
}

function rewardCategoryToBucket(
  category: RewardCategory
): "weekly_reward" | "monthly_reward" | "overall_reward" | "admin_manual" {
  if (category === "weekly") return "weekly_reward";
  if (category === "monthly") return "monthly_reward";
  if (category === "overall") return "overall_reward";
  return "admin_manual";
}

function normalizeRewardRecord(ent: MembershipEntitlementRecord): MembershipEntitlementRecord {
  return {
    ...ent,
    entitlementSource: "LEADERBOARD_REWARD",
    entitlementBucket: ent.entitlementBucket || rewardCategoryToBucket(ent.rewardCategory),
    referenceId:
      ent.referenceId ||
      `${ent.rewardCategory.toUpperCase()}:${ent.leaderboardCycle}:R${ent.rank || 0}`,
  };
}

function interpolateTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    const val = vars[key];
    return val === undefined || val === null ? "" : String(val);
  });
}

function getLevelFromXp(xp: number): { level: number; badgeTitle: string } {
  const safe = Math.max(0, Math.floor(xp));
  const tiers = [
    { level: 10, min: 25000, title: "Grandmaster Scholar" },
    { level: 9, min: 18000, title: "Diamond Prodigy" },
    { level: 8, min: 12000, title: "Obsidian Master" },
    { level: 7, min: 8000, title: "Platinum Strategist" },
    { level: 6, min: 5000, title: "Ruby Mentor" },
    { level: 5, min: 3000, title: "Sapphire Achiever" },
    { level: 4, min: 1800, title: "Emerald Scholar" },
    { level: 3, min: 900, title: "Gold Contender" },
    { level: 2, min: 300, title: "Silver Explorer" },
    { level: 1, min: 0, title: "Bronze Learner" },
  ];
  for (const t of tiers) {
    if (safe >= t.min) return { level: t.level, badgeTitle: t.title };
  }
  return { level: 1, badgeTitle: "Bronze Learner" };
}

function createInitialDatabaseState(): RewardsDatabaseState {
  const nowIso = new Date().toISOString();
  const defaultConfig = buildDefaultRewardConfig("System Bootstrap");
  return {
    schemaVersion: 1,
    config: defaultConfig,
    configVersions: [
      {
        version: 1,
        savedAt: nowIso,
        savedBy: "System Bootstrap",
        summary: "Initial production reward rules (Weekly Top 3, Monthly Top 10, Overall Dual Top 10)",
        config: structuredClone(defaultConfig),
      },
    ],
    participants: {},
    paidEntitlements: [],
    entitlements: [],
    cycleSnapshots: [],
    certificates: [],
    hallOfFame: [],
    notifications: [],
    schedulerLogs: [],
    adminRoles: [
      {
        id: "role_super_1",
        email: "mahaveerprasad9125425127@gmail.com",
        displayName: "Primary Super Admin",
        role: "super_admin",
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "role_super_2",
        email: "nirajkannaujiya920@gmail.com",
        displayName: "Niraj Kumar Kannaujiya (Founder)",
        role: "super_admin",
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    auditLogs: [],
  };
}

export function validateRewardConfig(config: RewardSystemConfig): string[] {
  const errors: string[] = [];
  if (!config || typeof config !== "object") {
    return ["Configuration object is required."];
  }
  if (!Array.isArray(config.weeklyRules) || config.weeklyRules.length < 1) {
    errors.push("At least 1 weekly reward rule is required.");
  } else {
    const seen = new Set<number>();
    for (const r of config.weeklyRules) {
      if (!Number.isInteger(r.rank) || r.rank < 1 || r.rank > 50) {
        errors.push(`Weekly rank ${r.rank} is invalid.`);
      }
      if (seen.has(r.rank)) errors.push(`Duplicate weekly rank #${r.rank}.`);
      seen.add(r.rank);
      if (r.membershipType !== "pro" && r.membershipType !== "plus") {
        errors.push(`Weekly rank #${r.rank} must be PRO or PLUS.`);
      }
      if (!Number.isFinite(r.durationHours) || r.durationHours < 1 || r.durationHours > 24 * 60) {
        errors.push(`Weekly rank #${r.rank} duration must be between 1 and 1440 hours.`);
      }
    }
  }

  if (!Array.isArray(config.monthlyRules) || config.monthlyRules.length < 1) {
    errors.push("At least 1 monthly reward rule is required.");
  } else {
    const seen = new Set<number>();
    for (const r of config.monthlyRules) {
      if (!Number.isInteger(r.rank) || r.rank < 1 || r.rank > 50) {
        errors.push(`Monthly rank ${r.rank} is invalid.`);
      }
      if (seen.has(r.rank)) errors.push(`Duplicate monthly rank #${r.rank}.`);
      seen.add(r.rank);
      if (r.membershipType !== "pro" && r.membershipType !== "plus") {
        errors.push(`Monthly rank #${r.rank} must be PRO or PLUS.`);
      }
      if (!Number.isFinite(r.durationDays) || r.durationDays < 1 || r.durationDays > 90) {
        errors.push(`Monthly rank #${r.rank} duration must be between 1 and 90 days.`);
      }
    }
  }

  if (!Array.isArray(config.overallRules) || config.overallRules.length < 1) {
    errors.push("At least 1 overall lifetime reward rule is required.");
  } else {
    const seen = new Set<number>();
    for (const r of config.overallRules) {
      if (!Number.isInteger(r.rank) || r.rank < 1 || r.rank > 50) {
        errors.push(`Overall rank ${r.rank} is invalid.`);
      }
      if (seen.has(r.rank)) errors.push(`Duplicate overall rank #${r.rank}.`);
      seen.add(r.rank);
      if (!Number.isFinite(r.proDays) || r.proDays < 0 || r.proDays > 90) {
        errors.push(`Overall rank #${r.rank} PRO days must be between 0 and 90.`);
      }
      if (!Number.isFinite(r.plusDays) || r.plusDays < 0 || r.plusDays > 90) {
        errors.push(`Overall rank #${r.rank} PLUS days must be between 0 and 90.`);
      }
      if (r.enabled && r.proDays === 0 && r.plusDays === 0) {
        errors.push(`Enabled overall rank #${r.rank} must award at least PRO or PLUS days.`);
      }
    }
  }

  if (
    config.recoveryPolicy !== "skip_expired" &&
    config.recoveryPolicy !== "record_only" &&
    config.recoveryPolicy !== "admin_review"
  ) {
    errors.push("Invalid recovery policy.");
  }

  if (
    !Number.isInteger(config.maxRewardsPerUserPerCycle) ||
    config.maxRewardsPerUserPerCycle < 1 ||
    config.maxRewardsPerUserPerCycle > 10
  ) {
    errors.push("Max rewards per user per cycle must be between 1 and 10.");
  }

  if (!config.cms?.pageTitle?.trim()) {
    errors.push("Leaderboard CMS page title cannot be empty.");
  }

  return errors;
}

export class LeaderboardRewardsEngine {
  private readonly dbFilePath: string;
  private readonly dataDir: string;
  private state: RewardsDatabaseState | null = null;

  constructor(customDbFilePath?: string) {
    this.dbFilePath = customDbFilePath ? path.resolve(customDbFilePath) : DEFAULT_DB_FILE;
    this.dataDir = path.dirname(this.dbFilePath);
  }

  private ensureSafePath(targetPath: string): string {
    const resolved = path.resolve(targetPath);
    if (!resolved.startsWith(this.dataDir)) {
      throw new Error("Unsafe storage path rejected.");
    }
    return resolved;
  }

  private loadState(): RewardsDatabaseState {
    if (this.state) return this.state;
    try {
      const safePath = this.ensureSafePath(this.dbFilePath);
      if (fs.existsSync(safePath)) {
        const raw = JSON.parse(fs.readFileSync(safePath, "utf8")) as Partial<RewardsDatabaseState>;
        const defaults = createInitialDatabaseState();
        this.state = {
          schemaVersion: raw.schemaVersion ?? 1,
          config: raw.config ? { ...defaults.config, ...raw.config } : defaults.config,
          configVersions: Array.isArray(raw.configVersions) && raw.configVersions.length > 0
            ? raw.configVersions
            : defaults.configVersions,
          participants: raw.participants && typeof raw.participants === "object" ? raw.participants : {},
          paidEntitlements: Array.isArray(raw.paidEntitlements) ? raw.paidEntitlements : [],
          entitlements: Array.isArray(raw.entitlements)
            ? raw.entitlements.map(normalizeRewardRecord)
            : [],
          cycleSnapshots: Array.isArray(raw.cycleSnapshots) ? raw.cycleSnapshots : [],
          certificates: Array.isArray(raw.certificates) ? raw.certificates : [],
          hallOfFame: Array.isArray(raw.hallOfFame) ? raw.hallOfFame : [],
          notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
          schedulerLogs: Array.isArray(raw.schedulerLogs) ? raw.schedulerLogs : [],
          adminRoles:
            Array.isArray(raw.adminRoles) && raw.adminRoles.length > 0
              ? raw.adminRoles
              : defaults.adminRoles,
          auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
        };
        return this.state;
      }
    } catch (err) {
      console.warn("[LeaderboardRewardsEngine] Failed loading DB, initializing fresh state:", err);
    }
    this.state = createInitialDatabaseState();
    this.saveState();
    return this.state;
  }

  private saveState(): void {
    if (!this.state) return;
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
    }
    const safePath = this.ensureSafePath(this.dbFilePath);
    const tmpPath = this.ensureSafePath(`${safePath}.${process.pid}.tmp`);
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, safePath);
  }

  public reloadFromDisk(): void {
    this.state = null;
    this.loadState();
  }

  // ==========================================================================
  // RBAC & Audit Logging
  // ==========================================================================

  public resolveAdminActor(emailOrUsername: string): AdminActor {
    const state = this.loadState();
    const normalized = String(emailOrUsername || "").trim().toLowerCase();
    const matched = state.adminRoles.find(
      (r) => r.active && r.email.trim().toLowerCase() === normalized
    );
    if (matched) {
      return {
        adminId: matched.id,
        adminEmail: matched.email,
        role: matched.role,
      };
    }
    // Primary admin username login ("admin" / "niraj_admin" etc.) defaults to super_admin
    if (
      normalized === "admin" ||
      normalized === "niraj_admin" ||
      normalized === "mahaveerprasad9125425127@gmail.com" ||
      normalized === "nirajkannaujiya920@gmail.com"
    ) {
      return {
        adminId: "role_super_primary",
        adminEmail: normalized || "admin",
        role: "super_admin",
      };
    }
    return {
      adminId: `viewer_${normalized || "unknown"}`,
      adminEmail: normalized || "unknown",
      role: "viewer",
    };
  }

  public hasPermission(role: AdminRole, permission: AdminPermission): boolean {
    return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
  }

  public assertPermission(actor: AdminActor, permission: AdminPermission): void {
    if (!this.hasPermission(actor.role, permission)) {
      this.appendAuditLog({
        adminId: actor.adminId,
        adminEmail: actor.adminEmail,
        role: actor.role,
        action: `DENIED:${permission}`,
        targetType: "admin_role",
        targetId: actor.adminEmail,
        reason: `Role ${actor.role} lacks permission ${permission}`,
        status: "failure",
      });
      const err = new Error(`Forbidden: role '${actor.role}' cannot perform '${permission}'.`);
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }
  }

  public appendAuditLog(
    entry: Omit<RewardAuditLogEntry, "id" | "timestamp">
  ): RewardAuditLogEntry {
    const state = this.loadState();
    const record: RewardAuditLogEntry = {
      id: makeId("aud"),
      timestamp: new Date().toISOString(),
      ...entry,
    };
    state.auditLogs.unshift(record);
    if (state.auditLogs.length > 5000) {
      state.auditLogs.length = 5000;
    }
    this.saveState();
    return record;
  }

  // ==========================================================================
  // Participant XP Sync (Weekly, Monthly, Lifetime — NEVER resets Lifetime XP)
  // ==========================================================================

  public syncParticipantXp(input: {
    userId: string;
    displayName: string;
    email?: string;
    photoURL?: string;
    lifetimeXp: number;
    xpDelta?: number;
    quizzesCompleted?: number;
    notesSaved?: number;
    streakDays?: number;
    nowMs?: number;
  }): LeaderboardParticipantRecord {
    const state = this.loadState();
    const nowMs = input.nowMs ?? Date.now();
    const uid = String(input.userId || "").trim();
    if (!uid) throw new Error("userId is required.");

    const currentWeekKey = getCurrentWeeklyCycleKey(nowMs);
    const currentMonthKey = getCurrentMonthlyCycleKey(nowMs);
    const existing = state.participants[uid];

    // Lifetime XP is strictly monotonic (never decreased or reset!)
    const incomingLifetime = Math.max(0, Math.floor(Number(input.lifetimeXp) || 0));
    const prevLifetime = existing ? existing.lifetimeXp : 0;
    const nextLifetime = Math.max(prevLifetime, incomingLifetime);

    const explicitDelta =
      typeof input.xpDelta === "number" && Number.isFinite(input.xpDelta) && input.xpDelta > 0
        ? Math.floor(input.xpDelta)
        : Math.max(0, nextLifetime - prevLifetime);

    const prevWeekly =
      existing && existing.weeklyCycleKey === currentWeekKey ? existing.weeklyXp : 0;
    const prevMonthly =
      existing && existing.monthlyCycleKey === currentMonthKey ? existing.monthlyXp : 0;

    // If first time syncing an existing user with lifetime XP and no explicit delta,
    // initialize weekly/monthly cleanly without double-counting later.
    const weeklyXp = existing
      ? prevWeekly + explicitDelta
      : explicitDelta > 0
        ? explicitDelta
        : Math.min(nextLifetime, 500);
    const monthlyXp = existing
      ? prevMonthly + explicitDelta
      : explicitDelta > 0
        ? explicitDelta
        : Math.min(nextLifetime, 1500);

    const { level, badgeTitle } = getLevelFromXp(nextLifetime);
    const resolvedPhotoUrl =
      input.photoURL === ""
        ? undefined
        : typeof input.photoURL === "string" && input.photoURL.trim()
          ? input.photoURL.trim().slice(0, 1000)
          : existing?.photoURL;
    const record: LeaderboardParticipantRecord = {
      userId: uid,
      displayName: (input.displayName || existing?.displayName || "Student").trim().slice(0, 80),
      email: input.email || existing?.email,
      photoURL: resolvedPhotoUrl,
      lifetimeXp: nextLifetime,
      weeklyXp,
      weeklyCycleKey: currentWeekKey,
      monthlyXp,
      monthlyCycleKey: currentMonthKey,
      level,
      badgeTitle,
      quizzesCompleted: Math.max(
        existing?.quizzesCompleted ?? 0,
        Math.floor(Number(input.quizzesCompleted) || 0)
      ),
      notesSaved: Math.max(existing?.notesSaved ?? 0, Math.floor(Number(input.notesSaved) || 0)),
      streakDays: Math.max(existing?.streakDays ?? 0, Math.floor(Number(input.streakDays) || 0)),
      updatedAt: new Date(nowMs).toISOString(),
    };
    state.participants[uid] = record;
    this.saveState();
    return record;
  }

  /**
   * Direct test/admin helper to seed a participant's exact cycle XP without touching Lifetime XP rules.
   */
  public upsertParticipantForCycle(record: Partial<LeaderboardParticipantRecord> & {
    userId: string;
    displayName: string;
    lifetimeXp: number;
    weeklyXp: number;
    weeklyCycleKey: string;
    monthlyXp: number;
    monthlyCycleKey: string;
  }): LeaderboardParticipantRecord {
    const state = this.loadState();
    const prev = state.participants[record.userId];
    const nextLifetime = Math.max(prev?.lifetimeXp ?? 0, Math.floor(record.lifetimeXp));
    const { level, badgeTitle } = getLevelFromXp(nextLifetime);
    const full: LeaderboardParticipantRecord = {
      userId: record.userId,
      displayName: record.displayName,
      email: record.email ?? prev?.email,
      photoURL: record.photoURL ?? prev?.photoURL,
      lifetimeXp: nextLifetime,
      weeklyXp: Math.max(0, Math.floor(record.weeklyXp)),
      weeklyCycleKey: record.weeklyCycleKey,
      monthlyXp: Math.max(0, Math.floor(record.monthlyXp)),
      monthlyCycleKey: record.monthlyCycleKey,
      level,
      badgeTitle,
      quizzesCompleted: record.quizzesCompleted ?? prev?.quizzesCompleted ?? 0,
      notesSaved: record.notesSaved ?? prev?.notesSaved ?? 0,
      streakDays: record.streakDays ?? prev?.streakDays ?? 0,
      updatedAt: record.updatedAt ?? new Date().toISOString(),
    };
    state.participants[record.userId] = full;
    this.saveState();
    return full;
  }

  public getLeaderboardRankings(
    category: LeaderboardCategory,
    options?: { cycleKey?: string; limit?: number; nowMs?: number }
  ): RankedLeaderboardEntry[] {
    const state = this.loadState();
    const nowMs = options?.nowMs ?? Date.now();
    const limit = Math.min(200, Math.max(1, options?.limit ?? 100));
    const targetWeekKey = options?.cycleKey || getCurrentWeeklyCycleKey(nowMs);
    const targetMonthKey = options?.cycleKey || getCurrentMonthlyCycleKey(nowMs);

    const rows = Object.values(state.participants)
      .map((p) => {
        let xp = p.lifetimeXp;
        if (category === "weekly") {
          xp = p.weeklyCycleKey === targetWeekKey ? p.weeklyXp : 0;
        } else if (category === "monthly") {
          xp = p.monthlyCycleKey === targetMonthKey ? p.monthlyXp : 0;
        }
        return { p, xp };
      })
      .filter((row) => (category === "overall" ? row.xp > 0 : row.xp > 0))
      .sort((a, b) => {
        if (b.xp !== a.xp) return b.xp - a.xp;
        if (b.p.lifetimeXp !== a.p.lifetimeXp) return b.p.lifetimeXp - a.p.lifetimeXp;
        return a.p.displayName.localeCompare(b.p.displayName);
      })
      .slice(0, limit);

    return rows.map(({ p, xp }, idx) => {
      const rank = idx + 1;
      const preview = this.getRewardPreviewForRank(category, rank);
      const cycleKeyForCheck =
        category === "weekly"
          ? targetWeekKey
          : targetMonthKey;
      const granted = state.entitlements.some(
        (e) =>
          e.userId === p.userId &&
          e.rewardCategory === category &&
          e.leaderboardCycle === cycleKeyForCheck &&
          (e.status === "active" || e.status === "expired")
      );
      return {
        rank,
        userId: p.userId,
        displayName: p.displayName,
        email: p.email,
        photoURL: p.photoURL,
        xp,
        lifetimeXp: p.lifetimeXp,
        level: p.level,
        badgeTitle: p.badgeTitle,
        rewardPreview: preview.label,
        proDays: preview.proDays,
        plusDays: preview.plusDays,
        hasDualReward: preview.proDays > 0 && preview.plusDays > 0,
        rewardStatus: granted
          ? "granted"
          : preview.proDays > 0 || preview.plusDays > 0
            ? "eligible"
            : "none",
      };
    });
  }

  public getRewardPreviewForRank(
    category: LeaderboardCategory,
    rank: number
  ): { label: string; proDays: number; plusDays: number } {
    const cfg = this.loadState().config;
    if (category === "weekly") {
      const rule = cfg.weeklyRules.find((r) => r.rank === rank && r.enabled);
      if (!rule) return { label: "—", proDays: 0, plusDays: 0 };
      const label = `${rule.membershipType.toUpperCase()} (${rule.durationHours}h / ${rule.durationDays}d)`;
      return {
        label,
        proDays: rule.membershipType === "pro" ? rule.durationDays : 0,
        plusDays: rule.membershipType === "plus" ? rule.durationDays : 0,
      };
    }
    if (category === "monthly") {
      const rule = cfg.monthlyRules.find((r) => r.rank === rank && r.enabled);
      if (!rule) return { label: "—", proDays: 0, plusDays: 0 };
      return {
        label: `${rule.membershipType.toUpperCase()} (${rule.durationDays}d)`,
        proDays: rule.membershipType === "pro" ? rule.durationDays : 0,
        plusDays: rule.membershipType === "plus" ? rule.durationDays : 0,
      };
    }
    const rule = cfg.overallRules.find((r) => r.rank === rank && r.enabled);
    if (!rule) return { label: "—", proDays: 0, plusDays: 0 };
    if (rule.proDays > 0 && rule.plusDays > 0) {
      return {
        label: `PRO ${rule.proDays}d + PLUS ${rule.plusDays}d`,
        proDays: rule.proDays,
        plusDays: rule.plusDays,
      };
    }
    if (rule.proDays > 0) {
      return { label: `PRO (${rule.proDays}d)`, proDays: rule.proDays, plusDays: 0 };
    }
    if (rule.plusDays > 0) {
      return { label: `PLUS (${rule.plusDays}d)`, proDays: 0, plusDays: rule.plusDays };
    }
    return { label: "—", proDays: 0, plusDays: 0 };
  }

  // ==========================================================================
  // Independent Paid & Bonus Reward Entitlement Engine (Protected Dual Ledger)
  // ==========================================================================

  /**
   * Mirrors a verified paid PLUS or PRO subscription (from Firestore / verified payment /
   * authorized admin action) into the separate `paidEntitlements` ledger.
   *
   * STRICT GUARANTEES:
   * - Purchased PLUS (`purchased_plus`) and Purchased PRO (`purchased_pro`) are stored separately.
   * - Distinct purchases (by referenceId or activation date) are NEVER overwritten, preserving full purchase history.
   * - Leaderboard reward operations NEVER call this method and NEVER mutate paid records.
   */
  public syncVerifiedPaidSubscription(
    input: {
      userId: string;
      userName?: string;
      userEmail?: string;
      membershipType: RewardMembershipType;
      billingCycle?: "weekly" | "monthly" | "yearly" | "custom" | "none";
      referenceId?: string;
      amountPaidInr?: number;
      paymentProvider?: string;
      activatedAt?: string;
      expiresAt?: string;
      status?: "active" | "expired" | "revoked" | "pending" | "failed";
      verifiedVia?: PaidMembershipRecord["verifiedVia"];
      actorLabel?: string;
    },
    nowMs: number = Date.now()
  ): PaidMembershipRecord | null {
    const uid = String(input.userId || "").trim();
    if (!uid || (input.membershipType !== "plus" && input.membershipType !== "pro")) {
      return null;
    }

    const state = this.loadState();
    const nowIso = new Date(nowMs).toISOString();
    const activatedAt =
      input.activatedAt && Number.isFinite(Date.parse(input.activatedAt))
        ? new Date(Date.parse(input.activatedAt)).toISOString()
        : nowIso;
    const expMs = input.expiresAt ? Date.parse(input.expiresAt) : NaN;
    if (!Number.isFinite(expMs)) {
      return null;
    }
    const expiresAt = new Date(expMs).toISOString();
    const computedStatus: PaidMembershipRecord["status"] =
      input.status === "revoked" || input.status === "failed" || input.status === "pending"
        ? input.status
        : expMs > nowMs
          ? "active"
          : "expired";

    const bucket: PaidMembershipRecord["entitlementBucket"] =
      input.membershipType === "pro" ? "purchased_pro" : "purchased_plus";
    const refId =
      String(input.referenceId || "").trim() ||
      `PAID:${input.membershipType.toUpperCase()}:${uid.slice(0, 12)}:${activatedAt.slice(0, 10)}`;

    const existing = state.paidEntitlements.find(
      (p) =>
        p.userId === uid &&
        p.membershipType === input.membershipType &&
        (p.referenceId === refId || p.activatedAt === activatedAt)
    );

    const participant = state.participants[uid];
    const resolvedName =
      String(input.userName || "").trim() ||
      participant?.displayName ||
      existing?.userName ||
      "Student";
    const resolvedEmail =
      String(input.userEmail || "").trim() || participant?.email || existing?.userEmail;

    if (existing) {
      const changed =
        existing.expiresAt !== expiresAt ||
        existing.status !== computedStatus ||
        existing.billingCycle !== (input.billingCycle || existing.billingCycle) ||
        existing.referenceId !== refId;

      if (changed) {
        const prev = {
          expiresAt: existing.expiresAt,
          status: existing.status,
          referenceId: existing.referenceId,
        };
        existing.userName = resolvedName;
        existing.userEmail = resolvedEmail;
        existing.expiresAt = expiresAt;
        existing.status = computedStatus;
        existing.referenceId = refId;
        if (input.billingCycle) existing.billingCycle = input.billingCycle;
        if (typeof input.amountPaidInr === "number") existing.amountPaidInr = input.amountPaidInr;
        if (input.paymentProvider) existing.paymentProvider = input.paymentProvider;
        existing.updatedAt = nowIso;
        existing.auditHistory.push({
          at: nowIso,
          actor: input.actorLabel || input.verifiedVia || "verified_firestore_sync",
          action: "verified_paid_sync",
          note: `Synced verified paid ${input.membershipType.toUpperCase()} (${computedStatus}, expires ${formatIstDateTime(expMs)})`,
        });
        this.saveState();
        this.appendAuditLog({
          adminId: "system_paid_sync",
          adminEmail: input.actorLabel || "verified_firestore_sync",
          role: "system",
          action: "SYNC_VERIFIED_PAID_MEMBERSHIP",
          targetType: "paid_membership",
          targetId: existing.id,
          previousValue: prev,
          updatedValue: {
            userId: uid,
            membershipType: existing.membershipType,
            entitlementBucket: existing.entitlementBucket,
            expiresAt: existing.expiresAt,
            status: existing.status,
            referenceId: existing.referenceId,
          },
          status: "success",
        });
      }
      return existing;
    }

    const record: PaidMembershipRecord = {
      id: makeId("paid"),
      userId: uid,
      userName: resolvedName.slice(0, 80),
      userEmail: resolvedEmail,
      membershipType: input.membershipType,
      entitlementSource: "PAID",
      entitlementBucket: bucket,
      billingCycle: input.billingCycle || "monthly",
      referenceId: refId,
      amountPaidInr: typeof input.amountPaidInr === "number" ? input.amountPaidInr : undefined,
      paymentProvider: input.paymentProvider,
      activatedAt,
      expiresAt,
      status: computedStatus,
      verifiedVia: input.verifiedVia || "firestore_subscription",
      createdAt: nowIso,
      updatedAt: nowIso,
      auditHistory: [
        {
          at: nowIso,
          actor: input.actorLabel || input.verifiedVia || "verified_firestore_sync",
          action: "recorded_paid_membership",
          note: `Recorded verified paid ${input.membershipType.toUpperCase()} (${bucket}) ref ${refId}`,
        },
      ],
    };

    state.paidEntitlements.unshift(record);
    this.saveState();
    this.appendAuditLog({
      adminId: "system_paid_sync",
      adminEmail: input.actorLabel || "verified_firestore_sync",
      role: "system",
      action: "RECORD_VERIFIED_PAID_MEMBERSHIP",
      targetType: "paid_membership",
      targetId: record.id,
      updatedValue: {
        userId: uid,
        membershipType: record.membershipType,
        entitlementBucket: record.entitlementBucket,
        referenceId: record.referenceId,
        activatedAt: record.activatedAt,
        expiresAt: record.expiresAt,
        status: record.status,
      },
      status: "success",
    });
    return record;
  }

  public syncVerifiedPaidBatch(
    records: Array<{
      userId: string;
      userName?: string;
      userEmail?: string;
      membershipType: RewardMembershipType;
      billingCycle?: "weekly" | "monthly" | "yearly" | "custom" | "none";
      referenceId?: string;
      amountPaidInr?: number;
      paymentProvider?: string;
      activatedAt?: string;
      expiresAt?: string;
      status?: "active" | "expired" | "revoked" | "pending" | "failed";
      verifiedVia?: PaidMembershipRecord["verifiedVia"];
    }>,
    actor: AdminActor
  ): { synced: number } {
    this.assertPermission(actor, "view_dashboard");
    let synced = 0;
    for (const item of records) {
      const saved = this.syncVerifiedPaidSubscription({
        ...item,
        actorLabel: actor.adminEmail,
      });
      if (saved) synced++;
    }
    return { synced };
  }

  public listPaidEntitlements(userId?: string): PaidMembershipRecord[] {
    const all = this.loadState().paidEntitlements;
    return userId ? all.filter((p) => p.userId === userId) : all;
  }

  public reconcileExpiredEntitlements(nowMs: number = Date.now(), onlyUserId?: string): number {
    const state = this.loadState();
    let changed = 0;
    const nowIso = new Date(nowMs).toISOString();

    for (const ent of state.entitlements) {
      if (onlyUserId && ent.userId !== onlyUserId) continue;
      if (ent.status === "active") {
        const expMs = Date.parse(ent.expiresAt);
        if (Number.isFinite(expMs) && nowMs >= expMs) {
          ent.status = "expired";
          ent.updatedAt = nowIso;
          ent.auditHistory.push({
            at: nowIso,
            actor: "system_reconciler",
            action: "expired",
            note: `Leaderboard reward expired automatically at ${formatIstDateTime(expMs)}; remaining valid paid membership (if any) automatically restored.`,
          });
          changed++;
        }
      }
    }

    // Separately update expired status on paid records without ever mutating expiresAt
    for (const paid of state.paidEntitlements) {
      if (onlyUserId && paid.userId !== onlyUserId) continue;
      if (paid.status === "active") {
        const expMs = Date.parse(paid.expiresAt);
        if (Number.isFinite(expMs) && nowMs >= expMs) {
          paid.status = "expired";
          paid.updatedAt = nowIso;
          paid.auditHistory.push({
            at: nowIso,
            actor: "system_reconciler",
            action: "paid_expired",
            note: `Paid ${paid.membershipType.toUpperCase()} subscription reached scheduled expiry at ${formatIstDateTime(expMs)}`,
          });
          changed++;
        }
      }
    }

    if (changed > 0) {
      this.saveState();
    }
    return changed;
  }

  public computeEffectiveMembership(
    userId: string,
    paidSubscriptionInput?: Partial<PaidSubscriptionSnapshot> | null,
    nowMs: number = Date.now()
  ): UserEffectiveMembershipSummary {
    this.reconcileExpiredEntitlements(nowMs, userId);
    const state = this.loadState();

    // 1. Collect ALL separate PAID membership records for this user (purchased_pro + purchased_plus)
    const storedPaidRecords = state.paidEntitlements
      .filter((p) => p.userId === userId)
      .sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt));

    const effectivePaidList: PaidMembershipRecord[] = [...storedPaidRecords];

    // Also evaluate live verified Firestore snapshot (without overwriting/mutating stored history)
    const rawLivePaidPlan: EffectivePlanTier =
      paidSubscriptionInput?.plan === "pro" || paidSubscriptionInput?.plan === "plus"
        ? paidSubscriptionInput.plan
        : "free";
    const livePaidExpMs = paidSubscriptionInput?.expiresAt
      ? Date.parse(paidSubscriptionInput.expiresAt)
      : NaN;
    const livePaidNotExpired = !Number.isFinite(livePaidExpMs) || livePaidExpMs > nowMs;
    const isLivePaidActive =
      Boolean(paidSubscriptionInput?.isPaidActive) ||
      (rawLivePaidPlan !== "free" &&
        paidSubscriptionInput?.status === "active" &&
        paidSubscriptionInput?.paymentStatus === "paid" &&
        livePaidNotExpired);

    if (isLivePaidActive && (rawLivePaidPlan === "pro" || rawLivePaidPlan === "plus")) {
      const liveExpIso = Number.isFinite(livePaidExpMs)
        ? new Date(livePaidExpMs).toISOString()
        : new Date(nowMs + 30 * DAY_MS).toISOString();
      const liveStartIso =
        paidSubscriptionInput?.startsAt && Number.isFinite(Date.parse(paidSubscriptionInput.startsAt))
          ? new Date(Date.parse(paidSubscriptionInput.startsAt)).toISOString()
          : new Date(nowMs).toISOString();
      const alreadyMirrored = effectivePaidList.some(
        (p) =>
          p.membershipType === rawLivePaidPlan &&
          p.status === "active" &&
          Math.abs(Date.parse(p.expiresAt) - Date.parse(liveExpIso)) < 60_000
      );
      if (!alreadyMirrored) {
        effectivePaidList.unshift({
          id: `live_paid_${rawLivePaidPlan}_${userId.slice(0, 8)}`,
          userId,
          userName: state.participants[userId]?.displayName || "Student",
          userEmail: state.participants[userId]?.email,
          membershipType: rawLivePaidPlan,
          entitlementSource: "PAID",
          entitlementBucket: rawLivePaidPlan === "pro" ? "purchased_pro" : "purchased_plus",
          billingCycle:
            paidSubscriptionInput?.billingCycle === "weekly" ||
            paidSubscriptionInput?.billingCycle === "monthly" ||
            paidSubscriptionInput?.billingCycle === "yearly"
              ? paidSubscriptionInput.billingCycle
              : "custom",
          referenceId:
            paidSubscriptionInput?.referenceId || `FIRESTORE:${rawLivePaidPlan.toUpperCase()}`,
          activatedAt: liveStartIso,
          expiresAt: liveExpIso,
          status: "active",
          verifiedVia: "firestore_subscription",
          createdAt: liveStartIso,
          updatedAt: liveStartIso,
          auditHistory: [],
        });
      }
    }

    const activePaidRecords = effectivePaidList
      .filter((p) => p.status === "active" && Date.parse(p.expiresAt) > nowMs)
      .sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt));

    const activePaidPro = activePaidRecords.find((p) => p.membershipType === "pro") ?? null;
    const activePaidPlus = activePaidRecords.find((p) => p.membershipType === "plus") ?? null;

    const paidPlanTier: EffectivePlanTier = activePaidPro
      ? "pro"
      : activePaidPlus
        ? "plus"
        : "free";
    const isPaidActive = paidPlanTier !== "free";
    const highestPaidRecord = activePaidPro || activePaidPlus || null;

    const paidSubscription: PaidSubscriptionSnapshot = {
      plan: paidPlanTier,
      status: highestPaidRecord ? "active" : paidSubscriptionInput?.status || "none",
      paymentStatus: highestPaidRecord ? "paid" : paidSubscriptionInput?.paymentStatus || "unpaid",
      billingCycle: highestPaidRecord?.billingCycle || paidSubscriptionInput?.billingCycle,
      startsAt: highestPaidRecord?.activatedAt || paidSubscriptionInput?.startsAt,
      expiresAt: highestPaidRecord?.expiresAt || paidSubscriptionInput?.expiresAt,
      referenceId: highestPaidRecord?.referenceId || paidSubscriptionInput?.referenceId,
      isPaidActive,
    };

    // 2. Collect ALL separate LEADERBOARD_REWARD entitlements (Weekly / Monthly / Overall / Manual)
    const userEntitlements = state.entitlements
      .filter((e) => e.userId === userId)
      .map(normalizeRewardRecord)
      .sort((a, b) => Date.parse(b.activatedAt) - Date.parse(a.activatedAt));

    const weeklyRewards = userEntitlements.filter((e) => e.rewardCategory === "weekly");
    const monthlyRewards = userEntitlements.filter((e) => e.rewardCategory === "monthly");
    const overallRewards = userEntitlements.filter((e) => e.rewardCategory === "overall");

    const activeEntitlements = userEntitlements.filter(
      (e) =>
        e.status === "active" &&
        Date.parse(e.expiresAt) > nowMs &&
        Date.parse(e.activatedAt) <= nowMs
    );
    const activeProEntitlements = activeEntitlements
      .filter((e) => e.membershipType === "pro")
      .sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt));
    const activePlusEntitlements = activeEntitlements
      .filter((e) => e.membershipType === "plus")
      .sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt));

    const expiredEntitlements = userEntitlements.filter((e) => e.status === "expired");
    const revokedOrFailedEntitlements = userEntitlements.filter(
      (e) => e.status === "revoked" || e.status === "failed" || e.status === "pending"
    );

    const proExpiresAt = activeProEntitlements[0]?.expiresAt ?? null;
    const plusExpiresAt = activePlusEntitlements[0]?.expiresAt ?? null;

    // 3. Highest valid entitlement priority: PRO > PLUS > FREE
    //    NEVER overwrite, downgrade, shorten, or interrupt an existing paid subscription!
    let rewardPlan: EffectivePlanTier = "free";
    if (activeProEntitlements.length > 0) rewardPlan = "pro";
    else if (activePlusEntitlements.length > 0) rewardPlan = "plus";

    const effectivePlan: EffectivePlanTier =
      planWeight(paidPlanTier) >= planWeight(rewardPlan) ? paidPlanTier : rewardPlan;

    const effectiveSource: UserEffectiveMembershipSummary["effectiveSource"] =
      effectivePlan === "free"
        ? "free"
        : planWeight(paidPlanTier) >= planWeight(rewardPlan) && isPaidActive
          ? "paid_subscription"
          : "leaderboard_reward";

    const restoresToPlan: EffectivePlanTier = paidPlanTier;
    const hasDualActive = activeProEntitlements.length > 0 && activePlusEntitlements.length > 0;

    let protectedPaidNote = "No active paid subscription on file.";
    if (activePaidPro && activePaidPlus) {
      protectedPaidNote = `Paid PRO (valid until ${formatIstDateTime(
        activePaidPro.expiresAt
      )}) & Paid PLUS (valid until ${formatIstDateTime(
        activePaidPlus.expiresAt
      )}) are safely protected and never modified by leaderboard rewards.`;
    } else if (activePaidPro) {
      protectedPaidNote = `Paid PRO subscription (valid until ${formatIstDateTime(
        activePaidPro.expiresAt
      )}) is protected — leaderboard rewards never overwrite, downgrade, shorten, or reset it.`;
    } else if (activePaidPlus) {
      protectedPaidNote = `Paid PLUS subscription (valid until ${formatIstDateTime(
        activePaidPlus.expiresAt
      )}) is protected — automatically restored after any higher bonus reward expires.`;
    }

    let transitionMessage = "No active leaderboard reward entitlements.";
    if (activePaidPro && activeEntitlements.length > 0) {
      transitionMessage = `Your Paid PRO subscription (until ${formatIstDateTime(
        activePaidPro.expiresAt
      )}) stays active & uninterrupted while your leaderboard bonus reward is tracked separately.`;
    } else if (activePaidPlus && activeProEntitlements.length > 0 && proExpiresAt) {
      transitionMessage = `Bonus PRO reward active until ${formatIstDateTime(
        proExpiresAt
      )}. Upon expiry, your Paid PLUS plan (until ${formatIstDateTime(
        activePaidPlus.expiresAt
      )}) restores automatically without any extra payment.`;
    } else if (hasDualActive && proExpiresAt && plusExpiresAt) {
      const proMs = Date.parse(proExpiresAt);
      const plusMs = Date.parse(plusExpiresAt);
      if (plusMs > proMs) {
        transitionMessage = `Dual Active: PRO is active until ${formatIstDateTime(
          proMs
        )}. After PRO expires, your PLUS membership continues automatically until ${formatIstDateTime(
          plusMs
        )} (${formatRemainingDuration(plusMs, proMs)} after PRO).`;
      } else {
        transitionMessage = `Dual Active: PRO & PLUS are both active until ${formatIstDateTime(
          proMs
        )}, after which your ${restoresToPlan.toUpperCase()} membership resumes automatically.`;
      }
    } else if (activeProEntitlements.length > 0 && proExpiresAt) {
      transitionMessage = `PRO reward active until ${formatIstDateTime(
        proExpiresAt
      )}. Automatically restores ${restoresToPlan.toUpperCase()} plan upon expiry.`;
    } else if (activePlusEntitlements.length > 0 && plusExpiresAt) {
      transitionMessage = `PLUS reward active until ${formatIstDateTime(
        plusExpiresAt
      )}. Automatically restores ${restoresToPlan.toUpperCase()} plan upon expiry.`;
    } else if (isPaidActive && highestPaidRecord) {
      transitionMessage = `Your Paid ${paidPlanTier.toUpperCase()} subscription is active and protected until ${formatIstDateTime(
        highestPaidRecord.expiresAt
      )}.`;
    }

    return {
      userId,
      effectivePlan,
      effectiveSource,
      paidProtectionActive: isPaidActive,
      protectedPaidNote,
      paidSubscription,
      activePaidPro,
      activePaidPlus,
      paidEntitlements: effectivePaidList,
      activeProEntitlements,
      activePlusEntitlements,
      activeEntitlements,
      expiredEntitlements,
      revokedOrFailedEntitlements,
      allEntitlements: userEntitlements,
      weeklyRewards,
      monthlyRewards,
      overallRewards,
      hasDualActive,
      proExpiresAt,
      plusExpiresAt,
      transitionMessage,
      restoresToPlan,
      evaluatedAt: new Date(nowMs).toISOString(),
    };
  }

  /**
   * Internal idempotent entitlement creator. Prevents duplicate grants per
   * (userId, rewardCategory, leaderboardCycle, membershipType).
   * STRICTLY creates `LEADERBOARD_REWARD` records ONLY — NEVER modifies `paidEntitlements`.
   */
  private createEntitlementIdempotent(params: {
    userId: string;
    userName: string;
    userEmail?: string;
    rewardCategory: RewardCategory;
    leaderboardCycle: string;
    rank: number;
    membershipType: RewardMembershipType;
    durationDays: number;
    durationHours: number;
    activatedAtMs: number;
    expiresAtMs: number;
    source: MembershipEntitlementRecord["source"];
    dualGroupId?: string;
    actorLabel: string;
    nowMs: number;
    previousPlanSnapshot?: EffectivePlanTier;
  }): { record: MembershipEntitlementRecord; created: boolean } {
    const state = this.loadState();
    const idempotencyKey = `${params.userId}::${params.rewardCategory}::${params.leaderboardCycle}::${params.membershipType}`;
    const existing = state.entitlements.find(
      (e) => e.idempotencyKey === idempotencyKey && e.status !== "failed"
    );
    if (existing) {
      return { record: normalizeRewardRecord(existing), created: false };
    }

    const nowIso = new Date(params.nowMs).toISOString();
    const status: MembershipEntitlementRecord["status"] =
      params.nowMs >= params.expiresAtMs ? "expired" : "active";

    // Snapshot user's current paid plan (read-only; NEVER mutates paid records)
    const activePaid = state.paidEntitlements.filter(
      (p) => p.userId === params.userId && p.status === "active" && Date.parse(p.expiresAt) > params.nowMs
    );
    const snapshotPaidTier: EffectivePlanTier = activePaid.some((p) => p.membershipType === "pro")
      ? "pro"
      : activePaid.some((p) => p.membershipType === "plus")
        ? "plus"
        : params.previousPlanSnapshot ?? "free";

    const record: MembershipEntitlementRecord = {
      id: makeId("ent"),
      userId: params.userId,
      userName: params.userName,
      userEmail: params.userEmail,
      rewardCategory: params.rewardCategory,
      leaderboardCycle: params.leaderboardCycle,
      rank: params.rank,
      membershipType: params.membershipType,
      entitlementSource: "LEADERBOARD_REWARD",
      entitlementBucket: rewardCategoryToBucket(params.rewardCategory),
      referenceId: `${params.rewardCategory.toUpperCase()}:${params.leaderboardCycle}:R${params.rank}`,
      durationDays: params.durationDays,
      durationHours: params.durationHours,
      activatedAt: new Date(params.activatedAtMs).toISOString(),
      expiresAt: new Date(params.expiresAtMs).toISOString(),
      status,
      source: params.source,
      idempotencyKey,
      dualGroupId: params.dualGroupId,
      previousPlanSnapshot: snapshotPaidTier,
      createdAt: nowIso,
      updatedAt: nowIso,
      auditHistory: [
        {
          at: nowIso,
          actor: params.actorLabel,
          action: "granted",
          note: `${params.membershipType.toUpperCase()} bonus reward granted for ${params.rewardCategory} Rank #${params.rank} (${params.leaderboardCycle}). Existing paid plan (${snapshotPaidTier.toUpperCase()}) untouched.`,
        },
      ],
    };
    state.entitlements.unshift(record);
    return { record, created: true };
  }

  private issueWinnerCertificate(params: {
    userId: string;
    winnerName: string;
    category: LeaderboardCategory;
    cycleKey: string;
    cycleLabel: string;
    rank: number;
    xp: number;
    membershipAwarded: string;
    achievementDateIso: string;
  }): RewardCertificateRecord {
    const state = this.loadState();
    const existing = state.certificates.find(
      (c) =>
        c.userId === params.userId &&
        c.category === params.category &&
        c.cycleKey === params.cycleKey &&
        c.status === "active"
    );
    if (existing) return existing;

    const certCfg = state.config.certificates;
    const templateLevel =
      params.category === "overall"
        ? certCfg.defaultOverallTemplateLevel
        : params.category === "monthly"
          ? certCfg.defaultMonthlyTemplateLevel
          : certCfg.defaultWeeklyTemplateLevel;

    const verifySeed = crypto
      .createHash("sha256")
      .update(`${params.userId}:${params.category}:${params.cycleKey}:${params.rank}`)
      .digest("hex")
      .slice(0, 10)
      .toUpperCase();

    const cert: RewardCertificateRecord = {
      id: makeId("cert"),
      verificationCode: `NS-${params.category.slice(0, 2).toUpperCase()}-${verifySeed}`,
      userId: params.userId,
      winnerName: params.winnerName,
      category: params.category,
      cycleKey: params.cycleKey,
      cycleLabel: params.cycleLabel,
      rank: params.rank,
      xp: params.xp,
      membershipAwarded: params.membershipAwarded,
      templateLevel,
      achievementDate: params.achievementDateIso,
      issuedAt: new Date().toISOString(),
      status: "active",
      founderName: certCfg.founderName,
    };
    state.certificates.unshift(cert);
    return cert;
  }

  private upsertHallOfFameWinner(params: {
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
    achievedAtIso: string;
  }): HallOfFameEntry {
    const state = this.loadState();
    const existing = state.hallOfFame.find(
      (h) =>
        h.category === params.category &&
        h.cycleKey === params.cycleKey &&
        h.userId === params.userId
    );
    if (existing) {
      existing.rank = params.rank;
      existing.xp = params.xp;
      existing.membershipSummary = params.membershipSummary;
      if (params.certificateId) existing.certificateId = params.certificateId;
      existing.updatedAt = new Date().toISOString();
      return existing;
    }
    const entry: HallOfFameEntry = {
      id: makeId("hof"),
      category: params.category,
      cycleKey: params.cycleKey,
      cycleLabel: params.cycleLabel,
      rank: params.rank,
      userId: params.userId,
      winnerName: params.winnerName,
      photoURL: params.photoURL,
      xp: params.xp,
      membershipSummary: params.membershipSummary,
      certificateId: params.certificateId,
      status: "published",
      achievedAt: params.achievedAtIso,
      updatedAt: new Date().toISOString(),
    };
    state.hallOfFame.unshift(entry);
    return entry;
  }

  private dispatchTemplatedNotification(params: {
    templateId: NotificationTemplateConfig["id"];
    userId: string;
    userName: string;
    category: RewardCategory | "system";
    vars: Record<string, string | number>;
    entitlementId?: string;
    certificateId?: string;
    nowMs: number;
  }): RewardNotificationRecord | null {
    const state = this.loadState();
    const template = state.config.notifications.find((t) => t.id === params.templateId);
    if (!template || !template.enabled) return null;

    const nowIso = new Date(params.nowMs).toISOString();
    const notif: RewardNotificationRecord = {
      id: makeId("ntf"),
      templateId: params.templateId,
      userId: params.userId,
      userName: params.userName,
      title: interpolateTemplate(template.titleTemplate, params.vars),
      message: interpolateTemplate(template.bodyTemplate, params.vars),
      category: params.category,
      entitlementId: params.entitlementId,
      certificateId: params.certificateId,
      status: "delivered",
      deliveredAt: nowIso,
      read: false,
      createdAt: nowIso,
    };
    state.notifications.unshift(notif);
    if (state.notifications.length > 5000) {
      state.notifications.length = 5000;
    }
    return notif;
  }

  // ==========================================================================
  // Part 1, 2, 3 & 6 — Fixed-Window IST Cycle Finalizers & Automatic Scheduler
  // ==========================================================================

  public finalizeWeeklyCycle(
    cycleKey: string,
    nowMs: number = Date.now(),
    triggeredBy = "scheduler"
  ): {
    snapshot: LeaderboardCycleSnapshot;
    log: SchedulerRunLog;
    alreadyProcessed: boolean;
  } {
    const state = this.loadState();
    this.reconcileExpiredEntitlements(nowMs);

    const existingSnap = state.cycleSnapshots.find(
      (s) => s.category === "weekly" && s.cycleKey === cycleKey
    );
    if (existingSnap) {
      const log: SchedulerRunLog = {
        id: makeId("sch"),
        jobType: "weekly_finalization",
        cycleKey,
        scheduledForIst: formatIstDateTime(getWeeklyRewardWindowIst(cycleKey, 48).startsAtMs),
        executedAtIst: formatIstDateTime(nowMs),
        executedAtIso: new Date(nowMs).toISOString(),
        status: "already_processed",
        rewardsGranted: 0,
        certificatesIssued: 0,
        notificationsSent: 0,
        expiredReconciled: 0,
        details: `Weekly cycle ${cycleKey} was already finalized.`,
        triggeredBy,
      };
      return { snapshot: existingSnap, log, alreadyProcessed: true };
    }

    const enabledRules = state.config.weeklyRules
      .filter((r) => r.enabled)
      .sort((a, b) => a.rank - b.rank);
    const maxHours = enabledRules.reduce((m, r) => Math.max(m, r.durationHours), 48);
    const fixedWindow = getWeeklyRewardWindowIst(cycleKey, maxHours);
    const cycleLabel = formatCycleLabel("weekly", cycleKey);
    const rankings = this.getLeaderboardRankings("weekly", { cycleKey, limit: 100, nowMs });

    // Strict Fixed-Window Enforcement: Do NOT extend rewards if scheduler runs after window expired!
    if (nowMs >= fixedWindow.expiresAtMs) {
      const snapshotStatus: LeaderboardCycleSnapshot["status"] =
        state.config.recoveryPolicy === "admin_review" ? "missed_review" : "missed_skipped";
      const winners: CycleWinnerSnapshot[] = enabledRules
        .map((rule): CycleWinnerSnapshot | null => {
          const entry = rankings.find((r) => r.rank === rule.rank);
          if (!entry) return null;
          return {
            rank: rule.rank,
            userId: entry.userId,
            displayName: entry.displayName,
            email: entry.email,
            xp: entry.xp,
            proDays: rule.membershipType === "pro" ? rule.durationDays : 0,
            plusDays: rule.membershipType === "plus" ? rule.durationDays : 0,
            entitlementIds: [],
            rewardStatus: "skipped_expired",
          };
        })
        .filter((x): x is CycleWinnerSnapshot => x !== null);

      const snapshot: LeaderboardCycleSnapshot = {
        id: makeId("cyc"),
        category: "weekly",
        cycleKey,
        cycleLabel,
        finalizedAt: new Date(nowMs).toISOString(),
        scheduledStartAt: new Date(fixedWindow.startsAtMs).toISOString(),
        scheduledEndAt: new Date(fixedWindow.expiresAtMs).toISOString(),
        status: snapshotStatus,
        winners,
        totalParticipants: rankings.length,
        triggeredBy,
      };
      const log: SchedulerRunLog = {
        id: makeId("sch"),
        jobType: "weekly_finalization",
        cycleKey,
        scheduledForIst: formatIstDateTime(fixedWindow.startsAtMs),
        executedAtIst: formatIstDateTime(nowMs),
        executedAtIso: new Date(nowMs).toISOString(),
        status: snapshotStatus,
        rewardsGranted: 0,
        certificatesIssued: 0,
        notificationsSent: 0,
        expiredReconciled: 0,
        details: `Missed fixed weekly window (${formatIstDateTime(
          fixedWindow.startsAtMs
        )} → ${formatIstDateTime(fixedWindow.expiresAtMs)}). Policy '${
          state.config.recoveryPolicy
        }' applied; rewards NOT extended.`,
        triggeredBy,
      };
      state.cycleSnapshots.unshift(snapshot);
      state.schedulerLogs.unshift(log);
      this.saveState();
      return { snapshot, log, alreadyProcessed: false };
    }

    let rewardsGranted = 0;
    let certificatesIssued = 0;
    let notificationsSent = 0;
    const winners: CycleWinnerSnapshot[] = [];

    for (const rule of enabledRules) {
      const entry = rankings.find((r) => r.rank === rule.rank);
      if (!entry) continue;

      const ruleWindow = getWeeklyRewardWindowIst(cycleKey, rule.durationHours);
      const entIds: string[] = [];

      if (state.config.automaticActivationEnabled) {
        const { record, created } = this.createEntitlementIdempotent({
          userId: entry.userId,
          userName: entry.displayName,
          userEmail: entry.email,
          rewardCategory: "weekly",
          leaderboardCycle: cycleKey,
          rank: rule.rank,
          membershipType: rule.membershipType,
          durationDays: rule.durationDays,
          durationHours: rule.durationHours,
          activatedAtMs: ruleWindow.startsAtMs,
          expiresAtMs: ruleWindow.expiresAtMs,
          source: triggeredBy === "scheduler" ? "scheduler" : "admin_manual",
          actorLabel: triggeredBy,
          nowMs,
        });
        entIds.push(record.id);
        if (created) rewardsGranted++;
      }

      const rewardLabel = `${rule.membershipType.toUpperCase()} (${rule.durationHours} Hours / ${rule.durationDays} Days)`;
      const cert = this.issueWinnerCertificate({
        userId: entry.userId,
        winnerName: entry.displayName,
        category: "weekly",
        cycleKey,
        cycleLabel,
        rank: rule.rank,
        xp: entry.xp,
        membershipAwarded: rewardLabel,
        achievementDateIso: new Date(ruleWindow.startsAtMs).toISOString(),
      });
      certificatesIssued++;

      this.upsertHallOfFameWinner({
        category: "weekly",
        cycleKey,
        cycleLabel,
        rank: rule.rank,
        userId: entry.userId,
        winnerName: entry.displayName,
        photoURL: entry.photoURL,
        xp: entry.xp,
        membershipSummary: rewardLabel,
        certificateId: cert.id,
        achievedAtIso: new Date(ruleWindow.startsAtMs).toISOString(),
      });

      // Only send notifications after backend confirmation of entitlement & certificate
      const n1 = this.dispatchTemplatedNotification({
        templateId: "weekly_winner",
        userId: entry.userId,
        userName: entry.displayName,
        category: "weekly",
        entitlementId: entIds[0],
        certificateId: cert.id,
        nowMs,
        vars: {
          name: entry.displayName,
          rank: rule.rank,
          cycle: cycleLabel,
          reward: rewardLabel,
          membership: rule.membershipType.toUpperCase(),
          activatedAt: formatIstDateTime(ruleWindow.startsAtMs),
          expiresAt: formatIstDateTime(ruleWindow.expiresAtMs),
          category: "Weekly Leaderboard",
        },
      });
      if (n1) notificationsSent++;

      const n2 = this.dispatchTemplatedNotification({
        templateId: "certificate_issued",
        userId: entry.userId,
        userName: entry.displayName,
        category: "weekly",
        certificateId: cert.id,
        nowMs,
        vars: {
          name: entry.displayName,
          rank: rule.rank,
          cycle: cycleLabel,
          category: "Weekly Leaderboard",
        },
      });
      if (n2) notificationsSent++;

      winners.push({
        rank: rule.rank,
        userId: entry.userId,
        displayName: entry.displayName,
        email: entry.email,
        xp: entry.xp,
        proDays: rule.membershipType === "pro" ? rule.durationDays : 0,
        plusDays: rule.membershipType === "plus" ? rule.durationDays : 0,
        entitlementIds: entIds,
        certificateId: cert.id,
        rewardStatus: "granted",
      });
    }

    const snapshot: LeaderboardCycleSnapshot = {
      id: makeId("cyc"),
      category: "weekly",
      cycleKey,
      cycleLabel,
      finalizedAt: new Date(nowMs).toISOString(),
      scheduledStartAt: new Date(fixedWindow.startsAtMs).toISOString(),
      scheduledEndAt: new Date(fixedWindow.expiresAtMs).toISOString(),
      status: "completed",
      winners,
      totalParticipants: rankings.length,
      triggeredBy,
    };
    const log: SchedulerRunLog = {
      id: makeId("sch"),
      jobType: "weekly_finalization",
      cycleKey,
      scheduledForIst: formatIstDateTime(fixedWindow.startsAtMs),
      executedAtIst: formatIstDateTime(nowMs),
      executedAtIso: new Date(nowMs).toISOString(),
      status: "success",
      rewardsGranted,
      certificatesIssued,
      notificationsSent,
      expiredReconciled: 0,
      details: `Weekly cycle ${cycleLabel} finalized for Top ${winners.length} winners (${formatIstDateTime(
        fixedWindow.startsAtMs
      )} → ${formatIstDateTime(fixedWindow.expiresAtMs)}).`,
      triggeredBy,
    };

    state.cycleSnapshots.unshift(snapshot);
    state.schedulerLogs.unshift(log);
    this.saveState();
    return { snapshot, log, alreadyProcessed: false };
  }

  /**
   * Runs on the 1st of every month at 12:00 AM IST:
   * 1) Finalizes previous month's Monthly Top 10 rewards (#1-#3 PRO 7d, #4-#5 PLUS 7d, #6-#10 PLUS 2d)
   * 2) Retrieves verified Overall Lifetime Top 10 and grants Dual Simultaneous PRO + PLUS rewards:
   *    #1 PRO 10d + PLUS 10d | #2-#3 PRO 7d + PLUS 10d | #4-#5 PRO 2d + PLUS 7d | #6-#10 PLUS 7d
   *    (NEVER resets Lifetime XP!)
   */
  public finalizeMonthlyAndOverallCycle(
    cycleKey: string,
    nowMs: number = Date.now(),
    triggeredBy = "scheduler"
  ): {
    monthlySnapshot: LeaderboardCycleSnapshot;
    overallSnapshot: LeaderboardCycleSnapshot;
    log: SchedulerRunLog;
    alreadyProcessed: boolean;
  } {
    const state = this.loadState();
    this.reconcileExpiredEntitlements(nowMs);

    const existingMonthly = state.cycleSnapshots.find(
      (s) => s.category === "monthly" && s.cycleKey === cycleKey
    );
    const existingOverall = state.cycleSnapshots.find(
      (s) => s.category === "overall" && s.cycleKey === cycleKey
    );
    if (existingMonthly && existingOverall) {
      const log: SchedulerRunLog = {
        id: makeId("sch"),
        jobType: "monthly_and_overall_finalization",
        cycleKey,
        scheduledForIst: formatIstDateTime(getMonthlyRewardActivationIstMs(cycleKey)),
        executedAtIst: formatIstDateTime(nowMs),
        executedAtIso: new Date(nowMs).toISOString(),
        status: "already_processed",
        rewardsGranted: 0,
        certificatesIssued: 0,
        notificationsSent: 0,
        expiredReconciled: 0,
        details: `Monthly & Overall cycle ${cycleKey} was already finalized.`,
        triggeredBy,
      };
      return {
        monthlySnapshot: existingMonthly,
        overallSnapshot: existingOverall,
        log,
        alreadyProcessed: true,
      };
    }

    const activationMs = getMonthlyRewardActivationIstMs(cycleKey);
    const monthlyLabel = formatCycleLabel("monthly", cycleKey);
    const overallLabel = formatCycleLabel("overall", cycleKey);
    const monthlyRankings = this.getLeaderboardRankings("monthly", { cycleKey, limit: 100, nowMs });
    const overallRankings = this.getLeaderboardRankings("overall", { cycleKey, limit: 100, nowMs });

    let rewardsGranted = 0;
    let certificatesIssued = 0;
    let notificationsSent = 0;

    // --- PART 2: MONTHLY TOP 10 ---
    const monthlyWinners: CycleWinnerSnapshot[] = [];
    const enabledMonthlyRules = state.config.monthlyRules
      .filter((r) => r.enabled)
      .sort((a, b) => a.rank - b.rank);

    for (const rule of enabledMonthlyRules) {
      const entry = monthlyRankings.find((r) => r.rank === rule.rank);
      if (!entry) continue;

      const expiresAtMs = activationMs + rule.durationDays * DAY_MS;
      const isLateExpired = nowMs >= expiresAtMs;
      const entIds: string[] = [];

      if (!isLateExpired && state.config.automaticActivationEnabled) {
        const { record, created } = this.createEntitlementIdempotent({
          userId: entry.userId,
          userName: entry.displayName,
          userEmail: entry.email,
          rewardCategory: "monthly",
          leaderboardCycle: cycleKey,
          rank: rule.rank,
          membershipType: rule.membershipType,
          durationDays: rule.durationDays,
          durationHours: rule.durationDays * 24,
          activatedAtMs: activationMs,
          expiresAtMs,
          source: triggeredBy === "scheduler" ? "scheduler" : "admin_manual",
          actorLabel: triggeredBy,
          nowMs,
        });
        entIds.push(record.id);
        if (created) rewardsGranted++;
      }

      const rewardLabel = `${rule.membershipType.toUpperCase()} (${rule.durationDays} Days)`;
      let certId: string | undefined;
      if (!isLateExpired) {
        const cert = this.issueWinnerCertificate({
          userId: entry.userId,
          winnerName: entry.displayName,
          category: "monthly",
          cycleKey,
          cycleLabel: monthlyLabel,
          rank: rule.rank,
          xp: entry.xp,
          membershipAwarded: rewardLabel,
          achievementDateIso: new Date(activationMs).toISOString(),
        });
        certId = cert.id;
        certificatesIssued++;

        this.upsertHallOfFameWinner({
          category: "monthly",
          cycleKey,
          cycleLabel: monthlyLabel,
          rank: rule.rank,
          userId: entry.userId,
          winnerName: entry.displayName,
          photoURL: entry.photoURL,
          xp: entry.xp,
          membershipSummary: rewardLabel,
          certificateId: cert.id,
          achievedAtIso: new Date(activationMs).toISOString(),
        });

        const n = this.dispatchTemplatedNotification({
          templateId: "monthly_winner",
          userId: entry.userId,
          userName: entry.displayName,
          category: "monthly",
          entitlementId: entIds[0],
          certificateId: cert.id,
          nowMs,
          vars: {
            name: entry.displayName,
            rank: rule.rank,
            cycle: monthlyLabel,
            reward: rewardLabel,
            membership: rule.membershipType.toUpperCase(),
            activatedAt: formatIstDateTime(activationMs),
            expiresAt: formatIstDateTime(expiresAtMs),
            category: "Monthly Leaderboard",
          },
        });
        if (n) notificationsSent++;
      }

      monthlyWinners.push({
        rank: rule.rank,
        userId: entry.userId,
        displayName: entry.displayName,
        email: entry.email,
        xp: entry.xp,
        proDays: rule.membershipType === "pro" ? rule.durationDays : 0,
        plusDays: rule.membershipType === "plus" ? rule.durationDays : 0,
        entitlementIds: entIds,
        certificateId: certId,
        rewardStatus: isLateExpired ? "skipped_expired" : "granted",
      });
    }

    // --- PART 3: OVERALL LIFETIME TOP 10 (SIMULTANEOUS DUAL PRO + PLUS) ---
    const overallWinners: CycleWinnerSnapshot[] = [];
    const enabledOverallRules = state.config.overallRules
      .filter((r) => r.enabled)
      .sort((a, b) => a.rank - b.rank);

    for (const rule of enabledOverallRules) {
      const entry = overallRankings.find((r) => r.rank === rule.rank);
      if (!entry) continue;

      const entIds: string[] = [];
      const dualGroupId =
        rule.proDays > 0 && rule.plusDays > 0
          ? `dual_${cycleKey}_${entry.userId}_r${rule.rank}`
          : undefined;

      // Exact simultaneous activation timestamp for both PRO and PLUS!
      const proExpiresAtMs = rule.proDays > 0 ? activationMs + rule.proDays * DAY_MS : 0;
      const plusExpiresAtMs = rule.plusDays > 0 ? activationMs + rule.plusDays * DAY_MS : 0;
      const maxWindowEndMs = Math.max(proExpiresAtMs, plusExpiresAtMs);
      const isCompletelyExpired = maxWindowEndMs > 0 && nowMs >= maxWindowEndMs;

      if (!isCompletelyExpired && state.config.automaticActivationEnabled) {
        if (rule.proDays > 0 && nowMs < proExpiresAtMs) {
          const { record, created } = this.createEntitlementIdempotent({
            userId: entry.userId,
            userName: entry.displayName,
            userEmail: entry.email,
            rewardCategory: "overall",
            leaderboardCycle: cycleKey,
            rank: rule.rank,
            membershipType: "pro",
            durationDays: rule.proDays,
            durationHours: rule.proDays * 24,
            activatedAtMs: activationMs,
            expiresAtMs: proExpiresAtMs,
            source: triggeredBy === "scheduler" ? "scheduler" : "admin_manual",
            dualGroupId,
            actorLabel: triggeredBy,
            nowMs,
          });
          entIds.push(record.id);
          if (created) rewardsGranted++;
        }

        if (rule.plusDays > 0 && nowMs < plusExpiresAtMs) {
          const { record, created } = this.createEntitlementIdempotent({
            userId: entry.userId,
            userName: entry.displayName,
            userEmail: entry.email,
            rewardCategory: "overall",
            leaderboardCycle: cycleKey,
            rank: rule.rank,
            membershipType: "plus",
            durationDays: rule.plusDays,
            durationHours: rule.plusDays * 24,
            activatedAtMs: activationMs,
            expiresAtMs: plusExpiresAtMs,
            source: triggeredBy === "scheduler" ? "scheduler" : "admin_manual",
            dualGroupId,
            actorLabel: triggeredBy,
            nowMs,
          });
          entIds.push(record.id);
          if (created) rewardsGranted++;
        }
      }

      const rewardLabel =
        rule.proDays > 0 && rule.plusDays > 0
          ? `Dual PRO (${rule.proDays}d) + PLUS (${rule.plusDays}d)`
          : rule.proDays > 0
            ? `PRO (${rule.proDays} Days)`
            : `PLUS (${rule.plusDays} Days)`;

      let certId: string | undefined;
      if (!isCompletelyExpired) {
        const cert = this.issueWinnerCertificate({
          userId: entry.userId,
          winnerName: entry.displayName,
          category: "overall",
          cycleKey,
          cycleLabel: overallLabel,
          rank: rule.rank,
          xp: entry.lifetimeXp,
          membershipAwarded: rewardLabel,
          achievementDateIso: new Date(activationMs).toISOString(),
        });
        certId = cert.id;
        certificatesIssued++;

        this.upsertHallOfFameWinner({
          category: "overall",
          cycleKey,
          cycleLabel: overallLabel,
          rank: rule.rank,
          userId: entry.userId,
          winnerName: entry.displayName,
          photoURL: entry.photoURL,
          xp: entry.lifetimeXp,
          membershipSummary: rewardLabel,
          certificateId: cert.id,
          achievedAtIso: new Date(activationMs).toISOString(),
        });

        const n1 = this.dispatchTemplatedNotification({
          templateId: "overall_winner",
          userId: entry.userId,
          userName: entry.displayName,
          category: "overall",
          entitlementId: entIds[0],
          certificateId: cert.id,
          nowMs,
          vars: {
            name: entry.displayName,
            rank: rule.rank,
            cycle: overallLabel,
            reward: rewardLabel,
            activatedAt: formatIstDateTime(activationMs),
            expiresAt: formatIstDateTime(maxWindowEndMs),
            category: "Overall Lifetime Leaderboard",
          },
        });
        if (n1) notificationsSent++;

        const n2 = this.dispatchTemplatedNotification({
          templateId: "hall_of_fame",
          userId: entry.userId,
          userName: entry.displayName,
          category: "overall",
          certificateId: cert.id,
          nowMs,
          vars: {
            name: entry.displayName,
            rank: rule.rank,
            cycle: overallLabel,
          },
        });
        if (n2) notificationsSent++;
      }

      overallWinners.push({
        rank: rule.rank,
        userId: entry.userId,
        displayName: entry.displayName,
        email: entry.email,
        xp: entry.lifetimeXp,
        proDays: rule.proDays,
        plusDays: rule.plusDays,
        entitlementIds: entIds,
        certificateId: certId,
        rewardStatus: isCompletelyExpired ? "skipped_expired" : "granted",
      });
    }

    const anyMonthlySkipped =
      monthlyWinners.length > 0 && monthlyWinners.every((w) => w.rewardStatus === "skipped_expired");
    const anyOverallSkipped =
      overallWinners.length > 0 && overallWinners.every((w) => w.rewardStatus === "skipped_expired");

    const monthlySnapshot: LeaderboardCycleSnapshot = existingMonthly || {
      id: makeId("cyc"),
      category: "monthly",
      cycleKey,
      cycleLabel: monthlyLabel,
      finalizedAt: new Date(nowMs).toISOString(),
      scheduledStartAt: new Date(activationMs).toISOString(),
      status: anyMonthlySkipped ? "missed_skipped" : "completed",
      winners: monthlyWinners,
      totalParticipants: monthlyRankings.length,
      triggeredBy,
    };

    const overallSnapshot: LeaderboardCycleSnapshot = existingOverall || {
      id: makeId("cyc"),
      category: "overall",
      cycleKey,
      cycleLabel: overallLabel,
      finalizedAt: new Date(nowMs).toISOString(),
      scheduledStartAt: new Date(activationMs).toISOString(),
      status: anyOverallSkipped ? "missed_skipped" : "completed",
      winners: overallWinners,
      totalParticipants: overallRankings.length,
      triggeredBy,
    };

    if (!existingMonthly) state.cycleSnapshots.unshift(monthlySnapshot);
    if (!existingOverall) state.cycleSnapshots.unshift(overallSnapshot);

    const log: SchedulerRunLog = {
      id: makeId("sch"),
      jobType: "monthly_and_overall_finalization",
      cycleKey,
      scheduledForIst: formatIstDateTime(activationMs),
      executedAtIst: formatIstDateTime(nowMs),
      executedAtIso: new Date(nowMs).toISOString(),
      status: anyMonthlySkipped && anyOverallSkipped ? "missed_skipped" : "success",
      rewardsGranted,
      certificatesIssued,
      notificationsSent,
      expiredReconciled: 0,
      details: `Finalized Monthly (${monthlyWinners.length} winners) & Overall Lifetime Dual (${overallWinners.length} winners) for ${monthlyLabel}.`,
      triggeredBy,
    };
    state.schedulerLogs.unshift(log);
    this.saveState();

    return { monthlySnapshot, overallSnapshot, log, alreadyProcessed: false };
  }

  /**
   * Automatic IST Scheduler tick (called on boot + every 60s in server.ts).
   * Safe & idempotent: only finalizes completed previous cycles when their IST
   * activation boundary has arrived.
   */
  public runScheduledCheck(nowMs: number = Date.now()): {
    expiredReconciled: number;
    weeklyRan: boolean;
    monthlyAndOverallRan: boolean;
  } {
    const state = this.loadState();
    const expiredReconciled = this.reconcileExpiredEntitlements(nowMs);
    if (!state.config.schedulerEnabled) {
      return { expiredReconciled, weeklyRan: false, monthlyAndOverallRan: false };
    }

    let weeklyRan = false;
    let monthlyAndOverallRan = false;

    const prevWeekKey = getPreviousWeeklyCycleKey(nowMs);
    const prevWeekWindow = getWeeklyRewardWindowIst(prevWeekKey, 48);
    const hasPrevWeekParticipants = Object.values(state.participants).some(
      (p) => p.weeklyCycleKey === prevWeekKey && p.weeklyXp > 0
    );
    const prevWeekDone = state.cycleSnapshots.some(
      (s) => s.category === "weekly" && s.cycleKey === prevWeekKey
    );
    if (!prevWeekDone && hasPrevWeekParticipants && nowMs >= prevWeekWindow.startsAtMs) {
      this.finalizeWeeklyCycle(prevWeekKey, nowMs, "scheduler");
      weeklyRan = true;
    }

    const prevMonthKey = getPreviousMonthlyCycleKey(nowMs);
    const prevMonthStartMs = getMonthlyRewardActivationIstMs(prevMonthKey);
    const hasPrevMonthOrLifetimeParticipants = Object.values(state.participants).some(
      (p) => (p.monthlyCycleKey === prevMonthKey && p.monthlyXp > 0) || p.lifetimeXp > 0
    );
    const prevMonthDone =
      state.cycleSnapshots.some((s) => s.category === "monthly" && s.cycleKey === prevMonthKey) &&
      state.cycleSnapshots.some((s) => s.category === "overall" && s.cycleKey === prevMonthKey);
    if (!prevMonthDone && hasPrevMonthOrLifetimeParticipants && nowMs >= prevMonthStartMs) {
      this.finalizeMonthlyAndOverallCycle(prevMonthKey, nowMs, "scheduler");
      monthlyAndOverallRan = true;
    }

    return { expiredReconciled, weeklyRan, monthlyAndOverallRan };
  }

  // ==========================================================================
  // Part 5 — Admin Control Center Operations (Config, Users, HOF, CMS, Certs, RBAC)
  // ==========================================================================

  public getConfig(): RewardSystemConfig {
    return structuredClone(this.loadState().config);
  }

  public getConfigVersions(): RewardConfigVersionEntry[] {
    return structuredClone(this.loadState().configVersions);
  }

  public updateRewardConfig(
    nextConfigInput: RewardSystemConfig,
    actor: AdminActor,
    summary = "Updated reward configuration"
  ): RewardSystemConfig {
    this.assertPermission(actor, "edit_reward_config");
    const errors = validateRewardConfig(nextConfigInput);
    if (errors.length > 0) {
      this.appendAuditLog({
        adminId: actor.adminId,
        adminEmail: actor.adminEmail,
        role: actor.role,
        action: "UPDATE_REWARD_CONFIG",
        targetType: "reward_config",
        targetId: "global",
        reason: errors.join(" | "),
        status: "failure",
      });
      throw new Error(errors.join(" "));
    }

    const state = this.loadState();
    const prevConfig = structuredClone(state.config);
    const nextVersion = (state.config.version || 1) + 1;
    const nowIso = new Date().toISOString();

    const merged: RewardSystemConfig = {
      ...structuredClone(nextConfigInput),
      version: nextVersion,
      updatedAt: nowIso,
      updatedBy: actor.adminEmail,
      timezone: "Asia/Kolkata",
    };

    state.config = merged;
    state.configVersions.unshift({
      version: nextVersion,
      savedAt: nowIso,
      savedBy: actor.adminEmail,
      summary: summary.trim() || `Version ${nextVersion} saved`,
      config: structuredClone(merged),
    });
    if (state.configVersions.length > 40) {
      state.configVersions.length = 40;
    }
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "UPDATE_REWARD_CONFIG",
      targetType: "reward_config",
      targetId: `v${nextVersion}`,
      previousValue: { version: prevConfig.version },
      updatedValue: { version: nextVersion, summary },
      reason: summary,
      status: "success",
    });

    return structuredClone(merged);
  }

  public rollbackRewardConfig(targetVersion: number, actor: AdminActor): RewardSystemConfig {
    this.assertPermission(actor, "edit_reward_config");
    const state = this.loadState();
    const found = state.configVersions.find((v) => v.version === targetVersion);
    if (!found) {
      throw new Error(`Config version v${targetVersion} not found.`);
    }
    return this.updateRewardConfig(
      found.config,
      actor,
      `Rolled back reward configuration to v${targetVersion}`
    );
  }

  public resetRewardConfigToDefault(actor: AdminActor): RewardSystemConfig {
    this.assertPermission(actor, "edit_reward_config");
    const fresh = buildDefaultRewardConfig(actor.adminEmail);
    return this.updateRewardConfig(fresh, actor, "Reset reward configuration to factory defaults");
  }

  public manualGrantEntitlement(
    input: {
      userId: string;
      userName: string;
      userEmail?: string;
      rewardCategory: RewardCategory;
      leaderboardCycle?: string;
      rank?: number;
      membershipType: RewardMembershipType;
      durationDays: number;
      durationHours?: number;
      reason: string;
      nowMs?: number;
    },
    actor: AdminActor
  ): MembershipEntitlementRecord {
    this.assertPermission(actor, "manage_user_rewards");
    const uid = String(input.userId || "").trim();
    if (!uid) throw new Error("userId is required.");
    if (input.membershipType !== "pro" && input.membershipType !== "plus") {
      throw new Error("membershipType must be 'pro' or 'plus'.");
    }
    const hours =
      typeof input.durationHours === "number" && input.durationHours > 0
        ? Math.min(24 * 90, Math.floor(input.durationHours))
        : Math.min(24 * 90, Math.max(1, Math.floor(input.durationDays * 24)));
    const days = Number((hours / 24).toFixed(2));
    const nowMs = input.nowMs ?? Date.now();
    const expiresAtMs = nowMs + hours * HOUR_MS;
    const cycleKey =
      input.leaderboardCycle?.trim() ||
      `manual-${new Date(nowMs).toISOString().slice(0, 10)}-${crypto.randomBytes(2).toString("hex")}`;

    const state = this.loadState();
    const nowIso = new Date(nowMs).toISOString();
    const record: MembershipEntitlementRecord = {
      id: makeId("ent"),
      userId: uid,
      userName: (input.userName || "Student").trim().slice(0, 80),
      userEmail: input.userEmail,
      rewardCategory: input.rewardCategory || "manual",
      leaderboardCycle: cycleKey,
      rank: Math.max(0, Math.floor(Number(input.rank) || 0)),
      membershipType: input.membershipType,
      entitlementSource: "LEADERBOARD_REWARD",
      entitlementBucket: rewardCategoryToBucket(input.rewardCategory || "manual"),
      referenceId: `${(input.rewardCategory || "manual").toUpperCase()}:${cycleKey}:R${Math.max(
        0,
        Math.floor(Number(input.rank) || 0)
      )}`,
      durationDays: days,
      durationHours: hours,
      activatedAt: nowIso,
      expiresAt: new Date(expiresAtMs).toISOString(),
      status: "active",
      source: "admin_manual",
      idempotencyKey: `${uid}::${input.rewardCategory || "manual"}::${cycleKey}::${input.membershipType}::${nowMs}`,
      createdAt: nowIso,
      updatedAt: nowIso,
      auditHistory: [
        {
          at: nowIso,
          actor: actor.adminEmail,
          action: "manual_grant",
          note: `${input.reason || "Authorized admin reward grant"} (Paid subscriptions protected & untouched)`,
        },
      ],
    };

    state.entitlements.unshift(record);
    this.dispatchTemplatedNotification({
      templateId: "reward_activated",
      userId: uid,
      userName: record.userName,
      category: record.rewardCategory,
      entitlementId: record.id,
      nowMs,
      vars: {
        name: record.userName,
        membership: record.membershipType.toUpperCase(),
        category: record.rewardCategory,
        rank: record.rank || "Special",
        expiresAt: formatIstDateTime(expiresAtMs),
      },
    });
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "MANUAL_GRANT_ENTITLEMENT",
      targetType: "entitlement",
      targetId: record.id,
      updatedValue: {
        userId: uid,
        membershipType: record.membershipType,
        durationHours: hours,
        expiresAt: record.expiresAt,
      },
      reason: input.reason || "Authorized admin reward grant",
      status: "success",
    });

    return record;
  }

  public revokeEntitlement(
    entitlementId: string,
    reason: string,
    actor: AdminActor,
    nowMs: number = Date.now()
  ): MembershipEntitlementRecord {
    this.assertPermission(actor, "manage_user_rewards");
    const state = this.loadState();

    // Hard Paid Membership Protection Guard: never allow reward revocation to touch a PAID record!
    if (state.paidEntitlements.some((p) => p.id === entitlementId)) {
      this.appendAuditLog({
        adminId: actor.adminId,
        adminEmail: actor.adminEmail,
        role: actor.role,
        action: "BLOCKED_REWARD_REVOKE_ON_PAID",
        targetType: "paid_membership",
        targetId: entitlementId,
        reason: "Paid subscriptions cannot be revoked via leaderboard reward controls.",
        status: "failure",
      });
      const err = new Error(
        "Protected Paid Membership: paid subscriptions cannot be cancelled or modified through leaderboard reward controls."
      ) as Error & { statusCode?: number };
      err.statusCode = 403;
      throw err;
    }

    const ent = state.entitlements.find((e) => e.id === entitlementId);
    if (!ent) throw new Error("Leaderboard reward entitlement not found.");

    const prevStatus = ent.status;
    const nowIso = new Date(nowMs).toISOString();
    ent.status = "revoked";
    ent.revokedAt = nowIso;
    ent.revokedBy = actor.adminEmail;
    ent.revokeReason = reason.trim() || "Revoked by Admin";
    ent.updatedAt = nowIso;
    ent.auditHistory.push({
      at: nowIso,
      actor: actor.adminEmail,
      action: "revoked",
      note: `${ent.revokeReason} (Paid subscriptions unaffected)`,
    });
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "REVOKE_ENTITLEMENT",
      targetType: "entitlement",
      targetId: ent.id,
      previousValue: { status: prevStatus },
      updatedValue: { status: "revoked", userId: ent.userId, membershipType: ent.membershipType },
      reason: ent.revokeReason,
      status: "success",
    });
    return ent;
  }

  public editEntitlement(
    entitlementId: string,
    patch: { expiresAt?: string; membershipType?: RewardMembershipType; reason: string },
    actor: AdminActor
  ): MembershipEntitlementRecord {
    this.assertPermission(actor, "manage_user_rewards");
    const state = this.loadState();

    // Hard Paid Membership Protection Guard: never allow reward edits to touch a PAID record!
    if (state.paidEntitlements.some((p) => p.id === entitlementId)) {
      this.appendAuditLog({
        adminId: actor.adminId,
        adminEmail: actor.adminEmail,
        role: actor.role,
        action: "BLOCKED_REWARD_EDIT_ON_PAID",
        targetType: "paid_membership",
        targetId: entitlementId,
        reason: "Paid subscriptions cannot be edited via leaderboard reward controls.",
        status: "failure",
      });
      const err = new Error(
        "Protected Paid Membership: paid subscriptions cannot be shortened, extended, or modified through leaderboard reward controls."
      ) as Error & { statusCode?: number };
      err.statusCode = 403;
      throw err;
    }

    const ent = state.entitlements.find((e) => e.id === entitlementId);
    if (!ent) throw new Error("Leaderboard reward entitlement not found.");
    if (ent.status === "revoked") {
      throw new Error("Cannot edit a revoked entitlement.");
    }

    const prev = { expiresAt: ent.expiresAt, membershipType: ent.membershipType, status: ent.status };
    const nowIso = new Date().toISOString();
    if (patch.membershipType === "pro" || patch.membershipType === "plus") {
      ent.membershipType = patch.membershipType;
    }
    if (patch.expiresAt) {
      const expMs = Date.parse(patch.expiresAt);
      if (!Number.isFinite(expMs)) throw new Error("Invalid expiresAt timestamp.");
      ent.expiresAt = new Date(expMs).toISOString();
      ent.status = expMs > Date.now() ? "active" : "expired";
    }
    ent.updatedAt = nowIso;
    ent.auditHistory.push({
      at: nowIso,
      actor: actor.adminEmail,
      action: "edited",
      note: patch.reason || "Updated by admin",
    });
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "EDIT_ENTITLEMENT",
      targetType: "entitlement",
      targetId: ent.id,
      previousValue: prev,
      updatedValue: { expiresAt: ent.expiresAt, membershipType: ent.membershipType, status: ent.status },
      reason: patch.reason || "Admin edit",
      status: "success",
    });
    return ent;
  }

  public retryFailedEntitlement(entitlementId: string, actor: AdminActor): MembershipEntitlementRecord {
    this.assertPermission(actor, "manage_user_rewards");
    const state = this.loadState();
    const ent = state.entitlements.find((e) => e.id === entitlementId);
    if (!ent) throw new Error("Entitlement not found.");
    if (ent.status !== "failed" && ent.status !== "pending") {
      throw new Error("Only failed or pending entitlements can be retried.");
    }

    const nowMs = Date.now();
    const expMs = Date.parse(ent.expiresAt);
    ent.status = Number.isFinite(expMs) && nowMs < expMs ? "active" : "expired";
    ent.source = "system_retry";
    ent.failureReason = undefined;
    ent.updatedAt = new Date(nowMs).toISOString();
    ent.auditHistory.push({
      at: ent.updatedAt,
      actor: actor.adminEmail,
      action: "retried",
      note: `Retried failed grant → ${ent.status}`,
    });
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "RETRY_FAILED_ENTITLEMENT",
      targetType: "entitlement",
      targetId: ent.id,
      updatedValue: { status: ent.status },
      status: "success",
    });
    return ent;
  }

  // --- Hall of Fame CRUD ---
  public listHallOfFame(includeUnpublished = false): HallOfFameEntry[] {
    const all = this.loadState().hallOfFame;
    return includeUnpublished ? all : all.filter((h) => h.status === "published");
  }

  public updateHallOfFameEntry(
    entryId: string,
    patch: { winnerName?: string; featuredNote?: string; status?: ContentStatus; membershipSummary?: string },
    actor: AdminActor
  ): HallOfFameEntry {
    this.assertPermission(actor, "manage_hall_of_fame");
    const state = this.loadState();
    const entry = state.hallOfFame.find((h) => h.id === entryId);
    if (!entry) throw new Error("Hall of Fame entry not found.");
    const prev = { winnerName: entry.winnerName, featuredNote: entry.featuredNote, status: entry.status };
    if (typeof patch.winnerName === "string" && patch.winnerName.trim()) {
      entry.winnerName = patch.winnerName.trim().slice(0, 80);
    }
    if (typeof patch.featuredNote === "string") {
      entry.featuredNote = patch.featuredNote.trim().slice(0, 240);
    }
    if (typeof patch.membershipSummary === "string" && patch.membershipSummary.trim()) {
      entry.membershipSummary = patch.membershipSummary.trim().slice(0, 120);
    }
    if (patch.status === "published" || patch.status === "draft" || patch.status === "archived") {
      entry.status = patch.status;
    }
    entry.updatedAt = new Date().toISOString();
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "UPDATE_HALL_OF_FAME",
      targetType: "hall_of_fame",
      targetId: entry.id,
      previousValue: prev,
      updatedValue: { winnerName: entry.winnerName, featuredNote: entry.featuredNote, status: entry.status },
      status: "success",
    });
    return entry;
  }

  // --- Certificates CRUD ---
  public listCertificates(userId?: string): RewardCertificateRecord[] {
    const all = this.loadState().certificates;
    return userId ? all.filter((c) => c.userId === userId) : all;
  }

  public updateCertificateRecord(
    certId: string,
    patch: {
      winnerName?: string;
      templateLevel?: number;
      customTitle?: string;
      customSubtitle?: string;
      status?: "active" | "revoked";
      revokeReason?: string;
    },
    actor: AdminActor
  ): RewardCertificateRecord {
    this.assertPermission(actor, "manage_certificates");
    const state = this.loadState();
    const cert = state.certificates.find((c) => c.id === certId);
    if (!cert) throw new Error("Certificate not found.");
    const prev = { winnerName: cert.winnerName, templateLevel: cert.templateLevel, status: cert.status };
    if (typeof patch.winnerName === "string" && patch.winnerName.trim()) {
      cert.winnerName = patch.winnerName.trim().slice(0, 80);
    }
    if (typeof patch.templateLevel === "number" && patch.templateLevel >= 1 && patch.templateLevel <= 10) {
      cert.templateLevel = Math.floor(patch.templateLevel);
    }
    if (typeof patch.customTitle === "string") cert.customTitle = patch.customTitle.trim().slice(0, 120);
    if (typeof patch.customSubtitle === "string") cert.customSubtitle = patch.customSubtitle.trim().slice(0, 180);
    if (patch.status === "revoked") {
      cert.status = "revoked";
      cert.revokedAt = new Date().toISOString();
      cert.revokedBy = actor.adminEmail;
      cert.revokeReason = patch.revokeReason?.trim() || "Revoked by Admin";
    } else if (patch.status === "active") {
      cert.status = "active";
      cert.revokedAt = undefined;
      cert.revokedBy = undefined;
      cert.revokeReason = undefined;
    }
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "UPDATE_CERTIFICATE",
      targetType: "certificate",
      targetId: cert.id,
      previousValue: prev,
      updatedValue: { winnerName: cert.winnerName, templateLevel: cert.templateLevel, status: cert.status },
      status: "success",
    });
    return cert;
  }

  public updateCertificateDisplayConfig(
    patch: Partial<CertificateDisplayConfig>,
    actor: AdminActor
  ): CertificateDisplayConfig {
    this.assertPermission(actor, "manage_certificates");
    const state = this.loadState();
    const prev = structuredClone(state.config.certificates);
    state.config.certificates = { ...state.config.certificates, ...patch };
    state.config.updatedAt = new Date().toISOString();
    state.config.updatedBy = actor.adminEmail;
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "UPDATE_CERTIFICATE_SETTINGS",
      targetType: "certificate",
      targetId: "global_settings",
      previousValue: prev,
      updatedValue: state.config.certificates,
      status: "success",
    });
    return structuredClone(state.config.certificates);
  }

  // --- Notifications Management ---
  public listNotifications(userId?: string): RewardNotificationRecord[] {
    const all = this.loadState().notifications;
    return userId ? all.filter((n) => n.userId === userId) : all;
  }

  public markNotificationRead(notificationId: string, userId: string): boolean {
    const state = this.loadState();
    const n = state.notifications.find((item) => item.id === notificationId && item.userId === userId);
    if (!n) return false;
    n.read = true;
    this.saveState();
    return true;
  }

  public updateNotificationTemplates(
    templates: NotificationTemplateConfig[],
    actor: AdminActor
  ): NotificationTemplateConfig[] {
    this.assertPermission(actor, "manage_notifications");
    const state = this.loadState();
    const prev = structuredClone(state.config.notifications);
    state.config.notifications = structuredClone(templates);
    state.config.updatedAt = new Date().toISOString();
    state.config.updatedBy = actor.adminEmail;
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "UPDATE_NOTIFICATION_TEMPLATES",
      targetType: "notification",
      targetId: "templates",
      previousValue: { count: prev.length },
      updatedValue: { count: templates.length },
      status: "success",
    });
    return structuredClone(state.config.notifications);
  }

  public sendAdminNotification(
    input: {
      userId: string;
      userName?: string;
      title: string;
      message: string;
      category?: RewardCategory | "system";
      scheduledFor?: string;
    },
    actor: AdminActor
  ): RewardNotificationRecord {
    this.assertPermission(actor, "manage_notifications");
    const state = this.loadState();
    const nowIso = new Date().toISOString();
    const isScheduled = Boolean(input.scheduledFor && Date.parse(input.scheduledFor) > Date.now());
    const rec: RewardNotificationRecord = {
      id: makeId("ntf"),
      templateId: "custom",
      userId: input.userId.trim(),
      userName: input.userName?.trim(),
      title: input.title.trim().slice(0, 140),
      message: input.message.trim().slice(0, 600),
      category: input.category || "system",
      status: isScheduled ? "scheduled" : "delivered",
      scheduledFor: isScheduled ? input.scheduledFor : undefined,
      deliveredAt: isScheduled ? undefined : nowIso,
      read: false,
      createdAt: nowIso,
    };
    state.notifications.unshift(rec);
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "SEND_ADMIN_NOTIFICATION",
      targetType: "notification",
      targetId: rec.id,
      updatedValue: { userId: rec.userId, title: rec.title, status: rec.status },
      status: "success",
    });
    return rec;
  }

  // --- App-Like Leaderboard CMS ---
  public updateCmsConfig(cms: LeaderboardCmsConfig, actor: AdminActor): LeaderboardCmsConfig {
    this.assertPermission(actor, "manage_cms");
    const state = this.loadState();
    const prev = structuredClone(state.config.cms);
    state.config.cms = structuredClone(cms);
    state.config.updatedAt = new Date().toISOString();
    state.config.updatedBy = actor.adminEmail;
    this.saveState();

    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "UPDATE_LEADERBOARD_CMS",
      targetType: "cms",
      targetId: "leaderboard_cms",
      previousValue: { pageTitle: prev.pageTitle },
      updatedValue: { pageTitle: cms.pageTitle },
      status: "success",
    });
    return structuredClone(state.config.cms);
  }

  public upsertCmsAnnouncement(
    announcement: Partial<LeaderboardCmsAnnouncement> & { title: string; message: string },
    actor: AdminActor
  ): LeaderboardCmsAnnouncement {
    this.assertPermission(actor, "manage_cms");
    const state = this.loadState();
    const nowIso = new Date().toISOString();
    const list = state.config.cms.announcements || [];
    const existing = announcement.id ? list.find((a) => a.id === announcement.id) : undefined;
    if (existing) {
      existing.title = announcement.title.trim().slice(0, 140);
      existing.message = announcement.message.trim().slice(0, 500);
      if (announcement.category) existing.category = announcement.category;
      if (announcement.status) existing.status = announcement.status;
      existing.updatedAt = nowIso;
      this.saveState();
      this.appendAuditLog({
        adminId: actor.adminId,
        adminEmail: actor.adminEmail,
        role: actor.role,
        action: "UPDATE_CMS_ANNOUNCEMENT",
        targetType: "cms",
        targetId: existing.id,
        updatedValue: { title: existing.title, status: existing.status },
        status: "success",
      });
      return existing;
    }

    const created: LeaderboardCmsAnnouncement = {
      id: makeId("ann"),
      title: announcement.title.trim().slice(0, 140),
      message: announcement.message.trim().slice(0, 500),
      category: announcement.category || "general",
      status: announcement.status || "published",
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.config.cms.announcements = [created, ...list];
    this.saveState();
    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "CREATE_CMS_ANNOUNCEMENT",
      targetType: "cms",
      targetId: created.id,
      updatedValue: { title: created.title, status: created.status },
      status: "success",
    });
    return created;
  }

  // --- Admin Roles Management ---
  public listAdminRoles(): AdminRoleAssignment[] {
    return structuredClone(this.loadState().adminRoles);
  }

  public upsertAdminRole(
    input: { email: string; displayName: string; role: AdminRole; active?: boolean },
    actor: AdminActor
  ): AdminRoleAssignment {
    this.assertPermission(actor, "manage_roles");
    const email = input.email.trim().toLowerCase();
    if (!email || !email.includes("@")) throw new Error("Valid admin email is required.");
    if (!ROLE_PERMISSIONS[input.role]) throw new Error("Invalid admin role.");

    const state = this.loadState();
    const nowIso = new Date().toISOString();
    const existing = state.adminRoles.find((r) => r.email.toLowerCase() === email);
    if (existing) {
      const prev = { role: existing.role, active: existing.active };
      existing.displayName = input.displayName.trim() || existing.displayName;
      existing.role = input.role;
      existing.active = input.active ?? true;
      existing.updatedAt = nowIso;
      this.saveState();
      this.appendAuditLog({
        adminId: actor.adminId,
        adminEmail: actor.adminEmail,
        role: actor.role,
        action: "UPDATE_ADMIN_ROLE",
        targetType: "admin_role",
        targetId: email,
        previousValue: prev,
        updatedValue: { role: existing.role, active: existing.active },
        status: "success",
      });
      return existing;
    }

    const created: AdminRoleAssignment = {
      id: makeId("role"),
      email,
      displayName: input.displayName.trim() || email,
      role: input.role,
      active: input.active ?? true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.adminRoles.push(created);
    this.saveState();
    this.appendAuditLog({
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      role: actor.role,
      action: "CREATE_ADMIN_ROLE",
      targetType: "admin_role",
      targetId: email,
      updatedValue: { role: created.role, active: created.active },
      status: "success",
    });
    return created;
  }

  // --- Read Queries & Analytics ---
  public getCycleSnapshots(category?: LeaderboardCategory): LeaderboardCycleSnapshot[] {
    const all = this.loadState().cycleSnapshots;
    return category ? all.filter((s) => s.category === category) : all;
  }

  public getSchedulerLogs(limit = 50): SchedulerRunLog[] {
    return this.loadState().schedulerLogs.slice(0, limit);
  }

  public getAuditLogs(options?: { search?: string; targetType?: string; limit?: number }): RewardAuditLogEntry[] {
    let logs = this.loadState().auditLogs;
    if (options?.targetType && options.targetType !== "all") {
      logs = logs.filter((l) => l.targetType === options.targetType);
    }
    if (options?.search?.trim()) {
      const q = options.search.trim().toLowerCase();
      logs = logs.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          l.adminEmail.toLowerCase().includes(q) ||
          l.targetId.toLowerCase().includes(q) ||
          (l.reason || "").toLowerCase().includes(q)
      );
    }
    return logs.slice(0, options?.limit ?? 200);
  }

  public exportAuditLogsCsv(): string {
    const logs = this.loadState().auditLogs;
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = [
      "ID",
      "Timestamp",
      "Admin Email",
      "Role",
      "Action",
      "Target Type",
      "Target ID",
      "Status",
      "Reason",
    ].join(",");
    const rows = logs.map((l) =>
      [
        escape(l.id),
        escape(l.timestamp),
        escape(l.adminEmail),
        escape(l.role),
        escape(l.action),
        escape(l.targetType),
        escape(l.targetId),
        escape(l.status),
        escape(l.reason || ""),
      ].join(",")
    );
    return [header, ...rows].join("\n");
  }

  public searchUserRewards(query: string): Array<{
    participant: LeaderboardParticipantRecord;
    summary: UserEffectiveMembershipSummary;
    certificates: RewardCertificateRecord[];
  }> {
    const state = this.loadState();
    this.reconcileExpiredEntitlements();
    const q = query.trim().toLowerCase();
    const knownUserIds = new Set<string>(Object.keys(state.participants));
    for (const ent of state.entitlements) knownUserIds.add(ent.userId);
    for (const paid of state.paidEntitlements) knownUserIds.add(paid.userId);

    const results: Array<{
      participant: LeaderboardParticipantRecord;
      summary: UserEffectiveMembershipSummary;
      certificates: RewardCertificateRecord[];
    }> = [];

    for (const uid of knownUserIds) {
      const p: LeaderboardParticipantRecord = state.participants[uid] || {
        userId: uid,
        displayName:
          state.entitlements.find((e) => e.userId === uid)?.userName ||
          state.paidEntitlements.find((e) => e.userId === uid)?.userName ||
          "Student",
        email:
          state.entitlements.find((e) => e.userId === uid)?.userEmail ||
          state.paidEntitlements.find((e) => e.userId === uid)?.userEmail,
        lifetimeXp: 0,
        weeklyXp: 0,
        weeklyCycleKey: getCurrentWeeklyCycleKey(),
        monthlyXp: 0,
        monthlyCycleKey: getCurrentMonthlyCycleKey(),
        level: 1,
        badgeTitle: "Bronze Learner",
        quizzesCompleted: 0,
        notesSaved: 0,
        streakDays: 0,
        updatedAt: new Date().toISOString(),
      };

      if (
        q &&
        !p.userId.toLowerCase().includes(q) &&
        !p.displayName.toLowerCase().includes(q) &&
        !(p.email || "").toLowerCase().includes(q)
      ) {
        continue;
      }

      results.push({
        participant: p,
        summary: this.computeEffectiveMembership(uid),
        certificates: state.certificates.filter((c) => c.userId === uid),
      });
    }

    return results.sort((a, b) => b.participant.lifetimeXp - a.participant.lifetimeXp).slice(0, 100);
  }

  public getDashboardAnalytics(
    totalRegisteredUsersOverride?: number,
    activeUsersOverride?: number
  ): AdminRewardsDashboardAnalytics {
    const nowMs = Date.now();
    this.reconcileExpiredEntitlements(nowMs);
    const state = this.loadState();
    const participants = Object.values(state.participants);
    const currentWeekKey = getCurrentWeeklyCycleKey(nowMs);
    const currentMonthKey = getCurrentMonthlyCycleKey(nowMs);

    const totalXpEarned = participants.reduce((sum, p) => sum + p.lifetimeXp, 0);
    const weeklyActiveParticipants = participants.filter(
      (p) => p.weeklyCycleKey === currentWeekKey && p.weeklyXp > 0
    ).length;
    const monthlyActiveParticipants = participants.filter(
      (p) => p.monthlyCycleKey === currentMonthKey && p.monthlyXp > 0
    ).length;
    const lifetimeTopPerformers = participants.filter((p) => p.lifetimeXp > 0).length;

    const ents = state.entitlements;
    const paidList = state.paidEntitlements;
    const activeProEntitlements = ents.filter(
      (e) => e.status === "active" && e.membershipType === "pro"
    ).length;
    const activePlusEntitlements = ents.filter(
      (e) => e.status === "active" && e.membershipType === "plus"
    ).length;
    const activePaidProCount = paidList.filter(
      (p) => p.status === "active" && p.membershipType === "pro" && Date.parse(p.expiresAt) > nowMs
    ).length;
    const activePaidPlusCount = paidList.filter(
      (p) => p.status === "active" && p.membershipType === "plus" && Date.parse(p.expiresAt) > nowMs
    ).length;
    const totalPaidRecords = paidList.length;
    const expiredRewards = ents.filter((e) => e.status === "expired").length;
    const pendingRewards = ents.filter((e) => e.status === "pending").length;
    const failedRewards = ents.filter((e) => e.status === "failed").length;
    const revokedRewards = ents.filter((e) => e.status === "revoked").length;

    const categories: RewardCategory[] = ["weekly", "monthly", "overall", "manual"];
    const categoryDistribution = categories.map((cat) => {
      const subset = ents.filter((e) => e.rewardCategory === cat);
      const pro = subset.filter((e) => e.membershipType === "pro").length;
      const plus = subset.filter((e) => e.membershipType === "plus").length;
      return {
        category: cat.charAt(0).toUpperCase() + cat.slice(1),
        pro,
        plus,
        total: subset.length,
      };
    });

    const cycleTrend = state.cycleSnapshots
      .slice(0, 8)
      .reverse()
      .map((s) => ({
        label: `${s.category.slice(0, 1).toUpperCase()}:${s.cycleKey}`,
        rewards: s.winners.reduce((sum, w) => sum + w.entitlementIds.length, 0),
        participants: s.totalParticipants,
        certificates: s.winners.filter((w) => Boolean(w.certificateId)).length,
      }));

    return {
      totalRegisteredUsers: Math.max(totalRegisteredUsersOverride ?? 0, participants.length),
      activeUsers: Math.max(activeUsersOverride ?? 0, weeklyActiveParticipants),
      totalXpEarned,
      weeklyActiveParticipants,
      monthlyActiveParticipants,
      lifetimeTopPerformers,
      totalRewardsDistributed: ents.length,
      activeProEntitlements,
      activePlusEntitlements,
      activePaidProCount,
      activePaidPlusCount,
      totalPaidRecords,
      expiredRewards,
      pendingRewards,
      failedRewards,
      revokedRewards,
      totalCertificatesGenerated: state.certificates.length,
      activeCertificates: state.certificates.filter((c) => c.status === "active").length,
      hallOfFameCount: state.hallOfFame.length,
      publishedHallOfFameCount: state.hallOfFame.filter((h) => h.status === "published").length,
      currentWeeklyCycleKey: currentWeekKey,
      currentMonthlyCycleKey: currentMonthKey,
      nextWeeklyRunIst: formatIstDateTime(getNextWeeklyFinalizationMs(nowMs)),
      nextMonthlyRunIst: formatIstDateTime(getNextMonthlyFinalizationMs(nowMs)),
      categoryDistribution,
      cycleTrend,
      recentActivity: state.auditLogs.slice(0, 20),
      recentDistributions: ents.slice(0, 20),
    };
  }

  public getPublicHubData(nowMs: number = Date.now()) {
    this.reconcileExpiredEntitlements(nowMs);
    const state = this.loadState();
    const currentWeekKey = getCurrentWeeklyCycleKey(nowMs);
    const currentMonthKey = getCurrentMonthlyCycleKey(nowMs);

    return {
      currentWeeklyCycleKey: currentWeekKey,
      currentWeeklyLabel: formatCycleLabel("weekly", currentWeekKey),
      currentMonthlyCycleKey: currentMonthKey,
      currentMonthlyLabel: formatCycleLabel("monthly", currentMonthKey),
      nextWeeklyFinalizationIso: new Date(getNextWeeklyFinalizationMs(nowMs)).toISOString(),
      nextWeeklyFinalizationIst: formatIstDateTime(getNextWeeklyFinalizationMs(nowMs)),
      nextMonthlyFinalizationIso: new Date(getNextMonthlyFinalizationMs(nowMs)).toISOString(),
      nextMonthlyFinalizationIst: formatIstDateTime(getNextMonthlyFinalizationMs(nowMs)),
      rankings: {
        weekly: this.getLeaderboardRankings("weekly", { cycleKey: currentWeekKey, limit: 100, nowMs }),
        monthly: this.getLeaderboardRankings("monthly", { cycleKey: currentMonthKey, limit: 100, nowMs }),
        overall: this.getLeaderboardRankings("overall", { cycleKey: currentMonthKey, limit: 100, nowMs }),
      },
      rules: {
        weekly: state.config.weeklyRules,
        monthly: state.config.monthlyRules,
        overall: state.config.overallRules,
      },
      cms: {
        ...state.config.cms,
        announcements: (state.config.cms.announcements || []).filter((a) => a.status === "published"),
      },
      hallOfFame: this.listHallOfFame(false).slice(0, 60),
      pastCycles: state.cycleSnapshots.slice(0, 24),
    };
  }
}

export const leaderboardRewardsEngine = new LeaderboardRewardsEngine();
