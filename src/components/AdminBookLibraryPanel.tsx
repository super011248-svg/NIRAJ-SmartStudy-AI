import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Brain,
  Edit3,
  Flame,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { LIBRARY_CLASSES } from '../data/bookLibraryCatalog';
import type { BookPdfItem } from './RealPdfBookReader';
import { formatPdfSize } from './RealPdfBookReader';
import { BookMetadataEditModal, type MoreCategoryOption } from './BookMetadataEditModal';
import { QuotesHubModal } from './QuotesHubModal';
import {
  backupBookPdfPermanently,
  deleteBookPdfFromCloud,
} from '../lib/bookLibraryCloudStorage';

export const AdminBookLibraryPanel: React.FC = () => {
  const { user } = useAuth();
  const { session: adminSession } = useAdminAuth();

  const [books, setBooks] = useState<BookPdfItem[]>([]);
  const [moreCategories, setMoreCategories] = useState<MoreCategoryOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Filters
  const [sectionFilter, setSectionFilter] = useState<'all' | 'school' | 'more_books'>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [mediumFilter, setMediumFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & busy states
  const [editingBook, setEditingBook] = useState<BookPdfItem | null>(null);
  const [showQuotesModal, setShowQuotesModal] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);

  // Quick Upload state
  const [showUpload, setShowUpload] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadSection, setUploadSection] = useState<'school' | 'more_books'>('school');
  const [uploadClassId, setUploadClassId] = useState('12');
  const [uploadMedium, setUploadMedium] = useState<'hindi' | 'english' | 'both'>('hindi');
  const [uploadSubject, setUploadSubject] = useState('mathematics');
  const [uploadMoreCat, setUploadMoreCat] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadPart, setUploadPart] = useState('');
  const [uploading, setUploading] = useState(false);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    if (adminSession?.token) headers['x-admin-token'] = adminSession.token;
    if (user) {
      try {
        const idToken = await user.getIdToken();
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
      } catch {
        // ignore
      }
    }
    return headers;
  }, [adminSession?.token, user]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const headers = await getAuthHeaders();
      const [booksResp, catsResp] = await Promise.all([
        fetch('/api/book-library?includeUnpublished=true', { headers, cache: 'no-store' }),
        fetch('/api/book-library/more-categories', { cache: 'no-store' }),
      ]);
      const booksData = await booksResp.json();
      const catsData = await catsResp.json();
      if (!booksResp.ok || !booksData.ok) {
        throw new Error(booksData.error || 'Failed to load books');
      }
      setBooks(Array.isArray(booksData.items) ? booksData.items : []);
      if (catsResp.ok && catsData.ok && Array.isArray(catsData.categories)) {
        setMoreCategories(catsData.categories);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Book Library.');
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (sectionFilter !== 'all' && (b.section || 'school') !== sectionFilter) return false;
      if (classFilter !== 'all' && b.classId !== classFilter) return false;
      if (mediumFilter !== 'all' && b.medium !== mediumFilter) return false;
      if (q) {
        const hay = `${b.title} ${b.titleHi} ${b.subjectKey} ${b.bookNumber} ${b.subBook || ''} ${b.pdfOriginalName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [books, sectionFilter, classFilter, mediumFilter, searchQuery]);

  const handleAutoRename = async (book: BookPdfItem) => {
    setBusyId(book.id);
    setError('');
    setStatusMsg('');
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(`/api/book-library/${encodeURIComponent(book.id)}/auto-rename`, {
        method: 'POST',
        headers,
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.item) {
        throw new Error(data.error || 'Auto-rename failed');
      }
      setBooks((prev) => prev.map((b) => (b.id === book.id ? data.item : b)));
      setStatusMsg(`Updated title for "${data.item.titleHi || data.item.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-rename failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (book: BookPdfItem) => {
    if (!window.confirm(`Delete "${book.titleHi || book.title}"?`)) return;
    setBusyId(book.id);
    setError('');
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(`/api/book-library/${encodeURIComponent(book.id)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || 'Delete failed');
      void deleteBookPdfFromCloud(book);
      setBooks((prev) => prev.filter((b) => b.id !== book.id));
      setStatusMsg(`Deleted "${book.titleHi || book.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingCloudCount = useMemo(
    () => books.filter((b) => !b.cloudBackedUp && !b.localFileMissing && !b.fileMissing).length,
    [books]
  );

  const cloudBackedUpCount = useMemo(
    () => books.filter((b) => Boolean(b.cloudBackedUp)).length,
    [books]
  );

  const handleSyncAllLocalToCloud = async () => {
    const candidates = books.filter(
      (b) => !b.cloudBackedUp && !b.localFileMissing && !b.fileMissing
    );
    if (candidates.length === 0) {
      setStatusMsg('All available local PDFs are already backed up to Firebase Cloud Storage.');
      return;
    }
    setSyncingCloud(true);
    setError('');
    setStatusMsg(`Backing up ${candidates.length} PDF(s) to Firebase Cloud Storage...`);
    try {
      const headers = await getAuthHeaders();
      let saved = 0;
      let lastErr = '';
      for (let i = 0; i < candidates.length; i += 1) {
        const book = candidates[i];
        setStatusMsg(`Cloud backup (${i + 1}/${candidates.length}): ${book.titleHi || book.title}`);
        const fileResp = await fetch(book.pdfUrl, { credentials: 'same-origin' });
        if (!fileResp.ok) {
          lastErr = `Could not read ${book.title} from server.`;
          continue;
        }
        const blob = await fileResp.blob();
        const res = await backupBookPdfPermanently({
          item: book,
          file: blob,
          authHeaders: headers,
        });
        if (res.ok) {
          saved += 1;
          setBooks((prev) => prev.map((b) => (b.id === book.id ? res.item : b)));
        } else {
          lastErr = res.errorMessage || res.code || 'Cloud upload failed.';
          if (res.code === 'not_signed_in' || res.code === 'storage/unauthorized') {
            break;
          }
        }
      }
      if (saved > 0) {
        setStatusMsg(
          `Permanent Cloud Backup complete: ${saved}/${candidates.length} PDF(s) saved to Firebase Storage.`
        );
      }
      if (saved < candidates.length && lastErr) {
        setError(`Cloud backup note: ${lastErr}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cloud backup failed.');
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      setError('Please select a PDF file.');
      return;
    }
    setUploading(true);
    setError('');
    setStatusMsg('');
    try {
      const headers = await getAuthHeaders();
      const meta = {
        classId: uploadClassId,
        medium: uploadMedium,
        subjectKey: uploadSubject.trim() || 'general',
        section: uploadSection,
        moreCategory: uploadSection === 'more_books' ? uploadMoreCat : undefined,
        title: uploadTitle.trim() || uploadFile.name.replace(/\.pdf$/i, ''),
        part: uploadPart ? Number(uploadPart) : undefined,
        published: true,
      };
      const metaJson = JSON.stringify(meta);
      const bytes = new TextEncoder().encode(metaJson);
      let bin = '';
      bytes.forEach((b) => {
        bin += String.fromCharCode(b);
      });
      const encodedMeta = btoa(bin);

      const resp = await fetch('/api/book-library/upload', {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/pdf',
          'X-Book-Meta': encodedMeta,
        },
        body: await uploadFile.arrayBuffer(),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.item) {
        throw new Error(data.error || 'Upload failed');
      }
      let savedItem = data.item as BookPdfItem;
      const cloudRes = await backupBookPdfPermanently({
        item: savedItem,
        file: uploadFile,
        authHeaders: headers,
      });
      savedItem = cloudRes.item;
      setBooks((prev) => [savedItem, ...prev]);
      setUploadFile(null);
      setUploadTitle('');
      setShowUpload(false);
      setStatusMsg(
        cloudRes.ok
          ? `Uploaded & permanently backed up "${savedItem.titleHi || savedItem.title}" to Firebase Cloud + Native AI.`
          : `Uploaded "${savedItem.titleHi || savedItem.title}" to server (Cloud backup pending: ${cloudRes.errorMessage || 'enable Firebase Storage'}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-3xl border border-indigo-400/25 bg-gradient-to-r from-indigo-950/70 via-slate-900/90 to-slate-950 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white">
              Book Library & Quotes Manager
            </h2>
            <p className="text-xs text-slate-400">
              {books.length} total • {cloudBackedUpCount} cloud-safe • {pendingCloudCount} awaiting cloud backup
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncAllLocalToCloud}
            disabled={syncingCloud || pendingCloudCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/90 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
          >
            {syncingCloud ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            Cloud Backup{pendingCloudCount > 0 ? ` (${pendingCloudCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setShowQuotesModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 text-xs font-bold cursor-pointer"
          >
            <Flame className="w-4 h-4" />
            Manage Quotes
          </button>
          <button
            type="button"
            onClick={() => setShowUpload((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Upload PDF
          </button>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs">
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs">
          {error}
        </div>
      )}

      {/* Quick Upload Drawer */}
      {showUpload && (
        <form
          onSubmit={handleUpload}
          className="rounded-2xl border border-indigo-400/30 bg-slate-900/90 p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-white">
            Upload New PDF (Auto-Chapter Detection & Native AI Sync)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={uploadSection}
              onChange={(e) => setUploadSection(e.target.value as 'school' | 'more_books')}
              className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="school">School (Class 1–12)</option>
              <option value="more_books">More Books</option>
            </select>
            <select
              value={uploadMedium}
              onChange={(e) => setUploadMedium(e.target.value as 'hindi' | 'english' | 'both')}
              className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="hindi">Hindi</option>
              <option value="english">English</option>
              <option value="both">Both</option>
            </select>
            <select
              value={uploadPart}
              onChange={(e) => setUploadPart(e.target.value)}
              className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="">Auto / No Part</option>
              <option value="1">Part 1</option>
              <option value="2">Part 2</option>
            </select>
          </div>
          {uploadSection === 'school' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={uploadClassId}
                onChange={(e) => setUploadClassId(e.target.value)}
                className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white"
              >
                {LIBRARY_CLASSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={uploadSubject}
                onChange={(e) => setUploadSubject(e.target.value)}
                placeholder="Subject key (e.g. mathematics, physics, chemistry)"
                className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white"
              />
            </div>
          ) : (
            <select
              value={uploadMoreCat}
              onChange={(e) => setUploadMoreCat(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="">Select More Books category</option>
              {moreCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.nameHi})
                </option>
              ))}
            </select>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="Optional title (auto-detected from PDF if blank)"
              className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white"
            />
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
              className="rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="px-3 py-1.5 rounded-xl bg-white/10 text-xs text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-500 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {uploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Upload & Index
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="relative sm:col-span-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search books..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white outline-none"
          />
        </div>
        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value as 'all' | 'school' | 'more_books')}
          className="rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-xs text-white"
        >
          <option value="all">All Sections</option>
          <option value="school">School (1–12)</option>
          <option value="more_books">More Books</option>
        </select>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-xs text-white"
        >
          <option value="all">All Classes (1–12)</option>
          {LIBRARY_CLASSES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={mediumFilter}
          onChange={(e) => setMediumFilter(e.target.value)}
          className="rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-xs text-white"
        >
          <option value="all">All Mediums</option>
          <option value="hindi">Hindi</option>
          <option value="english">English</option>
          <option value="both">Both</option>
        </select>
      </div>

      {/* List */}
      <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
        {loading && books.length === 0 ? (
          <div className="py-10 flex justify-center text-indigo-300">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 rounded-2xl border border-dashed border-white/10">
            No books match the selected filters.
          </div>
        ) : (
          filtered.map((book) => (
            <div
              key={book.id}
              className="rounded-2xl border border-white/10 bg-slate-900/75 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 text-[10px] font-bold">
                    Class {book.classId} • {book.subjectKey}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-slate-200 text-[10px] font-semibold uppercase">
                    {book.medium}
                  </span>
                  {book.part ? (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-200 text-[10px] font-semibold">
                      Part {book.part}
                    </span>
                  ) : null}
                  {book.subBook ? (
                    <span className="px-2 py-0.5 rounded-full bg-fuchsia-500/20 text-fuchsia-200 text-[10px] font-semibold">
                      {book.subBook}
                    </span>
                  ) : null}
                  {book.aiIndexed && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                      <Brain className="w-3 h-3" />
                      AI Synced
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-white truncate">
                  {book.chapterNumber ? `Ch ${book.chapterNumber}: ` : ''}
                  {book.titleHi || book.title}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {book.bookNumber} • {formatPdfSize(book.pdfSizeBytes)} • {book.pdfOriginalName}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleAutoRename(book)}
                  disabled={busyId === book.id}
                  title="Auto-Rename from PDF"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {busyId === book.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  Auto
                </button>
                <button
                  type="button"
                  onClick={() => setEditingBook(book)}
                  aria-label="Edit book"
                  className="p-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(book)}
                  disabled={busyId === book.id}
                  aria-label="Delete book"
                  className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <BookMetadataEditModal
        book={editingBook}
        isHi={false}
        getAuthHeaders={getAuthHeaders}
        moreCategories={moreCategories}
        onClose={() => setEditingBook(null)}
        onSaved={(updated) => {
          setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
          setStatusMsg(`Saved metadata for "${updated.title}".`);
        }}
      />

      <QuotesHubModal
        isOpen={showQuotesModal}
        onClose={() => setShowQuotesModal(false)}
        isHi={false}
        isAdmin={true}
        getAuthHeaders={getAuthHeaders}
      />
    </div>
  );
};
