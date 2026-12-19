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
} from 'lucide-react';
import { generateQuiz, generateMixedQuiz } from '../lib/gemini';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { SmartMic } from './SmartMic';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useMembership } from '../lib/MembershipContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { computeQuizXp } from '../lib/levelLimits';
import { saveQuizResult } from '../lib/studyUtils';
import { consumeStudyBridge, saveStudyBridge } from '../lib/studyBridge';
import { VERIFIED_GK_QUESTIONS } from '../data/indianLeadersDb';
import { LanguageSelectorModal } from './LanguageSelectorModal';

interface Question {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subject?: string;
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

export const QuizMode: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { activePlanConfig, credits } = useMembership();
  const { awardQuizCompletion } = useUsageLimits();

  const [step, setStep] = useState(1);
  const [quizType, setQuizType] = useState<QuizType>('mixed');
  const [studentClass, setStudentClass] = useState('');
  const [classGroup, setClassGroup] = useState<'1-5' | '6-8' | '9-10' | '11-12' | 'college' | null>(null);
  const [topic, setTopic] = useState('');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);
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

  const startOfflineVerifiedQuiz = () => {
    const shuffled = [...VERIFIED_GK_QUESTIONS].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(questionCount, shuffled.length)).map((item) => ({
      question: item.question,
      options: item.options,
      correctIndex: item.correctIndex,
      explanation: item.explanation,
      subject: item.subject,
    }));
    setQuestions(chosen);
    setWrongQuestions([]);
    setSubjectStats({});
    setCurrentIndex(0);
    setScore(0);
    setQuizFinished(false);
    setSelectedOption(null);
    setShowFeedback(false);
    setSecondsLeft(30);
    setError(null);
    setStep(3);
  };

  const handleStartQuiz = async (overrideType?: QuizType, isNextRound = false) => {
    const activeType = overrideType ?? quizType;
    const requestedCount = Math.min(questionCount, maxAllowedQuestions);

    if (!navigator.onLine) {
      startOfflineVerifiedQuiz();
      return;
    }

    const topicKey = `${activeType}::${topic.trim().toLowerCase()}::${studentClass}::${difficulty}::${requestedCount}`;
    const isSameTopicContinuation = isNextRound && lastTopicKeyRef.current === topicKey;

    setLoading(true);
    setLoadingProgress('');
    setError(null);
    savedResultRef.current = false;

    try {
      const prevQuestions = isSameTopicContinuation ? askedQuestionsRef.current.slice(-15) : [];
      const collected: Question[] = [];
      const batchSize = 10;
      const totalBatches = Math.ceil(requestedCount / batchSize);

      for (let b = 0; b < totalBatches; b++) {
        const remaining = requestedCount - collected.length;
        const countForBatch = Math.min(batchSize, remaining);
        if (totalBatches > 1) {
          setLoadingProgress(`Generating batch ${b + 1}/${totalBatches} (${collected.length}/${requestedCount} Qs)...`);
        }

        const avoidList = [...prevQuestions, ...collected.map((q) => q.question)].slice(-25);
        let res: Question[];
        if (activeType === 'subject' && topic.trim()) {
          res = await generateQuiz(
            topic.trim(),
            countForBatch,
            studentClass || undefined,
            avoidList.length ? avoidList : undefined,
            difficulty,
            activeLanguage
          );
        } else {
          res = await generateMixedQuiz(
            activeType,
            studentClass || undefined,
            avoidList.length ? avoidList : undefined,
            countForBatch,
            difficulty,
            activeLanguage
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
        setError('Could not generate quiz questions right now. Please tap Retry.');
        return;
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
      setConfirmQuit(false);
      setSecondsLeft(30);
      setStep(3);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate quiz. Please try again.');
    } finally {
      setLoading(false);
      setLoadingProgress('');
    }
  };

  const handleRetryWrongOnly = () => {
    if (wrongQuestions.length === 0) return;
    setQuestions([...wrongQuestions]);
    setWrongQuestions([]);
    setSubjectStats({});
    setCurrentIndex(0);
    setScore(0);
    setQuizFinished(false);
    setSelectedOption(null);
    setShowFeedback(false);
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
      await awardQuizCompletion(score, total, accuracy);
    } catch (err) {
      console.error('Failed to award quiz XP:', err);
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((c) => c + 1);
      setSelectedOption(null);
      setShowFeedback(false);
      setSecondsLeft(30);
    } else {
      handleFinishQuiz();
    }
  };

  const classGroups = [
    { id: '1-5', name: 'Class 1 to 5', desc: 'Primary School' },
    { id: '6-8', name: 'Class 6 to 8', desc: 'Middle School' },
    { id: '9-10', name: 'Class 9 to 10', desc: 'High School / Boards' },
    { id: '11-12', name: 'Class 11 to 12', desc: 'Intermediate / JEE / NEET' },
    { id: 'college', name: 'Competitive / College', desc: 'UPSC, SSC, Banking, Railway' },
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
              <h2 className="text-2xl font-black">Smart AI Quiz Engine</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                15 Modes • 5 to 100 Questions • Multi-Language • Offline Verified GK
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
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

        <div className="grid sm:grid-cols-2 gap-4">
          {classGroups.map((group) => (
            <button
              key={group.id}
              onClick={() => {
                setClassGroup(group.id as any);
                setStudentClass(group.name);
                setStep(2);
              }}
              className={`p-5 rounded-3xl border-2 transition-all text-left ${
                classGroup === group.id
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-200 dark:border-gray-800 hover:border-blue-500 bg-white dark:bg-[#1e1e1e]'
              }`}
            >
              <h4 className="font-black text-lg mb-1">{group.name}</h4>
              <p className="text-sm text-gray-500 dark:text-gray-400">{group.desc}</p>
            </button>
          ))}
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
            onClick={startOfflineVerifiedQuiz}
            className="py-4 px-5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-2xl font-bold flex items-center justify-center gap-2"
          >
            <WifiOff size={18} />
            Offline Verified GK Practice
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

        <div className="bg-white dark:bg-[#1e1e1e] rounded-3xl p-6 border border-gray-200 dark:border-gray-800 shadow-sm space-y-6">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg sm:text-xl font-bold leading-snug">{q.question}</h3>
            {q.subject && (
              <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 text-[10px] font-bold shrink-0">
                {q.subject}
              </span>
            )}
          </div>

          <div className="grid gap-3">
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
              <div className="p-4 bg-blue-50 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-800 space-y-2">
                <p className="text-sm text-blue-700 dark:text-blue-400 font-medium">
                  💡 Explanation: {q.explanation}
                </p>
                <button
                  onClick={() => {
                    saveStudyBridge({
                      target: 'doubt',
                      prompt: `Explain this quiz question clearly:\n${q.question}\nCorrect Answer: ${q.options[q.correctIndex]}`,
                      autoSubmit: true,
                    });
                    navigate('/doubt');
                  }}
                  className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Ask AI Teacher to explain deeper →
                </button>
              </div>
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
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {accuracy >= 80
                ? 'Shabaash! Excellent exam-ready score!'
                : accuracy >= 50
                  ? 'Good effort! Practice wrong questions to reach 90%+.'
                  : 'Keep practicing! Retry your wrong questions below.'}
            </p>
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
                +{computeQuizXp(score, accuracy).totalXp}
              </div>
              <div className="text-[10px] text-gray-500 uppercase font-bold">Study XP</div>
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
              <button
                onClick={handleRetryWrongOnly}
                className="w-full py-3.5 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-black flex items-center justify-center gap-2 transition-all"
              >
                <RotateCw size={18} />
                Retry Wrong Questions Only ({wrongQuestions.length})
              </button>
            )}

            <button
              onClick={() => handleStartQuiz(quizType, true)}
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
