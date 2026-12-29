import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Target,
  Sparkles,
  CheckCircle2,
  XCircle,
  BookOpen,
  HelpCircle,
  BookmarkPlus,
  Check,
  Loader2,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  ChevronRight,
  AlertCircle,
  Clock,
  Flag,
  Award,
  Languages,
  Eraser,
  UserCircle2,
  Play,
  MinusCircle,
  FileText,
  Eye,
  Download,
  ExternalLink,
  Sigma,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import {
  EXAM_TARGETS,
  ExamPriorityFilter,
  ExamTargetId,
  getExamTargetLabel,
  useExamMode,
} from '../lib/ExamModeContext';
import {
  CURATED_EXPECTED_TOPICS,
  CURATED_PYQ_BANK,
  ExamPriorityLevel,
  ExpectedExamTopic,
  FrequentPyqQuestion,
  matchesExamTarget,
} from '../data/examPriorityData';
import {
  ExamPriorityPack,
  generateExamPriorityPack,
} from '../lib/gemini';
import { saveStudyBridge } from '../lib/studyBridge';
import { saveStudyNote, recordDailyActivity } from '../lib/studyUtils';
import { CLASS_11_12_FORMULA_SHEETS } from '../data/class11_12FormulaSheets';
import { FormulaSheetsSection } from './FormulaSheetsSection';
import { SmartMic } from './SmartMic';
import {
  CLASS_12_DRIVE_PDFS,
  DRIVE_PDF_CATEGORIES,
  getDriveDownloadUrl,
  getDrivePreviewUrl,
  getDriveViewUrl,
  type Class12DrivePdf,
  type DrivePdfCategory,
} from '../data/class12DrivePdfs';
import { PdfPreviewPayload, StudyPdfPreviewModal } from './StudyPdfPreviewModal';

type DisplayLang = 'hi' | 'en' | 'both';
type PaceSec = 15 | 20 | 30;
type SessionSizePref = 5 | 10 | 'all';
type ExamPhase = 'hall_lobby' | 'live_exam' | 'scorecard';

const DISPLAY_LANG_STORAGE_KEY = 'niraj_exam_display_lang_v2';
const PACE_STORAGE_KEY = 'niraj_exam_sec_per_q';
const SEEN_QIDS_STORAGE_KEY = 'niraj_exam_seen_qids_v1';
const SESSION_SIZE_STORAGE_KEY = 'niraj_exam_session_size_v1';
const PACE_OPTIONS: PaceSec[] = [15, 20, 30];

function loadSeenExamIds(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(SEEN_QIDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed as Record<string, string[]>;
  } catch {}
  return {};
}

function saveSeenExamIds(map: Record<string, string[]>): void {
  try {
    localStorage.setItem(SEEN_QIDS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface MarkingScheme {
  correct: number;
  wrong: number; // positive number representing penalty deducted
  labelHi: string;
  labelEn: string;
}

const EXAM_MARKING: Record<ExamTargetId, MarkingScheme> = {
  all: { correct: 1, wrong: 0, labelHi: '+1 सही · कोई नेगेटिव नहीं', labelEn: '+1 Correct · No Negative' },
  board_10: { correct: 1, wrong: 0, labelHi: '+1 सही · कोई नेगेटिव नहीं', labelEn: '+1 Correct · No Negative' },
  board_12: { correct: 1, wrong: 0, labelHi: '+1 सही · कोई नेगेटिव नहीं', labelEn: '+1 Correct · No Negative' },
  board_12_pcm: { correct: 1, wrong: 0, labelHi: '+1 सही · कोई नेगेटिव नहीं', labelEn: '+1 Correct · No Negative' },
  board_12_pcb: { correct: 1, wrong: 0, labelHi: '+1 सही · कोई नेगेटिव नहीं', labelEn: '+1 Correct · No Negative' },
  jee: { correct: 4, wrong: 1, labelHi: '+4 सही · −1 गलत', labelEn: '+4 Correct · −1 Wrong' },
  neet: { correct: 4, wrong: 1, labelHi: '+4 सही · −1 गलत', labelEn: '+4 Correct · −1 Wrong' },
  upsc: { correct: 2, wrong: 0.66, labelHi: '+2 सही · −0.66 गलत', labelEn: '+2 Correct · −0.66 Wrong' },
  ssc: { correct: 2, wrong: 0.5, labelHi: '+2 सही · −0.5 गलत', labelEn: '+2 Correct · −0.5 Wrong' },
  railway: { correct: 1, wrong: 0.33, labelHi: '+1 सही · −0.33 गलत', labelEn: '+1 Correct · −0.33 Wrong' },
  banking: { correct: 1, wrong: 0.25, labelHi: '+1 सही · −0.25 गलत', labelEn: '+1 Correct · −0.25 Wrong' },
};

const PRIORITY_META: Record<
  ExamPriorityLevel,
  { label: string; labelHi: string; toneClass: string }
> = {
  critical: {
    label: 'Most Repeated',
    labelHi: 'बार-बार पूछा गया',
    toneClass: 'text-rose-700 dark:text-rose-400',
  },
  high: {
    label: 'High Priority',
    labelHi: 'उच्च प्राथमिकता',
    toneClass: 'text-amber-700 dark:text-amber-400',
  },
  expected: {
    label: 'Expected Topic',
    labelHi: 'संभावित प्रश्न',
    toneClass: 'text-sky-700 dark:text-sky-400',
  },
};

const EXAM_SHORT_HI: Record<ExamTargetId, string> = {
  all: 'सभी परीक्षाएँ',
  board_10: 'कक्षा 10 बोर्ड',
  board_12_pcm: 'कक्षा 12 PCM',
  board_12_pcb: 'कक्षा 12 PCB',
  board_12: 'कक्षा 12 (सभी)',
  ssc: 'SSC परीक्षा',
  upsc: 'UPSC / PCS',
  railway: 'रेलवे RRB',
  neet: 'NEET UG',
  jee: 'JEE Main',
  banking: 'बैंकिंग',
};

const EXAM_LABEL_HI: Record<ExamTargetId, string> = {
  all: 'सभी प्रमुख बोर्ड व प्रतियोगी परीक्षाएँ',
  board_10: 'कक्षा 10 बोर्ड (CBSE / UP / राज्य बोर्ड)',
  board_12_pcm: 'कक्षा 12 PCM (भौतिकी · रसायन · गणित)',
  board_12_pcb: 'कक्षा 12 PCB (भौतिकी · रसायन · जीव विज्ञान)',
  board_12: 'कक्षा 12 बोर्ड (सभी विज्ञान विषय)',
  ssc: 'SSC (CGL / CHSL / GD / MTS)',
  upsc: 'UPSC / राज्य PCS प्रीलिम्स',
  railway: 'रेलवे RRB (NTPC / ग्रुप D)',
  neet: 'NEET UG (मेडिकल प्रवेश परीक्षा)',
  jee: 'JEE Main (इंजीनियरिंग प्रवेश परीक्षा)',
  banking: 'बैंकिंग (IBPS / SBI / RBI)',
};

const SUBJECT_HI_MAP: Record<string, string> = {
  All: 'सभी विषय',
  Science: 'विज्ञान',
  Mathematics: 'गणित',
  Math: 'गणित',
  Maths: 'गणित',
  'Social Science': 'सामाजिक विज्ञान',
  Physics: 'भौतिक विज्ञान',
  Chemistry: 'रसायन विज्ञान',
  Biology: 'जीव विज्ञान',
  Polity: 'राजव्यवस्था',
  'Indian Polity': 'भारतीय राजव्यवस्था',
  History: 'इतिहास',
  'Indian History': 'भारतीय इतिहास',
  Geography: 'भूगोल',
  Economy: 'अर्थव्यवस्था',
  Economics: 'अर्थव्यवस्था',
  'Current Affairs': 'समसामयिकी',
  'General Knowledge': 'सामान्य ज्ञान',
  'General Science': 'सामान्य विज्ञान',
  'Static GK': 'स्टैटिक जीके',
  Reasoning: 'तर्कशक्ति',
  English: 'अंग्रेज़ी',
  Hindi: 'हिंदी',
  Computer: 'कंप्यूटर',
  Banking: 'बैंकिंग जागरूकता',
  Sports: 'खेल एवं पुरस्कार',
  'Awards & Books': 'पुरस्कार एवं पुस्तकें',
  'World GK': 'विश्व सामान्य ज्ञान',
};

function matchesPriorityFilter(level: ExamPriorityLevel, filter: ExamPriorityFilter): boolean {
  if (filter === 'critical') return level === 'critical';
  if (filter === 'high') return level === 'critical' || level === 'high';
  return true;
}

function formatTimer(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function renderBi(en: string, hi: string | undefined, mode: DisplayLang): string {
  if (mode === 'hi') return hi || en;
  if (mode === 'both' && hi && hi !== en) return `${hi}  (${en})`;
  return en;
}

function isHindiPreference(value: string | undefined): boolean {
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v === 'hi' || v === 'hindi' || v === 'hinglish' || v.includes('हिंद') || v.includes('hind');
}

function isEnglishPreference(value: string | undefined): boolean {
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v === 'en' || v === 'english' || v.startsWith('en-');
}

function detectPreferredDisplayLang(uiLang?: string, aiLang?: string): DisplayLang {
  if (isHindiPreference(uiLang) || isHindiPreference(aiLang)) return 'hi';
  if (isEnglishPreference(uiLang) && (isEnglishPreference(aiLang) || !aiLang)) return 'en';
  if (isEnglishPreference(aiLang)) return 'en';
  return 'hi';
}

function translateSubject(subject: string, mode: DisplayLang): string {
  if (mode === 'en') return subject;
  return SUBJECT_HI_MAP[subject] || subject;
}

function formatNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
}

export interface ExamModePageProps {
  embedded?: boolean;
}

export const ExamModePage: React.FC<ExamModePageProps> = ({ embedded = false }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { language: uiLanguage, aiLanguage } = useLanguage();
  const { awardQuizCompletion, guestUsername } = useUsageLimits();
  const {
    examModeEnabled,
    targetExam,
    priorityFilter,
    setExamModeEnabled,
    setTargetExam,
    setPriorityFilter,
  } = useExamMode();

  const [activeTab, setActiveTab] = useState<'exam_hall' | 'topics' | 'papers' | 'sheets'>('exam_hall');
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [pdfCategoryFilter, setPdfCategoryFilter] = useState<'all' | DrivePdfCategory>('all');
  const [pdfSubjectFilter, setPdfSubjectFilter] = useState<string>('All');
  const [showAllClass12Pdfs, setShowAllClass12Pdfs] = useState(false);
  const [paperPreviewPayload, setPaperPreviewPayload] = useState<PdfPreviewPayload | null>(null);
  const [phase, setPhase] = useState<ExamPhase>('hall_lobby');

  const [displayLang, setDisplayLang] = useState<DisplayLang>(() => {
    const appPreferred = detectPreferredDisplayLang(uiLanguage, aiLanguage);
    try {
      const saved = localStorage.getItem(DISPLAY_LANG_STORAGE_KEY);
      if (saved === 'hi' || saved === 'en' || saved === 'both') return saved;
    } catch {}
    return appPreferred;
  });

  const langSyncKey = `${uiLanguage || ''}|${aiLanguage || ''}`;
  const prevLangSyncKeyRef = useRef<string>(langSyncKey);
  useEffect(() => {
    if (prevLangSyncKeyRef.current !== langSyncKey) {
      prevLangSyncKeyRef.current = langSyncKey;
      setDisplayLang(detectPreferredDisplayLang(uiLanguage, aiLanguage));
    }
  }, [langSyncKey, uiLanguage, aiLanguage]);

  useEffect(() => {
    try {
      localStorage.setItem(DISPLAY_LANG_STORAGE_KEY, displayLang);
    } catch {}
  }, [displayLang]);

  const [secPerQ, setSecPerQ] = useState<PaceSec>(() => {
    try {
      const saved = Number(localStorage.getItem(PACE_STORAGE_KEY));
      if (saved === 15 || saved === 20 || saved === 30) return saved;
    } catch {}
    return 20;
  });

  useEffect(() => {
    try {
      localStorage.setItem(PACE_STORAGE_KEY, String(secPerQ));
    } catch {}
  }, [secPerQ]);

  const [sessionSizePref, setSessionSizePref] = useState<SessionSizePref>(() => {
    try {
      const saved = localStorage.getItem(SESSION_SIZE_STORAGE_KEY);
      if (saved === '5') return 5;
      if (saved === '10') return 10;
      if (saved === 'all') return 'all';
    } catch {}
    return 10;
  });

  useEffect(() => {
    try {
      localStorage.setItem(SESSION_SIZE_STORAGE_KEY, String(sessionSizePref));
    } catch {}
  }, [sessionSizePref]);

  const [seenIdsMap, setSeenIdsMap] = useState<Record<string, string[]>>(() => loadSeenExamIds());
  const [activeSessionQuestions, setActiveSessionQuestions] = useState<FrequentPyqQuestion[]>([]);

  const isHi = displayLang === 'hi';
  const candidateName = user?.displayName || guestUsername || (isHi ? 'परीक्षार्थी' : 'Candidate');
  const marking = EXAM_MARKING[targetExam] || EXAM_MARKING.all;

  // Custom chapter analyzer state
  const [chapterInput, setChapterInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [customPack, setCustomPack] = useState<ExamPriorityPack | null>(null);

  // Saved note status
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  // Real CBT Exam Hall state
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const answersRef = useRef<Record<number, number>>({});
  const [visitedMap, setVisitedMap] = useState<Record<number, boolean>>({ 0: true });
  const [reviewFlags, setReviewFlags] = useState<Record<number, boolean>>({});
  const [timerSec, setTimerSec] = useState<number>(60);
  const [initialTimerSec, setInitialTimerSec] = useState<number>(60);
  const [timerActive, setTimerActive] = useState(false);
  const [earnedXp, setEarnedXp] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [resultStats, setResultStats] = useState<{
    correct: number;
    wrong: number;
    skipped: number;
    netMarks: number;
    maxMarks: number;
    accuracyPct: number;
  } | null>(null);
  const awardedRef = useRef(false);

  const sourceTopics: ExpectedExamTopic[] = useMemo(() => {
    if (customPack?.expectedTopics?.length) {
      return customPack.expectedTopics.map((t) => ({
        ...t,
        exams: [targetExam],
        titleHi: t.title,
        subjectHi: t.subject,
        frequencyLabelHi: t.frequencyLabel,
        expectedQuestionStyleHi: t.expectedQuestionStyle,
        keyRevisionPointsHi: t.keyRevisionPoints,
      }));
    }
    return CURATED_EXPECTED_TOPICS.filter((t) =>
      matchesExamTarget(t.exams, t.subject, targetExam)
    );
  }, [customPack, targetExam]);

  const sourceQuestions: FrequentPyqQuestion[] = useMemo(() => {
    if (customPack?.frequentQuestions?.length) {
      return customPack.frequentQuestions.map((q) => ({
        ...q,
        exams: [targetExam],
        questionHi: q.question,
        optionsHi: q.options,
        explanationHi: q.explanation,
        subjectHi: q.subject,
        askedTagHi: q.askedTag,
      }));
    }
    return CURATED_PYQ_BANK.filter((q) =>
      matchesExamTarget(q.exams, q.subject, targetExam)
    );
  }, [customPack, targetExam]);

  const matchingDrivePdfs: Class12DrivePdf[] = useMemo(() => {
    if (showAllClass12Pdfs || targetExam === 'all' || targetExam === 'board_12') {
      return CLASS_12_DRIVE_PDFS;
    }
    return CLASS_12_DRIVE_PDFS.filter((p) => {
      if (targetExam === 'board_12_pcm') {
        return p.exams.includes('board_12_pcm') || p.subject === 'Hindi' || p.subject === 'English';
      }
      if (targetExam === 'board_12_pcb') {
        return p.exams.includes('board_12_pcb') || p.subject === 'Hindi' || p.subject === 'English';
      }
      if (targetExam === 'jee') {
        return p.subject === 'Physics' || p.subject === 'Chemistry' || p.subject === 'Mathematics';
      }
      if (targetExam === 'neet') {
        return p.subject === 'Physics' || p.subject === 'Chemistry' || p.subject === 'Biology';
      }
      return false;
    });
  }, [targetExam, showAllClass12Pdfs]);

  const availablePdfSubjects = useMemo(() => {
    const set = new Set<string>(['All']);
    const pool = matchingDrivePdfs.length > 0 ? matchingDrivePdfs : CLASS_12_DRIVE_PDFS;
    pool.forEach((p) => set.add(p.subject));
    return Array.from(set);
  }, [matchingDrivePdfs]);

  const filteredDrivePdfs = useMemo(() => {
    const pool = matchingDrivePdfs.length > 0 ? matchingDrivePdfs : CLASS_12_DRIVE_PDFS;
    return pool.filter((p) => {
      if (pdfCategoryFilter !== 'all' && p.category !== pdfCategoryFilter) return false;
      if (pdfSubjectFilter !== 'All' && p.subject !== pdfSubjectFilter) return false;
      return true;
    });
  }, [matchingDrivePdfs, pdfCategoryFilter, pdfSubjectFilter]);

  const openDrivePdfPreview = (pdf: Class12DrivePdf) => {
    setPaperPreviewPayload({
      title: renderBi(pdf.title, pdf.titleHi, displayLang),
      subtitle: `${pdf.chapter} · ${pdf.board}`,
      metaLine: `Class 12 · ${translateSubject(pdf.subject, displayLang)} · ${pdf.yearLabel}`,
      keyPoints: pdf.keyPoints,
      bodyText: renderBi(pdf.summary, pdf.summaryHi, displayLang),
      fileName: pdf.title,
      pdfUrl: getDrivePreviewUrl(pdf.driveId),
      downloadUrl: getDriveDownloadUrl(pdf.driveId),
      externalUrl: getDriveViewUrl(pdf.driveId),
      isHindi: isHi,
    });
  };

  const availableSubjects = useMemo(() => {
    const set = new Set<string>(['All']);
    sourceTopics.forEach((t) => set.add(t.subject));
    sourceQuestions.forEach((q) => set.add(q.subject));
    return Array.from(set);
  }, [sourceTopics, sourceQuestions]);

  const filteredTopics = useMemo(() => {
    return sourceTopics.filter(
      (t) =>
        matchesPriorityFilter(t.priority, priorityFilter) &&
        (subjectFilter === 'All' || t.subject === subjectFilter)
    );
  }, [sourceTopics, priorityFilter, subjectFilter]);

  const allPoolQuestions = useMemo(() => {
    return sourceQuestions.filter(
      (q) =>
        matchesPriorityFilter(q.priority, priorityFilter) &&
        (subjectFilter === 'All' || q.subject === subjectFilter)
    );
  }, [sourceQuestions, priorityFilter, subjectFilter]);

  const seenIdSet = useMemo(() => {
    const ids = customPack ? [] : seenIdsMap[targetExam] || [];
    return new Set<string>(ids);
  }, [seenIdsMap, targetExam, customPack]);

  const freshUnseenQuestions = useMemo(() => {
    if (customPack) return allPoolQuestions;
    return allPoolQuestions.filter((q) => !seenIdSet.has(q.id));
  }, [allPoolQuestions, seenIdSet, customPack]);

  const completedInCurrentPool = allPoolQuestions.length - freshUnseenQuestions.length;

  const upcomingCount = useMemo(() => {
    if (freshUnseenQuestions.length === 0) return 0;
    if (sessionSizePref === 'all') return freshUnseenQuestions.length;
    return Math.min(sessionSizePref, freshUnseenQuestions.length);
  }, [freshUnseenQuestions.length, sessionSizePref]);

  // Inside live_exam/scorecard use locked activeSessionQuestions; in lobby show upcoming pool count
  const filteredQuestions = phase === 'hall_lobby' ? freshUnseenQuestions : activeSessionQuestions;

  const filteredQuestionsRef = useRef(filteredQuestions);
  filteredQuestionsRef.current = filteredQuestions;
  const timerSecRef = useRef(timerSec);
  timerSecRef.current = timerSec;
  const initialTimerSecRef = useRef(initialTimerSec);
  initialTimerSecRef.current = initialTimerSec;
  const markingRef = useRef(marking);
  markingRef.current = marking;

  const handleResetSeenPool = () => {
    setSeenIdsMap((prev) => {
      const next = { ...prev };
      delete next[targetExam];
      saveSeenExamIds(next);
      return next;
    });
  };

  const prepareSession = (
    questionsForRun?: FrequentPyqQuestion[],
    paceOverride?: PaceSec,
    startImmediately = false
  ) => {
    const pool = questionsForRun ?? [];
    const pace = paceOverride ?? secPerQ;
    const totalTime = Math.max(1, pool.length) * pace;
    setActiveSessionQuestions(pool);
    setQIndex(0);
    setAnswers({});
    answersRef.current = {};
    setVisitedMap({ 0: true });
    setReviewFlags({});
    setEarnedXp(null);
    setResultStats(null);
    setElapsedSec(0);
    awardedRef.current = false;
    setTimerSec(totalTime);
    setInitialTimerSec(totalTime);
    setTimerActive(startImmediately);
    setPhase(startImmediately ? 'live_exam' : 'hall_lobby');
  };

  useEffect(() => {
    prepareSession([], secPerQ, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetExam, priorityFilter, subjectFilter, customPack]);

  const goToQuestion = (idx: number) => {
    const bounded = Math.max(0, Math.min(filteredQuestions.length - 1, idx));
    setQIndex(bounded);
    setVisitedMap((prev) => ({ ...prev, [bounded]: true }));
  };

  const handleStartExam = () => {
    if (freshUnseenQuestions.length === 0) return;
    const shuffled = shuffleArray(freshUnseenQuestions);
    const sliceLen =
      sessionSizePref === 'all'
        ? shuffled.length
        : Math.min(sessionSizePref, shuffled.length);
    const batch = shuffled.slice(0, sliceLen);
    setExamModeEnabled(true);
    prepareSession(batch, secPerQ, true);
  };

  // Countdown tick
  useEffect(() => {
    if (phase !== 'live_exam' || !timerActive) return;
    const id = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, timerActive]);

  const finishExamAndAwardXp = async () => {
    if (awardedRef.current) return;
    const qs = activeSessionQuestions.length > 0 ? activeSessionQuestions : filteredQuestionsRef.current;
    const latestAnswers = answersRef.current;
    const m = markingRef.current;

    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    qs.forEach((q, idx) => {
      const a = latestAnswers[idx];
      if (a === undefined) skipped += 1;
      else if (a === q.correctIndex) correct += 1;
      else wrong += 1;
    });
    const netMarks = Number((correct * m.correct - wrong * m.wrong).toFixed(2));
    const maxMarks = qs.length * m.correct;
    const accuracyPct = qs.length > 0 ? Math.round((correct / qs.length) * 100) : 0;
    const spent = Math.max(1, initialTimerSecRef.current - timerSecRef.current);

    setResultStats({ correct, wrong, skipped, netMarks, maxMarks, accuracyPct });
    setElapsedSec(spent);
    setTimerActive(false);
    setPhase('scorecard');

    if (qs.length === 0) return;
    awardedRef.current = true;

    // Permanently mark submitted built-in question IDs as SEEN so they never repeat
    if (!customPack) {
      setSeenIdsMap((prev) => {
        const merged = Array.from(new Set([...(prev[targetExam] || []), ...qs.map((q) => q.id)]));
        const next = { ...prev, [targetExam]: merged };
        saveSeenExamIds(next);
        return next;
      });
    }

    try {
      const res = await awardQuizCompletion(correct, qs.length, accuracyPct);
      setEarnedXp(res?.earnedXp ?? correct * 10);
      void recordDailyActivity(user).catch(() => {});
    } catch {
      setEarnedXp(correct * 10);
    }
  };

  useEffect(() => {
    if (phase === 'live_exam' && timerActive && timerSec === 0 && filteredQuestions.length > 0) {
      void finishExamAndAwardXp();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerSec, timerActive, phase]);

  const handleSelectOption = (optIdx: number) => {
    if (phase !== 'live_exam' || !filteredQuestions[qIndex]) return;
    setAnswers((prev) => {
      const next = { ...prev, [qIndex]: optIdx };
      answersRef.current = next;
      return next;
    });
  };

  const handleClearResponse = () => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[qIndex];
      answersRef.current = next;
      return next;
    });
  };

  const handleMarkForReviewAndNext = () => {
    setReviewFlags((prev) => ({ ...prev, [qIndex]: true }));
    if (qIndex + 1 < filteredQuestions.length) goToQuestion(qIndex + 1);
  };

  const handleSaveAndNext = () => {
    setReviewFlags((prev) => {
      if (!prev[qIndex]) return prev;
      const next = { ...prev };
      delete next[qIndex];
      return next;
    });
    if (qIndex + 1 < filteredQuestions.length) goToQuestion(qIndex + 1);
  };

  const handleAnalyzeChapter = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = chapterInput.trim();
    if (!cleaned) {
      setAnalyzeError(
        isHi
          ? 'कृपया किसी अध्याय का नाम लिखें (जैसे: विद्युत, मानव हृदय, सारणिक)।'
          : 'Enter a chapter or topic name (e.g., Electrostatics, Genetics, Determinants).'
      );
      return;
    }
    if (!navigator.onLine) {
      setAnalyzeError(
        isHi
          ? 'आप ऑफ़लाइन हैं — नीचे दिए गए सभी बोर्ड व JEE/NEET प्रश्न बिना इंटरनेट के चलते हैं।'
          : 'You are offline — all built-in Exam Hall PYQs work 100% offline below.'
      );
      return;
    }
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const pack = await generateExamPriorityPack({
        topic: cleaned,
        targetExam: getExamTargetLabel(targetExam),
        language: displayLang === 'en' ? 'English' : 'Hindi',
        questionCount: 8,
      });
      setCustomPack(pack);
      setSubjectFilter('All');
      setExamModeEnabled(true);
      void recordDailyActivity(user).catch(() => {});
    } catch (err: any) {
      setAnalyzeError(
        err?.message ||
          (isHi
            ? 'AI अभी व्यस्त है — नीचे दिए गए उच्च स्तरीय प्रश्न बैंक से तुरंत परीक्षा शुरू करें।'
            : 'AI is temporarily busy — start immediately with our built-in high-level PYQ bank.')
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveTopicNote = async (topicItem: ExpectedExamTopic) => {
    setSavingId(topicItem.id);
    try {
      const content = [
        `## ${renderBi(topicItem.title, topicItem.titleHi, displayLang)}`,
        `**${isHi ? 'विषय' : 'Subject'}:** ${renderBi(topicItem.subject, topicItem.subjectHi, displayLang)}`,
        '',
        isHi ? '### प्रमुख अंक दिलाने वाले बिंदु' : '### Key Scoring Points',
        ...(isHi ? topicItem.keyRevisionPointsHi : topicItem.keyRevisionPoints).map((pt) => `- ${pt}`),
      ].join('\n');
      await saveStudyNote({
        user,
        title: `[${isHi ? 'परीक्षा हॉल' : 'Exam Hall'}] ${isHi ? topicItem.titleHi : topicItem.title}`,
        content,
        subject: topicItem.subject,
        tags: ['exam-mode', targetExam, topicItem.priority],
      });
      setSavedIds((prev) => ({ ...prev, [topicItem.id]: true }));
    } catch {
      // ignore
    } finally {
      setSavingId(null);
    }
  };

  // Palette live status counts
  const paletteCounts = useMemo(() => {
    let answered = 0;
    let marked = 0;
    let notAnswered = 0;
    let notVisited = 0;
    filteredQuestions.forEach((_, idx) => {
      const hasAns = answers[idx] !== undefined;
      const isMarked = Boolean(reviewFlags[idx]);
      const isVisited = Boolean(visitedMap[idx]);
      if (isMarked) marked += 1;
      else if (hasAns) answered += 1;
      else if (isVisited) notAnswered += 1;
      else notVisited += 1;
    });
    return { answered, marked, notAnswered, notVisited };
  }, [filteredQuestions, answers, reviewFlags, visitedMap]);

  const currentQuestion = filteredQuestions[qIndex] || null;
  const lowTimeThreshold = Math.min(30, Math.max(15, filteredQuestions.length * 5));
  const progressPct = filteredQuestions.length > 0
    ? Math.round(((paletteCounts.answered + paletteCounts.marked) / filteredQuestions.length) * 100)
    : 0;

  // =========================================================================
  // FULL IMMERSIVE CBT EXAM HALL VIEW (when phase === 'live_exam')
  // =========================================================================
  if (phase === 'live_exam' && currentQuestion) {
    return (
      <div
        data-no-translate="true"
        translate="no"
        className={embedded ? 'notranslate w-full space-y-4 pb-8' : 'notranslate max-w-6xl mx-auto p-3 sm:p-5 pb-24 space-y-4'}
      >
        {/* Authentic CBT Exam Hall Header Bar */}
        <header className="rounded-xl bg-slate-900 dark:bg-slate-950 text-white border border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-sky-600/20 border border-sky-500/40 flex items-center justify-center shrink-0">
              <Target size={18} className="text-sky-400" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight truncate">
                {isHi ? EXAM_SHORT_HI[targetExam] : getExamTargetLabel(targetExam)}
              </p>
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5 truncate">
                <UserCircle2 size={12} className="shrink-0" />
                <span className="truncate">{candidateName}</span>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{isHi ? marking.labelHi : marking.labelEn}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Quick Language Toggle inside Exam Hall */}
            <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700">
              {(
                [
                  { id: 'hi', label: 'हिंदी' },
                  { id: 'both', label: isHi ? 'दोनों' : 'Both' },
                  { id: 'en', label: 'EN' },
                ] as const
              ).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setDisplayLang(l.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    displayLang === l.id ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            {/* Live Countdown Clock */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-mono font-bold tabular-nums ${
                timerSec <= lowTimeThreshold
                  ? 'bg-rose-600/20 border-rose-500 text-rose-200'
                  : 'bg-slate-800 border-slate-700 text-sky-300'
              }`}
            >
              <Clock size={14} />
              {formatTimer(timerSec)}
            </div>

            <button
              type="button"
              onClick={() => void finishExamAndAwardXp()}
              className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap transition-colors"
            >
              {isHi ? 'परीक्षा सबमिट करें' : 'Submit Exam'}
            </button>
          </div>
        </header>

        {/* Progress hairline */}
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-sky-600 dark:bg-sky-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* 2-Zone Authentic CBT Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT: Question Sheet Stage (8 cols) */}
          <main className="lg:col-span-8 bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {/* Question Metadata Bar (Clean unboxed metadata) */}
            <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                <span className="tabular-nums font-bold text-slate-900 dark:text-white">
                  {isHi
                    ? `प्रश्न ${qIndex + 1} / ${filteredQuestions.length}`
                    : `Question ${qIndex + 1} of ${filteredQuestions.length}`}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span>{translateSubject(currentQuestion.subject, displayLang)}</span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className={PRIORITY_META[currentQuestion.priority].toneClass}>
                  {renderBi(currentQuestion.askedTag, currentQuestion.askedTagHi, displayLang)}
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                +{marking.correct}{marking.wrong > 0 ? ` / −${marking.wrong}` : ''}
              </span>
            </div>

            {/* Question Stem */}
            <div className="p-5 sm:p-6 space-y-6">
              <div className="space-y-2">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-50 leading-relaxed">
                  {displayLang === 'en'
                    ? currentQuestion.question
                    : currentQuestion.questionHi || currentQuestion.question}
                </h2>
                {displayLang === 'both' && currentQuestion.question !== currentQuestion.questionHi && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    {currentQuestion.question}
                  </p>
                )}
              </div>

              {/* Radio-style CBT Options */}
              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = answers[qIndex] === idx;
                  const optLabel =
                    displayLang === 'hi'
                      ? currentQuestion.optionsHi[idx] || opt
                      : displayLang === 'both' && currentQuestion.optionsHi[idx] && currentQuestion.optionsHi[idx] !== opt
                        ? `${currentQuestion.optionsHi[idx]}  (${opt})`
                        : opt;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full text-left px-4 py-3.5 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-600 dark:border-sky-500 text-slate-900 dark:text-white'
                          : 'bg-white dark:bg-slate-900/40 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-bold shrink-0 ${
                            isSelected
                              ? 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="text-sm font-medium leading-snug break-words">{optLabel}</span>
                      </span>
                      {isSelected && <CheckCircle2 size={16} className="text-sky-600 dark:text-sky-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Authentic CBT Bottom Control Bar */}
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleMarkForReviewAndNext}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-semibold whitespace-nowrap"
                >
                  <Flag size={13} />
                  {isHi ? 'समीक्षा हेतु चिह्नित' : 'Mark for Review'}
                </button>
                <button
                  type="button"
                  onClick={handleClearResponse}
                  disabled={answers[qIndex] === undefined}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
                >
                  <Eraser size={13} />
                  {isHi ? 'उत्तर हटाएं' : 'Clear Response'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                {qIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => goToQuestion(qIndex - 1)}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap"
                  >
                    {isHi ? 'पिछला' : 'Previous'}
                  </button>
                )}
                {qIndex + 1 < filteredQuestions.length ? (
                  <button
                    type="button"
                    onClick={handleSaveAndNext}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold whitespace-nowrap"
                  >
                    {isHi ? 'सेव व अगला' : 'Save & Next'}
                    <ChevronRight size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void finishExamAndAwardXp()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap"
                  >
                    {isHi ? 'अंतिम सबमिट करें' : 'Final Submit'}
                  </button>
                )}
              </div>
            </div>
          </main>

          {/* RIGHT: Exam Hall Status & Question Palette (4 cols) */}
          <aside className="lg:col-span-4 bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
            {/* Live Status Summary Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60">
                <span className="w-6 h-6 rounded-md bg-emerald-600 text-white font-mono font-bold flex items-center justify-center tabular-nums shrink-0">
                  {paletteCounts.answered}
                </span>
                <span className="text-emerald-900 dark:text-emerald-200 font-medium leading-tight">
                  {isHi ? 'उत्तर दिया' : 'Answered'}
                </span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60">
                <span className="w-6 h-6 rounded-md bg-rose-600 text-white font-mono font-bold flex items-center justify-center tabular-nums shrink-0">
                  {paletteCounts.notAnswered}
                </span>
                <span className="text-rose-900 dark:text-rose-200 font-medium leading-tight">
                  {isHi ? 'उत्तर बाकी' : 'Not Answered'}
                </span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60">
                <span className="w-6 h-6 rounded-md bg-amber-500 text-slate-950 font-mono font-bold flex items-center justify-center tabular-nums shrink-0">
                  {paletteCounts.marked}
                </span>
                <span className="text-amber-900 dark:text-amber-200 font-medium leading-tight">
                  {isHi ? 'समीक्षा हेतु' : 'Marked'}
                </span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <span className="w-6 h-6 rounded-md bg-slate-400 dark:bg-slate-600 text-white font-mono font-bold flex items-center justify-center tabular-nums shrink-0">
                  {paletteCounts.notVisited}
                </span>
                <span className="text-slate-700 dark:text-slate-300 font-medium leading-tight">
                  {isHi ? 'नहीं देखा' : 'Not Visited'}
                </span>
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white">
                  {isHi ? 'प्रश्न तालिका' : 'Question Palette'}
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {paletteCounts.answered}/{filteredQuestions.length}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {filteredQuestions.map((q, idx) => {
                  const isCurrent = idx === qIndex;
                  const isAns = answers[idx] !== undefined;
                  const isRev = Boolean(reviewFlags[idx]);
                  const isVis = Boolean(visitedMap[idx]);
                  let cls = 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
                  if (isRev) cls = 'bg-amber-500 text-slate-950 border-amber-600';
                  else if (isAns) cls = 'bg-emerald-600 text-white border-emerald-700';
                  else if (isVis) cls = 'bg-rose-600 text-white border-rose-700';
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      className={`h-9 rounded-md border text-xs font-mono font-bold tabular-nums transition-transform ${cls} ${
                        isCurrent ? 'ring-2 ring-sky-500 ring-offset-2 dark:ring-offset-[#161b26] scale-105' : ''
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void finishExamAndAwardXp()}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
            >
              {isHi ? 'परीक्षा समाप्त कर परिणाम देखें' : 'Submit & View Scorecard'}
            </button>
            <button
              type="button"
              onClick={() => prepareSession([], secPerQ, false)}
              className="w-full py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
            >
              {isHi ? 'एग्ज़ाम हॉल से बाहर जाएं' : 'Exit to Exam Hall Lobby'}
            </button>
          </aside>
        </div>
      </div>
    );
  }

  // =========================================================================
  // LOBBY, SCORECARD & HIGH-YIELD TOPICS VIEW
  // =========================================================================
  return (
    <div
      data-no-translate="true"
      translate="no"
      className={embedded ? 'notranslate w-full space-y-5 pb-8' : 'notranslate max-w-5xl mx-auto p-4 sm:p-6 pb-24 space-y-6'}
    >
      {/* Clean Single-Row Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {!embedded && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 rounded-lg bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
              aria-label={isHi ? 'वापस जाएं' : 'Go back'}
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
              {isHi ? 'CBT परीक्षा हॉल' : 'CBT Exam Hall'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {isHi
                ? 'असली बोर्ड व JEE/NEET मार्किंग पैटर्न · बार-बार पूछे गए उच्च स्तरीय प्रश्न'
                : 'Authentic Board & JEE/NEET marking pattern · Repeated high-level PYQs'}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center rounded-lg bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 p-1 gap-0.5 shrink-0">
          <Languages size={14} className="text-sky-600 dark:text-sky-400 mx-1.5" />
          {(
            [
              { id: 'hi', label: 'हिंदी' },
              { id: 'both', label: isHi ? 'दोनों' : 'Both' },
              { id: 'en', label: 'ENG' },
            ] as const
          ).map((lang) => (
            <button
              key={lang.id}
              type="button"
              onClick={() => setDisplayLang(lang.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                displayLang === lang.id
                  ? 'bg-slate-900 text-white dark:bg-sky-600'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="inline-flex flex-wrap rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('exam_hall')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'exam_hall'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Target size={14} />
            {isHi ? `मॉक परीक्षा (${filteredQuestions.length})` : `Mock Test (${filteredQuestions.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('topics')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'topics'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen size={14} />
            {isHi ? `महत्वपूर्ण टॉपिक्स (${filteredTopics.length})` : `High-Yield Topics (${filteredTopics.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('papers')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'papers'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText size={14} />
            {isHi
              ? `मॉडल पेपर व PDF (${matchingDrivePdfs.length || CLASS_12_DRIVE_PDFS.length})`
              : `Model Papers & PDFs (${matchingDrivePdfs.length || CLASS_12_DRIVE_PDFS.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sheets')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'sheets'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sigma size={14} />
            {isHi
              ? `सूत्र व रिवीज़न शीट (${CLASS_11_12_FORMULA_SHEETS.length})`
              : `Formula Sheets (${CLASS_11_12_FORMULA_SHEETS.length})`}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setExamModeEnabled(!examModeEnabled)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
            examModeEnabled
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
              : 'bg-white dark:bg-[#161b26] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
          }`}
        >
          {isHi
            ? `ग्लोबल एग्ज़ाम मोड: ${examModeEnabled ? 'चालू' : 'बंद'}`
            : `Global Exam Mode: ${examModeEnabled ? 'ON' : 'OFF'}`}
        </button>
      </div>

      {/* Exact Class / Exam Selector */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400">
            {isHi ? 'अपनी परीक्षा या कक्षा चुनें (सटीक पैटर्न फ़िल्टर)' : 'Choose Your Exam or Class (Strict Isolation)'}
          </h2>
          {customPack && (
            <button
              type="button"
              onClick={() => {
                setCustomPack(null);
                setSubjectFilter('All');
              }}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
            >
              <RotateCcw size={12} />
              {isHi ? 'मुख्य प्रश्न बैंक पर लौटें' : 'Reset to Built-In Bank'}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {EXAM_TARGETS.map((ex) => {
            const active = targetExam === ex.id;
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setTargetExam(ex.id);
                  setSubjectFilter('All');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white dark:bg-[#161b26] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                }`}
              >
                {isHi ? EXAM_SHORT_HI[ex.id] : ex.shortLabel}
              </button>
            );
          })}
        </div>
      </section>

      {/* SCORECARD VIEW */}
      {activeTab === 'exam_hall' && phase === 'scorecard' && resultStats ? (
        <div className="space-y-6">
          <section className="rounded-xl bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Award size={26} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {isHi ? 'परीक्षा परिणाम पत्रक' : 'Official CBT Scorecard'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isHi ? EXAM_LABEL_HI[targetExam] : getExamTargetLabel(targetExam)} · {candidateName}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {freshUnseenQuestions.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleStartExam}
                    className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Play size={13} />
                    {isHi
                      ? `अगले नए प्रश्न (${upcomingCount})`
                      : `Next Fresh Test (${upcomingCount})`}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleResetSeenPool();
                      prepareSession([], secPerQ, false);
                    }}
                    className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <RotateCcw size={13} />
                    {isHi ? 'सभी प्रश्न रीसेट करें' : 'Reset Pool & Replay'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPhase('hall_lobby');
                    setActiveTab('papers');
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {isHi ? 'मॉडल पेपर व PDF खोलें' : 'Open Model Papers & PDFs'}
                </button>
              </div>
            </div>

            {/* Real Marking Breakdown Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">{isHi ? 'कुल अंक (नेगेटिव सहित)' : 'Net Score'}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {formatNum(resultStats.netMarks)} <span className="text-sm text-slate-400">/ {resultStats.maxMarks}</span>
                </p>
              </div>
              <div className="p-4 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60">
                <p className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 size={13} /> {isHi ? 'सही' : 'Correct'}
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-200 mt-1">
                  {resultStats.correct}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60">
                <p className="text-xs text-rose-700 dark:text-rose-300 flex items-center gap-1">
                  <XCircle size={13} /> {isHi ? 'गलत' : 'Wrong'}
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-rose-800 dark:text-rose-200 mt-1">
                  {resultStats.wrong}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <MinusCircle size={13} /> {isHi ? 'छोड़े गए' : 'Skipped'}
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200 mt-1">
                  {resultStats.skipped}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-300 pt-1">
              <span className="tabular-nums font-semibold">
                {isHi ? `सटीकता: ${resultStats.accuracyPct}%` : `Accuracy: ${resultStats.accuracyPct}%`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-semibold">
                {isHi ? `लिया गया समय: ${formatTimer(elapsedSec)} / ${formatTimer(initialTimerSec)}` : `Time: ${formatTimer(elapsedSec)} / ${formatTimer(initialTimerSec)}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                <Sparkles size={13} />
                +{earnedXp ?? resultStats.correct * 10} {isHi ? 'स्टडी XP मिले' : 'Study XP Earned'}
              </span>
            </div>
          </section>

          {/* Detailed Answer Key */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isHi ? 'विस्तृत उत्तर कुंजी एवं हल' : 'Detailed Answer Key & Explanations'}
            </h3>
            {filteredQuestions.map((q, idx) => {
              const userAns = answers[idx];
              const ok = userAns === q.correctIndex;
              const isSkipped = userAns === undefined;
              return (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                      {isHi ? `प्र.${idx + 1}` : `Q${idx + 1}`}. {renderBi(q.question, q.questionHi, displayLang)}
                    </p>
                    <span
                      className={`text-xs font-mono font-bold shrink-0 ${
                        ok
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : isSkipped
                            ? 'text-slate-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {ok ? `+${marking.correct}` : isSkipped ? '0' : `−${marking.wrong}`}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {isHi ? 'सही उत्तर:' : 'Correct:'} {renderBi(q.options[q.correctIndex], q.optionsHi[q.correctIndex], displayLang)}
                  </p>
                  {!isSkipped && !ok && (
                    <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                      {isHi ? 'आपका उत्तर:' : 'Your Answer:'} {renderBi(q.options[userAns], q.optionsHi[userAns], displayLang)}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
                    {renderBi(q.explanation, q.explanationHi, displayLang)}
                  </p>
                </div>
              );
            })}
          </section>
        </div>
      ) : activeTab === 'exam_hall' ? (
        /* EXAM HALL LOBBY / BRIEFING SCREEN */
        <div className="space-y-5">
          {/* Primary Exam Hall Briefing Card */}
          <section className="rounded-xl bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
              <div className="space-y-1.5 max-w-xl">
                <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                  {isHi ? 'असली कंप्यूटर आधारित परीक्षा हॉल' : 'Computer Based Test Briefing'}
                </p>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {isHi ? EXAM_LABEL_HI[targetExam] : getExamTargetLabel(targetExam)}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isHi
                    ? 'यह कोई सामान्य क्विज़ नहीं है — इसमें असली परीक्षा हॉल जैसी मार्किंग, नेगेटिव अंक, समीक्षा चिह्न और प्रश्न तालिका के साथ समयबद्ध अभ्यास मिलेगा।'
                    : 'Simulates an authentic exam hall with real marking scheme, negative marking, question palette navigation, mark-for-review, and final scorecard.'}
                </p>
              </div>
              {freshUnseenQuestions.length > 0 ? (
                <button
                  type="button"
                  onClick={handleStartExam}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold shrink-0 transition-colors"
                >
                  <Play size={16} />
                  {isHi ? `परीक्षा शुरू करें (${upcomingCount})` : `Start CBT Exam (${upcomingCount})`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleResetSeenPool}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold shrink-0 transition-colors"
                >
                  <RotateCcw size={16} />
                  {isHi ? 'नया राउंड रीसेट करें' : 'Reset Attempted Pool'}
                </button>
              )}
            </div>

            {/* Key Exam Spec Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isHi ? 'नए अनदेखे प्रश्न' : 'Fresh Unseen'}
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {freshUnseenQuestions.length}
                  <span className="text-xs text-slate-400 font-normal"> / {allPoolQuestions.length}</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{isHi ? 'कुल समय' : 'Duration'}</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {formatTimer(upcomingCount * secPerQ)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{isHi ? 'अधिकतम अंक' : 'Max Marks'}</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {upcomingCount * marking.correct}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{isHi ? 'अंकन नियम' : 'Marking'}</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  +{marking.correct}{marking.wrong > 0 ? ` / −${marking.wrong}` : ' / 0'}
                </p>
              </div>
            </div>

            {!customPack && completedInCurrentPool > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 px-3.5 py-2.5 text-xs">
                <span className="text-emerald-900 dark:text-emerald-200 font-medium">
                  {freshUnseenQuestions.length === 0
                    ? isHi
                      ? `बधाई! आपने इस सेक्शन के सभी ${allPoolQuestions.length} प्रश्न पूरे कर लिए हैं। दोबारा खेलने के लिए पूल रीसेट करें।`
                      : `All ${allPoolQuestions.length} questions in this pool are completed. Reset pool to replay.`
                    : isHi
                      ? `${completedInCurrentPool} हल किए गए प्रश्न दोबारा नहीं आएंगे — हर टेस्ट में बिल्कुल नए प्रश्न।`
                      : `${completedInCurrentPool} submitted question(s) are locked out so they won't repeat.`}
                </span>
                <button
                  type="button"
                  onClick={handleResetSeenPool}
                  className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  <RotateCcw size={12} />
                  {isHi ? 'पूल रीसेट' : 'Reset Pool'}
                </button>
              </div>
            )}

            {/* Subject, Priority, Session Size & Time/Q Filters */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {availableSubjects.length > 2 &&
                  availableSubjects.map((subj) => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => setSubjectFilter(subj)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                        subjectFilter === subj
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {translateSubject(subj, displayLang)}
                    </button>
                  ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Session size selector */}
                <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
                  {(
                    [
                      { id: 5, label: isHi ? '5 प्रश्न' : '5 Qs' },
                      { id: 10, label: isHi ? '10 प्रश्न' : '10 Qs' },
                      { id: 'all', label: isHi ? 'सभी नए' : 'All Fresh' },
                    ] as const
                  ).map((sz) => (
                    <button
                      key={String(sz.id)}
                      type="button"
                      onClick={() => setSessionSizePref(sz.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap ${
                        sessionSizePref === sz.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
                  {(
                    [
                      { id: 'all', label: isHi ? 'सभी' : 'All' },
                      { id: 'high', label: isHi ? 'उच्च' : 'High' },
                      { id: 'critical', label: isHi ? 'मोस्ट रिपीटेड' : 'Repeated' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPriorityFilter(f.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap ${
                        priorityFilter === f.id
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
                  <Clock size={12} className="text-slate-500 ml-1" />
                  {PACE_OPTIONS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setSecPerQ(p)}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono font-bold tabular-nums whitespace-nowrap ${
                        secPerQ === p
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isHi ? `${p}से.` : `${p}s`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Compact AI Chapter Generator */}
          <section className="rounded-xl bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-sky-600 dark:text-sky-400 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isHi
                  ? 'किसी विशेष अध्याय से उच्च स्तरीय मॉक टेस्ट बनाएं'
                  : 'Generate a High-Level Test From Any Chapter'}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={chapterInput}
                onChange={(e) => setChapterInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAnalyzeChapter();
                  }
                }}
                placeholder={
                  isHi
                    ? 'अध्याय लिखें (जैसे: विद्युत, रासायनिक साम्य, आनुवंशिकी)...'
                    : 'Type a chapter (e.g., Electrostatics, Chemical Equilibrium, Genetics)...'
                }
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
              <SmartMic onResult={(txt) => setChapterInput(txt)} />
              <button
                type="button"
                onClick={() => void handleAnalyzeChapter()}
                disabled={analyzing}
                className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
              >
                {analyzing ? <Loader2 size={14} className="animate-spin" /> : <TrendingUp size={14} />}
                <span className="hidden sm:inline">{isHi ? 'पेपर बनाएं' : 'Generate Paper'}</span>
              </button>
            </div>
            {analyzeError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1.5">
                <AlertCircle size={13} />
                {analyzeError}
              </p>
            )}
          </section>
        </div>
      ) : (
        /* TAB 2: High-Yield Topics */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTopics.map((item) => {
            const pMeta = PRIORITY_META[item.priority];
            const isSaved = Boolean(savedIds[item.id]);
            const pts = isHi ? item.keyRevisionPointsHi : item.keyRevisionPoints;
            return (
              <article
                key={item.id}
                className="bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                    <span className={`font-semibold ${pMeta.toneClass}`}>
                      {isHi ? pMeta.labelHi : pMeta.label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{renderBi(item.subject, item.subjectHi, displayLang)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.weightageHint}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {renderBi(item.title, item.titleHi, displayLang)}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {renderBi(item.expectedQuestionStyle, item.expectedQuestionStyleHi, displayLang)}
                  </p>
                  <ul className="space-y-1.5 pt-1">
                    {pts.map((pt, idx) => (
                      <li key={idx} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2 leading-relaxed">
                        <ShieldCheck size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setExamModeEnabled(true);
                      saveStudyBridge({ target: 'quiz', quizType: 'subject', topic: item.quizTopic });
                      navigate('/quiz');
                    }}
                    className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                  >
                    <HelpCircle size={13} />
                    {isHi ? 'अभ्यास क्विज़' : 'Practice'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExamModeEnabled(true);
                      saveStudyBridge({ target: 'summarize', text: item.summaryPrompt });
                      navigate('/summarize');
                    }}
                    className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold"
                  >
                    <BookOpen size={13} />
                    {isHi ? 'नोट्स देखें' : 'Notes'}
                  </button>
                  <button
                    type="button"
                    disabled={savingId === item.id || isSaved}
                    onClick={() => void handleSaveTopicNote(item)}
                    className={`inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border text-xs font-semibold ${
                      isSaved
                        ? 'border-emerald-300 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {savingId === item.id ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : isSaved ? (
                      <Check size={13} />
                    ) : (
                      <BookmarkPlus size={13} />
                    )}
                    {isSaved ? (isHi ? 'सेव हुआ' : 'Saved') : isHi ? 'सेव करें' : 'Save'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* TAB 3: CLASS 12 MODEL PAPERS, PYQs, QUESTION BANKS, CHIRAG BOOKS & NOTES PDF LIBRARY */}
      {activeTab === 'papers' && (
        <section className="space-y-4">
          <div className="rounded-xl bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText size={16} className="text-sky-600 dark:text-sky-400" />
                  {isHi
                    ? 'कक्षा 12 UP Board मॉडल पेपर, PYQ, अवतार व चिराग बुक PDF लाइब्रेरी'
                    : 'Class 12 UP Board Model Papers, PYQs, Avtar & Chirag PDF Library'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isHi
                    ? 'प्रीव्यू देखकर डाउनलोड करें या सीधे Google Drive में खोलें।'
                    : 'Preview before downloading or open directly in Google Drive.'}
                </p>
              </div>
              {matchingDrivePdfs.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllClass12Pdfs(true)}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  {isHi
                    ? `सभी ${CLASS_12_DRIVE_PDFS.length} कक्षा 12 PDF देखें`
                    : `Show All ${CLASS_12_DRIVE_PDFS.length} Class 12 PDFs`}
                </button>
              )}
              {showAllClass12Pdfs && targetExam !== 'all' && targetExam !== 'board_12' && (
                <button
                  type="button"
                  onClick={() => setShowAllClass12Pdfs(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  {isHi ? 'परीक्षा के अनुसार फ़िल्टर करें' : 'Reset Exam Filter'}
                </button>
              )}
            </div>

            {matchingDrivePdfs.length === 0 && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                {isHi
                  ? 'यह PDF संग्रह मुख्यतः कक्षा 12 UP Board (PCM/PCB/हिंदी/अंग्रेज़ी) के लिए है — नीचे सभी 42 PDF उपलब्ध हैं।'
                  : 'This PDF pack is curated for Class 12 UP Board (PCM/PCB/Hindi/English) — showing all 42 PDFs below.'}
              </div>
            )}

            {/* Category Filter Chips */}
            <div className="flex flex-wrap gap-1.5">
              {DRIVE_PDF_CATEGORIES.map((cat) => {
                const active = pdfCategoryFilter === cat.id;
                const pool = matchingDrivePdfs.length > 0 ? matchingDrivePdfs : CLASS_12_DRIVE_PDFS;
                const count = cat.id === 'all' ? pool.length : pool.filter((p) => p.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setPdfCategoryFilter(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                    }`}
                  >
                    {isHi ? cat.labelHi : cat.label} ({count})
                  </button>
                );
              })}
            </div>

            {/* Subject Filter Chips */}
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              {availablePdfSubjects.map((subj) => {
                const active = pdfSubjectFilter === subj;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setPdfSubjectFilter(subj)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-[#161b26] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                    }`}
                  >
                    {translateSubject(subj, displayLang)}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredDrivePdfs.length === 0 ? (
            <div className="rounded-xl bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {isHi ? 'इस फ़िल्टर में कोई PDF नहीं मिला।' : 'No PDFs match this filter.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setPdfCategoryFilter('all');
                  setPdfSubjectFilter('All');
                }}
                className="text-xs font-bold text-sky-600 dark:text-sky-400 underline"
              >
                {isHi ? 'सभी फ़िल्टर रीसेट करें' : 'Reset PDF filters'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredDrivePdfs.map((pdf) => {
                const catMeta = DRIVE_PDF_CATEGORIES.find((c) => c.id === pdf.category);
                return (
                  <article
                    key={pdf.id}
                    className="rounded-xl bg-white dark:bg-[#161b26] border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                        <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                          {translateSubject(pdf.subject, displayLang)}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {isHi ? catMeta?.labelHi : catMeta?.label}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                          {pdf.yearLabel}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {renderBi(pdf.title, pdf.titleHi, displayLang)}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {pdf.chapter} · {pdf.board}
                        </p>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {renderBi(pdf.summary, pdf.summaryHi, displayLang)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => openDrivePdfPreview(pdf)}
                        className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold"
                      >
                        <Eye size={13} />
                        {isHi ? 'प्रीव्यू देखें' : 'Preview PDF'}
                      </button>
                      <a
                        href={getDriveDownloadUrl(pdf.driveId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                      >
                        <Download size={13} />
                        {isHi ? 'डाउनलोड' : 'Download'}
                      </a>
                      <a
                        href={getDriveViewUrl(pdf.driveId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                        title={isHi ? 'Google Drive में खोलें' : 'Open in Google Drive'}
                      >
                        <ExternalLink size={13} />
                        Drive
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'sheets' && (
        <FormulaSheetsSection
          isHi={isHi}
          onAskAi={(sheet) => {
            saveStudyBridge({
              target: 'doubt',
              prompt: isHi
                ? `${sheet.classLabel} ${sheet.subjectHi} (${sheet.chapterLabel} - ${sheet.titleHi}) के सभी मुख्य सूत्र, आसान उदाहरण और परीक्षा में पूछे जाने वाले जरूरी प्रश्न समझाइए।`
                : `Explain ${sheet.classLabel} ${sheet.subject} (${sheet.chapterLabel} - ${sheet.title}) with key formulas, solved examples, and most asked exam questions.`,
              autoSubmit: true,
            });
            navigate('/doubt');
          }}
        />
      )}

      <StudyPdfPreviewModal
        isOpen={Boolean(paperPreviewPayload)}
        payload={paperPreviewPayload}
        onClose={() => setPaperPreviewPayload(null)}
        onConfirmDownload={async (payload) => {
          if (payload.downloadUrl) {
            const anchor = document.createElement('a');
            anchor.href = payload.downloadUrl;
            anchor.target = '_blank';
            anchor.rel = 'noopener noreferrer';
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
          }
        }}
      />
    </div>
  );
};
