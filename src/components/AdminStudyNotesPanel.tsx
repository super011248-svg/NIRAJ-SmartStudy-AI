import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
  Upload,
  FileText,
  Trash2,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  Plus,
  Download,
  Search,
} from 'lucide-react';
import { auth } from '../firebase';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { formatPdfBytes, triggerDirectPdfDownload } from '../lib/studyNotesPdf';

interface StudyNoteItem {
  id: string;
  type: 'note' | 'pyq';
  classLevel: string;
  subject: string;
  chapter: string;
  title: string;
  yearLabel?: string;
  board?: string;
  summary: string;
  content: string;
  keyPoints: string[];
  pdfUrl?: string;
  pdfOriginalName?: string;
  pdfSizeBytes?: number;
  builtIn: boolean;
  createdAt: string;
}

const CLASS_OPTIONS = ['Class 10', 'Class 12', 'Class 9', 'Class 11', 'Competitive Exam'];
const SUBJECT_SUGGESTIONS = [
  'Science',
  'Mathematics',
  'Social Science',
  'Physics',
  'Chemistry',
  'Biology',
  'Hindi',
  'English',
  'History',
  'Geography',
  'Polity',
  'Economics',
  'Computer',
];

function fileToPdfDataUrl(file: File): Promise<string> {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    return Promise.reject(new Error('Only PDF files (.pdf) are allowed.'));
  }
  if (file.size > 10 * 1024 * 1024) {
    return Promise.reject(new Error('PDF size must be 10 MB or less.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read PDF file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read PDF file.'));
    reader.readAsDataURL(file);
  });
}

export const AdminStudyNotesPanel: React.FC = () => {
  const { session } = useAdminAuth();
  const adminToken = session?.token || null;

  const [items, setItems] = useState<StudyNoteItem[]>([]);
  const [hiddenBuiltInCount, setHiddenBuiltInCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<'all' | 'note' | 'pyq'>('all');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Upload form
  const [type, setType] = useState<'note' | 'pyq'>('note');
  const [classLevel, setClassLevel] = useState('Class 10');
  const [subject, setSubject] = useState('Science');
  const [chapter, setChapter] = useState('');
  const [title, setTitle] = useState('');
  const [yearLabel, setYearLabel] = useState('');
  const [board, setBoard] = useState('UP Board / CBSE');
  const [summary, setSummary] = useState('');
  const [keyPointsText, setKeyPointsText] = useState('');
  const [content, setContent] = useState('');
  const [pdfDataUrl, setPdfDataUrl] = useState<string | null>(null);
  const [pdfFileName, setPdfFileName] = useState('');
  const [pdfFileSize, setPdfFileSize] = useState(0);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const flash = useCallback((kind: 'ok' | 'err', text: string) => {
    setNotice({ type: kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  const buildHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken) {
      headers['x-admin-token'] = adminToken;
      headers.Authorization = `Bearer ${adminToken}`;
    } else if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }, [adminToken]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/study-notes', { cache: 'no-store' });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) throw new Error(data?.error || 'Could not load Study Notes.');
      setItems(Array.isArray(data.items) ? data.items : []);
      setHiddenBuiltInCount(Number(data.hiddenBuiltInCount || 0));
    } catch (err: any) {
      flash('err', err?.message || 'Failed to load Study Notes.');
    } finally {
      setLoading(false);
    }
  }, [flash]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handlePickPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToPdfDataUrl(file);
      setPdfDataUrl(dataUrl);
      setPdfFileName(file.name);
      setPdfFileSize(file.size);
    } catch (err: any) {
      flash('err', err?.message || 'Invalid PDF file.');
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      flash('err', 'Please enter a Title for the Study Note or PYQ paper.');
      return;
    }
    if (!content.trim() && !pdfDataUrl && !summary.trim()) {
      flash('err', 'Please enter note content/text OR attach a PDF file.');
      return;
    }
    setSaving(true);
    try {
      const headers = await buildHeaders();
      const resp = await fetch('/api/study-notes', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          type,
          classLevel,
          subject: subject.trim() || 'General',
          chapter: chapter.trim() || title.trim(),
          title: title.trim(),
          yearLabel: yearLabel.trim() || undefined,
          board: board.trim() || 'UP Board / CBSE',
          summary: summary.trim(),
          keyPoints: keyPointsText.trim(),
          content: content.trim(),
          pdfDataUrl: pdfDataUrl || undefined,
          pdfOriginalName: pdfFileName || undefined,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Could not upload Study Note.');
      }
      setChapter('');
      setTitle('');
      setYearLabel('');
      setSummary('');
      setKeyPointsText('');
      setContent('');
      setPdfDataUrl(null);
      setPdfFileName('');
      setPdfFileSize(0);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      flash('ok', `Uploaded "${data.item.title}" to Study Notes!`);
      await loadItems();
    } catch (err: any) {
      flash('err', err?.message || 'Upload failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: StudyNoteItem) => {
    setDeletingId(item.id);
    setConfirmDeleteId(null);
    try {
      const headers = await buildHeaders();
      const resp = await fetch(`/api/study-notes/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) throw new Error(data?.error || 'Delete failed.');
      flash('ok', `Deleted "${item.title}".`);
      await loadItems();
    } catch (err: any) {
      flash('err', err?.message || 'Could not delete item.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleRestoreBuiltIns = async () => {
    setRestoring(true);
    try {
      const headers = await buildHeaders();
      const resp = await fetch('/api/study-notes/restore-builtins', {
        method: 'POST',
        headers,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) throw new Error(data?.error || 'Restore failed.');
      flash('ok', `Restored ${data.restoredCount || 0} built-in Study Notes/PYQ items.`);
      await loadItems();
    } catch (err: any) {
      flash('err', err?.message || 'Could not restore built-in items.');
    } finally {
      setRestoring(false);
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filterType !== 'all' && item.type !== filterType) return false;
      if (filterClass !== 'all' && item.classLevel !== filterClass) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.chapter.toLowerCase().includes(q) ||
        item.classLevel.toLowerCase().includes(q)
      );
    });
  }, [items, filterType, filterClass, searchQuery]);

  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-3 rounded-2xl border text-xs font-bold ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Upload Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap size={17} className="text-indigo-600 dark:text-indigo-400" />
            Upload Study Notes &amp; Board PYQ Papers (Class 10 / 12 &amp; More)
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Add class-wise, chapter-wise Study Notes or Previous Year Board Q&amp;A. Write text notes directly, attach a PDF (max 10 MB), or both!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Content Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'note' | 'pyq')}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
            >
              <option value="note">Chapter Study Note</option>
              <option value="pyq">Board PYQ (Q&amp;A Paper)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Class</label>
            <select
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
            >
              {CLASS_OPTIONS.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Subject</label>
            <input
              type="text"
              list="study-notes-subjects"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Science, Physics, Maths..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
            />
            <datalist id="study-notes-subjects">
              {SUBJECT_SUGGESTIONS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Board / Year Tag</label>
            <input
              type="text"
              value={type === 'pyq' ? yearLabel : board}
              onChange={(e) =>
                type === 'pyq' ? setYearLabel(e.target.value) : setBoard(e.target.value)
              }
              placeholder={type === 'pyq' ? 'e.g., 2024 Solved Paper' : 'e.g., UP Board / CBSE'}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Chapter Name (अध्याय का नाम)
            </label>
            <input
              type="text"
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              placeholder="e.g., Ch 12: विद्युत (Electricity)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Title (शीर्षक) *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Ohm's Law & Circuit Numericals Complete Notes"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Short Summary (संक्षिप्त विवरण)
          </label>
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="1–2 lines describing what students will learn..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Key Points (one per line, optional)
            </label>
            <textarea
              value={keyPointsText}
              onChange={(e) => setKeyPointsText(e.target.value)}
              rows={4}
              placeholder="V = IR (Ohm's Law)&#10;1 kWh = 3.6 × 10⁶ J"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs resize-y"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Full Notes / Q&amp;A Content (Hindi or English)
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              placeholder="Write chapter notes or Question & Answer text here (optional if attaching a PDF)..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs resize-y"
            />
          </div>
        </div>

        {/* Optional PDF attachment */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#101319]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <FileText size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                {pdfFileName ? `${pdfFileName} (${formatPdfBytes(pdfFileSize)})` : 'Attach PDF File (optional, max 10 MB)'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Students can download, share, and run AI Summary on this PDF.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handlePickPdf}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#161922] text-xs font-bold"
            >
              <Upload size={13} />
              {pdfFileName ? 'Change PDF' : 'Choose PDF'}
            </button>
            {pdfFileName && (
              <button
                type="button"
                onClick={() => {
                  setPdfDataUrl(null);
                  setPdfFileName('');
                  setPdfFileSize(0);
                  if (pdfInputRef.current) pdfInputRef.current.value = '';
                }}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-500"
              >
                <X size={14} />
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
              {saving ? 'Saving...' : 'Publish to Study Notes'}
            </button>
          </div>
        </div>
      </form>

      {/* Existing Library List */}
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search uploaded notes & PYQs..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as 'all' | 'note' | 'pyq')}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-bold"
            >
              <option value="all">All Types</option>
              <option value="note">Chapter Notes</option>
              <option value="pyq">Board PYQs</option>
            </select>
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-bold"
            >
              <option value="all">All Classes</option>
              {CLASS_OPTIONS.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
            {hiddenBuiltInCount > 0 && (
              <button
                type="button"
                disabled={restoring}
                onClick={() => void handleRestoreBuiltIns()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:border-indigo-800 dark:text-indigo-300 text-xs font-bold"
              >
                {restoring ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                Restore ({hiddenBuiltInCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadItems()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold"
            >
              <RefreshCw size={12} />
              Refresh ({items.length})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8 text-xs text-slate-500 gap-2">
            <Loader2 size={15} className="animate-spin" />
            Loading Study Notes...
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-center py-8 text-xs text-slate-500">No items match this filter.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((item) => (
              <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        item.type === 'pyq'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      }`}
                    >
                      {item.type === 'pyq' ? 'PYQ' : 'Note'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                      {item.classLevel} · {item.subject}
                    </span>
                    {item.pdfUrl && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">
                        PDF
                      </span>
                    )}
                    {item.builtIn && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-bold">
                        Built-in
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.chapter}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.pdfUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        void triggerDirectPdfDownload(item.pdfUrl!, item.pdfOriginalName || `${item.title}.pdf`)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold"
                    >
                      <Download size={12} />
                      PDF
                    </button>
                  )}

                  {confirmDeleteId === item.id ? (
                    <>
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => void handleDelete(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-[11px] font-bold"
                    >
                      <Trash2 size={12} />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
