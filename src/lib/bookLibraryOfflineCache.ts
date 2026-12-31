/**
 * Universal Offline persistence layer for NIRAJ SmartStudy AI Book Library & Quotes.
 *
 * Uses:
 * - localStorage for lightweight JSON metadata (catalog counts, book lists,
 *   full saved book registry, study assets/mind maps, More Books categories, Quotes).
 *   Never cleared on logout so users always keep their offline library catalog.
 * - Cache API (with IndexedDB fallback) for actual PDF binaries, the PDF.js worker,
 *   and permanent library/class icon image assets so users can browse icons,
 *   read saved PDFs, and inspect Mind Maps/Diagrams completely offline.
 */

const CACHE_NAME = 'niraj-book-library-pdfs-v1';
const ASSETS_CACHE_NAME = 'niraj-book-library-assets-v1';
const IDB_NAME = 'niraj_book_library_offline_db';
const IDB_STORE = 'pdfs';

const LS_COUNTS_PREFIX = 'niraj_lib_offline_counts_';
const LS_BOOKS_PREFIX = 'niraj_lib_offline_books_';
const LS_QUOTES_KEY = 'niraj_lib_offline_quotes_v1';
const LS_MORE_CATS_KEY = 'niraj_lib_offline_more_cats_v1';
const LS_OFFLINE_URLS_KEY = 'niraj_lib_offline_pdf_urls_v1';
const LS_OFFLINE_BOOKS_META_KEY = 'niraj_lib_offline_books_meta_v1';
const LS_STUDY_ASSETS_PREFIX = 'niraj_lib_offline_study_assets_v1_';
const LS_LAST_SYNC_KEY = 'niraj_lib_offline_last_sync_v1';

export interface OfflineBookMetaLike {
  id: string;
  bookNumber: string;
  classId: string;
  medium: 'hindi' | 'english' | 'both' | string;
  stream?: string;
  category?: string;
  subjectKey: string;
  title: string;
  titleHi: string;
  topic: string;
  topicHi: string;
  description?: string;
  isAllBookPdf?: boolean;
  order?: number;
  pdfFileName: string;
  pdfUrl: string;
  cloudPdfUrl?: string;
  cloudStoragePath?: string;
  cloudBackedUp?: boolean;
  localFileMissing?: boolean;
  fileMissing?: boolean;
  pdfOriginalName?: string;
  pdfSizeBytes: number;
  pageCount: number;
  mcqCount: number;
  aiIndexed?: boolean;
  aiSummary?: string;
  hasMindMap?: boolean;
  diagramCount?: number;
  autoGenStatus?: string;
  subBook?: string;
  part?: number | string;
  chapterNumber?: number;
  author?: string;
  section?: string;
  moreCategory?: string;
  published?: boolean;
  createdAt?: string;
  updatedAt?: string;
  savedAt?: number;
}

export interface OfflineSyncProgress {
  status: 'idle' | 'syncing' | 'done' | 'offline' | 'error';
  totalBooks: number;
  cachedBooks: number;
  totalAssets: number;
  cachedAssets: number;
  lastSyncedAt: number | null;
  currentBookTitle?: string;
}

function normalizePdfUrl(pdfUrl: string): string {
  const raw = String(pdfUrl || '').trim();
  if (!raw) return '';
  try {
    if (typeof window !== 'undefined') {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.origin === window.location.origin) {
        return parsed.pathname + parsed.search;
      }
      return parsed.href;
    }
  } catch {
    // ignore
  }
  return raw;
}

function normalizeAssetKey(assetUrl: string): string {
  const raw = String(assetUrl || '').trim();
  if (!raw || raw.startsWith('data:') || raw.startsWith('blob:')) return '';
  try {
    if (typeof window !== 'undefined') {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.origin === window.location.origin) {
        return parsed.pathname + parsed.search;
      }
      return parsed.href;
    }
  } catch {
    // ignore
  }
  return raw;
}

function safeJsonGet<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeJsonSet(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota full or unavailable; fail silently.
  }
}

// --- Metadata Cache Helpers ---

export function saveOfflineCounts(medium: string, counts: Record<string, unknown>): void {
  safeJsonSet(`${LS_COUNTS_PREFIX}${medium || 'all'}`, {
    updatedAt: Date.now(),
    data: counts,
  });
}

export function getOfflineCounts<T = Record<string, unknown>>(medium: string): T | null {
  const entry = safeJsonGet<{ updatedAt: number; data: T } | null>(
    `${LS_COUNTS_PREFIX}${medium || 'all'}`,
    null
  );
  return entry?.data ?? null;
}

export function saveOfflineBookList<T>(cacheKey: string, items: T[]): void {
  safeJsonSet(`${LS_BOOKS_PREFIX}${cacheKey}`, {
    updatedAt: Date.now(),
    items,
  });
}

export function getOfflineBookList<T>(cacheKey: string): T[] | null {
  const entry = safeJsonGet<{ updatedAt: number; items: T[] } | null>(
    `${LS_BOOKS_PREFIX}${cacheKey}`,
    null
  );
  return Array.isArray(entry?.items) ? entry.items : null;
}

export function saveOfflineQuotes<T>(quotes: T[]): void {
  safeJsonSet(LS_QUOTES_KEY, { updatedAt: Date.now(), quotes });
}

export function getOfflineQuotes<T>(): T[] | null {
  const entry = safeJsonGet<{ updatedAt: number; quotes: T[] } | null>(LS_QUOTES_KEY, null);
  return Array.isArray(entry?.quotes) ? entry.quotes : null;
}

export function saveOfflineMoreCategories<T>(categories: T[]): void {
  safeJsonSet(LS_MORE_CATS_KEY, { updatedAt: Date.now(), categories });
}

export function getOfflineMoreCategories<T>(): T[] | null {
  const entry = safeJsonGet<{ updatedAt: number; categories: T[] } | null>(
    LS_MORE_CATS_KEY,
    null
  );
  return Array.isArray(entry?.categories) ? entry.categories : null;
}

// --- Offline Study Assets (Mind Map, Diagrams, Summary) Cache ---

export function saveOfflineStudyAssets(bookId: string, assets: unknown): void {
  const cleanId = String(bookId || '').trim();
  if (!cleanId || !assets) return;
  safeJsonSet(`${LS_STUDY_ASSETS_PREFIX}${cleanId}`, {
    updatedAt: Date.now(),
    assets,
  });
}

export function getOfflineStudyAssets<T = unknown>(bookId: string): T | null {
  const cleanId = String(bookId || '').trim();
  if (!cleanId) return null;
  const entry = safeJsonGet<{ updatedAt: number; assets: T } | null>(
    `${LS_STUDY_ASSETS_PREFIX}${cleanId}`,
    null
  );
  return entry?.assets ?? null;
}

// --- Full Offline Books Metadata Registry ---

function readOfflineBooksMetaMap(): Record<string, OfflineBookMetaLike> {
  const raw = safeJsonGet<Record<string, OfflineBookMetaLike>>(LS_OFFLINE_BOOKS_META_KEY, {});
  return raw && typeof raw === 'object' ? raw : {};
}

function writeOfflineBooksMetaMap(map: Record<string, OfflineBookMetaLike>): void {
  safeJsonSet(LS_OFFLINE_BOOKS_META_KEY, map);
}

export function saveOfflineBook(meta: OfflineBookMetaLike): void {
  if (!meta?.id || !meta?.pdfUrl) return;
  const map = readOfflineBooksMetaMap();
  map[meta.id] = {
    ...map[meta.id],
    ...meta,
    savedAt: Date.now(),
  };
  writeOfflineBooksMetaMap(map);
}

export function saveManyOfflineBooks(metas: OfflineBookMetaLike[]): void {
  if (!Array.isArray(metas) || metas.length === 0) return;
  const map = readOfflineBooksMetaMap();
  const now = Date.now();
  for (const meta of metas) {
    if (!meta?.id || !meta?.pdfUrl) continue;
    map[meta.id] = {
      ...map[meta.id],
      ...meta,
      savedAt: map[meta.id]?.savedAt || now,
    };
  }
  writeOfflineBooksMetaMap(map);
}

export function getSavedOfflineBooks(): OfflineBookMetaLike[] {
  const map = readOfflineBooksMetaMap();
  return Object.values(map)
    .filter((b) => Boolean(b && b.id && b.pdfUrl))
    .sort((a, b) => {
      const ca = Number.parseInt(String(a.classId || '99'), 10) || 99;
      const cb = Number.parseInt(String(b.classId || '99'), 10) || 99;
      if (ca !== cb) return cb - ca;
      const oa = Number(a.order ?? 999);
      const ob = Number(b.order ?? 999);
      if (oa !== ob) return oa - ob;
      return String(a.bookNumber || '').localeCompare(String(b.bookNumber || ''));
    });
}

export function getSavedOfflineStorageStats(): {
  bookCount: number;
  pdfCount: number;
  totalBytes: number;
} {
  const books = getSavedOfflineBooks();
  const cachedUrls = getOfflinePdfUrlSet();
  let pdfCount = 0;
  let totalBytes = 0;
  for (const b of books) {
    const key = normalizePdfUrl(b.pdfUrl);
    if (key && cachedUrls.has(key)) {
      pdfCount += 1;
      totalBytes += Math.max(0, Number(b.pdfSizeBytes || 0));
    }
  }
  return {
    bookCount: books.length,
    pdfCount: Math.max(pdfCount, cachedUrls.size),
    totalBytes,
  };
}

// --- Offline URL Registry (fast synchronous lookup for UI badges) ---

function readOfflineUrlRegistry(): string[] {
  const list = safeJsonGet<string[]>(LS_OFFLINE_URLS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function writeOfflineUrlRegistry(urls: string[]): void {
  safeJsonSet(LS_OFFLINE_URLS_KEY, Array.from(new Set(urls.filter(Boolean))));
}

export function getOfflinePdfUrlSet(): Set<string> {
  return new Set(readOfflineUrlRegistry());
}

// --- IndexedDB Fallback for environments without Cache API ---

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutBlob(key: string, blob: Blob): Promise<boolean> {
  const db = await openIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbGetBlob(key: string): Promise<Blob | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbDeleteBlob(key: string): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// --- Permanent Offline UI Icon / Image & PDF Worker Asset Cache ---

const assetBlobUrlMemory = new Map<string, string>();
let cachedPdfWorkerBlobUrl: string | null = null;

function rememberAssetBlobUrl(key: string, blob: Blob, forcedMime?: string): string {
  const existing = assetBlobUrlMemory.get(key);
  if (existing) return existing;
  const typedBlob = forcedMime && blob.type !== forcedMime ? new Blob([blob], { type: forcedMime }) : blob;
  const objUrl = URL.createObjectURL(typedBlob);
  assetBlobUrlMemory.set(key, objUrl);
  return objUrl;
}

export function getCachedAssetBlobUrlSync(src: string): string | null {
  const key = normalizeAssetKey(src);
  if (!key) return null;
  return assetBlobUrlMemory.get(key) || null;
}

async function putBinaryAsset(key: string, blob: Blob, contentType: string): Promise<boolean> {
  let saved = false;
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(ASSETS_CACHE_NAME);
      const response = new Response(blob, {
        status: 200,
        headers: {
          'Content-Type': contentType || blob.type || 'application/octet-stream',
          'X-Niraj-Asset-Cached': String(Date.now()),
        },
      });
      await cache.put(key, response);
      saved = true;
    } catch {
      saved = false;
    }
  }
  const idbOk = await idbPutBlob(`asset:${key}`, blob);
  return saved || idbOk;
}

async function getBinaryAsset(key: string): Promise<Blob | null> {
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(ASSETS_CACHE_NAME);
      const matched = await cache.match(key);
      if (matched) return await matched.blob();
    } catch {
      // fall through
    }
  }
  return await idbGetBlob(`asset:${key}`);
}

export async function resolveOfflineAssetUrl(src: string): Promise<string> {
  if (!src) return src;
  if (src.startsWith('data:') || src.startsWith('blob:')) return src;
  const key = normalizeAssetKey(src);
  if (!key) return src;

  const memHit = assetBlobUrlMemory.get(key);
  if (memHit) return memHit;

  const cachedBlob = await getBinaryAsset(key);
  if (cachedBlob && cachedBlob.size > 0) {
    return rememberAssetBlobUrl(key, cachedBlob);
  }

  if (typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      const resp = await fetch(src, { credentials: 'same-origin' });
      if (resp.ok) {
        const blob = await resp.blob();
        if (blob.size > 0) {
          await putBinaryAsset(key, blob, blob.type || 'image/jpeg');
          return rememberAssetBlobUrl(key, blob);
        }
      }
    } catch {
      // fall through to original src
    }
  }

  return src;
}

export async function warmLibraryAssetUrlsOffline(urls: string[]): Promise<void> {
  if (typeof window === 'undefined') return;
  const unique = Array.from(new Set(urls.filter(Boolean)));
  await Promise.all(
    unique.map(async (u) => {
      try {
        await resolveOfflineAssetUrl(u);
      } catch {
        // ignore individual image warm errors
      }
    })
  );
}

const PDF_WORKER_PATH = '/pdf.worker.min.js';

async function isCompatibleClassicPdfWorkerBlob(blob: Blob | null): Promise<boolean> {
  if (!blob || blob.size < 1000) return false;
  try {
    const sample = await blob.text();
    if (!sample.includes('WorkerMessageHandler')) return false;
    if (sample.includes('import.meta')) return false;
    return true;
  } catch {
    return false;
  }
}

export async function warmPdfWorkerOffline(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (typeof navigator === 'undefined' || navigator.onLine) {
    import('pdfjs-dist').catch(() => undefined);
  }
  if (cachedPdfWorkerBlobUrl) return true;

  const existing = await getBinaryAsset(PDF_WORKER_PATH);
  if (existing && (await isCompatibleClassicPdfWorkerBlob(existing))) {
    cachedPdfWorkerBlobUrl = rememberAssetBlobUrl(
      PDF_WORKER_PATH,
      existing,
      'application/javascript'
    );
    return true;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  try {
    const resp = await fetch(PDF_WORKER_PATH, { credentials: 'same-origin' });
    if (!resp.ok) return false;
    const blob = await resp.blob();
    if (!(await isCompatibleClassicPdfWorkerBlob(blob))) return false;
    await putBinaryAsset(PDF_WORKER_PATH, blob, 'application/javascript');
    cachedPdfWorkerBlobUrl = rememberAssetBlobUrl(
      PDF_WORKER_PATH,
      blob,
      'application/javascript'
    );
    return true;
  } catch {
    return false;
  }
}

export async function resolveOfflinePdfWorkerUrl(): Promise<string> {
  if (cachedPdfWorkerBlobUrl) return cachedPdfWorkerBlobUrl;
  const existing = await getBinaryAsset(PDF_WORKER_PATH);
  if (existing && (await isCompatibleClassicPdfWorkerBlob(existing))) {
    cachedPdfWorkerBlobUrl = rememberAssetBlobUrl(
      PDF_WORKER_PATH,
      existing,
      'application/javascript'
    );
    return cachedPdfWorkerBlobUrl;
  }
  const warmed = await warmPdfWorkerOffline();
  if (warmed && cachedPdfWorkerBlobUrl) {
    return cachedPdfWorkerBlobUrl;
  }
  return PDF_WORKER_PATH;
}

// --- Public PDF Binary Cache API ---

export async function saveOfflinePdf(
  pdfUrl: string,
  blob?: Blob,
  fallbackUrl?: string
): Promise<boolean> {
  const key = normalizePdfUrl(pdfUrl);
  if (!key) return false;

  let dataBlob = blob;
  if (!dataBlob) {
    const candidates = [key];
    const alt = fallbackUrl ? String(fallbackUrl).trim() : '';
    if (alt && alt !== key) candidates.push(alt);

    for (const candidateUrl of candidates) {
      try {
        const resp = await fetch(
          candidateUrl,
          candidateUrl.startsWith('http') ? { mode: 'cors' } : { credentials: 'same-origin' }
        );
        if (!resp.ok) continue;
        const downloaded = await resp.blob();
        if (downloaded.size > 0) {
          dataBlob = downloaded;
          break;
        }
      } catch {
        // try next candidate
      }
    }
    if (!dataBlob) return false;
  }

  let saved = false;
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      const response = new Response(dataBlob, {
        status: 200,
        headers: {
          'Content-Type': dataBlob.type || 'application/pdf',
          'X-Niraj-Offline-Cached': String(Date.now()),
        },
      });
      await cache.put(key, response);
      saved = true;
    } catch {
      saved = false;
    }
  }

  const idbSaved = await idbPutBlob(key, dataBlob);
  saved = saved || idbSaved;

  if (saved) {
    const existing = readOfflineUrlRegistry();
    existing.push(key);
    writeOfflineUrlRegistry(existing);
  }
  return saved;
}

export async function getOfflinePdfBlob(pdfUrl: string): Promise<Blob | null> {
  const key = normalizePdfUrl(pdfUrl);
  if (!key) return null;

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      const matched = await cache.match(key);
      if (matched) return await matched.blob();
    } catch {
      // fall through to IndexedDB
    }
  }

  return await idbGetBlob(key);
}

export async function hasOfflinePdf(pdfUrl: string): Promise<boolean> {
  const key = normalizePdfUrl(pdfUrl);
  if (!key) return false;

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      const matched = await cache.match(key);
      if (matched) return true;
    } catch {
      // fall through
    }
  }

  const blob = await idbGetBlob(key);
  return Boolean(blob);
}

export async function removeOfflinePdf(pdfUrl: string): Promise<void> {
  const key = normalizePdfUrl(pdfUrl);
  if (!key) return;

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      await cache.delete(key);
    } catch {
      // ignore
    }
  }

  await idbDeleteBlob(key);
  const next = readOfflineUrlRegistry().filter((u) => u !== key);
  writeOfflineUrlRegistry(next);
}

export async function listOfflinePdfUrls(): Promise<string[]> {
  const found = new Set<string>(readOfflineUrlRegistry());

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      const keys = await cache.keys();
      for (const req of keys) {
        const k = normalizePdfUrl(req.url);
        if (k) found.add(k);
      }
    } catch {
      // ignore
    }
  }

  const arr = Array.from(found);
  writeOfflineUrlRegistry(arr);
  return arr;
}

// --- Smart Automatic Background Offline Caching ---

const LS_AUTO_CACHE_LRU_KEY = 'niraj_lib_auto_cache_lru_v1';
const AUTO_CACHE_MAX_FILE_BYTES = 28 * 1024 * 1024; // 28 MB per PDF
const AUTO_CACHE_MAX_COUNT = 400; // Universal offline storage across all classes 1-12
const inflightAutoCache = new Set<string>();

function readAutoCacheLru(): string[] {
  const arr = safeJsonGet<string[]>(LS_AUTO_CACHE_LRU_KEY, []);
  return Array.isArray(arr) ? arr : [];
}

function writeAutoCacheLru(urls: string[]): void {
  safeJsonSet(LS_AUTO_CACHE_LRU_KEY, urls.filter(Boolean));
}

/**
 * Automatically caches PDFs and their metadata in the background when online
 * across ALL classes 1-12 so students can open them offline without manual steps.
 */
export async function autoCachePdfList(
  items: Array<{
    pdfUrl: string;
    cloudPdfUrl?: string;
    pdfSizeBytes?: number;
  } & Partial<OfflineBookMetaLike>>,
  onCached?: (updatedSet: Set<string>) => void,
  options?: { maxPerBatch?: number }
): Promise<void> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

  const fullMetas = items.filter(
    (it): it is OfflineBookMetaLike => Boolean(it && it.id && it.pdfUrl && it.title)
  );
  if (fullMetas.length > 0) {
    saveManyOfflineBooks(fullMetas);
  }

  if (!navigator.onLine) return;

  const maxPerBatch = Math.max(1, Math.min(options?.maxPerBatch ?? 12, 50));
  const existing = getOfflinePdfUrlSet();
  let queued = 0;

  for (const item of items) {
    if (queued >= maxPerBatch) break;
    if (item?.fileMissing && !item?.cloudPdfUrl) continue;
    const key = normalizePdfUrl(item?.pdfUrl || '');
    if (!key || existing.has(key) || inflightAutoCache.has(key)) continue;
    const size = Number(item?.pdfSizeBytes || 0);
    if (size > AUTO_CACHE_MAX_FILE_BYTES) continue;

    queued += 1;
    inflightAutoCache.add(key);

    try {
      const ok = await saveOfflinePdf(key, undefined, item.cloudPdfUrl);
      if (ok) {
        const lru = readAutoCacheLru().filter((u) => u !== key);
        lru.push(key);
        writeAutoCacheLru(lru);
        existing.add(key);
        onCached?.(getOfflinePdfUrlSet());
      }
    } catch {
      // silent background prefetch failure is safe to ignore
    } finally {
      inflightAutoCache.delete(key);
    }
  }
}

export const AUTO_CACHE_MAX_BYTES = AUTO_CACHE_MAX_FILE_BYTES;

// --- Universal Background Sync Across ALL Classes (1-12 + More Books + Study Assets) ---

const syncListeners = new Set<(progress: OfflineSyncProgress) => void>();

function readInitialSyncProgress(): OfflineSyncProgress {
  const savedBooks = getSavedOfflineBooks().filter(
    (b) => !(b.fileMissing && !b.cloudPdfUrl)
  );
  const cachedUrls = getOfflinePdfUrlSet();
  const cachedCount = savedBooks.filter((b) => cachedUrls.has(normalizePdfUrl(b.pdfUrl))).length;
  const lastSyncedRaw = safeJsonGet<number | null>(LS_LAST_SYNC_KEY, null);
  return {
    status: cachedCount > 0 ? 'done' : 'idle',
    totalBooks: savedBooks.length,
    cachedBooks: Math.max(cachedCount, cachedUrls.size),
    totalAssets: 0,
    cachedAssets: 0,
    lastSyncedAt: typeof lastSyncedRaw === 'number' ? lastSyncedRaw : null,
  };
}

let currentSyncProgress: OfflineSyncProgress =
  typeof window !== 'undefined'
    ? readInitialSyncProgress()
    : {
        status: 'idle',
        totalBooks: 0,
        cachedBooks: 0,
        totalAssets: 0,
        cachedAssets: 0,
        lastSyncedAt: null,
      };

let activeSyncPromise: Promise<OfflineSyncProgress> | null = null;
let lastAutoSyncStartedAt = 0;

function emitSyncProgress(next: Partial<OfflineSyncProgress>): OfflineSyncProgress {
  currentSyncProgress = { ...currentSyncProgress, ...next };
  syncListeners.forEach((cb) => {
    try {
      cb(currentSyncProgress);
    } catch {
      // ignore listener errors
    }
  });
  return currentSyncProgress;
}

export function getOfflineSyncProgress(): OfflineSyncProgress {
  return currentSyncProgress;
}

export function subscribeOfflineSyncProgress(
  cb: (progress: OfflineSyncProgress) => void
): () => void {
  syncListeners.add(cb);
  cb(currentSyncProgress);
  return () => {
    syncListeners.delete(cb);
  };
}

export async function syncAllLibraryOfflineInBackground(options?: {
  force?: boolean;
  extraBooks?: OfflineBookMetaLike[];
  extraAssetUrls?: string[];
  onPdfCached?: (updatedSet: Set<string>) => void;
}): Promise<OfflineSyncProgress> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return currentSyncProgress;
  }

  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  const force = Boolean(options?.force);
  if (!navigator.onLine) {
    return emitSyncProgress({
      ...readInitialSyncProgress(),
      status: 'offline',
      currentBookTitle: undefined,
    });
  }

  const now = Date.now();
  if (!force && lastAutoSyncStartedAt > 0 && now - lastAutoSyncStartedAt < 20000) {
    return currentSyncProgress;
  }
  lastAutoSyncStartedAt = now;

  activeSyncPromise = (async () => {
    try {
      emitSyncProgress({ status: 'syncing', currentBookTitle: undefined });

      // 1. Warm critical worker + static icons first
      await Promise.all([
        warmPdfWorkerOffline(),
        warmLibraryAssetUrlsOffline(['/icon-192.png', ...(options?.extraAssetUrls || [])]),
      ]);

      // 2. Fetch complete catalog across ALL classes, mediums, categories, quotes & study assets
      const [booksRes, countsHiRes, countsEnRes, moreCatsRes, quotesRes, studyAssetsRes] =
        await Promise.all([
          fetch('/api/book-library', { cache: 'no-store' }).catch(() => null),
          fetch('/api/book-library/counts?medium=hindi', { cache: 'no-store' }).catch(() => null),
          fetch('/api/book-library/counts?medium=english', { cache: 'no-store' }).catch(() => null),
          fetch('/api/book-library/more-categories', { cache: 'no-store' }).catch(() => null),
          fetch('/api/quotes', { cache: 'no-store' }).catch(() => null),
          fetch('/api/book-library/study-assets', { cache: 'no-store' }).catch(() => null),
        ]);

      if (countsHiRes?.ok) {
        const d = await countsHiRes.json().catch(() => null);
        if (d?.ok && d.counts) saveOfflineCounts('hindi', d.counts);
      }
      if (countsEnRes?.ok) {
        const d = await countsEnRes.json().catch(() => null);
        if (d?.ok && d.counts) saveOfflineCounts('english', d.counts);
      }
      if (moreCatsRes?.ok) {
        const d = await moreCatsRes.json().catch(() => null);
        if (Array.isArray(d?.categories)) saveOfflineMoreCategories(d.categories);
      }
      if (quotesRes?.ok) {
        const d = await quotesRes.json().catch(() => null);
        if (Array.isArray(d?.quotes)) saveOfflineQuotes(d.quotes);
      }

      let cachedAssetCount = 0;
      let totalAssetCount = 0;
      if (studyAssetsRes?.ok) {
        const d = await studyAssetsRes.json().catch(() => null);
        const list = Array.isArray(d?.assets) ? d.assets : Array.isArray(d?.items) ? d.items : [];
        totalAssetCount = list.length;
        for (const asset of list) {
          if (asset && typeof asset === 'object' && typeof asset.id === 'string') {
            saveOfflineStudyAssets(asset.id, asset);
            cachedAssetCount += 1;
          }
        }
      }

      const bookMap = new Map<string, OfflineBookMetaLike>();
      if (booksRes?.ok) {
        const d = await booksRes.json().catch(() => null);
        const serverItems = Array.isArray(d?.items) ? (d.items as OfflineBookMetaLike[]) : [];
        for (const item of serverItems) {
          if (item?.id && item?.pdfUrl) bookMap.set(item.id, item);
        }
      }
      if (Array.isArray(options?.extraBooks)) {
        for (const extra of options.extraBooks) {
          if (extra?.id && extra?.pdfUrl && !bookMap.has(extra.id)) {
            bookMap.set(extra.id, extra);
          }
        }
      }
      for (const existingMeta of getSavedOfflineBooks()) {
        if (existingMeta?.id && existingMeta?.pdfUrl && !bookMap.has(existingMeta.id)) {
          bookMap.set(existingMeta.id, existingMeta);
        }
      }

      const allBooks = Array.from(bookMap.values());
      if (allBooks.length > 0) {
        saveManyOfflineBooks(allBooks);

        // Hydrate shelf/solutions/more_books local lists so direct shelf navigation works offline
        const byShelf = new Map<string, OfflineBookMetaLike[]>();
        for (const b of allBooks) {
          const med = b.medium === 'english' ? 'english' : 'hindi';
          const medBuckets = b.medium === 'both' ? ['hindi', 'english'] : [med];
          for (const bucketMed of medBuckets) {
            if (b.section === 'more_books' && b.moreCategory) {
              const mk = `more_${b.moreCategory}`;
              byShelf.set(mk, [...(byShelf.get(mk) || []), b]);
            } else {
              const sk = `${b.classId}_${bucketMed}_${b.subjectKey}`;
              byShelf.set(sk, [...(byShelf.get(sk) || []), b]);
              if (b.category === 'solution' || b.category === 'question_bank') {
                const solAll = `solutions_${bucketMed}_all`;
                const solCls = `solutions_${bucketMed}_${b.classId}`;
                byShelf.set(solAll, [...(byShelf.get(solAll) || []), b]);
                byShelf.set(solCls, [...(byShelf.get(solCls) || []), b]);
              }
            }
          }
        }
        byShelf.forEach((list, k) => saveOfflineBookList(k, list));
      }

      const syncableBooks = allBooks.filter(
        (b) =>
          !(b.fileMissing && !b.cloudPdfUrl) &&
          Number(b.pdfSizeBytes || 0) <= AUTO_CACHE_MAX_FILE_BYTES
      );
      const cachedSet = new Set<string>(await listOfflinePdfUrls());

      const countSynced = () =>
        syncableBooks.filter((b) => cachedSet.has(normalizePdfUrl(b.pdfUrl))).length;

      emitSyncProgress({
        status: 'syncing',
        totalBooks: syncableBooks.length,
        cachedBooks: countSynced(),
        totalAssets: totalAssetCount,
        cachedAssets: cachedAssetCount,
      });

      const pending = syncableBooks.filter((b) => !cachedSet.has(normalizePdfUrl(b.pdfUrl)));

      // Download in clean 2-worker queue so UI thread & mobile bandwidth stay smooth
      let cursor = 0;
      const runWorker = async () => {
        while (cursor < pending.length) {
          if (typeof navigator !== 'undefined' && !navigator.onLine) break;
          const idx = cursor;
          cursor += 1;
          const book = pending[idx];
          if (!book) continue;
          const key = normalizePdfUrl(book.pdfUrl);
          if (!key || cachedSet.has(key) || inflightAutoCache.has(key)) continue;

          inflightAutoCache.add(key);
          emitSyncProgress({
            currentBookTitle: book.titleHi || book.title,
          });
          try {
            const ok = await saveOfflinePdf(key, undefined, book.cloudPdfUrl);
            if (ok) {
              cachedSet.add(key);
              const lru = readAutoCacheLru().filter((u) => u !== key);
              lru.push(key);
              writeAutoCacheLru(lru);
              options?.onPdfCached?.(getOfflinePdfUrlSet());
            }
          } catch {
            // keep going for remaining books
          } finally {
            inflightAutoCache.delete(key);
            emitSyncProgress({
              cachedBooks: countSynced(),
            });
          }
        }
      };

      await Promise.all([runWorker(), runWorker()]);

      const syncedAt = Date.now();
      safeJsonSet(LS_LAST_SYNC_KEY, syncedAt);
      options?.onPdfCached?.(getOfflinePdfUrlSet());

      return emitSyncProgress({
        status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'done',
        totalBooks: syncableBooks.length,
        cachedBooks: countSynced(),
        totalAssets: totalAssetCount,
        cachedAssets: cachedAssetCount,
        lastSyncedAt: syncedAt,
        currentBookTitle: undefined,
      });
    } catch {
      return emitSyncProgress({
        status: 'error',
        currentBookTitle: undefined,
      });
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}
