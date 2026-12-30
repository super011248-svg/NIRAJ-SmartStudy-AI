import { collection, doc, deleteDoc, getDocs, limit, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { app, auth, db } from '../firebase';
import type { BookPdfItem } from '../components/RealPdfBookReader';

async function loadStorageSdk() {
  const mod = await import('firebase/storage');
  return {
    ...mod,
    storage: mod.getStorage(app),
  };
}

const SAFE_PDF_FILENAME_RE = /^bk_[a-zA-Z0-9_-]{6,64}\.pdf$/;
const SAFE_CLOUD_PATH_RE = /^book-library\/bk_[a-zA-Z0-9_-]{6,64}\.pdf$/;
const MAX_PDF_BYTES = 50 * 1024 * 1024;
const CLOUD_UPLOAD_STALL_TIMEOUT_MS = 25000;

export function isValidCloudPdfUrl(url?: string | null): boolean {
  const raw = String(url || '').trim();
  if (!raw || raw.length > 1500) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'firebasestorage.googleapis.com' ||
      parsed.hostname === 'storage.googleapis.com'
    );
  } catch {
    return false;
  }
}

export function buildCloudStoragePath(pdfFileName?: string | null): string | null {
  const safe = String(pdfFileName || '').trim();
  if (!SAFE_PDF_FILENAME_RE.test(safe)) return null;
  return `book-library/${safe}`;
}

export interface CloudUploadResult {
  ok: boolean;
  cloudPdfUrl?: string;
  cloudStoragePath?: string;
  code?: string;
  errorMessage?: string;
}

/**
 * Uploads a Book Library PDF directly to Firebase Cloud Storage so it stays permanently
 * available even if the user deletes it from their phone or the server disk is rebuilt.
 * Requires a verified Admin/Owner Firebase session.
 */
export async function uploadBookPdfToCloud(
  file: File | Blob,
  pdfFileName: string,
  onProgress?: (percent: number) => void
): Promise<CloudUploadResult> {
  if (!auth.currentUser) {
    return {
      ok: false,
      code: 'not_signed_in',
      errorMessage: 'Sign in with your Admin Google account to enable cloud backup.',
    };
  }
  const cloudStoragePath = buildCloudStoragePath(pdfFileName);
  if (!cloudStoragePath) {
    return {
      ok: false,
      code: 'invalid_filename',
      errorMessage: 'Invalid PDF storage filename.',
    };
  }
  if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
    return {
      ok: false,
      code: 'invalid_size',
      errorMessage: 'PDF must be between 1 byte and 50 MB.',
    };
  }

  let storageSdk: Awaited<ReturnType<typeof loadStorageSdk>>;
  try {
    storageSdk = await loadStorageSdk();
  } catch (err) {
    return {
      ok: false,
      code: 'storage_unavailable',
      errorMessage: err instanceof Error ? err.message : 'Firebase Storage unavailable.',
    };
  }
  const { storage, ref, uploadBytesResumable, getDownloadURL } = storageSdk;
  const storageRef = ref(storage, cloudStoragePath);
  return new Promise<CloudUploadResult>((resolve) => {
    let settled = false;
    let lastProgressAt = Date.now();
    const task = uploadBytesResumable(storageRef, file, {
      contentType: 'application/pdf',
      cacheControl: 'public, max-age=31536000, immutable',
    });

    const stallTimer = window.setInterval(() => {
      if (Date.now() - lastProgressAt > CLOUD_UPLOAD_STALL_TIMEOUT_MS) {
        if (settled) return;
        settled = true;
        window.clearInterval(stallTimer);
        try {
          task.cancel();
        } catch {
          // ignore
        }
        resolve({
          ok: false,
          code: 'timeout',
          errorMessage: 'Cloud storage timed out. Ensure Firebase Storage is enabled in Console.',
        });
      }
    }, 3000);

    const finish = (res: CloudUploadResult) => {
      if (settled) return;
      settled = true;
      window.clearInterval(stallTimer);
      resolve(res);
    };

    task.on(
      'state_changed',
      (snapshot) => {
        lastProgressAt = Date.now();
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.min(100, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)));
        }
      },
      (error: { code?: string; message?: string }) => {
        finish({
          ok: false,
          code: error?.code || 'upload_error',
          errorMessage: error?.message || 'Firebase Storage upload failed.',
        });
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          if (!isValidCloudPdfUrl(url)) {
            finish({ ok: false, code: 'invalid_url', errorMessage: 'Invalid cloud download URL.' });
            return;
          }
          finish({ ok: true, cloudPdfUrl: url, cloudStoragePath });
        } catch (err) {
          finish({
            ok: false,
            code: 'url_error',
            errorMessage: err instanceof Error ? err.message : 'Could not fetch cloud URL.',
          });
        }
      }
    );
  });
}

function buildFirestoreBookDoc(item: BookPdfItem, cloudPdfUrl: string, cloudStoragePath: string) {
  const payload: Record<string, unknown> = {
    id: item.id,
    bookNumber: (item.bookNumber || '').slice(0, 40),
    classId: (item.classId || '12').slice(0, 4),
    medium: item.medium === 'hindi' || item.medium === 'english' ? item.medium : 'both',
    stream: item.stream || 'general',
    category: item.category === 'solution' || item.category === 'question_bank' ? item.category : 'book',
    subjectKey: (item.subjectKey || 'general').slice(0, 64),
    section: item.section === 'more_books' ? 'more_books' : 'school',
    published: item.published !== false,
    title: (item.title || 'Untitled Book').slice(0, 200),
    titleHi: (item.titleHi || item.title || 'Untitled Book').slice(0, 200),
    topic: (item.topic || '').slice(0, 220),
    topicHi: (item.topicHi || '').slice(0, 220),
    isAllBookPdf: Boolean(item.isAllBookPdf),
    order: Number.isFinite(Number(item.order)) && Number(item.order) >= 0 ? Math.round(Number(item.order)) : 0,
    pdfFileName: item.pdfFileName,
    pdfOriginalName: (item.pdfOriginalName || `${item.title || 'book'}.pdf`).slice(0, 220),
    pdfSizeBytes: Math.max(0, Math.min(55000000, Math.round(Number(item.pdfSizeBytes) || 0))),
    pageCount: Math.max(0, Math.min(5000, Math.round(Number(item.pageCount) || 0))),
    cloudPdfUrl,
    cloudStoragePath,
    updatedAt: serverTimestamp(),
  };
  if (item.subBook) payload.subBook = String(item.subBook).slice(0, 120);
  if (item.part !== undefined && item.part !== '') payload.part = item.part;
  if (item.chapterNumber !== undefined && Number.isFinite(Number(item.chapterNumber))) {
    payload.chapterNumber = Math.round(Number(item.chapterNumber));
  }
  if (item.author) payload.author = String(item.author).slice(0, 120);
  if (item.moreCategory) payload.moreCategory = String(item.moreCategory).slice(0, 80);
  return payload;
}

/**
 * Full permanent cloud backup flow for an already-created server BookPdfItem:
 * 1) Uploads binary to Firebase Storage
 * 2) PATCHes the server record with cloudPdfUrl & cloudStoragePath
 * 3) Mirrors metadata + cloudPdfUrl in Firestore bookLibrary/{id}
 */
export async function backupBookPdfPermanently(params: {
  item: BookPdfItem;
  file: File | Blob;
  authHeaders: Record<string, string>;
  onProgress?: (percent: number) => void;
}): Promise<{ ok: boolean; item: BookPdfItem; code?: string; errorMessage?: string }> {
  const { item, file, authHeaders, onProgress } = params;
  const uploadRes = await uploadBookPdfToCloud(file, item.pdfFileName, onProgress);
  if (!uploadRes.ok || !uploadRes.cloudPdfUrl || !uploadRes.cloudStoragePath) {
    return {
      ok: false,
      item,
      code: uploadRes.code,
      errorMessage: uploadRes.errorMessage,
    };
  }

  let updatedItem: BookPdfItem = {
    ...item,
    cloudPdfUrl: uploadRes.cloudPdfUrl,
    cloudStoragePath: uploadRes.cloudStoragePath,
    cloudBackedUp: true,
    fileMissing: false,
  };

  // Persist permanent cloud URL in server catalog (data/ + .data/ mirror)
  try {
    const patchRes = await fetch(`/api/book-library/${encodeURIComponent(item.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({
        cloudPdfUrl: uploadRes.cloudPdfUrl,
        cloudStoragePath: uploadRes.cloudStoragePath,
      }),
    });
    const patchData = await patchRes.json().catch(() => null);
    if (patchRes.ok && patchData?.ok && patchData.item) {
      updatedItem = patchData.item as BookPdfItem;
    }
  } catch {
    // Non-fatal; Firestore mirror below still keeps the permanent cloud link.
  }

  // Mirror catalog metadata + permanent cloud link into Firestore
  try {
    await setDoc(
      doc(db, 'bookLibrary', item.id),
      buildFirestoreBookDoc(updatedItem, uploadRes.cloudPdfUrl, uploadRes.cloudStoragePath),
      { merge: true }
    );
  } catch (err) {
    console.warn('[bookLibraryCloudStorage] Firestore catalog mirror skipped:', err);
  }

  return { ok: true, item: updatedItem };
}

/**
 * Deletes a Book Library PDF from Firebase Cloud Storage and its Firestore catalog record.
 * Safe no-op if the entry was never uploaded to the cloud or if Storage isn't enabled yet.
 */
export async function deleteBookPdfFromCloud(item: {
  id: string;
  cloudStoragePath?: string | null;
  pdfFileName?: string | null;
}): Promise<void> {
  const path =
    item.cloudStoragePath && SAFE_CLOUD_PATH_RE.test(item.cloudStoragePath)
      ? item.cloudStoragePath
      : buildCloudStoragePath(item.pdfFileName);
  if (path && auth.currentUser) {
    try {
      const { storage, ref, deleteObject } = await loadStorageSdk();
      await deleteObject(ref(storage, path));
    } catch {
      // Ignore missing object or unprovisioned bucket
    }
  }
  if (item.id && auth.currentUser) {
    try {
      await deleteDoc(doc(db, 'bookLibrary', item.id));
    } catch {
      // Ignore missing doc
    }
  }
}

/**
 * Hydrates permanently cloud-backed books from Firestore `bookLibrary` so uploaded PDFs
 * remain available even across container restarts before local disk re-seeding.
 */
export async function fetchCloudBackedBooksFromFirestore(): Promise<BookPdfItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'bookLibrary'), limit(250)));
    const items: BookPdfItem[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const cloudUrl = typeof d.cloudPdfUrl === 'string' ? d.cloudPdfUrl : '';
      if (!isValidCloudPdfUrl(cloudUrl)) return;
      const pdfFileName =
        typeof d.pdfFileName === 'string' && d.pdfFileName
          ? d.pdfFileName
          : `${docSnap.id}.pdf`;
      const mediumVal = d.medium === 'hindi' || d.medium === 'english' ? d.medium : 'both';
      const streamVal =
        d.stream === 'science_pcm' ||
        d.stream === 'science_pcb' ||
        d.stream === 'commerce' ||
        d.stream === 'arts'
          ? d.stream
          : 'general';
      const categoryVal =
        d.category === 'solution' || d.category === 'question_bank' ? d.category : 'book';
      items.push({
        id: String(d.id || docSnap.id),
        bookNumber: String(d.bookNumber || 'CLOUD-01'),
        classId: String(d.classId || '12'),
        medium: mediumVal,
        stream: streamVal,
        category: categoryVal,
        subjectKey: String(d.subjectKey || 'general'),
        title: String(d.title || 'Untitled Book'),
        titleHi: String(d.titleHi || d.title || 'Untitled Book'),
        topic: String(d.topic || ''),
        topicHi: String(d.topicHi || d.topic || ''),
        isAllBookPdf: Boolean(d.isAllBookPdf),
        order: Number(d.order || 0),
        pdfFileName,
        pdfUrl: `/api/book-library/file/${encodeURIComponent(pdfFileName)}`,
        cloudPdfUrl: cloudUrl,
        cloudStoragePath:
          typeof d.cloudStoragePath === 'string' ? d.cloudStoragePath : undefined,
        cloudBackedUp: true,
        localFileMissing: true,
        fileMissing: false,
        pdfOriginalName: String(d.pdfOriginalName || `${d.title || 'book'}.pdf`),
        pdfSizeBytes: Number(d.pdfSizeBytes || 0),
        pageCount: Number(d.pageCount || 0),
        mcqCount: 0,
        aiIndexed: false,
        subBook: typeof d.subBook === 'string' ? d.subBook : undefined,
        part:
          typeof d.part === 'number' || typeof d.part === 'string' ? d.part : undefined,
        chapterNumber:
          typeof d.chapterNumber === 'number' ? d.chapterNumber : undefined,
        author: typeof d.author === 'string' ? d.author : undefined,
        section: typeof d.section === 'string' ? d.section : 'school',
        moreCategory: typeof d.moreCategory === 'string' ? d.moreCategory : undefined,
        published: d.published !== false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });
    return items;
  } catch {
    return [];
  }
}
