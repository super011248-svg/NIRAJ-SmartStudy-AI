import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Loader2, Plus, RefreshCw, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  CustomKnowledgeFact,
  deleteOwnerKnowledgeFact,
  fetchAllCustomKnowledgeFacts,
  saveOwnerKnowledgeFact,
} from '../lib/customKnowledge';
import { OWNER_GMAIL } from '../lib/ownerConfig';

interface AdminKnowledgePanelProps {
  isOwnerVerified: boolean;
}

export const AdminKnowledgePanel: React.FC<AdminKnowledgePanelProps> = ({ isOwnerVerified }) => {
  const [facts, setFacts] = useState<CustomKnowledgeFact[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState('');
  const [answer, setAnswer] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadFacts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAllCustomKnowledgeFacts();
      setFacts(list);
    } catch {
      setFacts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFacts();
  }, [loadFacts]);

  const filteredFacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return facts;
    return facts.filter(
      (f) => f.topic.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q)
    );
  }, [facts, search]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !answer.trim()) return;
    setSaving(true);
    setNotice(null);
    const res = await saveOwnerKnowledgeFact(topic, answer);
    setSaving(false);
    if (!res.ok) {
      setNotice({ type: 'err', text: res.error || 'Could not save fact.' });
      return;
    }
    setTopic('');
    setAnswer('');
    setNotice({
      type: 'ok',
      text: 'Fact saved permanently to AI Knowledge Base! All users will now receive this exact answer.',
    });
    await loadFacts();
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    const ok = await deleteOwnerKnowledgeFact(id);
    setDeletingId(null);
    if (ok) {
      setFacts((prev) => prev.filter((f) => f.id !== id));
      setNotice({ type: 'ok', text: 'Knowledge entry deleted.' });
    } else {
      setNotice({
        type: 'err',
        text: `Only verified Owner Gmail (${OWNER_GMAIL}) can delete AI knowledge entries.`,
      });
    }
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="p-1 opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Teach AI Form */}
        <form
          onSubmit={handleAdd}
          className="lg:col-span-5 bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <BookOpen size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Teach Permanent AI Knowledge
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Owner-only verified facts synced globally to Ask AI &amp; Voice AI
              </p>
            </div>
          </div>

          {!isOwnerVerified && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <ShieldCheck size={14} className="shrink-0 mt-0.5" />
              <span>
                Sign in with verified Owner Gmail (<strong>{OWNER_GMAIL}</strong>) to add or delete permanent AI knowledge facts.
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Topic / Question Trigger *
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Chief Minister of Tamil Nadu 2026"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs sm:text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Verified Answer / Fact *
            </label>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Write the exact verified answer AI must give to every student..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs sm:text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving || !isOwnerVerified}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold disabled:opacity-50"
          >
            <Plus size={15} />
            <span>{saving ? 'Saving to AI Memory...' : 'Save Permanently to AI'}</span>
          </button>
        </form>

        {/* Saved Facts Directory */}
        <div className="lg:col-span-7 bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search saved AI facts..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadFacts()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              Refresh ({facts.length})
            </button>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading AI knowledge base...
            </div>
          ) : filteredFacts.length === 0 ? (
            <div className="py-12 px-6 text-center text-xs text-slate-500">
              No custom AI facts saved yet. Teach the AI here or directly in Ask Doubt / Live AI using {OWNER_GMAIL}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
              {filteredFacts.map((f, idx) => (
                <div key={`${f.id || 'fact'}-${idx}`} className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 break-words">
                      {f.topic}
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words leading-relaxed">
                      {f.answer}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Taught by {f.taughtByEmail}
                      {f.createdAtMs ? ` · ${new Date(f.createdAtMs).toLocaleDateString('en-IN')}` : ''}
                    </p>
                  </div>
                  {isOwnerVerified && (
                    <button
                      type="button"
                      disabled={deletingId === f.id}
                      onClick={() => void handleDelete(f.id)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0 disabled:opacity-50"
                      title="Delete fact"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
