import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type {
  FullSystemHealthSnapshot,
  SystemCategory,
  SystemOperationalStatus,
} from '../types/hybridAi';

interface Admin30SystemsViewProps {
  snapshot: FullSystemHealthSnapshot;
  resettingQuota: boolean;
  onResetQuotaAndCircuit: () => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | SystemCategory; label: string }> = [
  { id: 'all', label: 'All Systems' },
  { id: 'core_ai', label: 'Core AI' },
  { id: 'offline_knowledge', label: 'Offline & KB' },
  { id: 'learning_features', label: 'Features' },
  { id: 'storage_sync', label: 'Storage & Sync' },
  { id: 'stability_admin', label: 'Stability & Admin' },
];

const STATUS_META: Record<SystemOperationalStatus, { dot: string; text: string; label: string }> = {
  operational: { dot: 'bg-emerald-500', text: 'text-emerald-400', label: 'Operational' },
  offline_ready: { dot: 'bg-sky-400', text: 'text-sky-300', label: 'Offline Ready' },
  requires_internet: { dot: 'bg-amber-400', text: 'text-amber-300', label: 'Requires Internet' },
  cooldown: { dot: 'bg-amber-500', text: 'text-amber-400', label: 'Cooldown' },
  degraded: { dot: 'bg-rose-500', text: 'text-rose-400', label: 'Degraded' },
};

const CATEGORY_LABELS: Record<SystemCategory, string> = {
  core_ai: 'Core AI',
  offline_knowledge: 'Offline & KB',
  learning_features: 'Feature',
  storage_sync: 'Storage & Sync',
  stability_admin: 'Stability & Admin',
};

export const Admin30SystemsView: React.FC<Admin30SystemsViewProps> = ({
  snapshot,
  resettingQuota,
  onResetQuotaAndCircuit,
}) => {
  const [category, setCategory] = useState<'all' | SystemCategory>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.systems.filter((sys) => {
      if (category !== 'all' && sys.category !== category) return false;
      if (!q) return true;
      return (
        sys.name.toLowerCase().includes(q) ||
        sys.liveDetail.toLowerCase().includes(q) ||
        sys.linkedCapability.toLowerCase().includes(q) ||
        String(sys.number).includes(q)
      );
    });
  }, [snapshot.systems, category, search]);

  const hasActiveCooldownOrTrip =
    snapshot.circuitBreaker.state !== 'closed' ||
    snapshot.quota.some((q) => q.status === 'cooldown');

  return (
    <div className="space-y-6">
      {/* Architecture Flow (Admin-only, matching the NIRAJ Hybrid AI Architecture diagram) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h4 className="text-base font-bold tracking-tight text-white">
              NIRAJ Hybrid AI Architecture
            </h4>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {snapshot.summary.total} connected systems · {snapshot.summary.operational} operational · {snapshot.summary.offlineReady} offline ready · {snapshot.summary.cooldownOrDegraded} attention
            </p>
          </div>
          {hasActiveCooldownOrTrip && (
            <button
              type="button"
              onClick={onResetQuotaAndCircuit}
              disabled={resettingQuota}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-semibold hover:bg-amber-500/25 disabled:opacity-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Cooldowns &amp; Circuit
            </button>
          )}
        </div>

        <div className="max-w-2xl mx-auto flex flex-col items-stretch gap-2 text-center">
          <div className="rounded-xl bg-blue-950/90 border border-blue-800/70 px-4 py-3">
            <p className="text-sm font-bold text-white tracking-wide">STUDENT</p>
            <p className="text-xs text-blue-200/80 mt-0.5">Asks a question or opens a study tool (Web / Android / Voice)</p>
          </div>
          <ArrowDown className="w-4 h-4 text-slate-500 mx-auto" aria-hidden="true" />
          <div className="rounded-xl bg-indigo-950/90 border border-indigo-700/70 px-4 py-3">
            <p className="text-sm font-bold text-white tracking-wide">{snapshot.routerName}</p>
            <p className="text-xs text-indigo-200/80 mt-0.5 tabular-nums">
              Safety Screen · Language &amp; Intent · Quota Check · {snapshot.nativeSharePercent}% Local Share
            </p>
          </div>
          <ArrowDown className="w-4 h-4 text-slate-500 mx-auto" aria-hidden="true" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-emerald-950/75 border border-emerald-800/70 px-4 py-3">
              <p className="text-sm font-bold text-emerald-100">GEMINI CLOUD AI</p>
              <p className="text-xs text-emerald-200/80 mt-0.5">
                Online Intelligence ·{' '}
                {snapshot.services.geminiApi === 'operational'
                  ? 'Ready'
                  : snapshot.services.geminiApi === 'cooldown'
                    ? 'Cooldown Active'
                    : snapshot.services.geminiApi === 'unconfigured'
                      ? 'Key Missing'
                      : 'Degraded'}
              </p>
            </div>
            <div className="rounded-xl bg-amber-950/65 border border-amber-800/70 px-4 py-3">
              <p className="text-sm font-bold text-amber-100">NIRAJ NATIVE AI</p>
              <p className="text-xs text-amber-200/80 mt-0.5">
                Local Intelligence · Hindi / Bhojpuri / English · Math &amp; KB
              </p>
            </div>
          </div>
          <ArrowDown className="w-4 h-4 text-slate-500 mx-auto" aria-hidden="true" />
          <div className="rounded-xl bg-slate-900 border border-slate-700 px-4 py-3">
            <p className="text-sm font-bold text-white inline-flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              VERIFIED EDUCATIONAL RESPONSE
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Math &amp; unit checked · Prompt-safe · Clean plain text (no raw ** or IST)
            </p>
          </div>
        </div>

        {/* Service Availability Strip (plain unboxed metadata with hairline divider) */}
        <div className="mt-5 pt-4 border-t border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <p className="text-slate-400">Backend &amp; Data Store</p>
            <p className={`mt-1 font-semibold inline-flex items-center gap-1.5 ${snapshot.services.backend === 'operational' ? 'text-emerald-400' : 'text-rose-400'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${snapshot.services.backend === 'operational' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              {snapshot.services.backend === 'operational' ? 'Writable & Operational' : 'Storage Issue'}
            </p>
          </div>
          <div>
            <p className="text-slate-400">Gemini Cloud API</p>
            <p className={`mt-1 font-semibold inline-flex items-center gap-1.5 ${snapshot.services.geminiApi === 'operational' ? 'text-emerald-400' : snapshot.services.geminiApi === 'cooldown' ? 'text-amber-400' : 'text-rose-400'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${snapshot.services.geminiApi === 'operational' ? 'bg-emerald-500' : snapshot.services.geminiApi === 'cooldown' ? 'bg-amber-500' : 'bg-rose-500'}`} />
              {snapshot.services.geminiApi === 'operational'
                ? 'Configured & Ready'
                : snapshot.services.geminiApi === 'cooldown'
                  ? 'Quota Cooldown Active'
                  : snapshot.services.geminiApi === 'unconfigured'
                    ? 'Key Not Configured'
                    : 'Degraded'}
            </p>
          </div>
          <div>
            <p className="text-slate-400">Firebase Cloud Config</p>
            <p className={`mt-1 font-semibold inline-flex items-center gap-1.5 ${snapshot.services.firebaseConfigPresent ? 'text-emerald-400' : 'text-amber-400'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${snapshot.services.firebaseConfigPresent ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {snapshot.services.firebaseConfigPresent ? 'Configured' : 'Local Mode Only'}
            </p>
          </div>
          <div>
            <p className="text-slate-400">External Circuit Breaker</p>
            <p className={`mt-1 font-semibold tabular-nums inline-flex items-center gap-1.5 ${snapshot.circuitBreaker.state === 'closed' ? 'text-emerald-400' : snapshot.circuitBreaker.state === 'half-open' ? 'text-amber-400' : 'text-rose-400'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${snapshot.circuitBreaker.state === 'closed' ? 'bg-emerald-500' : snapshot.circuitBreaker.state === 'half-open' ? 'bg-amber-500' : 'bg-rose-500'}`} />
              {snapshot.circuitBreaker.state} ({snapshot.circuitBreaker.consecutiveFailures}/{snapshot.circuitBreaker.failureThreshold})
            </p>
          </div>
        </div>

        {/* Active Model Quota Cooldowns (only shown when real tracked models exist) */}
        {snapshot.quota.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-800">
            <p className="text-xs font-semibold text-slate-300 mb-2">Tracked Gemini Model Quota State</p>
            <div className="divide-y divide-slate-800/80 text-xs">
              {snapshot.quota.map((entry) => (
                <div key={entry.model} className="py-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${entry.status === 'available' ? 'bg-emerald-500' : entry.status === 'cooldown' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                    <span className="font-mono text-slate-100">{entry.model}</span>
                    <span className="text-slate-500">·</span>
                    <span className={entry.status === 'available' ? 'text-emerald-400' : entry.status === 'cooldown' ? 'text-amber-400' : 'text-rose-400'}>
                      {entry.status === 'cooldown' ? `Cooling down (${entry.retryAfterSec}s left)` : entry.status}
                    </span>
                  </div>
                  <span className="text-slate-400 truncate max-w-md">
                    {entry.lastErrorSummary || 'Nominal response'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 30-System Health Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              All 30 Connected Systems
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Admin-only live view reflecting actual runtime status. Video Call remains enabled and unchanged.
            </p>
          </div>
          <label className="relative block w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter systems..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>
        </div>

        {/* Interactive segmented filter tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg w-fit">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                category === tab.id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No systems match "{search}".
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 w-10">#</th>
                  <th className="py-2 pr-3">System</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3 hidden md:table-cell">Offline</th>
                  <th className="py-2">Live Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filtered.map((sys) => {
                  const st = STATUS_META[sys.status];
                  return (
                    <tr
                      key={sys.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-400 align-top">
                        {String(sys.number).padStart(2, '0')}
                      </td>
                      <td className="py-2.5 pr-3 align-top">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {sys.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {CATEGORY_LABELS[sys.category]} · {sys.linkedCapability}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap align-top">
                        <span className={`inline-flex items-center gap-1.5 font-medium ${st.text}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} aria-hidden="true" />
                          {st.label}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 hidden md:table-cell whitespace-nowrap text-slate-500 dark:text-slate-400 align-top">
                        {sys.offlineCapable ? 'Yes' : 'Internet'}
                      </td>
                      <td className="py-2.5 text-slate-600 dark:text-slate-300 leading-relaxed align-top">
                        {sys.liveDetail}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
