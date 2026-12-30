import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers,
  Library,
  RefreshCw,
  Shuffle,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  LIBRARY_STREAMS,
  PRIMARY_CLASS_1_5_SUBJECTS,
  getBooksForClassAndMedium,
  getLibraryMcqs,
  isLibraryClassId,
  type LibraryBook,
  type LibraryClassId,
  type LibraryMedium,
  type LibraryStream,
} from '../data/bookLibraryCatalog';
import type { NcertClassBand } from '../data/ncertClass1to12Bank';
import { getCuratedQuizPool } from '../data/examPriorityData';
import { getMegaOfflineBatch } from '../data/megaOfflineQuestionEngine';
import {
  canonicalizeSubjectKey,
  doesSubjectMatch,
  getAllowedSubjectsForClass,
} from '../data/schoolSubjectMatcher';
import { getSchoolClassSubjectBankMcqs } from '../data/schoolQuizClassSubjectBank';
import { useAuth } from '../lib/AuthContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { getCurrentLocalStreak, saveQuizResult } from '../lib/studyUtils';
import { recordQuizForGamification } from '../lib/gamificationStore';
import { getFlashcardStats } from '../lib/flashcardsStore';
import { recordQuizWeakTopics } from '../lib/weakAreaStore';
import { computeQuizXp } from '../lib/levelLimits';

type SectionId = '1-5' | '6-8' | '9-10' | '11-12';
type SelectedClassValue =
  | '1' | '2' | '3' | '4' | '5'
  | '6' | '7' | '8' | '9' | '10' | '11' | '12'
  | 'random';
type DifficultyId = 'easy' | 'medium' | 'hard' | 'exam';

interface SectionConfig {
  id: SectionId;
  label: string;
  labelHi: string;
  stage: string;
  stageHi: string;
  classes: Exclude<SelectedClassValue, 'random'>[];
  accent: string;
  badge: string;
}

const SCHOOL_SECTIONS: SectionConfig[] = [
  {
    id: '1-5',
    label: 'Class 1 to 5',
    labelHi: 'कक्षा 1 से 5',
    stage: 'Primary School',
    stageHi: 'प्राथमिक स्तर',
    classes: ['1', '2', '3', '4', '5'],
    accent: 'from-sky-500 to-blue-600',
    badge: 'Primary',
  },
  {
    id: '6-8',
    label: 'Class 6 to 8',
    labelHi: 'कक्षा 6 से 8',
    stage: 'Middle School',
    stageHi: 'जूनियर / माध्यमिक',
    classes: ['6', '7', '8'],
    accent: 'from-emerald-500 to-teal-600',
    badge: 'Middle · Poorvi C6',
  },
  {
    id: '9-10',
    label: 'Class 9 to 10',
    labelHi: 'कक्षा 9 से 10',
    stage: 'High School / Boards',
    stageHi: 'हाई स्कूल / बोर्ड',
    classes: ['9', '10'],
    accent: 'from-indigo-500 to-violet-600',
    badge: 'High School',
  },
  {
    id: '11-12',
    label: 'Class 11 to 12',
    labelHi: 'कक्षा 11 से 12',
    stage: 'Intermediate / Senior',
    stageHi: 'इंटरमीडिएट / सीनियर',
    classes: ['11', '12'],
    accent: 'from-rose-500 to-orange-600',
    badge: 'Senior · Streams',
  },
];

interface SchoolQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subject: string;
  chapter?: string;
  keyPoints?: string[];
  formulaOrRule?: string;
  difficulty?: 'easy' | 'medium' | 'hard' | 'exam';
  classId?: string;
}

const SUBJECT_DISPLAY_MAP: Record<string, { en: string; hi: string }> = {
  mathematics: { en: 'Mathematics', hi: 'गणित' },
  science: { en: 'Science', hi: 'विज्ञान' },
  physics: { en: 'Physics', hi: 'भौतिक विज्ञान' },
  chemistry: { en: 'Chemistry', hi: 'रसायन विज्ञान' },
  biology: { en: 'Biology', hi: 'जीव विज्ञान' },
  social_science: { en: 'Social Science', hi: 'सामाजिक विज्ञान' },
  history: { en: 'History', hi: 'इतिहास' },
  geography: { en: 'Geography', hi: 'भूगोल' },
  political_science: { en: 'Political Science', hi: 'राजनीति विज्ञान' },
  economics: { en: 'Economics', hi: 'अर्थशास्त्र' },
  accountancy: { en: 'Accountancy', hi: 'लेखाशास्त्र' },
  business_studies: { en: 'Business Studies', hi: 'व्यवसाय अध्ययन' },
  hindi: { en: 'Hindi', hi: 'हिंदी' },
  english: { en: 'English', hi: 'अंग्रेज़ी' },
  sanskrit: { en: 'Sanskrit', hi: 'संस्कृत' },
  computer: { en: 'Computer Science', hi: 'कंप्यूटर विज्ञान' },
  physical_education: { en: 'Physical Education', hi: 'शारीरिक शिक्षा' },
  evs: { en: 'EVS', hi: 'पर्यावरण अध्ययन (EVS)' },
  gk: { en: 'General Knowledge', hi: 'सामान्य ज्ञान (GK)' },
  psychology: { en: 'Psychology', hi: 'मनोविज्ञान' },
  sociology: { en: 'Sociology', hi: 'समाजशास्त्र' },
};

function formatSubjectDisplay(raw: string | undefined, isHi: boolean, fallback: string): string {
  const canon = canonicalizeSubjectKey(raw);
  if (canon && canon !== 'all' && SUBJECT_DISPLAY_MAP[canon]) {
    return isHi ? SUBJECT_DISPLAY_MAP[canon].hi : SUBJECT_DISPLAY_MAP[canon].en;
  }
  return raw && raw.trim() ? raw.trim() : fallback;
}

function classToSection(cls: string): SectionId | null {
  const n = Number(cls);
  if (n >= 1 && n <= 5) return '1-5';
  if (n >= 6 && n <= 8) return '6-8';
  if (n >= 9 && n <= 10) return '9-10';
  if (n >= 11 && n <= 12) return '11-12';
  return null;
}

function classToNcertBand(cls: string): NcertClassBand {
  const n = Number(cls);
  if (n <= 2) return '1-2';
  if (n <= 5) return '3-5';
  if (n <= 8) return '6-8';
  if (n <= 10) return '9-10';
  return '11-12';
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const SchoolQuizPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { awardQuizCompletion, awardGamificationBonus, quizzesCompleted, currentBadge } = useUsageLimits();

  const [medium, setMedium] = useState<LibraryMedium>(() => {
    const pm = searchParams.get('medium');
    if (pm === 'english' || pm === 'hindi') return pm;
    try {
      const saved = localStorage.getItem('niraj_quiz_lang') || '';
      if (/english/i.test(saved)) return 'english';
    } catch {
      // ignore
    }
    return 'hindi';
  });

  const isHi = medium === 'hindi';

  const [selectedSection, setSelectedSection] = useState<SectionId | null>(() => {
    const pc = searchParams.get('class');
    return pc ? classToSection(pc) : null;
  });

  const [selectedClass, setSelectedClass] = useState<SelectedClassValue | null>(() => {
    const pc = searchParams.get('class');
    if (pc && Number(pc) >= 1 && Number(pc) <= 12) {
      return pc as SelectedClassValue;
    }
    return null;
  });

  const [resolvedRandomClass, setResolvedRandomClass] = useState<string>('6');
  const [stream, setStream] = useState<LibraryStream | 'all'>('all');
  const [selectedSubjectKey, setSelectedSubjectKey] = useState<string>(() => searchParams.get('subject') || 'all');
  const [selectedChapterId, setSelectedChapterId] = useState<string>(() => searchParams.get('chapter') || 'all');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<DifficultyId>('medium');
  const [timerEnabled, setTimerEnabled] = useState<boolean>(false);

  // Active quiz state
  const [phase, setPhase] = useState<'setup' | 'quiz' | 'result'>('setup');
  const [questions, setQuestions] = useState<SchoolQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [wrongList, setWrongList] = useState<SchoolQuestion[]>([]);
  const [timedOutCount, setTimedOutCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [totalTimeSec, setTotalTimeSec] = useState(0);
  const [lastXp, setLastXp] = useState(0);
  const [isRetryMode, setIsRetryMode] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const startTimeRef = useRef<number>(0);

  const toggleMedium = (next: LibraryMedium) => {
    setMedium(next);
    try {
      localStorage.setItem('niraj_quiz_lang', next === 'hindi' ? 'Hindi' : 'English');
    } catch {
      // ignore
    }
  };

  const activeSectionMeta = useMemo(
    () => SCHOOL_SECTIONS.find((s) => s.id === selectedSection) || null,
    [selectedSection]
  );

  // Determine the effective single class number for subject lookup
  const effectiveClassForLookup = useMemo(() => {
    if (!selectedSection) return null;
    if (selectedClass && selectedClass !== 'random') return selectedClass;
    if (selectedClass === 'random') return resolvedRandomClass;
    return null;
  }, [selectedSection, selectedClass, resolvedRandomClass]);

  const booksForClass = useMemo<LibraryBook[]>(() => {
    if (!effectiveClassForLookup || !isLibraryClassId(effectiveClassForLookup)) return [];
    return getBooksForClassAndMedium(effectiveClassForLookup as LibraryClassId, medium, stream);
  }, [effectiveClassForLookup, medium, stream]);

  const [isStarting, setIsStarting] = useState(false);

  const subjectOptions = useMemo(() => {
    if (!effectiveClassForLookup) return [];
    const cls = effectiveClassForLookup;
    const langLabel = medium === 'hindi' ? 'Hindi' : 'English';
    const baseList =
      Number(cls) <= 5
        ? PRIMARY_CLASS_1_5_SUBJECTS.map((s) => ({
            key: s.subjectKey,
            label: isHi ? s.subjectHi : s.subject,
            chapterCount: 0,
            baseMcqs: 0,
          }))
        : booksForClass.map((b) => ({
            key: b.subjectKey,
            label: isHi ? b.subjectHi : b.subject,
            chapterCount: b.chapters.length,
            baseMcqs: b.chapters.reduce((acc, ch) => acc + ch.mcqs.length, 0),
          }));

    return baseList.map((item) => {
      const bankCount = getSchoolClassSubjectBankMcqs({
        classId: cls,
        subjectKey: item.key,
        medium,
      }).length;
      const libCount = isLibraryClassId(cls)
        ? getLibraryMcqs({
            classId: cls as LibraryClassId,
            medium,
            subjectKey: item.key,
            subjectName: item.label,
          }).length
        : 0;
      const curatedCount = getCuratedQuizPool({
        quizType: 'subject',
        topic: canonicalizeSubjectKey(item.key),
        studentClass: `Class ${cls}${stream !== 'all' ? ` ${stream}` : ''}`,
        language: langLabel,
      }).filter((c) => doesSubjectMatch(c.subject, item.key, cls)).length;

      return {
        key: item.key,
        label: item.label,
        chapterCount: item.chapterCount,
        mcqCount: Math.max(item.baseMcqs, bankCount + libCount + curatedCount),
      };
    });
  }, [effectiveClassForLookup, booksForClass, isHi, medium, stream]);

  const activeBook = useMemo(() => {
    if (selectedSubjectKey === 'all') return null;
    return booksForClass.find((b) => b.subjectKey === selectedSubjectKey) || null;
  }, [booksForClass, selectedSubjectKey]);

  const chapterOptions = useMemo(() => activeBook?.chapters || [], [activeBook]);

  // Keep chapter reset when subject changes (unless deep-linked initially)
  const didInitRef = useRef(false);
  useEffect(() => {
    if (!didInitRef.current) {
      didInitRef.current = true;
      return;
    }
    setSelectedChapterId('all');
  }, [selectedSubjectKey, selectedClass, selectedSection]);

  const pickSection = (secId: SectionId) => {
    setSelectedSection(secId);
    setSelectedClass(null);
    setSelectedSubjectKey('all');
    setSelectedChapterId('all');
    setStream('all');
    setSetupError(null);
  };

  const pickClass = (cls: SelectedClassValue) => {
    setSelectedClass(cls);
    setSetupError(null);
    if (cls === 'random' && activeSectionMeta) {
      const rand = activeSectionMeta.classes[Math.floor(Math.random() * activeSectionMeta.classes.length)];
      setResolvedRandomClass(rand);
    }
    setSelectedSubjectKey('all');
    setSelectedChapterId('all');
  };

  const [pdfBookState, setPdfBookState] = useState<{
    classId: string;
    medium: LibraryMedium;
    subjectKey: string;
    items: SchoolQuestion[];
  }>({ classId: '', medium: 'hindi', subjectKey: 'all', items: [] });

  const fetchPdfMcqsFromServer = async (
    cls: string,
    med: LibraryMedium,
    subKey: string,
    timeoutMs = 2500
  ): Promise<SchoolQuestion[]> => {
    if (!cls || !isLibraryClassId(cls)) return [];
    const params = new URLSearchParams({ classId: cls, medium: med });
    const canon = canonicalizeSubjectKey(subKey);
    if (canon && canon !== 'all') {
      params.set('subjectKey', canon);
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(`/api/book-library/mcqs?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      if (!data?.ok || !Array.isArray(data.mcqs)) return [];
      const medIsHi = med === 'hindi';
      return data.mcqs.map((m: any, i: number) => ({
        id: String(m.id || `bkpdf_mcq_${cls}_${i}`),
        question: String(m.question || ''),
        options: Array.isArray(m.options) ? m.options.map(String) : [],
        correctIndex: Number(m.correctIndex) || 0,
        explanation: String(
          m.explanation || (medIsHi ? 'पुस्तक PDF पर आधारित सही उत्तर।' : 'Verified from textbook PDF.')
        ),
        subject: formatSubjectDisplay(m.subject, medIsHi, formatSubjectDisplay(subKey, medIsHi, `Class ${cls}`)),
        chapter: m.chapter ? String(m.chapter) : undefined,
        classId: String(m.classId || cls),
      }));
    } catch {
      return [];
    } finally {
      window.clearTimeout(timer);
    }
  };

  useEffect(() => {
    const cls = selectedClass && selectedClass !== 'random' ? selectedClass : resolvedRandomClass;
    if (!cls || !isLibraryClassId(cls)) {
      setPdfBookState({ classId: '', medium, subjectKey: selectedSubjectKey, items: [] });
      return;
    }
    let cancelled = false;
    fetchPdfMcqsFromServer(cls, medium, selectedSubjectKey, 4000).then((items) => {
      if (cancelled) return;
      setPdfBookState({ classId: cls, medium, subjectKey: selectedSubjectKey, items });
    });
    return () => {
      cancelled = true;
    };
  }, [selectedClass, resolvedRandomClass, medium, selectedSubjectKey]);

  const buildQuestionPool = (chosenClass: string, livePdfItems: SchoolQuestion[]): SchoolQuestion[] => {
    const langLabel = medium === 'hindi' ? 'Hindi' : 'English';
    const canonicalTarget = canonicalizeSubjectKey(selectedSubjectKey);
    const allowedStreamSubjects = getAllowedSubjectsForClass(chosenClass, stream);
    const isSpecificSubject = canonicalTarget !== 'all';

    const matchesSelection = (qSubject: string | undefined, qClassId?: string): boolean => {
      if (qClassId && String(qClassId).trim() !== String(chosenClass).trim()) {
        return false;
      }
      if (isSpecificSubject) {
        return doesSubjectMatch(qSubject, canonicalTarget, chosenClass);
      }
      return allowedStreamSubjects.some((allowed) => doesSubjectMatch(qSubject, allowed, chosenClass));
    };

    const pool: SchoolQuestion[] = [];
    const seen = new Set<string>();

    const pushUnique = (q: SchoolQuestion) => {
      const norm = q.question.trim().toLowerCase();
      if (!norm || seen.has(norm) || !Array.isArray(q.options) || q.options.length < 2) return;
      if (!matchesSelection(q.subject, q.classId)) return;
      seen.add(norm);
      pool.push(q);
    };

    // 0. Server-backed uploaded PDF + Curated NCERT Study Pack MCQs (strictly matching chosenClass & subject)
    for (const pm of livePdfItems) {
      pushUnique(pm);
    }

    // 1. Dedicated Class- & Subject-Specific Offline School Bank (Classes 1-12)
    const classBankMcqs = getSchoolClassSubjectBankMcqs({
      classId: chosenClass,
      subjectKey: selectedSubjectKey,
      medium,
      allowedSubjects: allowedStreamSubjects,
    });
    for (const bm of classBankMcqs) {
      pushUnique({
        ...bm,
        classId: chosenClass,
      });
    }

    // 2. Curated textbook MCQs (Class 6 Poorvi & Class 12 Flamingo)
    if (isLibraryClassId(chosenClass)) {
      const subjectName = activeBook ? (isHi ? activeBook.subjectHi : activeBook.subject) : undefined;
      const libMcqs = getLibraryMcqs({
        classId: chosenClass as LibraryClassId,
        medium,
        subjectKey: isSpecificSubject ? canonicalTarget : undefined,
        subjectName,
        chapterId: selectedChapterId === 'all' ? undefined : selectedChapterId,
      });

      for (const m of libMcqs) {
        pushUnique({
          id: m.id,
          question: m.question,
          options: m.options,
          correctIndex: m.correctIndex,
          explanation: m.explanation,
          subject: formatSubjectDisplay(m.subject, isHi, m.subject),
          chapter: m.chapter,
          keyPoints: m.keyPoints,
          formulaOrRule: m.formulaOrRule,
          classId: chosenClass,
        });
      }
    }

    // 3. Curated NCERT / Board pool (strictly filtered by class, stream, and canonical subject)
    const curated = getCuratedQuizPool({
      quizType: isSpecificSubject ? 'subject' : 'mixed',
      topic: isSpecificSubject ? canonicalTarget : '',
      studentClass: `Class ${chosenClass}${stream !== 'all' ? ` ${stream}` : ''}`,
      language: langLabel,
    });

    for (const c of curated) {
      const resolvedSub = formatSubjectDisplay(
        c.subject,
        isHi,
        isSpecificSubject ? formatSubjectDisplay(canonicalTarget, isHi, `Class ${chosenClass}`) : `Class ${chosenClass}`
      );
      pushUnique({
        id: `cur_${pool.length}_${c.question.slice(0, 14)}`,
        question: c.question,
        options: c.options,
        correctIndex: c.correctIndex,
        explanation:
          c.explanation ||
          (isHi ? 'NCERT पाठ्यक्रम पर आधारित सही उत्तर।' : 'Verified answer based on NCERT syllabus.'),
        subject: resolvedSub,
        chapter: c.chapter,
        keyPoints: c.keyPoints,
        formulaOrRule: c.formulaOrRule,
        classId: chosenClass,
      });
    }

    // 4. Mega offline NCERT band supplement if still below questionCount (ALWAYS pass subjectKey!)
    if (pool.length < questionCount) {
      const band = classToNcertBand(chosenClass);
      const mega = getMegaOfflineBatch({
        classBand: band,
        language: langLabel,
        count: Math.max(questionCount * 3, 24),
        allowFullBank: true,
        subjectKey: isSpecificSubject ? canonicalTarget : undefined,
      });
      for (const mq of mega.items) {
        pushUnique({
          id: `mega_${pool.length}_${mq.question.slice(0, 14)}`,
          question: mq.question,
          options: mq.options,
          correctIndex: mq.correctIndex,
          explanation: mq.explanation || (isHi ? 'सही उत्तर।' : 'Correct answer.'),
          subject: formatSubjectDisplay(mq.subject, isHi, mq.subject || `Class ${chosenClass}`),
          chapter: mq.chapter,
          keyPoints: mq.keyPoints,
          formulaOrRule: mq.formulaOrRule,
          classId: chosenClass,
        });
      }
    }

    // Final strict safety guard
    const strictPool = pool.filter((q) => matchesSelection(q.subject, q.classId));

    // Chapter prioritization (stays strictly within selected subject)
    if (selectedChapterId !== 'all') {
      const activeCh = chapterOptions.find((ch) => ch.id === selectedChapterId);
      const chTokens = [activeCh?.title, activeCh?.titleHi]
        .filter(Boolean)
        .map((s) => String(s).toLowerCase());
      const chapterItems = strictPool.filter(
        (q) =>
          q.id.startsWith('p_c6_') ||
          (q.chapter && chTokens.some((tok) => q.chapter!.toLowerCase().includes(tok)))
      );
      const rest = shuffleArray(strictPool.filter((q) => !chapterItems.includes(q)));
      return [...shuffleArray(chapterItems), ...rest].slice(0, questionCount);
    }

    // Prioritize matching difficulty without dropping valid questions
    const diffMatch = shuffleArray(strictPool.filter((q) => q.difficulty === difficulty));
    const diffOther = shuffleArray(strictPool.filter((q) => q.difficulty !== difficulty));
    const orderedPool = [...diffMatch, ...diffOther];

    // If Mixed Subjects is explicitly chosen, interleave subjects round-robin so every subject appears fairly
    if (!isSpecificSubject) {
      const buckets = new Map<string, SchoolQuestion[]>();
      for (const item of orderedPool) {
        const key = canonicalizeSubjectKey(item.subject) || 'other';
        const list = buckets.get(key) || [];
        list.push(item);
        buckets.set(key, list);
      }
      const keys = shuffleArray(Array.from(buckets.keys()));
      const interleaved: SchoolQuestion[] = [];
      let added = true;
      while (added && interleaved.length < questionCount) {
        added = false;
        for (const k of keys) {
          const list = buckets.get(k);
          if (list && list.length > 0) {
            interleaved.push(list.shift()!);
            added = true;
            if (interleaved.length >= questionCount) break;
          }
        }
      }
      return interleaved;
    }

    return orderedPool.slice(0, questionCount);
  };

  const startQuiz = async () => {
    if (isStarting) return;
    if (!activeSectionMeta) {
      setSetupError(isHi ? 'पहले क्लास सेक्शन चुनें।' : 'Please select a class section first.');
      return;
    }
    if (!selectedClass) {
      setSetupError(isHi ? 'कृपया कोई एक क्लास या Random चुनें।' : 'Please pick a single class or Random.');
      return;
    }
    const chosenClass =
      selectedClass === 'random'
        ? activeSectionMeta.classes[Math.floor(Math.random() * activeSectionMeta.classes.length)]
        : selectedClass;
    setResolvedRandomClass(chosenClass);

    setIsStarting(true);
    try {
      const isCacheFresh =
        pdfBookState.classId === chosenClass &&
        pdfBookState.medium === medium &&
        pdfBookState.subjectKey === selectedSubjectKey;

      const livePdfItems = isCacheFresh
        ? pdfBookState.items
        : await fetchPdfMcqsFromServer(chosenClass, medium, selectedSubjectKey, 1800);

      if (!isCacheFresh && livePdfItems.length > 0) {
        setPdfBookState({
          classId: chosenClass,
          medium,
          subjectKey: selectedSubjectKey,
          items: livePdfItems,
        });
      }

      const built = buildQuestionPool(chosenClass, livePdfItems);
      if (built.length === 0) {
        setSetupError(
          isHi
            ? 'इस विषय और क्लास के लिए अभी प्रश्न उपलब्ध नहीं हैं। कृपया दूसरा विषय या "सभी विषय मिक्स" चुनें।'
            : 'No questions found for this class & subject yet. Please try another subject or Mixed Subjects.'
        );
        return;
      }

      setSetupError(null);
      setQuestions(built);
      setCurrentIndex(0);
      setPickedIndex(null);
      setScore(0);
      setWrongList([]);
      setTimedOutCount(0);
      setSecondsLeft(30);
      setIsRetryMode(false);
      startTimeRef.current = Date.now();
      setPhase('quiz');
    } finally {
      setIsStarting(false);
    }
  };

  const startRetryWrong = () => {
    if (wrongList.length === 0) return;
    setQuestions(shuffleArray(wrongList));
    setCurrentIndex(0);
    setPickedIndex(null);
    setScore(0);
    setWrongList([]);
    setTimedOutCount(0);
    setSecondsLeft(30);
    setIsRetryMode(true);
    startTimeRef.current = Date.now();
    setPhase('result'); // reset briefly then quiz
    setPhase('quiz');
  };

  // Optional 30s question timer
  useEffect(() => {
    if (phase !== 'quiz' || !timerEnabled || pickedIndex !== null) return;
    if (secondsLeft <= 0) {
      const currentQ = questions[currentIndex];
      setPickedIndex(-1);
      setTimedOutCount((prev) => prev + 1);
      if (currentQ) {
        setWrongList((prev) => (prev.some((x) => x.id === currentQ.id) ? prev : [...prev, currentQ]));
      }
      return;
    }
    const t = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [phase, timerEnabled, pickedIndex, secondsLeft, questions, currentIndex]);

  const handlePickOption = (idx: number) => {
    if (pickedIndex !== null) return;
    const currentQ = questions[currentIndex];
    setPickedIndex(idx);
    if (idx === currentQ.correctIndex) {
      setScore((s) => s + 1);
    } else {
      setWrongList((prev) => (prev.some((x) => x.id === currentQ.id) ? prev : [...prev, currentQ]));
    }
  };

  const finishQuiz = async (finalScore: number, finalWrong: SchoolQuestion[], finalTimedOut: number) => {
    const elapsedSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    const total = Math.max(1, questions.length);
    const accuracy = Math.round((finalScore / total) * 100);
    setTotalTimeSec(elapsedSec);

    const xpInfo = computeQuizXp(finalScore, accuracy);
    setLastXp(xpInfo.totalXp);
    setPhase('result');

    const clsLabel = `Class ${selectedClass === 'random' ? resolvedRandomClass : selectedClass || '6'}`;
    const subLabel =
      selectedSubjectKey === 'all'
        ? 'Mixed Subjects'
        : subjectOptions.find((s) => s.key === selectedSubjectKey)?.label || selectedSubjectKey;

    try {
      await saveQuizResult({
        user,
        subject: `${clsLabel} · ${subLabel}`,
        score: finalScore,
        total,
        wrongCount: finalWrong.length,
        timedOutCount: finalTimedOut,
        timeSpentSec: elapsedSec,
        avgTimeSec: Number((elapsedSec / total).toFixed(1)),
        accuracy,
        studentClass: clsLabel,
      });
      await awardQuizCompletion(finalScore, total, accuracy, { isRetryWrong: isRetryMode });
      if (finalWrong.length > 0) {
        recordQuizWeakTopics({
          user,
          subject: subLabel,
          topic: subLabel,
          totalQuestions: total,
          correctCount: finalScore,
          missed: finalWrong.map((w) => ({
            question: w.question,
            correctAnswer: w.options[w.correctIndex] || '',
            explanation: w.explanation,
          })),
        });
      }
      const fcStats = getFlashcardStats();
      await recordQuizForGamification({
        uid: user?.uid,
        accuracy,
        streak: getCurrentLocalStreak(user?.uid || 'guest'),
        quizzesCompleted: quizzesCompleted + (isRetryMode ? 0 : 1),
        currentLevel: currentBadge.level,
        flashcardsReviewedToday: fcStats.reviewedTodayCount,
        awardBonus: awardGamificationBonus,
      });
    } catch {
      // non-fatal local/offline save
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((i) => i + 1);
      setPickedIndex(null);
      setSecondsLeft(30);
    } else {
      void finishQuiz(score, wrongList, timedOutCount);
    }
  };

  const currentQuestion = questions[currentIndex];
  const activeBookLibraryLink = useMemo(() => {
    const cls = selectedClass === 'random' ? resolvedRandomClass : selectedClass;
    if (!cls || !isLibraryClassId(cls)) return '/book-library';
    const params = new URLSearchParams();
    params.set('class', cls);
    params.set('medium', medium);
    if (selectedSubjectKey !== 'all') params.set('subject', selectedSubjectKey);
    return `/book-library?${params.toString()}`;
  }, [selectedClass, resolvedRandomClass, medium, selectedSubjectKey]);

  // ==================== QUIZ RUNNER VIEW ====================
  if (phase === 'quiz' && currentQuestion) {
    const progressPct = Math.round(((currentIndex + 1) / questions.length) * 100);
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#141821] border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600"
          >
            <ArrowLeft size={15} />
            {isHi ? 'बदलें' : 'Exit'}
          </button>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
              {isHi
                ? `कक्षा ${selectedClass === 'random' ? resolvedRandomClass : selectedClass}`
                : `Class ${selectedClass === 'random' ? resolvedRandomClass : selectedClass}`}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              {currentIndex + 1} / {questions.length}
            </span>
            {timerEnabled && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-extrabold ${
                  secondsLeft <= 8
                    ? 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-300'
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                }`}
              >
                <Clock size={12} />
                {secondsLeft}s
              </span>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <motion.div
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.25 }}
            className="h-full bg-gradient-to-r from-blue-600 to-emerald-500"
          />
        </div>

        {/* Question Card */}
        <div className="bg-white dark:bg-[#141821] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
              {currentQuestion.subject}
            </span>
            {currentQuestion.chapter && (
              <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {currentQuestion.chapter}
              </span>
            )}
            {isRetryMode && (
              <span className="px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                {isHi ? 'गलत प्रश्नों का अभ्यास' : 'Retry Wrong'}
              </span>
            )}
          </div>

          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-relaxed">
            {currentQuestion.question}
          </h2>

          <div className="space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const answered = pickedIndex !== null;
              const isCorrect = idx === currentQuestion.correctIndex;
              const isPicked = pickedIndex === idx;
              let cls =
                'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-blue-500';
              if (answered) {
                if (isCorrect) {
                  cls =
                    'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-100';
                } else if (isPicked && !isCorrect) {
                  cls = 'bg-red-50 dark:bg-red-950/50 border-red-500 text-red-900 dark:text-red-100';
                } else {
                  cls =
                    'bg-slate-50/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-400';
                }
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered}
                  onClick={() => handlePickOption(idx)}
                  className={`w-full text-left px-4 py-3 rounded-xl border-2 text-sm font-semibold flex items-center justify-between gap-3 transition-all ${cls}`}
                >
                  <span>
                    <strong className="mr-2">{String.fromCharCode(65 + idx)}.</strong>
                    {opt}
                  </span>
                  {answered && isCorrect && <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />}
                  {answered && isPicked && !isCorrect && <XCircle size={18} className="text-red-500 shrink-0" />}
                </button>
              );
            })}
          </div>

          {pickedIndex !== null && (
            <div className="space-y-3 pt-1">
              <div
                className={`p-4 rounded-xl border text-xs sm:text-sm space-y-1.5 ${
                  pickedIndex === currentQuestion.correctIndex
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-100'
                    : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-100'
                }`}
              >
                <p className="font-black">
                  {pickedIndex === -1
                    ? isHi ? 'समय समाप्त!' : 'Time Up!'
                    : pickedIndex === currentQuestion.correctIndex
                    ? isHi ? 'बिल्कुल सही उत्तर!' : 'Correct Answer!'
                    : isHi ? 'सही उत्तर देखें:' : 'Correct Answer:'}
                </p>
                <p className="leading-relaxed">{currentQuestion.explanation}</p>
                {currentQuestion.formulaOrRule && (
                  <p className="font-bold pt-1 text-blue-700 dark:text-blue-300">
                    {currentQuestion.formulaOrRule}
                  </p>
                )}
                {currentQuestion.keyPoints && currentQuestion.keyPoints.length > 0 && (
                  <ul className="list-disc pl-4 pt-1 space-y-0.5">
                    {currentQuestion.keyPoints.slice(0, 3).map((kp, ki) => (
                      <li key={ki}>{kp}</li>
                    ))}
                  </ul>
                )}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                {currentIndex + 1 < questions.length
                  ? isHi ? 'अगला प्रश्न' : 'Next Question'
                  : isHi ? 'परिणाम देखें' : 'View Results'}
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== RESULT VIEW ====================
  if (phase === 'result') {
    const total = Math.max(1, questions.length);
    const accuracy = Math.round((score / total) * 100);
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="bg-white dark:bg-[#141821] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-sm">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-lg">
            <Trophy size={32} />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">
              {accuracy >= 80
                ? isHi ? 'शाबाश! शानदार प्रदर्शन' : 'Awesome Job!'
                : accuracy >= 50
                ? isHi ? 'अच्छा प्रयास!' : 'Good Effort!'
                : isHi ? 'अभ्यास जारी रखें!' : 'Keep Practicing!'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isHi
                ? `कक्षा ${selectedClass === 'random' ? resolvedRandomClass : selectedClass} · ${totalTimeSec} सेकंड में पूरा`
                : `Class ${selectedClass === 'random' ? resolvedRandomClass : selectedClass} · Finished in ${totalTimeSec}s`}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
              <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300">
                {score}/{total}
              </p>
              <p className="text-[11px] font-bold text-slate-500">{isHi ? 'स्कोर' : 'Score'}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
              <p className="text-2xl font-black text-blue-700 dark:text-blue-300">{accuracy}%</p>
              <p className="text-[11px] font-bold text-slate-500">{isHi ? 'सटीकता' : 'Accuracy'}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900">
              <p className="text-2xl font-black text-amber-700 dark:text-amber-300">+{lastXp}</p>
              <p className="text-[11px] font-bold text-slate-500">Study XP</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            {wrongList.length > 0 && (
              <button
                type="button"
                onClick={startRetryWrong}
                className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2"
              >
                <RefreshCw size={15} />
                {isHi ? `गलत प्रश्न दोबारा (${wrongList.length})` : `Retry Wrong (${wrongList.length})`}
              </button>
            )}
            <button
              type="button"
              onClick={startQuiz}
              className="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2"
            >
              <Sparkles size={15} />
              {isHi ? 'नया क्विज़ शुरू करें' : 'Play Again'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 underline-offset-2 hover:underline"
            >
              {isHi ? 'क्लास / विषय बदलें' : 'Change Class / Subject'}
            </button>
            <button
              type="button"
              onClick={() => navigate(activeBookLibraryLink)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              <Library size={13} />
              {isHi ? 'बुक लाइब्रेरी खोलें' : 'Open Book Library'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== SETUP VIEW (2-LEVEL CLASS + SUBJECT/CHAPTER) ====================
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Hero Header */}
      <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-teal-600 rounded-3xl p-5 sm:p-7 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-[11px] font-extrabold uppercase tracking-wider">
              <GraduationCap size={14} />
              {isHi ? 'अलग स्कूल क्विज़ सेक्शन' : 'Standalone School Quiz'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {isHi ? 'स्कूल क्विज़ (कक्षा 1–12)' : 'School Quiz (Class 1–12)'}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 max-w-xl">
              {isHi
                ? 'पहले अपना क्लास सेक्शन चुनें, फिर सिंगल क्लास या Random चुनकर विषय-वार, अध्याय-वार या मिक्स क्विज़ खेलें।'
                : 'Choose your class section, pick a single class or Random, then practise subject-wise, chapter-wise, or mixed.'}
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2.5">
            {/* Medium Toggle */}
            <div className="inline-flex p-1 rounded-xl bg-white/15 backdrop-blur border border-white/20">
              <button
                type="button"
                onClick={() => toggleMedium('hindi')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                  isHi ? 'bg-white text-blue-700 shadow' : 'text-white/90 hover:text-white'
                }`}
              >
                हिंदी माध्यम
              </button>
              <button
                type="button"
                onClick={() => toggleMedium('english')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                  !isHi ? 'bg-white text-blue-700 shadow' : 'text-white/90 hover:text-white'
                }`}
              >
                English Medium
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate('/book-library')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold transition-colors"
            >
              <BookOpen size={13} />
              {isHi ? 'बुक लाइब्रेरी खोलें' : 'Open Book Library'}
            </button>
          </div>
        </div>
      </div>

      {/* STEP 1: Pick Class Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
            {isHi ? '1. क्लास सेक्शन चुनें' : '1. Select Class Section'}
          </h2>
          {selectedSection && (
            <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
              {isHi ? activeSectionMeta?.labelHi : activeSectionMeta?.label}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {SCHOOL_SECTIONS.map((sec) => {
            const active = selectedSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => pickSection(sec.id)}
                className={`relative text-left p-4 rounded-2xl border-2 transition-all ${
                  active
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 shadow-md scale-[1.01]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] hover:border-blue-400'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${sec.accent} text-white flex items-center justify-center mb-3 shadow-sm`}>
                  <GraduationCap size={20} />
                </div>
                <p className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  {isHi ? sec.labelHi : sec.label}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                  {isHi ? sec.stageHi : sec.stage}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* STEP 2: Pick Single Class OR Random inside Section */}
      {activeSectionMeta && (
        <section className="bg-white dark:bg-[#141821] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
            {isHi
              ? `2. ${activeSectionMeta.labelHi} में अपनी क्लास चुनें (या Random)`
              : `2. Pick a Class inside ${activeSectionMeta.label} (or Random)`}
          </h2>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {activeSectionMeta.classes.map((cls) => {
              const active = selectedClass === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => pickClass(cls)}
                  className={`py-3 px-2 rounded-xl border-2 text-center font-extrabold text-xs sm:text-sm transition-all ${
                    active
                      ? 'bg-blue-600 border-blue-600 text-white shadow-md'
                      : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-blue-400'
                  }`}
                >
                  {isHi ? `कक्षा ${cls}` : `Class ${cls}`}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => pickClass('random')}
              className={`py-3 px-2 rounded-xl border-2 text-center font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-all ${
                selectedClass === 'random'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 border-amber-500 text-white shadow-md'
                  : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:border-amber-500'
              }`}
            >
              <Shuffle size={14} />
              {`Random (${activeSectionMeta.id})`}
            </button>
          </div>
          {selectedClass === 'random' && (
            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              {isHi
                ? `Random चुना गया — इस सेक्शन से अपने आप कक्षा ${resolvedRandomClass} या कोई भी क्लास चुनी जाएगी।`
                : `Random mode enabled — a class from ${activeSectionMeta.label} will be picked automatically when you start.`}
            </p>
          )}
        </section>
      )}

      {/* STEP 3: Subject, Chapter & Quiz Settings */}
      {activeSectionMeta && selectedClass && (
        <section className="bg-white dark:bg-[#141821] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-5">
          {/* Stream Filter for Class 11–12 */}
          {(effectiveClassForLookup === '11' || effectiveClassForLookup === '12') && (
            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {isHi ? 'स्ट्रीम फ़िल्टर' : 'Stream Filter'}
              </p>
              <div className="flex flex-wrap gap-2">
                {LIBRARY_STREAMS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setStream(st.id);
                      setSelectedSubjectKey('all');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                      stream === st.id
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {isHi ? st.labelHi : st.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Subject Picker */}
          <div className="space-y-2.5">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              {isHi ? '3. विषय चुनें (या सभी विषय मिक्स)' : '3. Choose Subject (or Mixed Subjects)'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedSubjectKey('all')}
                className={`p-3 rounded-xl border-2 text-left transition-all ${
                  selectedSubjectKey === 'all'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-emerald-400'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold">
                  <Layers size={14} />
                  {isHi ? 'सभी विषय मिक्स' : 'Mixed Subjects'}
                </div>
                <p className={`text-[10px] mt-0.5 ${selectedSubjectKey === 'all' ? 'text-emerald-100' : 'text-slate-500'}`}>
                  {isHi ? 'पूरा सिलेबस अभ्यास' : 'All subjects combined'}
                </p>
              </button>

              {subjectOptions.map((sub) => {
                const active = selectedSubjectKey === sub.key;
                return (
                  <button
                    key={sub.key}
                    type="button"
                    onClick={() => setSelectedSubjectKey(sub.key)}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${
                      active
                        ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-blue-400'
                    }`}
                  >
                    <p className="text-xs sm:text-sm font-extrabold truncate">{sub.label}</p>
                    <p className={`text-[10px] mt-0.5 ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                      {sub.chapterCount > 0
                        ? isHi
                          ? `${sub.chapterCount} पाठ · ${sub.mcqCount}+ प्रश्न`
                          : `${sub.chapterCount} Ch · ${sub.mcqCount}+ Qs`
                        : sub.mcqCount > 0
                          ? isHi
                            ? `${sub.mcqCount}+ प्रश्न तैयार`
                            : `${sub.mcqCount}+ Qs Ready`
                          : isHi ? 'NCERT विषय' : 'NCERT Subject'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chapter Dropdown when chapters exist (e.g., Class 6 English Poorvi!) */}
          {chapterOptions.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block">
                {isHi ? 'अध्याय चुनें (Chapter-wise Practice)' : 'Select Chapter (Chapter-wise Practice)'}
              </label>
              <select
                value={selectedChapterId}
                onChange={(e) => setSelectedChapterId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">
                  {isHi
                    ? `सभी अध्याय (${chapterOptions.length} पाठ मिक्स)`
                    : `All Chapters (${chapterOptions.length} chapters mixed)`}
                </option>
                {chapterOptions.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {isHi ? `${ch.chapterNo}. ${ch.titleHi}` : `${ch.chapterNo}. ${ch.title}`} ({ch.mcqs.length} MCQs)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Quiz Options Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                {isHi ? 'प्रश्नों की संख्या' : 'Questions'}
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {[5, 10, 15, 20].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setQuestionCount(cnt)}
                    className={`py-2 rounded-lg text-xs font-extrabold border transition-colors ${
                      questionCount === cnt
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                {isHi ? 'कठिनाई स्तर' : 'Difficulty'}
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  { id: 'easy', label: isHi ? 'आसान' : 'Easy' },
                  { id: 'medium', label: isHi ? 'मध्यम' : 'Med' },
                  { id: 'hard', label: isHi ? 'कठिन' : 'Hard' },
                  { id: 'exam', label: isHi ? 'बोर्ड' : 'Exam' },
                ] as Array<{ id: DifficultyId; label: string }>).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficulty(d.id)}
                    className={`py-2 rounded-lg text-xs font-extrabold border transition-colors ${
                      difficulty === d.id
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                {isHi ? 'टाइमर (30s / प्रश्न)' : 'Timer (30s / Q)'}
              </p>
              <button
                type="button"
                onClick={() => setTimerEnabled((t) => !t)}
                className={`w-full py-2 rounded-lg text-xs font-extrabold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                  timerEnabled
                    ? 'bg-amber-500 border-amber-500 text-white'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Clock size={13} />
                {timerEnabled ? (isHi ? 'टाइमर चालू' : 'Timer ON') : isHi ? 'टाइमर बंद' : 'Timer OFF'}
              </button>
            </div>
          </div>

          {setupError && (
            <p className="text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 rounded-xl border border-red-200 dark:border-red-900">
              {setupError}
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              disabled={isStarting}
              onClick={() => void startQuiz()}
              className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 text-white font-black text-sm inline-flex items-center justify-center gap-2 shadow-md transition-all"
            >
              <Award size={17} />
              {isStarting
                ? isHi ? 'प्रश्न तैयार हो रहे हैं...' : 'Loading Questions...'
                : isHi ? 'स्कूल क्विज़ शुरू करें' : 'Start School Quiz'}
            </button>
            <button
              type="button"
              onClick={() => navigate(activeBookLibraryLink)}
              className="py-3.5 px-5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Library size={16} />
              {isHi ? 'इस क्लास की किताब पढ़ें' : 'Read Class Book'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
