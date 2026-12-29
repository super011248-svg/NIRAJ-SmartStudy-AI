import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Eraser,
  PenLine,
  Pencil,
  Send,
  Loader2,
  X,
  Sigma,
  Shapes,
  Sparkles,
  Undo2,
  CheckCircle2,
  Download,
  FileDown,
  BookmarkPlus,
  Check,
  Network,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';
import { jsPDF } from 'jspdf';

export interface WhiteboardMindMapBranch {
  title: string;
  color?: string;
  points: string[];
}

export interface WhiteboardMindMapData {
  centerTitle: string;
  subtitle?: string;
  branches: WhiteboardMindMapBranch[];
}

export type WhiteboardShapeKind =
  | 'circle'
  | 'ellipse'
  | 'rect'
  | 'triangle'
  | 'line'
  | 'arrow'
  | 'path'
  | 'label';

export interface WhiteboardDiagramShape {
  kind: WhiteboardShapeKind;
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  r?: number;
  rx?: number;
  ry?: number;
  w?: number;
  h?: number;
  points?: string;
  d?: string;
  text?: string;
  color?: string;
  fill?: string;
  strokeWidth?: number;
  fontSize?: number;
}

export interface WhiteboardLessonData {
  title: string;
  subject?: string;
  language?: string;
  lines: string[];
  formula?: string;
  summary?: string;
  diagramTitle?: string;
  diagramShapes?: WhiteboardDiagramShape[];
  diagramSvg?: string;
  imageUrl?: string;
  mindMap?: WhiteboardMindMapData;
  mode?: 'notes' | 'solve' | 'diagram' | 'definition' | 'mindmap';
  appendAsNewSlide?: boolean;
  updatedAt: number;
}

export interface WhiteboardSlideCommand {
  seq: number;
  action: 'next' | 'prev' | 'new' | 'goto';
  index?: number;
}

export interface WhiteboardSlide extends WhiteboardLessonData {
  id: string;
  slidePart?: number;
  slideTotalParts?: number;
}

const MAX_LINES_PER_SLIDE_TEXT = 5;
const MAX_LINES_PER_SLIDE_DIAGRAM = 4;
const MAX_BRANCHES_PER_SLIDE = 4;

function autoPaginateLessonToSlides(lesson: WhiteboardLessonData): WhiteboardSlide[] {
  const baseId = `wb_${lesson.updatedAt || Date.now()}`;
  const hasDiagram = Boolean(
    lesson.imageUrl ||
      (typeof lesson.diagramSvg === 'string' && lesson.diagramSvg.includes('<svg')) ||
      (Array.isArray(lesson.diagramShapes) && lesson.diagramShapes.length > 0)
  );
  const hasMindMap = Boolean(lesson.mindMap && lesson.mindMap.branches.length > 0);

  if (hasMindMap && lesson.mindMap) {
    const branches = lesson.mindMap.branches;
    if (branches.length <= MAX_BRANCHES_PER_SLIDE) {
      return [{ ...lesson, id: `${baseId}_0` }];
    }
    const chunks: WhiteboardMindMapBranch[][] = [];
    for (let i = 0; i < branches.length; i += MAX_BRANCHES_PER_SLIDE) {
      chunks.push(branches.slice(i, i + MAX_BRANCHES_PER_SLIDE));
    }
    return chunks.map((chunk, idx) => ({
      ...lesson,
      id: `${baseId}_mm_${idx}`,
      lines: chunk.map((b) => `${b.title}: ${b.points.join(' • ')}`),
      mindMap: {
        ...lesson.mindMap!,
        branches: chunk,
      },
      summary: idx === chunks.length - 1 ? lesson.summary : undefined,
      slidePart: idx + 1,
      slideTotalParts: chunks.length,
    }));
  }

  const lines = Array.isArray(lesson.lines) ? lesson.lines.filter(Boolean) : [];
  if (lines.length === 0) {
    return [{ ...lesson, id: `${baseId}_0` }];
  }

  const firstCap = hasDiagram ? MAX_LINES_PER_SLIDE_DIAGRAM : MAX_LINES_PER_SLIDE_TEXT;
  if (lines.length <= firstCap) {
    return [{ ...lesson, id: `${baseId}_0` }];
  }

  const slides: WhiteboardSlide[] = [];
  // Slide 1 keeps diagram + initial crisp points
  slides.push({
    ...lesson,
    id: `${baseId}_p0`,
    lines: lines.slice(0, firstCap),
    formula: undefined,
    summary: undefined,
  });

  // Remaining lines flow cleanly onto Slide 2, Slide 3, ...
  let offset = firstCap;
  let partIdx = 1;
  while (offset < lines.length) {
    const slice = lines.slice(offset, offset + MAX_LINES_PER_SLIDE_TEXT);
    const isLast = offset + MAX_LINES_PER_SLIDE_TEXT >= lines.length;
    slides.push({
      title: lesson.title,
      subject: lesson.subject,
      language: lesson.language,
      mode: lesson.mode,
      updatedAt: lesson.updatedAt,
      id: `${baseId}_p${partIdx}`,
      lines: slice,
      formula: isLast ? lesson.formula : undefined,
      summary: isLast ? lesson.summary : undefined,
    });
    offset += MAX_LINES_PER_SLIDE_TEXT;
    partIdx += 1;
  }

  return slides.map((s, idx) => ({
    ...s,
    slidePart: idx + 1,
    slideTotalParts: slides.length,
  }));
}

interface ClassroomSmartBoardProps {
  lesson: WhiteboardLessonData | null;
  isLoading: boolean;
  isClearing: boolean;
  clearSignal?: number;
  saveSignal?: number;
  downloadSignal?: number;
  pdfDownloadSignal?: number;
  slideCommand?: WhiteboardSlideCommand | null;
  activeLanguage: string;
  speakerName: string;
  onRequestLesson: (prompt: string, mode?: 'notes' | 'solve' | 'diagram' | 'definition' | 'mindmap') => void;
  onInspectDrawing?: (base64Jpeg: string, noteText?: string, underlinedText?: string) => void;
  onUnderlineHighlight?: (underlinedText: string) => void;
  onSlideChange?: (slide: WhiteboardSlide, index: number, total: number) => void;
  onSaveBoard?: (lesson: WhiteboardLessonData, allSlides?: WhiteboardSlide[]) => Promise<boolean> | boolean;
  onClearBoard: () => void;
  onCloseBoard?: () => void;
  compact?: boolean;
  className?: string;
}

const PEN_COLORS = [
  { id: 'navy', value: '#0f172a', label: 'Black/Navy' },
  { id: 'blue', value: '#0284c7', label: 'Blue' },
  { id: 'green', value: '#059669', label: 'Green' },
  { id: 'red', value: '#e11d48', label: 'Red' },
];

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const NAMED_COLORS = new Set([
  'none',
  'transparent',
  'black',
  'white',
  'red',
  'blue',
  'green',
  'orange',
  'teal',
  'purple',
  'slate',
  'navy',
  'gold',
  'gray',
  'grey',
]);

function safeColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed;
  if (NAMED_COLORS.has(trimmed.toLowerCase())) return trimmed.toLowerCase();
  return fallback;
}

function safeNum(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safePathD(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return /^[0-9MmLlHhVvCcSsQqTtAaZz.,\s\-]+$/.test(raw.trim()) ? raw.trim() : '';
}

function safePoints(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return /^[0-9.,\s\-]+$/.test(raw.trim()) ? raw.trim() : '';
}

export const ClassroomSmartBoard: React.FC<ClassroomSmartBoardProps> = ({
  lesson,
  isLoading,
  isClearing,
  clearSignal = 0,
  saveSignal = 0,
  downloadSignal = 0,
  pdfDownloadSignal = 0,
  slideCommand = null,
  activeLanguage,
  speakerName,
  onRequestLesson,
  onInspectDrawing,
  onUnderlineHighlight,
  onSlideChange,
  onSaveBoard,
  onClearBoard,
  onCloseBoard,
  compact = false,
  className = '',
}) => {
  const [inputText, setInputText] = useState('');
  const [slides, setSlides] = useState<WhiteboardSlide[]>([]);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [visibleLinesCount, setVisibleLinesCount] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [underlinedInfo, setUnderlinedInfo] = useState<{ idx: number | 'formula' | 'diagram'; text: string } | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const strokeBoundsRef = useRef<{ minX: number; maxX: number; minY: number; maxY: number } | null>(null);
  const lastLessonStampRef = useRef<number>(0);

  // Sync incoming lesson into multi-slide deck (auto-paginate overflow OR append as new slide!)
  useEffect(() => {
    if (!lesson) {
      setSlides([]);
      setActiveSlideIdx(0);
      lastLessonStampRef.current = 0;
      return;
    }
    if (lesson.updatedAt === lastLessonStampRef.current && slides.length > 0) {
      return;
    }
    lastLessonStampRef.current = lesson.updatedAt;
    const generated = autoPaginateLessonToSlides(lesson);
    if (lesson.appendAsNewSlide && slides.length > 0) {
      const nextIdx = slides.length;
      const merged = [...slides, ...generated];
      setSlides(merged);
      setActiveSlideIdx(nextIdx);
      setUnderlinedInfo(null);
      if (onSlideChange && generated[0]) {
        onSlideChange(generated[0], nextIdx + 1, merged.length);
      }
    } else {
      setSlides(generated);
      setActiveSlideIdx(0);
      setUnderlinedInfo(null);
      if (onSlideChange && generated[0]) {
        onSlideChange(generated[0], 1, generated.length);
      }
    }
  }, [lesson]);

  const activeSlide = useMemo<WhiteboardSlide | null>(() => {
    if (slides.length > 0) {
      return slides[Math.min(Math.max(0, activeSlideIdx), slides.length - 1)] || slides[0];
    }
    return lesson ? { ...lesson, id: `wb_${lesson.updatedAt}` } : null;
  }, [slides, activeSlideIdx, lesson]);

  const goToSlide = useCallback(
    (targetIdx: number, notify = true) => {
      if (slides.length === 0) return;
      const clamped = Math.min(Math.max(0, targetIdx), slides.length - 1);
      setActiveSlideIdx(clamped);
      setUnderlinedInfo(null);
      if (notify && onSlideChange && slides[clamped]) {
        onSlideChange(slides[clamped], clamped + 1, slides.length);
      }
    },
    [slides, onSlideChange]
  );

  const handleAddBlankSlide = useCallback(() => {
    const newSlide: WhiteboardSlide = {
      id: `wb_blank_${Date.now()}`,
      title: activeSlide?.title || (activeLanguage === 'Hindi' ? 'नई स्लाइड' : 'New Slide'),
      subject: activeSlide?.subject || (activeLanguage === 'Hindi' ? 'अध्ययन' : 'Study'),
      language: activeSlide?.language || activeLanguage,
      lines: [],
      mode: 'notes',
      updatedAt: Date.now(),
    };
    setSlides((prev) => {
      const next = prev.length > 0 ? [...prev, newSlide] : [newSlide];
      const nextIdx = next.length - 1;
      setActiveSlideIdx(nextIdx);
      if (onSlideChange) onSlideChange(newSlide, nextIdx + 1, next.length);
      return next;
    });
    setUnderlinedInfo(null);
  }, [activeSlide, activeLanguage, onSlideChange]);

  const handleDeleteCurrentSlide = useCallback(() => {
    if (slides.length <= 1) return;
    setSlides((prev) => {
      const next = prev.filter((_, i) => i !== activeSlideIdx);
      const nextIdx = Math.min(activeSlideIdx, Math.max(0, next.length - 1));
      setActiveSlideIdx(nextIdx);
      if (onSlideChange && next[nextIdx]) {
        onSlideChange(next[nextIdx], nextIdx + 1, next.length);
      }
      return next;
    });
  }, [slides.length, activeSlideIdx, onSlideChange]);

  // Execute external AI voice slide commands (next / prev / new / goto)
  const lastSlideCmdSeqRef = useRef<number>(0);
  useEffect(() => {
    if (!slideCommand || slideCommand.seq <= lastSlideCmdSeqRef.current) return;
    lastSlideCmdSeqRef.current = slideCommand.seq;
    if (slideCommand.action === 'next') {
      if (activeSlideIdx < slides.length - 1) {
        goToSlide(activeSlideIdx + 1, true);
      } else {
        handleAddBlankSlide();
      }
    } else if (slideCommand.action === 'prev') {
      goToSlide(activeSlideIdx - 1, true);
    } else if (slideCommand.action === 'new') {
      handleAddBlankSlide();
    } else if (slideCommand.action === 'goto' && typeof slideCommand.index === 'number') {
      goToSlide(slideCommand.index - 1, true);
    }
  }, [slideCommand, activeSlideIdx, slides.length, goToSlide, handleAddBlankSlide]);

  // Interactive student drawing/writing mode state
  const [isDrawMode, setIsDrawMode] = useState(false);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[0].value);
  const [hasDrawing, setHasDrawing] = useState(false);
  const [checkingDrawing, setCheckingDrawing] = useState(false);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const undoStackRef = useRef<string[]>([]);

  // Resize canvas to crisp DPR matching container without erasing strokes unnecessarily
  const ensureCanvasSize = useCallback(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width === targetW && canvas.height === targetH) return;

    const prevDataUrl = hasDrawing && canvas.width > 0 && canvas.height > 0 ? canvas.toDataURL('image/png') : null;
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (prevDataUrl) {
        const img = new Image();
        img.onload = () => ctx.drawImage(img, 0, 0, rect.width, rect.height);
        img.src = prevDataUrl;
      }
    }
  }, [hasDrawing]);

  useEffect(() => {
    if (compact || !isDrawMode) return;
    const raf = requestAnimationFrame(() => ensureCanvasSize());
    window.addEventListener('resize', ensureCanvasSize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', ensureCanvasSize);
    };
  }, [compact, isDrawMode, ensureCanvasSize]);

  const clearDrawingCanvas = useCallback(() => {
    const canvas = drawCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    undoStackRef.current = [];
    setHasDrawing(false);
  }, []);

  // Wipe student ink whenever parent/AI triggers a board clear (voice "board saaf karo" or [WB_CLEAR])
  useEffect(() => {
    if (clearSignal > 0) {
      clearDrawingCanvas();
    }
  }, [clearSignal, clearDrawingCanvas]);

  const handleClearAll = useCallback(() => {
    clearDrawingCanvas();
    onClearBoard();
  }, [clearDrawingCanvas, onClearBoard]);

  const handleSaveCurrentBoard = useCallback(async () => {
    const targetLesson = activeSlide || lesson;
    if (!targetLesson || !onSaveBoard || isSaving) return;
    setIsSaving(true);
    try {
      const ok = await onSaveBoard(targetLesson, slides.length > 0 ? slides : undefined);
      if (ok !== false) {
        setJustSaved(true);
        window.setTimeout(() => setJustSaved(false), 2200);
      }
    } finally {
      setIsSaving(false);
    }
  }, [activeSlide, lesson, slides, onSaveBoard, isSaving]);

  const handleDownloadCurrentBoard = useCallback(async () => {
    const current = activeSlide || lesson;
    if (!current || isDownloading) return;
    setIsDownloading(true);
    const slug = (current.diagramTitle || current.title || 'niraj-whiteboard')
      .replace(/[^\p{L}\p{N}_\- ]+/gu, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 48) || 'niraj_whiteboard';

    const triggerBlobDownload = (blob: Blob, filename: string) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    };

    try {
      if (current.imageUrl) {
        const ext = /\.jpe?g(?:$|\?)/i.test(current.imageUrl) ? 'jpg' : 'png';
        const a = document.createElement('a');
        a.href = current.imageUrl;
        a.download = `${slug}_diagram.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }

      if (current.mindMap && current.mindMap.branches.length > 0) {
        const mm = current.mindMap;
        const canvas = document.createElement('canvas');
        canvas.width = 1280;
        const rows = Math.ceil(mm.branches.length / 2);
        canvas.height = Math.max(760, 260 + rows * 230);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, 108);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('NIRAJ SmartStudy AI · EXAM MIND MAP', 48, 38);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 38px sans-serif';
        ctx.fillText(mm.centerTitle.slice(0, 44), 48, 84);
        const colW = 568;
        mm.branches.forEach((br, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const x = 48 + col * (colW + 48);
          const y = 148 + row * 224;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, colW, 198);
          ctx.fillStyle = br.color || '#0284c7';
          ctx.fillRect(x, y, colW, 44);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 22px sans-serif';
          ctx.fillText(br.title.slice(0, 34), x + 16, y + 30);
          ctx.fillStyle = '#1e293b';
          ctx.font = '500 20px sans-serif';
          br.points.slice(0, 4).forEach((pt, pi) => {
            ctx.fillText(`• ${pt.slice(0, 46)}`, x + 16, y + 78 + pi * 30);
          });
        });
        ctx.fillStyle = '#64748b';
        ctx.font = '500 18px sans-serif';
        ctx.fillText('NIRAJ SmartStudy AI • Exam Revision Mind Map', 48, canvas.height - 24);
        await new Promise<void>((resolve) => {
          canvas.toBlob((blob) => {
            if (blob) triggerBlobDownload(blob, `${slug}_mindmap.png`);
            resolve();
          }, 'image/png');
        });
        return;
      }

      if (typeof current.diagramSvg === 'string' && current.diagramSvg.includes('<svg')) {
        // Rasterize crisp 1200x826 PNG from SVG diagram (with clean white background)
        const svgBlob = new Blob([current.diagramSvg], { type: 'image/svg+xml;charset=utf-8' });
        const svgUrl = URL.createObjectURL(svgBlob);
        const pngDone = await new Promise<boolean>((resolve) => {
          const img = new Image();
          img.onload = () => {
            try {
              const canvas = document.createElement('canvas');
              canvas.width = 1200;
              canvas.height = 826;
              const ctx = canvas.getContext('2d');
              if (!ctx) {
                resolve(false);
                return;
              }
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              canvas.toBlob((blob) => {
                if (!blob) {
                  resolve(false);
                  return;
                }
                triggerBlobDownload(blob, `${slug}_diagram.png`);
                resolve(true);
              }, 'image/png');
            } catch {
              resolve(false);
            }
          };
          img.onerror = () => resolve(false);
          img.src = svgUrl;
        });
        URL.revokeObjectURL(svgUrl);
        if (!pngDone) {
          triggerBlobDownload(svgBlob, `${slug}_diagram.svg`);
        }
        return;
      }

      // Notes / Definition / Solution — render a crisp downloadable PNG card
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      const lines = current.lines || [];
      canvas.height = Math.max(680, 260 + lines.length * 76 + (current.formula ? 96 : 0) + (current.summary ? 96 : 0));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#fbfcfe';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, 96);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`NIRAJ SmartStudy AI · ${(current.subject || 'Smart Whiteboard').toUpperCase()}`, 48, 36);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText((current.title || 'Smart Whiteboard').slice(0, 56), 48, 76);

      let y = 152;
      ctx.fillStyle = '#0f172a';
      ctx.font = '500 26px sans-serif';
      const wrapAndDraw = (text: string, x: number, maxW: number, lh: number) => {
        const words = text.split(/\s+/);
        let line = '';
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (ctx.measureText(test).width > maxW && line) {
            ctx.fillText(line, x, y);
            y += lh;
            line = w;
          } else {
            line = test;
          }
        }
        if (line) {
          ctx.fillText(line, x, y);
          y += lh;
        }
      };

      lines.forEach((l, i) => {
        ctx.fillStyle = '#0284c7';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText(`${i + 1}.`, 48, y);
        ctx.fillStyle = '#1e293b';
        ctx.font = '500 26px sans-serif';
        wrapAndDraw(l, 90, 940, 36);
        y += 18;
      });

      if (current.formula) {
        y += 12;
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(48, y - 34, 984, 62);
        ctx.fillStyle = '#78350f';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(current.formula.slice(0, 62), 68, y + 6);
        y += 66;
      }

      if (current.summary) {
        y += 12;
        ctx.fillStyle = '#065f46';
        ctx.font = '600 23px sans-serif';
        wrapAndDraw(current.summary, 48, 984, 34);
      }

      ctx.fillStyle = '#64748b';
      ctx.font = '500 18px sans-serif';
      ctx.fillText('Saved from NIRAJ SmartStudy AI · Interactive Smart Whiteboard', 48, canvas.height - 28);

      await new Promise<void>((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) triggerBlobDownload(blob, `${slug}_notes.png`);
          resolve();
        }, 'image/png');
      });
    } finally {
      window.setTimeout(() => setIsDownloading(false), 350);
    }
  }, [activeSlide, lesson, isDownloading]);

  // High-DPI multi-page PDF export with FULL Devanagari (Hindi) shaping via HTML5 Canvas + jsPDF
  const handleDownloadSlidesPdf = useCallback(async () => {
    const deck = slides.length > 0 ? slides : lesson ? [{ ...lesson, id: 'wb_0' }] : [];
    if (deck.length === 0 || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const docPdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [1280, 720],
        compress: true,
      });

      const loadImageSafe = (src: string): Promise<HTMLImageElement | null> =>
        new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });

      const wrapCanvasText = (
        ctx: CanvasRenderingContext2D,
        text: string,
        x: number,
        startY: number,
        maxW: number,
        lineH: number,
        maxLines = 4
      ): number => {
        const words = text.split(/\s+/);
        let line = '';
        let y = startY;
        let drawn = 0;
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (ctx.measureText(test).width > maxW && line) {
            ctx.fillText(line, x, y);
            y += lineH;
            drawn += 1;
            if (drawn >= maxLines) return y;
            line = w;
          } else {
            line = test;
          }
        }
        if (line && drawn < maxLines) {
          ctx.fillText(line, x, y);
          y += lineH;
        }
        return y;
      };

      for (let i = 0; i < deck.length; i++) {
        const slide = deck[i];
        if (i > 0) docPdf.addPage([1280, 720], 'landscape');

        const canvas = document.createElement('canvas');
        canvas.width = 1280;
        canvas.height = 720;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        // Clean whiteboard surface
        ctx.fillStyle = '#fbfcfe';
        ctx.fillRect(0, 0, 1280, 720);
        // Subtle ruled dot pattern
        ctx.fillStyle = '#cbd5e1';
        for (let gx = 24; gx < 1280; gx += 32) {
          for (let gy = 120; gy < 670; gy += 32) {
            ctx.fillRect(gx, gy, 1.5, 1.5);
          }
        }

        // Top dark classroom header
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 1280, 102);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 18px "Noto Sans Devanagari", system-ui, sans-serif';
        ctx.fillText(`NIRAJ SmartStudy AI  •  ${(slide.subject || 'Smart Whiteboard').toUpperCase()}`, 48, 36);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px "Noto Sans Devanagari", system-ui, sans-serif';
        ctx.fillText((slide.title || 'Smart Whiteboard').slice(0, 52), 48, 80);

        // Slide number badge
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(1100, 28, 132, 46);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(1100, 28, 132, 46);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Slide ${i + 1}/${deck.length}`, 1166, 58);
        ctx.textAlign = 'left';

        const slideHasDiagram = Boolean(
          slide.imageUrl || (typeof slide.diagramSvg === 'string' && slide.diagramSvg.includes('<svg'))
        );

        if (slide.mindMap && slide.mindMap.branches.length > 0) {
          const branches = slide.mindMap.branches;
          const colW = 568;
          branches.slice(0, 4).forEach((br, bi) => {
            const col = bi % 2;
            const row = Math.floor(bi / 2);
            const bx = 48 + col * (colW + 48);
            const by = 136 + row * 240;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(bx, by, colW, 214);
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 2;
            ctx.strokeRect(bx, by, colW, 214);
            ctx.fillStyle = br.color || '#0284c7';
            ctx.fillRect(bx, by, colW, 46);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 22px "Noto Sans Devanagari", system-ui, sans-serif';
            ctx.fillText(br.title.slice(0, 34), bx + 18, by + 31);
            ctx.fillStyle = '#1e293b';
            ctx.font = '500 19px "Noto Sans Devanagari", system-ui, sans-serif';
            let py = by + 78;
            br.points.slice(0, 4).forEach((pt) => {
              py = wrapCanvasText(ctx, `• ${pt}`, bx + 18, py, colW - 36, 26, 2) + 6;
            });
          });
        } else {
          const textMaxW = slideHasDiagram ? 690 : 1140;
          let y = 160;
          ctx.font = '500 26px "Noto Sans Devanagari", system-ui, sans-serif';
          const slideLines = slide.lines || [];
          slideLines.forEach((ln, li) => {
            ctx.fillStyle = '#0284c7';
            ctx.font = 'bold 26px system-ui, sans-serif';
            ctx.fillText(`${li + 1}.`, 48, y);
            ctx.fillStyle = '#0f172a';
            ctx.font = '500 25px "Noto Sans Devanagari", system-ui, sans-serif';
            y = wrapCanvasText(ctx, ln, 92, y, textMaxW - 44, 36, 3) + 20;
          });

          if (slide.formula) {
            const boxY = Math.min(y + 10, 560);
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(48, boxY - 30, textMaxW, 58);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2;
            ctx.strokeRect(48, boxY - 30, textMaxW, 58);
            ctx.fillStyle = '#78350f';
            ctx.font = 'bold 23px monospace';
            ctx.fillText(slide.formula.slice(0, slideHasDiagram ? 42 : 68), 66, boxY + 7);
            y = boxY + 52;
          }

          if (slide.summary && y < 630) {
            ctx.fillStyle = '#065f46';
            ctx.font = '600 21px "Noto Sans Devanagari", system-ui, sans-serif';
            wrapCanvasText(ctx, slide.summary, 48, Math.min(y + 10, 622), textMaxW, 30, 2);
          }

          if (slideHasDiagram) {
            const dx = 770;
            const dy = 136;
            const dw = 462;
            const dh = 470;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(dx, dy, dw, dh);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 2;
            ctx.strokeRect(dx, dy, dw, dh);
            const imgSrc = slide.imageUrl
              ? slide.imageUrl
              : slide.diagramSvg
                ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(slide.diagramSvg)}`
                : '';
            const loadedImg = imgSrc ? await loadImageSafe(imgSrc) : null;
            if (loadedImg) {
              const pad = 16;
              const availW = dw - pad * 2;
              const availH = dh - 56;
              const scale = Math.min(availW / (loadedImg.width || 1), availH / (loadedImg.height || 1));
              const rw = (loadedImg.width || 300) * scale;
              const rh = (loadedImg.height || 300) * scale;
              ctx.drawImage(loadedImg, dx + (dw - rw) / 2, dy + 42 + (availH - rh) / 2, rw, rh);
            }
            if (slide.diagramTitle) {
              ctx.fillStyle = '#334155';
              ctx.font = 'bold 18px "Noto Sans Devanagari", system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(slide.diagramTitle.slice(0, 34), dx + dw / 2, dy + 28);
              ctx.textAlign = 'left';
            }
          }
        }

        // Footer bar
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(0, 672, 1280, 48);
        ctx.fillStyle = '#475569';
        ctx.font = '600 17px system-ui, sans-serif';
        ctx.fillText('NIRAJ SmartStudy AI  •  Interactive Smart Whiteboard Notes', 48, 702);
        ctx.textAlign = 'right';
        ctx.fillText(`Language: ${slide.language || activeLanguage}  •  Page ${i + 1} of ${deck.length}`, 1232, 702);
        ctx.textAlign = 'left';

        const imgData = canvas.toDataURL('image/png');
        docPdf.addImage(imgData, 'PNG', 0, 0, 1280, 720);
      }

      const rawTitle = deck[0]?.title || 'niraj_smartboard';
      const pdfSlug = rawTitle
        .replace(/[^\p{L}\p{N}_\- ]+/gu, '')
        .trim()
        .replace(/\s+/g, '_')
        .slice(0, 44) || 'niraj_smartboard';
      docPdf.save(`${pdfSlug}_slides.pdf`);
    } catch (err) {
      console.warn('PDF export error:', err);
    } finally {
      window.setTimeout(() => setIsExportingPdf(false), 350);
    }
  }, [slides, lesson, activeLanguage, isExportingPdf]);

  useEffect(() => {
    if (saveSignal > 0 && !compact && (activeSlide || lesson)) {
      void handleSaveCurrentBoard();
    }
  }, [saveSignal, compact, activeSlide, lesson, handleSaveCurrentBoard]);

  useEffect(() => {
    if (downloadSignal > 0 && !compact && (activeSlide || lesson)) {
      void handleDownloadCurrentBoard();
    }
  }, [downloadSignal, compact, activeSlide, lesson, handleDownloadCurrentBoard]);

  useEffect(() => {
    if (pdfDownloadSignal > 0 && !compact && (slides.length > 0 || lesson)) {
      void handleDownloadSlidesPdf();
    }
  }, [pdfDownloadSignal, compact, slides.length, lesson, handleDownloadSlidesPdf]);

  const handleUndo = useCallback(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const prev = undoStackRef.current.pop();
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    if (!prev) {
      setHasDrawing(false);
      return;
    }
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, rect.width, rect.height);
    };
    img.src = prev;
    setHasDrawing(undoStackRef.current.length > 0);
  }, []);

  const getPointerPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (compact || !isDrawMode) return;
    ensureCanvasSize();
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    if (undoStackRef.current.length < 18) {
      undoStackRef.current.push(canvas.toDataURL('image/png'));
    } else {
      undoStackRef.current.shift();
      undoStackRef.current.push(canvas.toDataURL('image/png'));
    }
    isDrawingRef.current = true;
    const pt = getPointerPoint(e);
    lastPointRef.current = pt;
    strokeBoundsRef.current = { minX: e.clientX, maxX: e.clientX, minY: e.clientY, maxY: e.clientY };
    ctx.save();
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 22;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = penColor;
    }
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
    ctx.stroke();
    ctx.restore();
    setHasDrawing(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || compact || !isDrawMode) return;
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastPointRef.current) return;
    const pt = getPointerPoint(e);
    if (strokeBoundsRef.current) {
      strokeBoundsRef.current.minX = Math.min(strokeBoundsRef.current.minX, e.clientX);
      strokeBoundsRef.current.maxX = Math.max(strokeBoundsRef.current.maxX, e.clientX);
      strokeBoundsRef.current.minY = Math.min(strokeBoundsRef.current.minY, e.clientY);
      strokeBoundsRef.current.maxY = Math.max(strokeBoundsRef.current.maxY, e.clientY);
    }
    ctx.save();
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 22;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = penColor;
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.restore();
    lastPointRef.current = pt;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      drawCanvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {}

    // Detect which exact whiteboard line / formula / diagram was underlined or circled!
    const sb = strokeBoundsRef.current;
    strokeBoundsRef.current = null;
    const curSlide = activeSlide || lesson;
    if (sb && tool === 'pen' && curSlide && scrollAreaRef.current && sb.maxX - sb.minX > 26) {
      const midY = (sb.minY + sb.maxY) / 2;
      const lineEls = scrollAreaRef.current.querySelectorAll('[data-wb-line-idx]');
      for (const el of Array.from(lineEls)) {
        const r = el.getBoundingClientRect();
        if (midY >= r.top - 10 && midY <= r.bottom + 14) {
          const idx = Number(el.getAttribute('data-wb-line-idx'));
          const text = curSlide.lines[idx] || el.textContent?.trim() || '';
          if (text) {
            setUnderlinedInfo({ idx, text });
            onUnderlineHighlight?.(text);
            return;
          }
        }
      }
      const formulaEl = scrollAreaRef.current.querySelector('[data-wb-formula="true"]');
      if (formulaEl && curSlide.formula) {
        const r = formulaEl.getBoundingClientRect();
        if (midY >= r.top - 10 && midY <= r.bottom + 14) {
          setUnderlinedInfo({ idx: 'formula', text: curSlide.formula });
          onUnderlineHighlight?.(curSlide.formula);
          return;
        }
      }
      const diagEl = scrollAreaRef.current.querySelector('[data-wb-diagram="true"]');
      if (diagEl) {
        const r = diagEl.getBoundingClientRect();
        if (midY >= r.top && midY <= r.bottom) {
          const label = curSlide.diagramTitle || curSlide.title;
          setUnderlinedInfo({ idx: 'diagram', text: label });
          onUnderlineHighlight?.(label);
        }
      }
    }
  };

  const exportDrawingBase64Jpeg = useCallback((): string | null => {
    const src = drawCanvasRef.current;
    if (!src || !hasDrawing || src.width === 0 || src.height === 0) return null;
    const out = document.createElement('canvas');
    const maxW = 960;
    const scale = Math.min(1, maxW / src.width);
    out.width = Math.max(1, Math.round(src.width * scale));
    out.height = Math.max(1, Math.round(src.height * scale));
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(src, 0, 0, out.width, out.height);
    return out.toDataURL('image/jpeg', 0.86).split(',')[1] || null;
  }, [hasDrawing]);

  const handleCheckMyDrawing = useCallback(() => {
    if (!onInspectDrawing || checkingDrawing) return;
    const base64 = exportDrawingBase64Jpeg();
    if (!base64 && !underlinedInfo) return;
    setCheckingDrawing(true);
    onInspectDrawing(base64 || '', inputText.trim() || undefined, underlinedInfo?.text);
    setInputText('');
    window.setTimeout(() => setCheckingDrawing(false), 1800);
  }, [onInspectDrawing, checkingDrawing, exportDrawingBase64Jpeg, inputText, underlinedInfo]);

  // Smooth marker-by-marker line reveal when switching slides or receiving a new lesson
  useEffect(() => {
    if (!activeSlide || !activeSlide.lines.length) {
      setVisibleLinesCount(0);
      return;
    }
    setVisibleLinesCount(1);
    const total = activeSlide.lines.length;
    const timer = window.setInterval(() => {
      setVisibleLinesCount((prev) => {
        if (prev >= total) {
          window.clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, 260);
    return () => window.clearInterval(timer);
  }, [activeSlide?.id, activeSlide?.updatedAt, activeSlide?.lines.length]);

  const safeShapes = useMemo(() => {
    if (!activeSlide?.diagramShapes || !Array.isArray(activeSlide.diagramShapes)) return [];
    return activeSlide.diagramShapes.slice(0, 28);
  }, [activeSlide?.diagramShapes]);

  const safeDiagramSvgDataUri = useMemo(() => {
    const svg = activeSlide?.diagramSvg;
    if (typeof svg !== 'string' || !svg.includes('<svg')) return null;
    try {
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch {
      return null;
    }
  }, [activeSlide?.diagramSvg]);

  const hasDiagram = Boolean(activeSlide?.imageUrl) || Boolean(safeDiagramSvgDataUri) || safeShapes.length > 0;
  const hasMindMap = Boolean(activeSlide?.mindMap && activeSlide.mindMap.branches.length > 0);
  const displayLesson = activeSlide || lesson;

  const handleSubmit = (mode: 'notes' | 'solve' | 'diagram' | 'definition' | 'mindmap' = 'notes') => {
    const trimmed = inputText.trim();
    if (!trimmed || isLoading) return;
    setUnderlinedInfo(null);
    onRequestLesson(trimmed, mode);
    setInputText('');
  };

  return (
    <div
      translate="no"
      data-no-translate="true"
      className={`notranslate relative flex flex-col w-full h-full ${
        compact ? 'min-h-0 p-1.5 sm:p-2' : 'min-h-[260px] p-2 sm:p-2.5'
      } rounded-2xl bg-[#18212f] shadow-[0_18px_50px_rgba(0,0,0,0.55)] border border-slate-700/80 overflow-hidden ${className}`}
    >
      {/* Smart TV / Digital Whiteboard Display Surface */}
      <div className="notranslate relative flex-1 flex flex-col rounded-xl bg-[#fbfcfe] text-slate-900 overflow-hidden border border-slate-300/80">
        {/* Subtle ruled whiteboard dot-grid pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.42]"
          style={{
            backgroundImage: 'radial-gradient(#cbd5e1 0.9px, transparent 0.9px)',
            backgroundSize: '20px 20px',
          }}
        />

        {/* Eraser sweep animation when clearing */}
        <AnimatePresence>
          {isClearing && (
            <motion.div
              key="board-eraser-sweep"
              initial={{ x: '-110%', opacity: 0.95 }}
              animate={{ x: '115%', opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-y-0 w-32 z-30 flex items-center justify-center bg-gradient-to-r from-white/0 via-white/95 to-white/70"
            >
              <div className="w-6 h-[86%] rounded-lg bg-slate-800 border-2 border-slate-600 shadow-xl flex flex-col items-center justify-center gap-2">
                <div className="w-1.5 h-16 rounded-full bg-amber-400" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top Smart Board Toolbar */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 bg-slate-100/95 border-b border-slate-200 shrink-0">
          <div className="min-w-0 flex items-center gap-1.5 sm:gap-2">
            <PenLine className="w-4 h-4 text-sky-700 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-[125px] sm:max-w-[230px]">
              {displayLesson?.title || `Smart Whiteboard · ${speakerName}`}
            </span>
            {slides.length > 0 && !compact && (
              <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-sky-100 border border-sky-200 text-sky-800 text-[10px] font-bold tabular-nums">
                {activeSlideIdx + 1}/{slides.length}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!compact && onInspectDrawing && (
              <button
                type="button"
                onClick={() => {
                  setIsDrawMode((on) => !on);
                  setTool('pen');
                }}
                className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer whitespace-nowrap transition ${
                  isDrawMode
                    ? 'bg-sky-600 border-sky-700 text-white shadow-sm'
                    : 'bg-white hover:bg-sky-50 border-slate-300 text-slate-700'
                }`}
                title="Write or Draw on Whiteboard"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{isDrawMode ? 'Drawing' : 'Write'}</span>
              </button>
            )}
            {!compact && hasDrawing && onInspectDrawing && (
              <button
                type="button"
                onClick={handleCheckMyDrawing}
                disabled={checkingDrawing}
                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-sm"
                title="Ask AI Teacher to check your writing & steps"
              >
                {checkingDrawing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Check</span>
              </button>
            )}
            {!compact && lesson && onSaveBoard && (
              <button
                type="button"
                onClick={() => void handleSaveCurrentBoard()}
                disabled={isSaving}
                className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer whitespace-nowrap transition ${
                  justSaved
                    ? 'bg-emerald-600 border-emerald-700 text-white'
                    : 'bg-white hover:bg-emerald-50 border-slate-300 text-emerald-700'
                }`}
                title="Save Whiteboard Notes (नोट्स सेव करें)"
              >
                {justSaved ? (
                  <Check className="w-3.5 h-3.5" />
                ) : isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <BookmarkPlus className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">{justSaved ? 'Saved' : 'Save'}</span>
              </button>
            )}
            {!compact && displayLesson && (
              <button
                type="button"
                onClick={() => void handleDownloadCurrentBoard()}
                disabled={isDownloading}
                className="min-h-[30px] px-2 py-1 rounded-lg bg-white hover:bg-sky-50 border border-slate-300 text-sky-700 text-[11px] font-bold flex items-center gap-1 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                title="Download Current Slide Image (चित्र डाउनलोड करें)"
              >
                {isDownloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline">Image</span>
              </button>
            )}
            {!compact && (slides.length > 0 || displayLesson) && (
              <button
                type="button"
                onClick={() => void handleDownloadSlidesPdf()}
                disabled={isExportingPdf}
                className="min-h-[30px] px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 border border-rose-700 text-white text-[11px] font-bold flex items-center gap-1 disabled:opacity-50 cursor-pointer whitespace-nowrap shadow-sm"
                title="Download ALL Slides as PDF (सभी स्लाइड PDF में डाउनलोड करें)"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClearAll}
              disabled={!lesson && !isLoading && !hasDrawing}
              className="min-h-[30px] px-2 py-1 rounded-lg bg-white hover:bg-slate-200/80 border border-slate-300 text-slate-700 text-[11px] font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              title="Clear Board (बोर्ड साफ करो)"
            >
              <Eraser className="w-3.5 h-3.5 text-rose-600" />
              <span className="hidden sm:inline">Clear</span>
            </button>
            {onCloseBoard && (
              <button
                type="button"
                onClick={onCloseBoard}
                className="min-h-[30px] w-7 sm:w-8 rounded-lg bg-white hover:bg-slate-200/80 border border-slate-300 text-slate-700 flex items-center justify-center cursor-pointer"
                title="Minimize Smart Board"
                aria-label="Minimize Smart Board"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Drawing Sub-Toolbar (visible only when Write mode is active in full view) */}
        {!compact && isDrawMode && (
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-sky-50/90 border-b border-sky-200 text-xs shrink-0">
            <div className="flex items-center gap-1.5">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setTool('pen');
                    setPenColor(c.value);
                  }}
                  title={c.label}
                  className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                    tool === 'pen' && penColor === c.value
                      ? 'scale-110 border-slate-900 shadow'
                      : 'border-white shadow-sm'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
              <button
                type="button"
                onClick={() => setTool('eraser')}
                className={`px-2 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                  tool === 'eraser'
                    ? 'bg-slate-800 border-slate-900 text-white'
                    : 'bg-white border-slate-300 text-slate-700'
                }`}
              >
                <Eraser className="w-3 h-3" />
                <span>Eraser</span>
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={!hasDrawing}
                className="px-2 py-1 rounded-md bg-white border border-slate-300 text-slate-700 disabled:opacity-40 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                title="Undo last stroke"
              >
                <Undo2 className="w-3 h-3" />
                <span className="hidden sm:inline">Undo</span>
              </button>
            </div>
            <span className="text-[10px] sm:text-[11px] font-semibold text-sky-900">
              Likhkar &ldquo;Check&rdquo; dabayein — {speakerName} sahi/galat batayenge!
            </span>
          </div>
        )}

        {/* Main Marker Writing Canvas + Student Freehand Layer */}
        <div
          ref={scrollAreaRef}
          className={`relative z-10 flex-1 min-h-0 overflow-y-auto ${compact ? 'px-2.5 sm:px-4 py-2' : 'px-4 sm:px-6 py-3 sm:py-4'}`}
        >
          {/* Floating "Explain underlined text" chip */}
          {!compact && underlinedInfo && onInspectDrawing && (
            <div className="sticky top-0 z-30 mb-2 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-100 border border-amber-400 shadow-sm text-xs text-amber-950">
              <span className="truncate font-semibold">
                Underlined: &ldquo;{underlinedInfo.text.slice(0, 48)}&rdquo;
              </span>
              <button
                type="button"
                onClick={handleCheckMyDrawing}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
              >
                Samjhein
              </button>
            </div>
          )}
          {/* Student Freehand Drawing Layer */}
          {!compact && (isDrawMode || hasDrawing) && (
            <canvas
              ref={drawCanvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`absolute inset-0 w-full h-full z-20 touch-none ${
                isDrawMode ? (tool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair') : 'pointer-events-none'
              }`}
            />
          )}

          {isLoading ? (
            <div className={`h-full ${compact ? 'min-h-[80px] gap-1.5' : 'min-h-[160px] gap-2.5'} flex flex-col items-center justify-center text-slate-600`}>
              <Loader2 className={`${compact ? 'w-5 h-5' : 'w-7 h-7'} animate-spin text-sky-600`} />
              <div className="text-[11px] sm:text-xs font-semibold text-center">
                {speakerName} board par {activeLanguage} mein likh rahe hain...
              </div>
            </div>
          ) : !displayLesson ? (
            <div className={`h-full ${compact ? 'min-h-[76px] gap-1.5 py-1' : 'min-h-[150px] gap-3'} flex flex-col items-center justify-center text-center px-2 ${isDrawMode || hasDrawing ? 'opacity-25 pointer-events-none select-none' : ''}`}>
              <div className={`${compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'} font-bold text-slate-800`}>
                {compact ? 'Smart Whiteboard Ready' : 'Interactive Classroom Whiteboard'}
              </div>
              {!compact && (
                <p className="text-xs text-slate-500 max-w-md leading-relaxed">
                  <strong>Write</strong> button dabakar khud board par sawal ya diagram likhein aur <strong>Check</strong> dabakar {speakerName} se poochein — sahi/galat aur agla step live batayenge! Ya bolein:{' '}
                  <strong className="text-slate-700">&ldquo;बोर्ड पर समझाओ&rdquo;</strong> /{' '}
                  <strong className="text-slate-700">&ldquo;अगली स्लाइड&rdquo;</strong> /{' '}
                  <strong className="text-slate-700">&ldquo;PDF डाउनलोड करो&rdquo;</strong>.
                </p>
              )}
              <div className={`flex flex-wrap items-center justify-center ${compact ? 'gap-1.5' : 'gap-2 pt-1'}`}>
                <button
                  type="button"
                  onClick={() => onRequestLesson('प्रकाश संश्लेषण (Photosynthesis)', 'diagram')}
                  className={`${compact ? 'px-2 py-1 text-[10px]' : 'px-3 py-1.5 text-xs'} rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 font-semibold cursor-pointer whitespace-nowrap`}
                >
                  {activeLanguage === 'Hindi' ? 'प्रकाश संश्लेषण' : 'Photosynthesis'}
                </button>
                <button
                  type="button"
                  onClick={() => onRequestLesson('Solve 2x + 6 = 18 step by step', 'solve')}
                  className={`${compact ? 'px-2 py-1 text-[10px]' : 'px-3 py-1.5 text-xs'} rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-semibold cursor-pointer whitespace-nowrap`}
                >
                  Solve 2x+6=18
                </button>
                {!compact && (
                  <button
                    type="button"
                    onClick={() => onRequestLesson(activeLanguage === 'Hindi' ? 'मानव हृदय' : 'Human Heart', 'mindmap')}
                    className="px-3 py-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-900 text-xs font-semibold cursor-pointer whitespace-nowrap flex items-center gap-1"
                  >
                    <Network className="w-3.5 h-3.5" />
                    Mind Map
                  </button>
                )}
              </div>
            </div>
          ) : hasMindMap && displayLesson.mindMap ? (
            <div className="space-y-3 pb-2">
              <div className="flex flex-col items-center justify-center py-2 px-4 rounded-2xl bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 text-white shadow-md">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  {displayLesson.mindMap.subtitle || 'Exam Mind Map'}
                </span>
                <span className="text-sm sm:text-base font-black text-center">
                  {displayLesson.mindMap.centerTitle}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {displayLesson.mindMap.branches.map((branch, bIdx) => {
                  const accent = branch.color || '#0284c7';
                  return (
                    <div
                      key={`${displayLesson.updatedAt}-mm-${bIdx}`}
                      data-wb-line-idx={bIdx}
                      className={`rounded-xl border bg-white shadow-sm overflow-hidden ${
                        underlinedInfo?.idx === bIdx ? 'ring-2 ring-amber-400 border-amber-400' : 'border-slate-200'
                      }`}
                    >
                      <div
                        className="px-3 py-1.5 text-white text-xs font-bold flex items-center justify-between"
                        style={{ backgroundColor: accent }}
                      >
                        <span className="truncate">{branch.title}</span>
                        <span className="text-[10px] opacity-85">{bIdx + 1}</span>
                      </div>
                      <ul className="px-3 py-2 space-y-1 text-xs text-slate-800 leading-snug">
                        {branch.points.map((pt, pIdx) => (
                          <li key={pIdx} className="flex items-start gap-1.5">
                            <span
                              className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                              style={{ backgroundColor: accent }}
                            />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
              {displayLesson.summary && (
                <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                  {displayLesson.summary}
                </p>
              )}
            </div>
          ) : (
            <div className={`grid gap-4 h-full ${hasDiagram ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
              {/* Marker-Written Notes & Steps */}
              <div className={`space-y-2.5 ${hasDiagram ? 'lg:col-span-7' : ''}`}>
                {displayLesson.lines.length === 0 ? (
                  <div className="h-full min-h-[120px] flex flex-col items-center justify-center text-center text-slate-400 text-xs gap-1.5 px-4">
                    <span className="font-bold text-slate-600">
                      {activeLanguage === 'Hindi' ? `स्लाइड ${activeSlideIdx + 1} खाली है` : `Slide ${activeSlideIdx + 1} is empty`}
                    </span>
                    <span>
                      {activeLanguage === 'Hindi'
                        ? 'नीचे लिखें या बोलें — मैं इस नई स्लाइड पर नोट्स या चित्र बना दूँगा।'
                        : 'Type below or speak to write notes or diagrams on this new slide.'}
                    </span>
                  </div>
                ) : (
                  <ol className="space-y-2 text-[13px] sm:text-[15px] leading-relaxed font-medium text-slate-800">
                    {displayLesson.lines.slice(0, visibleLinesCount).map((line, idx) => (
                      <motion.li
                        key={`${displayLesson.updatedAt}-${activeSlideIdx}-${idx}`}
                        data-wb-line-idx={idx}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.25, ease: 'easeOut' }}
                        className={`flex items-start gap-2 rounded-lg px-1.5 py-0.5 transition ${
                          underlinedInfo?.idx === idx ? 'bg-amber-100/90 ring-1 ring-amber-400' : ''
                        }`}
                      >
                        <span className="shrink-0 mt-0.5 text-xs font-bold tabular-nums text-sky-700 w-5">
                          {idx + 1}.
                        </span>
                        <span className="whitespace-pre-wrap break-words">{line}</span>
                      </motion.li>
                    ))}
                  </ol>
                )}

                {displayLesson.formula && visibleLinesCount >= Math.min(2, displayLesson.lines.length) && (
                  <motion.div
                    data-wb-formula="true"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.28 }}
                    className={`mt-3 px-3.5 py-2.5 rounded-xl bg-amber-50 border text-slate-900 font-mono text-xs sm:text-sm font-bold inline-block max-w-full break-words ${
                      underlinedInfo?.idx === 'formula' ? 'border-amber-500 ring-2 ring-amber-300' : 'border-amber-300'
                    }`}
                  >
                    {displayLesson.formula}
                  </motion.div>
                )}

                {displayLesson.summary && visibleLinesCount >= displayLesson.lines.length && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="mt-2 pt-2 border-t border-slate-200 text-xs sm:text-[13px] text-emerald-800 font-semibold"
                  >
                    {displayLesson.summary}
                  </motion.p>
                )}
              </div>

              {/* Textbook Diagram Board Panel */}
              {hasDiagram && (
                <div className="lg:col-span-5 flex flex-col justify-center" data-wb-diagram="true">
                  <div className={`rounded-xl bg-white border p-2.5 shadow-sm ${
                    underlinedInfo?.idx === 'diagram' ? 'border-amber-500 ring-2 ring-amber-300' : 'border-slate-200'
                  }`}>
                    {displayLesson.diagramTitle && (
                      <div className="text-[11px] font-bold text-slate-700 mb-1.5 text-center truncate">
                        {displayLesson.diagramTitle}
                      </div>
                    )}
                    {displayLesson.imageUrl ? (
                      <img
                        src={displayLesson.imageUrl}
                        alt={displayLesson.diagramTitle || displayLesson.title}
                        className="w-full h-auto max-h-[340px] object-contain rounded-lg bg-white"
                      />
                    ) : safeDiagramSvgDataUri ? (
                      <img
                        src={safeDiagramSvgDataUri}
                        alt={displayLesson.diagramTitle || displayLesson.title}
                        className="w-full h-auto max-h-[320px] object-contain rounded-lg bg-white"
                      />
                    ) : (
                    <svg
                      viewBox="0 0 360 230"
                      className="w-full h-auto max-h-[210px]"
                      role="img"
                      aria-label={displayLesson.diagramTitle || displayLesson.title}
                    >
                      <defs>
                        <marker
                          id="wb-arrow"
                          markerWidth="8"
                          markerHeight="8"
                          refX="7"
                          refY="4"
                          orient="auto"
                        >
                          <path d="M0,0 L8,4 L0,8 Z" fill="#0284c7" />
                        </marker>
                      </defs>
                      {safeShapes.map((shape, idx) => {
                        const stroke = safeColor(shape.color, '#0f172a');
                        const fill = safeColor(shape.fill, 'none');
                        const sw = safeNum(shape.strokeWidth, 1, 8, 2.2);
                        const delay = Math.min(idx * 0.08, 1.2);

                        if (shape.kind === 'circle') {
                          return (
                            <motion.circle
                              key={idx}
                              cx={safeNum(shape.x, 0, 360, 180)}
                              cy={safeNum(shape.y, 0, 230, 115)}
                              r={safeNum(shape.r, 2, 110, 36)}
                              stroke={stroke}
                              fill={fill}
                              strokeWidth={sw}
                              initial={{ pathLength: 0, opacity: 0 }}
                              animate={{ pathLength: 1, opacity: 1 }}
                              transition={{ duration: 0.45, delay }}
                            />
                          );
                        }
                        if (shape.kind === 'ellipse') {
                          return (
                            <motion.ellipse
                              key={idx}
                              cx={safeNum(shape.x, 0, 360, 180)}
                              cy={safeNum(shape.y, 0, 230, 115)}
                              rx={safeNum(shape.rx, 2, 160, 50)}
                              ry={safeNum(shape.ry, 2, 100, 28)}
                              stroke={stroke}
                              fill={fill}
                              strokeWidth={sw}
                              initial={{ pathLength: 0, opacity: 0 }}
                              animate={{ pathLength: 1, opacity: 1 }}
                              transition={{ duration: 0.45, delay }}
                            />
                          );
                        }
                        if (shape.kind === 'rect') {
                          return (
                            <motion.rect
                              key={idx}
                              x={safeNum(shape.x, 0, 355, 60)}
                              y={safeNum(shape.y, 0, 225, 50)}
                              width={safeNum(shape.w, 4, 340, 100)}
                              height={safeNum(shape.h, 4, 210, 60)}
                              rx={6}
                              stroke={stroke}
                              fill={fill}
                              strokeWidth={sw}
                              initial={{ pathLength: 0, opacity: 0 }}
                              animate={{ pathLength: 1, opacity: 1 }}
                              transition={{ duration: 0.45, delay }}
                            />
                          );
                        }
                        if (shape.kind === 'triangle') {
                          const pts = safePoints(shape.points) || '180,35 90,185 270,185';
                          return (
                            <motion.polygon
                              key={idx}
                              points={pts}
                              stroke={stroke}
                              fill={fill}
                              strokeWidth={sw}
                              initial={{ pathLength: 0, opacity: 0 }}
                              animate={{ pathLength: 1, opacity: 1 }}
                              transition={{ duration: 0.5, delay }}
                            />
                          );
                        }
                        if (shape.kind === 'line' || shape.kind === 'arrow') {
                          return (
                            <motion.line
                              key={idx}
                              x1={safeNum(shape.x1, 0, 360, 40)}
                              y1={safeNum(shape.y1, 0, 230, 115)}
                              x2={safeNum(shape.x2, 0, 360, 220)}
                              y2={safeNum(shape.y2, 0, 230, 115)}
                              stroke={stroke}
                              strokeWidth={sw}
                              markerEnd={shape.kind === 'arrow' ? 'url(#wb-arrow)' : undefined}
                              initial={{ pathLength: 0, opacity: 0 }}
                              animate={{ pathLength: 1, opacity: 1 }}
                              transition={{ duration: 0.35, delay }}
                            />
                          );
                        }
                        if (shape.kind === 'path') {
                          const d = safePathD(shape.d);
                          if (!d) return null;
                          return (
                            <motion.path
                              key={idx}
                              d={d}
                              stroke={stroke}
                              fill={fill}
                              strokeWidth={sw}
                              initial={{ pathLength: 0, opacity: 0 }}
                              animate={{ pathLength: 1, opacity: 1 }}
                              transition={{ duration: 0.5, delay }}
                            />
                          );
                        }
                        if (shape.kind === 'label' && shape.text) {
                          return (
                            <motion.text
                              key={idx}
                              x={safeNum(shape.x, 4, 356, 180)}
                              y={safeNum(shape.y, 12, 224, 115)}
                              fill={safeColor(shape.color, '#0f172a')}
                              fontSize={safeNum(shape.fontSize, 9, 20, 12)}
                              fontWeight="700"
                              textAnchor="middle"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ duration: 0.25, delay }}
                            >
                              {String(shape.text).slice(0, 36)}
                            </motion.text>
                          );
                        }
                        return null;
                      })}
                    </svg>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Slide Navigation Bar (Smart Multi-Slide Deck Control) */}
        {!compact && slides.length > 0 && (
          <div className="relative z-20 flex items-center justify-between gap-2 px-2.5 sm:px-3.5 py-1.5 bg-slate-50 border-t border-slate-200 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={activeSlideIdx <= 0}
                onClick={() => goToSlide(activeSlideIdx - 1, true)}
                className="min-h-[28px] px-2 rounded-lg bg-white hover:bg-sky-50 border border-slate-300 text-slate-700 disabled:opacity-35 text-[11px] font-bold flex items-center gap-0.5 cursor-pointer"
                title="Previous Slide (पिछली स्लाइड)"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Prev</span>
              </button>
              <div className="flex items-center gap-1 overflow-x-auto max-w-[160px] sm:max-w-[280px] px-1">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goToSlide(idx, true)}
                    className={`min-w-[24px] h-[24px] px-1.5 rounded-md text-[10px] font-bold tabular-nums border cursor-pointer transition shrink-0 ${
                      idx === activeSlideIdx
                        ? 'bg-sky-600 border-sky-700 text-white shadow-sm'
                        : 'bg-white border-slate-300 text-slate-600 hover:bg-sky-50'
                    }`}
                    title={`Slide ${idx + 1}`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={activeSlideIdx >= slides.length - 1}
                onClick={() => goToSlide(activeSlideIdx + 1, true)}
                className="min-h-[28px] px-2 rounded-lg bg-white hover:bg-sky-50 border border-slate-300 text-slate-700 disabled:opacity-35 text-[11px] font-bold flex items-center gap-0.5 cursor-pointer"
                title="Next Slide (अगली स्लाइड)"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleAddBlankSlide}
                className="min-h-[28px] px-2 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Add New Slide (नई स्लाइड जोड़ें)"
              >
                <Plus className="w-3 h-3" />
                <span>Slide</span>
              </button>
              {slides.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteCurrentSlide}
                  className="min-h-[28px] w-[28px] rounded-lg bg-white hover:bg-rose-50 border border-slate-300 text-rose-600 flex items-center justify-center cursor-pointer"
                  title="Delete Current Slide"
                  aria-label="Delete Current Slide"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Quick Board Prompt Input Bar */}
        <div className={`relative z-20 ${compact ? 'px-2 py-1.5 gap-1' : 'px-2.5 sm:px-3.5 py-2 gap-1.5'} bg-slate-100/95 border-t border-slate-200 flex items-center shrink-0`}>
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (hasDrawing && onInspectDrawing && !inputText.trim()) {
                  handleCheckMyDrawing();
                } else {
                  handleSubmit('notes');
                }
              }
            }}
            placeholder={
              compact
                ? `Ask board (${activeLanguage})...`
                : hasDrawing
                  ? 'Optional question about your writing, ya seedhe Check dabayein...'
                  : `Topic, math sawal, ya diagram (${activeLanguage})...`
            }
            className={`flex-1 min-w-0 ${compact ? 'min-h-[30px] px-2 text-[11px]' : 'min-h-[34px] px-3 text-xs sm:text-[13px]'} rounded-lg bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500`}
          />
          <button
            type="button"
            disabled={!inputText.trim() || isLoading}
            onClick={() => handleSubmit('solve')}
            title="Solve Step-by-Step"
            className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Sigma className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Solve</span>
          </button>
          <button
            type="button"
            disabled={!inputText.trim() || isLoading}
            onClick={() => handleSubmit('diagram')}
            title="Draw Diagram"
            className="min-h-[34px] px-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Shapes className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Diagram</span>
          </button>
          <button
            type="button"
            disabled={!inputText.trim() || isLoading}
            onClick={() => handleSubmit('notes')}
            title="Write on Board"
            className="min-h-[34px] px-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            {inputText.trim() ? <Send className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Realistic Aluminum Marker & Eraser Tray */}
      {!compact && (
        <div className="mt-1.5 h-2.5 flex items-center justify-center gap-3 px-4 shrink-0" aria-hidden="true">
          <div className="h-1.5 w-10 rounded-full bg-sky-500/85 shadow-sm" />
          <div className="h-1.5 w-10 rounded-full bg-emerald-500/85 shadow-sm" />
          <div className="h-1.5 w-10 rounded-full bg-rose-500/85 shadow-sm" />
          <div className="h-2 w-12 rounded-sm bg-slate-500 border border-slate-400/50" />
        </div>
      )}
    </div>
  );
};

export default ClassroomSmartBoard;
