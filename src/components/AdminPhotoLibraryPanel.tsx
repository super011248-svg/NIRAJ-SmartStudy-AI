import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  Search,
  Shuffle,
  Trash2,
  Upload,
  Users,
  Sparkles,
  AlertCircle,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import { useAdminAuth } from '../lib/AdminAuthContext';

export type PhotoCategory =
  | 'developer'
  | 'family_group'
  | 'father'
  | 'mother'
  | 'elder_brother'
  | 'friend'
  | 'sister'
  | 'study_diagram'
  | 'other';

interface PhotoItem {
  id: string;
  name: string;
  category: PhotoCategory;
  keywords: string[];
  description: string;
  imageUrl: string;
  builtIn: boolean;
  createdAt: string;
}

const CATEGORY_OPTIONS: Array<{ id: PhotoCategory; label: string; hint: string }> = [
  {
    id: 'developer',
    label: 'Developer / Founder (Niraj Kumar Kannaujiya)',
    hint: 'Rotates randomly whenever anyone asks for Founder/Developer photo',
  },
  {
    id: 'family_group',
    label: 'Family Photo (परिवार की फोटो)',
    hint: 'Shown when someone asks for Family / Parivar photo',
  },
  {
    id: 'father',
    label: 'Father (पिताजी / Papa)',
    hint: 'Shown when someone asks about Father / Papa / Pitaji',
  },
  {
    id: 'mother',
    label: 'Mother (माताजी / Mummy)',
    hint: 'Shown when someone asks about Mother / Mummy / Mataji',
  },
  {
    id: 'elder_brother',
    label: 'Elder Brother (बड़े भाई)',
    hint: 'Shown when someone asks about Elder Brother / Bade Bhai',
  },
  {
    id: 'friend',
    label: 'Friend Photo (दोस्त / मित्र)',
    hint: 'Shown when someone asks about Friend / Dost / Mitra',
  },
  {
    id: 'sister',
    label: 'Sister (बहन / Didi)',
    hint: 'Shown when someone asks about Sister / Behen / Didi',
  },
  {
    id: 'study_diagram',
    label: 'Study Diagram / Figure (पढ़ाई का चित्र / डायग्राम)',
    hint: 'Upload science, math, geography, or biology diagrams — AI shows them when matched by name/keywords!',
  },
  {
    id: 'other',
    label: 'Other / Extra Photo (Taj Mahal, India Gate, Person, Place...)',
    hint: 'Matched by Name, Keywords & Info whenever anyone asks about it!',
  },
];

const CATEGORY_BADGE_MAP: Record<PhotoCategory, string> = {
  developer: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  family_group: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  father: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  mother: 'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300',
  elder_brother: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  friend: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
  sister: 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
  study_diagram: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
  other: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
};

const CATEGORY_SHORT: Record<PhotoCategory, string> = {
  developer: 'Developer',
  family_group: 'Family',
  father: 'Father',
  mother: 'Mother',
  elder_brother: 'Elder Brother',
  friend: 'Friend (दोस्त)',
  sister: 'Sister',
  study_diagram: 'Diagram',
  other: 'Extra / Other',
};

function fileToPhotoDataUrl(file: File): Promise<string> {
  const allowed = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  if (!allowed.has(file.type.toLowerCase())) {
    return Promise.reject(new Error('Only JPG, PNG, or WebP photos are allowed.'));
  }
  if (file.size > 8 * 1024 * 1024) {
    return Promise.reject(new Error('Photo size must be 8 MB or less.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export const AdminPhotoLibraryPanel: React.FC = () => {
  const { session } = useAdminAuth();
  const adminToken = session?.token || null;

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState<'all' | PhotoCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Upload form
  const [category, setCategory] = useState<PhotoCategory>('other');
  const [name, setName] = useState('');
  const [keywords, setKeywords] = useState('');
  const [description, setDescription] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [hiddenBuiltInCount, setHiddenBuiltInCount] = useState(0);
  const [restoringBuiltIns, setRestoringBuiltIns] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishState, setPublishState] = useState<{
    version: number;
    publishedAt: string | null;
    publishedBy: string | null;
    visibleCount: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Quick random test preview
  const [testResult, setTestResult] = useState<{ photo: PhotoItem; poolSize: number } | null>(null);
  const [testing, setTesting] = useState(false);

  const flash = useCallback((type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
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

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/photo-library', { cache: 'no-store' });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Could not load Photo Library.');
      }
      setPhotos(Array.isArray(data.photos) ? data.photos : []);
      setHiddenBuiltInCount(Number(data.hiddenBuiltInCount || 0));
      if (data.publishState && typeof data.publishState === 'object') {
        setPublishState(data.publishState);
      }
    } catch (err: any) {
      flash('err', err?.message || 'Failed to fetch photos.');
    } finally {
      setLoading(false);
    }
  }, [flash]);

  useEffect(() => {
    void loadPhotos();
  }, [loadPhotos]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToPhotoDataUrl(file);
      setPreviewDataUrl(dataUrl);
    } catch (err: any) {
      flash('err', err?.message || 'Invalid image file.');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      flash('err', 'Please enter a name or title (e.g., Taj Mahal, Father, India Gate).');
      return;
    }
    if (!previewDataUrl) {
      flash('err', 'Please select a photo to upload.');
      return;
    }
    setUploading(true);
    try {
      const headers = await buildHeaders();
      const resp = await fetch('/api/photo-library', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: name.trim(),
          category,
          keywords: keywords.trim(),
          description: description.trim(),
          imageData: previewDataUrl,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Failed to save photo.');
      }
      setName('');
      setKeywords('');
      setDescription('');
      setPreviewDataUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      flash('ok', `"${data.photo.name}" saved permanently! AI will now show it automatically.`);
      if (Array.isArray(data.photos)) {
        setPhotos(data.photos);
      } else {
        await loadPhotos();
      }
      if (typeof data.hiddenBuiltInCount === 'number') {
        setHiddenBuiltInCount(data.hiddenBuiltInCount);
      }
    } catch (err: any) {
      flash('err', err?.message || 'Photo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (photo: PhotoItem) => {
    setDeletingId(photo.id);
    setConfirmDeleteId(null);
    try {
      const headers = await buildHeaders();
      const resp = await fetch(`/api/photo-library/${encodeURIComponent(photo.id)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Could not delete photo.');
      }
      if (testResult?.photo?.id === photo.id) {
        setTestResult(null);
      }
      flash('ok', `Permanently deleted "${photo.name}" & published live for all users.`);
      if (Array.isArray(data.photos)) {
        setPhotos(data.photos);
      } else {
        await loadPhotos();
      }
      if (typeof data.hiddenBuiltInCount === 'number') {
        setHiddenBuiltInCount(data.hiddenBuiltInCount);
      }
      if (data.publishState && typeof data.publishState === 'object') {
        setPublishState(data.publishState);
      }
    } catch (err: any) {
      flash('err', err?.message || 'Failed to delete photo.');
    } finally {
      setDeletingId(null);
    }
  };

  const handlePublishLive = async () => {
    setPublishing(true);
    try {
      const headers = await buildHeaders();
      const resp = await fetch('/api/photo-library/publish', {
        method: 'POST',
        headers,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Could not publish changes.');
      }
      if (Array.isArray(data.photos)) setPhotos(data.photos);
      if (typeof data.hiddenBuiltInCount === 'number') setHiddenBuiltInCount(data.hiddenBuiltInCount);
      if (data.publishState && typeof data.publishState === 'object') setPublishState(data.publishState);
      flash(
        'ok',
        `Published live (v${data.publishState?.version || 1})! All photo additions and deletions are active for every user.`
      );
    } catch (err: any) {
      flash('err', err?.message || 'Failed to publish Photo Library changes.');
    } finally {
      setPublishing(false);
    }
  };

  const handleRestoreBuiltIns = async () => {
    setRestoringBuiltIns(true);
    try {
      const headers = await buildHeaders();
      const resp = await fetch('/api/photo-library/restore-builtins', {
        method: 'POST',
        headers,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Could not restore official photos.');
      }
      flash('ok', `Restored ${data.restoredCount || 0} official Founder photo(s).`);
      if (Array.isArray(data.photos)) {
        setPhotos(data.photos);
      } else {
        await loadPhotos();
      }
      if (typeof data.hiddenBuiltInCount === 'number') {
        setHiddenBuiltInCount(data.hiddenBuiltInCount);
      }
    } catch (err: any) {
      flash('err', err?.message || 'Failed to restore official photos.');
    } finally {
      setRestoringBuiltIns(false);
    }
  };

  const handleTestFounderRotation = async () => {
    setTesting(true);
    try {
      const avoid = testResult?.photo?.id || '';
      const resp = await fetch(
        `/api/photo-library/match?q=founder${avoid ? `&avoid=${encodeURIComponent(avoid)}` : ''}`,
        { cache: 'no-store' }
      );
      const data = await resp.json();
      if (data?.matched && data?.photo) {
        setTestResult({ photo: data.photo, poolSize: data.poolSize || 1 });
      }
    } catch {
      flash('err', 'Could not test random rotation.');
    } finally {
      setTesting(false);
    }
  };

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: photos.length };
    for (const p of photos) {
      map[p.category] = (map[p.category] || 0) + 1;
    }
    return map;
  }, [photos]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return photos.filter((p) => {
      if (filterCat !== 'all' && p.category !== filterCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [photos, filterCat, searchQuery]);

  const selectedCatMeta = CATEGORY_OPTIONS.find((c) => c.id === category);

  return (
    <div className="space-y-5">
      {/* Status Toast */}
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs font-bold ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Hero Info Strip + Random Founder Preview */}
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
            <Camera size={14} />
            Live AI Photo Library
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            Developer, Family, Friends, Study Diagrams &amp; Extra Photos
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
            Real photos of Founder Niraj Kumar Kannaujiya rotate across Smart Board, Study Diagrams &amp; AI. Add Family photos (Father, Mother, Elder Brother, Sister), Friend (दोस्त) photos, Study Diagrams (पढ़ाई का चित्र), or Extra photos (Taj Mahal, India Gate, etc.) below!
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handlePublishLive()}
              disabled={publishing}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 disabled:opacity-60"
            >
              {publishing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              Publish Live for All Users
            </button>
            <button
              type="button"
              onClick={() => void handleTestFounderRotation()}
              disabled={testing}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 disabled:opacity-60"
            >
              {testing ? <Loader2 size={14} className="animate-spin" /> : <Shuffle size={14} />}
              Test Random Founder Photo
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {publishState?.publishedAt
              ? `Developer-only • Live v${publishState.version} · Synced ${new Date(publishState.publishedAt).toLocaleString('en-IN')}`
              : 'Developer-only • Changes save permanently & sync to all users'}
          </p>
        </div>
      </div>

      {testResult && (
        <div className="bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
          <img
            src={testResult.photo.imageUrl}
            alt={testResult.photo.name}
            className="w-24 h-24 rounded-xl object-cover border border-indigo-200 dark:border-indigo-700 shrink-0"
          />
          <div className="flex-1 min-w-0 space-y-1 text-center sm:text-left">
            <p className="text-xs font-extrabold text-indigo-900 dark:text-indigo-200 flex items-center justify-center sm:justify-start gap-1.5">
              <Sparkles size={13} />
              Random Pick ({testResult.poolSize} real photos in pool): {testResult.photo.name}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
              {testResult.photo.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTestResult(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Add New Photo Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ImagePlus size={16} className="text-indigo-600 dark:text-indigo-400" />
              Add Photo (Family, Friend, Study Diagram, Developer or Extra Place)
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Select a category, enter name + info/description, and upload a JPG, PNG, or WebP photo or study diagram (max 8 MB).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Select Category (किसकी तस्वीर है?)
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PhotoCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold text-slate-900 dark:text-white"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            {selectedCatMeta && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{selectedCatMeta.hint}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Name / Title (नाम या जगह का नाम)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                category === 'study_diagram'
                  ? 'e.g., Human Heart Diagram, Ohm Law Circuit, Plant Cell...'
                  : category === 'friend'
                    ? 'e.g., Friend — Rahul / Best Friend Name...'
                    : category === 'other'
                      ? 'e.g., Taj Mahal, India Gate, Historical Place...'
                      : category === 'father'
                        ? 'e.g., Father — Shri ...'
                        : 'Enter full name or title'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Search Keywords (optional, comma-separated)
          </label>
          <input
            type="text"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder={
              category === 'study_diagram'
                ? 'e.g., human heart, हृदय, diagram, biology, चित्र'
                : category === 'friend'
                  ? 'e.g., friend, dost, दोस्त, mitra, मित्र'
                  : 'e.g., taj mahal, ताजमहल, agra, monument OR papa, father, पिताजी'
            }
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs text-slate-900 dark:text-white"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Info / Description (जानकारी — जब कोई इस बारे में पूछेगा तो AI यही बताएगा)
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Write details about this person, family member, or place (in Hindi or English)..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs text-slate-900 dark:text-white resize-y"
          />
        </div>

        {/* File Picker & Preview */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#101319]">
          <div className="flex items-center gap-4">
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="Preview"
                className="w-20 h-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded-xl bg-slate-200/70 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                <Users size={24} />
              </div>
            )}
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {previewDataUrl ? 'Photo ready to save!' : 'Choose Photo (JPG / PNG / WebP)'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Saved permanently on the server and instantly available to AI &amp; Smart Board.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#161922] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Upload size={13} />
              {previewDataUrl ? 'Change Photo' : 'Select Photo'}
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60"
            >
              {uploading ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />}
              {uploading ? 'Saving...' : 'Save Photo Permanently'}
            </button>
          </div>
        </div>
      </form>

      {/* Gallery Filter Bar */}
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search photos by name, keyword, or info..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {hiddenBuiltInCount > 0 && (
              <button
                type="button"
                disabled={restoringBuiltIns}
                onClick={() => void handleRestoreBuiltIns()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-950/70 disabled:opacity-60"
              >
                {restoringBuiltIns ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <RefreshCw size={13} />
                )}
                Restore Removed Official ({hiddenBuiltInCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadPhotos()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCw size={13} />
              Refresh ({photos.length})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', ...CATEGORY_OPTIONS.map((c) => c.id)] as Array<'all' | PhotoCategory>).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                filterCat === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat === 'all' ? `All (${counts.all || 0})` : `${CATEGORY_SHORT[cat]} (${counts[cat] || 0})`}
            </button>
          ))}
        </div>
      </div>

      {/* Photo Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-500 gap-2 text-xs font-semibold">
          <Loader2 size={16} className="animate-spin" />
          Loading Photo Library...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          No photos match this filter yet. Upload your first photo using the form above!
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((photo) => (
            <div
              key={photo.id}
              className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-slate-100 dark:bg-[#101319] overflow-hidden">
                <img
                  src={photo.imageUrl}
                  alt={photo.name}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                <span
                  className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    CATEGORY_BADGE_MAP[photo.category]
                  }`}
                >
                  {CATEGORY_SHORT[photo.category]}
                </span>
                {photo.builtIn && (
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-bold">
                    Official
                  </span>
                )}
              </div>

              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-1">
                    {photo.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                    {photo.description || 'No description added.'}
                  </p>
                  {photo.keywords.length > 0 && (
                    <p className="text-[10px] text-indigo-600 dark:text-indigo-400 line-clamp-1">
                      Tags: {photo.keywords.join(', ')}
                    </p>
                  )}
                </div>

                {confirmDeleteId === photo.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deletingId === photo.id}
                      onClick={() => void handleDelete(photo)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold disabled:opacity-50"
                    >
                      {deletingId === photo.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Trash2 size={12} />
                      )}
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={deletingId === photo.id}
                    onClick={() => setConfirmDeleteId(photo.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-bold disabled:opacity-50"
                  >
                    {deletingId === photo.id ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Trash2 size={12} />
                    )}
                    Delete Photo
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
