import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import type { BookPdfItem } from './RealPdfBookReader';
import { formatPdfSize } from './RealPdfBookReader';
import {
  autoCachePdfList,
  getOfflineBookList,
  getOfflineMoreCategories,
  getOfflinePdfUrlSet,
  saveOfflineBook,
  saveOfflineBookList,
  saveOfflineMoreCategories,
  saveOfflinePdf,
} from '../lib/bookLibraryOfflineCache';
import { BookMetadataEditModal, type MoreCategoryOption } from './BookMetadataEditModal';
import {
  backupBookPdfPermanently,
  deleteBookPdfFromCloud,
} from '../lib/bookLibraryCloudStorage';

export interface MoreBookCategory extends MoreCategoryOption {
  description?: string;
  icon?: string;
  order?: number;
}

interface MoreBooksSectionProps {
  isHi: boolean;
  isAdmin: boolean;
  getAuthHeaders: () => Promise<Record<string, string>>;
  onBack: () => void;
  onReadBook: (book: BookPdfItem) => void;
}

function renderCategoryIcon(icon?: string) {
  switch ((icon || '').toLowerCase()) {
    case 'sparkles':
      return <Sparkles className="w-5 h-5" />;
    case 'user':
      return <User className="w-5 h-5" />;
    case 'trophy':
      return <Trophy className="w-5 h-5" />;
    default:
      return <BookOpen className="w-5 h-5" />;
  }
}

export const MoreBooksSection: React.FC<MoreBooksSectionProps> = ({
  isHi,
  isAdmin,
  getAuthHeaders,
  onBack,
  onReadBook,
}) => {
  const [categories, setCategories] = useState<MoreBookCategory[]>([]);
  const [selectedCat, setSelectedCat] = useState<MoreBookCategory | null>(null);
  const [books, setBooks] = useState<BookPdfItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [offlineUrls, setOfflineUrls] = useState<Set<string>>(() => getOfflinePdfUrlSet());
  const [savingOfflineId, setSavingOfflineId] = useState<string | null>(null);
  const [editingBook, setEditingBook] = useState<BookPdfItem | null>(null);

  // Admin add category form
  const [showAddCat, setShowAddCat] = useState(false);
  const [catName, setCatName] = useState('');
  const [catNameHi, setCatNameHi] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSaving, setCatSaving] = useState(false);

  // Admin upload PDF modal for More Books
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadTitleHi, setUploadTitleHi] = useState('');
  const [uploadAuthor, setUploadAuthor] = useState('');
  const [uploadCategoryId, setUploadCategoryId] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // In-app delete confirmation (avoids blocked window.confirm on mobile/WebView)
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'category'; item: MoreBookCategory }
    | { kind: 'book'; item: BookPdfItem }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showFeedback = useCallback((type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/book-library/more-categories', { cache: 'no-store' });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error('Failed');
      const list = Array.isArray(data.categories) ? (data.categories as MoreBookCategory[]) : [];
      setCategories(list);
      saveOfflineMoreCategories(list);
      setOfflineMode(false);
    } catch {
      const cached = getOfflineMoreCategories<MoreBookCategory>();
      if (cached) {
        setCategories(cached);
        setOfflineMode(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBooks = useCallback(async (categoryId: string) => {
    setLoading(true);
    const cacheKey = `more_${categoryId}`;
    try {
      const params = new URLSearchParams({ section: 'more_books', moreCategory: categoryId });
      const resp = await fetch(`/api/book-library?${params.toString()}`, { cache: 'no-store' });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error('Failed');
      const list = Array.isArray(data.items) ? (data.items as BookPdfItem[]) : [];
      setBooks(list);
      saveOfflineBookList(cacheKey, list);
      setOfflineMode(false);
      // Smart automatic offline save in background for smaller PDFs
      autoCachePdfList(list, (updatedSet) => setOfflineUrls(updatedSet)).catch(() => undefined);
    } catch {
      const cached = getOfflineBookList<BookPdfItem>(cacheKey);
      setBooks(cached || []);
      setOfflineMode(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    if (selectedCat) loadBooks(selectedCat.id);
  }, [selectedCat, loadBooks]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !catName.trim()) return;
    setCatSaving(true);
    try {
      const authHeaders = await getAuthHeaders();
      const resp = await fetch('/api/book-library/more-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          name: catName.trim(),
          nameHi: catNameHi.trim() || catName.trim(),
          description: catDesc.trim() || undefined,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.ok && Array.isArray(data.categories)) {
        setCategories(data.categories);
        saveOfflineMoreCategories(data.categories);
        setCatName('');
        setCatNameHi('');
        setCatDesc('');
        setShowAddCat(false);
      }
    } finally {
      setCatSaving(false);
    }
  };

  const handleDeleteCategory = (cat: MoreBookCategory) => {
    if (!isAdmin) return;
    setConfirmDelete({ kind: 'category', item: cat });
  };

  const handleSaveOffline = async (book: BookPdfItem) => {
    setSavingOfflineId(book.id);
    const ok = await saveOfflinePdf(book.pdfUrl, undefined, book.cloudPdfUrl);
    if (ok) {
      saveOfflineBook(book);
      setOfflineUrls(getOfflinePdfUrlSet());
    }
    setSavingOfflineId(null);
  };

  const handleDeleteBook = (book: BookPdfItem) => {
    if (!isAdmin) return;
    setConfirmDelete({ kind: 'book', item: book });
  };

  const executeConfirmedDelete = async () => {
    if (!confirmDelete || !isAdmin) return;
    setDeleting(true);
    try {
      const authHeaders = await getAuthHeaders();
      if (confirmDelete.kind === 'category') {
        const cat = confirmDelete.item;
        const resp = await fetch(`/api/book-library/more-categories/${encodeURIComponent(cat.id)}`, {
          method: 'DELETE',
          headers: authHeaders,
        });
        const data = await resp.json().catch(() => null);
        if (!resp.ok || !data?.ok || !Array.isArray(data.categories)) {
          showFeedback(
            'err',
            data?.error || (isHi ? 'श्रेणी हटाई नहीं जा सकी।' : 'Could not delete category.')
          );
          return;
        }
        setCategories(data.categories);
        saveOfflineMoreCategories(data.categories);
        if (selectedCat?.id === cat.id) setSelectedCat(null);
        showFeedback(
          'ok',
          isHi ? `"${cat.nameHi || cat.name}" श्रेणी हटा दी गई।` : `Category "${cat.name}" deleted.`
        );
      } else {
        const book = confirmDelete.item;
        const resp = await fetch(`/api/book-library/${encodeURIComponent(book.id)}`, {
          method: 'DELETE',
          headers: authHeaders,
        });
        const data = await resp.json().catch(() => null);
        if (!resp.ok || !data?.ok) {
          showFeedback(
            'err',
            data?.error || (isHi ? 'किताब हटाई नहीं जा सकी।' : 'Could not delete book.')
          );
          return;
        }
        void deleteBookPdfFromCloud(book);
        setBooks((prev) => {
          const next = prev.filter((b) => b.id !== book.id);
          if (selectedCat) {
            saveOfflineBookList(`more_${selectedCat.id}`, next);
          }
          return next;
        });
        showFeedback(
          'ok',
          isHi ? `"${book.titleHi || book.title}" हटा दी गई।` : `"${book.title}" deleted.`
        );
      }
      setConfirmDelete(null);
    } catch {
      showFeedback('err', isHi ? 'नेटवर्क त्रुटि। कृपया दोबारा प्रयास करें।' : 'Network error. Please retry.');
    } finally {
      setDeleting(false);
    }
  };

  const openUploadModal = (catId?: string) => {
    setUploadError(null);
    setUploadFile(null);
    setUploadTitle('');
    setUploadTitleHi('');
    setUploadAuthor('');
    setUploadCategoryId(catId || selectedCat?.id || categories[0]?.id || 'novels');
    setShowUploadModal(true);
  };

  const encodeBase64Utf8 = (obj: unknown): string => {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!uploadFile) {
      setUploadError(isHi ? 'कृपया पहले एक PDF फ़ाइल चुनें।' : 'Please select a PDF file first.');
      return;
    }
    const cleanTitle = (uploadTitle || uploadFile.name.replace(/\.pdf$/i, '')).trim();
    if (!cleanTitle) {
      setUploadError(isHi ? 'किताब का नाम लिखें।' : 'Please enter a book title.');
      return;
    }
    if (uploadFile.size > 50 * 1024 * 1024) {
      setUploadError(isHi ? 'PDF फ़ाइल 50 MB से छोटी होनी चाहिए।' : 'PDF file must be 50 MB or less.');
      return;
    }

    setUploading(true);
    setUploadError(null);
    try {
      const authHeaders = await getAuthHeaders();
      const targetCat = uploadCategoryId || selectedCat?.id || categories[0]?.id || 'novels';
      const meta = {
        originalName: uploadFile.name,
        classId: '12',
        subjectKey: 'general',
        medium: 'both',
        section: 'more_books',
        moreCategory: targetCat,
        category: 'book',
        title: cleanTitle,
        titleHi: uploadTitleHi.trim() || cleanTitle,
        author: uploadAuthor.trim() || undefined,
        topic: cleanTitle,
        topicHi: uploadTitleHi.trim() || cleanTitle,
      };
      const resp = await fetch('/api/book-library/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/pdf',
          'X-Book-Meta': encodeBase64Utf8(meta),
          ...authHeaders,
        },
        body: uploadFile,
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.ok) {
        setUploadError(data?.error || (isHi ? 'PDF अपलोड असफल रहा।' : 'PDF upload failed.'));
        return;
      }
      const created = data.item as BookPdfItem | undefined;
      let cloudOk = false;
      if (created) {
        const cloudRes = await backupBookPdfPermanently({
          item: created,
          file: uploadFile,
          authHeaders,
        });
        cloudOk = cloudRes.ok;
        saveOfflinePdf(created.pdfUrl, uploadFile)
          .then((ok) => {
            if (ok) setOfflineUrls(getOfflinePdfUrlSet());
          })
          .catch(() => undefined);
      }
      setShowUploadModal(false);
      showFeedback(
        'ok',
        cloudOk
          ? isHi
            ? `"${cleanTitle}" सर्वर और क्लाउड में परमानेंट सेव हो गई!`
            : `"${cleanTitle}" permanently backed up to Cloud!`
          : isHi
            ? `"${cleanTitle}" सर्वर पर सेव हो गई (क्लाउड बैकअप अभी चालू नहीं है)।`
            : `"${cleanTitle}" saved on server (Cloud backup not active yet).`
      );
      if (selectedCat && selectedCat.id === targetCat) {
        loadBooks(selectedCat.id);
      } else {
        const matchedCat = categories.find((c) => c.id === targetCat);
        if (matchedCat) setSelectedCat(matchedCat);
      }
    } catch {
      setUploadError(isHi ? 'नेटवर्क त्रुटि। कृपया दोबारा प्रयास करें।' : 'Network error. Please retry.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => (selectedCat ? setSelectedCat(null) : onBack())}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-lg font-extrabold text-white">
              {selectedCat
                ? isHi
                  ? selectedCat.nameHi || selectedCat.name
                  : selectedCat.name
                : isHi
                  ? 'अधिक किताबें (More Books)'
                  : 'More Books'}
            </h2>
            <p className="text-xs text-slate-400">
              {isHi
                ? 'उपन्यास, प्रेरणा, जीवनियाँ और प्रतियोगी परीक्षा की पुस्तकें'
                : 'Novels, Self-Help, Biographies & Competitive Exam books'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {offlineMode && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-[11px] font-semibold text-amber-200">
              <WifiOff className="w-3.5 h-3.5" />
              {isHi ? 'ऑफ़लाइन मोड' : 'Offline Mode'}
            </span>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => openUploadModal(selectedCat?.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shadow-sm"
            >
              <Upload className="w-4 h-4" />
              {isHi ? 'PDF अपलोड करें' : 'Upload PDF'}
            </button>
          )}
          {isAdmin && !selectedCat && (
            <button
              type="button"
              onClick={() => setShowAddCat((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {isHi ? 'नई श्रेणी' : 'Add Category'}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current/70 hover:text-current cursor-pointer"
            aria-label="Close message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Admin Add Category Form */}
      {isAdmin && showAddCat && !selectedCat && (
        <form
          onSubmit={handleCreateCategory}
          className="rounded-2xl border border-indigo-400/30 bg-slate-900/90 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder={isHi ? 'श्रेणी नाम (English)' : 'Category Name (English)'}
              required
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            />
            <input
              type="text"
              value={catNameHi}
              onChange={(e) => setCatNameHi(e.target.value)}
              placeholder={isHi ? 'श्रेणी नाम (हिंदी)' : 'Category Name (Hindi)'}
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            />
          </div>
          <input
            type="text"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder={isHi ? 'संक्षिप्त विवरण (वैकल्पिक)' : 'Short description (optional)'}
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddCat(false)}
              className="px-3 py-1.5 rounded-xl bg-white/10 text-xs text-slate-200 cursor-pointer"
            >
              {isHi ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={catSaving}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-indigo-500 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {catSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isHi ? 'बनाएँ' : 'Create'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-12 flex justify-center text-indigo-300">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : !selectedCat ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              onClick={() => setSelectedCat(cat)}
              className="group relative rounded-2xl border border-white/10 bg-slate-900/70 hover:bg-slate-800/80 hover:border-indigo-400/40 p-4 flex items-center justify-between gap-3 cursor-pointer transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500/30 to-fuchsia-500/30 border border-indigo-400/30 flex items-center justify-center text-indigo-200 shrink-0">
                  {renderCategoryIcon(cat.icon)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate">
                    {isHi ? cat.nameHi || cat.name : cat.name}
                  </h3>
                  {cat.description && (
                    <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                      {cat.description}
                    </p>
                  )}
                </div>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteCategory(cat);
                  }}
                  aria-label="Delete category"
                  className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-indigo-400/30 bg-slate-900/40 py-14 px-6 text-center">
          <BookOpen className="w-10 h-10 mx-auto text-indigo-300/80 mb-3" />
          <h3 className="text-base font-bold text-white">
            {isHi ? 'जल्द आ रहा है (Coming Soon)' : 'Coming Soon'}
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            {isHi
              ? 'इस श्रेणी में अभी कोई किताब अपलोड नहीं हुई है। एडमिन यहाँ से सीधे PDF अपलोड कर सकते हैं।'
              : 'No books have been uploaded to this category yet. Admins can upload PDFs directly here.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => openUploadModal(selectedCat?.id)}
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shadow-lg shadow-emerald-600/20"
            >
              <Upload className="w-4 h-4" />
              {isHi ? 'पहली PDF अपलोड करें' : 'Upload First PDF'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {books.map((book) => {
            const isOffline = offlineUrls.has(book.pdfUrl);
            return (
              <div
                key={book.id}
                className="rounded-2xl border border-white/10 bg-slate-900/75 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 text-[10px] font-bold">
                      {book.bookNumber}
                    </span>
                    {book.author && (
                      <span className="text-[11px] text-amber-200 font-medium">{book.author}</span>
                    )}
                    {isOffline && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        {isHi ? 'ऑफ़लाइन उपलब्ध' : 'Offline Ready'}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    {isHi ? book.titleHi || book.title : book.title}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {formatPdfSize(book.pdfSizeBytes)}
                    {book.pageCount ? ` • ${book.pageCount} pages` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onReadBook(book)}
                    className="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold cursor-pointer"
                  >
                    {isHi ? 'पढ़ें (PDF)' : 'Read PDF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveOffline(book)}
                    disabled={savingOfflineId === book.id}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-100 text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {savingOfflineId === book.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-emerald-300" />
                    )}
                    {isOffline ? (isHi ? 'सेव है' : 'Saved') : isHi ? 'ऑफ़लाइन सेव' : 'Save Offline'}
                  </button>
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditingBook(book)}
                        className="p-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 cursor-pointer"
                        aria-label="Edit book"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBook(book)}
                        className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 cursor-pointer"
                        aria-label="Delete book"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <BookMetadataEditModal
        book={editingBook}
        isHi={isHi}
        getAuthHeaders={getAuthHeaders}
        moreCategories={categories}
        onClose={() => setEditingBook(null)}
        onSaved={(updated) => {
          setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        }}
      />

      {/* In-App Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0e1729] border border-rose-500/45 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white">
                  {confirmDelete.kind === 'category'
                    ? isHi
                      ? 'श्रेणी हटाएँ?'
                      : 'Delete Category?'
                    : isHi
                      ? 'किताब हटाएँ?'
                      : 'Delete Book?'}
                </h3>
                <p className="text-xs text-slate-300 mt-1 break-words">
                  {confirmDelete.kind === 'category'
                    ? isHi
                      ? `क्या आप "${confirmDelete.item.nameHi || confirmDelete.item.name}" श्रेणी को स्थायी रूप से हटाना चाहते हैं?`
                      : `Are you sure you want to delete "${confirmDelete.item.name}" category?`
                    : isHi
                      ? `क्या आप "${confirmDelete.item.titleHi || confirmDelete.item.title}" किताब को स्थायी रूप से हटाना चाहते हैं?`
                      : `Are you sure you want to delete "${confirmDelete.item.title}"?`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isHi ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={executeConfirmedDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isHi ? 'हाँ, हटाएँ' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Upload PDF Modal for More Books */}
      {isAdmin && showUploadModal && (
        <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUploadSubmit}
            className="w-full max-w-md rounded-2xl bg-[#0e1729] border border-emerald-500/40 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {isHi ? 'More Books में PDF अपलोड करें' : 'Upload PDF to More Books'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {isHi ? 'केवल Admin के लिए · अधिकतम 50 MB' : 'Admin only · Max 50 MB PDF'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  {isHi ? 'श्रेणी चुनें' : 'Category'}
                </label>
                <select
                  value={uploadCategoryId}
                  onChange={(e) => setUploadCategoryId(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {isHi ? cat.nameHi || cat.name : cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  {isHi ? 'PDF फ़ाइल चुनें (.pdf)' : 'Choose PDF File (.pdf)'}
                </label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setUploadFile(f);
                    if (f && !uploadTitle.trim()) {
                      setUploadTitle(f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim());
                    }
                  }}
                  className="w-full rounded-xl bg-slate-950 border border-dashed border-emerald-500/45 px-3 py-2.5 text-xs text-slate-200 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-500"
                />
              </div>

              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder={isHi ? 'किताब का नाम (English / Hindi)' : 'Book Title'}
                required
                className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={uploadTitleHi}
                onChange={(e) => setUploadTitleHi(e.target.value)}
                placeholder={isHi ? 'हिंदी नाम (वैकल्पिक)' : 'Hindi Title (optional)'}
                className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={uploadAuthor}
                onChange={(e) => setUploadAuthor(e.target.value)}
                placeholder={isHi ? 'लेखक का नाम (वैकल्पिक)' : 'Author Name (optional)'}
                className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>

            {uploadError && (
              <p className="text-xs font-semibold text-rose-300 bg-rose-500/15 border border-rose-500/35 rounded-xl px-3 py-2">
                {uploadError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {isHi ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
              >
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                {uploading ? (isHi ? 'अपलोड हो रहा...' : 'Uploading...') : isHi ? 'अपलोड करें' : 'Upload PDF'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
