import React, { useEffect, useState } from 'react';
import {
  X,
  GitBranch,
  Sparkles,
  Loader2,
  AlertCircle,
  BookOpen,
  Layers,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import type { BookPdfItem } from './RealPdfBookReader';
import { getOfflineStudyAssets, saveOfflineStudyAssets } from '../lib/bookLibraryOfflineCache';

interface MindMapBranch {
  title: string;
  color?: string;
  points: string[];
}

interface BookMindMap {
  centerTitle: string;
  subtitle?: string;
  branches: MindMapBranch[];
}

interface DiagramShape {
  type: 'rect' | 'circle' | 'ellipse' | 'line' | 'arrow' | 'triangle' | 'label' | 'path';
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  width?: number;
  height?: number;
  r?: number;
  rx?: number;
  ry?: number;
  fontSize?: number;
  strokeWidth?: number;
  text?: string;
  fill?: string;
  stroke?: string;
  d?: string;
}

interface BookDiagram {
  title: string;
  caption?: string;
  width: number;
  height: number;
  shapes: DiagramShape[];
}

interface NormalizedStudyAssets {
  id: string;
  title: string;
  medium: string;
  bookNumber: string;
  aiSummary?: string;
  mcqCount: number;
  mindMap?: BookMindMap | null;
  diagrams?: BookDiagram[];
  autoGenStatus?: string;
  autoGenError?: string;
  autoGenUpdatedAt?: string;
}

interface StudyAssetsResponse {
  ok: boolean;
  error?: string;
  id?: string;
  title?: string;
  medium?: string;
  bookNumber?: string;
  aiSummary?: string;
  mcqCount?: number;
  mindMap?: BookMindMap | null;
  diagrams?: BookDiagram[];
  autoGenStatus?: string;
  autoGenError?: string;
  autoGenUpdatedAt?: string;
  assets?: NormalizedStudyAssets;
}

interface BookStudyAssetsModalProps {
  book: BookPdfItem | null;
  isAdmin?: boolean;
  getAuthHeaders?: () => Promise<Record<string, string>>;
  onClose: () => void;
  onOpenQuiz?: () => void;
}

function normalizeStudyAssetsPayload(
  data: StudyAssetsResponse | null | undefined,
  book: BookPdfItem
): NormalizedStudyAssets | null {
  if (!data) return null;
  const raw = data.assets || data;
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: String(raw.id || book.id),
    title: String(raw.title || book.title || ''),
    medium: String(raw.medium || book.medium || 'hindi'),
    bookNumber: String(raw.bookNumber || book.bookNumber || ''),
    aiSummary: typeof raw.aiSummary === 'string' ? raw.aiSummary : '',
    mcqCount: Number(raw.mcqCount ?? book.mcqCount ?? 0),
    mindMap: raw.mindMap && raw.mindMap.branches?.length ? raw.mindMap : null,
    diagrams: Array.isArray(raw.diagrams) ? raw.diagrams : [],
    autoGenStatus: raw.autoGenStatus,
    autoGenError: raw.autoGenError,
    autoGenUpdatedAt: raw.autoGenUpdatedAt,
  };
}

function sanitizeStudyAssetError(raw: unknown, isHi: boolean): string {
  const msg = raw instanceof Error ? raw.message : String(raw || '');
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  if (isOffline || /failed to fetch|networkerror|load failed|offline/i.test(msg)) {
    return isHi
      ? 'इंटरनेट बंद है और इस अध्याय का माइंड मैप अभी ऑफ़लाइन सेव नहीं है। इंटरनेट चालू करके एक बार खोलें।'
      : 'You are offline and this chapter mind map is not cached yet. Open once online to save it offline.';
  }
  if (/503|429|resource_exhausted|quota|unavailable|\{.*"error"/i.test(msg)) {
    return isHi
      ? 'AI सेवा अभी व्यस्त है। कृपया नीचे "पुनः प्रयास करें" बटन दबाएँ।'
      : 'AI service is temporarily busy. Please tap "Retry" below.';
  }
  if (!msg || msg.length > 180 || /syntaxerror|unexpected token|internal server/i.test(msg)) {
    return isHi
      ? 'माइंड मैप लोड नहीं हो सका। कृपया पुनः प्रयास करें।'
      : 'Could not load study assets right now. Please try again.';
  }
  return msg;
}

const BRANCH_FALLBACK_COLORS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#dc2626',
  '#0891b2',
];

function SafeDiagramSvg({ diagram, index }: { diagram: BookDiagram; index: number }) {
  const width = Math.min(600, Math.max(200, Number(diagram.width) || 600));
  const height = Math.min(360, Math.max(150, Number(diagram.height) || 360));
  const markerId = `bk-arrow-${index}`;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-sm">
      <div className="mb-3">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {diagram.title}
        </h4>
        {diagram.caption && (
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            {diagram.caption}
          </p>
        )}
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto max-h-[360px] block"
          role="img"
          aria-label={diagram.title}
        >
          <defs>
            <marker
              id={markerId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#334155" />
            </marker>
          </defs>
          {(diagram.shapes || []).map((s, idx) => {
            const fill = s.fill || 'none';
            const stroke = s.stroke || '#334155';
            const strokeWidth = Number(s.strokeWidth) || 2;
            const x = Number(s.x) || 0;
            const y = Number(s.y) || 0;

            switch (s.type) {
              case 'rect':
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={y}
                    width={Math.max(4, Number(s.width) || 60)}
                    height={Math.max(4, Number(s.height) || 36)}
                    rx={8}
                    fill={fill === 'none' ? '#e2e8f0' : fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                  />
                );
              case 'circle':
                return (
                  <circle
                    key={idx}
                    cx={x}
                    cy={y}
                    r={Math.max(2, Number(s.r) || 20)}
                    fill={fill === 'none' ? '#dbeafe' : fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                  />
                );
              case 'ellipse':
                return (
                  <ellipse
                    key={idx}
                    cx={x}
                    cy={y}
                    rx={Math.max(2, Number(s.rx) || 36)}
                    ry={Math.max(2, Number(s.ry) || 20)}
                    fill={fill === 'none' ? '#ede9fe' : fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                  />
                );
              case 'line':
                return (
                  <line
                    key={idx}
                    x1={Number(s.x1) || 0}
                    y1={Number(s.y1) || 0}
                    x2={Number(s.x2) || 0}
                    y2={Number(s.y2) || 0}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                  />
                );
              case 'arrow':
                return (
                  <line
                    key={idx}
                    x1={Number(s.x1) || 0}
                    y1={Number(s.y1) || 0}
                    x2={Number(s.x2) || 0}
                    y2={Number(s.y2) || 0}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    markerEnd={`url(#${markerId})`}
                  />
                );
              case 'triangle': {
                const w = Math.max(10, Number(s.width) || 60);
                const h = Math.max(10, Number(s.height) || 50);
                const points = `${x},${y + h} ${x + w / 2},${y} ${x + w},${y + h}`;
                return (
                  <polygon
                    key={idx}
                    points={points}
                    fill={fill === 'none' ? '#fef3c7' : fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                  />
                );
              }
              case 'path':
                if (!s.d) return null;
                return (
                  <path
                    key={idx}
                    d={s.d}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                  />
                );
              case 'label':
                return (
                  <text
                    key={idx}
                    x={x}
                    y={y}
                    fill={s.fill || '#0f172a'}
                    fontSize={Math.min(24, Math.max(10, Number(s.fontSize) || 13))}
                    fontWeight="600"
                    textAnchor="middle"
                  >
                    {s.text || ''}
                  </text>
                );
              default:
                return null;
            }
          })}
        </svg>
      </div>
    </div>
  );
}

export const BookStudyAssetsModal: React.FC<BookStudyAssetsModalProps> = ({
  book,
  isAdmin = false,
  getAuthHeaders,
  onClose,
  onOpenQuiz,
}) => {
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assets, setAssets] = useState<NormalizedStudyAssets | null>(null);

  const loadStudyAssets = React.useCallback(
    async (bookItem: BookPdfItem, forceRegenerate = false) => {
      const isHi = bookItem.medium === 'hindi';
      const cached = getOfflineStudyAssets<NormalizedStudyAssets>(bookItem.id);
      if (cached && !forceRegenerate) {
        setAssets(cached);
        setError(null);
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!cached) {
          setError(sanitizeStudyAssetError('offline', isHi));
        }
        setLoading(false);
        setRegenerating(false);
        return;
      }

      if (forceRegenerate) setRegenerating(true);
      else if (!cached) setLoading(true);
      setError(null);

      try {
        if (forceRegenerate) {
          if (isAdmin && getAuthHeaders) {
            const authHeaders = await getAuthHeaders();
            const genRes = await fetch(
              `/api/book-library/${encodeURIComponent(bookItem.id)}/generate-study-assets`,
              {
                method: 'POST',
                headers: authHeaders,
              }
            );
            const genData = (await genRes.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
            if (!genRes.ok || !genData?.ok) {
              throw new Error(
                genData?.error ||
                  (isHi
                    ? 'माइंड मैप तैयार नहीं हो सका। कृपया थोड़ी देर बाद पुनः प्रयास करें।'
                    : 'Could not generate mind map right now. Please retry shortly.')
              );
            }
          } else {
            throw new Error(
              isHi
                ? 'यह माइंड मैप अभी तैयार नहीं हुआ है। एडमिन द्वारा जनरेट होते ही यह यहाँ स्वतः दिखाई देगा।'
                : 'This mind map has not been generated yet. Once the Admin generates it, it will appear here automatically.'
            );
          }
        }

        const res = await fetch(
          `/api/book-library/${encodeURIComponent(bookItem.id)}/study-assets`,
          { cache: 'no-store' }
        );
        const data = (await res.json().catch(() => null)) as StudyAssetsResponse | null;
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || 'Could not load study assets.');
        }
        const normalized = normalizeStudyAssetsPayload(data, bookItem);
        if (normalized) {
          setAssets(normalized);
          saveOfflineStudyAssets(bookItem.id, normalized);
          setError(null);
        }
      } catch (err) {
        if (!cached || forceRegenerate) {
          setError(sanitizeStudyAssetError(err, isHi));
        }
      } finally {
        setLoading(false);
        setRegenerating(false);
      }
    },
    [getAuthHeaders, isAdmin]
  );

  useEffect(() => {
    if (!book) {
      setAssets(null);
      setError(null);
      return;
    }
    void loadStudyAssets(book, false);
  }, [book, loadStudyAssets]);

  if (!book) return null;

  const isHindi = book.medium === 'hindi';
  const mindMap = assets?.mindMap;
  const diagrams = assets?.diagrams || [];
  const hasAnyAsset = Boolean(
    assets?.aiSummary || (mindMap && mindMap.branches?.length) || diagrams.length > 0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
              <GitBranch className="h-4 w-4 shrink-0" />
              <span>{book.bookNumber}</span>
              <span>•</span>
              <span>{isHindi ? 'हिंदी माध्यम' : 'English Medium'}</span>
            </div>
            <h3 className="mt-1 truncate text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {book.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-600 dark:text-slate-300">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600 mb-3" />
              <p className="text-sm font-medium">
                {isHindi ? 'माइंड मैप और डायग्राम लोड हो रहे हैं...' : 'Loading mind map and diagrams...'}
              </p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-5 text-sm text-rose-700 dark:text-rose-300 space-y-3">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                disabled={regenerating}
                onClick={() => void loadStudyAssets(book, true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white transition disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                <span>{isHindi ? 'माइंड मैप बनाएँ / पुनः प्रयास करें' : 'Generate / Retry'}</span>
              </button>
            </div>
          ) : !hasAnyAsset ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
              <Sparkles className="mx-auto h-8 w-8 text-slate-400" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {isHindi
                  ? 'इस PDF के लिए अभी माइंड मैप या डायग्राम तैयार नहीं हुआ है।'
                  : 'Mind map and diagrams have not been generated for this PDF yet.'}
              </p>
              <button
                type="button"
                disabled={regenerating}
                onClick={() => void loadStudyAssets(book, true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white transition disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                <span>
                  {regenerating
                    ? isHindi
                      ? 'तैयार हो रहा है...'
                      : 'Generating...'
                    : isHindi
                      ? 'माइंड मैप बनाएँ / पुनः प्रयास करें'
                      : 'Generate Mind Map'}
                </span>
              </button>
            </div>
          ) : (
            <>
              {assets?.aiSummary && (
                <section className="rounded-xl border border-indigo-200/70 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/30 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300 mb-1.5">
                    <BookOpen className="h-4 w-4" />
                    <span>{isHindi ? 'अध्याय सारांश' : 'Chapter Summary'}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                    {assets.aiSummary}
                  </p>
                </section>
              )}

              {mindMap && mindMap.branches?.length > 0 && (
                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <GitBranch className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                    <h4 className="text-base font-bold text-slate-900 dark:text-white">
                      {isHindi ? 'माइंड मैप' : 'Mind Map'}
                    </h4>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
                    <div className="mx-auto max-w-md rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-center text-white shadow-md">
                      <div className="text-sm sm:text-base font-bold">{mindMap.centerTitle}</div>
                      {mindMap.subtitle && (
                        <div className="mt-0.5 text-xs text-indigo-100">{mindMap.subtitle}</div>
                      )}
                    </div>

                    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {mindMap.branches.map((branch, idx) => {
                        const color =
                          branch.color ||
                          BRANCH_FALLBACK_COLORS[idx % BRANCH_FALLBACK_COLORS.length];
                        return (
                          <div
                            key={idx}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 p-3.5"
                            style={{ borderTopWidth: '4px', borderTopColor: color }}
                          >
                            <div
                              className="text-sm font-bold mb-2"
                              style={{ color }}
                            >
                              {branch.title}
                            </div>
                            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                              {(branch.points || []).map((pt, pIdx) => (
                                <li key={pIdx} className="flex items-start gap-2">
                                  <span
                                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: color }}
                                  />
                                  <span>{pt}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              )}

              {diagrams.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Layers className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    <h4 className="text-base font-bold text-slate-900 dark:text-white">
                      {isHindi ? 'डायग्राम' : 'Diagrams'}
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 gap-4">
                    {diagrams.map((diagram, idx) => (
                      <SafeDiagramSvg key={idx} diagram={diagram} index={idx} />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3">
          <div className="text-xs text-slate-600 dark:text-slate-400">
            {(assets?.mcqCount || book.mcqCount) > 0
              ? isHindi
                ? `${assets?.mcqCount || book.mcqCount} MCQ प्रश्न स्कूल क्विज़ में जुड़े हैं`
                : `${assets?.mcqCount || book.mcqCount} MCQ questions available in School Quiz`
              : isHindi
                ? 'क्लास-वाइज़ स्कूल क्विज़ के लिए तैयार'
                : 'Synced with class-wise library'}
          </div>
          <div className="flex items-center gap-2">
            {onOpenQuiz && (assets?.mcqCount || book.mcqCount) > 0 && (
              <button
                type="button"
                onClick={onOpenQuiz}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{isHindi ? 'स्कूल क्विज़ खेलें' : 'Open School Quiz'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {isHindi ? 'बंद करें' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
