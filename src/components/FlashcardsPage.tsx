import { useNavigate } from 'react-router-dom';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  Bookmark,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dna,
  FlaskConical,
  Gamepad2,
  Globe2,
  Languages,
  Layers,
  List,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  FLASHCARD_CLASSES,
  FLASHCARD_DECKS,
  type FlashcardClassLevel,
  type FlashcardDeckId,
  type FlashcardItem,
} from '../data/flashcardDecks';
import {
  FLASHCARDS_UPDATED_EVENT,
  addAutoFlashcards,
  addCustomFlashcard,
  computeNextSm2,
  deleteCustomFlashcard,
  getAllFlashcards,
  getFlashcardStats,
  loadFlashcardState,
  recordCardReview,
  resetFlashcardProgress,
  setSelectedFlashcardClass,
  toggleFlashcardBookmark,
  type ReviewRating,
} from '../lib/flashcardsStore';
import { fetchAutoFlashcards } from '../lib/studyFeaturesApi';
import { useAuth } from '../lib/AuthContext';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';

type DeckFilter =
  | 'due'
  | 'all'
  | 'bookmarked'
  | 'custom'
  | 'src_quiz_miss'
  | 'src_summary'
  | 'src_snap_scan'
  | 'src_mind_map'
  | FlashcardDeckId;
type StudyMode = 'flip' | 'test' | 'browse';

function shuffleList<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shuffleWithSeed<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = seed >>> 0;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface SubjectVisual {
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  barClass: string;
  textClass: string;
  tintClass: string;
  backGlow: string;
}

function getSubjectVisual(deck: string, subject: string): SubjectVisual {
  const key = `${deck} ${subject}`.toLowerCase();
  if (key.includes('phys') || (key.includes('science') && !key.includes('social'))) {
    return {
      icon: Atom,
      barClass: 'from-blue-600 to-sky-500',
      textClass: 'text-blue-600 dark:text-sky-400',
      tintClass: 'bg-blue-50 dark:bg-blue-950/40',
      backGlow: 'from-blue-950/80 via-[#0c1222] to-[#0a0f1d]',
    };
  }
  if (key.includes('chem')) {
    return {
      icon: FlaskConical,
      barClass: 'from-amber-500 to-orange-500',
      textClass: 'text-amber-600 dark:text-amber-400',
      tintClass: 'bg-amber-50 dark:bg-amber-950/40',
      backGlow: 'from-amber-950/60 via-[#0c1222] to-[#0a0f1d]',
    };
  }
  if (key.includes('math')) {
    return {
      icon: Calculator,
      barClass: 'from-indigo-600 to-violet-500',
      textClass: 'text-indigo-600 dark:text-indigo-400',
      tintClass: 'bg-indigo-50 dark:bg-indigo-950/40',
      backGlow: 'from-indigo-950/75 via-[#0c1222] to-[#0a0f1d]',
    };
  }
  if (key.includes('bio')) {
    return {
      icon: Dna,
      barClass: 'from-emerald-600 to-teal-500',
      textClass: 'text-emerald-600 dark:text-emerald-400',
      tintClass: 'bg-emerald-50 dark:bg-emerald-950/40',
      backGlow: 'from-emerald-950/65 via-[#0c1222] to-[#0a0f1d]',
    };
  }
  if (key.includes('social') || key.includes('sst') || key.includes('gk_polity') || key.includes('history') || key.includes('geo') || key.includes('polity')) {
    return {
      icon: Globe2,
      barClass: 'from-rose-600 to-amber-500',
      textClass: 'text-rose-600 dark:text-rose-400',
      tintClass: 'bg-rose-50 dark:bg-rose-950/40',
      backGlow: 'from-rose-950/60 via-[#0c1222] to-[#0a0f1d]',
    };
  }
  if (key.includes('hindi')) {
    return {
      icon: BookOpen,
      barClass: 'from-orange-600 to-rose-500',
      textClass: 'text-orange-600 dark:text-orange-400',
      tintClass: 'bg-orange-50 dark:bg-orange-950/40',
      backGlow: 'from-orange-950/65 via-[#0c1222] to-[#0a0f1d]',
    };
  }
  if (key.includes('reason') || key.includes('quant')) {
    return {
      icon: Calculator,
      barClass: 'from-violet-600 to-fuchsia-500',
      textClass: 'text-violet-600 dark:text-violet-400',
      tintClass: 'bg-violet-50 dark:bg-violet-950/40',
      backGlow: 'from-violet-950/70 via-[#0c1222] to-[#0a0f1d]',
    };
  }
  if (key.includes('computer') || key.includes('ai')) {
    return {
      icon: Atom,
      barClass: 'from-sky-600 to-indigo-500',
      textClass: 'text-sky-600 dark:text-sky-400',
      tintClass: 'bg-sky-50 dark:bg-sky-950/40',
      backGlow: 'from-sky-950/70 via-[#0c1222] to-[#0a0f1d]',
    };
  }
  return {
    icon: BookOpen,
    barClass: 'from-cyan-600 to-blue-500',
    textClass: 'text-cyan-700 dark:text-cyan-400',
    tintClass: 'bg-cyan-50 dark:bg-cyan-950/40',
    backGlow: 'from-cyan-950/65 via-[#0c1222] to-[#0a0f1d]',
  };
}

export const FlashcardsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isAdminAuthenticated } = useAdminAuth();
  const canManageCards = isVerifiedOwnerUser(user) || isAdminAuthenticated;
  const [storeState, setStoreState] = useState(() => loadFlashcardState());
  const activeClass = storeState.selectedClass;
  const [activeDeck, setActiveDeck] = useState<DeckFilter>('due');
  const [studyMode, setStudyMode] = useState<StudyMode>('flip');
  const { language } = useLanguage();
  const appLangLower = (language || 'english').toLowerCase();
  const isHindiAppLang =
    appLangLower === 'hindi' ||
    appLangLower.startsWith('hindi') ||
    appLangLower === 'hinglish';
  const isEnglishAppLang = appLangLower === 'english';
  const preserveBilingualChoice = isHindiAppLang || isEnglishAppLang;
  const resolveDefaultBilingualMode = useCallback((): 'both' | 'en' | 'hi' => {
    if (isHindiAppLang) return 'hi';
    if (isEnglishAppLang) return 'en';
    return 'both';
  }, [isHindiAppLang, isEnglishAppLang]);
  const [bilingualMode, setBilingualMode] = useState<'both' | 'en' | 'hi'>(() =>
    resolveDefaultBilingualMode()
  );
  useEffect(() => {
    setBilingualMode(resolveDefaultBilingualMode());
  }, [resolveDefaultBilingualMode]);
  const showHindi = bilingualMode !== 'en';
  const cardNoTranslateAttr = preserveBilingualChoice ? 'true' : undefined;
  const getFrontPrimary = (card: FlashcardItem) =>
    bilingualMode === 'hi' && card.frontHi ? card.frontHi : card.front;
  const getFrontSecondary = (card: FlashcardItem) =>
    bilingualMode === 'both' && card.frontHi ? card.frontHi : null;
  const getBackPrimary = (card: FlashcardItem) =>
    bilingualMode === 'hi' && card.backHi ? card.backHi : card.back;
  const getBackSecondary = (card: FlashcardItem) =>
    bilingualMode === 'both' && card.backHi ? card.backHi : null;
  const getDefPrimary = (card: FlashcardItem) =>
    bilingualMode === 'hi'
      ? card.definitionHi || card.definition || null
      : bilingualMode === 'en'
        ? card.definition || card.definitionHi || null
        : card.definitionHi || card.definition || null;
  const getDefSecondary = (card: FlashcardItem) =>
    bilingualMode === 'both' && card.definition && card.definitionHi ? card.definition : null;
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [shuffledSeed, setShuffledSeed] = useState(0);
  const [browseQuery, setBrowseQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAutoBuild, setShowAutoBuild] = useState(false);
  const [autoTopic, setAutoTopic] = useState('');
  const [autoSubject, setAutoSubject] = useState('General');
  const [autoBuilding, setAutoBuilding] = useState(false);
  const [autoError, setAutoError] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Self-test MCQ state (snapshot card IDs so answering never jumps to a different card)
  const [testIndex, setTestIndex] = useState(0);
  const [testSelected, setTestSelected] = useState<string | null>(null);
  const [testScore, setTestScore] = useState({ correct: 0, total: 0 });
  const [testDeckIds, setTestDeckIds] = useState<string[]>([]);

  // Create card form state
  const [newClassLevel, setNewClassLevel] = useState<FlashcardClassLevel>(activeClass);
  const [newSubject, setNewSubject] = useState('');
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newDefinitionHi, setNewDefinitionHi] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newHint, setNewHint] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const syncStore = () => setStoreState(loadFlashcardState());
    window.addEventListener(FLASHCARDS_UPDATED_EVENT, syncStore);
    return () => window.removeEventListener(FLASHCARDS_UPDATED_EVENT, syncStore);
  }, []);

  const allCards = useMemo(() => getAllFlashcards(storeState), [storeState]);
  const classCards = useMemo(
    () => allCards.filter((c) => c.classLevel === activeClass),
    [allCards, activeClass]
  );
  const classDecks = useMemo(
    () => FLASHCARD_DECKS.filter((d) => d.classLevel === activeClass),
    [activeClass]
  );
  const stats = useMemo(
    () => getFlashcardStats(storeState, activeClass),
    [storeState, activeClass]
  );
  const activeClassMeta = useMemo(
    () => FLASHCARD_CLASSES.find((c) => c.id === activeClass) || FLASHCARD_CLASSES[0],
    [activeClass]
  );

  const deckCards = useMemo<FlashcardItem[]>(() => {
    const now = Date.now();
    let base: FlashcardItem[];
    if (activeDeck === 'due') {
      base = classCards.filter((c) => {
        const p = storeState.progress[c.id];
        return !p || p.dueAt <= now;
      });
    } else if (activeDeck === 'all') {
      base = classCards;
    } else if (activeDeck === 'bookmarked') {
      base = classCards.filter((c) => storeState.bookmarks.includes(c.id));
    } else if (activeDeck === 'custom') {
      base = classCards.filter((c) => c.isCustom);
    } else if (activeDeck === 'src_quiz_miss') {
      base = allCards.filter((c) => c.sourceType === 'quiz_miss');
    } else if (activeDeck === 'src_summary') {
      base = allCards.filter((c) => c.sourceType === 'summary');
    } else if (activeDeck === 'src_snap_scan') {
      base = allCards.filter((c) => c.sourceType === 'snap_scan');
    } else if (activeDeck === 'src_mind_map') {
      base = allCards.filter((c) => c.sourceType === 'mind_map');
    } else {
      base = classCards.filter((c) => c.deck === activeDeck);
    }
    return shuffledSeed > 0 ? shuffleWithSeed(base, shuffledSeed) : base;
  }, [activeDeck, allCards, classCards, storeState.bookmarks, storeState.progress, shuffledSeed]);

  const browseCards = useMemo(() => {
    const q = browseQuery.trim().toLowerCase();
    if (!q) return deckCards;
    return deckCards.filter((c) =>
      `${c.front} ${c.frontHi || ''} ${c.back} ${c.backHi || ''} ${c.definition || ''} ${c.definitionHi || ''} ${c.subject}`
        .toLowerCase()
        .includes(q)
    );
  }, [browseQuery, deckCards]);

  const safeIndex = deckCards.length > 0 ? Math.min(currentIndex, deckCards.length - 1) : 0;
  const currentCard = deckCards[safeIndex] || null;
  const isCurrentBookmarked = currentCard ? storeState.bookmarks.includes(currentCard.id) : false;
  const currentVisual = currentCard
    ? getSubjectVisual(currentCard.deck, currentCard.subject)
    : getSubjectVisual('physics', 'Physics');
  const CurrentSubjectIcon = currentVisual.icon;

  // Snapshot the Self-Test queue only when entering test mode or changing class/deck/shuffle.
  // This prevents SM-2 progress updates on answer click from removing the active card from 'due'.
  useEffect(() => {
    if (studyMode !== 'test') return;
    const base = deckCards.length >= 2 ? deckCards : classCards;
    setTestDeckIds(base.map((c) => c.id));
    setTestIndex(0);
    setTestSelected(null);
    // Intentionally omit deckCards/classCards so rating a card keeps it locked on screen until Next Question
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studyMode, activeClass, activeDeck, shuffledSeed]);

  // Test mode pool resolved from frozen IDs (falls back safely if deck changes externally)
  const testPool = useMemo(() => {
    if (testDeckIds.length > 0) {
      const byId = new Map(allCards.map((c) => [c.id, c]));
      const resolved = testDeckIds
        .map((id) => byId.get(id))
        .filter((c): c is FlashcardItem => Boolean(c));
      if (resolved.length > 0) return resolved;
    }
    return deckCards.length >= 2 ? deckCards : classCards;
  }, [testDeckIds, allCards, classCards, deckCards]);

  const safeTestIndex = testPool.length > 0 ? testIndex % testPool.length : 0;
  const currentTestCard = testPool[safeTestIndex] || null;

  const currentTestOptions = useMemo(() => {
    if (!currentTestCard) return [];
    const seen = new Set<string>([currentTestCard.back.trim().toLowerCase()]);
    const samePool = allCards.filter(
      (c) => c.id !== currentTestCard.id && c.classLevel === currentTestCard.classLevel
    );
    const distractorsSource =
      samePool.length >= 3 ? samePool : allCards.filter((c) => c.id !== currentTestCard.id);
    const seed =
      shuffledSeed +
      safeTestIndex * 31 +
      currentTestCard.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const distractors: FlashcardItem[] = [];
    for (const candidate of shuffleWithSeed(distractorsSource, seed)) {
      const key = candidate.back.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      distractors.push(candidate);
      if (distractors.length >= 3) break;
    }
    return shuffleWithSeed([currentTestCard, ...distractors], seed + 97);
  }, [currentTestCard, allCards, shuffledSeed, safeTestIndex]);

  useEffect(() => {
    setIsFlipped(false);
    setShowHint(false);
    setCurrentIndex(0);
    setTestIndex(0);
    setTestSelected(null);
  }, [activeClass, activeDeck, shuffledSeed]);

  const flashNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const handleSelectClass = (cls: FlashcardClassLevel) => {
    const next = setSelectedFlashcardClass(cls);
    setStoreState(next);
    setActiveDeck('due');
    setNewClassLevel(cls);
  };

  const handleStepCard = useCallback(
    (dir: -1 | 1) => {
      if (deckCards.length <= 1) return;
      setIsFlipped(false);
      setShowHint(false);
      setCurrentIndex((prev) => (prev + dir + deckCards.length) % deckCards.length);
    },
    [deckCards.length]
  );

  const handleRate = useCallback(
    (rating: ReviewRating) => {
      if (!currentCard) return;
      const nextState = recordCardReview(currentCard.id, rating);
      setStoreState(nextState);
      setSessionReviewed((n) => n + 1);
      setIsFlipped(false);
      setShowHint(false);
      if (activeDeck !== 'due') {
        setCurrentIndex((prev) => (deckCards.length > 1 ? (prev + 1) % deckCards.length : 0));
      } else {
        setCurrentIndex(0);
      }
      flashNotice(
        rating === 'again'
          ? 'Repeat queued in 1 min'
          : rating === 'hard'
            ? 'Scheduled for tomorrow'
            : rating === 'good'
              ? 'Scheduled in 3 days'
              : 'Marked strong mastery'
      );
    },
    [activeDeck, currentCard, deckCards.length, flashNotice]
  );

  const handleToggleBookmark = (cardId: string) => {
    const next = toggleFlashcardBookmark(cardId);
    setStoreState(next);
    flashNotice(next.bookmarks.includes(cardId) ? 'Saved to Important' : 'Removed from Important');
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (studyMode !== 'flip' || showCreateModal || showResetConfirm) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (!currentCard) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepCard(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepCard(1);
      } else if (isFlipped && e.key === '1') handleRate('again');
      else if (isFlipped && e.key === '2') handleRate('hard');
      else if (isFlipped && e.key === '3') handleRate('good');
      else if (isFlipped && e.key === '4') handleRate('easy');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, handleRate, handleStepCard, isFlipped, showCreateModal, showResetConfirm, studyMode]);

  const handleSpeak = (card: FlashcardItem, side: 'front' | 'back') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const text =
        side === 'back'
          ? showHindi && card.definitionHi
            ? `${card.backHi || card.back}. ${card.definitionHi}`
            : card.definition
              ? `${card.back}. ${card.definition}`
              : card.back
          : showHindi && card.frontHi
            ? card.frontHi
            : card.front;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = showHindi && (side === 'back' ? card.definitionHi || card.backHi : card.frontHi) ? 'hi-IN' : 'en-IN';
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis unsupported
    }
  };

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCards) return;
    if (!newFront.trim() || !newBack.trim()) {
      setFormError('Please enter both question (front) and answer (back).');
      return;
    }
    const nextState = addCustomFlashcard({
      classLevel: newClassLevel,
      subject: newSubject || (newClassLevel === 'class_10' ? 'Science' : 'Physics'),
      front: newFront,
      back: newBack,
      definitionHi: newDefinitionHi || undefined,
      example: newExample || undefined,
      hint: newHint,
    });
    setStoreState(setSelectedFlashcardClass(newClassLevel));
    setStoreState(nextState);
    setNewFront('');
    setNewBack('');
    setNewDefinitionHi('');
    setNewExample('');
    setNewHint('');
    setNewSubject('');
    setFormError('');
    setShowCreateModal(false);
    setActiveDeck('custom');
    setStudyMode('flip');
    flashNotice('Custom flashcard saved offline');
  };

  const handleDeleteCurrentCustom = (cardId: string) => {
    if (!canManageCards) return;
    const nextState = deleteCustomFlashcard(cardId);
    setStoreState(nextState);
    setIsFlipped(false);
    setCurrentIndex(0);
    flashNotice('Custom card removed');
  };

  const handleConfirmReset = () => {
    const nextState = resetFlashcardProgress();
    setStoreState(nextState);
    setShowResetConfirm(false);
    setSessionReviewed(0);
    setCurrentIndex(0);
    setIsFlipped(false);
    setTestScore({ correct: 0, total: 0 });
    flashNotice('Review schedule reset');
  };

  const handleSelectTestOption = (optionCardId: string) => {
    if (!currentTestCard || testSelected !== null) return;
    setTestSelected(optionCardId);
    const isCorrect = optionCardId === currentTestCard.id;
    setTestScore((prev) => ({
      correct: prev.correct + (isCorrect ? 1 : 0),
      total: prev.total + 1,
    }));
    const next = recordCardReview(currentTestCard.id, isCorrect ? 'good' : 'again');
    setStoreState(next);
  };

  const masteryPct =
    stats.classTotalCards > 0
      ? Math.round((stats.masteredCount / stats.classTotalCards) * 100)
      : 0;

  const deckProgressPct =
    deckCards.length > 0 ? Math.round(((safeIndex + 1) / deckCards.length) * 100) : 0;

  // SVG Ring math
  const ringR = 26;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC - (ringC * Math.min(100, stats.goalPercent)) / 100;

  return (
    <div className="space-y-6 pb-8">
      {/* Studio Hero Header */}
      <section className="rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Link
                to="/"
                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <ArrowLeft size={13} />
                <span>Home</span>
              </Link>
              <span aria-hidden="true">·</span>
              <span data-no-translate={cardNoTranslateAttr}>
                {bilingualMode === 'hi' ? activeClassMeta.labelHi : activeClassMeta.label}
              </span>
              <span aria-hidden="true">·</span>
              <span>{stats.classTotalCards} Cards Offline</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Smart Flashcards
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {activeClassMeta.labelHi} · Complete Answer, Paribhasha &amp; Real-Life Examples
            </p>
            <button
              type="button"
              onClick={() => navigate('/quiz?tab=paribhasha')}
              className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
            >
              NCERT Class 1–12 Paribhasha &amp; Key Points (A–Z) →
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 justify-between lg:justify-end">
            {/* Compact Daily Goal Ring */}
            <div className="flex items-center gap-3 pr-3 sm:pr-4 sm:border-r border-slate-200 dark:border-slate-800">
              <div className="relative w-14 h-14 shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                  <circle
                    cx="32"
                    cy="32"
                    r={ringR}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    className="text-slate-200 dark:text-slate-800"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={ringR}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringC}
                    strokeDashoffset={ringOffset}
                    className="text-blue-600 dark:text-sky-400 transition-all duration-500"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                  {stats.goalPercent}%
                </span>
              </div>
              <div className="text-xs tabular-nums">
                <p className="font-bold text-slate-900 dark:text-white">
                  {stats.reviewedTodayCount}/{stats.dailyGoal} Today
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  {stats.dueTodayCount} due · {masteryPct}% mastered
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setAutoError('');
                  setShowAutoBuild(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap"
              >
                <Sparkles size={15} />
                <span>Auto-Build</span>
              </button>
              <Link
                to="/play-learn"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap"
              >
                <Gamepad2 size={15} />
                <span>Play Games</span>
              </Link>
              {canManageCards && (
                <button
                  type="button"
                  onClick={() => {
                    setNewClassLevel(activeClass);
                    setShowCreateModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
                >
                  <Plus size={15} />
                  <span>New Card</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Class Selector with Live Mastery Bars */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        {FLASHCARD_CLASSES.map((cls) => {
          const scoped = allCards.filter((c) => c.classLevel === cls.id);
          const mastered = scoped.filter((c) => {
            const p = storeState.progress[c.id];
            return p && p.intervalDays >= 3;
          }).length;
          const pct = scoped.length > 0 ? Math.round((mastered / scoped.length) * 100) : 0;
          const active = activeClass === cls.id;
          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => handleSelectClass(cls.id)}
              className={`p-3.5 sm:p-4 rounded-2xl text-left border transition-all active:scale-[0.99] space-y-2.5 ${
                active
                  ? 'bg-[#0b1224] dark:bg-white text-white dark:text-slate-900 border-[#0b1224] dark:border-white shadow-sm'
                  : 'bg-white dark:bg-[#141824] text-slate-800 dark:text-slate-200 border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm sm:text-base font-bold leading-tight truncate">
                  {cls.label}
                </span>
                <span
                  className={`text-[11px] font-medium tabular-nums hidden sm:inline ${
                    active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {scoped.length} cards
                </span>
              </div>
              <p
                className={`text-[11px] truncate ${
                  active ? 'text-sky-300 dark:text-blue-600' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {cls.labelHi} · {pct}% done
              </p>
              <div
                className={`w-full h-1.5 rounded-full overflow-hidden ${
                  active ? 'bg-white/15 dark:bg-slate-200' : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                <div
                  className={`h-full rounded-full transition-transform duration-300 origin-left ${
                    active ? 'bg-sky-400 dark:bg-blue-600' : 'bg-blue-600 dark:bg-sky-400'
                  }`}
                  style={{ transform: `scaleX(${Math.max(0.04, pct / 100)})` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Subject Deck Shelf */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Choose Deck · {activeClassMeta.label}
          </p>
          <div className="flex items-center gap-2">
            <div data-no-translate="true" className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800/80 p-0.5 border border-slate-200 dark:border-slate-700">
              {(['both', 'en', 'hi'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setBilingualMode(m)}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                    bilingualMode === m
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m === 'both' ? 'EN+HI' : m === 'en' ? 'EN' : 'HI'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShuffledSeed((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <Shuffle size={14} />
              <span>Shuffle</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-1 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck size={13} className="text-emerald-500 shrink-0" />
          <span>Durable offline memory: breaking live news &amp; daily current affairs are kept out of flashcards.</span>
        </div>

        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1.5">
          {(
            [
              { id: 'due' as DeckFilter, label: 'Due Today', sub: `${stats.dueTodayCount} ready`, deck: 'all' },
              { id: 'all' as DeckFilter, label: 'All Cards', sub: `${classCards.length} total`, deck: 'all' },
              { id: 'src_quiz_miss' as DeckFilter, label: 'Missed Quizzes', sub: `${allCards.filter((c) => c.sourceType === 'quiz_miss').length} cards`, deck: 'phys' },
              { id: 'src_summary' as DeckFilter, label: 'Summaries', sub: `${allCards.filter((c) => c.sourceType === 'summary').length} cards`, deck: 'hindi' },
              { id: 'src_snap_scan' as DeckFilter, label: 'Snap Scans', sub: `${allCards.filter((c) => c.sourceType === 'snap_scan').length} cards`, deck: 'bio' },
              { id: 'src_mind_map' as DeckFilter, label: 'Mind Maps', sub: `${allCards.filter((c) => c.sourceType === 'mind_map').length} cards`, deck: 'computer' },
              ...classDecks.map((d) => {
                const cnt = classCards.filter((c) => c.deck === d.id).length;
                return { id: d.id as DeckFilter, label: d.name, sub: `${cnt} cards`, deck: d.id };
              }),
              { id: 'bookmarked' as DeckFilter, label: 'Important', sub: `${stats.bookmarkedCount} saved`, deck: 'chem' },
              ...(canManageCards
                ? [
                    {
                      id: 'custom' as DeckFilter,
                      label: 'Developer Added',
                      sub: `${classCards.filter((c) => c.isCustom).length} cards`,
                      deck: 'all',
                    },
                  ]
                : []),
            ]
          ).map((item) => {
            const active = activeDeck === item.id;
            const vis = getSubjectVisual(item.deck, item.label);
            const Icon = item.id === 'due' ? Layers : item.id === 'bookmarked' ? Bookmark : vis.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveDeck(item.id)}
                className={`px-3.5 py-2.5 rounded-2xl border text-left transition-all shrink-0 min-w-[118px] ${
                  active
                    ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-[#141824] border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon
                    size={15}
                    className={active ? 'text-white shrink-0' : `${vis.textClass} shrink-0`}
                  />
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {item.sub.split(' ')[0]}
                  </span>
                </div>
                <p className="text-xs font-bold mt-2 whitespace-nowrap">{item.label}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode Switcher + Status Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/75 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          {[
            { id: 'flip' as StudyMode, label: 'Flip Deck' },
            { id: 'test' as StudyMode, label: 'Self-Test MCQ' },
            { id: 'browse' as StudyMode, label: 'All Notes', icon: List },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setStudyMode(m.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                studyMode === m.id
                  ? 'bg-white dark:bg-[#1c2333] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {statusNotice && (
          <p role="status" className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {statusNotice}
          </p>
        )}
      </div>

      {/* ================= MODE 1: LUXURY LAYERED 3D FLIP DECK ================= */}
      {studyMode === 'flip' &&
        (currentCard ? (
          <div className="max-w-2xl mx-auto space-y-5 pt-1">
            {/* Progress Track */}
            <div className="space-y-2 px-1">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <CurrentSubjectIcon size={14} className={currentVisual.textClass} />
                  {activeClassMeta.label} · {currentCard.subject}
                </span>
                <span>
                  Card {safeIndex + 1} of {deckCards.length}
                  {sessionReviewed > 0 ? ` · ${sessionReviewed} reviewed` : ''}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${currentVisual.barClass} transition-transform duration-300 origin-left`}
                  style={{ transform: `scaleX(${Math.max(0.03, deckProgressPct / 100)})` }}
                />
              </div>
            </div>

            {/* Physical Stacked Card Stage */}
            <div className="relative pb-4">
              {deckCards.length > 2 && (
                <div
                  aria-hidden="true"
                  className="absolute inset-x-6 top-3 bottom-0 rounded-3xl bg-slate-200/70 dark:bg-slate-800/45 border border-slate-300/60 dark:border-slate-700/40 pointer-events-none"
                />
              )}
              {deckCards.length > 1 && (
                <div
                  aria-hidden="true"
                  className="absolute inset-x-3 top-1.5 bottom-2 rounded-3xl bg-white/80 dark:bg-[#161c2c]/85 border border-slate-200/80 dark:border-slate-700/60 pointer-events-none shadow-xs"
                />
              )}

              <div
                role="button"
                tabIndex={0}
                aria-label={
                  isFlipped
                    ? 'Flashcard answer shown. Tap to flip back.'
                    : 'Flashcard question shown. Tap to reveal answer.'
                }
                onClick={() => setIsFlipped((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setIsFlipped((prev) => !prev);
                  }
                }}
                className="flashcard-scene relative z-10 w-full h-[360px] sm:h-[395px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-3xl"
              >
                <div className={`flashcard-inner ${isFlipped ? 'is-flipped' : ''}`}>
                  {/* FRONT FACE */}
                  <div className="flashcard-face bg-white dark:bg-[#141926] border border-slate-200/95 dark:border-slate-700/80 rounded-3xl overflow-hidden shadow-md flex flex-col justify-between">
                    {/* Top Subject Accent Strip */}
                    <div className={`h-1.5 w-full bg-gradient-to-r ${currentVisual.barClass}`} />

                    <div className="flex-1 p-6 sm:p-8 flex flex-col justify-between min-h-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-semibold ${currentVisual.textClass}`}>
                          Question · {currentCard.examTag}
                        </span>
                        <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleToggleBookmark(currentCard.id)}
                            aria-label={isCurrentBookmarked ? 'Remove bookmark' : 'Bookmark card'}
                            className={`p-2 rounded-xl transition-colors ${
                              isCurrentBookmarked
                                ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                                : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Bookmark size={16} fill={isCurrentBookmarked ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSpeak(currentCard, 'front')}
                            aria-label="Read question aloud"
                            className="p-2 rounded-xl text-slate-400 hover:text-blue-600 dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Volume2 size={16} />
                          </button>
                          {canManageCards && currentCard.isCustom && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCurrentCustom(currentCard.id)}
                              aria-label="Delete custom card"
                              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="text-center space-y-3.5 my-auto px-1">
                        <p
                          data-no-translate={cardNoTranslateAttr}
                          className="text-xl sm:text-[26px] font-bold text-slate-900 dark:text-white leading-snug tracking-tight text-balance"
                        >
                          {getFrontPrimary(currentCard)}
                        </p>
                        {getFrontSecondary(currentCard) && (
                          <p
                            data-no-translate={cardNoTranslateAttr}
                            className="text-sm sm:text-base text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl mx-auto"
                          >
                            {getFrontSecondary(currentCard)}
                          </p>
                        )}
                        {currentCard.hint && showHint && (
                          <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-800/50 rounded-xl px-3.5 py-2 inline-block">
                            Hint: {currentCard.hint}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800/70">
                        {currentCard.hint && !showHint ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowHint(true);
                            }}
                            className="font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                          >
                            Show Hint
                          </button>
                        ) : (
                          <span>Tap card or Space to flip</span>
                        )}
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Reveal Answer →
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* BACK FACE */}
                  <div
                    className={`flashcard-face flashcard-back bg-gradient-to-br ${currentVisual.backGlow} border border-slate-700/80 rounded-3xl overflow-hidden shadow-xl flex flex-col justify-between text-white`}
                  >
                    <div className={`h-1.5 w-full bg-gradient-to-r ${currentVisual.barClass}`} />

                    <div className="flex-1 p-6 sm:p-7 flex flex-col justify-between min-h-0">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                        <span className="text-xs font-semibold text-amber-300">
                          Answer &amp; Paribhasha · {currentCard.subject}
                        </span>
                        <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleToggleBookmark(currentCard.id)}
                            aria-label="Bookmark card"
                            className={`p-2 rounded-xl transition-colors ${
                              isCurrentBookmarked
                                ? 'text-amber-400 bg-white/10'
                                : 'text-slate-300 hover:text-amber-400 hover:bg-white/10'
                            }`}
                          >
                            <Bookmark size={16} fill={isCurrentBookmarked ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSpeak(currentCard, 'back')}
                            aria-label="Read answer aloud"
                            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                          >
                            <Volume2 size={16} />
                          </button>
                        </div>
                      </div>

                      <div className="my-auto py-3 overflow-y-auto flex-1 pr-1.5 space-y-3.5">
                        <div className="text-center space-y-1.5">
                          <p
                            data-no-translate={cardNoTranslateAttr}
                            className="text-base sm:text-xl font-bold leading-snug text-white"
                          >
                            {getBackPrimary(currentCard)}
                          </p>
                          {getBackSecondary(currentCard) && (
                            <p
                              data-no-translate={cardNoTranslateAttr}
                              className="text-xs sm:text-sm text-sky-200/95 leading-relaxed"
                            >
                              {getBackSecondary(currentCard)}
                            </p>
                          )}
                        </div>

                        {getDefPrimary(currentCard) && (
                          <div className="p-3.5 rounded-2xl bg-white/[0.06] border border-white/10 space-y-1.5">
                            <p
                              data-no-translate={cardNoTranslateAttr}
                              className="text-[11px] font-semibold text-amber-300"
                            >
                              {bilingualMode === 'en'
                                ? 'Full Explanation'
                                : bilingualMode === 'hi'
                                  ? 'पूरी परिभाषा'
                                  : 'पूरी परिभाषा · Full Explanation'}
                            </p>
                            <p
                              data-no-translate={cardNoTranslateAttr}
                              className="text-xs sm:text-[13px] text-slate-100/95 leading-relaxed"
                            >
                              {getDefPrimary(currentCard)}
                            </p>
                            {getDefSecondary(currentCard) && (
                              <p
                                data-no-translate={cardNoTranslateAttr}
                                className="text-[11px] text-slate-300/80 leading-relaxed pt-0.5"
                              >
                                {getDefSecondary(currentCard)}
                              </p>
                            )}
                          </div>
                        )}

                        {currentCard.example && (
                          <p className="text-xs text-emerald-300 leading-relaxed">
                            <span data-no-translate={cardNoTranslateAttr} className="font-semibold">
                              {bilingualMode === 'en' ? 'Example / Tip:' : 'उदाहरण / Tip:'}
                            </span>{' '}
                            {currentCard.example}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/10">
                        <span>Rate your recall below</span>
                        <span>Keys 1–4</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Flip / SM-2 Rating Controls + Prev/Next */}
            {isFlipped ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(() => {
                  const prevProg = storeState.progress[currentCard.id];
                  const fmt = (rating: ReviewRating) => {
                    const next = computeNextSm2(prevProg, rating, currentCard.id);
                    return next.intervalDays <= 0 ? '1m' : `${next.intervalDays}d`;
                  };
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRate('again')}
                        className="min-h-[52px] py-3 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors text-center"
                      >
                        <span className="block text-sm font-bold">Again</span>
                        <span className="block text-[11px] opacity-80 tabular-nums">{fmt('again')} · Key 1</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRate('hard')}
                        className="min-h-[52px] py-3 px-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors text-center"
                      >
                        <span className="block text-sm font-bold">Hard</span>
                        <span className="block text-[11px] opacity-80 tabular-nums">{fmt('hard')} · Key 2</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRate('good')}
                        className="min-h-[52px] py-3 px-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors text-center"
                      >
                        <span className="block text-sm font-bold">Good</span>
                        <span className="block text-[11px] opacity-80 tabular-nums">{fmt('good')} · Key 3</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRate('easy')}
                        className="min-h-[52px] py-3 px-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors text-center"
                      >
                        <span className="block text-sm font-bold">Easy</span>
                        <span className="block text-[11px] opacity-80 tabular-nums">{fmt('easy')} · Key 4</span>
                      </button>
                    </>
                  );
                })()}
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={deckCards.length <= 1}
                  onClick={() => handleStepCard(-1)}
                  aria-label="Previous card"
                  className="h-12 w-12 rounded-2xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:border-slate-300 disabled:opacity-40 shrink-0 transition-colors"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsFlipped(true)}
                  className="flex-1 h-12 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-sm hover:opacity-95 active:scale-[0.99] transition-all"
                >
                  Show Answer &amp; Paribhasha (Space)
                </button>
                <button
                  type="button"
                  disabled={deckCards.length <= 1}
                  onClick={() => handleStepCard(1)}
                  aria-label="Next card"
                  className="h-12 w-12 rounded-2xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:border-slate-300 disabled:opacity-40 shrink-0 transition-colors"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-lg mx-auto rounded-3xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              {activeDeck === 'custom' || activeDeck === 'bookmarked' ? (
                <Layers size={28} />
              ) : (
                <CheckCircle2 size={28} />
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {activeDeck === 'custom'
                ? `No custom ${activeClassMeta.label} cards yet`
                : activeDeck === 'bookmarked'
                  ? 'No bookmarked cards yet'
                  : `${activeClassMeta.label} revision complete!`}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {activeDeck === 'custom'
                ? 'Save your own formulas, derivations, or important dates for instant offline revision.'
                : activeDeck === 'bookmarked'
                  ? 'Tap the bookmark icon on any card to keep high-priority questions here.'
                  : 'All due cards are reviewed. Challenge yourself in Play Games or practice the full deck.'}
            </p>
            <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
              {activeDeck === 'custom' && canManageCards ? (
                <button
                  type="button"
                  onClick={() => {
                    setNewClassLevel(activeClass);
                    setShowCreateModal(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                >
                  Create Card
                </button>
              ) : (
                <>
                  <Link
                    to="/play-learn"
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                  >
                    Play &amp; Learn Games
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActiveDeck('all')}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold"
                  >
                    Practice All
                  </button>
                </>
              )}
            </div>
          </div>
        ))}

      {/* ================= MODE 2: SELF-TEST MCQ ================= */}
      {studyMode === 'test' && currentTestCard && (
        <div className="max-w-2xl mx-auto rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              Q {safeTestIndex + 1}/{testPool.length} · {activeClassMeta.label} · {currentTestCard.subject}
            </span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
              Score {testScore.correct}/{testScore.total}
            </span>
          </div>

          <div className="space-y-1.5">
            <h2
              data-no-translate={cardNoTranslateAttr}
              className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug"
            >
              {getFrontPrimary(currentTestCard)}
            </h2>
            {getFrontSecondary(currentTestCard) && (
              <p
                data-no-translate={cardNoTranslateAttr}
                className="text-sm text-slate-500 dark:text-slate-400"
              >
                {getFrontSecondary(currentTestCard)}
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            {currentTestOptions.map((optCard, idx) => {
              const isChosen = testSelected === optCard.id;
              const isCorrect = optCard.id === currentTestCard.id;
              const showResult = testSelected !== null;
              const letter = ['A', 'B', 'C', 'D'][idx];
              let cls =
                'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-blue-400';
              if (showResult) {
                if (isCorrect) {
                  cls =
                    'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200';
                } else if (isChosen) {
                  cls =
                    'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200';
                } else {
                  cls =
                    'bg-slate-50/50 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/60 text-slate-400';
                }
              }
              return (
                <button
                  key={`${currentTestCard.id}-opt-${optCard.id}`}
                  type="button"
                  disabled={showResult}
                  onClick={() => handleSelectTestOption(optCard.id)}
                  className={`w-full flex items-start justify-between gap-3 px-4 py-3.5 rounded-2xl border text-left text-sm font-medium transition-all ${cls}`}
                >
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {letter}
                    </span>
                    <div className="space-y-0.5">
                      <span data-no-translate={cardNoTranslateAttr} className="block">
                        {getBackPrimary(optCard)}
                      </span>
                      {getBackSecondary(optCard) && (
                        <span
                          data-no-translate={cardNoTranslateAttr}
                          className="block text-xs font-normal opacity-80"
                        >
                          {getBackSecondary(optCard)}
                        </span>
                      )}
                    </div>
                  </div>
                  {showResult && isCorrect && (
                    <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  {showResult && isChosen && !isCorrect && (
                    <XCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {testSelected !== null && (
            <div className="pt-3 space-y-3 border-t border-slate-100 dark:border-slate-800">
              {getDefPrimary(currentTestCard) && (
                <div
                  data-no-translate={cardNoTranslateAttr}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-1"
                >
                  <p>
                    <strong className="text-slate-900 dark:text-white">
                      {bilingualMode === 'en' ? 'Explanation:' : 'परिभाषा:'}
                    </strong>{' '}
                    {getDefPrimary(currentTestCard)}
                  </p>
                  {getDefSecondary(currentTestCard) && (
                    <p className="opacity-80">{getDefSecondary(currentTestCard)}</p>
                  )}
                </div>
              )}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {testSelected === currentTestCard.id
                    ? 'Great recall! Card scheduled further out.'
                    : 'Marked for quick repeat in your spaced queue.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTestSelected(null);
                    setTestIndex((i) => i + 1);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shrink-0"
                >
                  <span>Next Question</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= MODE 3: SEARCHABLE ALL NOTES / DECK LIST ================= */}
      {studyMode === 'browse' && (
        <div className="space-y-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={browseQuery}
              onChange={(e) => setBrowseQuery(e.target.value)}
              placeholder={`Search ${activeClassMeta.label} formulas, definitions, or Hindi keywords...`}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
            {browseCards.length > 0 ? (
              browseCards.map((card) => {
                const p = storeState.progress[card.id];
                const status = !p ? 'New' : p.intervalDays >= 3 ? 'Mastered' : 'Learning';
                const bookmarked = storeState.bookmarks.includes(card.id);
                const vis = getSubjectVisual(card.deck, card.subject);
                return (
                  <div
                    key={card.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span className={`font-semibold ${vis.textClass}`}>{card.subject}</span> ·{' '}
                        {card.examTag} ·{' '}
                        <span
                          className={
                            status === 'Mastered'
                              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              : status === 'Learning'
                                ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                : 'text-slate-500'
                          }
                        >
                          {status}
                        </span>
                      </p>
                      <p
                        data-no-translate={cardNoTranslateAttr}
                        className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug"
                      >
                        {getFrontPrimary(card)}
                      </p>
                      {getFrontSecondary(card) && (
                        <p
                          data-no-translate={cardNoTranslateAttr}
                          className="text-xs text-slate-500 dark:text-slate-400"
                        >
                          {getFrontSecondary(card)}
                        </p>
                      )}
                      <p
                        data-no-translate={cardNoTranslateAttr}
                        className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed"
                      >
                        {getBackPrimary(card)}
                      </p>
                      {getBackSecondary(card) && (
                        <p
                          data-no-translate={cardNoTranslateAttr}
                          className="text-xs text-sky-600 dark:text-sky-300/90 leading-relaxed"
                        >
                          {getBackSecondary(card)}
                        </p>
                      )}
                      {getDefPrimary(card) && (
                        <div
                          data-no-translate={cardNoTranslateAttr}
                          className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed space-y-0.5"
                        >
                          <p>
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {bilingualMode === 'en' ? 'Explanation: ' : 'परिभाषा: '}
                            </span>
                            {getDefPrimary(card)}
                          </p>
                          {getDefSecondary(card) && (
                            <p className="opacity-80">{getDefSecondary(card)}</p>
                          )}
                        </div>
                      )}
                      {card.example && (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          <span data-no-translate={cardNoTranslateAttr} className="font-semibold">
                            {bilingualMode === 'en' ? 'Example:' : 'उदाहरण:'}
                          </span>{' '}
                          {card.example}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(card.id)}
                        aria-label="Toggle bookmark"
                        className={`p-2 rounded-xl transition-colors ${
                          bookmarked
                            ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                            : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Bookmark size={16} fill={bookmarked ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const targetIdx = deckCards.findIndex((d) => d.id === card.id);
                          setCurrentIndex(targetIdx >= 0 ? targetIdx : 0);
                          setIsFlipped(false);
                          setStudyMode('flip');
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        Flip Card
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No flashcards match your search or filter.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subtle Footer Utilities */}
      <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <span>All 144+ Class 10, Class 12 &amp; Competitive cards work 100% offline on your device.</span>
        <button
          type="button"
          onClick={() => setShowResetConfirm(true)}
          className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <RotateCcw size={13} />
          <span>Reset review progress</span>
        </button>
      </div>

      {/* Create Custom Card Modal (Developer / Admin Only) */}
      {canManageCards && showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Create Custom Flashcard
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateCard} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Class / Track
                  </label>
                  <select
                    value={newClassLevel}
                    onChange={(e) => setNewClassLevel(e.target.value as FlashcardClassLevel)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="class_12">Class 12</option>
                    <option value="class_10">Class 10</option>
                    <option value="competitive">Competitive &amp; GK</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    placeholder={newClassLevel === 'class_10' ? 'Science, Maths...' : 'Physics, Bio...'}
                    maxLength={40}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Question (Front)
                </label>
                <textarea
                  value={newFront}
                  onChange={(e) => setNewFront(e.target.value)}
                  rows={2}
                  placeholder="Write a formula, term, or board question..."
                  maxLength={320}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Answer (Back)
                </label>
                <textarea
                  value={newBack}
                  onChange={(e) => setNewBack(e.target.value)}
                  rows={2}
                  placeholder="Write the clear direct answer..."
                  maxLength={500}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  पूरी परिभाषा / Explanation (Optional)
                </label>
                <textarea
                  value={newDefinitionHi}
                  onChange={(e) => setNewDefinitionHi(e.target.value)}
                  rows={2}
                  placeholder="Write full definition so the answer is crystal clear..."
                  maxLength={600}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Example (Optional)
                  </label>
                  <input
                    type="text"
                    value={newExample}
                    onChange={(e) => setNewExample(e.target.value)}
                    placeholder="Real-life example..."
                    maxLength={140}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Hint (Optional)
                  </label>
                  <input
                    type="text"
                    value={newHint}
                    onChange={(e) => setNewHint(e.target.value)}
                    placeholder="Memory keyword..."
                    maxLength={120}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">{formError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Save Card
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Progress Confirmation Modal */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowResetConfirm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 text-center"
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Reset review schedule?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Your custom flashcards and bookmarks will stay safe; all cards will become due again.
            </p>
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-600 hover:bg-red-700 text-white"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-Build Bilingual Flashcards Modal */}
      {showAutoBuild && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !autoBuilding && setShowAutoBuild(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                  <Sparkles size={18} className="text-indigo-500" />
                  Auto-Build Bilingual Cards
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Creates EN + HI flashcards scheduled with SM-2 intervals.
                </p>
              </div>
              <button
                type="button"
                disabled={autoBuilding}
                onClick={() => setShowAutoBuild(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  value={autoSubject}
                  onChange={(e) => setAutoSubject(e.target.value)}
                  placeholder="e.g., Physics, Biology, History"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Chapter, Topic, or Notes
                </label>
                <textarea
                  rows={4}
                  value={autoTopic}
                  onChange={(e) => setAutoTopic(e.target.value)}
                  placeholder="Paste chapter notes or enter a concept like Newton's Laws of Motion..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white resize-none"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-emerald-500 shrink-0" />
                Breaking news, rallies &amp; daily current affairs are automatically blocked from offline flashcards.
              </p>
              {autoError && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{autoError}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={autoBuilding}
                onClick={() => setShowAutoBuild(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={autoBuilding || !autoTopic.trim()}
                onClick={async () => {
                  if (!autoTopic.trim() || autoBuilding) return;
                  if (!navigator.onLine) {
                    setAutoError('You are offline. Generating cards needs internet.');
                    return;
                  }
                  setAutoBuilding(true);
                  setAutoError('');
                  try {
                    const res = await fetchAutoFlashcards({
                      sourceText: autoTopic.trim(),
                      sourceType: 'summary',
                      subject: autoSubject.trim() || 'General',
                    });
                    if (res.blockedVolatile) {
                      setAutoError('Live news / current affairs cannot be saved to offline flashcards.');
                      return;
                    }
                    const { added, blocked, state: nextState } = addAutoFlashcards({
                      cards: res.cards,
                      sourceType: 'summary',
                      user,
                    });
                    setStoreState({ ...nextState });
                    setShowAutoBuild(false);
                    setAutoTopic('');
                    setActiveDeck('src_summary');
                    setCurrentIndex(0);
                    flashNotice(
                      added > 0
                        ? `Added ${added} bilingual card${added === 1 ? '' : 's'}${blocked ? ` (${blocked} volatile skipped)` : ''}.`
                        : 'No new cards added (duplicates or volatile text skipped).'
                    );
                  } catch (err: any) {
                    setAutoError(err?.message || 'Failed to build flashcards right now.');
                  } finally {
                    setAutoBuilding(false);
                  }
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {autoBuilding ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                {autoBuilding ? 'Generating...' : 'Build Flashcards'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
