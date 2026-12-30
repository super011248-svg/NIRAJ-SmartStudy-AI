import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Bell,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  History,
  Layers,
  LayoutTemplate,
  Lock,
  Play,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { CERTIFICATE_LEVEL_THEMES } from '../lib/certificateConfig';
import { loadFounderSignaturePreviewDataUrl } from '../lib/membershipCertificateRenderer';
import {
  formatIstDateTime,
  formatRemainingDuration,
  type AdminRewardsDashboardAnalytics,
  type AdminRole,
  type AdminRoleAssignment,
  type ContentStatus,
  type HallOfFameEntry,
  type LeaderboardCategory,
  type LeaderboardCmsAnnouncement,
  type LeaderboardCycleSnapshot,
  type LeaderboardParticipantRecord,
  type MembershipEntitlementRecord,
  type NotificationTemplateConfig,
  type PaidMembershipRecord,
  type RankedLeaderboardEntry,
  type RecoveryPolicy,
  type RewardAuditLogEntry,
  type RewardCertificateRecord,
  type RewardConfigVersionEntry,
  type RewardMembershipType,
  type RewardNotificationRecord,
  type RewardSystemConfig,
  type SchedulerRunLog,
  type UserEffectiveMembershipSummary,
} from '../lib/leaderboardRewardsTypes';

type SubTab =
  | 'overview'
  | 'leaderboards'
  | 'config'
  | 'users'
  | 'certificates'
  | 'hall_of_fame'
  | 'notifications'
  | 'cms'
  | 'security';

interface OverviewPayload {
  actor: { adminId: string; adminEmail: string; role: AdminRole };
  permissions: Record<string, boolean>;
  analytics: AdminRewardsDashboardAnalytics;
  config: RewardSystemConfig;
  configVersions: RewardConfigVersionEntry[];
  rankings: {
    weekly: RankedLeaderboardEntry[];
    monthly: RankedLeaderboardEntry[];
    overall: RankedLeaderboardEntry[];
  };
  cycleSnapshots: LeaderboardCycleSnapshot[];
  schedulerLogs: SchedulerRunLog[];
  hallOfFame: HallOfFameEntry[];
  certificates: RewardCertificateRecord[];
  notifications: RewardNotificationRecord[];
  paidEntitlements?: PaidMembershipRecord[];
  adminRoles: AdminRoleAssignment[];
  auditLogs: RewardAuditLogEntry[];
}

interface UserRewardRow {
  participant: LeaderboardParticipantRecord;
  summary: UserEffectiveMembershipSummary;
  certificates: RewardCertificateRecord[];
}

interface Props {
  knownUsers?: Array<{
    id: string;
    displayName?: string;
    email?: string;
    photoURL?: string;
    studyXp?: number;
    streak?: number;
  }>;
  isFirestoreAdmin?: boolean;
}

const SUB_TABS: Array<{ id: SubTab; label: string; icon: React.ComponentType<{ size?: number | string }> }> = [
  { id: 'overview', label: 'Analytics', icon: Activity },
  { id: 'leaderboards', label: 'Leaderboards & Scheduler', icon: Trophy },
  { id: 'config', label: 'Reward Config', icon: Sliders },
  { id: 'users', label: 'Paid & Reward Users', icon: Users },
  { id: 'certificates', label: 'Certificates', icon: Award },
  { id: 'hall_of_fame', label: 'Hall of Fame', icon: Crown },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'cms', label: 'CMS Editor', icon: LayoutTemplate },
  { id: 'security', label: 'Roles & Audit Log', icon: Shield },
];

export const AdminLeaderboardRewardsPanel: React.FC<Props> = ({
  knownUsers = [],
  isFirestoreAdmin = false,
}) => {
  const { session } = useAdminAuth();
  const token = session?.token || '';

  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Leaderboards sub-state
  const [lbCategory, setLbCategory] = useState<LeaderboardCategory>('overall');

  // Reward Config editor state
  const [draftConfig, setDraftConfig] = useState<RewardSystemConfig | null>(null);
  const [configSummaryNote, setConfigSummaryNote] = useState('');
  const [showConfigPreview, setShowConfigPreview] = useState(false);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);

  // User Rewards management state
  const [userQuery, setUserQuery] = useState('');
  const [userRows, setUserRows] = useState<UserRewardRow[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [grantForm, setGrantForm] = useState({
    membershipType: 'pro' as RewardMembershipType,
    rewardCategory: 'manual' as 'weekly' | 'monthly' | 'overall' | 'manual',
    durationDays: 2,
    rank: 0,
    reason: '',
  });
  const [editingEnt, setEditingEnt] = useState<MembershipEntitlementRecord | null>(null);
  const [editEntExpires, setEditEntExpires] = useState('');
  const [editEntTier, setEditEntTier] = useState<RewardMembershipType>('pro');
  const [editEntReason, setEditEntReason] = useState('');

  // Certificates sub-state
  const [previewCert, setPreviewCert] = useState<RewardCertificateRecord | null>(null);
  const [editCert, setEditCert] = useState<RewardCertificateRecord | null>(null);
  const [cleanSigPreviewUrl, setCleanSigPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!previewCert) return;
    let cancelled = false;
    loadFounderSignaturePreviewDataUrl('#FDE68A').then((url) => {
      if (!cancelled) setCleanSigPreviewUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [previewCert]);

  // Hall of Fame edit modal
  const [editHof, setEditHof] = useState<HallOfFameEntry | null>(null);

  // Notifications sub-state
  const [draftTemplates, setDraftTemplates] = useState<NotificationTemplateConfig[]>([]);
  const [customNotif, setCustomNotif] = useState({
    userId: '',
    userName: '',
    title: '',
    message: '',
    scheduledFor: '',
  });

  // CMS Editor state
  const [draftCms, setDraftCms] = useState<RewardSystemConfig['cms'] | null>(null);
  const [newBenefit, setNewBenefit] = useState('');
  const [newAnn, setNewAnn] = useState<{
    title: string;
    message: string;
    category: LeaderboardCmsAnnouncement['category'];
    status: ContentStatus;
  }>({ title: '', message: '', category: 'general', status: 'published' });

  // Roles & Audit state
  const [newRoleForm, setNewRoleForm] = useState<{
    email: string;
    displayName: string;
    role: AdminRole;
  }>({ email: '', displayName: '', role: 'reward_manager' });
  const [auditSearch, setAuditSearch] = useState('');
  const [auditTypeFilter, setAuditTypeFilter] = useState('all');

  const flash = useCallback((type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  }, []);

  const apiFetch = useCallback(
    async <T,>(url: string, init?: RequestInit): Promise<T> => {
      const resp = await fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(init?.headers || {}),
        },
        cache: 'no-store',
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(json?.error || `Request failed (${resp.status})`);
      }
      return json as T;
    },
    [token]
  );

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiFetch<OverviewPayload>('/api/admin/rewards/overview');
      setData(res);
      setDraftConfig(structuredClone(res.config));
      setDraftTemplates(structuredClone(res.config.notifications));
      setDraftCms(structuredClone(res.config.cms));
    } catch (err: any) {
      flash('err', err?.message || 'Could not load Leaderboard & Rewards Control Center.');
    } finally {
      setLoading(false);
    }
  }, [token, apiFetch, flash]);

  const searchUsers = useCallback(
    async (q = userQuery) => {
      if (!token) return;
      try {
        const res = await apiFetch<{ users: UserRewardRow[] }>(
          `/api/admin/rewards/users?q=${encodeURIComponent(q)}`
        );
        setUserRows(res.users || []);
      } catch (err: any) {
        flash('err', err?.message || 'Failed to search user rewards.');
      }
    },
    [token, userQuery, apiFetch, flash]
  );

  const syncPaidSubscriptionsFromFirestore = useCallback(
    async (silent = false) => {
      if (!token || !isFirestoreAdmin) return;
      try {
        const [subsSnap, paySnap] = await Promise.all([
          getDocs(query(collection(db, 'userSubscriptions'), limit(300))),
          getDocs(query(collection(db, 'paymentRequests'), limit(300))),
        ]);

        const toIso = (val: any): string | undefined => {
          if (!val) return undefined;
          if (typeof val === 'string') return val;
          if (typeof val?.toDate === 'function') return val.toDate().toISOString();
          if (typeof val?.seconds === 'number') return new Date(val.seconds * 1000).toISOString();
          return undefined;
        };

        const paidRecords: Array<Record<string, unknown>> = [];

        for (const d of subsSnap.docs) {
          const s = d.data() as any;
          if (s.plan !== 'plus' && s.plan !== 'pro') continue;
          const expIso = toIso(s.expiresAt);
          if (!expIso) continue;
          paidRecords.push({
            userId: String(s.userId || d.id),
            userEmail: typeof s.email === 'string' ? s.email : undefined,
            membershipType: s.plan,
            billingCycle: s.billingCycle || 'monthly',
            referenceId:
              typeof s.paymentReference === 'string' && s.paymentReference.trim()
                ? s.paymentReference.trim()
                : `SUB:${d.id}:${(toIso(s.startsAt) || '').slice(0, 10)}`,
            amountPaidInr: typeof s.amountPaidInr === 'number' ? s.amountPaidInr : undefined,
            paymentProvider: typeof s.paymentProvider === 'string' ? s.paymentProvider : 'upi_manual',
            activatedAt: toIso(s.startsAt) || toIso(s.createdAt),
            expiresAt: expIso,
            status: s.status === 'active' && Date.parse(expIso) > Date.now() ? 'active' : 'expired',
            verifiedVia: 'firestore_subscription',
          });
        }

        for (const d of paySnap.docs) {
          const p = d.data() as any;
          if (p.status !== 'approved') continue;
          if (p.plan !== 'plus' && p.plan !== 'pro') continue;
          const expIso = toIso(p.expiresAt);
          if (!expIso) continue;
          paidRecords.push({
            userId: String(p.userId || ''),
            userName: typeof p.userName === 'string' ? p.userName : undefined,
            userEmail: typeof p.userEmail === 'string' ? p.userEmail : undefined,
            membershipType: p.plan,
            billingCycle: p.billingCycle || 'monthly',
            referenceId: String(p.utr || p.transactionId || `PAY:${d.id}`),
            amountPaidInr: typeof p.amountInr === 'number' ? p.amountInr : undefined,
            paymentProvider: 'verified_upi',
            activatedAt: toIso(p.activatedAt) || toIso(p.reviewedAt) || toIso(p.createdAt),
            expiresAt: expIso,
            status: Date.parse(expIso) > Date.now() ? 'active' : 'expired',
            verifiedVia: 'verified_payment',
          });
        }

        if (paidRecords.length > 0) {
          const res = await apiFetch<{ synced: number }>('/api/admin/rewards/sync-paid-memberships', {
            method: 'POST',
            body: JSON.stringify({ paidRecords }),
          });
          if (!silent) {
            flash('ok', `Synced ${res.synced} verified Paid Membership records separately from rewards.`);
          }
        }
      } catch {
        // Non-fatal if Firestore admin session is not active
      }
    },
    [token, isFirestoreAdmin, apiFetch, flash]
  );

  useEffect(() => {
    void (async () => {
      await syncPaidSubscriptionsFromFirestore(true);
      await loadOverview();
    })();
  }, [loadOverview, syncPaidSubscriptionsFromFirestore]);

  useEffect(() => {
    if (subTab === 'users') {
      void searchUsers(userQuery);
    }
  }, [subTab, searchUsers, userQuery]);

  const handleSyncParticipantsFromDirectory = async () => {
    if (knownUsers.length === 0 && !isFirestoreAdmin) {
      flash('err', 'No users loaded in the directory yet.');
      return;
    }
    setBusy(true);
    try {
      let syncedUsers = 0;
      if (knownUsers.length > 0) {
        const payload = knownUsers.map((u) => ({
          userId: u.id,
          displayName: u.displayName || 'Student',
          email: u.email,
          photoURL: u.photoURL,
          xp: Number(u.studyXp) || 0,
          streakDays: Number(u.streak) || 0,
        }));
        const res = await apiFetch<{ synced: number }>('/api/admin/rewards/sync-participants', {
          method: 'POST',
          body: JSON.stringify({ participants: payload }),
        });
        syncedUsers = res.synced;
      }
      await syncPaidSubscriptionsFromFirestore(true);
      flash(
        'ok',
        `Synced ${syncedUsers} users & verified Paid Subscriptions into the Leaderboard & Protection Engine.`
      );
      await loadOverview();
      if (subTab === 'users') {
        await searchUsers(userQuery);
      }
    } catch (err: any) {
      flash('err', err?.message || 'Sync failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleTriggerFinalization = async (
    mode: 'scheduler_check' | 'weekly' | 'monthly_and_overall'
  ) => {
    const label =
      mode === 'weekly'
        ? 'Weekly Top 3 cycle finalization'
        : mode === 'monthly_and_overall'
          ? 'Monthly Top 10 & Overall Dual Top 10 finalization'
          : 'IST Scheduler reconciliation check';
    if (
      mode !== 'scheduler_check' &&
      !window.confirm(`Confirm authorized ${label}? This will write immutable cycle records & entitlements.`)
    ) {
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/finalize', {
        method: 'POST',
        body: JSON.stringify({ mode }),
      });
      flash('ok', `Completed ${label}.`);
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Finalization failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRewardConfig = async () => {
    if (!draftConfig) return;
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/config', {
        method: 'PUT',
        body: JSON.stringify({
          config: draftConfig,
          summary: configSummaryNote.trim() || 'Admin updated leaderboard reward rules',
        }),
      });
      setShowSaveConfirm(false);
      setConfigSummaryNote('');
      flash('ok', 'Reward configuration validated, versioned, and saved to database.');
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Validation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRollbackVersion = async (version: number) => {
    if (!window.confirm(`Rollback Reward Configuration to Version v${version}?`)) return;
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/config/rollback', {
        method: 'POST',
        body: JSON.stringify({ version }),
      });
      flash('ok', `Rolled back reward configuration to v${version}.`);
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Rollback failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetDefaultConfig = async () => {
    if (
      !window.confirm(
        'Reset all Weekly, Monthly, and Overall Lifetime Dual rules to factory defaults?'
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/config/reset', { method: 'POST' });
      flash('ok', 'Reward configuration restored to factory defaults.');
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Reset failed.');
    } finally {
      setBusy(false);
    }
  };

  const selectedUserRow = useMemo(
    () => userRows.find((r) => r.participant.userId === selectedUserId) || userRows[0] || null,
    [userRows, selectedUserId]
  );

  const handleManualGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserRow) return;
    if (
      !window.confirm(
        `Grant ${grantForm.membershipType.toUpperCase()} (${grantForm.durationDays} days) to ${
          selectedUserRow.participant.displayName
        }? Paid subscriptions will remain protected.`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/users/grant', {
        method: 'POST',
        body: JSON.stringify({
          userId: selectedUserRow.participant.userId,
          userName: selectedUserRow.participant.displayName,
          userEmail: selectedUserRow.participant.email,
          ...grantForm,
        }),
      });
      setGrantForm((p) => ({ ...p, reason: '' }));
      flash('ok', 'Authorized membership reward granted and recorded in audit log.');
      await Promise.all([searchUsers(userQuery), loadOverview()]);
    } catch (err: any) {
      flash('err', err?.message || 'Manual grant failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeEntitlement = async (ent: MembershipEntitlementRecord) => {
    const reason = window.prompt(
      `Revoke ${ent.membershipType.toUpperCase()} reward (${ent.leaderboardCycle}) for ${ent.userName}? Enter audit reason:`,
      'Administrative review'
    );
    if (reason === null) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/rewards/entitlements/${encodeURIComponent(ent.id)}/revoke`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      flash('ok', `Revoked ${ent.membershipType.toUpperCase()} entitlement.`);
      await Promise.all([searchUsers(userQuery), loadOverview()]);
    } catch (err: any) {
      flash('err', err?.message || 'Revocation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRetryEntitlement = async (ent: MembershipEntitlementRecord) => {
    setBusy(true);
    try {
      await apiFetch(`/api/admin/rewards/entitlements/${encodeURIComponent(ent.id)}/retry`, {
        method: 'POST',
      });
      flash('ok', 'Retried entitlement processing.');
      await Promise.all([searchUsers(userQuery), loadOverview()]);
    } catch (err: any) {
      flash('err', err?.message || 'Retry failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEntitlementEdit = async () => {
    if (!editingEnt) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/rewards/entitlements/${encodeURIComponent(editingEnt.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          expiresAt: editEntExpires ? new Date(editEntExpires).toISOString() : undefined,
          membershipType: editEntTier,
          reason: editEntReason || 'Admin entitlement adjustment',
        }),
      });
      setEditingEnt(null);
      flash('ok', 'Entitlement updated and logged.');
      await Promise.all([searchUsers(userQuery), loadOverview()]);
    } catch (err: any) {
      flash('err', err?.message || 'Update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCertEdit = async () => {
    if (!editCert) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/rewards/certificates/${encodeURIComponent(editCert.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          winnerName: editCert.winnerName,
          templateLevel: editCert.templateLevel,
          customTitle: editCert.customTitle,
          customSubtitle: editCert.customSubtitle,
          status: editCert.status,
          revokeReason: editCert.revokeReason,
        }),
      });
      setEditCert(null);
      flash('ok', 'Certificate updated successfully.');
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to update certificate.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveHofEdit = async () => {
    if (!editHof) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/rewards/hall-of-fame/${encodeURIComponent(editHof.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          winnerName: editHof.winnerName,
          membershipSummary: editHof.membershipSummary,
          featuredNote: editHof.featuredNote,
          status: editHof.status,
        }),
      });
      setEditHof(null);
      flash('ok', 'Hall of Fame entry updated.');
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to update Hall of Fame.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTemplates = async () => {
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/notifications/templates', {
        method: 'PUT',
        body: JSON.stringify({ templates: draftTemplates }),
      });
      flash('ok', 'Notification templates saved.');
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to save templates.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendCustomNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customNotif.userId.trim() || !customNotif.title.trim() || !customNotif.message.trim()) {
      flash('err', 'User ID, title, and message are required.');
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/notifications/send', {
        method: 'POST',
        body: JSON.stringify({
          ...customNotif,
          scheduledFor: customNotif.scheduledFor
            ? new Date(customNotif.scheduledFor).toISOString()
            : undefined,
        }),
      });
      setCustomNotif({ userId: '', userName: '', title: '', message: '', scheduledFor: '' });
      flash('ok', 'Notification dispatched and logged.');
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to send notification.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCms = async () => {
    if (!draftCms) return;
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/cms', {
        method: 'PUT',
        body: JSON.stringify({ cms: draftCms }),
      });
      flash('ok', 'Leaderboard CMS content saved and published.');
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to save CMS.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnn.title.trim() || !newAnn.message.trim()) return;
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/cms/announcements', {
        method: 'POST',
        body: JSON.stringify(newAnn),
      });
      setNewAnn({ title: '', message: '', category: 'general', status: 'published' });
      flash('ok', 'Announcement saved.');
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to save announcement.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAnnouncementStatus = async (
    ann: LeaderboardCmsAnnouncement,
    status: ContentStatus
  ) => {
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/cms/announcements', {
        method: 'POST',
        body: JSON.stringify({ ...ann, status }),
      });
      flash('ok', `Announcement set to ${status}.`);
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to update announcement.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/admin/rewards/roles', {
        method: 'POST',
        body: JSON.stringify(newRoleForm),
      });
      setNewRoleForm({ email: '', displayName: '', role: 'reward_manager' });
      flash('ok', 'Admin role assignment updated.');
      await loadOverview();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to save role.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportAuditCsv = async () => {
    try {
      const resp = await fetch('/api/admin/rewards/audit-logs?format=csv', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) throw new Error('Export failed.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `niraj-rewards-audit-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      flash('err', err?.message || 'Could not export CSV.');
    }
  };

  const handleExportAuditJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data.auditLogs, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `niraj-rewards-audit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredAuditLogs = useMemo(() => {
    if (!data) return [];
    const q = auditSearch.trim().toLowerCase();
    return data.auditLogs.filter((l) => {
      if (auditTypeFilter !== 'all' && l.targetType !== auditTypeFilter) return false;
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.adminEmail.toLowerCase().includes(q) ||
        l.targetId.toLowerCase().includes(q) ||
        (l.reason || '').toLowerCase().includes(q)
      );
    });
  }, [data, auditSearch, auditTypeFilter]);

  if (loading && !data) {
    return (
      <div className="rounded-3xl p-10 bg-[#0B1020] text-slate-300 border border-amber-500/25 text-center text-sm">
        Loading Ultimate Luxury XP Leaderboard & Membership Reward Control Center...
      </div>
    );
  }

  const analytics = data?.analytics;

  return (
    <div className="space-y-5 text-slate-100">
      {/* Luxury Navy & Gold Masthead */}
      <section className="rounded-3xl bg-[#0B1020] border border-amber-500/35 p-5 sm:p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.22em] text-amber-400">
              <Crown size={14} />
              <span>NIRAJ SMARTSTUDY AI · ULTIMATE LUXURY REWARDS CONTROL CENTER</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              XP Leaderboard, Dual Membership & Entitlement Command
            </h2>
            <p className="text-xs text-slate-400">
              Role:{' '}
              <span className="text-amber-300 font-black uppercase">
                {data?.actor.role.replace('_', ' ') || 'super admin'}
              </span>{' '}
              · Timezone: <span className="text-slate-200 font-bold">Asia/Kolkata (IST)</span> ·
              Config Version:{' '}
              <span className="text-amber-300 font-bold tabular-nums">
                v{data?.config.version ?? 1}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncParticipantsFromDirectory}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-slate-200"
            >
              <Users size={13} />
              <span>Sync Users ({knownUsers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => handleTriggerFinalization('scheduler_check')}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black"
            >
              <Play size={13} />
              <span>Run IST Check</span>
            </button>
            <button
              type="button"
              onClick={() => loadOverview()}
              disabled={loading || busy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-slate-200"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Sub-Navigation Bar */}
        <div className="relative z-10 mt-5 pt-4 border-t border-white/10 flex flex-wrap gap-1.5">
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                  active
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 border-amber-300 shadow-md shadow-amber-500/20'
                    : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/10'
                }`}
              >
                <Icon size={13} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {notice && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-bold flex items-center justify-between border ${
            notice.type === 'ok'
              ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 1: EXECUTIVE ANALYTICS DASHBOARD (PART 5A)                        */}
      {/* ==================================================================== */}
      {subTab === 'overview' && analytics && (
        <div className="space-y-5">
          {/* 12 Executive KPI Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Registered Users', value: analytics.totalRegisteredUsers.toLocaleString(), tone: 'text-white' },
              { label: 'Active Users', value: analytics.activeUsers.toLocaleString(), tone: 'text-emerald-400' },
              { label: 'Total XP Earned', value: analytics.totalXpEarned.toLocaleString(), tone: 'text-amber-300' },
              { label: 'Paid PRO / PLUS Active', value: `${analytics.activePaidProCount ?? 0} / ${analytics.activePaidPlusCount ?? 0}`, tone: 'text-emerald-300' },
              { label: 'Reward PRO Active (Free)', value: analytics.activeProEntitlements.toLocaleString(), tone: 'text-amber-400' },
              { label: 'Reward PLUS Active (Free)', value: analytics.activePlusEntitlements.toLocaleString(), tone: 'text-sky-400' },
              { label: 'Total Paid History Records', value: (analytics.totalPaidRecords ?? 0).toLocaleString(), tone: 'text-emerald-200' },
              { label: 'Total Free Rewards Issued', value: analytics.totalRewardsDistributed.toLocaleString(), tone: 'text-white' },
              { label: 'Weekly / Monthly Active', value: `${analytics.weeklyActiveParticipants} / ${analytics.monthlyActiveParticipants}`, tone: 'text-indigo-300' },
              {
                label: 'Expired / Pending / Failed',
                value: `${analytics.expiredRewards} / ${analytics.pendingRewards} / ${analytics.failedRewards}`,
                tone: 'text-rose-300',
              },
              { label: 'Certificates Generated', value: analytics.totalCertificatesGenerated.toLocaleString(), tone: 'text-emerald-300' },
              { label: 'Hall of Fame Inductees', value: analytics.hallOfFameCount.toLocaleString(), tone: 'text-amber-300' },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl p-4 bg-[#0F172A] border border-white/10"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {kpi.label}
                </div>
                <div className={`mt-1.5 text-xl sm:text-2xl font-black tabular-nums ${kpi.tone}`}>
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          {/* Analytics Charts & IST Schedule Status */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Category Distribution Chart */}
            <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/20 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-white">Rewards by Category (PRO vs PLUS)</h3>
                  <p className="text-[11px] text-slate-400">Live entitlement breakdown across cycles</p>
                </div>
                <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                  {analytics.totalRewardsDistributed} total
                </span>
              </div>
              <div className="space-y-3">
                {analytics.categoryDistribution.map((row) => {
                  const maxVal = Math.max(
                    1,
                    ...analytics.categoryDistribution.map((r) => r.total)
                  );
                  const proPct = Math.round((row.pro / maxVal) * 100);
                  const plusPct = Math.round((row.plus / maxVal) * 100);
                  return (
                    <div key={row.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-200">{row.category}</span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          PRO: <strong className="text-amber-300">{row.pro}</strong> · PLUS:{' '}
                          <strong className="text-sky-300">{row.plus}</strong>
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-white/5 overflow-hidden flex">
                        <div
                          className="bg-amber-400 h-full transition-all"
                          style={{ width: `${proPct}%` }}
                        />
                        <div
                          className="bg-sky-400 h-full transition-all"
                          style={{ width: `${plusPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* IST Automatic Scheduler Window Card */}
            <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Clock size={15} className="text-amber-400" />
                  <span>Automatic IST Scheduler Status</span>
                </h3>
                <span className="text-[11px] font-black uppercase text-emerald-400">
                  {data?.config.schedulerEnabled ? 'Active (60s Tick)' : 'Paused'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl p-3 bg-white/[0.03] border border-white/10">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Next Weekly Finalization</div>
                  <div className="font-black text-amber-300 mt-1 tabular-nums">
                    {analytics.nextWeeklyRunIst}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Cycle: {analytics.currentWeeklyCycleKey}
                  </div>
                </div>
                <div className="rounded-xl p-3 bg-white/[0.03] border border-white/10">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Next Monthly & Overall Dual Run
                  </div>
                  <div className="font-black text-sky-300 mt-1 tabular-nums">
                    {analytics.nextMonthlyRunIst}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Cycle: {analytics.currentMonthlyCycleKey}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleTriggerFinalization('weekly')}
                  disabled={busy}
                  className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-amber-400/30 text-amber-200 text-xs font-bold"
                >
                  Finalize Prev Week
                </button>
                <button
                  type="button"
                  onClick={() => handleTriggerFinalization('monthly_and_overall')}
                  disabled={busy}
                  className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-sky-400/30 text-sky-200 text-xs font-bold"
                >
                  Finalize Prev Month + Overall Dual
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('config')}
                  className="px-3 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black"
                >
                  Edit Reward Rules
                </button>
              </div>
            </div>
          </div>

          {/* Recent Distributions & Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl p-5 bg-[#0F172A] border border-white/10 space-y-3">
              <h3 className="text-sm font-black text-white">Recent Reward Distributions</h3>
              {analytics.recentDistributions.length === 0 ? (
                <p className="text-xs text-slate-400">No rewards distributed yet.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {analytics.recentDistributions.slice(0, 10).map((e) => (
                    <div
                      key={e.id}
                      className="rounded-xl px-3 py-2 bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          <span data-no-translate="true" translate="no" className="notranslate">
                            {e.userName}
                          </span>{' '}
                          ·{' '}
                          <span className="text-amber-300 uppercase">
                            {e.membershipType} ({e.durationDays}d)
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          {e.rewardCategory} #{e.rank} · Expires {formatIstDateTime(e.expiresAt)}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-black uppercase ${
                          e.status === 'active'
                            ? 'text-emerald-400'
                            : e.status === 'expired'
                              ? 'text-slate-400'
                              : 'text-rose-400'
                        }`}
                      >
                        {e.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl p-5 bg-[#0F172A] border border-white/10 space-y-3">
              <h3 className="text-sm font-black text-white">Recent Admin Activity</h3>
              {analytics.recentActivity.length === 0 ? (
                <p className="text-xs text-slate-400">No admin audit actions recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {analytics.recentActivity.slice(0, 10).map((l) => (
                    <div
                      key={l.id}
                      className="rounded-xl px-3 py-2 bg-white/[0.03] border border-white/10 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-100 truncate">{l.action}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {l.adminEmail} ({l.role}) · {l.targetId}
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                        {formatIstDateTime(l.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: LEADERBOARDS & AUTOMATIC IST SCHEDULER (PART 5B & PART 6)      */}
      {/* ==================================================================== */}
      {subTab === 'leaderboards' && data && (
        <div className="space-y-5">
          <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/20 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(['weekly', 'monthly', 'overall'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLbCategory(cat)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase transition-colors ${
                      lbCategory === cat
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {cat === 'weekly'
                      ? 'Weekly (Top 3)'
                      : cat === 'monthly'
                        ? 'Monthly (Top 10)'
                        : 'Overall Lifetime (Dual Top 10)'}
                  </button>
                ))}
              </div>
              <div className="text-[11px] text-slate-400">
                Lifetime XP is permanently protected and never reset.
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.04] text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Rank</th>
                    <th className="px-3 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Cycle XP</th>
                    <th className="px-3 py-2.5">Lifetime XP</th>
                    <th className="px-3 py-2.5">Reward Allocation</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 tabular-nums">
                  {data.rankings[lbCategory].length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                        No participants synced for this cycle yet. Click &ldquo;Sync Users&rdquo; above to pull directory XP.
                      </td>
                    </tr>
                  ) : (
                    data.rankings[lbCategory].slice(0, 25).map((r) => (
                      <tr key={`${lbCategory}_${r.userId}`} className="hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5 font-black text-amber-300">#{r.rank}</td>
                        <td className="px-3 py-2.5">
                          <div
                            data-no-translate="true"
                            translate="no"
                            className="font-bold text-white notranslate"
                          >
                            {r.displayName}
                          </div>
                          <div className="text-[10px] text-slate-400">{r.userId}</div>
                        </td>
                        <td className="px-3 py-2.5 font-bold text-white">{r.xp.toLocaleString()} XP</td>
                        <td className="px-3 py-2.5 text-slate-300">{r.lifetimeXp.toLocaleString()} XP</td>
                        <td className="px-3 py-2.5 font-bold text-amber-300">{r.rewardPreview}</td>
                        <td className="px-3 py-2.5 uppercase text-[10px] font-black text-emerald-400">
                          {r.rewardStatus || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Scheduler Execution Logs */}
          <div className="rounded-2xl p-5 bg-[#0F172A] border border-white/10 space-y-3">
            <h3 className="text-sm font-black text-white">IST Scheduler Execution Logs</h3>
            {data.schedulerLogs.length === 0 ? (
              <p className="text-xs text-slate-400">No scheduler executions recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {data.schedulerLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl p-3 bg-white/[0.03] border border-white/10 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-white">
                        {log.jobType} · <span className="text-amber-300">{log.cycleKey}</span>
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">{log.details}</div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        Scheduled: {log.scheduledForIst} · Executed: {log.executedAtIst} · By: {log.triggeredBy}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`text-[10px] font-black uppercase ${
                          log.status === 'success'
                            ? 'text-emerald-400'
                            : log.status === 'already_processed'
                              ? 'text-slate-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {log.status}
                      </span>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        +{log.rewardsGranted} rewards · +{log.certificatesIssued} certs
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: ADVANCED MEMBERSHIP REWARD CONFIGURATION EDITOR (PART 5C)      */}
      {/* ==================================================================== */}
      {subTab === 'config' && draftConfig && data && (
        <div className="space-y-5">
          <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/30 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">
                  XP LEADERBOARD MANAGEMENT → MEMBERSHIP REWARD MANAGEMENT → REWARD CONFIGURATION
                </div>
                <h3 className="text-base font-black text-white mt-1">
                  Editable Weekly, Monthly & Overall Dual Membership Rules
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowConfigPreview(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold"
                >
                  <Eye size={13} />
                  <span>Preview Changes</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetDefaultConfig}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-rose-400/30 text-rose-300 text-xs font-bold"
                >
                  <RotateCcw size={13} />
                  <span>Reset Defaults</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSaveConfirm(true)}
                  disabled={busy || !data.permissions.editRewardConfig}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black disabled:opacity-50"
                >
                  <Save size={13} />
                  <span>Save Changes</span>
                </button>
              </div>
            </div>

            {/* Global Scheduler & Safeguards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="rounded-xl p-3 bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2">
                <span className="font-bold text-slate-200">Automatic Activation</span>
                <input
                  type="checkbox"
                  checked={draftConfig.automaticActivationEnabled}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, automaticActivationEnabled: e.target.checked })
                  }
                />
              </label>
              <label className="rounded-xl p-3 bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2">
                <span className="font-bold text-slate-200">IST Scheduler Enabled</span>
                <input
                  type="checkbox"
                  checked={draftConfig.schedulerEnabled}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, schedulerEnabled: e.target.checked })
                  }
                />
              </label>
              <label className="rounded-xl p-3 bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2">
                <span className="font-bold text-slate-200">Protect Paid Plans</span>
                <input
                  type="checkbox"
                  checked={draftConfig.protectPaidSubscriptions}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, protectPaidSubscriptions: e.target.checked })
                  }
                />
              </label>
              <div className="rounded-xl p-3 bg-white/[0.03] border border-white/10 space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  Missed Window Policy
                </span>
                <select
                  value={draftConfig.recoveryPolicy}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      recoveryPolicy: e.target.value as RecoveryPolicy,
                    })
                  }
                  className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                >
                  <option value="skip_expired">Skip Expired (Never Extend)</option>
                  <option value="record_only">Record Only</option>
                  <option value="admin_review">Flag for Admin Review</option>
                </select>
              </div>
            </div>

            {/* Weekly Top 3 Editor */}
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-300">
                Part 1 — Weekly Leaderboard Rewards (Monday 12:00 AM IST → Wednesday 12:00 AM IST)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {draftConfig.weeklyRules.map((rule, idx) => (
                  <div
                    key={rule.rank}
                    className="rounded-xl p-3.5 bg-white/[0.03] border border-white/10 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-white">Weekly Rank #{rule.rank}</span>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          onChange={(e) => {
                            const next = [...draftConfig.weeklyRules];
                            next[idx] = { ...rule, enabled: e.target.checked };
                            setDraftConfig({ ...draftConfig, weeklyRules: next });
                          }}
                        />
                        Enabled
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={rule.membershipType}
                        onChange={(e) => {
                          const next = [...draftConfig.weeklyRules];
                          next[idx] = {
                            ...rule,
                            membershipType: e.target.value as RewardMembershipType,
                          };
                          setDraftConfig({ ...draftConfig, weeklyRules: next });
                        }}
                        className="bg-[#0B1020] border border-white/15 rounded-lg px-2 py-1.5 text-white font-bold"
                      >
                        <option value="pro">PRO</option>
                        <option value="plus">PLUS</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={720}
                        value={rule.durationHours}
                        onChange={(e) => {
                          const hours = Math.max(1, Number(e.target.value) || 48);
                          const next = [...draftConfig.weeklyRules];
                          next[idx] = {
                            ...rule,
                            durationHours: hours,
                            durationDays: Number((hours / 24).toFixed(2)),
                          };
                          setDraftConfig({ ...draftConfig, weeklyRules: next });
                        }}
                        className="bg-[#0B1020] border border-white/15 rounded-lg px-2 py-1.5 text-white tabular-nums"
                        placeholder="Hours"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Monthly Top 10 Editor */}
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-sky-300">
                Part 2 — Monthly Leaderboard Rewards (1st of Month 12:00 AM IST)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {draftConfig.monthlyRules.map((rule, idx) => (
                  <div
                    key={rule.rank}
                    className="rounded-xl p-3 bg-white/[0.03] border border-white/10 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-white">#{rule.rank}</span>
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) => {
                          const next = [...draftConfig.monthlyRules];
                          next[idx] = { ...rule, enabled: e.target.checked };
                          setDraftConfig({ ...draftConfig, monthlyRules: next });
                        }}
                      />
                    </div>
                    <select
                      value={rule.membershipType}
                      onChange={(e) => {
                        const next = [...draftConfig.monthlyRules];
                        next[idx] = {
                          ...rule,
                          membershipType: e.target.value as RewardMembershipType,
                        };
                        setDraftConfig({ ...draftConfig, monthlyRules: next });
                      }}
                      className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-2 py-1 text-white font-bold"
                    >
                      <option value="pro">PRO</option>
                      <option value="plus">PLUS</option>
                    </select>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={rule.durationDays}
                        onChange={(e) => {
                          const next = [...draftConfig.monthlyRules];
                          next[idx] = { ...rule, durationDays: Math.max(1, Number(e.target.value) || 1) };
                          setDraftConfig({ ...draftConfig, monthlyRules: next });
                        }}
                        className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-2 py-1 text-white tabular-nums"
                      />
                      <span className="text-[10px] text-slate-400">days</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Overall Lifetime Dual Membership Editor */}
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-400">
                Part 3 — Overall Lifetime Top 10 (Separate PRO + PLUS Days & Simultaneous Activation)
              </h4>
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.04] text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Rank</th>
                      <th className="px-3 py-2">PRO Days (0 = N/A)</th>
                      <th className="px-3 py-2">PLUS Days (0 = N/A)</th>
                      <th className="px-3 py-2">Simultaneous</th>
                      <th className="px-3 py-2">Enabled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 tabular-nums">
                    {draftConfig.overallRules.map((rule, idx) => (
                      <tr key={rule.rank}>
                        <td className="px-3 py-2 font-black text-amber-300">Rank #{rule.rank}</td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            max={90}
                            value={rule.proDays}
                            onChange={(e) => {
                              const next = [...draftConfig.overallRules];
                              next[idx] = { ...rule, proDays: Math.max(0, Number(e.target.value) || 0) };
                              setDraftConfig({ ...draftConfig, overallRules: next });
                            }}
                            className="w-24 bg-[#0B1020] border border-white/15 rounded-lg px-2 py-1 text-amber-200 font-bold"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            max={90}
                            value={rule.plusDays}
                            onChange={(e) => {
                              const next = [...draftConfig.overallRules];
                              next[idx] = { ...rule, plusDays: Math.max(0, Number(e.target.value) || 0) };
                              setDraftConfig({ ...draftConfig, overallRules: next });
                            }}
                            className="w-24 bg-[#0B1020] border border-white/15 rounded-lg px-2 py-1 text-sky-200 font-bold"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={rule.simultaneousActivation}
                            onChange={(e) => {
                              const next = [...draftConfig.overallRules];
                              next[idx] = { ...rule, simultaneousActivation: e.target.checked };
                              setDraftConfig({ ...draftConfig, overallRules: next });
                            }}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={rule.enabled}
                            onChange={(e) => {
                              const next = [...draftConfig.overallRules];
                              next[idx] = { ...rule, enabled: e.target.checked };
                              setDraftConfig({ ...draftConfig, overallRules: next });
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Version History & Rollback */}
          <div className="rounded-2xl p-5 bg-[#0F172A] border border-white/10 space-y-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <History size={15} className="text-amber-400" />
              <span>Configuration Version History & Rollback</span>
            </h3>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {data.configVersions.map((v) => (
                <div
                  key={v.version}
                  className="rounded-xl px-3.5 py-2.5 bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-black text-amber-300">v{v.version}</span> ·{' '}
                    <span className="text-white font-semibold">{v.summary}</span>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      Saved {formatIstDateTime(v.savedAt)} by {v.savedBy}
                    </div>
                  </div>
                  {v.version !== data.config.version && (
                    <button
                      type="button"
                      onClick={() => handleRollbackVersion(v.version)}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-amber-400/30 text-amber-200 text-[11px] font-bold shrink-0"
                    >
                      Rollback
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: INDIVIDUAL USER REWARD MANAGEMENT (PART 5D)                    */}
      {/* ==================================================================== */}
      {subTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* User Search & List */}
          <div className="lg:col-span-5 rounded-2xl p-4 bg-[#0F172A] border border-white/10 space-y-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Search by student name, email, or User ID..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0B1020] border border-white/15 text-xs text-white outline-none focus:border-amber-400"
              />
            </div>

            <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
              {userRows.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No users found. Click &ldquo;Sync Users&rdquo; at the top to import active users.
                </div>
              ) : (
                userRows.map((row) => {
                  const selected = selectedUserRow?.participant.userId === row.participant.userId;
                  return (
                    <button
                      key={row.participant.userId}
                      type="button"
                      onClick={() => setSelectedUserId(row.participant.userId)}
                      className={`w-full text-left rounded-xl p-3 border transition-colors ${
                        selected
                          ? 'bg-amber-500/15 border-amber-400/50'
                          : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          data-no-translate="true"
                          translate="no"
                          className="font-bold text-xs text-white truncate notranslate"
                        >
                          {row.participant.displayName}
                        </span>
                        <span className="text-[10px] font-black uppercase text-amber-300">
                          {row.summary.effectivePlan}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {row.participant.userId} · {row.participant.lifetimeXp.toLocaleString()} XP
                      </div>
                      <div className="text-[10px] text-slate-300 mt-1 tabular-nums flex flex-wrap items-center gap-x-2">
                        <span className="text-emerald-400 font-bold">
                          Paid:{' '}
                          {row.summary.activePaidPro
                            ? 'PRO'
                            : row.summary.activePaidPlus
                              ? 'PLUS'
                              : 'None'}
                        </span>
                        <span>·</span>
                        <span>
                          Free Rewards: {row.summary.activeProEntitlements.length} PRO /{' '}
                          {row.summary.activePlusEntitlements.length} PLUS
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Selected User Inspector & Manual Grant */}
          <div className="lg:col-span-7 space-y-4">
            {selectedUserRow ? (
              <>
                <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/25 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3
                        data-no-translate="true"
                        translate="no"
                        className="text-base font-black text-white notranslate"
                      >
                        {selectedUserRow.participant.displayName}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        ID: {selectedUserRow.participant.userId} · Lifetime XP:{' '}
                        <strong className="text-amber-300">
                          {selectedUserRow.participant.lifetimeXp.toLocaleString()}
                        </strong>
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-black uppercase">
                      Effective: {selectedUserRow.summary.effectivePlan}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{selectedUserRow.summary.transitionMessage}</p>

                  {/* Authorized Manual Reward Grant Form */}
                  <form
                    onSubmit={handleManualGrant}
                    className="rounded-xl p-4 bg-[#0B1020] border border-white/10 space-y-3"
                  >
                    <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                      <Plus size={14} />
                      <span>Grant Authorized Membership Reward (Audit Logged)</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <select
                        value={grantForm.membershipType}
                        onChange={(e) =>
                          setGrantForm({
                            ...grantForm,
                            membershipType: e.target.value as RewardMembershipType,
                          })
                        }
                        className="bg-slate-900 border border-white/15 rounded-lg px-2 py-1.5 text-white font-bold"
                      >
                        <option value="pro">PRO</option>
                        <option value="plus">PLUS</option>
                      </select>
                      <select
                        value={grantForm.rewardCategory}
                        onChange={(e) =>
                          setGrantForm({
                            ...grantForm,
                            rewardCategory: e.target.value as any,
                          })
                        }
                        className="bg-slate-900 border border-white/15 rounded-lg px-2 py-1.5 text-white"
                      >
                        <option value="manual">Manual Authorized</option>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                        <option value="overall">Overall</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={grantForm.durationDays}
                        onChange={(e) =>
                          setGrantForm({ ...grantForm, durationDays: Number(e.target.value) || 2 })
                        }
                        className="bg-slate-900 border border-white/15 rounded-lg px-2 py-1.5 text-white tabular-nums"
                        placeholder="Days"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={grantForm.rank}
                        onChange={(e) =>
                          setGrantForm({ ...grantForm, rank: Number(e.target.value) || 0 })
                        }
                        className="bg-slate-900 border border-white/15 rounded-lg px-2 py-1.5 text-white tabular-nums"
                        placeholder="Rank"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={grantForm.reason}
                        onChange={(e) => setGrantForm({ ...grantForm, reason: e.target.value })}
                        placeholder="Audit reason (e.g., Verified rank correction)..."
                        className="flex-1 bg-slate-900 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white"
                        required
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shrink-0"
                      >
                        Grant Reward
                      </button>
                    </div>
                  </form>
                </div>

                {/* SECTION A: PAID MEMBERSHIP & PURCHASE HISTORY (PROTECTED — NEVER MODIFIED BY REWARDS) */}
                <div className="rounded-2xl p-5 bg-[#0F172A] border border-emerald-500/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Lock size={14} className="text-emerald-400" />
                      <h4 className="text-xs font-black uppercase tracking-wider text-emerald-300">
                        Paid Memberships & Purchase History ({selectedUserRow.summary.paidEntitlements?.length ?? 0})
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-400">
                      Protected · Never overwritten by rewards
                    </span>
                  </div>

                  {/* Active Purchased PRO vs Purchased PLUS summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl p-3 bg-white/[0.03] border border-white/10">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase text-amber-300">
                          Purchased PRO (PAID)
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase ${
                            selectedUserRow.summary.activePaidPro ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {selectedUserRow.summary.activePaidPro ? 'Active' : 'None'}
                        </span>
                      </div>
                      {selectedUserRow.summary.activePaidPro ? (
                        <div className="mt-1.5 space-y-0.5 text-[11px] tabular-nums">
                          <div className="text-white font-bold">
                            Ref: {selectedUserRow.summary.activePaidPro.referenceId}
                          </div>
                          <div className="text-slate-400">
                            {formatIstDateTime(selectedUserRow.summary.activePaidPro.activatedAt)} →{' '}
                            {formatIstDateTime(selectedUserRow.summary.activePaidPro.expiresAt)}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1 text-[11px] text-slate-400">No active paid PRO plan.</div>
                      )}
                    </div>

                    <div className="rounded-xl p-3 bg-white/[0.03] border border-white/10">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase text-sky-300">
                          Purchased PLUS (PAID)
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase ${
                            selectedUserRow.summary.activePaidPlus ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {selectedUserRow.summary.activePaidPlus ? 'Active' : 'None'}
                        </span>
                      </div>
                      {selectedUserRow.summary.activePaidPlus ? (
                        <div className="mt-1.5 space-y-0.5 text-[11px] tabular-nums">
                          <div className="text-white font-bold">
                            Ref: {selectedUserRow.summary.activePaidPlus.referenceId}
                          </div>
                          <div className="text-slate-400">
                            {formatIstDateTime(selectedUserRow.summary.activePaidPlus.activatedAt)} →{' '}
                            {formatIstDateTime(selectedUserRow.summary.activePaidPlus.expiresAt)}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1 text-[11px] text-slate-400">No active paid PLUS plan.</div>
                      )}
                    </div>
                  </div>

                  {(selectedUserRow.summary.paidEntitlements?.length ?? 0) === 0 ? (
                    <p className="text-xs text-slate-400">
                      No paid purchases recorded for this user. Manage verified UPI payments under Payment Verification.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedUserRow.summary.paidEntitlements.map((paid) => (
                        <div
                          key={paid.id}
                          className="rounded-xl p-3 bg-emerald-500/[0.04] border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`font-black uppercase ${
                                  paid.membershipType === 'pro' ? 'text-amber-300' : 'text-sky-300'
                                }`}
                              >
                                PAID {paid.membershipType} · {paid.billingCycle}
                              </span>
                              <span className="text-[10px] font-mono text-slate-300">
                                {paid.referenceId}
                              </span>
                              {typeof paid.amountPaidInr === 'number' && paid.amountPaidInr > 0 && (
                                <span className="text-[10px] font-bold text-emerald-300 tabular-nums">
                                  ₹{paid.amountPaidInr}
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-black uppercase ${
                                  paid.status === 'active' ? 'text-emerald-400' : 'text-slate-400'
                                }`}
                              >
                                {paid.status}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                              Activated: {formatIstDateTime(paid.activatedAt)} → Expires:{' '}
                              {formatIstDateTime(paid.expiresAt)}
                              {paid.status === 'active'
                                ? ` (${formatRemainingDuration(paid.expiresAt)})`
                                : ''}
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-emerald-400 shrink-0 flex items-center gap-1">
                            <ShieldCheck size={12} />
                            <span>Paid Protected</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* SECTION B: FREE LEADERBOARD REWARDS (WEEKLY / MONTHLY / OVERALL / MANUAL) */}
                <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/25 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-amber-300">
                      Free Leaderboard Rewards & History ({selectedUserRow.summary.allEntitlements.length})
                    </h4>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      Weekly: {selectedUserRow.summary.weeklyRewards?.length ?? 0} · Monthly:{' '}
                      {selectedUserRow.summary.monthlyRewards?.length ?? 0} · Overall:{' '}
                      {selectedUserRow.summary.overallRewards?.length ?? 0}
                    </span>
                  </div>
                  {selectedUserRow.summary.allEntitlements.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No free leaderboard rewards recorded for this user.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedUserRow.summary.allEntitlements.map((ent) => (
                        <div
                          key={ent.id}
                          className="rounded-xl p-3 bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`font-black uppercase ${
                                  ent.membershipType === 'pro' ? 'text-amber-300' : 'text-sky-300'
                                }`}
                              >
                                REWARD {ent.membershipType} · {ent.durationDays}d
                              </span>
                              <span className="text-slate-300">
                                {ent.rewardCategory} {ent.rank > 0 ? `#${ent.rank}` : ''} ({ent.leaderboardCycle})
                              </span>
                              <span
                                className={`text-[10px] font-black uppercase ${
                                  ent.status === 'active'
                                    ? 'text-emerald-400'
                                    : ent.status === 'expired'
                                      ? 'text-slate-400'
                                      : 'text-rose-400'
                                }`}
                              >
                                {ent.status}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                              {formatIstDateTime(ent.activatedAt)} → {formatIstDateTime(ent.expiresAt)}
                              {ent.status === 'active'
                                ? ` (${formatRemainingDuration(ent.expiresAt)})`
                                : ''}
                              {ent.referenceId ? ` · Ref: ${ent.referenceId}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {ent.status !== 'revoked' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEnt(ent);
                                  setEditEntExpires(ent.expiresAt.slice(0, 16));
                                  setEditEntTier(ent.membershipType);
                                  setEditEntReason('');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] font-bold"
                              >
                                Edit
                              </button>
                            )}
                            {(ent.status === 'failed' || ent.status === 'pending') && (
                              <button
                                type="button"
                                onClick={() => handleRetryEntitlement(ent)}
                                className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-300 text-[11px] font-bold"
                              >
                                Retry
                              </button>
                            )}
                            {ent.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => handleRevokeEntitlement(ent)}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 text-[11px] font-bold"
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="rounded-2xl p-8 bg-[#0F172A] border border-white/10 text-center text-xs text-slate-400">
                Select a student on the left to inspect entitlements and manage rewards.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 5: PREMIUM CERTIFICATE MANAGEMENT (PART 5E)                       */}
      {/* ==================================================================== */}
      {subTab === 'certificates' && data && (
        <div className="space-y-4">
          <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/25 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white">
                  Leaderboard Achievement Certificates ({data.certificates.length})
                </h3>
                <p className="text-[11px] text-slate-400">
                  Preserves all 10 luxury level designs & Official Founder Signature ({data.config.certificates.founderName}).
                </p>
              </div>
            </div>

            {data.certificates.length === 0 ? (
              <p className="text-xs text-slate-400">
                Leaderboard winner certificates will appear here automatically upon cycle finalization.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="rounded-xl p-4 bg-white/[0.03] border border-white/10 flex flex-col justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-amber-300 uppercase">
                          {cert.category} · Rank #{cert.rank}
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase ${
                            cert.status === 'active' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {cert.status}
                        </span>
                      </div>
                      <div className="text-sm font-black text-white mt-1">{cert.winnerName}</div>
                      <div className="text-[11px] text-slate-300">
                        {cert.cycleLabel} · {cert.membershipAwarded} · {cert.xp.toLocaleString()} XP
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-1">
                        Verify: {cert.verificationCode} · Design Level #{cert.templateLevel}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setPreviewCert(cert)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black text-[11px]"
                      >
                        <Eye size={12} />
                        <span>Preview / Print</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditCert({ ...cert })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 text-white font-bold text-[11px]"
                      >
                        <Edit3 size={12} />
                        <span>Edit / Revoke</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 6: HALL OF FAME MANAGEMENT (PART 5F)                              */}
      {/* ==================================================================== */}
      {subTab === 'hall_of_fame' && data && (
        <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/25 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-white">
                Hall of Fame Manager ({data.hallOfFame.length} Records)
              </h3>
              <p className="text-[11px] text-slate-400">
                Publish, unpublish, archive, or add featured notes while preserving permanent historical records.
              </p>
            </div>
          </div>

          {data.hallOfFame.length === 0 ? (
            <p className="text-xs text-slate-400">No Hall of Fame entries recorded yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.hallOfFame.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl p-4 bg-white/[0.03] border border-white/10 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black text-amber-300 uppercase">
                      {entry.category} #{entry.rank}
                    </span>
                    <span
                      className={`text-[10px] font-black uppercase ${
                        entry.status === 'published'
                          ? 'text-emerald-400'
                          : entry.status === 'draft'
                            ? 'text-amber-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {entry.status}
                    </span>
                  </div>
                  <div className="font-black text-white text-sm">{entry.winnerName}</div>
                  <div className="text-slate-300">{entry.cycleLabel} · {entry.membershipSummary}</div>
                  <div className="text-[10px] text-slate-400 tabular-nums">
                    {entry.xp.toLocaleString()} XP · {formatIstDateTime(entry.achievedAt)}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditHof({ ...entry })}
                    className="w-full mt-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 font-bold text-amber-200"
                  >
                    Edit / Status Control
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 7: NOTIFICATION MANAGEMENT (PART 5G)                              */}
      {/* ==================================================================== */}
      {subTab === 'notifications' && data && (
        <div className="space-y-4">
          <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/25 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white">Editable Notification Templates</h3>
                <p className="text-[11px] text-slate-400">
                  Sent only after verified backend confirmation. Supports {'{{name}}'}, {'{{rank}}'}, {'{{cycle}}'}, {'{{reward}}'}, {'{{expiresAt}}'}.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveTemplates}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black"
              >
                <Save size={13} />
                <span>Save Templates</span>
              </button>
            </div>

            <div className="space-y-3">
              {draftTemplates.map((tpl, idx) => (
                <div
                  key={tpl.id}
                  className="rounded-xl p-3.5 bg-white/[0.03] border border-white/10 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black text-amber-300">{tpl.label}</span>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-200">
                      <input
                        type="checkbox"
                        checked={tpl.enabled}
                        onChange={(e) => {
                          const next = [...draftTemplates];
                          next[idx] = { ...tpl, enabled: e.target.checked };
                          setDraftTemplates(next);
                        }}
                      />
                      Enabled
                    </label>
                  </div>
                  <input
                    type="text"
                    value={tpl.titleTemplate}
                    onChange={(e) => {
                      const next = [...draftTemplates];
                      next[idx] = { ...tpl, titleTemplate: e.target.value };
                      setDraftTemplates(next);
                    }}
                    className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-3 py-1.5 text-white font-semibold"
                  />
                  <textarea
                    rows={2}
                    value={tpl.bodyTemplate}
                    onChange={(e) => {
                      const next = [...draftTemplates];
                      next[idx] = { ...tpl, bodyTemplate: e.target.value };
                      setDraftTemplates(next);
                    }}
                    className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-3 py-1.5 text-slate-200"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Direct / Scheduled Dispatch + Delivery History */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={handleSendCustomNotif}
              className="rounded-2xl p-5 bg-[#0F172A] border border-white/10 space-y-3 text-xs"
            >
              <h3 className="text-sm font-black text-white flex items-center gap-1.5">
                <Send size={14} className="text-amber-400" />
                <span>Send or Schedule Direct Notification</span>
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customNotif.userId}
                  onChange={(e) => setCustomNotif({ ...customNotif, userId: e.target.value })}
                  placeholder="Target User ID *"
                  className="bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white"
                  required
                />
                <input
                  type="text"
                  value={customNotif.userName}
                  onChange={(e) => setCustomNotif({ ...customNotif, userName: e.target.value })}
                  placeholder="Student Name"
                  className="bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <input
                type="text"
                value={customNotif.title}
                onChange={(e) => setCustomNotif({ ...customNotif, title: e.target.value })}
                placeholder="Notification Title *"
                className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white"
                required
              />
              <textarea
                rows={3}
                value={customNotif.message}
                onChange={(e) => setCustomNotif({ ...customNotif, message: e.target.value })}
                placeholder="Notification Message *"
                className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white"
                required
              />
              <div className="flex items-center justify-between gap-2">
                <input
                  type="datetime-local"
                  value={customNotif.scheduledFor}
                  onChange={(e) => setCustomNotif({ ...customNotif, scheduledFor: e.target.value })}
                  className="bg-[#0B1020] border border-white/15 rounded-lg px-2 py-1.5 text-slate-300"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black"
                >
                  Dispatch
                </button>
              </div>
            </form>

            <div className="rounded-2xl p-5 bg-[#0F172A] border border-white/10 space-y-3">
              <h3 className="text-sm font-black text-white">
                Delivery Log ({data.notifications.length})
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {data.notifications.slice(0, 30).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl p-2.5 bg-white/[0.03] border border-white/10 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white truncate">{n.title}</span>
                      <span
                        className={`text-[10px] font-black uppercase ${
                          n.status === 'delivered'
                            ? 'text-emerald-400'
                            : n.status === 'scheduled'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }`}
                      >
                        {n.status}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      To:{' '}
                      <span data-no-translate="true" translate="no" className="notranslate">
                        {n.userName || n.userId}
                      </span>{' '}
                      · {formatIstDateTime(n.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 8: APP-LIKE CMS EDITOR (PART 5H)                                  */}
      {/* ==================================================================== */}
      {subTab === 'cms' && draftCms && (
        <div className="space-y-4">
          <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/25 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white">
                  App-Like Leaderboard Content & Visibility Editor
                </h3>
                <p className="text-[11px] text-slate-400">
                  Changes publish directly to the live Leaderboard & Dashboard UI from the database.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveCms}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black"
              >
                <Save size={13} />
                <span>Publish CMS</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-slate-400">Page Title</label>
                <input
                  type="text"
                  value={draftCms.pageTitle}
                  onChange={(e) => setDraftCms({ ...draftCms, pageTitle: e.target.value })}
                  className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-slate-400">Brand Tagline</label>
                <input
                  type="text"
                  value={draftCms.brandTagline}
                  onChange={(e) => setDraftCms({ ...draftCms, brandTagline: e.target.value })}
                  className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-amber-300 font-bold"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-[10px] font-bold uppercase text-slate-400">Page Subtitle</label>
                <input
                  type="text"
                  value={draftCms.pageSubtitle}
                  onChange={(e) => setDraftCms({ ...draftCms, pageSubtitle: e.target.value })}
                  className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-[10px] font-bold uppercase text-slate-400">About & Benefits Summary</label>
                <textarea
                  rows={2}
                  value={draftCms.aboutSummary}
                  onChange={(e) => setDraftCms({ ...draftCms, aboutSummary: e.target.value })}
                  className="w-full bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
              </div>
            </div>

            {/* Feature Visibility Toggles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  { key: 'showHallOfFame', label: 'Show Hall of Fame' },
                  { key: 'showPastWinners', label: 'Show Past Winners' },
                  { key: 'showCountdown', label: 'Show IST Countdown' },
                  { key: 'showDualMembershipCallout', label: 'Dual Membership Callout' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="rounded-xl p-3 bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2"
                >
                  <span className="font-bold text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draftCms[item.key])}
                    onChange={(e) => setDraftCms({ ...draftCms, [item.key]: e.target.checked })}
                  />
                </label>
              ))}
            </div>

            {/* Editable Benefits List */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase text-amber-300">
                About & Benefits Bullet Items
              </label>
              {draftCms.benefitsList.map((b, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    type="text"
                    value={b}
                    onChange={(e) => {
                      const next = [...draftCms.benefitsList];
                      next[i] = e.target.value;
                      setDraftCms({ ...draftCms, benefitsList: next });
                    }}
                    className="flex-1 bg-[#0B1020] border border-white/15 rounded-lg px-3 py-1.5 text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraftCms({
                        ...draftCms,
                        benefitsList: draftCms.benefitsList.filter((_, idx) => idx !== i),
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 font-bold"
                  >
                    Remove
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBenefit}
                  onChange={(e) => setNewBenefit(e.target.value)}
                  placeholder="Add new benefit item..."
                  className="flex-1 bg-[#0B1020] border border-white/15 rounded-lg px-3 py-1.5 text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newBenefit.trim()) return;
                    setDraftCms({
                      ...draftCms,
                      benefitsList: [...draftCms.benefitsList, newBenefit.trim()],
                    });
                    setNewBenefit('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/10 text-amber-300 font-bold"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* Announcements Manager */}
          <div className="rounded-2xl p-5 bg-[#0F172A] border border-white/10 space-y-3 text-xs">
            <h3 className="text-sm font-black text-white">Leaderboard Announcements (Publish / Archive / Restore)</h3>
            <form onSubmit={handleSaveAnnouncement} className="grid grid-cols-1 md:grid-cols-12 gap-2">
              <input
                type="text"
                value={newAnn.title}
                onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })}
                placeholder="Announcement Title..."
                className="md:col-span-4 bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white"
                required
              />
              <input
                type="text"
                value={newAnn.message}
                onChange={(e) => setNewAnn({ ...newAnn, message: e.target.value })}
                placeholder="Announcement Message..."
                className="md:col-span-6 bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white"
                required
              />
              <button
                type="submit"
                disabled={busy}
                className="md:col-span-2 rounded-lg bg-amber-400 text-slate-950 font-black py-2"
              >
                Publish
              </button>
            </form>

            <div className="space-y-2">
              {(draftCms.announcements || []).map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-xl p-3 bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-bold text-white">{ann.title}</span>{' '}
                    <span className="text-[10px] font-black uppercase text-amber-300">
                      [{ann.status}]
                    </span>
                    <div className="text-slate-400">{ann.message}</div>
                  </div>
                  <div className="flex gap-1.5">
                    {ann.status !== 'published' && (
                      <button
                        type="button"
                        onClick={() => handleToggleAnnouncementStatus(ann, 'published')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold"
                      >
                        Publish
                      </button>
                    )}
                    {ann.status === 'published' && (
                      <button
                        type="button"
                        onClick={() => handleToggleAnnouncementStatus(ann, 'draft')}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-bold"
                      >
                        Unpublish
                      </button>
                    )}
                    {ann.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => handleToggleAnnouncementStatus(ann, 'archived')}
                        className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-300 font-bold"
                      >
                        Archive
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 9: ADMIN RBAC ROLES & AUDIT LOG (PART 5I & 5J)                    */}
      {/* ==================================================================== */}
      {subTab === 'security' && data && (
        <div className="space-y-4">
          {/* RBAC Role Management */}
          <div className="rounded-2xl p-5 bg-[#0F172A] border border-amber-500/25 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Lock size={15} className="text-amber-400" />
                  <span>Backend-Enforced Admin Roles & Permissions (RBAC)</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  Roles are verified on every backend API request: Super Admin, Reward Manager, Content Manager, Viewer.
                </p>
              </div>
            </div>

            {data.permissions.manageRoles && (
              <form onSubmit={handleSaveRole} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="email"
                  value={newRoleForm.email}
                  onChange={(e) => setNewRoleForm({ ...newRoleForm, email: e.target.value })}
                  placeholder="Admin Gmail *"
                  className="sm:col-span-4 bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white"
                  required
                />
                <input
                  type="text"
                  value={newRoleForm.displayName}
                  onChange={(e) => setNewRoleForm({ ...newRoleForm, displayName: e.target.value })}
                  placeholder="Display Name"
                  className="sm:col-span-3 bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
                <select
                  value={newRoleForm.role}
                  onChange={(e) => setNewRoleForm({ ...newRoleForm, role: e.target.value as AdminRole })}
                  className="sm:col-span-3 bg-[#0B1020] border border-white/15 rounded-lg px-3 py-2 text-white font-bold"
                >
                  <option value="super_admin">Super Admin</option>
                  <option value="reward_manager">Reward Manager</option>
                  <option value="content_manager">Content Manager</option>
                  <option value="viewer">Viewer (Read-Only)</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="sm:col-span-2 rounded-lg bg-amber-400 text-slate-950 font-black py-2"
                >
                  Save Role
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {data.adminRoles.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl p-3 bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div
                      data-no-translate="true"
                      translate="no"
                      className="font-bold text-white truncate notranslate"
                    >
                      {r.displayName}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{r.email}</div>
                  </div>
                  <span className="text-[10px] font-black uppercase text-amber-300 shrink-0">
                    {r.role.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Searchable Immutable Audit Log + CSV / JSON Export */}
          <div className="rounded-2xl p-5 bg-[#0F172A] border border-white/10 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-white">
                Immutable Admin Audit Log ({filteredAuditLogs.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search action, email, target..."
                  className="bg-[#0B1020] border border-white/15 rounded-lg px-3 py-1.5 text-white"
                />
                <select
                  value={auditTypeFilter}
                  onChange={(e) => setAuditTypeFilter(e.target.value)}
                  className="bg-[#0B1020] border border-white/15 rounded-lg px-2.5 py-1.5 text-white"
                >
                  <option value="all">All Targets</option>
                  <option value="paid_membership">Paid Memberships</option>
                  <option value="entitlement">Free Rewards</option>
                  <option value="reward_config">Reward Config</option>
                  <option value="scheduler">Scheduler</option>
                  <option value="certificate">Certificates</option>
                  <option value="hall_of_fame">Hall of Fame</option>
                  <option value="notification">Notifications</option>
                  <option value="cms">CMS</option>
                  <option value="admin_role">Admin Roles</option>
                </select>
                <button
                  type="button"
                  onClick={handleExportAuditCsv}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black"
                >
                  <FileSpreadsheet size={13} />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportAuditJson}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 text-white font-bold"
                >
                  <Download size={13} />
                  <span>JSON</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.04] text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2">Timestamp (IST)</th>
                    <th className="px-3 py-2">Admin & Role</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Target</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredAuditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-2 tabular-nums text-slate-400 whitespace-nowrap">
                        {formatIstDateTime(l.timestamp)}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-bold text-white">{l.adminEmail}</div>
                        <div className="text-[10px] text-amber-300 uppercase">{l.role}</div>
                      </td>
                      <td className="px-3 py-2 font-mono font-bold text-sky-300">{l.action}</td>
                      <td className="px-3 py-2 text-slate-300">
                        {l.targetType}:{l.targetId}
                      </td>
                      <td className="px-3 py-2 uppercase font-black">
                        <span className={l.status === 'success' ? 'text-emerald-400' : 'text-rose-400'}>
                          {l.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-300 max-w-xs truncate">{l.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALS: Config Preview, Save Confirm, Entitlement Edit, Cert, HOF    */}
      {/* ==================================================================== */}
      {showConfigPreview && draftConfig && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-[#0B1020] border border-amber-500/35 p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-300">Preview Reward Configuration</h3>
              <button type="button" onClick={() => setShowConfigPreview(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              <div className="font-bold text-white">Weekly Rules:</div>
              {draftConfig.weeklyRules.map((r) => (
                <div key={r.rank} className="text-slate-300">
                  #{r.rank}: {r.membershipType.toUpperCase()} — {r.durationHours}h ({r.enabled ? 'Active' : 'Disabled'})
                </div>
              ))}
              <div className="font-bold text-white pt-2">Overall Lifetime Dual Rules:</div>
              {draftConfig.overallRules.map((r) => (
                <div key={r.rank} className="text-slate-300">
                  #{r.rank}: PRO {r.proDays}d + PLUS {r.plusDays}d ({r.simultaneousActivation ? 'Simultaneous' : 'Single'})
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfigPreview(false)}
                className="px-4 py-2 rounded-xl bg-white/10 font-bold"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowConfigPreview(false);
                  setShowSaveConfirm(true);
                }}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black"
              >
                Proceed to Save
              </button>
            </div>
          </div>
        </div>
      )}

      {showSaveConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0B1020] border border-amber-500/40 p-5 space-y-4 text-xs">
            <h3 className="text-sm font-black text-white">Confirm & Publish Reward Configuration</h3>
            <p className="text-slate-300">
              A new versioned snapshot will be saved with rollback support and recorded in the Admin Audit Log.
            </p>
            <input
              type="text"
              value={configSummaryNote}
              onChange={(e) => setConfigSummaryNote(e.target.value)}
              placeholder="Change summary (e.g., Updated Overall #1–#5 dual durations)..."
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSaveConfirm(false)}
                className="px-4 py-2 rounded-xl bg-white/10 font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRewardConfig}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black"
              >
                Confirm & Publish
              </button>
            </div>
          </div>
        </div>
      )}

      {editingEnt && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0B1020] border border-amber-500/40 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-black text-white">
              Edit Entitlement (
              <span data-no-translate="true" translate="no" className="notranslate">
                {editingEnt.userName}
              </span>
              )
            </h3>
            <select
              value={editEntTier}
              onChange={(e) => setEditEntTier(e.target.value as RewardMembershipType)}
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white font-bold"
            >
              <option value="pro">PRO</option>
              <option value="plus">PLUS</option>
            </select>
            <input
              type="datetime-local"
              value={editEntExpires}
              onChange={(e) => setEditEntExpires(e.target.value)}
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white"
            />
            <input
              type="text"
              value={editEntReason}
              onChange={(e) => setEditEntReason(e.target.value)}
              placeholder="Audit reason..."
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingEnt(null)}
                className="px-4 py-2 rounded-xl bg-white/10 font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEntitlementEdit}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black"
              >
                Save Update
              </button>
            </div>
          </div>
        </div>
      )}

      {previewCert && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-[#0B1020] border-2 border-amber-400/70 p-6 sm:p-8 text-center space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-[0.25em] text-amber-400">
                NIRAJ SMARTSTUDY AI
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-black"
                >
                  <Printer size={13} />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="p-1.5 rounded-lg bg-white/10"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div className="text-[10px] font-bold uppercase tracking-[0.28em] text-slate-400">
              LEARN. COMPETE. ACHIEVE. EXCEL.
            </div>
            <h3 className="text-2xl font-black text-amber-300">
              {previewCert.customTitle || 'OFFICIAL LEADERBOARD ACHIEVEMENT CERTIFICATE'}
            </h3>
            <p className="text-xs text-slate-300">Proudly Awarded To</p>
            <div className="text-3xl font-black text-white">{previewCert.winnerName}</div>
            <p className="text-xs text-slate-200 max-w-lg mx-auto">
              {previewCert.customSubtitle ||
                `For achieving Rank #${previewCert.rank} in the ${previewCert.category.toUpperCase()} Leaderboard (${previewCert.cycleLabel}) with ${previewCert.xp.toLocaleString()} Study XP and earning ${previewCert.membershipAwarded}.`}
            </p>
            <div className="pt-4 border-t border-amber-500/25 flex items-end justify-between text-left text-[11px]">
              <div>
                <div className="text-slate-400">Verification Code</div>
                <div className="font-mono font-bold text-amber-300">{previewCert.verificationCode}</div>
                <div className="text-slate-400 mt-1">
                  Date: {formatIstDateTime(previewCert.achievementDate)}
                </div>
              </div>
              <div className="text-right">
                {cleanSigPreviewUrl ? (
                  <img
                    src={cleanSigPreviewUrl}
                    alt="Founder Signature"
                    className="h-10 ml-auto object-contain"
                  />
                ) : (
                  <div className="h-10 flex items-center justify-end text-amber-300 font-serif italic text-lg">
                    Nkumar
                  </div>
                )}
                <div className="font-black text-white mt-1">{previewCert.founderName}</div>
                <div className="text-[10px] text-amber-400 font-bold uppercase">
                  FOUNDER & DEVELOPER
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {editCert && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0B1020] border border-amber-500/40 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-black text-white">Edit Certificate ({editCert.verificationCode})</h3>
            <input
              type="text"
              value={editCert.winnerName}
              onChange={(e) => setEditCert({ ...editCert, winnerName: e.target.value })}
              placeholder="Winner Name"
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white"
            />
            <select
              value={editCert.templateLevel}
              onChange={(e) => setEditCert({ ...editCert, templateLevel: Number(e.target.value) })}
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white"
            >
              {CERTIFICATE_LEVEL_THEMES.map((t) => (
                <option key={t.level} value={t.level}>
                  Level {t.level} — {t.editionName}
                </option>
              ))}
            </select>
            <select
              value={editCert.status}
              onChange={(e) =>
                setEditCert({ ...editCert, status: e.target.value as 'active' | 'revoked' })
              }
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white font-bold"
            >
              <option value="active">Active (Valid)</option>
              <option value="revoked">Revoked</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditCert(null)}
                className="px-4 py-2 rounded-xl bg-white/10 font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveCertEdit}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black"
              >
                Save Certificate
              </button>
            </div>
          </div>
        </div>
      )}

      {editHof && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0B1020] border border-amber-500/40 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-black text-white">Edit Hall of Fame Entry</h3>
            <input
              type="text"
              value={editHof.winnerName}
              onChange={(e) => setEditHof({ ...editHof, winnerName: e.target.value })}
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white"
            />
            <input
              type="text"
              value={editHof.membershipSummary}
              onChange={(e) => setEditHof({ ...editHof, membershipSummary: e.target.value })}
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white"
            />
            <textarea
              rows={2}
              value={editHof.featuredNote || ''}
              onChange={(e) => setEditHof({ ...editHof, featuredNote: e.target.value })}
              placeholder="Featured honor note..."
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white"
            />
            <select
              value={editHof.status}
              onChange={(e) => setEditHof({ ...editHof, status: e.target.value as ContentStatus })}
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white font-bold"
            >
              <option value="published">Published</option>
              <option value="draft">Unpublished (Draft)</option>
              <option value="archived">Archived</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditHof(null)}
                className="px-4 py-2 rounded-xl bg-white/10 font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveHofEdit}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black"
              >
                Save Entry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
