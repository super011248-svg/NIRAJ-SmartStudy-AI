import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Bell,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crown,
  History,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useMembership } from '../lib/MembershipContext';
import { useAuth } from '../lib/AuthContext';
import {
  formatIstDateTime,
  formatRemainingDuration,
  type MembershipEntitlementRecord,
} from '../lib/leaderboardRewardsTypes';

function categoryLabel(cat: string): string {
  if (cat === 'weekly') return 'Weekly Leaderboard';
  if (cat === 'monthly') return 'Monthly Leaderboard';
  if (cat === 'overall') return 'Overall Lifetime';
  return 'Authorized Reward';
}

export const DashboardMembershipRewards: React.FC = () => {
  const { user } = useAuth();
  const {
    activePlan,
    entitlementSummary,
    rewardCertificates,
    rewardNotifications,
    refreshEntitlements,
    markRewardNotificationRead,
  } = useMembership();

  const [tab, setTab] = useState<'active' | 'history' | 'certificates'>('active');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshEntitlements();
    } finally {
      setRefreshing(false);
    }
  };

  const activePro = entitlementSummary?.activeProEntitlements ?? [];
  const activePlus = entitlementSummary?.activePlusEntitlements ?? [];
  const allEntitlements = entitlementSummary?.allEntitlements ?? [];
  const unreadNotifs = rewardNotifications.filter((n) => !n.read);

  // Determine the latest PRO and PLUS status (including recently expired dual membership items)
  const primaryPro: MembershipEntitlementRecord | null =
    activePro[0] ??
    allEntitlements.find((e) => e.membershipType === 'pro' && e.status === 'expired') ??
    null;
  const primaryPlus: MembershipEntitlementRecord | null =
    activePlus[0] ??
    allEntitlements.find((e) => e.membershipType === 'plus' && e.status === 'expired') ??
    null;

  return (
    <section className="rounded-3xl overflow-hidden border border-amber-500/30 bg-[#0B1020] text-slate-100 shadow-2xl shadow-slate-950/30">
      {/* Luxury Header */}
      <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-amber-500/20 bg-gradient-to-r from-[#0B1020] via-[#131C35] to-[#0B1020] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-amber-400">
            <Crown size={14} />
            <span>NIRAJ SmartStudy AI · Membership Rewards</span>
          </div>
          <h3 className="text-lg sm:text-xl font-black tracking-tight text-white">
            Active Entitlements & Dual Membership Status
          </h3>
          <p className="text-xs text-slate-400">
            {entitlementSummary?.transitionMessage ||
              'Compete in Weekly, Monthly & Overall Lifetime leaderboards to automatically unlock PRO & PLUS memberships.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 transition-colors"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            <span>Sync</span>
          </button>
          <Link
            to="/leaderboard"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-black shadow-md shadow-amber-500/20 hover:brightness-105 transition-all"
          >
            <Trophy size={13} />
            <span>Leaderboard</span>
            <ChevronRight size={13} />
          </Link>
        </div>
      </div>

      {/* Effective Membership & Sub-Navigation */}
      <div className="px-5 py-4 sm:px-6 space-y-4">
        {entitlementSummary?.paidProtectionActive && (
          <div className="rounded-2xl px-4 py-3 bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-start gap-2.5">
              <ShieldCheck size={16} className="text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-black text-emerald-300 uppercase tracking-wider text-[11px]">
                  Paid Membership Protection Active
                </div>
                <p className="text-slate-200 mt-0.5">{entitlementSummary.protectedPaidNote}</p>
              </div>
            </div>
            {(entitlementSummary.activePaidPro || entitlementSummary.activePaidPlus) && (
              <div className="text-[11px] font-bold text-emerald-300 tabular-nums shrink-0">
                {entitlementSummary.activePaidPro
                  ? `Paid PRO · ${formatRemainingDuration(entitlementSummary.activePaidPro.expiresAt)}`
                  : entitlementSummary.activePaidPlus
                    ? `Paid PLUS · ${formatRemainingDuration(entitlementSummary.activePaidPlus.expiresAt)}`
                    : ''}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Current Effective Plan */}
          <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Effective Membership
              </span>
              <ShieldCheck size={15} className="text-amber-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-black tracking-tight text-amber-300 uppercase">
                {activePlan}
              </span>
              <span className="text-[11px] font-semibold text-slate-400">
                {entitlementSummary?.effectiveSource === 'paid_subscription'
                  ? 'Paid Plan Protected'
                  : entitlementSummary?.effectiveSource === 'leaderboard_reward'
                    ? 'Bonus Reward Active'
                    : user
                      ? 'Standard Free Access'
                      : 'Sign in to earn rewards'}
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Priority: <span className="text-slate-200 font-bold">PRO &gt; PLUS &gt; FREE</span> · Restores to{' '}
              <span className="text-amber-300 font-bold uppercase">
                {entitlementSummary?.restoresToPlan || 'free'}
              </span>
            </p>
          </div>

          {/* Separate Active PRO Entitlement Card */}
          <div
            className={`rounded-2xl p-4 border ${
              activePro.length > 0
                ? 'bg-gradient-to-br from-amber-500/15 to-amber-900/10 border-amber-400/40'
                : 'bg-white/[0.03] border-white/10'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                PRO Entitlement
              </span>
              <span
                className={`text-[11px] font-black uppercase tabular-nums ${
                  activePro.length > 0
                    ? 'text-emerald-400'
                    : primaryPro?.status === 'expired'
                      ? 'text-rose-400'
                      : 'text-slate-500'
                }`}
              >
                {activePro.length > 0
                  ? 'Active'
                  : primaryPro?.status === 'expired'
                    ? 'Expired'
                    : 'Not Active'}
              </span>
            </div>
            {primaryPro ? (
              <div className="mt-2 space-y-1">
                <div className="text-sm font-black text-white tabular-nums">
                  {activePro.length > 0
                    ? formatRemainingDuration(primaryPro.expiresAt)
                    : `Expired (${primaryPro.durationDays}d reward)`}
                </div>
                <div className="text-[11px] text-slate-300">
                  {categoryLabel(primaryPro.rewardCategory)}
                  {primaryPro.rank > 0 ? ` · Rank #${primaryPro.rank}` : ''}
                </div>
                <div className="text-[10px] text-slate-400 tabular-nums">
                  Activated: {formatIstDateTime(primaryPro.activatedAt)}
                </div>
                <div className="text-[10px] text-amber-300/90 tabular-nums">
                  Expires: {formatIstDateTime(primaryPro.expiresAt)}
                </div>
              </div>
            ) : (
              <div className="mt-2 text-xs text-slate-400">
                Finish <strong className="text-slate-200">#1 Weekly</strong>,{' '}
                <strong className="text-slate-200">#1–#3 Monthly</strong>, or{' '}
                <strong className="text-slate-200">#1–#5 Overall</strong> to unlock automatic PRO.
              </div>
            )}
          </div>

          {/* Separate Active PLUS Entitlement Card */}
          <div
            className={`rounded-2xl p-4 border ${
              activePlus.length > 0
                ? 'bg-gradient-to-br from-sky-500/15 to-indigo-900/10 border-sky-400/40'
                : 'bg-white/[0.03] border-white/10'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-sky-300">
                PLUS Entitlement
              </span>
              <span
                className={`text-[11px] font-black uppercase tabular-nums ${
                  activePlus.length > 0
                    ? 'text-emerald-400'
                    : primaryPlus?.status === 'expired'
                      ? 'text-rose-400'
                      : 'text-slate-500'
                }`}
              >
                {activePlus.length > 0
                  ? 'Active'
                  : primaryPlus?.status === 'expired'
                    ? 'Expired'
                    : 'Not Active'}
              </span>
            </div>
            {primaryPlus ? (
              <div className="mt-2 space-y-1">
                <div className="text-sm font-black text-white tabular-nums">
                  {activePlus.length > 0
                    ? formatRemainingDuration(primaryPlus.expiresAt)
                    : `Expired (${primaryPlus.durationDays}d reward)`}
                </div>
                <div className="text-[11px] text-slate-300">
                  {categoryLabel(primaryPlus.rewardCategory)}
                  {primaryPlus.rank > 0 ? ` · Rank #${primaryPlus.rank}` : ''}
                </div>
                <div className="text-[10px] text-slate-400 tabular-nums">
                  Activated: {formatIstDateTime(primaryPlus.activatedAt)}
                </div>
                <div className="text-[10px] text-sky-300/90 tabular-nums">
                  Expires: {formatIstDateTime(primaryPlus.expiresAt)}
                </div>
              </div>
            ) : (
              <div className="mt-2 text-xs text-slate-400">
                Finish <strong className="text-slate-200">#2–#3 Weekly</strong>,{' '}
                <strong className="text-slate-200">#4–#10 Monthly</strong>, or{' '}
                <strong className="text-slate-200">Top 10 Overall</strong> for automatic PLUS.
              </div>
            )}
          </div>
        </div>

        {/* Unread Reward Notifications */}
        {unreadNotifs.length > 0 && (
          <div className="rounded-2xl p-3.5 bg-amber-500/10 border border-amber-400/30 space-y-2">
            <div className="flex items-center gap-2 text-xs font-black text-amber-300">
              <Bell size={14} />
              <span>Reward Notifications ({unreadNotifs.length})</span>
            </div>
            <div className="space-y-1.5">
              {unreadNotifs.slice(0, 3).map((n) => (
                <div
                  key={n.id}
                  className="flex items-start justify-between gap-3 text-xs bg-[#0B1020]/70 rounded-xl px-3 py-2 border border-amber-500/20"
                >
                  <div>
                    <div className="font-bold text-white">{n.title}</div>
                    <p className="text-slate-300 mt-0.5">{n.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => markRewardNotificationRead(n.id)}
                    className="shrink-0 text-[11px] font-bold text-amber-300 hover:text-amber-200"
                  >
                    Dismiss
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Section Tabs: Active / Reward History / Certificate History */}
        <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'active'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Layers size={13} />
            <span>Active Rewards ({entitlementSummary?.activeEntitlements.length ?? 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'history'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <History size={13} />
            <span>Reward History ({allEntitlements.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('certificates')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'certificates'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Award size={13} />
            <span>Leaderboard Certificates ({rewardCertificates.length})</span>
          </button>
        </div>

        {tab === 'active' && (
          <div className="space-y-2">
            {(entitlementSummary?.activeEntitlements.length ?? 0) === 0 ? (
              <div className="rounded-xl px-4 py-3 bg-white/[0.02] border border-white/10 text-xs text-slate-400 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <Sparkles size={14} className="text-amber-400 shrink-0" />
                  No active leaderboard reward entitlements right now. Earn XP to rank in Weekly Top 3, Monthly Top 10, or Overall Top 10!
                </span>
                <Link
                  to="/leaderboard"
                  className="text-amber-300 font-bold hover:underline shrink-0"
                >
                  View Ranks
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {entitlementSummary!.activeEntitlements.map((ent) => (
                  <div
                    key={ent.id}
                    className="rounded-xl p-3 bg-white/[0.04] border border-amber-500/25 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-black uppercase ${
                            ent.membershipType === 'pro' ? 'text-amber-300' : 'text-sky-300'
                          }`}
                        >
                          {ent.membershipType.toUpperCase()} · {ent.durationDays}d
                        </span>
                        {ent.dualGroupId && (
                          <span className="text-[10px] font-bold text-emerald-300 uppercase">
                            Dual Activation
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-200 font-semibold">
                        {categoryLabel(ent.rewardCategory)}
                        {ent.rank > 0 ? ` — Rank #${ent.rank}` : ''} ({ent.leaderboardCycle})
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums flex items-center gap-1.5">
                        <CalendarClock size={12} />
                        <span>{formatIstDateTime(ent.activatedAt)} → {formatIstDateTime(ent.expiresAt)}</span>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-black text-emerald-400 tabular-nums">
                      {formatRemainingDuration(ent.expiresAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {allEntitlements.length === 0 ? (
              <div className="rounded-xl px-4 py-3 bg-white/[0.02] border border-white/10 text-xs text-slate-400">
                Your permanent leaderboard reward history will appear here once rewards are awarded.
              </div>
            ) : (
              allEntitlements.map((ent) => (
                <div
                  key={ent.id}
                  className="rounded-xl px-3.5 py-2.5 bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-black text-white uppercase">
                      {ent.membershipType} ({ent.durationDays}d)
                    </span>{' '}
                    <span className="text-slate-300">
                      · {categoryLabel(ent.rewardCategory)} {ent.rank > 0 ? `#${ent.rank}` : ''} ({ent.leaderboardCycle})
                    </span>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {formatIstDateTime(ent.activatedAt)} → {formatIstDateTime(ent.expiresAt)}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-black uppercase ${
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
              ))
            )}
          </div>
        )}

        {tab === 'certificates' && (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {rewardCertificates.length === 0 ? (
              <div className="rounded-xl px-4 py-3 bg-white/[0.02] border border-white/10 text-xs text-slate-400 flex items-center justify-between gap-3">
                <span>No leaderboard winner certificates issued yet. You can also view your Study Level certificates anytime.</span>
                <Link to="/certificates" className="text-amber-300 font-bold hover:underline shrink-0">
                  My Certificates
                </Link>
              </div>
            ) : (
              rewardCertificates.map((cert) => (
                <div
                  key={cert.id}
                  className="rounded-xl px-3.5 py-2.5 bg-white/[0.03] border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-black text-amber-300 flex items-center gap-1.5">
                      <CheckCircle2 size={13} />
                      <span>
                        {categoryLabel(cert.category)} Rank #{cert.rank} · {cert.cycleLabel}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {cert.membershipAwarded} · {cert.xp.toLocaleString()} XP · Code:{' '}
                      <span className="font-mono text-amber-200">{cert.verificationCode}</span>
                    </div>
                  </div>
                  <Link
                    to="/certificates"
                    className="inline-flex items-center gap-1 text-amber-300 font-bold hover:underline shrink-0"
                  >
                    <Clock size={12} />
                    <span>Open Certificates</span>
                  </Link>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
};
