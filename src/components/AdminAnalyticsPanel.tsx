import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Clock,
  HelpCircle,
  RefreshCw,
  Search,
  Users,
  Calendar,
  Award,
  ChevronRight,
  Zap,
  CheckCircle2,
  Crown,
} from 'lucide-react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../firebase';
import type { AdminUserRecord } from '../lib/AdminAuthContext';
import { formatDurationCompact } from '../lib/activityTracker';

interface AdminAnalyticsPanelProps {
  users: AdminUserRecord[];
  isFirestoreAdmin: boolean;
}

interface QuizFeedEntry {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  subject: string;
  score: number;
  total: number;
  accuracy: number;
  timeSpentSec?: number;
  timestampMs: number;
  source: 'quizResults' | 'activity';
}

interface UserUsageCloudRow {
  uid: string;
  displayName: string;
  email: string;
  accountType: 'google' | 'guest';
  plan: string;
  dailyTimeSec: number;
  weeklyTimeSec: number;
  monthlyTimeSec: number;
  dailyCreditsUsed: number;
  monthlyCreditsUsed: number;
  quizzesCompleted: number;
  studyXp: number;
  lastActiveMs: number;
}

type PeriodView = 'daily' | 'weekly' | 'monthly';

function toMs(val: any): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof val?.toDate === 'function') {
    const d = val.toDate();
    return d instanceof Date && Number.isFinite(d.getTime()) ? d.getTime() : 0;
  }
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  return 0;
}

function formatDateTime(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelative(ms: number): string {
  if (!ms) return '—';
  const diffMin = Math.floor((Date.now() - ms) / 60_000);
  if (diffMin < 1) return 'Active now';
  if (diffMin < 15) return `${diffMin}m ago (Live)`;
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export const AdminAnalyticsPanel: React.FC<AdminAnalyticsPanelProps> = ({
  users,
  isFirestoreAdmin,
}) => {
  const [period, setPeriod] = useState<PeriodView>('monthly');
  const [loading, setLoading] = useState(false);
  const [quizFeed, setQuizFeed] = useState<QuizFeedEntry[]>([]);
  const [cloudCreditsMap, setCloudCreditsMap] = useState<
    Record<string, { dailyCreditsUsed: number; monthlyCreditsUsed: number }>
  >({});
  const [quizSearch, setQuizSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [usageSearch, setUsageSearch] = useState('');

  const userLookup = useMemo(() => {
    const map = new Map<string, AdminUserRecord>();
    users.forEach((u) => map.set(u.id, u));
    return map;
  }, [users]);

  const loadAnalytics = useCallback(async () => {
    if (!isFirestoreAdmin) return;
    setLoading(true);
    try {
      const [quizSnap, actSnap, usersSnap] = await Promise.all([
        getDocs(query(collection(db, 'quizResults'), limit(250))),
        getDocs(query(collection(db, 'userActivity'), limit(250))),
        getDocs(query(collection(db, 'users'), limit(250))),
      ]);

      const creditMap: Record<string, { dailyCreditsUsed: number; monthlyCreditsUsed: number }> = {};
      usersSnap.forEach((d) => {
        const data = d.data();
        creditMap[d.id] = {
          dailyCreditsUsed: Number(data.dailyCreditsUsed) || 0,
          monthlyCreditsUsed: Number(data.monthlyCreditsUsed) || 0,
        };
      });
      setCloudCreditsMap(creditMap);

      const entries: QuizFeedEntry[] = [];
      const seenKeys = new Set<string>();

      quizSnap.forEach((d) => {
        const qData = d.data();
        const uid = String(qData.userId || '');
        const matched = userLookup.get(uid);
        const total = Math.max(1, Number(qData.total) || 1);
        const score = Math.max(0, Number(qData.score) || 0);
        const accuracy =
          typeof qData.accuracy === 'number'
            ? qData.accuracy
            : Math.round((score / total) * 100);
        const ts = toMs(qData.timestamp) || toMs(qData.date);
        const key = `${uid}_${Math.floor(ts / 60000)}_${qData.subject}`;
        seenKeys.add(key);

        entries.push({
          id: d.id,
          userId: uid,
          userName: matched?.displayName || (uid ? `User ${uid.slice(0, 8)}` : 'Student'),
          userEmail: matched?.email,
          subject: String(qData.subject || 'General Quiz'),
          score,
          total,
          accuracy,
          timeSpentSec: typeof qData.timeSpentSec === 'number' ? qData.timeSpentSec : undefined,
          timestampMs: ts,
          source: 'quizResults',
        });
      });

      // Also include guest & activity-logged quizzes
      actSnap.forEach((d) => {
        const aData = d.data();
        if (aData.category !== 'quiz') return;
        const uid = String(aData.userId || '');
        const ts = toMs(aData.createdAt);
        const title = String(aData.title || 'Smart Quiz');
        const key = `${uid}_${Math.floor(ts / 60000)}_${title}`;
        if (seenKeys.has(key)) return;
        const matched = userLookup.get(uid);
        const scoreMatch = String(aData.meta || aData.response || '').match(/(\d+)\s*\/\s*(\d+)/);
        const score = scoreMatch ? Number(scoreMatch[1]) : 0;
        const total = scoreMatch ? Math.max(1, Number(scoreMatch[2])) : 0;
        entries.push({
          id: `act_${d.id}`,
          userId: uid,
          userName: String(aData.userName || matched?.displayName || 'Student'),
          userEmail: matched?.email,
          subject: title,
          score,
          total,
          accuracy: total > 0 ? Math.round((score / total) * 100) : 0,
          timestampMs: ts,
          source: 'activity',
        });
      });

      entries.sort((a, b) => b.timestampMs - a.timestampMs);
      setQuizFeed(entries);
    } catch {
      // Non-fatal if offline
    } finally {
      setLoading(false);
    }
  }, [isFirestoreAdmin, userLookup]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  // Build unified usage rows
  const usageRows: UserUsageCloudRow[] = useMemo(() => {
    return users
      .map((u) => {
        const creditInfo = cloudCreditsMap[u.id];
        return {
          uid: u.id,
          displayName: u.displayName || 'Student',
          email: u.email || 'Guest Session',
          accountType: u.accountType,
          plan: u.tier || (u.accountType === 'guest' ? 'guest' : 'free'),
          dailyTimeSec: Number(u.dailyTimeSec) || 0,
          weeklyTimeSec: Number(u.weeklyTimeSec) || 0,
          monthlyTimeSec: Number(u.monthlyTimeSec) || 0,
          dailyCreditsUsed: creditInfo?.dailyCreditsUsed ?? Number(u.dailyUsed) ?? 0,
          monthlyCreditsUsed: creditInfo?.monthlyCreditsUsed ?? Number(u.dailyUsed) ?? 0,
          quizzesCompleted: Number(u.quizzesCompleted) || 0,
          studyXp: Number(u.studyXp) || 0,
          lastActiveMs: toMs(u.lastActiveAt),
        };
      })
      .sort((a, b) => {
        if (period === 'daily') return b.dailyTimeSec - a.dailyTimeSec || b.lastActiveMs - a.lastActiveMs;
        if (period === 'weekly') return b.weeklyTimeSec - a.weeklyTimeSec || b.lastActiveMs - a.lastActiveMs;
        return b.monthlyTimeSec - a.monthlyTimeSec || b.monthlyCreditsUsed - a.monthlyCreditsUsed;
      });
  }, [users, cloudCreditsMap, period]);

  const nowMs = Date.now();
  const liveNowUsers = useMemo(
    () => usageRows.filter((u) => u.lastActiveMs > 0 && nowMs - u.lastActiveMs <= 15 * 60_000),
    [usageRows, nowMs]
  );

  const periodStats = useMemo(() => {
    const dayAgo = nowMs - 24 * 3600_000;
    const weekAgo = nowMs - 7 * 24 * 3600_000;
    const monthAgo = nowMs - 30 * 24 * 3600_000;

    const cutoff = period === 'daily' ? dayAgo : period === 'weekly' ? weekAgo : monthAgo;
    const activeUsersCount = usageRows.filter((u) => u.lastActiveMs >= cutoff).length;
    const totalTimeSec = usageRows.reduce(
      (sum, u) =>
        sum + (period === 'daily' ? u.dailyTimeSec : period === 'weekly' ? u.weeklyTimeSec : u.monthlyTimeSec),
      0
    );
    const totalCredits = usageRows.reduce(
      (sum, u) => sum + (period === 'daily' ? u.dailyCreditsUsed : u.monthlyCreditsUsed),
      0
    );
    const periodQuizzes = quizFeed.filter((q) => q.timestampMs >= cutoff);
    const avgAccuracy =
      periodQuizzes.length > 0
        ? Math.round(periodQuizzes.reduce((s, q) => s + q.accuracy, 0) / periodQuizzes.length)
        : 0;

    return {
      activeUsersCount,
      totalTimeSec,
      totalCredits,
      quizCount: periodQuizzes.length,
      avgAccuracy,
    };
  }, [usageRows, quizFeed, period, nowMs]);

  const quizSubjects = useMemo(() => {
    const counts = new Map<string, number>();
    quizFeed.forEach((q) => {
      counts.set(q.subject, (counts.get(q.subject) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);
  }, [quizFeed]);

  const filteredQuizzes = useMemo(() => {
    const q = quizSearch.trim().toLowerCase();
    return quizFeed.filter((item) => {
      if (subjectFilter !== 'all' && item.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        item.userName.toLowerCase().includes(q) ||
        (item.userEmail || '').toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q)
      );
    });
  }, [quizFeed, quizSearch, subjectFilter]);

  const filteredUsageRows = useMemo(() => {
    const q = usageSearch.trim().toLowerCase();
    if (!q) return usageRows;
    return usageRows.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [usageRows, usageSearch]);

  const maxPeriodTime = useMemo(() => {
    return Math.max(
      60,
      ...usageRows.map((u) =>
        period === 'daily' ? u.dailyTimeSec : period === 'weekly' ? u.weeklyTimeSec : u.monthlyTimeSec
      )
    );
  }, [usageRows, period]);

  return (
    <div className="space-y-6">
      {/* Top Bar: Period Selector & Live Indicator */}
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <BarChart3 size={20} />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Live Usage Analytics &amp; Quiz Activity Monitor
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Track who is actively using NIRAJ SmartStudy AI right now, Daily/Weekly/Monthly usage data, and every quiz taken with exact timestamps.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#101319] rounded-xl">
            {(
              [
                { id: 'daily', label: 'Daily' },
                { id: 'weekly', label: 'Weekly' },
                { id: 'monthly', label: 'Monthly' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  period === tab.id
                    ? 'bg-white dark:bg-[#1d2230] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadAnalytics()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white dark:bg-[#161922] border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-4">
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Active Right Now</span>
            <Activity size={15} />
          </div>
          <p className="mt-2 text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {liveNowUsers.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Seen in last 15 min</p>
        </div>

        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-blue-600 dark:text-blue-400">
            <span className="text-[11px] font-bold uppercase tracking-wider capitalize">{period} Active</span>
            <Users size={15} />
          </div>
          <p className="mt-2 text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {periodStats.activeUsersCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">of {users.length} total users</p>
        </div>

        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-indigo-600 dark:text-indigo-400">
            <span className="text-[11px] font-bold uppercase tracking-wider capitalize">{period} Time</span>
            <Clock size={15} />
          </div>
          <p className="mt-2 text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {formatDurationCompact(periodStats.totalTimeSec)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Combined study time</p>
        </div>

        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
            <span className="text-[11px] font-bold uppercase tracking-wider capitalize">{period} Quizzes</span>
            <HelpCircle size={15} />
          </div>
          <p className="mt-2 text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {periodStats.quizCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Avg Accuracy: {periodStats.avgAccuracy}%
          </p>
        </div>

        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-violet-600 dark:text-violet-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">AI Credits Used</span>
            <Zap size={15} />
          </div>
          <p className="mt-2 text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {periodStats.totalCredits.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {period === 'daily' ? 'Used today' : 'Current monthly cycle'}
          </p>
        </div>
      </div>

      {/* Live Active Users Right Now Strip */}
      {liveNowUsers.length > 0 && (
        <section className="bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 size={15} />
            <span>Currently Using App ({liveNowUsers.length} Active Users)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {liveNowUsers.slice(0, 12).map((u, idx) => (
              <Link
                key={`${u.uid}-${idx}`}
                to={`/admin/users/${encodeURIComponent(u.uid)}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#161922] border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-emerald-500 transition-colors"
              >
                <span data-no-translate="true" translate="no" className="notranslate">
                  {u.displayName}
                </span>
                <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                  {formatDurationCompact(u.dailyTimeSec)} today
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Per-User Monthly / Weekly / Daily Usage Breakdown Table */}
      <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar size={16} className="text-indigo-500" />
              User-Wise Data &amp; Time Usage ({period.toUpperCase()} View)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              See exact Daily, Weekly &amp; Monthly app usage time, AI credits consumed, quizzes completed, and current status for every user.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={usageSearch}
              onChange={(e) => setUsageSearch(e.target.value)}
              placeholder="Search user usage..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#101319] text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <th className="py-3 px-4 font-bold">User</th>
                <th className="py-3 px-3 font-bold">Plan</th>
                <th className="py-3 px-3 font-bold">Daily</th>
                <th className="py-3 px-3 font-bold">Weekly</th>
                <th className="py-3 px-3 font-bold">Monthly</th>
                <th className="py-3 px-3 font-bold">Credits (Mo)</th>
                <th className="py-3 px-3 font-bold">Quizzes</th>
                <th className="py-3 px-3 font-bold">Last Active</th>
                <th className="py-3 px-4 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredUsageRows.slice(0, 60).map((u, idx) => {
                const barVal =
                  period === 'daily'
                    ? u.dailyTimeSec
                    : period === 'weekly'
                      ? u.weeklyTimeSec
                      : u.monthlyTimeSec;
                const pct = Math.max(3, Math.round((barVal / maxPeriodTime) * 100));
                const isLive = u.lastActiveMs > 0 && nowMs - u.lastActiveMs <= 15 * 60_000;
                return (
                  <tr key={`${u.uid}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 min-w-[180px]">
                      <div
                        data-no-translate="true"
                        translate="no"
                        className="font-bold text-slate-900 dark:text-white truncate max-w-[200px] notranslate"
                      >
                        {u.displayName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[200px]">{u.email}</div>
                      <div className="mt-1.5 h-1.5 w-32 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          u.plan === 'pro'
                            ? 'bg-violet-600 text-white'
                            : u.plan === 'plus'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {(u.plan === 'pro' || u.plan === 'plus') && <Crown size={10} />}
                        {u.plan}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold tabular-nums">
                      {formatDurationCompact(u.dailyTimeSec)}
                    </td>
                    <td className="py-3 px-3 font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                      {formatDurationCompact(u.weeklyTimeSec)}
                    </td>
                    <td className="py-3 px-3 font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatDurationCompact(u.monthlyTimeSec)}
                    </td>
                    <td className="py-3 px-3 font-semibold tabular-nums">
                      {u.monthlyCreditsUsed.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 font-semibold tabular-nums">{u.quizzesCompleted}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-semibold ${
                          isLive ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-500'
                        }`}
                      >
                        {formatRelative(u.lastActiveMs)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        to={`/admin/users/${encodeURIComponent(u.uid)}`}
                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                      >
                        Inspect
                        <ChevronRight size={13} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Complete Live Quiz Activity Monitor ("Kaun sa Quiz, Kitna Score, Kab Kiya") */}
      <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Award size={16} className="text-amber-500" />
                Live Quiz Activity Log ({filteredQuizzes.length} Quizzes Recorded)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Complete history of who attempted which quiz, exact score, accuracy %, and when it was taken.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={quizSearch}
                onChange={(e) => setQuizSearch(e.target.value)}
                placeholder="Search student or quiz topic..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
              />
            </div>
          </div>

          {quizSubjects.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSubjectFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  subjectFilter === 'all'
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                All Subjects ({quizFeed.length})
              </button>
              {quizSubjects.map(([subj, count]) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setSubjectFilter(subj)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    subjectFilter === subj
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {subj} ({count})
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredQuizzes.length === 0 ? (
          <div className="py-12 px-6 text-center text-xs text-slate-500">
            {isFirestoreAdmin
              ? 'No quiz attempts match the current filter yet.'
              : 'Connect your Admin Google account at the top to load cloud quiz records.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[480px] overflow-y-auto">
            {filteredQuizzes.slice(0, 100).map((item, idx) => (
              <div
                key={`${item.id || 'quiz'}-${idx}`}
                className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/admin/users/${encodeURIComponent(item.userId)}`}
                      data-no-translate="true"
                      translate="no"
                      className="text-xs font-bold text-slate-900 dark:text-white hover:text-indigo-600 notranslate"
                    >
                      {item.userName}
                    </Link>
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                      {item.subject}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                    <span>{formatDateTime(item.timestampMs)}</span>
                    {typeof item.timeSpentSec === 'number' && item.timeSpentSec > 0 && (
                      <span>· Duration: {formatDurationCompact(item.timeSpentSec)}</span>
                    )}
                    {item.userEmail && <span>· {item.userEmail}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  {item.total > 0 && (
                    <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      {item.score} / {item.total}
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                      item.accuracy >= 80
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : item.accuracy >= 50
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {item.accuracy}% Accuracy
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
