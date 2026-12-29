import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Download,
  Share2,
  Sparkles,
  Upload,
  Search,
  ChevronDown,
  ChevronUp,
  Loader2,
  BookmarkPlus,
  Check,
  CheckCircle2,
  AlertCircle,
  Globe2,
  GraduationCap,
  FileCheck2,
  X,
  ListChecks,
  AlignLeft,
  Zap,
  HelpCircle,
  ExternalLink,
  Eye,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { analyzePdfDocument, PdfAnalysisResult } from '../lib/gemini';
import { saveStudyNote } from '../lib/studyUtils';
import {
  downloadStudyContentAsPdf,
  formatPdfBytes,
  shareStudyItem,
  triggerDirectPdfDownload,
} from '../lib/studyNotesPdf';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { PdfPreviewPayload, StudyPdfPreviewModal } from './StudyPdfPreviewModal';
import {
  extractGoogleDriveId,
  getDriveDownloadUrl,
  getDrivePreviewUrl,
  getDriveViewUrl,
  isGoogleDriveUrl,
} from '../data/class12DrivePdfs';

export interface StudyNoteLibraryItem {
  id: string;
  type: 'note' | 'pyq';
  classLevel: string;
  subject: string;
  chapter: string;
  title: string;
  yearLabel?: string;
  board?: string;
  summary: string;
  content: string;
  keyPoints: string[];
  pdfUrl?: string;
  pdfFileName?: string;
  pdfOriginalName?: string;
  pdfSizeBytes?: number;
  builtIn: boolean;
  createdAt: string;
}

const MAX_UPLOAD_PDF_BYTES = 10 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read PDF file.'));
    };
    reader.onerror = () => reject(new Error('Could not read PDF file.'));
    reader.readAsDataURL(file);
  });
}

function renderFormattedText(text: string): React.ReactNode {
  return text.split(/\r?\n/).map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={idx} className="h-2" />;
    if (/^###\s+/.test(trimmed)) {
      return (
        <h4
          key={idx}
          className="text-sm font-black text-indigo-700 dark:text-indigo-300 mt-3 mb-1"
        >
          {trimmed.replace(/^###\s+/, '').replace(/\*\*/g, '')}
        </h4>
      );
    }
    if (/^[-*•]\s+/.test(trimmed)) {
      const cleaned = trimmed.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '');
      return (
        <p key={idx} className="text-xs sm:text-sm text-gray-700 dark:text-gray-200 pl-3 leading-relaxed">
          • {cleaned}
        </p>
      );
    }
    return (
      <p key={idx} className="text-xs sm:text-sm text-gray-700 dark:text-gray-200 leading-relaxed">
        {trimmed.replace(/\*\*/g, '')}
      </p>
    );
  });
}

export const StudyNotesPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();

  const [activeTab, setActiveTab] = useState<'notes' | 'pyq' | 'pdf_ai'>('notes');
  const [items, setItems] = useState<StudyNoteLibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<string>(() => aiLanguage || 'Hindi');
  const [showLangModal, setShowLangModal] = useState(false);
  const isHiNoteLang = /hindi|hinglish|हिंदी|हिन्दी/i.test(language);

  // Filters
  const [classFilter, setClassFilter] = useState<string>('All');
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [busyPdfId, setBusyPdfId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // PDF Send & AI Summary tab state
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedPdfFile, setSelectedPdfFile] = useState<File | null>(null);
  const [selectedPdfDataUrl, setSelectedPdfDataUrl] = useState<string | null>(null);
  const [analyzingPdf, setAnalyzingPdf] = useState(false);
  const [analysis, setAnalysis] = useState<PdfAnalysisResult | null>(null);
  const [analysisSourceLabel, setAnalysisSourceLabel] = useState<string>('');
  const [analysisSaved, setAnalysisSaved] = useState(false);
  const [previewPayload, setPreviewPayload] = useState<PdfPreviewPayload | null>(null);
  const [previewDownloading, setPreviewDownloading] = useState(false);

  const flash = useCallback((type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/study-notes', { cache: 'no-store' });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) throw new Error(data?.error || 'Failed to load Study Notes.');
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (err: any) {
      flash('err', err?.message || 'Could not load Study Notes right now.');
    } finally {
      setLoading(false);
    }
  }, [flash]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const tabItems = useMemo(() => {
    const targetType = activeTab === 'pyq' ? 'pyq' : 'note';
    return items.filter((i) => i.type === targetType);
  }, [items, activeTab]);

  const availableClasses = useMemo(() => {
    const s = new Set<string>(['All', 'Class 10', 'Class 12']);
    tabItems.forEach((i) => s.add(i.classLevel));
    return Array.from(s);
  }, [tabItems]);

  const availableSubjects = useMemo(() => {
    const s = new Set<string>(['All']);
    tabItems
      .filter((i) => classFilter === 'All' || i.classLevel === classFilter)
      .forEach((i) => s.add(i.subject));
    return Array.from(s);
  }, [tabItems, classFilter]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tabItems.filter((item) => {
      if (classFilter !== 'All' && item.classLevel !== classFilter) return false;
      if (subjectFilter !== 'All' && item.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.chapter.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q)
      );
    });
  }, [tabItems, classFilter, subjectFilter, searchQuery]);

  const groupedByClassAndSubject = useMemo(() => {
    const map = new Map<string, StudyNoteLibraryItem[]>();
    for (const item of filteredItems) {
      const key = `${item.classLevel} · ${item.subject}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    }
    return Array.from(map.entries());
  }, [filteredItems]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDownloadItemPdf = async (item: StudyNoteLibraryItem) => {
    setBusyPdfId(item.id);
    try {
      if (item.pdfUrl && isGoogleDriveUrl(item.pdfUrl)) {
        const driveId = extractGoogleDriveId(item.pdfUrl);
        if (driveId) {
          const anchor = document.createElement('a');
          anchor.href = getDriveDownloadUrl(driveId);
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
          flash('ok', isHiNoteLang ? 'PDF डाउनलोड खुल रहा है...' : 'Opening PDF download...');
          return;
        }
      }
      if (item.pdfUrl) {
        await triggerDirectPdfDownload(item.pdfUrl, item.pdfOriginalName || `${item.title}.pdf`);
        flash('ok', `Downloading "${item.pdfOriginalName || item.title}"`);
      } else {
        await downloadStudyContentAsPdf({
          title: item.title,
          subtitle: item.chapter,
          metaLine: `${item.classLevel} · ${item.subject}${item.yearLabel ? ` · ${item.yearLabel}` : ''} · ${item.board || 'UP/CBSE'}`,
          keyPoints: item.keyPoints,
          bodyText: item.content || item.summary,
          fileName: `${item.classLevel}_${item.subject}_${item.title}`,
        });
        flash('ok', 'PDF downloaded successfully!');
      }
    } catch {
      flash('err', 'Could not generate PDF. Please try again.');
    } finally {
      setBusyPdfId(null);
    }
  };

  const handleShareItem = async (item: StudyNoteLibraryItem) => {
    const res = await shareStudyItem({
      title: `${item.classLevel} ${item.subject} — ${item.title}`,
      text: `${item.chapter}\n${item.summary}\n\nShared via NIRAJ SmartStudy AI`,
      url: item.pdfUrl || '/study-notes',
    });
    if (res === 'copied') flash('ok', 'Link & note summary copied to share!');
    else if (res === 'shared') flash('ok', 'Shared successfully!');
  };

  const handleSaveItemToMyNotes = async (item: StudyNoteLibraryItem) => {
    try {
      const content = [
        `## ${item.title}`,
        `**${item.classLevel} · ${item.subject}** — ${item.chapter}`,
        item.yearLabel ? `**Exam Tag:** ${item.yearLabel}` : '',
        '',
        item.summary,
        '',
        item.keyPoints.length ? '### Key Points\n' + item.keyPoints.map((p) => `- ${p}`).join('\n') : '',
        '',
        item.content,
      ]
        .filter(Boolean)
        .join('\n');

      await saveStudyNote({
        user,
        title: `[Study Notes] ${item.title}`,
        content,
        subject: `${item.classLevel} ${item.subject}`,
        tags: ['study-notes', item.type, item.classLevel.toLowerCase().replace(/\s+/g, '-')],
      });
      setSavedIds((prev) => ({ ...prev, [item.id]: true }));
      flash('ok', 'Saved to your Notes!');
    } catch {
      flash('err', 'Could not save note right now.');
    }
  };

  const handleAnalyzeLibraryItem = async (item: StudyNoteLibraryItem) => {
    setActiveTab('pdf_ai');
    setAnalyzingPdf(true);
    setAnalysis(null);
    setAnalysisSaved(false);
    setAnalysisSourceLabel(`${item.classLevel} · ${item.subject} — ${item.title}`);
    try {
      const result = await analyzePdfDocument({
        pdfFileName: item.pdfFileName,
        textContent: !item.pdfFileName
          ? `${item.title}\n${item.chapter}\n${item.summary}\n${item.keyPoints.join('\n')}\n${item.content}`
          : undefined,
        fileName: item.pdfOriginalName || item.title,
        language,
      });
      setAnalysis(result);
    } catch (err: any) {
      flash('err', err?.message || 'AI could not summarize this document right now.');
    } finally {
      setAnalyzingPdf(false);
    }
  };

  const handlePdfPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      flash('err', 'Please select a valid PDF file (.pdf).');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_UPLOAD_PDF_BYTES) {
      flash('err', 'PDF must be 10 MB or smaller.');
      e.target.value = '';
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setSelectedPdfFile(file);
      setSelectedPdfDataUrl(dataUrl);
      setAnalysis(null);
      setAnalysisSaved(false);
      setAnalysisSourceLabel(file.name);
      flash('ok', `PDF ready: "${file.name}". Click "Explain PDF with AI" below!`);
    } catch (err: any) {
      flash('err', err?.message || 'Failed to read PDF.');
    }
  };

  const handleAnalyzeUploadedPdf = async () => {
    if (!selectedPdfDataUrl || !selectedPdfFile) {
      flash('err', 'Please select or send a PDF file first.');
      return;
    }
    if (!navigator.onLine) {
      flash('err', 'Internet connection is required for AI PDF analysis.');
      return;
    }
    setAnalyzingPdf(true);
    setAnalysis(null);
    setAnalysisSaved(false);
    try {
      const result = await analyzePdfDocument({
        pdfDataUrl: selectedPdfDataUrl,
        fileName: selectedPdfFile.name,
        language,
      });
      setAnalysis(result);
      flash('ok', 'PDF analyzed! See key points, summary & short brief below.');
    } catch (err: any) {
      flash('err', err?.message || 'Could not analyze PDF. Please try a smaller/clearer PDF.');
    } finally {
      setAnalyzingPdf(false);
    }
  };

  const buildItemPreviewPayload = (item: StudyNoteLibraryItem): PdfPreviewPayload => {
    const driveId = isGoogleDriveUrl(item.pdfUrl) ? extractGoogleDriveId(item.pdfUrl) : null;
    return {
      title: item.title,
      subtitle: item.chapter,
      metaLine: `${item.classLevel} · ${item.subject}${item.yearLabel ? ` · ${item.yearLabel}` : ''} · ${item.board || 'UP/CBSE'}`,
      keyPoints: item.keyPoints || [],
      bodyText: item.content || item.summary,
      fileName: `${item.classLevel}_${item.subject}_${item.title}`,
      pdfUrl: driveId ? getDrivePreviewUrl(driveId) : item.pdfUrl,
      downloadUrl: driveId ? getDriveDownloadUrl(driveId) : undefined,
      externalUrl: driveId ? getDriveViewUrl(driveId) : undefined,
      isHindi: isHiNoteLang || /[\u0900-\u097F]/.test(item.content + item.summary),
    };
  };

  const buildAnalysisPreviewPayload = (): PdfPreviewPayload | null => {
    if (!analysis) return null;
    const body = [
      `### ${isHiNoteLang ? 'PDF में क्या है' : 'What is Inside'}`,
      analysis.whatsInside,
      '',
      `### ${isHiNoteLang ? 'संक्षिप्त त्वरित-रिवीज़न सार' : 'Short Revision Brief'}`,
      analysis.shortSummary,
      '',
      `### ${isHiNoteLang ? 'विस्तृत सारांश' : 'Detailed Summary'}`,
      analysis.detailedSummary,
      '',
      analysis.importantQuestions.length
        ? `### ${isHiNoteLang ? 'संभावित महत्वपूर्ण प्रश्न' : 'Important Questions'}\n${analysis.importantQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    return {
      title: analysis.title,
      subtitle: `${analysis.documentType} · ${analysis.language}`,
      metaLine: `NIRAJ SmartStudy AI · ${isHiNoteLang ? 'PDF विश्लेषण व मुख्य बिंदु' : 'PDF Analysis & Key Points'}`,
      keyPoints: analysis.keyPoints || [],
      bodyText: body,
      fileName: `Summary_${analysis.title}`,
      isHindi: isHiNoteLang || /[\u0900-\u097F]/.test(analysis.detailedSummary + analysis.shortSummary),
    };
  };

  const handleConfirmPreviewDownload = async (payload: PdfPreviewPayload) => {
    setPreviewDownloading(true);
    try {
      if (payload.downloadUrl) {
        const anchor = document.createElement('a');
        anchor.href = payload.downloadUrl;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        flash('ok', isHiNoteLang ? 'PDF डाउनलोड खुल रहा है...' : 'Opening PDF download...');
        setPreviewPayload(null);
        return;
      }
      if (payload.pdfUrl) {
        await triggerDirectPdfDownload(payload.pdfUrl, `${payload.fileName}.pdf`);
        flash('ok', `Downloading "${payload.fileName}.pdf"`);
      } else {
        await downloadStudyContentAsPdf({
          title: payload.title,
          subtitle: payload.subtitle || '',
          metaLine: payload.metaLine,
          keyPoints: payload.keyPoints,
          bodyText: payload.bodyText,
          fileName: payload.fileName,
        });
        flash('ok', isHiNoteLang ? 'A4 PDF डाउनलोड हो गया!' : 'A4 PDF downloaded successfully!');
      }
      setPreviewPayload(null);
    } catch {
      flash('err', 'Could not generate PDF. Please try again.');
    } finally {
      setPreviewDownloading(false);
    }
  };

  const handleDownloadAnalysisPdf = async () => {
    const payload = buildAnalysisPreviewPayload();
    if (payload) setPreviewPayload(payload);
  };

  const handleShareAnalysis = async () => {
    if (!analysis) return;
    const text = [
      `📄 ${analysis.title} (${analysis.documentType})`,
      '',
      `क्या है: ${analysis.whatsInside}`,
      '',
      `संक्षिप्त सार: ${analysis.shortSummary}`,
      '',
      'मुख्य बिंदु:',
      ...analysis.keyPoints.map((kp) => `• ${kp}`),
    ].join('\n');
    const res = await shareStudyItem({
      title: `Summary: ${analysis.title}`,
      text,
      file: selectedPdfFile || undefined,
    });
    if (res === 'copied') flash('ok', 'Summary copied to share!');
    else if (res === 'shared') flash('ok', 'Shared successfully!');
  };

  const handleSaveAnalysis = async () => {
    if (!analysis) return;
    try {
      const content = [
        `## ${analysis.title}`,
        `**Type:** ${analysis.documentType} | **Language:** ${analysis.language}`,
        '',
        `### PDF में क्या है (What is inside)`,
        analysis.whatsInside,
        '',
        `### मुख्य बिंदु (Key Points)`,
        ...analysis.keyPoints.map((k) => `- ${k}`),
        '',
        `### संक्षिप्त सार (Short Brief)`,
        analysis.shortSummary,
        '',
        `### विस्तृत सारांश (Detailed Summary)`,
        analysis.detailedSummary,
      ].join('\n');

      await saveStudyNote({
        user,
        title: `[PDF Summary] ${analysis.title}`,
        content,
        subject: 'Study Notes',
        tags: ['study-notes', 'pdf-summary'],
      });
      setAnalysisSaved(true);
      flash('ok', 'Summary saved to your Notes!');
    } catch {
      flash('err', 'Could not save summary right now.');
    }
  };

  return (
    <div
      data-no-translate="true"
      translate="no"
      className="notranslate max-w-5xl mx-auto p-4 sm:p-6 pb-24 space-y-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="p-2 rounded-lg bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
            aria-label={isHiNoteLang ? 'वापस जाएं' : 'Go back'}
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2 text-slate-900 dark:text-white truncate">
              <GraduationCap className="text-sky-600 dark:text-sky-400 shrink-0" size={24} />
              {isHiNoteLang ? 'स्टडी नोट्स व PYQ' : 'Study Notes'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {isHiNoteLang
                ? 'कक्षा 10 व 12 अध्याय नोट्स, पिछले वर्षों के हल पेपर और A4 PDF सारांश'
                : 'Class 10 & 12 Chapter Notes, Board PYQs & AI A4 PDF Summary'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/notes')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 hover:border-indigo-400"
          >
            <BookmarkPlus size={14} className="text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">{isHiNoteLang ? 'मेरे सेव नोट्स' : 'My Saved'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLangModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200"
          >
            <Globe2 size={14} className="text-indigo-500" />
            <span className="hidden sm:inline">{language}</span>
          </button>
        </div>
      </div>

      {/* Notice toast */}
      {notice && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-3 rounded-2xl border text-xs font-bold ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Primary Tabs */}
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-gray-100 dark:bg-[#1a1a1a] border border-gray-200 dark:border-gray-800">
        {(
          [
            { id: 'notes' as const, label: 'Chapter Notes', sub: 'Class 10 & 12', icon: BookOpen },
            { id: 'pyq' as const, label: 'Board PYQs', sub: 'Solved Papers', icon: FileCheck2 },
            { id: 'pdf_ai' as const, label: 'PDF & AI Summary', sub: 'Upload / Send PDF', icon: Sparkles },
          ]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSubjectFilter('All');
              }}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2.5 px-2 rounded-xl text-center transition-all ${
                active
                  ? 'bg-white dark:bg-[#2a2a2a] text-indigo-700 dark:text-indigo-300 shadow-sm font-black'
                  : 'text-gray-600 dark:text-gray-400 font-bold hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <Icon size={16} className="shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs leading-tight truncate">{tab.label}</p>
                <p className="text-[9px] font-medium opacity-75 hidden sm:block truncate">{tab.sub}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* TAB 1 & TAB 2: Class-wise / Chapter-wise Notes & Board PYQ Papers */}
      {(activeTab === 'notes' || activeTab === 'pyq') && (
        <div className="space-y-4">
          {activeTab === 'pyq' && (
            <div className="bg-gradient-to-br from-rose-50 via-white to-indigo-50 dark:from-rose-950/30 dark:via-[#1e1e1e] dark:to-indigo-950/30 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-black text-rose-800 dark:text-rose-300 flex items-center gap-2">
                    <FileCheck2 size={16} />
                    All-India Official Board Question Papers (Class 10 &amp; 12 — PDF Download)
                  </p>
                  <p className="text-[11px] sm:text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                    पूरे भारत के सभी प्रमुख राज्य व केंद्रीय बोर्ड (UP, CBSE, Bihar, MP, Rajasthan, Maharashtra, Gujarat, Bengal, Haryana, Punjab, Jharkhand, ICSE) के असली पेपर सीधे आधिकारिक पोर्टल से डाउनलोड करें — नीचे दिए किसी भी पेपर को <strong>A4 Size PDF</strong> में डाउनलोड करें।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('pdf_ai')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shrink-0"
                >
                  <Sparkles size={13} />
                  Explain Downloaded PDF
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {[
                  {
                    name: 'UP Board (UPMSP)',
                    desc: 'Class 10 & 12 · Model Paper → Subject PDF डाउनलोड',
                    url: 'https://upmsp.edu.in',
                    accent: 'hover:border-rose-400 dark:hover:border-rose-700',
                  },
                  {
                    name: 'CBSE Previous Year Papers',
                    desc: 'Class X & XII पिछले वर्षों के असली बोर्ड PDF',
                    url: 'https://www.cbse.gov.in/cbsenew/question-paper.html',
                    accent: 'hover:border-indigo-400 dark:hover:border-indigo-700',
                  },
                  {
                    name: 'CBSE SQP & Marking Scheme',
                    desc: 'Sample Question Papers & आधिकारिक Answer Keys',
                    url: 'https://cbseacademic.nic.in/sqp.html',
                    accent: 'hover:border-emerald-400 dark:hover:border-emerald-700',
                  },
                  {
                    name: 'Bihar Board (BSEB)',
                    desc: 'मैट्रिक (10) व इंटर (12) आधिकारिक पोर्टल',
                    url: 'https://biharboardonline.bihar.gov.in',
                    accent: 'hover:border-amber-400 dark:hover:border-amber-700',
                  },
                  {
                    name: 'MP Board (MPBSE)',
                    desc: 'कक्षा 10 व 12 मॉडल एवं पिछले प्रश्न पत्र',
                    url: 'https://mpbse.nic.in',
                    accent: 'hover:border-sky-400 dark:hover:border-sky-700',
                  },
                  {
                    name: 'Rajasthan Board (RBSE)',
                    desc: 'Ajmer Board · Books / Old Papers / Model Papers',
                    url: 'https://rajeduboard.rajasthan.gov.in',
                    accent: 'hover:border-purple-400 dark:hover:border-purple-700',
                  },
                  {
                    name: 'Maharashtra (MSBSHSE)',
                    desc: 'SSC (10th) & HSC (12th) Question Banks / Papers',
                    url: 'https://www.mahahsscboard.in',
                    accent: 'hover:border-orange-400 dark:hover:border-orange-700',
                  },
                  {
                    name: 'Gujarat Board (GSEB)',
                    desc: 'SSC & HSC Board Portal · Sample Papers',
                    url: 'https://www.gseb.org',
                    accent: 'hover:border-teal-400 dark:hover:border-teal-700',
                  },
                  {
                    name: 'CISCE (ICSE / ISC)',
                    desc: 'Class X (ICSE) & XII (ISC) Official Specimen Papers',
                    url: 'https://cisce.org',
                    accent: 'hover:border-cyan-400 dark:hover:border-cyan-700',
                  },
                  {
                    name: 'West Bengal (WBCHSE)',
                    desc: 'Higher Secondary (12th) & Model Papers',
                    url: 'https://wbchse.wb.gov.in',
                    accent: 'hover:border-pink-400 dark:hover:border-pink-700',
                  },
                  {
                    name: 'Haryana Board (HBSE)',
                    desc: 'Class 10 & 12 Old Question Papers PDF',
                    url: 'https://bseh.org.in',
                    accent: 'hover:border-lime-500 dark:hover:border-lime-700',
                  },
                  {
                    name: 'Jharkhand (JAC) / Punjab (PSEB)',
                    desc: 'State Board Model & Previous Year Archive',
                    url: 'https://jac.jharkhand.gov.in',
                    accent: 'hover:border-violet-400 dark:hover:border-violet-700',
                  },
                ].map((board) => (
                  <a
                    key={board.name}
                    href={board.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group flex items-start justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#141414] border border-gray-200 dark:border-gray-800 ${board.accent} transition-colors`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11px] font-black text-gray-900 dark:text-white leading-tight">
                        {board.name}
                      </p>
                      <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-snug">
                        {board.desc}
                      </p>
                    </div>
                    <ExternalLink size={13} className="text-gray-400 group-hover:text-indigo-500 shrink-0 mt-0.5" />
                  </a>
                ))}
              </div>

              <p className="text-[10px] text-gray-500 dark:text-gray-400">
                Admin Tip: किसी भी राज्य बोर्ड का Official PDF डाउनलोड करके <strong>Admin Panel → Study Notes &amp; PYQs</strong> में अपलोड करें — वह सीधे यहाँ सभी छात्रों को दिखेगा।
              </p>
            </div>
          )}

          {/* Class, Subject & Search Filter Bar */}
          <div className="bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex flex-wrap gap-1.5">
                {availableClasses.map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => {
                      setClassFilter(cls);
                      setSubjectFilter('All');
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                      classFilter === cls
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-gray-50 dark:bg-[#141414] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-indigo-400'
                    }`}
                  >
                    {cls === 'All' ? 'All Classes' : cls}
                  </button>
                ))}
              </div>
              <div className="relative flex-1 sm:max-w-xs sm:ml-auto">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chapter, subject, topic..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#141414] text-xs text-gray-900 dark:text-white"
                />
              </div>
            </div>

            {availableSubjects.length > 2 && (
              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-gray-100 dark:border-gray-800">
                {availableSubjects.map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSubjectFilter(subj)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                      subjectFilter === subj
                        ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'
                        : 'bg-gray-100 dark:bg-[#141414] text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800'
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 gap-2 text-xs font-semibold text-gray-500">
              <Loader2 size={16} className="animate-spin" />
              Loading Study Notes...
            </div>
          ) : groupedByClassAndSubject.length === 0 ? (
            <div className="bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm font-bold text-gray-700 dark:text-gray-200">
                No {activeTab === 'pyq' ? 'Board PYQ papers' : 'Study Notes'} found for this filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setClassFilter('All');
                  setSubjectFilter('All');
                  setSearchQuery('');
                }}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 underline"
              >
                Show all available material
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {groupedByClassAndSubject.map(([groupLabel, groupItems]) => (
                <section key={groupLabel} className="space-y-3">
                  <div className="flex items-center gap-2 px-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
                    <h2 className="text-sm font-black text-gray-900 dark:text-white tracking-tight">
                      {groupLabel}
                    </h2>
                    <span className="text-[11px] font-semibold text-gray-400">
                      ({groupItems.length})
                    </span>
                  </div>

                  <div className="space-y-3">
                    {groupItems.map((item) => {
                      const isExpanded = Boolean(expandedIds[item.id]);
                      const isSaved = Boolean(savedIds[item.id]);
                      return (
                        <article
                          key={item.id}
                          className="bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden"
                        >
                          <div className="p-4 sm:p-5 space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 text-[10px] font-black">
                                {item.classLevel}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 text-[10px] font-bold">
                                {item.subject}
                              </span>
                              {item.yearLabel && (
                                <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 text-[10px] font-bold">
                                  {item.yearLabel}
                                </span>
                              )}
                              {item.pdfUrl && (
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                                  <FileText size={10} />
                                  PDF Attached{item.pdfSizeBytes ? ` (${formatPdfBytes(item.pdfSizeBytes)})` : ''}
                                </span>
                              )}
                            </div>

                            <div className="space-y-1">
                              <p className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                                {item.chapter}
                              </p>
                              <h3 className="text-base font-black text-gray-900 dark:text-white leading-snug">
                                {item.title}
                              </h3>
                              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                                {item.summary}
                              </p>
                            </div>

                            {item.keyPoints.length > 0 && !isExpanded && (
                              <ul className="space-y-1 bg-gray-50 dark:bg-[#141414] border border-gray-100 dark:border-gray-800 rounded-xl p-3">
                                {item.keyPoints.slice(0, 3).map((pt, idx) => (
                                  <li key={idx} className="text-xs text-gray-700 dark:text-gray-300 flex items-start gap-2">
                                    <span className="text-indigo-500 font-black">•</span>
                                    <span>{pt}</span>
                                  </li>
                                ))}
                              </ul>
                            )}

                            {isExpanded && (
                              <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-gray-800">
                                {item.keyPoints.length > 0 && (
                                  <div className="bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/60 rounded-xl p-3.5 space-y-1.5">
                                    <p className="text-xs font-black text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                                      <ListChecks size={14} />
                                      Key Points (मुख्य बिंदु)
                                    </p>
                                    <ul className="space-y-1">
                                      {item.keyPoints.map((pt, idx) => (
                                        <li key={idx} className="text-xs text-indigo-950 dark:text-indigo-100 leading-relaxed">
                                          • {pt}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {item.content && (
                                  <div className="bg-gray-50 dark:bg-[#141414] border border-gray-100 dark:border-gray-800 rounded-xl p-4 space-y-0.5">
                                    {renderFormattedText(item.content)}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Action Row */}
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                              <button
                                type="button"
                                onClick={() => toggleExpand(item.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-xs font-bold text-gray-800 dark:text-gray-100"
                              >
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                {isExpanded ? 'Hide Notes' : 'Read Full'}
                              </button>

                              <button
                                type="button"
                                onClick={() => setPreviewPayload(buildItemPreviewPayload(item))}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-bold"
                              >
                                <Eye size={13} />
                                {isHiNoteLang ? 'A4 प्रीव्यू' : 'Preview A4'}
                              </button>

                              {isGoogleDriveUrl(item.pdfUrl) && (() => {
                                const driveId = extractGoogleDriveId(item.pdfUrl);
                                return driveId ? (
                                  <a
                                    href={getDriveViewUrl(driveId)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-xs font-bold text-emerald-700 dark:text-emerald-300"
                                  >
                                    <ExternalLink size={13} />
                                    {isHiNoteLang ? 'Drive PDF' : 'Open Drive'}
                                  </a>
                                ) : null;
                              })()}

                              <button
                                type="button"
                                disabled={busyPdfId === item.id}
                                onClick={() => setPreviewPayload(buildItemPreviewPayload(item))}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
                              >
                                {busyPdfId === item.id ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <Download size={13} />
                                )}
                                {isHiNoteLang ? 'डाउनलोड PDF' : 'Download PDF'}
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleShareItem(item)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200"
                              >
                                <Share2 size={13} />
                                Share
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleAnalyzeLibraryItem(item)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                              >
                                <Sparkles size={13} />
                                AI Summary
                              </button>

                              <button
                                type="button"
                                disabled={isSaved}
                                onClick={() => void handleSaveItemToMyNotes(item)}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ml-auto ${
                                  isSaved
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                                    : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
                                }`}
                              >
                                {isSaved ? <Check size={13} /> : <BookmarkPlus size={13} />}
                                {isSaved ? 'Saved' : 'Save'}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Upload / Send PDF & AI Summary */}
      {activeTab === 'pdf_ai' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-2xl p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
                <Sparkles size={18} className="text-indigo-500" />
                Send PDF &amp; Explain Key Points (सारांश और संक्षिप्त सार)
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Upload or send any Study Notes PDF or Board Question Paper (max 10 MB). NIRAJ AI reads the PDF and explains what is inside, key points, detailed summary, short brief, and important questions in {language}.
              </p>
            </div>

            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handlePdfPicked}
              className="hidden"
            />

            <div className="rounded-2xl border-2 border-dashed border-indigo-300 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 p-6 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Upload size={22} />
              </div>
              {selectedPdfFile ? (
                <div className="space-y-1">
                  <p className="text-sm font-black text-gray-900 dark:text-white break-all">
                    {selectedPdfFile.name}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {formatPdfBytes(selectedPdfFile.size)} · Ready to analyze, download, or share
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                    Choose a PDF file to upload &amp; send
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    Notes, NCERT chapters, solved PYQs, or handwritten scanned PDFs (up to 10 MB)
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => pdfInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-[#1e1e1e] text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                >
                  <FileText size={14} />
                  {selectedPdfFile ? 'Change PDF' : 'Select PDF'}
                </button>

                {selectedPdfFile && (
                  <>
                    <button
                      type="button"
                      disabled={analyzingPdf}
                      onClick={() => void handleAnalyzeUploadedPdf()}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black disabled:opacity-60"
                    >
                      {analyzingPdf ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Sparkles size={14} />
                      )}
                      {analyzingPdf ? 'Reading PDF...' : 'Explain PDF with AI'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void shareStudyItem({
                          title: selectedPdfFile.name,
                          text: `Sending PDF: ${selectedPdfFile.name} via NIRAJ SmartStudy AI`,
                          file: selectedPdfFile,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#1e1e1e] text-xs font-bold text-gray-700 dark:text-gray-200"
                    >
                      <Share2 size={14} />
                      Send / Share PDF
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {analyzingPdf && (
            <div className="bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 size={28} className="animate-spin text-indigo-600" />
              <div className="space-y-1">
                <p className="text-sm font-black text-gray-900 dark:text-white">
                  AI is reading {analysisSourceLabel || 'your PDF'}...
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Extracting what is inside, key points, detailed summary &amp; short revision brief in {language}
                </p>
              </div>
            </div>
          )}

          {analysis && !analyzingPdf && (
            <div className="bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span className="text-sky-700 dark:text-sky-400 font-semibold">{analysis.documentType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{analysis.language}</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug">
                    {analysis.title}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleDownloadAnalysisPdf()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Eye size={13} />
                    {isHiNoteLang ? 'A4 प्रीव्यू व डाउनलोड' : 'Preview & Download A4'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareAnalysis()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    <Share2 size={13} />
                    {isHiNoteLang ? 'शेयर करें' : 'Share'}
                  </button>
                  <button
                    type="button"
                    disabled={analysisSaved}
                    onClick={() => void handleSaveAnalysis()}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                      analysisSaved
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {analysisSaved ? <Check size={13} /> : <BookmarkPlus size={13} />}
                    {analysisSaved
                      ? isHiNoteLang ? 'सेव हुआ' : 'Saved'
                      : isHiNoteLang ? 'सेव करें' : 'Save'}
                  </button>
                </div>
              </div>

              {/* What is inside */}
              <section className="rounded-lg bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200/80 dark:border-sky-900/50 p-4 space-y-1.5">
                <p className="text-xs font-bold text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                  <FileText size={14} />
                  {isHiNoteLang ? 'इस PDF में क्या है?' : 'What is Inside the PDF?'}
                </p>
                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                  {analysis.whatsInside}
                </p>
              </section>

              {/* Short Summary */}
              <section className="rounded-lg bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50 p-4 space-y-1.5">
                <p className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <Zap size={14} />
                  {isHiNoteLang ? 'संक्षिप्त त्वरित-रिवीज़न सार' : 'Quick-Revision Brief'}
                </p>
                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                  {analysis.shortSummary}
                </p>
              </section>

              {/* Key Points */}
              {analysis.keyPoints.length > 0 && (
                <section className="rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <ListChecks size={14} className="text-sky-600 dark:text-sky-400" />
                    {isHiNoteLang ? 'मुख्य बिंदु और सूत्र' : 'Key Points & Formulas'}
                  </p>
                  <ul className="space-y-1.5">
                    {analysis.keyPoints.map((kp, i) => (
                      <li key={i} className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 flex items-start gap-2 leading-relaxed">
                        <span className="font-bold text-sky-600 dark:text-sky-400">•</span>
                        <span>{kp}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Detailed Summary */}
              <section className="pt-2 space-y-2">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <AlignLeft size={14} className="text-slate-500" />
                  {isHiNoteLang ? 'विस्तृत सारांश' : 'Detailed Summary'}
                </p>
                <div className="space-y-1 pl-0.5">{renderFormattedText(analysis.detailedSummary)}</div>
              </section>

              {/* Important Questions */}
              {analysis.importantQuestions.length > 0 && (
                <section className="rounded-lg bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/80 dark:border-rose-900/50 p-4 space-y-2">
                  <p className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                    <HelpCircle size={14} />
                    {isHiNoteLang ? 'संभावित महत्वपूर्ण परीक्षा प्रश्न' : 'Important Exam Questions'}
                  </p>
                  <ol className="space-y-1.5 list-decimal list-inside">
                    {analysis.importantQuestions.map((q, i) => (
                      <li key={i} className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                        {q}
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      <LanguageSelectorModal
        isOpen={showLangModal}
        onClose={() => setShowLangModal(false)}
        value={language}
        onSelect={(lang) => {
          setLanguage(lang);
          setShowLangModal(false);
        }}
      />

      <StudyPdfPreviewModal
        isOpen={Boolean(previewPayload)}
        payload={previewPayload}
        downloading={previewDownloading}
        onClose={() => setPreviewPayload(null)}
        onConfirmDownload={handleConfirmPreviewDownload}
        onShare={async (pl) => {
          const res = await shareStudyItem({
            title: pl.title,
            text: `${pl.subtitle || ''}\n${pl.metaLine}\n\nShared via NIRAJ SmartStudy AI`,
            url: pl.pdfUrl || '/study-notes',
          });
          if (res === 'copied') flash('ok', 'Link & summary copied to share!');
          else if (res === 'shared') flash('ok', 'Shared successfully!');
        }}
      />
    </div>
  );
};
