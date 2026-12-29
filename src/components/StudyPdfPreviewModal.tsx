import React, { useState } from 'react';
import {
  X,
  Download,
  Printer,
  Share2,
  ZoomIn,
  ZoomOut,
  FileText,
  Loader2,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';

export interface PdfPreviewPayload {
  title: string;
  subtitle?: string;
  metaLine: string;
  keyPoints: string[];
  bodyText: string;
  fileName: string;
  pdfUrl?: string;
  downloadUrl?: string;
  externalUrl?: string;
  isHindi?: boolean;
}

interface StudyPdfPreviewModalProps {
  isOpen: boolean;
  payload: PdfPreviewPayload | null;
  downloading?: boolean;
  onClose: () => void;
  onConfirmDownload: (payload: PdfPreviewPayload) => void | Promise<void>;
  onShare?: (payload: PdfPreviewPayload) => void | Promise<void>;
}

const ZOOM_LEVELS = [0.75, 1, 1.25] as const;

function renderA4Body(text: string): React.ReactNode {
  return text.split(/\r?\n/).map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={idx} className="h-2.5" />;
    if (/^###\s+/.test(trimmed)) {
      return (
        <h3
          key={idx}
          className="text-[13px] font-bold text-slate-900 border-b border-slate-200 pb-1 mt-4 mb-1.5"
        >
          {trimmed.replace(/^###\s+/, '').replace(/\*\*/g, '')}
        </h3>
      );
    }
    if (/^##\s+/.test(trimmed)) {
      return (
        <h2
          key={idx}
          className="text-[15px] font-extrabold text-indigo-900 mt-4 mb-2"
        >
          {trimmed.replace(/^##\s+/, '').replace(/\*\*/g, '')}
        </h2>
      );
    }
    if (/^[-*•]\s+/.test(trimmed)) {
      return (
        <p key={idx} className="text-[11.5px] text-slate-800 pl-3 leading-relaxed">
          • {trimmed.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '')}
        </p>
      );
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      return (
        <p key={idx} className="text-[11.5px] text-slate-800 pl-2 leading-relaxed font-medium">
          {trimmed.replace(/\*\*/g, '')}
        </p>
      );
    }
    return (
      <p key={idx} className="text-[11.5px] text-slate-800 leading-relaxed">
        {trimmed.replace(/\*\*/g, '')}
      </p>
    );
  });
}

export const StudyPdfPreviewModal: React.FC<StudyPdfPreviewModalProps> = ({
  isOpen,
  payload,
  downloading = false,
  onClose,
  onConfirmDownload,
  onShare,
}) => {
  const [zoomIdx, setZoomIdx] = useState<number>(1);
  if (!isOpen || !payload) return null;

  const zoom = ZOOM_LEVELS[zoomIdx] ?? 1;
  const isHi = Boolean(payload.isHindi);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      data-no-translate="true"
      translate="no"
      className="notranslate fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-sm flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="A4 PDF Preview"
    >
      {/* Top Preview Toolbar */}
      <header className="shrink-0 bg-slate-900 border-b border-slate-800 px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-rose-600/20 border border-rose-500/40 flex items-center justify-center shrink-0">
            <FileText size={16} className="text-rose-400" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold truncate">
              {isHi ? 'A4 PDF लाइव प्रीव्यू' : 'A4 PDF Live Preview'}
            </p>
            <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">
              {payload.title} · A4 (210 × 297 mm)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
          {/* Zoom Controls */}
          <div className="hidden sm:inline-flex items-center rounded-lg bg-slate-800 border border-slate-700 p-0.5">
            <button
              type="button"
              disabled={zoomIdx === 0}
              onClick={() => setZoomIdx((z) => Math.max(0, z - 1))}
              className="p-1.5 rounded-md text-slate-300 hover:text-white disabled:opacity-35"
              title="Zoom out"
            >
              <ZoomOut size={14} />
            </button>
            <span className="px-2 text-[11px] font-mono font-bold tabular-nums text-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              disabled={zoomIdx === ZOOM_LEVELS.length - 1}
              onClick={() => setZoomIdx((z) => Math.min(ZOOM_LEVELS.length - 1, z + 1))}
              className="p-1.5 rounded-md text-slate-300 hover:text-white disabled:opacity-35"
              title="Zoom in"
            >
              <ZoomIn size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold"
          >
            <Printer size={13} />
            {isHi ? 'प्रिंट' : 'Print'}
          </button>

          {onShare && (
            <button
              type="button"
              onClick={() => void onShare(payload)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold"
            >
              <Share2 size={13} />
              <span className="hidden sm:inline">{isHi ? 'शेयर' : 'Share'}</span>
            </button>
          )}

          {payload.externalUrl && (
            <a
              href={payload.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">{isHi ? 'Drive में खोलें' : 'Open Drive'}</span>
            </a>
          )}

          {payload.downloadUrl ? (
            <a
              href={payload.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
            >
              <Download size={13} />
              {isHi ? 'PDF डाउनलोड करें' : 'Download PDF'}
            </a>
          ) : (
            <button
              type="button"
              disabled={downloading}
              onClick={() => void onConfirmDownload(payload)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-60"
            >
              {downloading ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Download size={13} />
              )}
              {downloading
                ? isHi ? 'बन रहा है...' : 'Generating...'
                : isHi ? 'डाउनलोड करें' : 'Download A4 PDF'}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white"
            aria-label="Close preview"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      {/* Scrollable A4 Paper Canvas */}
      <div className="flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start">
        <div
          className="origin-top transition-transform duration-200"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
        >
          {payload.pdfUrl ? (
            <div className="w-[min(92vw,794px)] h-[min(78vh,1122px)] bg-white rounded-sm shadow-2xl overflow-hidden border border-slate-300 flex flex-col">
              <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                <span>Attached Official PDF Preview</span>
                <span className="text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 size={12} /> Ready to Download
                </span>
              </div>
              <iframe
                src={payload.pdfUrl}
                title={payload.title}
                className="flex-1 w-full bg-white"
              />
            </div>
          ) : (
            /* Authentic A4 Sheet Layout (794px × min 1122px ratio at 96dpi) */
            <article className="w-[min(92vw,794px)] min-h-[1040px] bg-white text-slate-900 shadow-2xl border border-slate-300 rounded-sm flex flex-col justify-between">
              <div className="p-6 sm:p-11 space-y-5">
                {/* Official Brand Header Strip */}
                <div className="border-b-2 border-indigo-900 pb-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-[10px] font-black tracking-[0.2em] uppercase text-indigo-700">
                      NIRAJ SMARTSTUDY AI · A4 STUDY SHEET
                    </p>
                    <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 leading-tight">
                      {payload.title}
                    </h1>
                    {payload.subtitle && (
                      <p className="text-xs font-semibold text-slate-600">{payload.subtitle}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <span className="inline-block px-2.5 py-1 rounded bg-indigo-50 border border-indigo-200 text-[10px] font-bold text-indigo-800">
                      {payload.metaLine}
                    </span>
                    <p className="text-[10px] text-slate-500">
                      Paper: A4 Portrait (210 × 297 mm)
                    </p>
                  </div>
                </div>

                {/* Key Points Box */}
                {payload.keyPoints.length > 0 && (
                  <section className="rounded-md bg-indigo-50/80 border-l-4 border-indigo-700 px-4 py-3 space-y-1.5">
                    <h2 className="text-[11px] font-black uppercase tracking-wider text-indigo-900">
                      {isHi ? 'मुख्य बिंदु एवं त्वरित रिवीज़न (Key Points)' : 'Key Points & Quick Revision'}
                    </h2>
                    <ul className="space-y-1">
                      {payload.keyPoints.map((kp, i) => (
                        <li key={i} className="text-[11.5px] text-slate-800 leading-relaxed flex items-start gap-2">
                          <span className="text-indigo-700 font-bold">•</span>
                          <span>{kp}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Main Formatted Content */}
                <section className="space-y-0.5">
                  {renderA4Body(payload.bodyText)}
                </section>
              </div>

              {/* A4 Sheet Footer */}
              <footer className="px-6 sm:px-11 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                <span>Prepared with NIRAJ SmartStudy AI — Student School Bag</span>
                <span className="font-mono">Page 1 · A4 Print Ready</span>
              </footer>
            </article>
          )}
        </div>
      </div>
    </div>
  );
};
