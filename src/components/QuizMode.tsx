import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Brain,
  CheckCircle,
  XCircle,
  ArrowRight,
  BookOpen,
  Globe,
  Sparkles,
  Award,
  ArrowLeft,
  RotateCw,
  Clock,
  Shield,
  Lock,
  Coins,
  Globe2,
  Landmark,
  Flame,
  Trophy,
  History,
  WifiOff,
  Target,
  GraduationCap,
} from 'lucide-react';
import { generateQuiz, generateMixedQuiz } from '../lib/gemini';
import { motion } from 'motion/react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SmartMic } from './SmartMic';
import { ExamModePage } from './ExamModePage';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useMembership } from '../lib/MembershipContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { getExamTargetShortLabel, useExamMode, type ExamTargetId } from '../lib/ExamModeContext';
import { computeQuizXp } from '../lib/levelLimits';
import { saveQuizResult, getCurrentLocalStreak } from '../lib/studyUtils';
import { saveStudyBridge, consumeStudyBridge } from '../lib/studyBridge';
import { getFlashcardStats } from '../lib/flashcardsStore';
import { recordQuizForGamification } from '../lib/gamificationStore';
import { getAllMegaGkQuestions } from '../data/megaGk5000Engine';
import { getLocalizedCa2026Mcq } from '../data/ca2026PdfBank';
import { getCuratedQuizPool } from '../data/examPriorityData';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { WeakAreaCoachPanel } from './WeakAreaCoachPanel';
import { NcertParibhashaCardsView } from './NcertParibhashaCardsView';
import { detectNcertClassBand } from '../data/ncertClass1to12Bank';
import { getMegaOfflineBatch, getTotalOfflineBankCount } from '../data/megaOfflineQuestionEngine';
import { isBaseBilingualLang, smartTranslateStudyItems } from '../lib/smartTranslator';
import { recordQuizWeakTopics } from '../lib/weakAreaStore';

interface Question {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subject?: string;
  chapter?: string;
  paribhasha?: string;
  keyPoints?: string[];
  formulaOrRule?: string;
  example?: string;
  examTip?: string;
}

function cleanQuizSubjectLabel(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let s = raw
    .replace(/\([^)]*(dashboard|niraj|2026|2027|knowledge|internal|verified)[^)]*\)/gi, '')
    .replace(/[-–—]\s*niraj.*$/gi, '')
    .replace(/\bmembers?\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length > 34) {
    s = `${s.slice(0, 32).trim()}…`;
  }
  return s;
}

type QuizType =
  | 'subject'
  | 'mixed'
  | 'current_affairs'
  | 'mind'
  | 'india_gk'
  | 'world_gk'
  | 'history'
  | 'geography'
  | 'polity'
  | 'science'
  | 'economy'
  | 'sports'
  | 'awards_books'
  | 'computer_tech'
  | 'competitive_mock';

type Difficulty = 'easy' | 'medium' | 'hard' | 'exam';

const QUIZ_TYPES: {
  id: QuizType;
  name: string;
  icon: React.ComponentType<any>;
  color: string;
  desc: string;
}[] = [
  { id: 'subject', name: 'Subject / Chapter Quiz', icon: BookOpen, color: 'bg-blue-500', desc: 'Any school/college chapter' },
  { id: 'mixed', name: 'Mixed All-in-One', icon: Sparkles, color: 'bg-emerald-500', desc: 'Diverse exam practice' },
  { id: 'current_affairs', name: 'Current Affairs', icon: Globe, color: 'bg-orange-500', desc: 'Latest 2026 national & global' },
  { id: 'mind', name: 'Mind & Reasoning IQ', icon: Brain, color: 'bg-purple-500', desc: 'Logic, puzzles & aptitude' },
  { id: 'india_gk', name: 'India GK Special', icon: Landmark, color: 'bg-amber-600', desc: 'States, culture, symbols' },
  { id: 'world_gk', name: 'World GK', icon: Globe2, color: 'bg-cyan-600', desc: 'Capitals, UN, global facts' },
  { id: 'history', name: 'Indian & World History', icon: History, color: 'bg-rose-600', desc: 'Ancient, Medieval, Modern' },
  { id: 'geography', name: 'Geography & Rivers', icon: Globe, color: 'bg-teal-600', desc: 'Mountains, rivers, climate' },
  { id: 'polity', name: 'Polity & Constitution', icon: Shield, color: 'bg-indigo-600', desc: 'Articles, Parliament, Rights' },
  { id: 'science', name: 'General Science', icon: Flame, color: 'bg-pink-600', desc: 'Physics, Chemistry, Biology' },
  { id: 'economy', name: 'Indian Economy', icon: Coins, color: 'bg-lime-600', desc: 'RBI, Budget, Banking' },
  { id: 'sports', name: 'Sports & Tournaments', icon: Trophy, color: 'bg-yellow-600', desc: 'Olympics, Cricket, Cups' },
  { id: 'awards_books', name: 'Awards, Books & Authors', icon: Award, color: 'bg-fuchsia-600', desc: 'Padma, Nobel, famous books' },
  { id: 'computer_tech', name: 'Computer & AI Tech', icon: Brain, color: 'bg-sky-600', desc: 'IT, Cyber, Networking' },
  { id: 'competitive_mock', name: 'UPSC / SSC / Railway Mock', icon: Shield, color: 'bg-red-600', desc: 'Full competitive exam mix' },
];

const QUESTION_COUNTS = [5, 10, 20, 50, 100] as const;
const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'exam', label: 'Exam Level' },
];

const OFFLINE_HISTORY_KEY = 'niraj_quiz_offline_history_v1';
const SEEN_QUIZ_QUESTIONS_KEY = 'niraj_quiz_seen_questions_v1';

function loadSeenQuizQuestions(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_QUIZ_QUESTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function recordSeenQuizQuestions(qs: string[]): void {
  try {
    const existing = loadSeenQuizQuestions();
    const merged = Array.from(
      new Set([...existing, ...qs.map((q) => q.trim().toLowerCase()).filter(Boolean)])
    ).slice(-250);
    localStorage.setItem(SEEN_QUIZ_QUESTIONS_KEY, JSON.stringify(merged));
  } catch {
    // Ignore quota errors
  }
}

export const QuizMode: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { activePlanConfig, credits, hasFeature } = useMembership();
  const hasFullMegaBank = hasFeature('advancedQuiz');
  const hasAllLangs = hasFeature('advancedTranslation260');
  const { awardQuizCompletion, awardGamificationBonus, quizzesCompleted, currentBadge } = useUsageLimits();
  const { examModeEnabled, targetExam, setExamModeEnabled, examModePayload } = useExamMode();

  const [quizSection, setQuizSection] = useState<'quiz' | 'exam' | 'coach' | 'paribhasha'>(() => {
    const t = searchParams.get('tab');
    return t === 'exam' ? 'exam' : t === 'coach' ? 'coach' : t === 'paribhasha' ? 'paribhasha' : 'quiz';
  });

  const [showParibhashaCards, setShowParibhashaCards] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('niraj_quiz_show_paribhasha_v1');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [revealOptionalParibhasha, setRevealOptionalParibhasha] = useState(false);

  const toggleParibhashaPref = () => {
    setShowParibhashaCards((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('niraj_quiz_show_paribhasha_v1', next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const requested = searchParams.get('tab');
    if (requested === 'exam') {
      setQuizSection('exam');
    } else if (requested === 'coach') {
      setQuizSection('coach');
    } else if (requested === 'paribhasha') {
      setQuizSection('paribhasha');
    } else if (requested === 'quiz') {
      setQuizSection('quiz');
    }
  }, [searchParams]);

  const switchQuizSection = (next: 'quiz' | 'exam' | 'coach' | 'paribhasha') => {
    setQuizSection(next);
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'exam') nextParams.set('tab', 'exam');
    else if (next === 'coach') nextParams.set('tab', 'coach');
    else if (next === 'paribhasha') nextParams.set('tab', 'paribhasha');
    else nextParams.delete('tab');
    setSearchParams(nextParams, { replace: true });
  };

  const [step, setStep] = useState(1);
  const [quizType, setQuizType] = useState<QuizType>('mixed');
  const [studentClass, setStudentClass] = useState('');
  const [classGroup, setClassGroup] = useState<'1-2' | '1-5' | '6-8' | '9-10' | '11-12' | 'college' | null>(null);
  const [topic, setTopic] = useState('');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<Difficulty>(() => (examModeEnabled ? 'exam' : 'medium'));
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [isRetryWrongMode, setIsRetryWrongMode] = useState(false);
  const [showLangModal, setShowLangModal] = useState(false);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [wrongQuestions, setWrongQuestions] = useState<Question[]>([]);
  const [subjectStats, setSubjectStats] = useState<Record<string, { correct: number; total: number }>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [quizRound, setQuizRound] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState('');
  const [quizFinished, setQuizFinished] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const askedQuestionsRef = useRef<string[]>([]);
  const lastTopicKeyRef = useRef<string>('');
  const savedResultRef = useRef<boolean>(false);

  const maxAllowedQuestions = Math.max(5, Number(activePlanConfig.maxQuizQuestions || 10));
  const [quizLang, setQuizLang] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('niraj_quiz_lang');
      if (saved && saved.trim()) return saved.trim();
    } catch {}
    return aiLanguage || 'Hindi';
  });
  const activeLanguage = quizLang || aiLanguage || 'Hindi';

  // Consume studyBridge payload (e.g. from DoubtChat, ScanQuestion, CurrentAffairsHub)
  useEffect(() => {
    const bridged = consumeStudyBridge('quiz');
    if (bridged) {
      if (bridged.topic) {
        setTopic(bridged.topic);
        setQuizType((bridged.quizType as QuizType) || 'subject');
        setClassGroup('college');
        setStudentClass('Competitive / General');
        setStep(2);
      }
    }
  }, []);

  // Clamp questionCount if plan changes
  useEffect(() => {
    if (questionCount > maxAllowedQuestions) {
      setQuestionCount(Math.min(5, maxAllowedQuestions));
    }
  }, [maxAllowedQuestions, questionCount]);

  // Per-question countdown timer
  useEffect(() => {
    if (!timerEnabled || step !== 3 || quizFinished || showFeedback || questions.length === 0) {
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setShowFeedback(true);
          setSelectedOption(-1);
          const q = questions[currentIndex];
          if (q) {
            setWrongQuestions((w) => [...w, q]);
            const sub = q.subject || getQuizLabel();
            setSubjectStats((st) => ({
              ...st,
              [sub]: { correct: st[sub]?.correct || 0, total: (st[sub]?.total || 0) + 1 },
            }));
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [timerEnabled, step, quizFinished, showFeedback, currentIndex, questions]);

  const getQuizLabel = useCallback(
    (type: QuizType = quizType) => {
      if (type === 'subject' && topic.trim()) return topic.trim();
      const found = QUIZ_TYPES.find((q) => q.id === type);
      return found ? found.name : 'Mixed Quiz';
    },
    [quizType, topic]
  );

  const buildVerifiedQuizPool = useCallback(
    (activeType: QuizType = quizType): Question[] => {
      const seenList = loadSeenQuizQuestions();
      const seenSet = new Set(seenList);

      // 1. Pull class-, stream-, subject-, and category-matched Class 10 / 12 / Exam bank items
      const boardMatched = getCuratedQuizPool({
        quizType: activeType,
        topic: topic.trim(),
        studentClass,
        language: activeLanguage,
        seenQuestions: seenList,
        targetExam: examModeEnabled ? (examModePayload?.targetExam as ExamTargetId | undefined) : undefined,
      });

      // 2. Also pull matching GK bank items for GK / CA / History / Geography / Polity / Economy / Science / Competitive categories
      const gkCategoryMap: Partial<Record<QuizType, string[]>> = {
        india_gk: ['india_gk', 'president_vp_pm', 'states_cm_gov', 'former_pms'],
        current_affairs: [
          'national_intl_ca', 'appointments', 'summits', 'govt_schemes', 'space_isro',
          'important_days', 'awards', 'sports', 'economy_budget', 'science_tech',
          'geography_env', 'indian_institutions', 'books_authors',
        ],
        history: ['history_freedom'],
        geography: ['geography_env'],
        polity: ['constitution_polity', 'president_vp_pm'],
        economy: ['economy_budget'],
        science: ['science_tech', 'space_isro'],
        sports: ['sports'],
        awards_books: ['awards', 'books_authors'],
        world_gk: ['world_countries', 'summits'],
        competitive_mock: ['constitution_polity', 'history_freedom', 'geography_env', 'economy_budget', 'science_tech', 'india_gk'],
        mixed: [],
      };
      const gkCats = gkCategoryMap[activeType];
      const gkMatched: Question[] = gkCats
        ? getAllMegaGkQuestions().filter(
            (item) => gkCats.length === 0 || gkCats.includes(item.categoryId)
          ).map((rawItem) => {
            const item = getLocalizedCa2026Mcq(rawItem, activeLanguage);
            return {
              question: item.question,
              options: item.options,
              correctIndex: item.correctIndex,
              explanation: item.explanation,
              subject: item.subject,
            };
          })
        : [];

      // 3. Pull from our 7,450+ Smart Offline Question & A-to-Z Paribhasha Engine (1,250+ per class!)
      const isGkMode = ['india_gk', 'world_gk', 'current_affairs', 'competitive_mock', 'awards_books', 'sports', 'history', 'geography', 'polity', 'economy'].includes(activeType);
      const bandKey = detectNcertClassBand(studentClass) || (isGkMode ? 'gs_gk' : '9-10');
      const megaResult = getMegaOfflineBatch({
        classBand: isGkMode && !detectNcertClassBand(studentClass) ? 'gs_gk' : bandKey,
        language: activeLanguage,
        count: Math.max(questionCount, 20),
        seenQuestions: seenList,
        allowFullBank: hasFullMegaBank,
      });
      const megaItems: Question[] = megaResult.items.map((m) => ({
        question: m.question,
        options: m.options,
        correctIndex: m.correctIndex,
        explanation: m.explanation,
        subject: m.subject,
        chapter: m.chapter,
        paribhasha: m.paribhasha,
        keyPoints: m.keyPoints,
        formulaOrRule: m.formulaOrRule,
        example: m.example,
        examTip: m.examTip,
      }));

      // Combine with deduplication by question text
      const combinedMap = new Map<string, Question>();
      for (const item of [...megaItems, ...boardMatched, ...gkMatched]) {
        const key = item.question.trim().toLowerCase();
        if (!combinedMap.has(key)) combinedMap.set(key, item);
      }
      const combined = Array.from(combinedMap.values());
      const unseen = combined.filter((item) => !seenSet.has(item.question.trim().toLowerCase()));
      return unseen.length >= 3 ? unseen : combined;
    },
    [quizType, topic, studentClass, activeLanguage, examModeEnabled, examModePayload, questionCount, hasFullMegaBank]
  );

  const startOfflineVerifiedQuiz = (overrideType?: QuizType) => {
    const activeType = overrideType ?? quizType;
    const activePool = buildVerifiedQuizPool(activeType);
    const shuffled = [...activePool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(questionCount, shuffled.length));
    recordSeenQuizQuestions(chosen.map((q) => q.question));
    // If student chose any of the 324+ Indian/Global languages and is online, smart-translate & cache offline!
    if (navigator.onLine && !isBaseBilingualLang(activeLanguage) && chosen.length > 0) {
      void smartTranslateStudyItems({
        items: chosen,
        targetLanguage: activeLanguage,
        hasProOrPlusTranslation: hasAllLangs,
      })
        .then((res) => {
          if (!res.limitReached && Array.isArray(res.items) && res.items.length === chosen.length) {
            setQuestions(res.items);
          }
        })
        .catch(() => {});
    }
    setIsRetryWrongMode(false);
    setQuestions(chosen);
    setWrongQuestions([]);
    setSubjectStats({});
    setCurrentIndex(0);
    setScore(0);
    setQuizFinished(false);
    setSelectedOption(null);
    setShowFeedback(false);
    setRevealOptionalParibhasha(false);
    setSecondsLeft(30);
    setError(null);
    setStep(3);
  };

  const handleStartQuiz = async (overrideType?: QuizType, isNextRound = false) => {
    const activeType = overrideType ?? quizType;
    const requestedCount = Math.min(questionCount, maxAllowedQuestions);

    if (!navigator.onLine) {
      startOfflineVerifiedQuiz(activeType);
      return;
    }

    const topicKey = `${activeType}::${topic.trim().toLowerCase()}::${studentClass}::${difficulty}::${requestedCount}`;
    const isSameTopicContinuation = isNextRound && lastTopicKeyRef.current === topicKey;

    setLoading(true);
    setLoadingProgress('');
    setError(null);
    savedResultRef.current = false;

    try {
      const storedSeen = loadSeenQuizQuestions();
      const prevQuestions = isSameTopicContinuation
        ? [...storedSeen.slice(-25), ...askedQuestionsRef.current.slice(-15)]
        : storedSeen.slice(-20);
      const collected: Question[] = [];
      const batchSize = 10;
      const totalBatches = Math.ceil(requestedCount / batchSize);

      for (let b = 0; b < totalBatches; b++) {
        const remaining = requestedCount - collected.length;
        const countForBatch = Math.min(batchSize, remaining);
        if (totalBatches > 1) {
          setLoadingProgress(`Generating batch ${b + 1}/${totalBatches} (${collected.length}/${requestedCount} Qs)...`);
        }

        const avoidList = Array.from(
          new Set([...prevQuestions, ...collected.map((q) => q.question)])
        ).slice(-35);
        let res: Question[];
        if (activeType === 'subject' && topic.trim()) {
          res = await generateQuiz(
            topic.trim(),
            countForBatch,
            studentClass || undefined,
            avoidList.length ? avoidList : undefined,
            examModeEnabled ? 'exam' : difficulty,
            activeLanguage,
            examModeEnabled ? examModePayload : undefined
          );
        } else {
          res = await generateMixedQuiz(
            activeType,
            studentClass || undefined,
            avoidList.length ? avoidList : undefined,
            countForBatch,
            examModeEnabled ? 'exam' : difficulty,
            activeLanguage,
            examModeEnabled ? examModePayload : undefined
          );
        }

        const validBatch = Array.isArray(res)
          ? res.filter(
              (q) =>
                q &&
                typeof q.question === 'string' &&
                q.question.trim().length > 0 &&
                Array.isArray(q.options) &&
                q.options.length >= 2
            )
          : [];
        collected.push(...validBatch);
        if (validBatch.length === 0 && b > 0) break;
      }

      if (collected.length === 0) {
        const fallbackPool = buildVerifiedQuizPool(activeType);
        if (fallbackPool.length > 0) {
          startOfflineVerifiedQuiz(activeType);
          return;
        }
        setError('Could not generate quiz questions right now. Please tap Retry.');
        return;
      }

      // Top up from verified category/class bank if AI returned slightly fewer questions than requested
      if (collected.length < requestedCount) {
        const existingKeys = new Set(collected.map((q) => q.question.trim().toLowerCase()));
        const extras = buildVerifiedQuizPool(activeType)
          .filter((q) => !existingKeys.has(q.question.trim().toLowerCase()))
          .sort(() => Math.random() - 0.5)
          .slice(0, requestedCount - collected.length);
        collected.push(...extras);
      }

      const finalQuestions = collected.slice(0, requestedCount);

      if (!isSameTopicContinuation) {
        askedQuestionsRef.current = finalQuestions.map((q) => q.question);
        lastTopicKeyRef.current = topicKey;
        setQuizRound(1);
      } else {
        askedQuestionsRef.current = [
          ...askedQuestionsRef.current,
          ...finalQuestions.map((q) => q.question),
        ].slice(-30);
        setQuizRound((r) => r + 1);
      }

      setQuestions(finalQuestions);
      setWrongQuestions([]);
      setSubjectStats({});
      setCurrentIndex(0);
      setScore(0);
      setQuizFinished(false);
      setSelectedOption(null);
      setShowFeedback(false);
    setRevealOptionalParibhasha(false);
      setConfirmQuit(false);
      setSecondsLeft(30);
      setStep(3);
    } catch (err: any) {
      const fallbackPool = buildVerifiedQuizPool(activeType);
      if (fallbackPool.length > 0) {
        startOfflineVerifiedQuiz(activeType);
        return;
      }
      setError(err?.message || 'Failed to generate quiz. Please try again.');
    } finally {
      setLoading(false);
      setLoadingProgress('');
    }
  };

  const handleRetryWrongOnly = () => {
    if (wrongQuestions.length === 0) return;
    setIsRetryWrongMode(true);
    setQuestions([...wrongQuestions]);
    setWrongQuestions([]);
    setSubjectStats({});
    setCurrentIndex(0);
    setScore(0);
    setQuizFinished(false);
    setSelectedOption(null);
    setShowFeedback(false);
    setRevealOptionalParibhasha(false);
    setSecondsLeft(30);
    savedResultRef.current = false;
    setStep(3);
  };

  const handleOptionSelect = (idx: number) => {
    if (showFeedback) return;
    setSelectedOption(idx);
    setShowFeedback(true);

    const q = questions[currentIndex];
    const sub = q.subject || getQuizLabel();
    const isCorrect = idx === q.correctIndex;

    if (isCorrect) {
      setScore((s) => s + 1);
    } else {
      setWrongQuestions((w) => [...w, q]);
    }
    setSubjectStats((st) => ({
      ...st,
      [sub]: {
        correct: (st[sub]?.correct || 0) + (isCorrect ? 1 : 0),
        total: (st[sub]?.total || 0) + 1,
      },
    }));
  };

  const handleFinishQuiz = async () => {
    setQuizFinished(true);
    if (savedResultRef.current || questions.length === 0) return;
    savedResultRef.current = true;
    if (!isRetryWrongMode) {
      recordSeenQuizQuestions(questions.map((q) => q.question));
    }

    const total = questions.length;
    const finalWrong = Math.max(0, total - score);
    const accuracy = Math.round((score / total) * 100);

    try {
      const prev = JSON.parse(localStorage.getItem(OFFLINE_HISTORY_KEY) || '[]');
      prev.unshift({
        subject: getQuizLabel(),
        score,
        total,
        accuracy,
        difficulty,
        date: new Date().toISOString(),
      });
      localStorage.setItem(OFFLINE_HISTORY_KEY, JSON.stringify(prev.slice(0, 30)));
    } catch {}

    try {
      await saveQuizResult({
        user,
        subject: getQuizLabel(),
        score,
        total,
        wrongCount: finalWrong,
        accuracy,
        studentClass: studentClass || classGroup || '',
      });
    } catch (err) {
      console.error('Failed to save quiz result:', err);
    }

    try {
      await awardQuizCompletion(score, total, accuracy, { isRetryWrong: isRetryWrongMode });
      const flashStats = getFlashcardStats();
      await recordQuizForGamification({
        uid: user?.uid,
        accuracy,
        streak: getCurrentLocalStreak(user?.uid || 'guest'),
        quizzesCompleted: quizzesCompleted + (isRetryWrongMode ? 0 : 1),
        currentLevel: currentBadge.level,
        flashcardsReviewedToday: flashStats.reviewedTodayCount,
        awardBonus: awardGamificationBonus,
      });
    } catch (err) {
      console.error('Failed to award quiz XP:', err);
    }

    if (wrongQuestions.length > 0 && quizType !== 'current_affairs') {
      try {
        recordQuizWeakTopics({
          user,
          subject: getQuizLabel(),
          topic: topic.trim() || getQuizLabel(),
          totalQuestions: total,
          correctCount: score,
          missed: wrongQuestions.map((wq) => ({
            question: wq.question,
            correctAnswer: wq.options[wq.correctIndex] || '',
            explanation: wq.explanation,
          })),
        });
      } catch (err) {
        console.error('Failed to record weak topics:', err);
      }
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((c) => c + 1);
      setSelectedOption(null);
      setShowFeedback(false);
    setRevealOptionalParibhasha(false);
      setSecondsLeft(30);
    } else {
      handleFinishQuiz();
    }
  };

  const classGroups = [
    { id: 'college', name: 'Competitive / College', desc: 'UPSC, SSC, Banking, Railway, GK & Current Affairs 2026' },
  ];

  const getSubjectsForGroup = (group: string) => {
    switch (group) {
      case '1-5':
        return ['Math', 'English', 'Hindi', 'EVS', 'GK', 'Art'];
      case '6-8':
        return ['Math', 'Science', 'Social Science', 'English', 'Hindi', 'Sanskrit', 'Computer'];
      case '9-10':
        return ['Math', 'Science', 'Social Science', 'English', 'Hindi', 'Physics', 'Chemistry', 'Biology', 'History', 'Geography', 'Civics', 'Economics'];
      case '11-12':
        return ['Physics', 'Chemistry', 'Math', 'Biology', 'English', 'Hindi', 'Accountancy', 'Business Studies', 'Economics', 'History', 'Geography', 'Political Science', 'Computer Science'];
      default:
        return ['Indian Polity', 'Modern History', 'Geography', 'Economy', 'General Science', 'Reasoning', 'Quantitative Aptitude', 'Current Affairs 2026', 'Computer Awareness'];
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4 text-center px-4">
        <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-gray-600 dark:text-gray-300 font-bold animate-pulse">
          {loadingProgress ||
            (quizRound > 1
              ? `Generating Round ${quizRound} (${questionCount} Qs) on ${getQuizLabel()}...`
              : `AI is crafting ${questionCount} ${difficulty.toUpperCase()} questions in ${activeLanguage}...`)}
        </p>
      </div>
    );
  }

  if (quizSection === 'exam') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors shrink-0"
              aria-label="Back to Home"
            >
              <ArrowLeft size={22} />
            </button>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-black truncate">Smart Quiz &amp; Exam Mode</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                AI Quizzes · CBT Exam Hall · UP Board PYQs (2022–2025) · Model Papers PDF
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-gray-100 dark:bg-[#1a1d27] p-1 border border-gray-200 dark:border-gray-800 shrink-0">
            <button
              type="button"
              onClick={() => switchQuizSection('quiz')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <Sparkles size={14} />
              Smart Quiz
            </button>
            <button
              type="button"
              onClick={() => switchQuizSection('exam')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-rose-600 text-white shadow-sm transition-colors"
            >
              <Target size={14} />
              CBT Exam Mode
            </button>
            <button
              type="button"
              onClick={() => switchQuizSection('coach')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <Brain size={14} />
              Coach
            </button>
          </div>
        </div>

        <ExamModePage embedded />
      </div>
    );
  }

  if (quizSection === 'paribhasha') {
    return (
      <div className="space-y-5 pb-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => switchQuizSection('quiz')}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
            >
              <ArrowLeft size={22} />
            </button>
            <div>
              <h2 className="text-2xl font-black">NCERT Class 1–12 Paribhasha</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Optional A-to-Z Definition · Key Points · Formula · Example · Board Tip
              </p>
            </div>
          </div>
          <div className="inline-flex rounded-xl bg-gray-100 dark:bg-[#1a1d27] p-1 border border-gray-200 dark:border-gray-800 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => switchQuizSection('quiz')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <Sparkles size={13} /> Smart Quiz
            </button>
            <button
              type="button"
              onClick={() => switchQuizSection('exam')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <Target size={13} /> CBT Exam
            </button>
            <button
              type="button"
              onClick={() => switchQuizSection('paribhasha')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-amber-500 text-slate-950 shadow-sm transition-colors"
            >
              <BookOpen size={13} /> Paribhasha (A–Z)
            </button>
            <button
              type="button"
              onClick={() => switchQuizSection('coach')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <Brain size={13} /> Coach
            </button>
          </div>
        </div>
        <NcertParibhashaCardsView language={activeLanguage} />
      </div>
    );
  }

  if (quizSection === 'coach') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/')}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
            >
              <ArrowLeft size={22} />
            </button>
            <div>
              <h2 className="text-2xl font-black">Adaptive Weak-Area Coach</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                3-Minute Voice Explanation • Targeted Retry Questions
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-gray-100 dark:bg-[#1a1d27] p-1 border border-gray-200 dark:border-gray-800">
            <button
              type="button"
              onClick={() => switchQuizSection('quiz')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <Sparkles size={14} />
              Smart Quiz
            </button>
            <button
              type="button"
              onClick={() => switchQuizSection('exam')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <Target size={14} />
              CBT Exam Mode
            </button>
            <button
              type="button"
              onClick={() => switchQuizSection('coach')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-indigo-600 text-white shadow-sm transition-colors"
            >
              <Brain size={14} />
              Coach
            </button>
          </div>
        </div>

        <WeakAreaCoachPanel onStartQuiz={() => switchQuizSection('quiz')} />
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/')}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
            >
              <ArrowLeft size={22} />
            </button>
            <div>
              <h2 className="text-2xl font-black">Smart Quiz &amp; Exam Mode</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {getTotalOfflineBankCount().toLocaleString()}+ Smart Offline Qs (1,250+/Class) • 324+ Languages • A–Z Paribhasha • {!hasFullMegaBank ? 'Plus/Pro Unlocks Full Bank' : 'Full Pro/Plus Bank Active'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-gray-100 dark:bg-[#1a1d27] p-1 border border-gray-200 dark:border-gray-800 shrink-0">
              <button
                type="button"
                onClick={() => switchQuizSection('quiz')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-blue-600 text-white shadow-sm transition-colors"
              >
                <Sparkles size={13} />
                Smart Quiz
              </button>
              <button
                type="button"
                onClick={() => switchQuizSection('exam')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                <Target size={13} />
                CBT Exam Mode
              </button>
              <button
                type="button"
                onClick={() => switchQuizSection('paribhasha')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
              >
                <BookOpen size={13} />
                Paribhasha (A–Z)
              </button>
              <button
                type="button"
                onClick={() => switchQuizSection('coach')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                <Brain size={13} />
                Coach
              </button>
            </div>
            <button
              onClick={() => setShowLangModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-bold"
            >
              <Globe2 size={14} />
              {activeLanguage}
            </button>
            <button
              onClick={() => navigate('/plans')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-700 dark:text-amber-300"
            >
              <Coins size={14} />
              Max {maxAllowedQuestions} Qs • {activePlanConfig.name}
            </button>
          </div>
        </div>

        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 ${
            examModeEnabled
              ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800'
              : 'bg-white dark:bg-[#1e1e1e] border-gray-200 dark:border-gray-800'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Target
              size={18}
              className={examModeEnabled ? 'text-rose-600 dark:text-rose-400 shrink-0' : 'text-gray-400 shrink-0'}
            />
            <div className="min-w-0">
              <p className="text-xs font-black text-gray-900 dark:text-white">
                Exam Mode Filter: {examModeEnabled ? `ON (${getExamTargetShortLabel(targetExam)})` : 'OFF'}
              </p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                {examModeEnabled
                  ? 'Showing only high-priority, frequently asked past-year questions.'
                  : 'Filter quizzes to repeated PYQs & expected exam questions only.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !examModeEnabled;
                setExamModeEnabled(next);
                if (next) setDifficulty('exam');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-colors ${
                examModeEnabled
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              {examModeEnabled ? 'Filter Active' : 'Enable'}
            </button>
            <button
              type="button"
              onClick={() => switchQuizSection('exam')}
              className="px-2.5 py-1.5 rounded-xl bg-rose-600/10 border border-rose-300 dark:border-rose-700 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-600/20"
            >
              Open Exam Mode
            </button>
          </div>
        </div>

        {/* Competitive / GK / Current Affairs Mode Launcher */}
        <div className="grid sm:grid-cols-2 gap-4">
          {classGroups.map((group) => (
            <button
              key={group.id}
              onClick={() => {
                setClassGroup('college');
                setStudentClass(group.name);
                setStep(2);
              }}
              className="p-5 rounded-3xl border-2 border-blue-600/80 bg-blue-50/70 dark:bg-blue-950/30 hover:border-blue-600 transition-all text-left shadow-sm"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <Trophy size={18} className="text-blue-600 dark:text-blue-400" />
                <h4 className="font-black text-lg text-gray-900 dark:text-white">{group.name}</h4>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-300">{group.desc}</p>
            </button>
          ))}

          {/* Direct Banner Link to Standalone School Quiz */}
          <button
            type="button"
            onClick={() => navigate('/school-quiz')}
            className="p-5 rounded-3xl border-2 border-indigo-200 dark:border-indigo-800 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-950/40 dark:to-purple-950/30 hover:border-indigo-500 transition-all text-left shadow-sm"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2">
                <GraduationCap size={19} className="text-indigo-600 dark:text-indigo-400" />
                <h4 className="font-black text-lg text-indigo-950 dark:text-indigo-100">
                  School Quiz (Class 1–12)
                </h4>
              </div>
              <ArrowRight size={17} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
            </div>
            <p className="text-sm text-indigo-800/80 dark:text-indigo-200/80">
              Class 1–5, 6–8, 9–10 &amp; 11–12 moved to the dedicated School Quiz section (Subject, Chapter &amp; Random).
            </p>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => {
              setClassGroup('college');
              setStudentClass('Competitive / College');
              setStep(2);
            }}
            className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-lg shadow-blue-500/20 hover:bg-blue-700 transition-all"
          >
            Continue to 15 Quiz Modes
          </button>
          <button
            onClick={() => startOfflineVerifiedQuiz()}
            className="py-4 px-5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-2xl font-bold flex items-center justify-center gap-2"
          >
            <WifiOff size={18} />
            Offline GK &amp; Current Affairs Practice
          </button>
        </div>

        <LanguageSelectorModal
          isOpen={showLangModal}
          mode="tool"
          title="Quiz Language"
          value={activeLanguage}
          onSelect={(langName) => {
            setQuizLang(langName);
            try {
              localStorage.setItem('niraj_quiz_lang', langName);
            } catch {}
          }}
          onClose={() => setShowLangModal(false)}
        />
      </div>
    );
  }

  if (step === 2) {
    const subjects = getSubjectsForGroup(classGroup || 'college');
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setStep(1)}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
            >
              <ArrowLeft size={22} />
            </button>
            <div>
              <h2 className="text-2xl font-black">Configure & Launch Quiz</h2>
              <p className="text-xs text-gray-500">
                {studentClass} • Today Quizzes: {credits.dailyQuizUsed}/{credits.dailyQuizLimit}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowLangModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-bold"
          >
            <Globe2 size={14} />
            {activeLanguage}
          </button>
        </div>

        {/* Quiz Settings Bar: Count, Difficulty, Timer */}
        <div className="bg-white dark:bg-[#1e1e1e] rounded-3xl p-5 border border-gray-200 dark:border-gray-800 space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 block mb-2">
                Questions (Plan Max: {maxAllowedQuestions})
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUESTION_COUNTS.map((cnt) => {
                  const locked = cnt > maxAllowedQuestions;
                  return (
                    <button
                      key={cnt}
                      onClick={() => {
                        if (locked) {
                          setError(
                            `${cnt}-question tests require Plus (up to 50 Qs) or Pro (up to 100 Qs).`
                          );
                          return;
                        }
                        setQuestionCount(cnt);
                        setError(null);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 border ${
                        questionCount === cnt
                          ? 'bg-blue-600 text-white border-blue-600'
                          : locked
                            ? 'bg-gray-50 dark:bg-gray-900 text-gray-400 border-gray-200 dark:border-gray-800'
                            : 'bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800'
                      }`}
                    >
                      {locked && <Lock size={10} />}
                      {cnt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 block mb-2">
                Difficulty Level
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setDifficulty(d.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      difficulty === d.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between">
              <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 block mb-2">
                Exam Timer (30s / Q)
              </label>
              <button
                onClick={() => setTimerEnabled((v) => !v)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-2 ${
                  timerEnabled
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-800'
                }`}
              >
                <Clock size={14} />
                {timerEnabled ? 'Timer ON (30s)' : 'Timer OFF (Relaxed)'}
              </button>
            </div>
          </div>
        </div>

        {/* 15 Quiz Modes Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {QUIZ_TYPES.map((type) => {
            const Icon = type.icon;
            return (
              <button
                key={type.id}
                onClick={() => {
                  setQuizType(type.id);
                  if (type.id !== 'subject') handleStartQuiz(type.id, false);
                }}
                className={`p-4 rounded-2xl border-2 transition-all text-left group ${
                  quizType === type.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-200 dark:border-gray-800 hover:border-blue-500 bg-white dark:bg-[#1e1e1e]'
                }`}
              >
                <div
                  className={`w-10 h-10 ${type.color} rounded-xl flex items-center justify-center text-white mb-3 shadow group-hover:scale-105 transition-transform`}
                >
                  <Icon size={20} />
                </div>
                <h4 className="font-black text-sm mb-0.5 leading-snug">{type.name}</h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">{type.desc}</p>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="p-5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl text-center space-y-3">
            <p className="text-xs text-red-600 dark:text-red-400 font-bold">{error}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => handleStartQuiz(quizType, false)}
                className="px-4 py-2 bg-red-600 text-white rounded-xl font-bold text-xs"
              >
                Try Again
              </button>
              {/credit|upgrade|plan|membership/i.test(error) && (
                <button
                  onClick={() => navigate('/plans')}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold text-xs"
                >
                  Upgrade Plan
                </button>
              )}
            </div>
          </div>
        )}

        {quizType === 'subject' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4 bg-white dark:bg-[#1e1e1e] p-5 rounded-3xl border border-gray-200 dark:border-gray-800"
          >
            <div className="flex flex-wrap gap-2">
              {subjects.map((sub) => (
                <button
                  key={sub}
                  onClick={() => setTopic(sub)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    topic === sub
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && topic.trim()) handleStartQuiz('subject', false);
                }}
                placeholder="Type subject or chapter (e.g. Physics - Optics, Indian Polity)..."
                className="flex-1 px-4 py-3.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <SmartMic onResult={(text) => setTopic((prev) => (prev ? `${prev} ${text}` : text))} />
            </div>
            <button
              onClick={() => handleStartQuiz('subject', false)}
              disabled={!topic.trim() || loading}
              className="w-full py-3.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-500/20 hover:bg-blue-700 transition-all disabled:opacity-50"
            >
              Start {questionCount}-Question Chapter Quiz
            </button>
          </motion.div>
        )}

        <LanguageSelectorModal
          isOpen={showLangModal}
          mode="tool"
          title="Quiz Language"
          value={activeLanguage}
          onSelect={(langName) => {
            setQuizLang(langName);
            try {
              localStorage.setItem('niraj_quiz_lang', langName);
            } catch {}
          }}
          onClose={() => setShowLangModal(false)}
        />
      </div>
    );
  }

  if (questions.length > 0 && !quizFinished) {
    const q = questions[currentIndex];
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => {
              if (!confirmQuit) {
                setConfirmQuit(true);
                setTimeout(() => setConfirmQuit(false), 3000);
                return;
              }
              setConfirmQuit(false);
              setStep(2);
              setQuestions([]);
            }}
            className={`flex items-center gap-2 font-bold text-sm ${
              confirmQuit ? 'text-red-600' : 'text-gray-500 hover:text-red-500'
            }`}
          >
            <ArrowLeft size={20} /> {confirmQuit ? 'Tap again to quit' : 'Quit'}
          </button>

          <div className="flex items-center gap-2">
            {timerEnabled && (
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 ${
                  secondsLeft <= 10 ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-amber-100 text-amber-700'
                }`}
              >
                <Clock size={13} />
                {secondsLeft}s
              </span>
            )}
            <span className="hidden sm:inline-block px-2.5 py-1 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded-lg text-[11px] font-bold truncate max-w-[160px]">
              {getQuizLabel()} {quizRound > 1 ? `• R${quizRound}` : ''}
            </span>
            <div className="flex items-center gap-1.5 text-blue-600 font-bold text-sm">
              <Brain size={18} />
              <span>
                Q {currentIndex + 1}/{questions.length}
              </span>
            </div>
          </div>
        </div>

        <div className="w-full h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
            className="h-full bg-blue-600"
          />
        </div>

        <div className="bg-white dark:bg-[#1e1e1e] rounded-3xl p-5 sm:p-6 border border-gray-200 dark:border-gray-800 shadow-sm space-y-5 overflow-hidden">
          <div className="flex flex-col gap-2.5 w-full min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                {q.subject && cleanQuizSubjectLabel(q.subject) && (
                  <span className="inline-block max-w-full truncate px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/50 text-blue-600 dark:text-blue-400 text-[11px] font-bold">
                    {cleanQuizSubjectLabel(q.subject)}
                  </span>
                )}
                {q.chapter && (
                  <span
                    data-no-translate="true"
                    translate="no"
                    className="notranslate inline-block max-w-full truncate px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 text-[11px] font-semibold"
                  >
                    {q.chapter}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={toggleParibhashaPref}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition shrink-0 ${
                  showParibhashaCards
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                    : 'bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400'
                }`}
              >
                <BookOpen size={12} />
                {showParibhashaCards ? 'Paribhasha: ON' : 'Paribhasha: OFF'}
              </button>
            </div>
            <h3
              data-no-translate="true"
              translate="no"
              className="notranslate w-full text-base sm:text-xl font-bold leading-relaxed text-gray-900 dark:text-white break-words"
            >
              {q.question}
            </h3>
          </div>

          <div
            data-no-translate="true"
            translate="no"
            className="notranslate grid gap-3"
          >
            {q.options.map((opt, idx) => {
              let statusClass =
                'border-gray-200 dark:border-gray-800 hover:border-blue-500 dark:hover:border-blue-500';
              if (showFeedback) {
                if (idx === q.correctIndex)
                  statusClass =
                    'border-green-500 bg-green-50 dark:bg-green-900/10 text-green-700 dark:text-green-400';
                else if (idx === selectedOption)
                  statusClass =
                    'border-red-500 bg-red-50 dark:bg-red-900/10 text-red-700 dark:text-red-400';
                else statusClass = 'opacity-50 border-gray-200 dark:border-gray-800';
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleOptionSelect(idx)}
                  disabled={showFeedback}
                  className={`flex items-center justify-between p-4 rounded-xl border-2 text-left font-medium transition-all ${statusClass}`}
                >
                  <span>{opt}</span>
                  {showFeedback && idx === q.correctIndex && (
                    <CheckCircle size={18} className="text-green-500 shrink-0 ml-2" />
                  )}
                  {showFeedback && idx === selectedOption && idx !== q.correctIndex && (
                    <XCircle size={18} className="text-red-500 shrink-0 ml-2" />
                  )}
                </button>
              );
            })}
          </div>

          {showFeedback && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="p-4 bg-blue-50 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-800 space-y-2.5">
                <p
                  data-no-translate="true"
                  translate="no"
                  className="notranslate text-sm text-blue-700 dark:text-blue-400 font-medium"
                >
                  💡 Explanation: {q.explanation}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      saveStudyBridge({
                        target: 'doubt',
                        prompt: `Explain this quiz question clearly with Paribhasha (definition), key points, formula/rule, and example:\n${q.question}\nCorrect Answer: ${q.options[q.correctIndex]}`,
                        autoSubmit: true,
                      });
                      navigate('/doubt');
                    }}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Ask AI Teacher to explain deeper →
                  </button>
                  {(q.paribhasha || (q.keyPoints && q.keyPoints.length > 0)) && !showParibhashaCards && (
                    <button
                      type="button"
                      onClick={() => setRevealOptionalParibhasha((v) => !v)}
                      className="text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline inline-flex items-center gap-1"
                    >
                      <BookOpen size={12} />
                      {revealOptionalParibhasha ? 'Hide Paribhasha' : 'Show Paribhasha & Key Points'}
                    </button>
                  )}
                </div>
              </div>

              {(q.paribhasha || (q.keyPoints && q.keyPoints.length > 0) || q.formulaOrRule || q.example || q.examTip) &&
                (showParibhashaCards || revealOptionalParibhasha) && (
                  <div
                    data-no-translate="true"
                    translate="no"
                    className="notranslate rounded-2xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70 p-4 space-y-2.5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                        <BookOpen size={13} />
                        परिभाषा एवं मुख्य बिंदु (A-to-Z Card)
                      </span>
                      {q.chapter && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-200/60 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200">
                          {q.chapter}
                        </span>
                      )}
                    </div>
                    {q.paribhasha && (
                      <p className="text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-100 leading-relaxed">
                        <strong className="text-amber-800 dark:text-amber-300">परिभाषा / Definition: </strong>
                        {q.paribhasha}
                      </p>
                    )}
                    {q.keyPoints && q.keyPoints.length > 0 && (
                      <ul className="space-y-1 text-xs sm:text-[13px] text-gray-800 dark:text-gray-200 pl-1">
                        {q.keyPoints.map((pt, kpIdx) => (
                          <li key={kpIdx} className="flex items-start gap-2">
                            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {q.formulaOrRule && (
                      <div className="rounded-xl bg-slate-900 text-emerald-300 px-3 py-1.5 font-mono text-xs font-semibold">
                        सूत्र / Formula: {q.formulaOrRule}
                      </div>
                    )}
                    {q.example && (
                      <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                        <strong>उदाहरण / Example: </strong>
                        {q.example}
                      </p>
                    )}
                    {q.examTip && (
                      <p className="text-xs text-indigo-800 dark:text-indigo-300 bg-indigo-50/80 dark:bg-indigo-950/35 rounded-xl px-3 py-1.5 border border-indigo-200/70 dark:border-indigo-800/50">
                        <strong>परीक्षा टिप / Exam Tip: </strong>
                        {q.examTip}
                      </p>
                    )}
                  </div>
                )}
              <button
                onClick={handleNext}
                className="w-full py-4 bg-blue-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 hover:bg-blue-700 transition-all"
              >
                {currentIndex === questions.length - 1 ? 'Finish Quiz' : 'Next Question'}
                <ArrowRight size={18} />
              </button>
            </motion.div>
          )}
        </div>
      </div>
    );
  }

  if (quizFinished) {
    const total = questions.length || 1;
    const accuracy = Math.round((score / total) * 100);
    const totalWrong = Math.max(0, total - score);
    const currentLabel = getQuizLabel();
    const subjectEntries = Object.entries(subjectStats);

    return (
      <div className="space-y-6 py-4 max-w-xl mx-auto">
        <div className="bg-white dark:bg-[#1e1e1e] rounded-[2rem] p-6 sm:p-8 border border-gray-200 dark:border-gray-800 shadow-sm text-center space-y-6">
          <div className="w-20 h-20 bg-green-100 dark:bg-green-900/20 text-green-600 rounded-full flex items-center justify-center mx-auto">
            <Award size={42} />
          </div>

          <div>
            <p className="text-xs font-black uppercase tracking-widest text-blue-600 mb-1">
              {currentLabel} • Round {quizRound} • {difficulty.toUpperCase()}
            </p>
            <h2 className="text-3xl font-black">Quiz Completed!</h2>
            <p className="text-sm font-medium text-gray-600 dark:text-gray-300 mt-1.5 leading-relaxed">
              {accuracy >= 90
                ? 'शानदार प्रदर्शन! आप टॉपर बनने के रास्ते पर हैं — इसी जज़्बे को बनाए रखें!'
                : accuracy >= 75
                  ? 'बहुत बढ़िया! थोड़ी और प्रैक्टिस से आप 100% स्कोर कर सकते हैं।'
                  : accuracy >= 50
                    ? 'अच्छी कोशिश! हर गलती आपको एक नया सबक सिखाती है — दोबारा प्रयास करें।'
                    : 'हिम्मत न हारें! हर चैंपियन शुरुआत में सीखता है। गलत सवाल दोहराएँ और फिर जीतें!'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/play-learn')}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline"
            >
              Play &amp; Learn Games में मज़ेदार रिविज़न करें →
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="p-3.5 bg-blue-50 dark:bg-blue-900/15 rounded-2xl border border-blue-100 dark:border-blue-800/40">
              <div className="text-2xl font-black text-blue-600">{accuracy}%</div>
              <div className="text-[10px] text-gray-500 uppercase font-bold">Accuracy</div>
            </div>
            <div className="p-3.5 bg-green-50 dark:bg-green-900/15 rounded-2xl border border-green-100 dark:border-green-800/40">
              <div className="text-2xl font-black text-green-600">
                {score}/{total}
              </div>
              <div className="text-[10px] text-gray-500 uppercase font-bold">Correct</div>
            </div>
            <div className="p-3.5 bg-red-50 dark:bg-red-900/15 rounded-2xl border border-red-100 dark:border-red-800/40">
              <div className="text-2xl font-black text-red-500">{totalWrong}</div>
              <div className="text-[10px] text-gray-500 uppercase font-bold">Wrong</div>
            </div>
            <div className="p-3.5 bg-orange-50 dark:bg-orange-900/15 rounded-2xl border border-orange-100 dark:border-orange-800/40">
              <div className="text-2xl font-black text-orange-600 tabular-nums">
                +{isRetryWrongMode ? score * 5 : computeQuizXp(score, accuracy).totalXp}
              </div>
              <div className="text-[10px] text-gray-500 uppercase font-bold">
                {isRetryWrongMode ? 'Retry XP' : 'Study XP'}
              </div>
            </div>
          </div>

          {/* Subject-wise Breakdown */}
          {subjectEntries.length > 0 && (
            <div className="text-left bg-gray-50 dark:bg-gray-900/50 rounded-2xl p-4 space-y-2">
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500">
                Topic-Wise Accuracy
              </h4>
              {subjectEntries.map(([sub, st]) => {
                const pct = Math.round((st.correct / Math.max(1, st.total)) * 100);
                return (
                  <div key={sub} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="truncate">{sub}</span>
                      <span>
                        {st.correct}/{st.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-2 space-y-3">
            {wrongQuestions.length > 0 && (
              <div className="space-y-2">
                <button
                  onClick={handleRetryWrongOnly}
                  className="w-full py-3.5 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-black flex items-center justify-center gap-2 transition-all"
                >
                  <RotateCw size={18} />
                  Retry Wrong Questions Only ({wrongQuestions.length})
                </button>
                {quizType !== 'current_affairs' && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuizFinished(false);
                      setQuestions([]);
                      switchQuizSection('coach');
                    }}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold flex items-center justify-center gap-2 transition-all text-sm"
                  >
                    <Brain size={17} />
                    Review Weak Areas with Voice Coach
                  </button>
                )}
                <p className="text-[11px] text-center text-gray-500 dark:text-gray-400">
                  Retry practice awards +5 XP per fixed question (no +25 accuracy bonus)
                </p>
              </div>
            )}

            <button
              onClick={() => {
                setIsRetryWrongMode(false);
                handleStartQuiz(quizType, true);
              }}
              className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 transition-all"
            >
              <RotateCw size={18} />
              Next Round ({currentLabel})
              <ArrowRight size={18} />
            </button>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={() => {
                  setStep(2);
                  setQuizFinished(false);
                  setQuestions([]);
                }}
                className="py-3 border border-gray-200 dark:border-gray-800 rounded-2xl font-bold text-sm text-gray-600 dark:text-gray-300 hover:border-blue-500"
              >
                Change Mode
              </button>
              <button
                onClick={() => navigate('/')}
                className="py-3 border border-gray-200 dark:border-gray-800 rounded-2xl font-bold text-sm text-gray-500 hover:text-gray-800 dark:hover:text-white"
              >
                Dashboard
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
