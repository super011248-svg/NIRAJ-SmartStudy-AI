import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Send,
  Check,
  Copy,
  Download,
  Undo2,
  Database,
  Trash2,
  Search,
  RefreshCw,
  ArrowRight,
  Brain,
  Smartphone,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { SmartMic } from './SmartMic';
import {
  AppGlobalConfig,
  DEFAULT_APP_CONFIG,
  EDITABLE_APP_FEATURES,
  fetchAppConfig,
  saveAppConfigAdmin,
} from '../lib/appConfigService';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { useAuth } from '../lib/AuthContext';

export const ADMIN_PANEL_PUBLIC_URL =
  'https://ais-pre-tadrrouywrzcxauy7qcprx-669533595057.asia-east1.run.app/admin';

interface AdminAiCommandPlan {
  summary: string;
  appConfigPatch: Partial<AppGlobalConfig>;
  toggleFeatures: Array<{ id: string; enabled: boolean }>;
  navigateSection?: string;
  knowledgeFact?: { question: string; answer: string; category?: string };
}

interface AutoKbItem {
  id: string;
  question: string;
  answer: string;
  category: string;
  hits: number;
  updatedAt: string;
}

interface AutoKbSnapshot {
  builtinCount: number;
  learnedCount: number;
  totalCount: number;
  totalHits: number;
  learned: AutoKbItem[];
}

interface Props {
  onNavigateSection: (sectionId: string) => void;
}

const QUICK_COMMANDS = [
  'Top banner ON karo aur likho: Board Exam 2026 Special Notes Live!',
  'Home title badal kar NIRAJ SmartStudy AI Pro kar do',
  'Quiz feature OFF kar do',
  'Announcement banner OFF kar do',
  'Photo library kholo',
  'Study notes panel kholo',
];

export const AdminAiAssistantPanel: React.FC<Props> = ({ onNavigateSection }) => {
  const { session, fetchAdminJson } = useAdminAuth();
  const { user: firebaseUser } = useAuth();

  const [command, setCommand] = useState('');
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<AdminAiCommandPlan | null>(null);
  const [currentConfig, setCurrentConfig] = useState<AppGlobalConfig>(DEFAULT_APP_CONFIG);
  const [previousConfig, setPreviousConfig] = useState<AppGlobalConfig | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Auto-Growing Offline Brain stats
  const [kb, setKb] = useState<AutoKbSnapshot | null>(null);
  const [kbLoading, setKbLoading] = useState(false);
  const [kbSearch, setKbSearch] = useState('');
  const [newFactQ, setNewFactQ] = useState('');
  const [newFactA, setNewFactA] = useState('');
  const [addingFact, setAddingFact] = useState(false);

  // Admin App Install (PWA)
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const loadConfigAndKb = useCallback(async () => {
    setKbLoading(true);
    try {
      const cfg = await fetchAppConfig();
      setCurrentConfig(cfg);
    } catch {
      // ignore
    }
    try {
      const snap = await fetchAdminJson<AutoKbSnapshot>('/api/admin/auto-kb');
      setKb(snap);
    } catch {
      // ignore
    } finally {
      setKbLoading(false);
    }
  }, [fetchAdminJson]);

  useEffect(() => {
    void loadConfigAndKb();
  }, [loadConfigAndKb]);

  const handleAnalyzeCommand = async (rawCmd?: string) => {
    const text = (rawCmd ?? command).trim();
    if (!text) return;
    setBusy(true);
    setPendingPlan(null);
    setNotice(null);
    try {
      const res = await fetchAdminJson<{ ok: boolean; plan: AdminAiCommandPlan }>(
        '/api/admin/ai-command',
        {
          method: 'POST',
          body: JSON.stringify({
            command: text,
            currentConfig,
          }),
        }
      );
      if (res?.plan) {
        setPendingPlan(res.plan);
      }
    } catch (err: any) {
      showToast('err', err?.message || 'AI command samajh nahi aaya. Dubara try karein.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyPlan = async () => {
    if (!pendingPlan) return;
    setApplying(true);
    try {
      const patch = pendingPlan.appConfigPatch || {};
      const hasConfigChange =
        Object.keys(patch).length > 0 || (pendingPlan.toggleFeatures?.length || 0) > 0;

      if (hasConfigChange) {
        setPreviousConfig(currentConfig);
        const disabled = new Set(currentConfig.disabledFeatures || []);
        for (const t of pendingPlan.toggleFeatures || []) {
          if (t.enabled) disabled.delete(t.id);
          else disabled.add(t.id);
        }
        const nextConfig: AppGlobalConfig = {
          ...currentConfig,
          ...patch,
          disabledFeatures: Array.from(disabled),
        };
        const actor = firebaseUser?.email || session?.email || 'admin';
        const saved = await saveAppConfigAdmin(nextConfig, actor);
        setCurrentConfig(saved);
      }

      if (pendingPlan.knowledgeFact?.question && pendingPlan.knowledgeFact?.answer) {
        await fetchAdminJson('/api/admin/auto-kb', {
          method: 'POST',
          body: JSON.stringify(pendingPlan.knowledgeFact),
        });
        await loadConfigAndKb();
      }

      if (pendingPlan.navigateSection && pendingPlan.navigateSection !== 'ai_assistant') {
        const target = pendingPlan.navigateSection;
        setPendingPlan(null);
        setCommand('');
        showToast('ok', 'Change apply ho gaya! Section khul raha hai...');
        onNavigateSection(target);
        return;
      }

      setPendingPlan(null);
      setCommand('');
      showToast('ok', 'Badlav live app par apply ho gaya!');
    } catch (err: any) {
      showToast(
        'err',
        err?.message || 'Firestore update ke liye Founder Google account se sign in hona zaroori hai.'
      );
    } finally {
      setApplying(false);
    }
  };

  const handleUndo = async () => {
    if (!previousConfig) return;
    setApplying(true);
    try {
      const actor = firebaseUser?.email || session?.email || 'admin';
      const restored = await saveAppConfigAdmin(previousConfig, actor);
      setCurrentConfig(restored);
      setPreviousConfig(null);
      showToast('ok', 'Pichla setting wapas (Undo) ho gaya!');
    } catch (err: any) {
      showToast('err', err?.message || 'Undo fail ho gaya.');
    } finally {
      setApplying(false);
    }
  };

  const handleAddFact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFactQ.trim() || !newFactA.trim()) return;
    setAddingFact(true);
    try {
      await fetchAdminJson('/api/admin/auto-kb', {
        method: 'POST',
        body: JSON.stringify({
          question: newFactQ.trim(),
          answer: newFactA.trim(),
          category: 'Admin Taught',
          language: 'Hindi',
        }),
      });
      setNewFactQ('');
      setNewFactA('');
      showToast('ok', 'Offline Brain mein naya GK fact permanently save ho gaya!');
      await loadConfigAndKb();
    } catch (err: any) {
      showToast('err', err?.message || 'Fact save nahi hua.');
    } finally {
      setAddingFact(false);
    }
  };

  const handleDeleteKbItem = async (id: string) => {
    try {
      await fetchAdminJson(`/api/admin/auto-kb/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setKb((prev) =>
        prev
          ? {
              ...prev,
              learnedCount: Math.max(0, prev.learnedCount - 1),
              totalCount: Math.max(prev.builtinCount, prev.totalCount - 1),
              learned: prev.learned.filter((x) => x.id !== id),
            }
          : prev
      );
      showToast('ok', 'Entry delete ho gayi.');
    } catch (err: any) {
      showToast('err', err?.message || 'Delete failed.');
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(ADMIN_PANEL_PUBLIC_URL);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      showToast('err', 'URL copy nahi ho paya, manually select karein.');
    }
  };

  const handleInstallAdminApp = async () => {
    if (!deferredPrompt) {
      showToast('ok', 'Chrome mein ⋮ menu kholkar "Add to Home screen / Install app" par tap karein.');
      return;
    }
    try {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } catch {
      showToast('ok', 'Chrome menu se Install App tap karein.');
    }
  };

  const filteredLearned = useMemo(() => {
    const items = kb?.learned || [];
    const q = kbSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.question.toLowerCase().includes(q) ||
        i.answer.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
    );
  }, [kb, kbSearch]);

  const patchEntries = pendingPlan
    ? Object.entries(pendingPlan.appConfigPatch || {}).filter(([, v]) => v !== undefined)
    : [];

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-semibold ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
          }`}
        >
          {notice.type === 'ok' ? <Check size={15} /> : <AlertCircle size={15} />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* 1. Admin AI Control Assistant */}
      <section className="bg-white dark:bg-[#161922] border border-indigo-200 dark:border-indigo-900/60 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Admin AI Control Assistant
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Boliye ya likhiye — AI turant banner, title, feature ON/OFF, GK fact ya section badal dega (Apply se pehle preview dikhega).
              </p>
            </div>
          </div>

          {previousConfig && (
            <button
              type="button"
              onClick={handleUndo}
              disabled={applying}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <Undo2 size={14} />
              <span>Undo Last</span>
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAnalyzeCommand();
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <div className="relative flex-1 flex items-center">
            <input
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder='Example: "Announcement ON karo aur likho: Naye PDF notes aa gaye!"'
              className="w-full h-11 pl-4 pr-12 rounded-xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />
            <div className="absolute right-1.5">
              <SmartMic
                onResult={(spoken) => {
                  const next = spoken.trim();
                  if (next) {
                    setCommand(next);
                    void handleAnalyzeCommand(next);
                  }
                }}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy || !command.trim()}
            className="h-11 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            <Send size={15} />
            <span>{busy ? 'Samajh raha hai...' : 'Preview Change'}</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {QUICK_COMMANDS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                setCommand(chip);
                void handleAnalyzeCommand(chip);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#101319] hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Live Action Preview Card */}
        {pendingPlan && (
          <div className="rounded-2xl border border-indigo-300 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  AI Action Preview
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                  {pendingPlan.summary}
                </p>
              </div>
              <ShieldCheck size={18} className="text-indigo-500 shrink-0 mt-0.5" />
            </div>

            {patchEntries.length > 0 && (
              <div className="space-y-1.5">
                {patchEntries.map(([key, value]) => (
                  <div
                    key={key}
                    className="flex flex-wrap items-center gap-2 text-xs bg-white dark:bg-[#131620] px-3 py-2 rounded-lg border border-indigo-100 dark:border-indigo-900/50"
                  >
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {key}:
                    </span>
                    <span className="text-slate-800 dark:text-slate-200 break-words">
                      {String(value)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {pendingPlan.toggleFeatures?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {pendingPlan.toggleFeatures.map((t) => {
                  const meta = EDITABLE_APP_FEATURES.find((f) => f.id === t.id);
                  return (
                    <span
                      key={t.id}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        t.enabled
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {meta?.label || t.id}: {t.enabled ? 'ON' : 'OFF'}
                    </span>
                  );
                })}
              </div>
            )}

            {pendingPlan.knowledgeFact && (
              <div className="text-xs bg-white dark:bg-[#131620] p-3 rounded-xl border border-indigo-100 dark:border-indigo-900/50 space-y-1">
                <p className="font-bold text-slate-900 dark:text-white">
                  Offline Brain Fact: {pendingPlan.knowledgeFact.question}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  {pendingPlan.knowledgeFact.answer}
                </p>
              </div>
            )}

            {pendingPlan.navigateSection && (
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                <ArrowRight size={14} />
                Open Admin Section: <span className="font-mono">{pendingPlan.navigateSection}</span>
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={applying}
                onClick={() => void handleApplyPlan()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Check size={14} />
                <span>{applying ? 'Applying...' : 'Apply Now'}</span>
              </button>
              <button
                type="button"
                disabled={applying}
                onClick={() => setPendingPlan(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. Installable Admin Panel URL (Chrome App Download) */}
      <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Smartphone size={20} />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Admin Panel App URL (Chrome se Install Karein)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Is URL ko Chrome mein kholkar alag Admin App ke roop mein download/install karein — har baar poora app kholna nahi padega.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <code className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-700 text-xs font-mono text-indigo-600 dark:text-indigo-400 break-all">
            {ADMIN_PANEL_PUBLIC_URL}
          </code>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
            >
              {copiedUrl ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
              <span>{copiedUrl ? 'Copied!' : 'Copy URL'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleInstallAdminApp()}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download size={14} />
              <span>Install App</span>
            </button>
          </div>
        </div>

        <ol className="text-xs text-slate-600 dark:text-slate-400 space-y-1 list-decimal list-inside">
          <li>Upar diya URL Google Chrome mein kholiye aur Admin se login kijiye.</li>
          <li>Chrome ke upar-right <strong>⋮ (3 dots)</strong> menu par tap kijiye.</li>
          <li><strong>&ldquo;Add to Home screen / Install NIRAJ Admin&rdquo;</strong> chuniye — phone mein alag Admin App icon aa jayega!</li>
        </ol>
      </section>

      {/* 3. Growing Offline Knowledge Brain Manager */}
      <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Brain size={20} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Auto-Growing Offline Knowledge Brain
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                API se aaye sawalon ke jawab yahan automatically save hote rehte hain — bina internet aur bina API limit ke app khud jawab deta hai!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadConfigAndKb()}
            disabled={kbLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <RefreshCw size={13} className={kbLoading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-3.5">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Built-in GK</p>
            <p className="text-xl font-black tabular-nums text-slate-900 dark:text-white mt-0.5">
              {kb?.builtinCount ?? '—'}
            </p>
          </div>
          <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50 p-3.5">
            <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">Auto-Learned</p>
            <p className="text-xl font-black tabular-nums text-indigo-700 dark:text-indigo-300 mt-0.5">
              {kb?.learnedCount ?? '—'}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-3.5">
            <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Offline Reuse Hits</p>
            <p className="text-xl font-black tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
              {kb?.totalHits ?? '—'}
            </p>
          </div>
        </div>

        {/* Manual Offline Fact Adder */}
        <form onSubmit={handleAddFact} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
          <input
            type="text"
            value={newFactQ}
            onChange={(e) => setNewFactQ(e.target.value)}
            placeholder="Question / Topic (e.g. Bharat ke pehle Rashtrapati)"
            className="sm:col-span-5 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
          />
          <input
            type="text"
            value={newFactA}
            onChange={(e) => setNewFactA(e.target.value)}
            placeholder="Verified Answer (saved offline forever)"
            className="sm:col-span-5 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={addingFact || !newFactQ.trim() || !newFactA.trim()}
            className="sm:col-span-2 h-10 px-3 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Database size={13} />
            <span>{addingFact ? 'Saving...' : 'Save GK'}</span>
          </button>
        </form>

        {/* Search & Manage Auto-Learned Items */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={kbSearch}
              onChange={(e) => setKbSearch(e.target.value)}
              placeholder="Search auto-learned Q&A cache..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          {filteredLearned.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
              {kb?.learnedCount
                ? 'No matching auto-learned entries found.'
                : 'Jaise-jaise students AI se sawal puchenge, jawab yahan apne-aap save hote jayenge!'}
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-xl">
              {filteredLearned.slice(0, 60).map((item) => (
                <div key={item.id} className="p-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {item.question}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                      {item.answer}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {item.category} · Reused {item.hits}×
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteKbItem(item.id)}
                    aria-label="Delete cached entry"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
