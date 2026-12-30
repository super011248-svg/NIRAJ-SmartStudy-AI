import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileImage,
  FileText,
  Loader2,
  Search,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';
import {
  autoCachePdfList,
  getOfflinePdfUrlSet,
  saveOfflinePdf,
} from '../lib/bookLibraryOfflineCache';

export interface UploadedStudyNoteItem {
  id: string;
  type: 'note' | 'pyq';
  classLevel: string;
  subject: string;
  chapter: string;
  title: string;
  board?: string;
  summary?: string;
  fileUrl?: string;
  pdfUrl?: string;
  originalFileName?: string;
  pdfOriginalName?: string;
  fileSizeBytes?: number;
  pdfSizeBytes?: number;
  fileExt?: string;
  mimeType?: string;
  uploadedByUid?: string;
  uploadedByName?: string;
  builtIn?: boolean;
  createdAt: string;
}

const CLASS_OPTIONS = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`);

const SUBJECT_SUGGESTIONS = [
  'Accountancy',
  'Biology',
  'Business Studies',
  'Chemistry',
  'Computer Science',
  'Economics',
  'English',
  'EVS',
  'Geography',
  'Hindi',
  'History',
  'Mathematics',
  'Physical Education',
  'Physics',
  'Political Science',
  'Psychology',
  'Sanskrit',
  'Science',
  'Social Science',
  'Sociology',
  'General',
];

const ACCEPTED_EXT_RE = /\.(pdf|doc|docx|jpg|jpeg|png|webp)$/i;

function formatBytes(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function encodeBase64Utf8(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function getFileExtension(item: UploadedStudyNoteItem): string {
  if (item.fileExt) return item.fileExt.toLowerCase();
  const src = item.originalFileName || item.pdfOriginalName || item.fileUrl || item.pdfUrl || '';
  const m = src.match(/\.([a-z0-9]{2,5})(?:\?|$)/i);
  return m ? m[1].toLowerCase() : 'pdf';
}

export const StudyNotesUploadPanel: React.FC = () => {
  const { user } = useAuth();
  const { isAdminAuthenticated, session: adminSession } = useAdminAuth();
  const isAdmin = isAdminAuthenticated || isVerifiedOwnerUser(user);

  const [items, setItems] = useState<UploadedStudyNoteItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [classFilter, setClassFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchText, setSearchText] = useState('');
  const [offlineUrls, setOfflineUrls] = useState<Set<string>>(() => getOfflinePdfUrlSet());

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [title, setTitle] = useState('');
  const [classLevel, setClassLevel] = useState('Class 11');
  const [subject, setSubject] = useState('Physics');
  const [chapter, setChapter] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Preview modal & Admin-only delete confirmation
  const [previewItem, setPreviewItem] = useState<UploadedStudyNoteItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UploadedStudyNoteItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    if (adminSession?.token) headers['x-admin-token'] = adminSession.token;
    if (user) {
      try {
        const token = await user.getIdToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      } catch {
        // ignore
      }
    }
    return headers;
  }, [adminSession?.token, user]);

  const loadStudyNotes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/study-notes?type=note', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data?.ok && Array.isArray(data.items)) {
        const list = (data.items as UploadedStudyNoteItem[]).filter(
          (it) => !it.builtIn && Boolean(it.fileUrl || it.pdfUrl)
        );
        setItems(list);
        autoCachePdfList(
          list
            .filter((it) => getFileExtension(it) === 'pdf' && (it.fileUrl || it.pdfUrl))
            .map((it) => ({
              pdfUrl: it.fileUrl || it.pdfUrl || '',
              pdfSizeBytes: it.fileSizeBytes || it.pdfSizeBytes || 0,
            })),
          (updated) => setOfflineUrls(updated)
        ).catch(() => undefined);
      }
    } catch {
      // keep existing items if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudyNotes();
  }, [loadStudyNotes]);

  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      if (it.subject) set.add(it.subject);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return items.filter((it) => {
      if (classFilter !== 'all' && it.classLevel.toLowerCase() !== classFilter.toLowerCase()) {
        return false;
      }
      if (subjectFilter !== 'all' && it.subject.toLowerCase() !== subjectFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.subject.toLowerCase().includes(q) ||
        it.chapter.toLowerCase().includes(q) ||
        it.classLevel.toLowerCase().includes(q) ||
        (it.originalFileName || '').toLowerCase().includes(q)
      );
    });
  }, [items, classFilter, subjectFilter, searchText]);

  const handleFilePick = (file: File | null) => {
    setUploadError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!ACCEPTED_EXT_RE.test(file.name)) {
      setUploadError('केवल PDF, DOC, DOCX, JPG, PNG या WEBP फ़ाइल अपलोड करें।');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setUploadError('फ़ाइल का आकार 25 MB से कम होना चाहिए।');
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(ACCEPTED_EXT_RE, '').replace(/[_-]+/g, ' ').trim());
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setUploadError('सिर्फ़ डेवलपर/एडमिन ही स्टडी नोट्स अपलोड कर सकते हैं।');
      return;
    }
    if (!selectedFile) {
      setUploadError('कृपया कोई फ़ाइल (PDF / DOC / DOCX / Image) चुनें या Drag & Drop करें।');
      return;
    }
    if (!title.trim()) {
      setUploadError('कृपया नोट्स का टाइटल लिखें।');
      return;
    }

    setUploading(true);
    setUploadError(null);
    try {
      const authHeaders = await getAuthHeaders();
      const meta = {
        originalFileName: selectedFile.name,
        title: title.trim(),
        classLevel,
        subject: subject.trim() || 'General',
        chapter: chapter.trim() || title.trim(),
      };
      const res = await fetch('/api/study-notes/upload', {
        method: 'POST',
        headers: {
          'Content-Type': selectedFile.type || 'application/octet-stream',
          'X-Note-Meta': encodeBase64Utf8(meta),
          ...authHeaders,
        },
        body: selectedFile,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.item) {
        setUploadError(data?.error || 'अपलोड असफल रहा। कृपया दोबारा कोशिश करें।');
        return;
      }
      const created = data.item as UploadedStudyNoteItem;
      setItems((prev) => [created, ...prev]);
      const createdUrl = created.fileUrl || created.pdfUrl;
      if (createdUrl && getFileExtension(created) === 'pdf') {
        saveOfflinePdf(createdUrl, selectedFile)
          .then((ok) => {
            if (ok) setOfflineUrls(getOfflinePdfUrlSet());
          })
          .catch(() => undefined);
      }
      setShowUploadModal(false);
      setTitle('');
      setChapter('');
      setSelectedFile(null);
      setNotice('स्टडी नोट्स सफलतापूर्वक अपलोड हो गए!');
      window.setTimeout(() => setNotice(null), 3500);
    } catch {
      setUploadError('नेटवर्क त्रुटि। कृपया इंटरनेट जांचें और फिर से कोशिश करें।');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = (item: UploadedStudyNoteItem) => {
    if (!isAdmin) return;
    setActionError(null);
    setDeleteTarget(item);
  };

  const confirmDeleteNote = async () => {
    if (!isAdmin || !deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/study-notes/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setActionError(data?.error || 'स्टडी नोट्स हटाए नहीं जा सके।');
        return;
      }
      setItems((prev) => prev.filter((x) => x.id !== deleteTarget.id));
      if (previewItem?.id === deleteTarget.id) setPreviewItem(null);
      setDeleteTarget(null);
      setNotice('स्टडी नोट्स हटा दिए गए।');
      window.setTimeout(() => setNotice(null), 3000);
    } catch {
      setActionError('नेटवर्क त्रुटि। कृपया दोबारा प्रयास करें।');
    } finally {
      setDeleting(false);
    }
  };

  const canDeleteItem = () => isAdmin;

  return (
    <section className="rounded-2xl border border-indigo-200/80 dark:border-indigo-500/30 bg-white dark:bg-[#141b2d] p-4 sm:p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>Study Notes Library (PDF / DOC / Image)</span>
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {isAdmin
              ? 'कक्षा 1–12 के नोट्स अपलोड करें, फ़िल्टर करें, देखें और डाउनलोड करें।'
              : 'कक्षा 1–12 के स्टडी नोट्स फ़िल्टर करें, देखें और डाउनलोड करें।'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              setShowUploadModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs sm:text-sm font-bold shadow-md transition active:scale-95"
          >
            <Upload size={16} />
            Upload Notes
          </button>
        )}
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/50 text-emerald-700 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {actionError && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700/50 text-rose-700 dark:text-rose-200 text-xs font-bold flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} aria-label="Close error">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Search + Class & Subject Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="टाइटल, विषय या चैप्टर खोजें..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-slate-900/70 border border-gray-200 dark:border-slate-700 text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-gray-50 dark:bg-slate-900/70 border border-gray-200 dark:border-slate-700 text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="all">सभी कक्षाएँ (Class 1–12)</option>
          {CLASS_OPTIONS.map((cls) => (
            <option key={cls} value={cls}>
              {cls}
            </option>
          ))}
        </select>
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-gray-50 dark:bg-slate-900/70 border border-gray-200 dark:border-slate-700 text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="all">सभी विषय (All Subjects)</option>
          {availableSubjects.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
        </select>
      </div>

      {/* Uploaded Study Notes List / Cards */}
      {loading ? (
        <div className="py-8 flex items-center justify-center gap-2 text-xs text-gray-400">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
          Loading uploaded Study Notes...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 dark:border-slate-700 py-8 px-4 text-center space-y-2">
          <FileText className="w-8 h-8 mx-auto text-indigo-400/70" />
          <p className="text-sm font-bold text-gray-700 dark:text-slate-200">
            अभी कोई अपलोड किए गए स्टडी नोट्स नहीं मिले
          </p>
          <p className="text-xs text-gray-500 dark:text-slate-400">
            {isAdmin
              ? 'ऊपर "Upload Notes" बटन दबाकर PDF, DOC, DOCX या इमेज नोट्स जोड़ें।'
              : 'जल्द ही कक्षा-वार स्टडी नोट्स यहाँ उपलब्ध होंगे।'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredItems.map((item) => {
            const ext = getFileExtension(item);
            const url = item.fileUrl || item.pdfUrl || '';
            const isImg = ['png', 'jpg', 'jpeg', 'webp'].includes(ext);
            const isOffline = offlineUrls.has(url);
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-gray-200 dark:border-slate-700/80 bg-gray-50/70 dark:bg-slate-900/60 p-4 flex flex-col gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                    {isImg ? <FileImage size={20} /> : <FileText size={20} />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                        {item.classLevel}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-700 dark:text-purple-300 text-[10px] font-bold">
                        {item.subject}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-extrabold uppercase">
                        {ext}
                      </span>
                      {isOffline && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          Offline Ready
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-gray-900 dark:text-white leading-snug">
                      {item.title}
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-slate-400 truncate">
                      {item.chapter}
                      {item.fileSizeBytes || item.pdfSizeBytes
                        ? ` · ${formatBytes(item.fileSizeBytes || item.pdfSizeBytes)}`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-200/80 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                  >
                    <Eye size={13} />
                    View
                  </button>
                  <a
                    href={`${url}?download=1`}
                    download={item.originalFileName || item.pdfOriginalName || `${item.title}.${ext}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold"
                  >
                    <Download size={13} />
                    Download
                  </a>
                  {canDeleteItem() && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="ml-auto p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300"
                      aria-label="Delete study note"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Modal (Developer/Admin Only) */}
      {isAdmin && showUploadModal && (
        <div className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUploadSubmit}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111827] border border-gray-200 dark:border-slate-700 p-5 sm:p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
                  Upload Study Notes
                </h3>
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  PDF, DOC, DOCX, JPG, PNG या WEBP (अधिकतम 25 MB)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-500"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Drag & Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFilePick(e.dataTransfer.files?.[0] || null);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-5 text-center cursor-pointer transition ${
                isDragging
                  ? 'border-indigo-500 bg-indigo-500/10'
                  : 'border-gray-300 dark:border-slate-600 hover:border-indigo-400 bg-gray-50 dark:bg-slate-900/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*"
                className="hidden"
                onChange={(e) => {
                  handleFilePick(e.target.files?.[0] || null);
                  e.target.value = '';
                }}
              />
              <UploadCloud className="w-8 h-8 mx-auto text-indigo-500 mb-2" />
              {selectedFile ? (
                <div className="space-y-0.5">
                  <p className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 truncate">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {formatBytes(selectedFile.size)} · बदलने के लिए क्लिक करें
                  </p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  <p className="text-xs sm:text-sm font-bold text-gray-700 dark:text-slate-200">
                    फ़ाइल यहाँ Drag &amp; Drop करें या Browse करें
                  </p>
                  <p className="text-[11px] text-gray-400">PDF, DOC, DOCX, JPG, PNG, WEBP</p>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-600 dark:text-slate-300 mb-1">
                  नोट्स का टाइटल (Title) *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="उदा. Electrostatics Revision Notes"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-slate-300 mb-1">
                    कक्षा (Class 1–12) *
                  </label>
                  <select
                    value={classLevel}
                    onChange={(e) => setClassLevel(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {CLASS_OPTIONS.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-slate-300 mb-1">
                    विषय (Subject) *
                  </label>
                  <input
                    type="text"
                    list="study-notes-subjects"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Physics, Maths, Hindi..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <datalist id="study-notes-subjects">
                    {SUBJECT_SUGGESTIONS.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 dark:text-slate-300 mb-1">
                  चैप्टर / टॉपिक का नाम (Chapter / Topic)
                </label>
                <input
                  type="text"
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                  placeholder="उदा. Chapter 2: Laws of Motion"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {uploadError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700/50 text-xs font-semibold text-rose-600 dark:text-rose-300">
                {uploadError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-slate-800 text-xs font-bold text-gray-700 dark:text-slate-200"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold disabled:opacity-60"
              >
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                {uploading ? 'अपलोड हो रहा...' : 'Upload Notes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl h-[85vh] rounded-2xl bg-[#0e1729] border border-slate-700 flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 text-white">
              <div className="min-w-0">
                <h4 className="text-sm font-bold truncate">{previewItem.title}</h4>
                <p className="text-[11px] text-slate-400 truncate">
                  {previewItem.classLevel} · {previewItem.subject} · {previewItem.chapter}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`${previewItem.fileUrl || previewItem.pdfUrl || ''}?download=1`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  <Download size={13} />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                  aria-label="Close preview"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-950 flex items-center justify-center overflow-auto p-2">
              {(() => {
                const ext = getFileExtension(previewItem);
                const url = previewItem.fileUrl || previewItem.pdfUrl || '';
                if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
                  return (
                    <img
                      src={url}
                      alt={previewItem.title}
                      className="max-w-full max-h-full object-contain rounded-lg"
                    />
                  );
                }
                if (ext === 'pdf') {
                  return (
                    <iframe
                      src={url}
                      title={previewItem.title}
                      className="w-full h-full rounded-lg bg-white"
                    />
                  );
                }
                return (
                  <div className="text-center text-slate-300 space-y-3 p-6">
                    <FileText className="w-12 h-12 mx-auto text-indigo-400" />
                    <p className="text-sm font-bold">
                      {previewItem.originalFileName || previewItem.title}
                    </p>
                    <p className="text-xs text-slate-400">
                      यह Word दस्तावेज़ ({ext.toUpperCase()}) है। इसे देखने के लिए डाउनलोड करें।
                    </p>
                    <a
                      href={`${url}?download=1`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                    >
                      <Download size={14} />
                      Download {ext.toUpperCase()}
                    </a>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Admin Delete Confirmation Modal */}
      {isAdmin && deleteTarget && (
        <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0e1729] border border-rose-500/45 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-500 dark:text-rose-300 flex items-center justify-center shrink-0">
                <Trash2 size={18} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  स्टडी नोट्स हटाएँ?
                </h3>
                <p className="text-xs text-gray-600 dark:text-slate-300 mt-1 break-words">
                  क्या आप &quot;{deleteTarget.title}&quot; को स्थायी रूप से हटाना चाहते हैं?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-800 dark:text-slate-200 text-xs font-semibold disabled:opacity-50"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDeleteNote}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-60"
              >
                {deleting && <Loader2 size={13} className="animate-spin" />}
                हाँ, हटाएँ
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
