import type { Express, Response } from "express";
import {
  getAdminDashboardData,
  requireAdminAuth,
  type AdminAuthedRequest,
} from "./admin.ts";
import {
  getServerSubscriptionStatus,
  resolveRequestIdentity,
} from "./subscriptionService.ts";
import {
  leaderboardRewardsEngine,
  type AdminActor,
} from "./leaderboardRewardsEngine.ts";
import {
  getPreviousMonthlyCycleKey,
  getPreviousWeeklyCycleKey,
  type AdminRole,
  type LeaderboardCategory,
} from "../src/lib/leaderboardRewardsTypes.ts";

function getActorFromReq(req: AdminAuthedRequest): AdminActor {
  const email = req.adminSession?.email || "admin";
  return leaderboardRewardsEngine.resolveAdminActor(email);
}

function sendRouteError(res: Response, err: unknown, fallbackMessage: string) {
  const e = err as Error & { statusCode?: number };
  const status = typeof e?.statusCode === "number" ? e.statusCode : 400;
  res.status(status).json({ error: e?.message || fallbackMessage });
}

export function registerLeaderboardRewardsRoutes(app: Express): void {
  // ==========================================================================
  // Public & Authenticated User Endpoints
  // ==========================================================================

  app.get("/api/leaderboard/hub", (_req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      res.json(leaderboardRewardsEngine.getPublicHubData());
    } catch (err) {
      sendRouteError(res, err, "Failed to load leaderboard hub.");
    }
  });

  app.post("/api/leaderboard/xp-sync", async (req, res) => {
    try {
      const identity = await resolveRequestIdentity(req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const userId = identity.isAuthenticated && identity.uid
        ? identity.uid
        : typeof body.userId === "string" && body.userId.trim()
          ? body.userId.trim()
          : "";

      if (!userId || userId.startsWith("guest_ip_")) {
        res.status(400).json({ error: "Valid user identifier is required for leaderboard sync." });
        return;
      }

      const saved = leaderboardRewardsEngine.syncParticipantXp({
        userId,
        displayName: String(body.displayName || "Student"),
        email: identity.email || (typeof body.email === "string" ? body.email : undefined),
        photoURL: typeof body.photoURL === "string" ? body.photoURL : undefined,
        lifetimeXp: Number(body.lifetimeXp ?? body.xp ?? 0),
        xpDelta: typeof body.xpDelta === "number" ? body.xpDelta : undefined,
        quizzesCompleted: Number(body.quizzesCompleted || 0),
        notesSaved: Number(body.notesSaved || 0),
        streakDays: Number(body.streakDays || 0),
      });

      res.json({ ok: true, participant: saved });
    } catch (err) {
      sendRouteError(res, err, "Failed to sync leaderboard XP.");
    }
  });

  app.get("/api/entitlements/me", async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const status = await getServerSubscriptionStatus(req);
      if (!status.identity.isAuthenticated || !status.identity.uid) {
        res.json({
          authenticated: false,
          summary: null,
          certificates: [],
          notifications: [],
          rules: {
            weekly: leaderboardRewardsEngine.getConfig().weeklyRules,
            monthly: leaderboardRewardsEngine.getConfig().monthlyRules,
            overall: leaderboardRewardsEngine.getConfig().overallRules,
          },
        });
        return;
      }

      const uid = status.identity.uid;
      const cfg = leaderboardRewardsEngine.getConfig();
      res.json({
        authenticated: true,
        summary: status.entitlementSummary,
        certificates: leaderboardRewardsEngine.listCertificates(uid),
        notifications: leaderboardRewardsEngine.listNotifications(uid).slice(0, 40),
        rules: {
          weekly: cfg.weeklyRules,
          monthly: cfg.monthlyRules,
          overall: cfg.overallRules,
        },
        cms: cfg.cms,
      });
    } catch (err) {
      sendRouteError(res, err, "Failed to fetch membership entitlements.");
    }
  });

  app.post("/api/entitlements/notifications/:id/read", async (req, res) => {
    try {
      const identity = await resolveRequestIdentity(req);
      if (!identity.isAuthenticated || !identity.uid) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const ok = leaderboardRewardsEngine.markNotificationRead(
        String(req.params.id || ""),
        identity.uid
      );
      res.json({ ok });
    } catch (err) {
      sendRouteError(res, err, "Failed to mark notification read.");
    }
  });

  // ==========================================================================
  // Admin Control Center Endpoints (Backend-Enforced RBAC + Audit Logs)
  // ==========================================================================

  app.get("/api/admin/rewards/overview", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const actor = getActorFromReq(req);
      leaderboardRewardsEngine.assertPermission(actor, "view_dashboard");

      const adminUsers = getAdminDashboardData();
      const analytics = leaderboardRewardsEngine.getDashboardAnalytics(
        adminUsers.stats?.totalUsers,
        adminUsers.stats?.activeToday
      );
      const config = leaderboardRewardsEngine.getConfig();

      res.json({
        actor,
        permissions: {
          editRewardConfig: leaderboardRewardsEngine.hasPermission(actor.role, "edit_reward_config"),
          manageUserRewards: leaderboardRewardsEngine.hasPermission(actor.role, "manage_user_rewards"),
          manageLeaderboards: leaderboardRewardsEngine.hasPermission(actor.role, "manage_leaderboards"),
          manageCertificates: leaderboardRewardsEngine.hasPermission(actor.role, "manage_certificates"),
          manageHallOfFame: leaderboardRewardsEngine.hasPermission(actor.role, "manage_hall_of_fame"),
          manageNotifications: leaderboardRewardsEngine.hasPermission(actor.role, "manage_notifications"),
          manageCms: leaderboardRewardsEngine.hasPermission(actor.role, "manage_cms"),
          manageRoles: leaderboardRewardsEngine.hasPermission(actor.role, "manage_roles"),
        },
        analytics,
        config,
        configVersions: leaderboardRewardsEngine.getConfigVersions(),
        rankings: {
          weekly: leaderboardRewardsEngine.getLeaderboardRankings("weekly", { limit: 50 }),
          monthly: leaderboardRewardsEngine.getLeaderboardRankings("monthly", { limit: 50 }),
          overall: leaderboardRewardsEngine.getLeaderboardRankings("overall", { limit: 50 }),
        },
        cycleSnapshots: leaderboardRewardsEngine.getCycleSnapshots(),
        schedulerLogs: leaderboardRewardsEngine.getSchedulerLogs(60),
        hallOfFame: leaderboardRewardsEngine.listHallOfFame(true),
        certificates: leaderboardRewardsEngine.listCertificates(),
        notifications: leaderboardRewardsEngine.listNotifications().slice(0, 100),
        paidEntitlements: leaderboardRewardsEngine.listPaidEntitlements().slice(0, 200),
        adminRoles: leaderboardRewardsEngine.listAdminRoles(),
        auditLogs: leaderboardRewardsEngine.getAuditLogs({ limit: 150 }),
      });
    } catch (err) {
      sendRouteError(res, err, "Failed to load admin rewards control center.");
    }
  });

  app.put("/api/admin/rewards/config", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const { config, summary } = req.body ?? {};
      const updated = leaderboardRewardsEngine.updateRewardConfig(
        config,
        actor,
        typeof summary === "string" ? summary : "Updated reward rules"
      );
      res.json({
        ok: true,
        config: updated,
        configVersions: leaderboardRewardsEngine.getConfigVersions(),
      });
    } catch (err) {
      sendRouteError(res, err, "Failed to update reward configuration.");
    }
  });

  app.post("/api/admin/rewards/config/rollback", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const version = Number(req.body?.version);
      if (!Number.isInteger(version) || version < 1) {
        res.status(400).json({ error: "Valid version number is required." });
        return;
      }
      const updated = leaderboardRewardsEngine.rollbackRewardConfig(version, actor);
      res.json({
        ok: true,
        config: updated,
        configVersions: leaderboardRewardsEngine.getConfigVersions(),
      });
    } catch (err) {
      sendRouteError(res, err, "Failed to rollback reward configuration.");
    }
  });

  app.post("/api/admin/rewards/config/reset", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const updated = leaderboardRewardsEngine.resetRewardConfigToDefault(actor);
      res.json({
        ok: true,
        config: updated,
        configVersions: leaderboardRewardsEngine.getConfigVersions(),
      });
    } catch (err) {
      sendRouteError(res, err, "Failed to reset reward configuration.");
    }
  });

  app.post("/api/admin/rewards/finalize", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      leaderboardRewardsEngine.assertPermission(actor, "manage_leaderboards");

      const mode = String(req.body?.mode || "scheduler_check");
      const nowMs = Date.now();
      let result: unknown;

      if (mode === "weekly") {
        const cycleKey =
          typeof req.body?.cycleKey === "string" && req.body.cycleKey.trim()
            ? req.body.cycleKey.trim()
            : getPreviousWeeklyCycleKey(nowMs);
        result = leaderboardRewardsEngine.finalizeWeeklyCycle(cycleKey, nowMs, actor.adminEmail);
      } else if (mode === "monthly_and_overall") {
        const cycleKey =
          typeof req.body?.cycleKey === "string" && req.body.cycleKey.trim()
            ? req.body.cycleKey.trim()
            : getPreviousMonthlyCycleKey(nowMs);
        result = leaderboardRewardsEngine.finalizeMonthlyAndOverallCycle(
          cycleKey,
          nowMs,
          actor.adminEmail
        );
      } else {
        result = leaderboardRewardsEngine.runScheduledCheck(nowMs);
      }

      leaderboardRewardsEngine.appendAuditLog({
        adminId: actor.adminId,
        adminEmail: actor.adminEmail,
        role: actor.role,
        action: `TRIGGER_SCHEDULER_${mode.toUpperCase()}`,
        targetType: "scheduler",
        targetId: String(req.body?.cycleKey || mode),
        updatedValue: result,
        status: "success",
      });

      res.json({ ok: true, result });
    } catch (err) {
      sendRouteError(res, err, "Failed to run leaderboard finalization.");
    }
  });

  app.get("/api/admin/rewards/users", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      leaderboardRewardsEngine.assertPermission(actor, "view_dashboard");
      const q = typeof req.query.q === "string" ? req.query.q : "";
      res.json({ users: leaderboardRewardsEngine.searchUserRewards(q) });
    } catch (err) {
      sendRouteError(res, err, "Failed to search user rewards.");
    }
  });

  app.post(
    "/api/admin/rewards/sync-paid-memberships",
    requireAdminAuth,
    (req: AdminAuthedRequest, res) => {
      try {
        const actor = getActorFromReq(req);
        const rawList = Array.isArray(req.body?.paidRecords) ? req.body.paidRecords : [];
        const sanitized = rawList
          .filter(
            (item: any) =>
              item &&
              typeof item.userId === "string" &&
              (item.membershipType === "plus" || item.membershipType === "pro") &&
              typeof item.expiresAt === "string"
          )
          .slice(0, 500)
          .map((item: any) => ({
            userId: String(item.userId),
            userName: typeof item.userName === "string" ? item.userName : undefined,
            userEmail: typeof item.userEmail === "string" ? item.userEmail : undefined,
            membershipType: item.membershipType as "plus" | "pro",
            billingCycle: item.billingCycle,
            referenceId: typeof item.referenceId === "string" ? item.referenceId : undefined,
            amountPaidInr: typeof item.amountPaidInr === "number" ? item.amountPaidInr : undefined,
            paymentProvider: typeof item.paymentProvider === "string" ? item.paymentProvider : undefined,
            activatedAt: typeof item.activatedAt === "string" ? item.activatedAt : undefined,
            expiresAt: String(item.expiresAt),
            status: item.status,
            verifiedVia: item.verifiedVia || "firestore_subscription",
          }));

        const result = leaderboardRewardsEngine.syncVerifiedPaidBatch(sanitized, actor);
        res.json({ ok: true, synced: result.synced });
      } catch (err) {
        sendRouteError(res, err, "Failed to sync verified paid memberships.");
      }
    }
  );

  app.post("/api/admin/rewards/users/grant", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const body = req.body ?? {};
      const record = leaderboardRewardsEngine.manualGrantEntitlement(
        {
          userId: String(body.userId || ""),
          userName: String(body.userName || "Student"),
          userEmail: typeof body.userEmail === "string" ? body.userEmail : undefined,
          rewardCategory: body.rewardCategory || "manual",
          leaderboardCycle:
            typeof body.leaderboardCycle === "string" ? body.leaderboardCycle : undefined,
          rank: Number(body.rank || 0),
          membershipType: body.membershipType,
          durationDays: Number(body.durationDays || 2),
          durationHours: typeof body.durationHours === "number" ? body.durationHours : undefined,
          reason: String(body.reason || "Admin authorized manual reward"),
        },
        actor
      );
      res.json({ ok: true, entitlement: record });
    } catch (err) {
      sendRouteError(res, err, "Failed to grant reward entitlement.");
    }
  });

  app.patch("/api/admin/rewards/entitlements/:id", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const record = leaderboardRewardsEngine.editEntitlement(
        String(req.params.id || ""),
        {
          expiresAt: typeof req.body?.expiresAt === "string" ? req.body.expiresAt : undefined,
          membershipType: req.body?.membershipType,
          reason: String(req.body?.reason || "Updated by admin"),
        },
        actor
      );
      res.json({ ok: true, entitlement: record });
    } catch (err) {
      sendRouteError(res, err, "Failed to update entitlement.");
    }
  });

  app.post("/api/admin/rewards/entitlements/:id/revoke", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const record = leaderboardRewardsEngine.revokeEntitlement(
        String(req.params.id || ""),
        String(req.body?.reason || "Revoked by admin"),
        actor
      );
      res.json({ ok: true, entitlement: record });
    } catch (err) {
      sendRouteError(res, err, "Failed to revoke entitlement.");
    }
  });

  app.post("/api/admin/rewards/entitlements/:id/retry", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const record = leaderboardRewardsEngine.retryFailedEntitlement(
        String(req.params.id || ""),
        actor
      );
      res.json({ ok: true, entitlement: record });
    } catch (err) {
      sendRouteError(res, err, "Failed to retry entitlement.");
    }
  });

  app.patch("/api/admin/rewards/hall-of-fame/:id", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const entry = leaderboardRewardsEngine.updateHallOfFameEntry(
        String(req.params.id || ""),
        req.body ?? {},
        actor
      );
      res.json({ ok: true, entry });
    } catch (err) {
      sendRouteError(res, err, "Failed to update Hall of Fame entry.");
    }
  });

  app.put("/api/admin/rewards/certificates/settings", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const settings = leaderboardRewardsEngine.updateCertificateDisplayConfig(req.body ?? {}, actor);
      res.json({ ok: true, settings });
    } catch (err) {
      sendRouteError(res, err, "Failed to update certificate display settings.");
    }
  });

  app.patch("/api/admin/rewards/certificates/:id", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const cert = leaderboardRewardsEngine.updateCertificateRecord(
        String(req.params.id || ""),
        req.body ?? {},
        actor
      );
      res.json({ ok: true, certificate: cert });
    } catch (err) {
      sendRouteError(res, err, "Failed to update certificate.");
    }
  });

  app.put("/api/admin/rewards/notifications/templates", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const templates = leaderboardRewardsEngine.updateNotificationTemplates(
        req.body?.templates ?? [],
        actor
      );
      res.json({ ok: true, templates });
    } catch (err) {
      sendRouteError(res, err, "Failed to update notification templates.");
    }
  });

  app.post("/api/admin/rewards/notifications/send", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const rec = leaderboardRewardsEngine.sendAdminNotification(req.body ?? {}, actor);
      res.json({ ok: true, notification: rec });
    } catch (err) {
      sendRouteError(res, err, "Failed to send notification.");
    }
  });

  app.put("/api/admin/rewards/cms", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const cms = leaderboardRewardsEngine.updateCmsConfig(req.body?.cms, actor);
      res.json({ ok: true, cms });
    } catch (err) {
      sendRouteError(res, err, "Failed to update leaderboard CMS.");
    }
  });

  app.post("/api/admin/rewards/cms/announcements", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const announcement = leaderboardRewardsEngine.upsertCmsAnnouncement(req.body ?? {}, actor);
      res.json({ ok: true, announcement });
    } catch (err) {
      sendRouteError(res, err, "Failed to save CMS announcement.");
    }
  });

  app.post("/api/admin/rewards/roles", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      const assignment = leaderboardRewardsEngine.upsertAdminRole(
        {
          email: String(req.body?.email || ""),
          displayName: String(req.body?.displayName || ""),
          role: req.body?.role as AdminRole,
          active: req.body?.active !== false,
        },
        actor
      );
      res.json({ ok: true, role: assignment, adminRoles: leaderboardRewardsEngine.listAdminRoles() });
    } catch (err) {
      sendRouteError(res, err, "Failed to save admin role.");
    }
  });

  app.get("/api/admin/rewards/audit-logs", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      leaderboardRewardsEngine.assertPermission(actor, "view_audit_log");
      if (req.query.format === "csv") {
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", 'attachment; filename="niraj-rewards-audit-log.csv"');
        res.send(leaderboardRewardsEngine.exportAuditLogsCsv());
        return;
      }
      const logs = leaderboardRewardsEngine.getAuditLogs({
        search: typeof req.query.q === "string" ? req.query.q : undefined,
        targetType: typeof req.query.targetType === "string" ? req.query.targetType : undefined,
        limit: Number(req.query.limit || 200),
      });
      res.json({ auditLogs: logs });
    } catch (err) {
      sendRouteError(res, err, "Failed to load audit logs.");
    }
  });

  // Sync admin Firestore leaderboard entries cleanly into server engine for immediate visibility
  app.post("/api/admin/rewards/sync-participants", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      leaderboardRewardsEngine.assertPermission(actor, "manage_leaderboards");
      const list = Array.isArray(req.body?.participants) ? req.body.participants : [];
      let count = 0;
      for (const item of list.slice(0, 500)) {
        if (item && typeof item === "object" && typeof item.userId === "string" && item.userId.trim()) {
          leaderboardRewardsEngine.syncParticipantXp({
            userId: item.userId,
            displayName: String(item.displayName || "Student"),
            email: typeof item.email === "string" ? item.email : undefined,
            photoURL: typeof item.photoURL === "string" ? item.photoURL : undefined,
            lifetimeXp: Number(item.xp ?? item.lifetimeXp ?? 0),
            quizzesCompleted: Number(item.quizzesCompleted || 0),
            notesSaved: Number(item.notesSaved || 0),
            streakDays: Number(item.streakDays || 0),
          });
          count++;
        }
      }
      res.json({ ok: true, synced: count });
    } catch (err) {
      sendRouteError(res, err, "Failed to sync participants.");
    }
  });

  // Explicit category ranking endpoint for admin leaderboard tabs
  app.get("/api/admin/rewards/rankings/:category", requireAdminAuth, (req: AdminAuthedRequest, res) => {
    try {
      const actor = getActorFromReq(req);
      leaderboardRewardsEngine.assertPermission(actor, "view_dashboard");
      const rawCat = String(req.params.category || "weekly");
      const category: LeaderboardCategory =
        rawCat === "monthly" || rawCat === "overall" ? rawCat : "weekly";
      const cycleKey = typeof req.query.cycleKey === "string" ? req.query.cycleKey : undefined;
      res.json({
        category,
        rankings: leaderboardRewardsEngine.getLeaderboardRankings(category, { cycleKey, limit: 100 }),
        snapshots: leaderboardRewardsEngine.getCycleSnapshots(category),
      });
    } catch (err) {
      sendRouteError(res, err, "Failed to load category rankings.");
    }
  });
}
