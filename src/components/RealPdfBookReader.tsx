import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import {
  ArrowLeft,
  Brain,
  CheckCircle2,
  Crown,
  Download,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getOfflinePdfBlob,
  hasOfflinePdf,
  resolveOfflinePdfWorkerUrl,
  saveOfflineBook,
  saveOfflinePdf,
  warmPdfWorkerOffline,
} from '../lib/bookLibraryOfflineCache';

export interface BookPdfItem {
  id: string;
  bookNumber: string;
  classId: string;
  medium: 'hindi' | 'english' | 'both';
  stream: 'general' | 'science_pcm' | 'science_pcb' | 'commerce' | 'arts';
  category?: 'book' | 'solution' | 'question_bank';
  subjectKey: string;
  title: string;
  titleHi: string;
  topic: string;
  topicHi: string;
  description?: string;
  isAllBookPdf: boolean;
  order: number;
  pdfFileName: string;
  pdfUrl: string;
  cloudPdfUrl?: string;
  cloudStoragePath?: string;
  cloudBackedUp?: boolean;
  localFileMissing?: boolean;
  fileMissing?: boolean;
  pdfOriginalName: string;
  pdfSizeBytes: number;
  pageCount: number;
  mcqCount: number;
  aiIndexed: boolean;
  aiSummary?: string;
  hasMindMap?: boolean;
  diagramCount?: number;
  autoGenStatus?: 'idle' | 'pending' | 'ready' | 'error';
  autoGenError?: string;
  autoGenUpdatedAt?: string;
  subBook?: string;
  part?: number | string;
  chapterNumber?: number;
  author?: string;
  section?: 'school' | 'more_books' | string;
  moreCategory?: string;
  published?: boolean;
  aiIndexedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export function formatPdfSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getLastPageStorageKey(bookId: string): string {
  return `niraj_book_pdf_last_page_${bookId}`;
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  containerWidth: number;
  defaultAspectRatio: number;
  disableContextMenu: boolean;
  onAspectRatioKnown?: (ratio: number) => void;
}

const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  zoom,
  containerWidth,
  defaultAspectRatio,
  disableContextMenu,
  onAspectRatioKnown,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 3);
  const [renderedKey, setRenderedKey] = useState<string>('');
  const [aspectRatio, setAspectRatio] = useState<number>(defaultAspectRatio);
  const [renderError, setRenderError] = useState<string | null>(null);

  const targetWidth = useMemo(() => {
    const base = Math.max(260, Math.min(containerWidth - 16, 980));
    return Math.round(base * zoom);
  }, [containerWidth, zoom]);

  const targetHeight = Math.round(targetWidth * aspectRatio);
  const currentKey = `${pageNumber}_${targetWidth}`;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsVisible(entry.isIntersecting);
        }
      },
      { rootMargin: '1400px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || renderedKey === currentKey) return;
    let cancelled = false;
    let renderTask: RenderTask | null = null;

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const ratio = baseViewport.height / Math.max(1, baseViewport.width);
        if (Number.isFinite(ratio) && ratio > 0.3 && ratio < 4) {
          setAspectRatio(ratio);
          if (pageNumber === 1 && onAspectRatioKnown) onAspectRatioKnown(ratio);
        }

        const scale = targetWidth / Math.max(1, baseViewport.width);
        const viewport = page.getViewport({ scale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.round(viewport.width * dpr);
        canvas.height = Math.round(viewport.height * dpr);
        canvas.style.width = `${Math.round(viewport.width)}px`;
        canvas.style.height = `${Math.round(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, viewport.width, viewport.height);

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
        } as Parameters<typeof page.render>[0]);

        await renderTask.promise;
        if (!cancelled) {
          setRenderedKey(currentKey);
          setRenderError(null);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: string }).name) : '';
        if (name === 'RenderingCancelledException') return;
        setRenderError('पृष्ठ लोड नहीं हो सका');
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [isVisible, pdfDoc, pageNumber, targetWidth, currentKey, renderedKey, onAspectRatioKnown]);

  return (
    <div
      ref={hostRef}
      data-page-number={pageNumber}
      className="relative mx-auto flex items-center justify-center bg-white rounded-md shadow-[0_6px_28px_rgba(0,0,0,0.45)] overflow-hidden select-none"
      style={{
        width: `${targetWidth}px`,
        minHeight: `${targetHeight}px`,
      }}
      onContextMenu={disableContextMenu ? (e) => e.preventDefault() : undefined}
    >
      <canvas
        ref={canvasRef}
        className={`block max-w-none transition-opacity duration-200 ${
          renderedKey === currentKey ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {renderedKey !== currentKey && !renderError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-100 text-slate-500">
          <Loader2 size={22} className="animate-spin text-blue-600" />
          <span className="text-xs font-medium tabular-nums">पृष्ठ {pageNumber}</span>
        </div>
      )}
      {renderError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-100 text-rose-600 p-4 text-center">
          <span className="text-xs font-semibold">{renderError}</span>
        </div>
      )}
      <span className="pointer-events-none absolute bottom-2 right-2.5 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[11px] font-medium tabular-nums backdrop-blur-sm">
        {pageNumber}
      </span>
    </div>
  );
};

interface RealPdfBookReaderProps {
  book: BookPdfItem;
  isHi: boolean;
  canDownload: boolean;
  isAdmin: boolean;
  onBack: () => void;
  onRequestDownload: (book: BookPdfItem) => void;
  onGenerateMcqs?: (book: BookPdfItem) => void;
  onIndexNativeAi?: (book: BookPdfItem) => void;
  onDeleteBook?: (book: BookPdfItem) => void;
  onReplacePdf?: (book: BookPdfItem, file: File) => Promise<void>;
  onOfflineCached?: (pdfUrl: string) => void;
  busyAction?: string | null;
}

export const RealPdfBookReader: React.FC<RealPdfBookReaderProps> = ({
  book,
  isHi,
  canDownload,
  isAdmin,
  onBack,
  onRequestDownload,
  onGenerateMcqs,
  onIndexNativeAi,
  onDeleteBook,
  onReplacePdf,
  onOfflineCached,
  busyAction,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState<number>(book.pageCount || 0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [jumpInput, setJumpInput] = useState<string>('1');
  const [loading, setLoading] = useState<boolean>(true);
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth, 1020) : 760
  );
  const [defaultAspectRatio, setDefaultAspectRatio] = useState<number>(1.38);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [resumePage, setResumePage] = useState<number | null>(null);
  const [isCachedOffline, setIsCachedOffline] = useState<boolean>(false);
  const [replacingFile, setReplacingFile] = useState<boolean>(false);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  useEffect(() => {
    const updateWidth = () => {
      const el = scrollRef.current;
      if (el) setContainerWidth(el.clientWidth || window.innerWidth);
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  useEffect(() => {
    let active = true;
    let loadingTask: { destroy: () => Promise<void> } | null = null;
    setLoading(true);
    setLoadError(null);
    setLoadProgress(0);
    setPdfDoc(null);

    (async () => {
      try {
        void warmPdfWorkerOffline();
        const [pdfjsLib] = await Promise.all([
          import('pdfjs-dist'),
        ]);
        try {
          const workerSrc = await resolveOfflinePdfWorkerUrl();
          pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;
        } catch {
          pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '3.11.174'}/pdf.worker.min.js`;
        }
        if (!active) return;

        let doc: PDFDocumentProxy | null = null;
        const loadFromBlob = async (blob: Blob): Promise<PDFDocumentProxy> => {
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const offlineTask = pdfjsLib.getDocument({ data: bytes });
          loadingTask = offlineTask;
          return offlineTask.promise;
        };

        let loadedFromCache = false;
        const hasCloudFallback = Boolean(
          book.cloudPdfUrl &&
            /^https:\/\/(firebasestorage\.googleapis\.com|storage\.googleapis\.com)\//.test(
              book.cloudPdfUrl
            )
        );
        const primaryRemoteUrl =
          book.localFileMissing && hasCloudFallback ? book.cloudPdfUrl! : book.pdfUrl;
        const offlineFirst =
          Boolean(book.fileMissing) ||
          Boolean(book.localFileMissing) ||
          (typeof navigator !== 'undefined' && !navigator.onLine);
        if (offlineFirst) {
          const cachedOffline = await getOfflinePdfBlob(book.pdfUrl);
          if (cachedOffline) {
            setLoadProgress(100);
            loadedFromCache = true;
            setIsCachedOffline(true);
            doc = await loadFromBlob(cachedOffline);
          } else if (book.fileMissing && !hasCloudFallback) {
            if (!active) return;
            setLoadError(
              isHi
                ? 'इस अध्याय की मूल PDF फ़ाइल अभी सर्वर पर मौजूद नहीं है। इसका नाम व अध्याय सुरक्षित है — डेवलपर नीचे "PDF पुनः अपलोड करें" से इसे दोबारा जोड़ सकते हैं।'
                : 'The PDF file for this chapter is currently missing from the server. Its title and chapter details are safe — the developer can re-upload it below.'
            );
            setLoading(false);
            return;
          }
        }

        if (!doc) {
          const loadRemoteUrl = async (url: string) => {
            const task = pdfjsLib.getDocument({
              url,
              rangeChunkSize: 65536 * 4,
              disableAutoFetch: false,
              disableStream: false,
            });
            loadingTask = task;

            task.onProgress = (progress: { loaded: number; total: number }) => {
              if (!active) return;
              if (progress.total > 0) {
                setLoadProgress(Math.min(100, Math.round((progress.loaded / progress.total) * 100)));
              }
            };

            return task.promise;
          };

          try {
            // Check offline cache status in parallel without blocking remote load
            hasOfflinePdf(book.pdfUrl)
              .then((cached) => {
                if (active && cached) setIsCachedOffline(true);
              })
              .catch(() => undefined);

            doc = await loadRemoteUrl(primaryRemoteUrl);
          } catch (remoteErr) {
            if (hasCloudFallback && primaryRemoteUrl !== book.cloudPdfUrl) {
              try {
                doc = await loadRemoteUrl(book.cloudPdfUrl!);
              } catch (cloudErr) {
                const cachedFallback = await getOfflinePdfBlob(book.pdfUrl);
                if (!cachedFallback) throw cloudErr;
                setLoadProgress(100);
                loadedFromCache = true;
                setIsCachedOffline(true);
                doc = await loadFromBlob(cachedFallback);
              }
            } else {
              const cachedFallback = await getOfflinePdfBlob(book.pdfUrl);
              if (!cachedFallback) throw remoteErr;
              setLoadProgress(100);
              loadedFromCache = true;
              setIsCachedOffline(true);
              doc = await loadFromBlob(cachedFallback);
            }
          }
        }

        if (!active) {
          return;
        }
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setLoading(false);

        // Smart automatic offline save: cache every opened PDF silently in background
        if (!loadedFromCache && (typeof navigator === 'undefined' || navigator.onLine)) {
          hasOfflinePdf(book.pdfUrl)
            .then((already) => {
              if (already) {
                if (active) setIsCachedOffline(true);
                return;
              }
              return saveOfflinePdf(book.pdfUrl, undefined, book.cloudPdfUrl).then((ok) => {
                if (ok) {
                  saveOfflineBook(book);
                  if (active) setIsCachedOffline(true);
                  onOfflineCached?.(book.pdfUrl);
                }
              });
            })
            .catch(() => undefined);
        }

        if (!book.pageCount && doc.numPages > 0 && (typeof navigator === 'undefined' || navigator.onLine)) {
          fetch(`/api/book-library/${encodeURIComponent(book.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pageCount: doc.numPages }),
          }).catch(() => undefined);
        }

        try {
          const saved = Number(localStorage.getItem(getLastPageStorageKey(book.id)) || 0);
          if (saved > 1 && saved <= doc.numPages) {
            setResumePage(saved);
          }
        } catch {
          // ignore
        }
      } catch (err) {
        if (!active) return;
        const rawErr =
          err && typeof err === 'object'
            ? `${'status' in err ? String((err as { status?: unknown }).status) : ''} ${
                'message' in err ? String((err as { message?: unknown }).message) : ''
              }`
            : String(err || '');
        const isMissing = /\b404\b|missing pdf|unexpected server response \(404\)/i.test(rawErr);
        if (isMissing) {
          console.warn('[RealPdfBookReader] PDF file missing on server:', book.bookNumber, book.pdfFileName);
        } else {
          console.error('[RealPdfBookReader] load error:', err);
        }
        const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
        setLoadError(
          isMissing
            ? isHi
              ? 'यह PDF फ़ाइल अभी सर्वर पर उपलब्ध नहीं है। इसका नाम व अध्याय सुरक्षित है — Admin नीचे से इसे पुनः अपलोड कर सकते हैं।'
              : 'This PDF file is currently missing from the server. Its title and chapter info are safe — an Admin can re-upload it below.'
            : isOffline
              ? isHi
                ? 'इंटरनेट बंद है और यह PDF अभी ऑफ़लाइन सेव नहीं हुई है। एक बार ऑनलाइन खोलें — यह अपने आप ऑफ़लाइन सेव हो जाएगी।'
                : 'You are offline and this PDF has not been cached yet. Open it once while online to auto-save it offline.'
              : isHi
                ? 'यह PDF अभी लोड नहीं हो सकी। कृपया इंटरनेट जांचें या दोबारा कोशिश करें।'
                : 'Could not load this PDF right now. Please check your connection or retry.'
        );
        setLoading(false);
      }
    })();

    return () => {
      active = false;
      loadingTask?.destroy().catch(() => undefined);
    };
  }, [
    book.id,
    book.pdfUrl,
    book.cloudPdfUrl,
    book.fileMissing,
    book.localFileMissing,
    book.pageCount,
    isHi,
    reloadNonce,
    onOfflineCached,
  ]);

  const handleReplaceFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file || !onReplacePdf) return;
      setReplacingFile(true);
      try {
        await onReplacePdf(book, file);
        setReloadNonce((n) => n + 1);
      } finally {
        setReplacingFile(false);
      }
    },
    [book, onReplacePdf]
  );

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || !pdfDoc) return;

    const handleScroll = () => {
      const containerRect = container.getBoundingClientRect();
      const targetY = containerRect.top + containerRect.height * 0.32;
      const pages = container.querySelectorAll<HTMLElement>('[data-page-number]');
      let bestPage = 1;
      let bestDist = Infinity;

      pages.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const mid = (rect.top + rect.bottom) / 2;
        const dist = Math.abs(mid - targetY);
        if (dist < bestDist) {
          bestDist = dist;
          bestPage = Number(el.dataset.pageNumber || 1);
        }
      });

      setCurrentPage(bestPage);
      setJumpInput(String(bestPage));
      try {
        localStorage.setItem(getLastPageStorageKey(book.id), String(bestPage));
      } catch {
        // ignore
      }
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, [pdfDoc, book.id]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => undefined);
    } else {
      document.exitFullscreen?.().catch(() => undefined);
    }
  }, []);

  const scrollToPage = useCallback(
    (pageNum: number) => {
      const container = scrollRef.current;
      if (!container || totalPages <= 0) return;
      const clamped = Math.max(1, Math.min(totalPages, Math.round(pageNum)));
      const target = container.querySelector<HTMLElement>(`[data-page-number="${clamped}"]`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setCurrentPage(clamped);
        setJumpInput(String(clamped));
      }
      setResumePage(null);
    },
    [totalPages]
  );

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseInt(jumpInput, 10);
    if (!Number.isNaN(num)) scrollToPage(num);
  };

  const pageNumbers = useMemo(
    () => Array.from({ length: totalPages }, (_, i) => i + 1),
    [totalPages]
  );

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 flex flex-col bg-[#060b16] text-slate-100"
    >
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[#0b1324]/95 border-b border-slate-800 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 transition-colors shrink-0"
            aria-label="Back"
          >
            <ArrowLeft size={19} />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-500/20 border border-blue-400/40 text-blue-300 text-[11px] font-bold tracking-wide tabular-nums shrink-0">
                {book.bookNumber}
              </span>
              {book.isAllBookPdf && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                  ALL BOOK PDF
                </span>
              )}
              <span className="text-sm font-bold text-white truncate max-w-[46vw] sm:max-w-[34vw]">
                {isHi ? book.titleHi : book.title}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {isHi ? book.topicHi : book.topic} · {formatPdfSize(book.pdfSizeBytes)}
              {totalPages > 0 ? ` · ${totalPages} ${isHi ? 'पृष्ठ' : 'pages'}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {totalPages > 0 && (
            <form
              onSubmit={handleJumpSubmit}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#070d1a] border border-slate-700/80 text-xs tabular-nums"
              title={isHi ? 'सीधे किसी पेज पर जाएँ' : 'Jump to page'}
            >
              <span className="hidden sm:inline text-slate-400">{isHi ? 'पृष्ठ' : 'Pg'}</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                onBlur={() => {
                  const n = Number.parseInt(jumpInput, 10);
                  if (!Number.isNaN(n) && n !== currentPage) scrollToPage(n);
                }}
                className="w-11 bg-transparent text-center font-bold text-white focus:outline-none tabular-nums"
                aria-label="Page number"
              />
              <span className="text-slate-400">/ {totalPages}</span>
            </form>
          )}

          <div className="hidden sm:inline-flex items-center rounded-xl bg-[#070d1a] border border-slate-700/80 p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
              aria-label="Zoom out"
            >
              <ZoomOut size={16} />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-1.5 text-[11px] font-semibold text-slate-300 hover:text-white tabular-nums"
              title={isHi ? 'फ़िट करें' : 'Fit width'}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
              aria-label="Zoom in"
            >
              <ZoomIn size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden sm:flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl bg-[#070d1a] border border-slate-700/80 text-slate-300 hover:text-white hover:border-blue-500/70"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>

          <button
            type="button"
            onClick={() => onRequestDownload(book)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              canDownload
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                : 'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-300'
            }`}
          >
            {canDownload ? (
              <>
                <Download size={14} />
                <span className="hidden xs:inline">{isHi ? 'डाउनलोड' : 'Download'}</span>
              </>
            ) : (
              <>
                <Lock size={13} />
                <span>Plus/Pro</span>
                <Crown size={13} />
              </>
            )}
          </button>
        </div>
      </header>

      {isAdmin && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-1.5 bg-[#0e1729] border-b border-blue-500/20 text-xs">
          <span className="text-blue-300 font-semibold flex items-center gap-2">
            {isHi ? 'Admin टूल्स:' : 'Admin Tools:'}
            {isCachedOffline && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[10px] font-bold">
                <CheckCircle2 size={11} />
                {isHi ? 'ऑफ़लाइन तैयार' : 'Offline Ready'}
              </span>
            )}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {onReplacePdf && (
              <>
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={handleReplaceFileChange}
                />
                <button
                  type="button"
                  disabled={Boolean(busyAction) || replacingFile}
                  onClick={() => replaceInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/40 text-emerald-200 font-semibold disabled:opacity-50"
                >
                  {replacingFile ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                  {isHi ? 'PDF बदलें / पुनः अपलोड' : 'Replace PDF'}
                </button>
              </>
            )}
            {onGenerateMcqs && (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => onGenerateMcqs(book)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/40 text-purple-200 font-semibold disabled:opacity-50"
              >
                {busyAction === `mcq_${book.id}` ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Sparkles size={12} />
                )}
                {isHi
                  ? `School Quiz MCQ बनाएँ (${book.mcqCount})`
                  : `Generate Quiz MCQs (${book.mcqCount})`}
              </button>
            )}
            {onIndexNativeAi && (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => onIndexNativeAi(book)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600/25 hover:bg-sky-600/40 border border-sky-400/40 text-sky-200 font-semibold disabled:opacity-50"
              >
                {busyAction === `ai_${book.id}` ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Brain size={12} />
                )}
                {book.aiIndexed
                  ? isHi
                    ? 'Native AI से जुड़ा है'
                    : 'AI Indexed'
                  : isHi
                  ? 'Native AI में जोड़ें'
                  : 'Index to Native AI'}
              </button>
            )}
            {onDeleteBook && (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => onDeleteBook(book)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-400/40 text-rose-200 font-semibold disabled:opacity-50"
              >
                <Trash2 size={12} />
                {isHi ? 'हटाएँ' : 'Delete'}
              </button>
            )}
          </div>
        </div>
      )}

      {resumePage && !loading && (
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-2 bg-blue-600/20 border-b border-blue-500/30 text-xs">
          <span className="text-blue-200">
            {isHi
              ? `पिछली बार आप पृष्ठ ${resumePage} पर थे`
              : `You left off on page ${resumePage}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollToPage(resumePage)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold"
            >
              <RotateCcw size={12} />
              {isHi ? `पृष्ठ ${resumePage} पर जाएँ` : `Jump to Pg ${resumePage}`}
            </button>
            <button
              type="button"
              onClick={() => setResumePage(null)}
              className="text-slate-400 hover:text-white px-1"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overflow-x-auto bg-[#0b1220] py-4 px-2 sm:px-4 space-y-4 scroll-smooth"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {loading && (
          <div className="h-full min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-300">
            <Loader2 size={34} className="animate-spin text-blue-400" />
            <p className="text-sm font-semibold">
              {isHi ? 'असली PDF बुक लोड हो रही है...' : 'Loading real PDF book...'}
            </p>
            {loadProgress > 0 && (
              <div className="w-48 h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-150"
                  style={{ width: `${loadProgress}%` }}
                />
              </div>
            )}
          </div>
        )}

        {loadError && !loading && (
          <div className="max-w-md mx-auto mt-16 p-6 rounded-2xl bg-[#0e1729] border border-rose-500/40 text-center space-y-4">
            <p className="text-sm font-semibold text-rose-300 leading-relaxed">{loadError}</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {isAdmin && onReplacePdf && (
                <button
                  type="button"
                  disabled={replacingFile}
                  onClick={() => replaceInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-60"
                >
                  {replacingFile ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  {isHi ? 'PDF पुनः अपलोड करें' : 'Re-upload PDF'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold"
              >
                {isHi ? 'दोबारा कोशिश करें' : 'Retry'}
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
              >
                {isHi ? 'वापस जाएँ' : 'Go Back'}
              </button>
            </div>
          </div>
        )}

        {!loading && !loadError && pdfDoc && (
          <>
            <div className="mx-auto max-w-fit text-center text-[11px] text-slate-400 pb-1">
              {isHi
                ? '↕ ऊपर-नीचे स्क्रॉल करके पूरी किताब के असली पेज पढ़ें'
                : '↕ Scroll up and down to read the original book pages'}
            </div>
            {pageNumbers.map((pg) => (
              <PdfPageCanvas
                key={pg}
                pdfDoc={pdfDoc}
                pageNumber={pg}
                zoom={zoom}
                containerWidth={containerWidth}
                defaultAspectRatio={defaultAspectRatio}
                disableContextMenu={!canDownload}
                onAspectRatioKnown={pg === 1 ? setDefaultAspectRatio : undefined}
              />
            ))}
            <div className="py-6 text-center text-xs text-slate-500">
              {isHi ? `— पुस्तक समाप्त (${totalPages} पृष्ठ) —` : `— End of Book (${totalPages} pages) —`}
            </div>
          </>
        )}
      </div>

      {!loading && !loadError && totalPages > 0 && (
        <div className="sm:hidden shrink-0 flex items-center justify-between gap-2 px-3 py-2 bg-[#0b1324]/95 border-t border-slate-800">
          <span className="text-xs font-bold text-slate-200 tabular-nums">
            {isHi ? `पृष्ठ ${currentPage} / ${totalPages}` : `Page ${currentPage} / ${totalPages}`}
          </span>
          <div className="inline-flex items-center gap-1 rounded-xl bg-[#070d1a] border border-slate-700/80 p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg text-slate-300"
              aria-label="Zoom out"
            >
              <ZoomOut size={16} />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-1.5 text-[11px] font-semibold text-slate-300 tabular-nums"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg text-slate-300"
              aria-label="Zoom in"
            >
              <ZoomIn size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
