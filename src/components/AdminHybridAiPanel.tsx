import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Database,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  XCircle,
  Archive,
} from 'lucide-react';
import { useAdminAuth } from '../lib/AdminAuthContext';
import {
  fetchHybridConfig,
  fetchHybridKnowledge,
  fetchHybridMetrics,
  runHybridQuery,
  saveHybridConfig,
  updateHybridKnowledgeStatus,
  upsertHybridKnowledge,
} from '../lib/hybridAiClient';
import type {
  HybridMetricsSnapshot,
  HybridRequest,
  HybridResponse,
  HybridSystemConfig,
  KnowledgeEntry,
  RoutingMode,
} from '../types/hybridAi';

const ROUTING_MODES: Array<{ id: RoutingMode; label: string; desc: string }> = [
  { id: 'NATIVE_PRIORITY', label: 'NATIVE_PRIORITY', desc: 'Cache → Deterministic → Verified KB → Local LLM → Cloud' },
  { id: 'BALANCED_HYBRID', label: 'BALANCED_HYBRID', desc: 'Deterministic/High-confidence KB → Cloud AI with fallback' },
  { id: 'EXTERNAL_PRIORITY', label: 'EXTERNAL_PRIORITY', desc: 'Cloud AI first with Native/KB fallback' },
  { id: 'OFFLINE', label: 'OFFLINE', desc: 'Strict local only — zero external sends' },
];

export const AdminHybridAiPanel: React.FC = () => {
  const { session } = useAdminAuth();
  const adminFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers || {});
    if (session?.token) {
      headers.set('Authorization', `Bearer ${session.token}`);
    }
    return fetch(input, { ...init, headers });
  };
  const [config, setConfig] = useState<HybridSystemConfig | null>(null);
  const [metrics, setMetrics] = useState<HybridMetricsSnapshot | null>(null);
  const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Test query console
  const [testQuery, setTestQuery] = useState('What is 25% of 200?');
  const [testContext, setTestContext] = useState<HybridRequest['featureContext']>('STUDY_ASSISTANT');
  const [testModeOverride, setTestModeOverride] = useState<'' | RoutingMode>('');
  const [allowExternal, setAllowExternal] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<HybridResponse | null>(null);

  // Add KB form
  const [kbQuery, setKbQuery] = useState('');
  const [kbSubject, setKbSubject] = useState('Physics');
  const [kbAnswer, setKbAnswer] = useState('');
  const [addingKb, setAddingKb] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, met, kb] = await Promise.all([
        fetchHybridConfig(),
        fetchHybridMetrics(),
        fetchHybridKnowledge(),
      ]);
      setConfig(cfg);
      setMetrics(met);
      setEntries(kb.entries || []);
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load Hybrid AI state.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);
    setNotice(null);
    try {
      const saved = await saveHybridConfig(config, adminFetch);
      setConfig(saved);
      setNotice({ type: 'ok', text: 'Hybrid AI routing configuration saved.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save config.' });
    } finally {
      setSaving(false);
    }
  };

  const handleRunTest = async () => {
    if (!testQuery.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await runHybridQuery({
        sessionId: `admin_test_${Date.now()}`,
        userId: 'admin_tester',
        query: testQuery.trim(),
        featureContext: testContext,
        language: 'English',
        routingModeOverride: testModeOverride || undefined,
        privacyConsent: {
          allowPersonalContext: false,
          allowExternalSend: allowExternal,
        },
      });
      setTestResult(res);
      const [met, kb] = await Promise.all([fetchHybridMetrics(), fetchHybridKnowledge()]);
      setMetrics(met);
      setEntries(kb.entries || []);
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Test query failed.' });
    } finally {
      setTesting(false);
    }
  };

  const handleAddKb = async () => {
    if (!kbQuery.trim() || !kbAnswer.trim()) return;
    setAddingKb(true);
    try {
      await upsertHybridKnowledge(
        {
          normalizedQuery: kbQuery.trim(),
          subject: kbSubject.trim() || 'General',
          answer: kbAnswer.trim(),
          status: 'VERIFIED',
          verifiedBy: 'admin',
        },
        adminFetch
      );
      setKbQuery('');
      setKbAnswer('');
      const [kb, met] = await Promise.all([fetchHybridKnowledge(), fetchHybridMetrics()]);
      setEntries(kb.entries || []);
      setMetrics(met);
      setNotice({ type: 'ok', text: 'Verified knowledge entry added.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Failed to add entry.' });
    } finally {
      setAddingKb(false);
    }
  };

  const handleSetStatus = async (id: string, status: KnowledgeEntry['status']) => {
    try {
      await updateHybridKnowledgeStatus(id, status, 'admin', adminFetch);
      const [kb, met] = await Promise.all([fetchHybridKnowledge(), fetchHybridMetrics()]);
      setEntries(kb.entries || []);
      setMetrics(met);
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Status update failed.' });
    }
  };

  if (loading || !config) {
    return (
      <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading Hybrid AI Router...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-indigo-500" />
            Hybrid AI Routing Engine &amp; Versioned KB
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure NATIVE_PRIORITY / BALANCED_HYBRID / EXTERNAL_PRIORITY / OFFLINE routing, Local LLM endpoint, budgets &amp; verified knowledge entries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {notice && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-bold border ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Metrics Strip */}
      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: 'Total Requests', val: metrics.totalRequests },
            { label: 'Cache Hits', val: metrics.cacheHits },
            { label: 'Escalations', val: metrics.escalations },
            { label: 'Verified / Cand. KB', val: `${metrics.verifiedKnowledgeCount} / ${metrics.candidateKnowledgeCount}` },
            { label: `Cost (${metrics.monthKey})`, val: `$${metrics.monthlyCostUsd.toFixed(4)}` },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5"
            >
              <p className="text-[11px] font-semibold text-slate-500">{m.label}</p>
              <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">{m.val}</p>
            </div>
          ))}
        </div>
      )}

      {/* Routing Config Form */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ROUTING_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setConfig({ ...config, defaultRoutingMode: m.id })}
              className={`text-left p-3 rounded-xl border transition ${
                config.defaultRoutingMode === m.id
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40'
                  : 'border-slate-200 dark:border-slate-800 hover:border-indigo-300'
              }`}
            >
              <div className="text-xs font-extrabold text-slate-900 dark:text-white">{m.label}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{m.desc}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <label className="space-y-1 text-xs font-semibold">
            <span>Confidence Threshold: {config.confidenceThreshold.toFixed(2)}</span>
            <input
              type="range"
              min="0.4"
              max="0.95"
              step="0.02"
              value={config.confidenceThreshold}
              onChange={(e) => setConfig({ ...config, confidenceThreshold: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Monthly Budget (USD)</span>
            <input
              type="number"
              min="0"
              value={config.monthlyBudgetUsd}
              onChange={(e) => setConfig({ ...config, monthlyBudgetUsd: Number(e.target.value) })}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Daily Limit / User</span>
            <input
              type="number"
              min="1"
              value={config.dailyRequestLimitPerUser}
              onChange={(e) => setConfig({ ...config, dailyRequestLimitPerUser: Number(e.target.value) })}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 text-xs font-bold">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.nativeAiEnabled}
              onChange={(e) => setConfig({ ...config, nativeAiEnabled: e.target.checked })}
            />
            Native AI Enabled
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.externalAiEnabled}
              onChange={(e) => setConfig({ ...config, externalAiEnabled: e.target.checked })}
            />
            External AI Enabled
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.localModel.enabled}
              onChange={(e) =>
                setConfig({
                  ...config,
                  localModel: { ...config.localModel, enabled: e.target.checked },
                })
              }
            />
            Local Model Adapter Enabled
          </label>
        </div>

        {config.localModel.enabled && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <select
              value={config.localModel.provider}
              onChange={(e) =>
                setConfig({
                  ...config,
                  localModel: { ...config.localModel, provider: e.target.value as any },
                })
              }
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
            >
              <option value="OLLAMA">OLLAMA</option>
              <option value="LLAMA_CPP">LLAMA_CPP</option>
              <option value="ONNX">ONNX</option>
            </select>
            <input
              type="text"
              value={config.localModel.endpointUrl}
              onChange={(e) =>
                setConfig({
                  ...config,
                  localModel: { ...config.localModel, endpointUrl: e.target.value },
                })
              }
              placeholder="http://127.0.0.1:11434"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <input
              type="text"
              value={config.localModel.modelName}
              onChange={(e) =>
                setConfig({
                  ...config,
                  localModel: { ...config.localModel, modelName: e.target.value },
                })
              }
              placeholder="llama3.2:3b"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleSaveConfig()}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Save Routing Configuration
        </button>
      </div>

      {/* Live Router Test Console */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold">
          <Activity className="w-4 h-4 text-emerald-500" />
          Live Hybrid Router Test Console
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
            placeholder="Ask a math, science, GK or NCERT question..."
            className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
          <select
            value={testModeOverride}
            onChange={(e) => setTestModeOverride(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
          >
            <option value="">Use Default Mode</option>
            {ROUTING_MODES.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select
              value={testContext}
              onChange={(e) => setTestContext(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
            >
              {['STUDY_ASSISTANT', 'SCAN_SOLVE', 'VOICE', 'QUIZ', 'NOTES', 'TRANSLATION'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={allowExternal}
                onChange={(e) => setAllowExternal(e.target.checked)}
              />
              allowExternalSend
            </label>
          </div>
          <button
            type="button"
            onClick={() => void handleRunTest()}
            disabled={testing}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Run Hybrid Query
          </button>
        </div>

        {testResult && (
          <div className="rounded-xl bg-slate-900 text-slate-100 p-4 space-y-2 text-xs">
            <div className="flex flex-wrap gap-2">
              <span className="px-2 py-0.5 rounded bg-indigo-500/30 text-indigo-200 font-bold">
                {testResult.source}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-bold">
                conf: {testResult.confidence.toFixed(2)}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-700 text-slate-200">
                {testResult.latencyMs}ms
              </span>
              {testResult.cached && (
                <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 font-bold">CACHED</span>
              )}
              {testResult.escalated && (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-bold">ESCALATED</span>
              )}
              {testResult.fallbackUsed && (
                <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 font-bold inline-flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3" /> FALLBACK
                </span>
              )}
            </div>
            <p className="text-slate-200 whitespace-pre-wrap leading-relaxed">{testResult.answer}</p>
            <p className="text-[11px] text-slate-400">
              {testResult.providerName} · {testResult.reasoningNotes} · tokens: {testResult.tokenUsage.inputTokens}/{testResult.tokenUsage.outputTokens} · est: ${testResult.tokenUsage.estimatedCostUsd}
            </p>
          </div>
        )}
      </div>

      {/* Versioned Knowledge Base */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-extrabold">
          <Database className="w-4 h-4 text-indigo-500" />
          Versioned Knowledge Base ({entries.length})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={kbQuery}
            onChange={(e) => setKbQuery(e.target.value)}
            placeholder="Normalized question / trigger phrase"
            className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
          <input
            type="text"
            value={kbSubject}
            onChange={(e) => setKbSubject(e.target.value)}
            placeholder="Subject"
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
          <textarea
            value={kbAnswer}
            onChange={(e) => setKbAnswer(e.target.value)}
            placeholder="Verified answer..."
            rows={2}
            className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleAddKb()}
          disabled={addingKb}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-50"
        >
          {addingKb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          Add Verified Knowledge Entry
        </button>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-80 overflow-y-auto">
          {entries.slice(0, 25).map((entry) => (
            <div key={entry.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                      entry.status === 'VERIFIED'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : entry.status === 'CANDIDATE'
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {entry.status} · v{entry.version}
                  </span>
                  <span className="font-bold text-slate-700 dark:text-slate-200">{entry.subject}</span>
                  <span className="text-[10px] text-slate-400">{entry.source}</span>
                </div>
                <p className="font-semibold text-slate-900 dark:text-white truncate">{entry.normalizedQuery}</p>
                <p className="text-slate-500 dark:text-slate-400 line-clamp-2">{entry.answer}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleSetStatus(entry.id, 'VERIFIED')}
                  title="Verify"
                  className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleSetStatus(entry.id, 'REJECTED')}
                  title="Reject"
                  className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100"
                >
                  <XCircle className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleSetStatus(entry.id, 'ARCHIVED')}
                  title="Archive"
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 hover:bg-slate-200"
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
