import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Flame,
  Loader2,
  MessageCircle,
  Plus,
  Quote,
  Share2,
  Sparkles,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { getOfflineQuotes, saveOfflineQuotes } from '../lib/bookLibraryOfflineCache';
import {
  canWriteCloudQuotes,
  createCloudQuote,
  deleteCloudQuote,
  generateQuoteId,
  listCloudQuotes,
  updateCloudQuote,
} from '../lib/quotesCloudSync';

export interface QuoteItem {
  id: string;
  text: string;
  author?: string;
  category?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

interface QuotesHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  isHi: boolean;
  isAdmin: boolean;
  getAuthHeaders: () => Promise<Record<string, string>>;
}

const QUOTE_CATEGORIES = [
  { id: 'all', label: 'All', labelHi: 'सभी' },
  { id: 'motivation', label: 'Motivation', labelHi: 'प्रेरणा' },
  { id: 'study', label: 'Study', labelHi: 'पढ़ाई' },
  { id: 'success', label: 'Success', labelHi: 'सफलता' },
  { id: 'life', label: 'Life', labelHi: 'जीवन' },
  { id: 'wisdom', label: 'Wisdom', labelHi: 'ज्ञान' },
];

function mergeQuoteLists(lists: QuoteItem[][]): QuoteItem[] {
  const byId = new Map<string, QuoteItem>();
  for (const list of lists) {
    for (const item of list) {
      if (!item || !item.id || !item.text) continue;
      if (!byId.has(item.id)) {
        byId.set(item.id, {
          ...item,
          category: (item.category || 'motivation').trim().toLowerCase() || 'motivation',
        });
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
}

export const QuotesHubModal: React.FC<QuotesHubModalProps> = ({
  isOpen,
  onClose,
  isHi,
  isAdmin,
  getAuthHeaders,
}) => {
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [error, setError] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  // Admin add/edit form state
  const [showForm, setShowForm] = useState(false);
  const [editingQuote, setEditingQuote] = useState<QuoteItem | null>(null);
  const [quoteText, setQuoteText] = useState('');
  const [quoteAuthor, setQuoteAuthor] = useState('');
  const [quoteCategory, setQuoteCategory] = useState('motivation');
  const [saving, setSaving] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2400);
  }, []);

  const fetchQuotes = useCallback(async () => {
    const cached = getOfflineQuotes<QuoteItem>() || [];
    if (cached.length > 0) {
      setQuotes(cached);
    } else {
      setLoading(true);
    }
    setError('');

    let cloudQuotes: QuoteItem[] = [];
    let serverQuotes: QuoteItem[] = [];
    let cloudOk = false;
    let serverOk = false;

    const [cloudRes, serverRes] = await Promise.allSettled([
      listCloudQuotes(),
      fetch('/api/quotes', { cache: 'no-store' }).then(async (resp) => {
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
          throw new Error(data.error || 'Failed to load quotes');
        }
        return Array.isArray(data.quotes) ? (data.quotes as QuoteItem[]) : [];
      }),
    ]);

    if (cloudRes.status === 'fulfilled') {
      cloudQuotes = cloudRes.value;
      cloudOk = true;
    }
    if (serverRes.status === 'fulfilled') {
      serverQuotes = serverRes.value;
      serverOk = true;
    }

    if (!cloudOk && !serverOk) {
      if (cached.length > 0) {
        setQuotes(cached);
        setOfflineMode(true);
      } else {
        setError(
          isHi
            ? 'विचार लोड नहीं हो सके। कृपया इंटरनेट जांचें।'
            : 'Unable to load quotes. Please check your connection.'
        );
      }
      setLoading(false);
      return;
    }

    // Never wipe locally cached quotes when both cloud & ephemeral server disk are empty
    const merged =
      cloudQuotes.length > 0 || serverQuotes.length > 0
        ? mergeQuoteLists([cloudQuotes, serverQuotes])
        : cached;

    setQuotes(merged);
    if (merged.length > 0) {
      saveOfflineQuotes(merged);
    }
    setOfflineMode(false);
    setLoading(false);

    // Auto-heal & backup: if Admin is signed in, sync any disk/local quotes missing in Firestore permanently
    if (isAdmin && merged.length > 0) {
      const cloudIds = new Set(cloudQuotes.map((q) => q.id));
      const serverIds = new Set(serverQuotes.map((q) => q.id));
      const missingInCloud = merged.filter((q) => !cloudIds.has(q.id));
      const missingOnServer = merged.filter((q) => !serverIds.has(q.id));

      if (missingInCloud.length > 0 && canWriteCloudQuotes()) {
        Promise.allSettled(
          missingInCloud.map((q) =>
            createCloudQuote({
              id: q.id,
              text: q.text,
              author: q.author,
              category: q.category || 'motivation',
            })
          )
        ).catch(() => {});
      }

      if (missingOnServer.length > 0) {
        getAuthHeaders()
          .then((authHeaders) =>
            Promise.allSettled(
              missingOnServer.map((q) =>
                fetch('/api/quotes', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    ...authHeaders,
                  },
                  body: JSON.stringify({
                    id: q.id,
                    text: q.text,
                    author: q.author,
                    category: q.category || 'motivation',
                  }),
                })
              )
            )
          )
          .catch(() => {});
      }
    }
  }, [getAuthHeaders, isAdmin, isHi]);

  useEffect(() => {
    if (isOpen) {
      setPendingDeleteId(null);
      fetchQuotes();
    }
  }, [isOpen, fetchQuotes]);

  useEffect(() => {
    if (!pendingDeleteId) return;
    const timer = window.setTimeout(() => {
      setPendingDeleteId(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [pendingDeleteId]);

  const filteredQuotes = useMemo(() => {
    if (activeCategory === 'all') return quotes;
    return quotes.filter(
      (q) => (q.category || '').trim().toLowerCase() === activeCategory.toLowerCase()
    );
  }, [quotes, activeCategory]);

  const formatQuoteShareText = (q: QuoteItem): string => {
    const body = q.author?.trim() ? `"${q.text.trim()}"\n— ${q.author.trim()}` : `"${q.text.trim()}"`;
    return `${body}\n\n— NIRAJ SmartStudy AI`;
  };

  const handleCopy = async (q: QuoteItem) => {
    const shareText = formatQuoteShareText(q);
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedId(q.id);
      showToast(isHi ? 'कॉपी हो गया!' : 'Copied to clipboard!');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === q.id ? null : prev));
      }, 2000);
    } catch {
      showToast(isHi ? 'कॉपी नहीं हो सका' : 'Could not copy');
    }
  };

  const handleShare = async (q: QuoteItem) => {
    const shareText = formatQuoteShareText(q);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Inspirational Quote',
          text: shareText,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    handleWhatsAppShare(q);
  };

  const handleWhatsAppShare = (q: QuoteItem) => {
    const shareText = formatQuoteShareText(q);
    const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handlePasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setQuoteText((prev) => (prev.trim() ? `${prev}\n${clip}` : clip));
        showToast(isHi ? 'पेस्ट हो गया!' : 'Pasted!');
      }
    } catch {
      showToast(isHi ? 'क्लिपबोर्ड एक्सेस नहीं मिला' : 'Clipboard access unavailable');
    }
  };

  const openAddForm = () => {
    setPendingDeleteId(null);
    setEditingQuote(null);
    setQuoteText('');
    setQuoteAuthor('');
    setQuoteCategory('motivation');
    setError('');
    setShowForm(true);
  };

  const openEditForm = (q: QuoteItem) => {
    setPendingDeleteId(null);
    setEditingQuote(q);
    setQuoteText(q.text);
    setQuoteAuthor(q.author || '');
    setQuoteCategory((q.category || 'motivation').toLowerCase());
    setError('');
    setShowForm(true);
  };

  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const trimmed = quoteText.trim();
    if (!trimmed) {
      setError(isHi ? 'कृपया विचार लिखें या पेस्ट करें।' : 'Please enter or paste a quote.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const authHeaders = await getAuthHeaders();
      const targetId = editingQuote ? editingQuote.id : generateQuoteId();
      const cleanAuthor = quoteAuthor.trim() || undefined;
      const cleanCategory = quoteCategory.trim().toLowerCase() || 'motivation';

      let cloudSaved = false;
      let serverSaved = false;
      let lastErr: Error | null = null;
      let savedItem: QuoteItem | null = null;

      if (editingQuote) {
        const [cloudOp, serverOp] = await Promise.allSettled([
          canWriteCloudQuotes()
            ? updateCloudQuote(targetId, {
                text: trimmed,
                author: cleanAuthor,
                category: cleanCategory,
              })
            : Promise.reject(new Error('Google sign-in required for cloud sync')),
          fetch(`/api/quotes/${encodeURIComponent(targetId)}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders,
            },
            body: JSON.stringify({
              text: trimmed,
              author: cleanAuthor || '',
              category: cleanCategory,
            }),
          }).then(async (resp) => {
            const data = await resp.json();
            if (!resp.ok || !data.ok) {
              throw new Error(data.error || 'Failed to update quote');
            }
            return data.quote as QuoteItem;
          }),
        ]);

        if (cloudOp.status === 'fulfilled') cloudSaved = true;
        else if (cloudOp.reason instanceof Error) lastErr = cloudOp.reason;

        if (serverOp.status === 'fulfilled') {
          serverSaved = true;
          savedItem = serverOp.value;
        } else if (serverOp.reason instanceof Error && !lastErr) {
          lastErr = serverOp.reason;
        }

        if (!cloudSaved && !serverSaved) {
          throw lastErr || new Error('Failed to update quote.');
        }

        const updatedObj: QuoteItem = savedItem || {
          ...editingQuote,
          text: trimmed,
          author: cleanAuthor,
          category: cleanCategory,
          updatedAt: new Date().toISOString(),
        };
        const next = quotes.map((item) => (item.id === targetId ? updatedObj : item));
        setQuotes(next);
        saveOfflineQuotes(next);
      } else {
        const [cloudOp, serverOp] = await Promise.allSettled([
          canWriteCloudQuotes()
            ? createCloudQuote({
                id: targetId,
                text: trimmed,
                author: cleanAuthor,
                category: cleanCategory,
              })
            : Promise.reject(new Error('Google sign-in required for cloud sync')),
          fetch('/api/quotes', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders,
            },
            body: JSON.stringify({
              id: targetId,
              text: trimmed,
              author: cleanAuthor,
              category: cleanCategory,
            }),
          }).then(async (resp) => {
            const data = await resp.json();
            if (!resp.ok || !data.ok) {
              throw new Error(data.error || 'Failed to save quote');
            }
            return data.quote as QuoteItem;
          }),
        ]);

        if (cloudOp.status === 'fulfilled') {
          cloudSaved = true;
          savedItem = cloudOp.value;
        } else if (cloudOp.reason instanceof Error) {
          lastErr = cloudOp.reason;
        }

        if (serverOp.status === 'fulfilled') {
          serverSaved = true;
          if (!savedItem) savedItem = serverOp.value;
        } else if (serverOp.reason instanceof Error && !lastErr) {
          lastErr = serverOp.reason;
        }

        if (!cloudSaved && !serverSaved) {
          throw lastErr || new Error('Failed to save quote.');
        }

        const finalItem: QuoteItem = savedItem || {
          id: targetId,
          text: trimmed,
          author: cleanAuthor,
          category: cleanCategory,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const next = mergeQuoteLists([[finalItem], quotes]);
        setQuotes(next);
        saveOfflineQuotes(next);
      }

      setShowForm(false);
      setEditingQuote(null);
      setQuoteText('');
      setQuoteAuthor('');
      showToast(
        editingQuote
          ? isHi
            ? 'विचार अपडेट हो गया!'
            : 'Quote updated!'
          : isHi
            ? 'नया विचार स्थायी रूप से जुड़ गया!'
            : 'Quote saved permanently!'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save quote.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuote = async (q: QuoteItem) => {
    if (!isAdmin) return;
    if (pendingDeleteId !== q.id) {
      setPendingDeleteId(q.id);
      return;
    }
    setPendingDeleteId(null);

    try {
      const authHeaders = await getAuthHeaders();
      const [cloudOp, serverOp] = await Promise.allSettled([
        canWriteCloudQuotes() ? deleteCloudQuote(q.id) : Promise.reject(new Error('No cloud auth')),
        fetch(`/api/quotes/${encodeURIComponent(q.id)}`, {
          method: 'DELETE',
          headers: authHeaders,
        }).then(async (resp) => {
          const data = await resp.json();
          if (!resp.ok && resp.status !== 404) {
            throw new Error(data.error || 'Failed to delete quote');
          }
          return true;
        }),
      ]);

      const cloudDeleted = cloudOp.status === 'fulfilled';
      const serverDeleted = serverOp.status === 'fulfilled';
      if (!cloudDeleted && !serverDeleted) {
        throw new Error('Failed to delete quote.');
      }

      const next = quotes.filter((item) => item.id !== q.id);
      setQuotes(next);
      saveOfflineQuotes(next);
      showToast(isHi ? 'विचार हटाया गया' : 'Quote deleted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isHi ? 'प्रेरणादायक विचार (Quotes)' : 'Inspirational Quotes'}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-indigo-950/95 to-slate-950 shadow-[0_0_50px_rgba(245,158,11,0.22)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative px-5 py-4 border-b border-amber-400/20 bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-rose-500/15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center shadow-lg shadow-orange-500/30 shrink-0">
              <Flame className="w-6 h-6 text-white drop-shadow" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-200 to-rose-200 flex items-center gap-1.5">
                QUOTES
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              </h2>
              <p className="text-xs text-amber-100/80 truncate">
                {isHi
                  ? 'ऊर्जा और प्रेरणा से भरे विचार — कॉपी व शेयर करें'
                  : 'Energizing thoughts — Copy & Share anywhere'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={openAddForm}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs shadow-md shadow-orange-500/25 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isHi ? 'जोड़ें' : 'Add'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Quotes"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs shadow-lg flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            {toast}
          </div>
        )}

        {/* Category Filter Strip */}
        <div className="px-4 py-2.5 border-b border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {QUOTE_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-sm shadow-orange-500/30'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
                }`}
              >
                {isHi ? cat.labelHi : cat.label}
              </button>
            );
          })}
          {offlineMode && (
            <span className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-[10px] font-semibold text-amber-200 whitespace-nowrap">
              <WifiOff className="w-3 h-3" />
              {isHi ? 'ऑफ़लाइन' : 'Offline'}
            </span>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs">
              {error}
            </div>
          )}

          {/* Admin Add / Edit Form */}
          {isAdmin && showForm && (
            <form
              onSubmit={handleSaveQuote}
              className="rounded-2xl border border-amber-400/30 bg-slate-900/90 p-4 space-y-3 shadow-inner"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-amber-200">
                  {editingQuote
                    ? isHi
                      ? 'विचार एडिट करें'
                      : 'Edit Quote'
                    : isHi
                      ? 'नया विचार जोड़ें (Copy-Paste)'
                      : 'Add New Quote (Copy-Paste)'}
                </h3>
                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-200 text-[11px] font-semibold cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {isHi ? 'क्लिपबोर्ड से पेस्ट करें' : 'Paste'}
                </button>
              </div>

              <textarea
                rows={4}
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
                placeholder={
                  isHi
                    ? 'यहाँ प्रेरणादायक विचार लिखें या बाहर से कॉपी करके पेस्ट करें...'
                    : 'Type or paste an inspiring quote here...'
                }
                className="w-full rounded-xl bg-slate-950/90 border border-white/15 focus:border-amber-400 px-3 py-2.5 text-sm text-white placeholder-slate-400 outline-none resize-y"
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={quoteAuthor}
                  onChange={(e) => setQuoteAuthor(e.target.value)}
                  placeholder={isHi ? 'लेखक का नाम (वैकल्पिक)' : 'Author (optional)'}
                  className="w-full rounded-xl bg-slate-950/90 border border-white/15 focus:border-amber-400 px-3 py-2 text-xs text-white placeholder-slate-400 outline-none"
                />
                <select
                  value={quoteCategory}
                  onChange={(e) => setQuoteCategory(e.target.value)}
                  className="w-full rounded-xl bg-slate-950/90 border border-white/15 focus:border-amber-400 px-3 py-2 text-xs text-white outline-none"
                >
                  {QUOTE_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {isHi ? `${cat.labelHi} (${cat.label})` : cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingQuote(null);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  {isHi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-bold shadow cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingQuote ? (isHi ? 'अपडेट करें' : 'Update') : isHi ? 'Add करें' : 'Save Quote'}
                </button>
              </div>
            </form>
          )}

          {/* Loading / Empty / List */}
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-amber-200/80">
              <Loader2 className="w-7 h-7 animate-spin" />
              <span className="text-xs font-medium">
                {isHi ? 'विचार लोड हो रहे हैं...' : 'Loading quotes...'}
              </span>
            </div>
          ) : filteredQuotes.length === 0 ? (
            <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-amber-400/25 bg-white/[0.02]">
              <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-amber-500/15 flex items-center justify-center text-amber-300">
                <Quote className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-white">
                {isHi ? 'अभी कोई विचार उपलब्ध नहीं है' : 'No quotes yet'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {isAdmin
                  ? isHi
                    ? 'ऊपर "जोड़ें" बटन दबाकर अपना पहला प्रेरणादायक विचार पेस्ट करें।'
                    : 'Click "Add" above to paste your first inspiring quote.'
                  : isHi
                    ? 'जल्द ही यहाँ नए प्रेरणादायक विचार जोड़े जाएँगे।'
                    : 'Inspiring thoughts will appear here soon.'}
              </p>
            </div>
          ) : (
            filteredQuotes.map((q) => {
              const catMeta = QUOTE_CATEGORIES.find(
                (c) => c.id === (q.category || '').toLowerCase()
              );
              return (
                <article
                  key={q.id}
                  className="group relative rounded-2xl border border-amber-400/20 bg-gradient-to-br from-slate-900/90 via-indigo-950/60 to-slate-900/90 p-4 shadow-md hover:border-amber-400/45 transition"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-300 shrink-0 mt-0.5">
                      <Quote className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm sm:text-[15px] leading-relaxed font-medium text-amber-50 whitespace-pre-wrap break-words">
                        {q.text}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {q.author && (
                          <span className="text-xs font-semibold text-amber-300">
                            — {q.author}
                          </span>
                        )}
                        {catMeta && catMeta.id !== 'all' && (
                          <span className="px-2 py-0.5 rounded-full bg-orange-500/15 border border-orange-400/25 text-[10px] font-semibold text-orange-200">
                            {isHi ? catMeta.labelHi : catMeta.label}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(q)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                      >
                        {copiedId === q.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-amber-300" />
                        )}
                        <span>
                          {copiedId === q.id
                            ? isHi
                              ? 'कॉपी हुआ'
                              : 'Copied'
                            : isHi
                              ? 'कॉपी'
                              : 'Copy'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleWhatsAppShare(q)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-xs font-semibold transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShare(q)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-200 text-xs font-semibold transition cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{isHi ? 'शेयर' : 'Share'}</span>
                      </button>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        {pendingDeleteId === q.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuote(q)}
                              aria-label={isHi ? 'हटाने की पुष्टि करें' : 'Confirm delete quote'}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-bold shadow transition cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{isHi ? 'हटाएँ?' : 'Confirm?'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(null)}
                              aria-label={isHi ? 'रद्द करें' : 'Cancel delete'}
                              className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditForm(q)}
                              aria-label={isHi ? 'विचार एडिट करें' : 'Edit quote'}
                              className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 transition cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuote(q)}
                              aria-label={isHi ? 'विचार हटाएँ' : 'Delete quote'}
                              className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
