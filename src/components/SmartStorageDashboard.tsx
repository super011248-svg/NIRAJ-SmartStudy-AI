import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  HardDrive,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Trash2,
  Download,
  Upload,
  History,
  CheckCircle2,
  AlertTriangle,
  Database,
  Brain,
  BookOpen,
  Layers,
  Clock,
  RotateCcw,
  ArrowLeft,
  Crown,
  Lock,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import {
  resolveEffectivePlanTier,
  getSmartStoragePlanAccess,
} from '../lib/planTierAccess';
import {
  runStorageAudit,
  runSmartSafeCleanup,
  loadSmartStorageSettings,
  saveSmartStorageSettings,
  loadVersionHistory,
  restoreVersionSnapshot,
  deleteVersionSnapshot,
  exportProtectedDataBackup,
  importProtectedDataBackup,
  formatBytes,
  type StorageAuditReport,
  type SmartStorageSettings,
  type VersionSnapshot,
  type CleanupSummary,
} from '../lib/smartStorageManager';

export const SmartStorageDashboard: React.FC = () => {
  const { user } = useAuth();
  const { activePlan, hasFeature } = useMembership();
  const effectivePlan = resolveEffectivePlanTier(activePlan, user);
  const storageAccess = getSmartStoragePlanAccess(effectivePlan, hasFeature);

  const [audit, setAudit] = useState<StorageAuditReport | null>(null);
  const [settings, setSettings] = useState<SmartStorageSettings>(() => loadSmartStorageSettings());
  const [versions, setVersions] = useState<VersionSnapshot[]>(() => loadVersionHistory());
  const [isScanning, setIsScanning] = useState(true);
  const [isCleaning, setIsCleaning] = useState(false);
  const [lastSummary, setLastSummary] = useState<CleanupSummary | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshAudit = useCallback(async () => {
    setIsScanning(true);
    try {
      const report = await runStorageAudit();
      setAudit(report);
      setSettings(loadSmartStorageSettings());
      setVersions(loadVersionHistory());
    } finally {
      setIsScanning(false);
    }
  }, []);

  useEffect(() => {
    void refreshAudit();
  }, [refreshAudit]);

  const showStatus = (type: 'success' | 'error', text: string) => {
    setStatusBanner({ type, text });
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleToggleSetting = (
    key: 'autoStorageManagement' | 'smartDuplicateCleanup' | 'autoCacheOptimization'
  ) => {
    if (!storageAccess.canConfigureAutoRules) {
      showStatus('error', 'Automatic Storage & Duplicate Rules unlock on Plus (₹49) and Pro (₹99) Plans.');
      return;
    }
    const updated = saveSmartStorageSettings({ [key]: !settings[key] });
    setSettings(updated);
  };

  const handleManualCleanup = async (clearSnapshots = false) => {
    setIsCleaning(true);
    try {
      const summary = await runSmartSafeCleanup({
        cleanCache: true,
        cleanTemp: true,
        deduplicate: storageAccess.canCleanDuplicatesAndVersions,
        clearVersionSnapshots: clearSnapshots && storageAccess.canCleanDuplicatesAndVersions,
      });
      setLastSummary(summary);
      await refreshAudit();
      showStatus(
        'success',
        storageAccess.canCleanDuplicatesAndVersions
          ? `Safe optimization complete · Freed ${formatBytes(summary.freedBytes)} (${summary.deduplicatedEntries} duplicates cleaned, ${summary.removedTempKeys + summary.removedExpiredCacheKeys} cache/temp entries optimized).`
          : `Safe cache cleanup complete · Freed ${formatBytes(summary.freedBytes)}. Upgrade to Plus/Pro to also unlock Smart Duplicate Cleanup & Version Recovery.`
      );
    } catch {
      showStatus('error', 'Optimization encountered an error. Your important data remains protected.');
    } finally {
      setIsCleaning(false);
    }
  };

  const handleExportBackup = () => {
    if (!storageAccess.canExportAndImportBackup) {
      showStatus('error', 'Protected JSON Backup Export & Restore unlocks on the Pro Plan (₹99).');
      return;
    }
    const backup = exportProtectedDataBackup();
    const blob = new Blob([backup.json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backup.fileName;
    a.click();
    URL.revokeObjectURL(url);
    showStatus('success', `Backup downloaded with ${backup.itemCount} protected data record(s).`);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!storageAccess.canExportAndImportBackup) {
      showStatus('error', 'Protected JSON Backup Restore unlocks on the Pro Plan (₹99).');
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = importProtectedDataBackup(text);
      if (res.ok) {
        await refreshAudit();
        showStatus('success', `Restored ${res.restoredKeys} protected record(s) from backup.`);
      } else {
        showStatus('error', res.error || 'Could not restore backup file.');
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handleRestoreVersion = async (snapshotId: string) => {
    if (!storageAccess.canCleanDuplicatesAndVersions) {
      showStatus('error', 'Version History Recovery unlocks on Plus (₹49) and Pro (₹99) Plans.');
      return;
    }
    const res = restoreVersionSnapshot(snapshotId);
    if (res.ok) {
      await refreshAudit();
      showStatus('success', res.message);
    } else {
      showStatus('error', res.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24">
      {/* Top Header */}
      <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-sky-950 text-white border-b border-sky-500/20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sky-300 text-xs font-semibold uppercase tracking-widest">
                <Link to="/settings" className="hover:text-white inline-flex items-center gap-1">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Settings
                </Link>
                <span>/</span>
                <span>Smart Storage Manager</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
                <HardDrive className="w-7 h-7 text-sky-400" />
                <span>Intelligent Storage Management</span>
              </h1>
              <p className="text-sm text-sky-100/80 max-w-2xl">
                Automatically optimizes app cache, temporary files, and duplicate entries while keeping your Notes, Personal AI Memory, Voice Profile, and Educational Knowledge permanently protected.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void refreshAudit()}
                disabled={isScanning}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
                <span>Rescan</span>
              </button>
              <button
                type="button"
                onClick={() => void handleManualCleanup(false)}
                disabled={isCleaning}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-bold flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isCleaning ? 'Optimizing...' : 'Run Safe Smart Cleanup'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {statusBanner && (
          <div
            className={`rounded-xl px-4 py-3 border text-sm font-medium flex items-center gap-2.5 ${
              statusBanner.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
        )}

        {/* Low Storage Warning */}
        {audit?.isLowStorage && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Low App Storage Protection Alert ({audit.usagePercent}% used)
                </h3>
                <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-0.5">
                  Run Safe Smart Cleanup to clear temporary data and duplicates. Your important notes and memories will never be deleted.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleManualCleanup(false)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Optimize Now
            </button>
          </div>
        )}

        {/* Primary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">App Storage Used</div>
            <div className="text-2xl font-bold tabular-nums mt-1">
              {audit ? formatBytes(audit.totalAppBytes) : '—'}
            </div>
            <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  (audit?.usagePercent || 0) > 75 ? 'bg-amber-500' : 'bg-sky-500'
                }`}
                style={{ width: `${Math.max(4, audit?.usagePercent || 0)}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
              {audit ? `${audit.usagePercent}% of local app budget` : 'Scanning...'}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Recoverable Space</div>
            <div className="text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400 mt-1">
              {audit ? formatBytes(audit.recoverableBytes) : '—'}
            </div>
            <div className="text-[11px] text-slate-500 mt-2">
              Safe cache, temp files &amp; duplicates
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Duplicates Detected</div>
            <div className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
              {audit ? audit.totalDuplicateEntries : '—'}
            </div>
            <div className="text-[11px] text-slate-500 mt-2">
              {audit?.duplicates.length || 0} storage group(s) analyzed
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Last Optimization</div>
            <div className="text-base font-bold mt-1.5 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="truncate">
                {settings.lastOptimizationAt
                  ? new Date(settings.lastOptimizationAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Not run yet'}
              </span>
            </div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-2 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Important Data Protected
            </div>
          </div>
        </div>

        {/* Category Breakdown + Automation Toggles */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Storage Breakdown */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Storage Breakdown by Priority</h2>
              <span className="text-xs text-slate-500">App-owned data only</span>
            </div>

            {audit && (
              <div className="space-y-3">
                {[
                  {
                    key: 'database_notes' as const,
                    icon: Database,
                    color: 'text-emerald-600 dark:text-emerald-400',
                    bar: 'bg-emerald-500',
                    badge: 'Priority 1 · Protected',
                  },
                  {
                    key: 'personal_memory' as const,
                    icon: Brain,
                    color: 'text-sky-600 dark:text-sky-400',
                    bar: 'bg-sky-500',
                    badge: 'Priority 1 · Protected',
                  },
                  {
                    key: 'educational_knowledge' as const,
                    icon: BookOpen,
                    color: 'text-indigo-600 dark:text-indigo-400',
                    bar: 'bg-indigo-500',
                    badge: 'Priority 1 · Protected',
                  },
                  {
                    key: 'cache' as const,
                    icon: Layers,
                    color: 'text-amber-600 dark:text-amber-400',
                    bar: 'bg-amber-500',
                    badge: 'Priority 2 · Auto-Optimizable',
                  },
                  {
                    key: 'temporary_files' as const,
                    icon: Trash2,
                    color: 'text-rose-600 dark:text-rose-400',
                    bar: 'bg-rose-500',
                    badge: 'Priority 2 · Auto-Cleanable',
                  },
                ].map(({ key, icon: Icon, color, bar, badge }) => {
                  const cat = audit.categories[key];
                  const pct =
                    audit.totalAppBytes > 0
                      ? Math.min(100, Math.round((cat.bytes / audit.totalAppBytes) * 100))
                      : 0;
                  return (
                    <div
                      key={key}
                      className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 ${color}`} />
                          <span className="text-sm font-semibold truncate">{cat.label}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500">
                            {badge}
                          </span>
                        </div>
                        <span className="text-xs font-bold tabular-nums shrink-0">
                          {formatBytes(cat.bytes)} ({cat.count})
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.max(2, pct)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {lastSummary && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-200">
                Last run freed <strong>{formatBytes(lastSummary.freedBytes)}</strong>, deduplicated{' '}
                <strong>{lastSummary.deduplicatedEntries}</strong> entries, and saved{' '}
                <strong>{lastSummary.createdBackupSnapshots}</strong> version backup(s).
              </div>
            )}
          </div>

          {/* Protection Controls & Backup/Restore */}
          <div className="lg:col-span-5 space-y-5">
            {/* Automatic Optimization Controls header */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">Automatic Optimization Controls</h2>
                {!storageAccess.canConfigureAutoRules && (
                  <Link
                    to="/plans"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold whitespace-nowrap"
                  >
                    <Crown className="w-3 h-3" />
                    <span>Plus / Pro</span>
                  </Link>
                )}
              </div>

              <div className="space-y-3">
                {/* Locked Priority 1 Protection */}
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <div>
                    <div className="text-sm font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Important Data Protection
                    </div>
                    <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                      Notes, Timetable, AI Memory, Auth &amp; Voice Profiles are never auto-deleted
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shrink-0">
                    ALWAYS ON
                  </span>
                </div>

                {[
                  {
                    key: 'autoStorageManagement' as const,
                    title: 'Automatic Storage Management',
                    desc: 'Safely cleans temporary files & drafts when space runs low',
                  },
                  {
                    key: 'smartDuplicateCleanup' as const,
                    title: 'Smart Duplicate Cleanup',
                    desc: 'Removes exact duplicate entries after saving a recoverable snapshot',
                  },
                  {
                    key: 'autoCacheOptimization' as const,
                    title: 'Automatic Cache Optimization',
                    desc: 'Trims regenerable UI & translation caches cleanly',
                  },
                ].map((item) => {
                  const enabled = storageAccess.canConfigureAutoRules && settings[item.key];
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                    >
                      <div>
                        <div className="text-sm font-semibold flex items-center gap-1.5">
                          <span>{item.title}</span>
                          {!storageAccess.canConfigureAutoRules && (
                            <Lock className="w-3.5 h-3.5 text-amber-500" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        onClick={() => handleToggleSetting(item.key)}
                        className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 cursor-pointer ${
                          enabled ? 'bg-sky-600' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                            enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Backup & Restore Card */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">Protected Data Backup &amp; Restore</h2>
                {!storageAccess.canExportAndImportBackup && (
                  <Link
                    to="/plans"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold whitespace-nowrap"
                  >
                    <Crown className="w-3 h-3" />
                    <span>Pro Only</span>
                  </Link>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Export your protected study notes, timetable, AI memory, voice preferences, and settings as a portable JSON backup anytime.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                {storageAccess.canExportAndImportBackup ? (
                  <>
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Export Backup JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      Restore Backup
                    </button>
                  </>
                ) : (
                  <Link
                    to="/plans"
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Crown className="w-4 h-4" />
                    Upgrade to Pro (₹99) for Full JSON Backup &amp; Restore
                  </Link>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Version History (Safe Update Recovery) */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <History className="w-4 h-4 text-sky-500" />
                <span>Recoverable Version History ({versions.length})</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automatic safety snapshots created before deduplication or JSON restores so you can always roll back.
              </p>
            </div>
            {versions.length > 0 && (
              <button
                type="button"
                onClick={() => void handleManualCleanup(true)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                Clear Old Snapshots
              </button>
            )}
          </div>

          {versions.length === 0 ? (
            <div className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl">
              No backup snapshots yet. Snapshots are automatically created before smart updates or duplicate merges.
            </div>
          ) : (
            <div className="space-y-2">
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{v.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {v.reason} · {formatBytes(v.bytes)} · {new Date(v.savedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleRestoreVersion(v.id)}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteVersionSnapshot(v.id);
                        setVersions(loadVersionHistory());
                      }}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                      aria-label="Delete snapshot"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SmartStorageDashboard;
