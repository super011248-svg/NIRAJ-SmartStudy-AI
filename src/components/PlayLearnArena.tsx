import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Gamepad2,
  Heart,
  HelpCircle,
  Layers,
  Puzzle,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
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
  getAllFlashcards,
  loadFlashcardState,
  setSelectedFlashcardClass,
} from '../lib/flashcardsStore';
import {
  ALL_PLAY_BADGES,
  PLAY_DIFFICULTIES,
  PLAY_LEARN_UPDATED_EVENT,
  getPlayBadgeProgress,
  getTotalUniqueSeenCount,
  loadPlayLearnState,
  markCardsSeen,
  pickUnseenCards,
  playSfx,
  recordPlayGameResult,
  resetSeenCards,
  setPlayDifficulty,
  shuffleList,
  togglePlaySound,
  type PlayBadgeTier,
  type PlayDifficulty,
  type PlayGameId,
} from '../lib/playLearnStore';
import { useUsageLimits } from '../lib/UsageLimitContext';

function shortText(text: string, maxLen = 88): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const safeCut = lastSpace > Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${safeCut.replace(/[,;:\-–—]+$/, '').trim()}…`;
}

function getCardDisplayQuestion(card: FlashcardItem, showHi = true): string {
  if (showHi && card.frontHi && card.frontHi !== card.front) {
    return card.frontHi;
  }
  return card.front;
}

function getCardDisplayAnswer(card: FlashcardItem, showHi = true): string {
  if (showHi && card.backHi && card.backHi !== card.back) {
    return card.backHi;
  }
  return card.back;
}

const BADGE_TIER_STYLE: Record<
  PlayBadgeTier,
  { unlockedCard: string; iconWrap: string; bar: string; chip: string; labelHi: string }
> = {
  bronze: {
    unlockedCard: 'border-amber-600/40 bg-amber-500/10 dark:border-amber-500/35 dark:bg-amber-500/10',
    iconWrap: 'bg-amber-600/15 text-amber-700 dark:text-amber-400',
    bar: 'bg-amber-600',
    chip: 'bg-amber-600/15 text-amber-800 dark:text-amber-300',
    labelHi: 'कांस्य · Bronze',
  },
  silver: {
    unlockedCard: 'border-sky-400/50 bg-sky-500/10 dark:border-sky-400/35 dark:bg-sky-500/10',
    iconWrap: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    bar: 'bg-sky-500',
    chip: 'bg-sky-500/15 text-sky-800 dark:text-sky-300',
    labelHi: 'रजत · Silver',
  },
  gold: {
    unlockedCard: 'border-amber-400/70 bg-amber-400/12 dark:border-amber-400/45 dark:bg-amber-500/12',
    iconWrap: 'bg-amber-400/20 text-amber-600 dark:text-amber-300',
    bar: 'bg-amber-500',
    chip: 'bg-amber-500/20 text-amber-800 dark:text-amber-200',
    labelHi: 'स्वर्ण · Gold',
  },
  diamond: {
    unlockedCard: 'border-violet-400/70 bg-violet-500/12 dark:border-violet-400/45 dark:bg-violet-500/15',
    iconWrap: 'bg-violet-500/20 text-violet-700 dark:text-violet-300',
    bar: 'bg-violet-500',
    chip: 'bg-violet-500/20 text-violet-800 dark:text-violet-200',
    labelHi: 'डायमंड · Diamond',
  },
};

function extractKeyTerm(card: FlashcardItem): { masked: string; answer: string; clue: string } {
  const base = card.back.replace(/\s+/g, ' ').trim();
  const words = base
    .split(' ')
    .map((w) => w.replace(/^[,.:;()]+|[,.:;()]+$/g, ''))
    .filter(
      (w) =>
        w.length >= 3 &&
        !/^(the|and|for|with|that|this|from|into|are|was|were|have|has|not|but|only|also|very|more|each|when|then|than|both)$/i.test(
          w
        )
    );

  const target =
    words.find((w) => /[A-Z0-9ΩπλσμΔ=]/.test(w) && w.length >= 2 && w.length <= 18) ||
    [...words].sort((a, b) => b.length - a.length)[0] ||
    base.split(' ')[0];

  const regex = new RegExp(target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const masked = base.replace(regex, '______');
  return {
    masked: masked !== base ? masked : `______ (${shortText(base, 46)})`,
    answer: target,
    clue:
      card.hint ||
      (card.definitionHi
        ? shortText(card.definitionHi, 115)
        : shortText(card.frontHi || card.front, 95)),
  };
}

function pickDistractors(
  target: FlashcardItem,
  sameSubjectPool: FlashcardItem[],
  fullPool: FlashcardItem[],
  count: number
): FlashcardItem[] {
  const targetNorm = target.back.trim().toLowerCase();
  const chosen: FlashcardItem[] = [];
  const usedAnswers = new Set<string>([targetNorm]);

  const tryPick = (source: FlashcardItem[]) => {
    for (const candidate of shuffleList(source)) {
      if (chosen.length >= count) break;
      if (candidate.id === target.id) continue;
      const norm = candidate.back.trim().toLowerCase();
      if (!norm || usedAnswers.has(norm)) continue;
      usedAnswers.add(norm);
      chosen.push(candidate);
    }
  };

  tryPick(sameSubjectPool);
  if (chosen.length < count) tryPick(fullPool);
  return chosen;
}

interface MistakeEntry {
  card: FlashcardItem;
  promptShown: string;
  chosenLabel: string;
  correctLabel: string;
}

interface GameModeMeta {
  id: PlayGameId;
  title: string;
  titleHi: string;
  subtitle: string;
  roundTag: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  iconBg: string;
  accentText: string;
}

const GAME_MODES: GameModeMeta[] = [
  {
    id: 'rapid_fire',
    title: 'Rapid Fire Sprint',
    titleHi: 'रैपिड फायर स्प्रिंट',
    subtitle: 'Beat the timer with streaks, lives & instant bilingual explanations.',
    roundTag: 'Timed · Multi-MCQ',
    icon: Zap,
    iconBg: 'bg-amber-500/15 text-amber-500 dark:text-amber-400',
    accentText: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'true_false',
    title: 'True / False Blitz',
    titleHi: 'सही या गलत ब्लिट्ज़',
    subtitle: 'Lightning-fast fact checking: real concept pair or clever swap?',
    roundTag: 'Fast · T/F Mode',
    icon: CheckCircle2,
    iconBg: 'bg-rose-500/15 text-rose-500 dark:text-rose-400',
    accentText: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'speed_match',
    title: 'Speed Match',
    titleHi: 'तेज़ मिलान',
    subtitle: 'Connect 6 fresh questions to their exact answers without repeats.',
    roundTag: '6 Pairs · Zero Repeat',
    icon: Shuffle,
    iconBg: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
    accentText: 'text-blue-600 dark:text-blue-400',
  },
  {
    id: 'word_puzzle',
    title: 'Term Challenge',
    titleHi: 'शब्द चुनौती',
    subtitle: 'Spot the missing formula or key term in 8 concept cards.',
    roundTag: '8 Cards · Recall',
    icon: Puzzle,
    iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    accentText: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'memory_flip',
    title: 'Memory Flip',
    titleHi: 'स्मृति चुनौती',
    subtitle: 'Flip hidden tiles and pair questions with answers in fewest moves.',
    roundTag: '12 Tiles · Focus',
    icon: Layers,
    iconBg: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
    accentText: 'text-violet-600 dark:text-violet-400',
  },
];

interface MatchPair {
  id: string;
  card: FlashcardItem;
  qText: string;
  aText: string;
}

interface RapidQuestion {
  card: FlashcardItem;
  options: { id: string; text: string; textHi?: string; isCorrect: boolean }[];
}

interface TrueFalseQuestion {
  card: FlashcardItem;
  shownAnswer: string;
  shownAnswerHi?: string;
  isStatementTrue: boolean;
  swappedFromSubject?: string;
}

interface PuzzleQuestion {
  card: FlashcardItem;
  masked: string;
  answer: string;
  clue: string;
  options: string[];
}

interface MemoryTile {
  uid: string;
  pairId: string;
  kind: 'q' | 'a';
  label: string;
  card: FlashcardItem;
}

interface RoundSummary {
  gameId: PlayGameId;
  score: number;
  correct: number;
  total: number;
  maxCombo: number;
  xpEarned: number;
  badgeBonusXp: number;
  isNewBest: boolean;
  newBadges: string[];
  mistakes: MistakeEntry[];
  isWeakDrill?: boolean;
}

export const PlayLearnArena: React.FC = () => {
  const {
    studyXp,
    currentBadge,
    nextBadge,
    badgeProgressPercent,
    openBadgesModal,
    awardPlayLearnXp,
  } = useUsageLimits();

  const [fcState, setFcState] = useState(() => loadFlashcardState());
  const [playState, setPlayState] = useState(() => loadPlayLearnState());
  const [activeDeckFilter, setActiveDeckFilter] = useState<FlashcardDeckId | 'all'>('all');
  const [activeGame, setActiveGame] = useState<PlayGameId | null>(null);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [showMistakes, setShowMistakes] = useState(true);
  const [summary, setSummary] = useState<RoundSummary | null>(null);
  const [shuffleNotice, setShuffleNotice] = useState<string | null>(null);
  const [isWeakDrillRound, setIsWeakDrillRound] = useState(false);

  // Sync external updates (e.g., Admin edits or account switch)
  useEffect(() => {
    const syncFc = () => setFcState(loadFlashcardState());
    const syncPlay = () => setPlayState(loadPlayLearnState());
    window.addEventListener(FLASHCARDS_UPDATED_EVENT, syncFc);
    window.addEventListener(PLAY_LEARN_UPDATED_EVENT, syncPlay);
    return () => {
      window.removeEventListener(FLASHCARDS_UPDATED_EVENT, syncFc);
      window.removeEventListener(PLAY_LEARN_UPDATED_EVENT, syncPlay);
    };
  }, []);

  const selectedClass = fcState.selectedClass;
  const difficulty = playState.difficulty;
  const diffCfg = PLAY_DIFFICULTIES[difficulty];

  const allCards = useMemo(() => getAllFlashcards(fcState), [fcState]);

  const classCards = useMemo(
    () => allCards.filter((c) => c.classLevel === selectedClass),
    [allCards, selectedClass]
  );

  const decksForClass = useMemo(
    () => FLASHCARD_DECKS.filter((d) => d.classLevel === selectedClass),
    [selectedClass]
  );

  const deckCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of classCards) {
      map[c.deck] = (map[c.deck] || 0) + 1;
    }
    return map;
  }, [classCards]);

  // Reset subject filter when changing class if current deck doesn't belong
  useEffect(() => {
    if (activeDeckFilter !== 'all' && !decksForClass.some((d) => d.id === activeDeckFilter)) {
      setActiveDeckFilter('all');
    }
  }, [activeDeckFilter, decksForClass]);

  const activePool = useMemo(() => {
    if (activeDeckFilter === 'all') return classCards;
    const filtered = classCards.filter((c) => c.deck === activeDeckFilter);
    return filtered.length > 0 ? filtered : classCards;
  }, [classCards, activeDeckFilter]);

  const seenScopeKey = `${selectedClass}:${activeDeckFilter}`;
  const seenIdsForScope = useMemo(
    () => playState.seenCardIdsByScope[seenScopeKey] || [],
    [playState.seenCardIdsByScope, seenScopeKey]
  );
  const validSeenCount = useMemo(() => {
    const idSet = new Set(activePool.map((c) => c.id));
    return seenIdsForScope.filter((id) => idSet.has(id)).length;
  }, [activePool, seenIdsForScope]);
  const coveragePct =
    activePool.length > 0 ? Math.min(100, Math.round((validSeenCount / activePool.length) * 100)) : 0;

  const totalUniquePracticed = useMemo(() => getTotalUniqueSeenCount(playState), [playState]);

  // Shared game telemetry
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [mistakes, setMistakes] = useState<MistakeEntry[]>([]);
  const [sessionSeenIds, setSessionSeenIds] = useState<string[]>([]);
  const sessionSeenRef = useRef<string[]>([]);
  const roundEndedRef = useRef(false);
  const mistakesRef = useRef<MistakeEntry[]>([]);

  useEffect(() => {
    sessionSeenRef.current = sessionSeenIds;
  }, [sessionSeenIds]);

  useEffect(() => {
    mistakesRef.current = mistakes;
  }, [mistakes]);

  const trackCardSeen = useCallback(
    (cardId: string) => {
      setSessionSeenIds((prev) => (prev.includes(cardId) ? prev : [...prev, cardId]));
    },
    []
  );

  // Speed Match state
  const [matchPairs, setMatchPairs] = useState<MatchPair[]>([]);
  const [matchRightOrder, setMatchRightOrder] = useState<MatchPair[]>([]);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPairFlash, setWrongPairFlash] = useState<string | null>(null);
  const [matchStartMs, setMatchStartMs] = useState(0);

  // Rapid Fire state
  const [rapidQueue, setRapidQueue] = useState<RapidQuestion[]>([]);
  const [rapidIdx, setRapidIdx] = useState(0);
  const [rapidTimeLeft, setRapidTimeLeft] = useState(diffCfg.rapidSec);
  const [rapidLives, setRapidLives] = useState(diffCfg.lives);
  const [rapidPickedId, setRapidPickedId] = useState<string | null>(null);

  // True / False Blitz state
  const [tfQueue, setTfQueue] = useState<TrueFalseQuestion[]>([]);
  const [tfIdx, setTfIdx] = useState(0);
  const [tfTimeLeft, setTfTimeLeft] = useState(diffCfg.tfSec);
  const [tfLives, setTfLives] = useState(diffCfg.lives);
  const [tfPicked, setTfPicked] = useState<boolean | null>(null);

  // Word / Term Challenge state
  const [puzzleQueue, setPuzzleQueue] = useState<PuzzleQuestion[]>([]);
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [puzzlePicked, setPuzzlePicked] = useState<string | null>(null);

  // Memory Flip state
  const [memTiles, setMemTiles] = useState<MemoryTile[]>([]);
  const [memFlipped, setMemFlipped] = useState<string[]>([]);
  const [memMatched, setMemMatched] = useState<string[]>([]);
  const [memMoves, setMemMoves] = useState(0);
  const [memLock, setMemLock] = useState(false);

  const finishRound = useCallback(
    (params: {
      gameId: PlayGameId;
      finalScore: number;
      finalCorrect: number;
      finalTotal: number;
      finalMaxCombo: number;
      rawXp: number;
      extraSeenIds?: string[];
      extraMistakes?: MistakeEntry[];
    }) => {
      if (roundEndedRef.current) return;
      roundEndedRef.current = true;
      playSfx('win', playState.soundEnabled);

      const gameMeta = GAME_MODES.find((g) => g.id === params.gameId);
      const safeXp = Math.max(
        4,
        Math.min(80, Math.round(params.rawXp * diffCfg.xpMultiplier))
      );
      const safeScore = Math.max(0, Math.round(params.finalScore * diffCfg.scoreMultiplier));
      const allSeen = Array.from(
        new Set([...(sessionSeenRef.current || []), ...(params.extraSeenIds || [])])
      );

      if (!isWeakDrillRound && allSeen.length > 0) {
        markCardsSeen(seenScopeKey, allSeen);
      }

      const res = recordPlayGameResult({
        gameId: params.gameId,
        classLevel: selectedClass,
        score: safeScore,
        correctCount: params.finalCorrect,
        maxCombo: params.finalMaxCombo,
        xpEarned: safeXp,
        seenScopeKey: isWeakDrillRound ? undefined : seenScopeKey,
        seenCardIds: isWeakDrillRound ? undefined : allSeen,
      });

      const badgeBonusXp = res.newBadges.reduce((sum, id) => {
        const b = ALL_PLAY_BADGES.find((item) => item.id === id);
        return sum + (b?.xpBonus || 0);
      }, 0);

      setPlayState(res.state);
      void awardPlayLearnXp({
        gameTitle: `${gameMeta?.title || 'Play & Learn'} (${diffCfg.label})`,
        score: safeScore,
        correctCount: params.finalCorrect,
        totalCount: Math.max(1, params.finalTotal),
        maxCombo: params.finalMaxCombo,
        earnedXp: safeXp,
      });
      if (badgeBonusXp > 0) {
        void awardPlayLearnXp({
          gameTitle: 'Achievement Badge Bonus',
          score: safeScore,
          correctCount: res.newBadges.length,
          totalCount: res.newBadges.length,
          maxCombo: params.finalMaxCombo,
          earnedXp: Math.min(80, badgeBonusXp),
        });
      }

      setSummary({
        gameId: params.gameId,
        score: safeScore,
        correct: params.finalCorrect,
        total: Math.max(1, params.finalTotal),
        maxCombo: params.finalMaxCombo,
        xpEarned: safeXp,
        badgeBonusXp,
        isNewBest: res.isNewBest,
        newBadges: res.newBadges,
        mistakes: params.extraMistakes ?? mistakesRef.current,
        isWeakDrill: isWeakDrillRound,
      });
      setShowMistakes(true);
    },
    [
      awardPlayLearnXp,
      diffCfg.label,
      diffCfg.scoreMultiplier,
      diffCfg.xpMultiplier,
      isWeakDrillRound,
      playState.soundEnabled,
      seenScopeKey,
      selectedClass,
    ]
  );

  // Build fresh unseen rounds from any custom pool (e.g., active deck or missed weak cards)
  const buildRapidQuestions = useCallback(
    (selectedCards: FlashcardItem[]): RapidQuestion[] =>
      selectedCards.map((card) => {
        const sameDeck = classCards.filter((c) => c.deck === card.deck);
        const distractors = pickDistractors(card, sameDeck, classCards, 3);
        const options = shuffleList([
          {
            id: card.id,
            text: shortText(card.back, 88),
            textHi: card.backHi ? shortText(card.backHi, 88) : undefined,
            isCorrect: true,
          },
          ...distractors.map((d) => ({
            id: d.id,
            text: shortText(d.back, 88),
            textHi: d.backHi ? shortText(d.backHi, 88) : undefined,
            isCorrect: false,
          })),
        ]);
        return { card, options };
      }),
    [classCards]
  );

  const buildTfQuestions = useCallback(
    (selectedCards: FlashcardItem[]): TrueFalseQuestion[] =>
      selectedCards.map((card) => {
        const makeTrue = Math.random() < 0.52;
        if (makeTrue) {
          return {
            card,
            shownAnswer: shortText(card.back, 160),
            shownAnswerHi: card.backHi ? shortText(card.backHi, 160) : undefined,
            isStatementTrue: true,
          };
        }
        const sameDeck = classCards.filter((c) => c.deck === card.deck);
        const swapped = pickDistractors(card, sameDeck, classCards, 1)[0];
        if (!swapped) {
          return {
            card,
            shownAnswer: shortText(card.back, 160),
            shownAnswerHi: card.backHi ? shortText(card.backHi, 160) : undefined,
            isStatementTrue: true,
          };
        }
        return {
          card,
          shownAnswer: shortText(swapped.back, 160),
          shownAnswerHi: swapped.backHi ? shortText(swapped.backHi, 160) : undefined,
          isStatementTrue: false,
          swappedFromSubject: swapped.subject,
        };
      }),
    [classCards]
  );

  const buildPuzzleQuestions = useCallback(
    (selectedCards: FlashcardItem[]): PuzzleQuestion[] =>
      selectedCards.map((card) => {
        const parsed = extractKeyTerm(card);
        const distractorTerms = new Set<string>([parsed.answer.toLowerCase()]);
        const distractorList: string[] = [];
        const sameDeck = classCards.filter((c) => c.deck === card.deck);
        for (const c of shuffleList([...sameDeck, ...classCards])) {
          if (distractorList.length >= 3) break;
          if (c.id === card.id) continue;
          const term = extractKeyTerm(c).answer;
          if (!term || distractorTerms.has(term.toLowerCase())) continue;
          distractorTerms.add(term.toLowerCase());
          distractorList.push(term);
        }
        return {
          card,
          masked: parsed.masked,
          answer: parsed.answer,
          clue: parsed.clue,
          options: shuffleList([parsed.answer, ...distractorList]),
        };
      }),
    [classCards]
  );

  const startGame = useCallback(
    (gameId: PlayGameId, customPool?: FlashcardItem[]) => {
      const isDrill = Boolean(customPool && customPool.length > 0);
      const sourcePool = isDrill ? customPool! : activePool;
      if (sourcePool.length < 2) return;

      playSfx('tap', playState.soundEnabled);
      roundEndedRef.current = false;
      setIsWeakDrillRound(isDrill);
      setSummary(null);
      setScore(0);
      setCombo(0);
      setMaxCombo(0);
      setCorrectCount(0);
      setAnsweredCount(0);
      setMistakes([]);
      setSessionSeenIds([]);
      setActiveGame(gameId);

      const seenNow = isDrill ? [] : seenIdsForScope;

      if (gameId === 'speed_match') {
        const count = Math.min(6, sourcePool.length);
        const picked = pickUnseenCards(sourcePool, count, seenNow);
        const pairs: MatchPair[] = picked.map((card) => ({
          id: card.id,
          card,
          qText: shortText(card.frontHi || card.front, 58),
          aText: shortText(card.backHi || card.back, 52),
        }));
        setMatchPairs(pairs);
        setMatchRightOrder(shuffleList(pairs));
        setSelectedLeftId(null);
        setMatchedIds([]);
        setWrongPairFlash(null);
        setMatchStartMs(Date.now());
      } else if (gameId === 'rapid_fire') {
        const count = isDrill ? sourcePool.length : Math.min(20, sourcePool.length);
        const picked = pickUnseenCards(sourcePool, count, seenNow);
        setRapidQueue(buildRapidQuestions(picked));
        setRapidIdx(0);
        setRapidTimeLeft(isDrill ? Math.max(45, picked.length * 10) : diffCfg.rapidSec);
        setRapidLives(isDrill ? 5 : diffCfg.lives);
        setRapidPickedId(null);
      } else if (gameId === 'true_false') {
        const count = isDrill ? sourcePool.length : Math.min(18, sourcePool.length);
        const picked = pickUnseenCards(sourcePool, count, seenNow);
        setTfQueue(buildTfQuestions(picked));
        setTfIdx(0);
        setTfTimeLeft(isDrill ? Math.max(40, picked.length * 8) : diffCfg.tfSec);
        setTfLives(isDrill ? 5 : diffCfg.lives);
        setTfPicked(null);
      } else if (gameId === 'word_puzzle') {
        const count = isDrill ? sourcePool.length : Math.min(8, sourcePool.length);
        const picked = pickUnseenCards(sourcePool, count, seenNow);
        setPuzzleQueue(buildPuzzleQuestions(picked));
        setPuzzleIdx(0);
        setPuzzlePicked(null);
      } else if (gameId === 'memory_flip') {
        const count = Math.min(6, sourcePool.length);
        const picked = pickUnseenCards(sourcePool, count, seenNow);
        const tiles: MemoryTile[] = [];
        for (const card of picked) {
          tiles.push({
            uid: `q-${card.id}`,
            pairId: card.id,
            kind: 'q',
            label: shortText(card.frontHi || card.front, 48),
            card,
          });
          tiles.push({
            uid: `a-${card.id}`,
            pairId: card.id,
            kind: 'a',
            label: shortText(card.backHi || card.back, 44),
            card,
          });
        }
        setMemTiles(shuffleList(tiles));
        setMemFlipped([]);
        setMemMatched([]);
        setMemMoves(0);
        setMemLock(false);
      }
    },
    [
      activePool,
      buildPuzzleQuestions,
      buildRapidQuestions,
      buildTfQuestions,
      diffCfg.lives,
      diffCfg.rapidSec,
      diffCfg.tfSec,
      playState.soundEnabled,
      seenIdsForScope,
    ]
  );

  // Rapid Fire countdown timer
  useEffect(() => {
    if (activeGame !== 'rapid_fire' || summary) return;
    if (rapidTimeLeft <= 0) {
      finishRound({
        gameId: 'rapid_fire',
        finalScore: score,
        finalCorrect: correctCount,
        finalTotal: Math.max(1, answeredCount || rapidIdx + 1),
        finalMaxCombo: maxCombo,
        rawXp: 10 + correctCount * 4 + maxCombo * 2,
      });
      return;
    }
    const timer = window.setTimeout(() => setRapidTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [
    activeGame,
    summary,
    rapidTimeLeft,
    finishRound,
    score,
    correctCount,
    answeredCount,
    rapidIdx,
    maxCombo,
  ]);

  // True / False Blitz countdown timer
  useEffect(() => {
    if (activeGame !== 'true_false' || summary) return;
    if (tfTimeLeft <= 0) {
      finishRound({
        gameId: 'true_false',
        finalScore: score,
        finalCorrect: correctCount,
        finalTotal: Math.max(1, answeredCount || tfIdx + 1),
        finalMaxCombo: maxCombo,
        rawXp: 10 + correctCount * 3 + maxCombo * 2,
      });
      return;
    }
    const timer = window.setTimeout(() => setTfTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [
    activeGame,
    summary,
    tfTimeLeft,
    finishRound,
    score,
    correctCount,
    answeredCount,
    tfIdx,
    maxCombo,
  ]);

  const handleClassChange = (cls: FlashcardClassLevel) => {
    playSfx('tap', playState.soundEnabled);
    const next = setSelectedFlashcardClass(cls);
    setFcState(next);
    setActiveDeckFilter('all');
    setActiveGame(null);
    setSummary(null);
  };

  const handleDifficultyChange = (nextDiff: PlayDifficulty) => {
    playSfx('tap', playState.soundEnabled);
    setPlayState(setPlayDifficulty(nextDiff));
  };

  const handleFreshShuffle = () => {
    playSfx('tap', playState.soundEnabled);
    const next = resetSeenCards(seenScopeKey);
    setPlayState(next);
    setShuffleNotice('Fresh shuffle ready — deck restarted from 0.');
    window.setTimeout(() => setShuffleNotice(null), 2600);
  };

  const handleExitGame = useCallback(() => {
    setActiveGame(null);
    setSummary(null);
    setIsWeakDrillRound(false);
  }, []);

  // ---------- Handlers: Speed Match ----------
  const handleMatchRightPick = (pair: MatchPair) => {
    if (!selectedLeftId || matchedIds.includes(pair.id)) return;
    if (selectedLeftId === pair.id) {
      const nextMatched = [...matchedIds, pair.id];
      const nextCombo = combo + 1;
      const nextMax = Math.max(maxCombo, nextCombo);
      const pts = 20 + nextCombo * 5;
      const nextScore = score + pts;
      const nextCorrect = correctCount + 1;

      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      setCombo(nextCombo);
      setMaxCombo(nextMax);
      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setAnsweredCount((n) => n + 1);
      trackCardSeen(pair.id);
      playSfx(nextCombo >= 3 ? 'combo' : 'correct', playState.soundEnabled);

      if (nextMatched.length === matchPairs.length) {
        const elapsedSec = Math.max(1, Math.round((Date.now() - matchStartMs) / 1000));
        const speedBonus = elapsedSec <= 25 ? 25 : elapsedSec <= 45 ? 12 : 0;
        window.setTimeout(() => {
          finishRound({
            gameId: 'speed_match',
            finalScore: nextScore + speedBonus,
            finalCorrect: nextCorrect,
            finalTotal: matchPairs.length,
            finalMaxCombo: nextMax,
            rawXp: 16 + nextCorrect * 4 + (speedBonus > 0 ? 8 : 0),
            extraSeenIds: matchPairs.map((p) => p.id),
          });
        }, 380);
      }
    } else {
      const targetPair = matchPairs.find((p) => p.id === selectedLeftId);
      if (targetPair) {
        setMistakes((prev) =>
          prev.some((m) => m.card.id === targetPair.id)
            ? prev
            : [
                ...prev,
                {
                  card: targetPair.card,
                  promptShown: targetPair.qText,
                  chosenLabel: pair.aText,
                  correctLabel: targetPair.aText,
                },
              ]
        );
      }
      setCombo(0);
      setWrongPairFlash(pair.id);
      playSfx('wrong', playState.soundEnabled);
      window.setTimeout(() => setWrongPairFlash(null), 500);
    }
  };

  // ---------- Handlers: Rapid Fire ----------
  const currentRapid = rapidQueue[rapidIdx];
  const handleRapidOption = useCallback(
    (opt: { id: string; text: string; textHi?: string; isCorrect: boolean }) => {
      if (!currentRapid || rapidPickedId) return;
      setRapidPickedId(opt.id);
      setAnsweredCount((n) => n + 1);
      trackCardSeen(currentRapid.card.id);

      if (opt.isCorrect) {
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));
        setCorrectCount((c) => c + 1);
        setScore((s) => s + 15 + nextCombo * 4);
        playSfx(nextCombo >= 3 ? 'combo' : 'correct', playState.soundEnabled);
      } else {
        setCombo(0);
        setRapidLives((l) => Math.max(0, l - 1));
        setMistakes((prev) => [
          ...prev,
          {
            card: currentRapid.card,
            promptShown: getCardDisplayQuestion(currentRapid.card),
            chosenLabel: opt.textHi || opt.text,
            correctLabel: getCardDisplayAnswer(currentRapid.card),
          },
        ]);
        playSfx('wrong', playState.soundEnabled);
      }
    },
    [combo, currentRapid, playState.soundEnabled, rapidPickedId, trackCardSeen]
  );

  const handleRapidNext = useCallback(() => {
    if (!currentRapid) return;
    const isLast = rapidIdx + 1 >= rapidQueue.length;
    if (rapidLives <= 0 || isLast) {
      finishRound({
        gameId: 'rapid_fire',
        finalScore: score,
        finalCorrect: correctCount,
        finalTotal: Math.max(1, answeredCount),
        finalMaxCombo: maxCombo,
        rawXp: 10 + correctCount * 4 + maxCombo * 2,
        extraSeenIds: [currentRapid.card.id],
      });
    } else {
      setRapidIdx((i) => i + 1);
      setRapidPickedId(null);
    }
  }, [
    answeredCount,
    correctCount,
    currentRapid,
    finishRound,
    maxCombo,
    rapidIdx,
    rapidLives,
    rapidQueue.length,
    score,
  ]);

  // ---------- Handlers: True / False Blitz ----------
  const currentTf = tfQueue[tfIdx];
  const handleTfAnswer = useCallback(
    (userChoice: boolean) => {
      if (!currentTf || tfPicked !== null) return;
      setTfPicked(userChoice);
      setAnsweredCount((n) => n + 1);
      trackCardSeen(currentTf.card.id);

      const isRight = userChoice === currentTf.isStatementTrue;
      if (isRight) {
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));
        setCorrectCount((c) => c + 1);
        setScore((s) => s + 12 + nextCombo * 3);
        playSfx(nextCombo >= 3 ? 'combo' : 'correct', playState.soundEnabled);
      } else {
        setCombo(0);
        setTfLives((l) => Math.max(0, l - 1));
        setMistakes((prev) => [
          ...prev,
          {
            card: currentTf.card,
            promptShown: getCardDisplayQuestion(currentTf.card),
            chosenLabel: userChoice ? 'TRUE (सही)' : 'FALSE (गलत)',
            correctLabel: `${currentTf.isStatementTrue ? 'TRUE' : 'FALSE'} — ${getCardDisplayAnswer(
              currentTf.card
            )}`,
          },
        ]);
        playSfx('wrong', playState.soundEnabled);
      }
    },
    [combo, currentTf, playState.soundEnabled, tfPicked, trackCardSeen]
  );

  const handleTfNext = useCallback(() => {
    if (!currentTf) return;
    const isLast = tfIdx + 1 >= tfQueue.length;
    if (tfLives <= 0 || isLast) {
      finishRound({
        gameId: 'true_false',
        finalScore: score,
        finalCorrect: correctCount,
        finalTotal: Math.max(1, answeredCount),
        finalMaxCombo: maxCombo,
        rawXp: 10 + correctCount * 3 + maxCombo * 2,
        extraSeenIds: [currentTf.card.id],
      });
    } else {
      setTfIdx((i) => i + 1);
      setTfPicked(null);
    }
  }, [
    answeredCount,
    correctCount,
    currentTf,
    finishRound,
    maxCombo,
    score,
    tfIdx,
    tfLives,
    tfQueue.length,
  ]);

  // ---------- Handlers: Term Challenge ----------
  const currentPuzzle = puzzleQueue[puzzleIdx];
  const handlePuzzlePick = useCallback(
    (opt: string) => {
      if (!currentPuzzle || puzzlePicked) return;
      setPuzzlePicked(opt);
      setAnsweredCount((n) => n + 1);
      trackCardSeen(currentPuzzle.card.id);

      const isRight = opt.toLowerCase() === currentPuzzle.answer.toLowerCase();
      if (isRight) {
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));
        setCorrectCount((c) => c + 1);
        setScore((s) => s + 20 + nextCombo * 4);
        playSfx(nextCombo >= 3 ? 'combo' : 'correct', playState.soundEnabled);
      } else {
        setCombo(0);
        setMistakes((prev) => [
          ...prev,
          {
            card: currentPuzzle.card,
            promptShown: currentPuzzle.masked,
            chosenLabel: opt,
            correctLabel: currentPuzzle.answer,
          },
        ]);
        playSfx('wrong', playState.soundEnabled);
      }
    },
    [combo, currentPuzzle, playState.soundEnabled, puzzlePicked, trackCardSeen]
  );

  const handlePuzzleNext = useCallback(() => {
    if (!currentPuzzle) return;
    if (puzzleIdx + 1 >= puzzleQueue.length) {
      finishRound({
        gameId: 'word_puzzle',
        finalScore: score,
        finalCorrect: correctCount,
        finalTotal: puzzleQueue.length,
        finalMaxCombo: maxCombo,
        rawXp: 12 + correctCount * 5 + maxCombo * 2,
        extraSeenIds: puzzleQueue.map((p) => p.card.id),
      });
    } else {
      setPuzzleIdx((i) => i + 1);
      setPuzzlePicked(null);
    }
  }, [
    correctCount,
    currentPuzzle,
    finishRound,
    maxCombo,
    puzzleIdx,
    puzzleQueue,
    score,
  ]);

  // ---------- Handlers: Memory Flip ----------
  const handleMemTileClick = (tile: MemoryTile) => {
    if (memLock || memMatched.includes(tile.pairId) || memFlipped.includes(tile.uid)) return;
    playSfx('tap', playState.soundEnabled);
    const nextFlip = [...memFlipped, tile.uid];
    setMemFlipped(nextFlip);

    if (nextFlip.length === 2) {
      setMemLock(true);
      setMemMoves((m) => m + 1);
      const t1 = memTiles.find((t) => t.uid === nextFlip[0]);
      const t2 = memTiles.find((t) => t.uid === nextFlip[1]);
      if (t1 && t2 && t1.pairId === t2.pairId && t1.kind !== t2.kind) {
        const nextMatched = [...memMatched, t1.pairId];
        const nextCombo = combo + 1;
        const nextMax = Math.max(maxCombo, nextCombo);
        const nextScore = score + 25 + nextCombo * 5;
        const nextCorrect = correctCount + 1;

        setCombo(nextCombo);
        setMaxCombo(nextMax);
        setScore(nextScore);
        setCorrectCount(nextCorrect);
        trackCardSeen(t1.pairId);
        playSfx(nextCombo >= 3 ? 'combo' : 'correct', playState.soundEnabled);

        window.setTimeout(() => {
          setMemMatched(nextMatched);
          setMemFlipped([]);
          setMemLock(false);
          if (nextMatched.length === memTiles.length / 2) {
            const effBonus = memMoves + 1 <= nextMatched.length + 3 ? 25 : 10;
            finishRound({
              gameId: 'memory_flip',
              finalScore: nextScore + effBonus,
              finalCorrect: nextCorrect,
              finalTotal: nextMatched.length,
              finalMaxCombo: nextMax,
              rawXp: 16 + nextCorrect * 4 + (effBonus > 15 ? 8 : 0),
              extraSeenIds: nextMatched,
            });
          }
        }, 420);
      } else {
        setCombo(0);
        playSfx('wrong', playState.soundEnabled);
        window.setTimeout(() => {
          setMemFlipped([]);
          setMemLock(false);
        }, 720);
      }
    }
  };

  // ---------- Keyboard Shortcuts inside active game ----------
  useEffect(() => {
    if (!activeGame) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        handleExitGame();
        return;
      }
      if (summary) return;

      if (activeGame === 'rapid_fire' && currentRapid) {
        if (!rapidPickedId && ['1', '2', '3', '4'].includes(e.key)) {
          const opt = currentRapid.options[Number(e.key) - 1];
          if (opt) handleRapidOption(opt);
        } else if (rapidPickedId && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleRapidNext();
        }
      } else if (activeGame === 'true_false' && currentTf) {
        if (tfPicked === null) {
          if (e.key === 't' || e.key === 'T' || e.key === 'ArrowRight') handleTfAnswer(true);
          if (e.key === 'f' || e.key === 'F' || e.key === 'ArrowLeft') handleTfAnswer(false);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleTfNext();
        }
      } else if (activeGame === 'word_puzzle' && currentPuzzle) {
        if (!puzzlePicked && ['1', '2', '3', '4'].includes(e.key)) {
          const opt = currentPuzzle.options[Number(e.key) - 1];
          if (opt) handlePuzzlePick(opt);
        } else if (puzzlePicked && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handlePuzzleNext();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeGame,
    currentPuzzle,
    currentRapid,
    currentTf,
    handleExitGame,
    handlePuzzleNext,
    handlePuzzlePick,
    handleRapidNext,
    handleRapidOption,
    handleTfAnswer,
    handleTfNext,
    puzzlePicked,
    rapidPickedId,
    summary,
    tfPicked,
  ]);

  const unlockedCount = Object.keys(playState.unlockedBadges).length;

  const dailyMissions = [
    {
      id: 'rounds',
      label: 'Play 2 rounds today',
      labelHi: 'आज 2 राउंड खेलें',
      current: Math.min(2, playState.playedTodayCount),
      target: 2,
      done: playState.playedTodayCount >= 2,
    },
    {
      id: 'combo',
      label: 'Hit a 3× combo streak',
      labelHi: '3× लगातार सही उत्तर',
      current: Math.min(3, playState.bestComboToday),
      target: 3,
      done: playState.bestComboToday >= 3,
    },
    {
      id: 'correct',
      label: 'Answer 10 cards right',
      labelHi: 'आज 10 सही जवाब दें',
      current: Math.min(10, playState.correctTodayCount),
      target: 10,
      done: playState.correctTodayCount >= 10,
    },
  ];

  // ---------------- Active Game / Summary View ----------------
  if (activeGame) {
    const meta = GAME_MODES.find((g) => g.id === activeGame)!;
    const rapidMaxSec = isWeakDrillRound ? Math.max(45, rapidQueue.length * 10) : diffCfg.rapidSec;
    const tfMaxSec = isWeakDrillRound ? Math.max(40, tfQueue.length * 8) : diffCfg.tfSec;

    return (
      <div className="mx-auto max-w-4xl px-3 py-4 sm:px-6 sm:py-6">
        {/* Top Game HUD Bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/95">
          <button
            type="button"
            onClick={handleExitGame}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowLeft size={15} /> Arena
          </button>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-amber-600 dark:text-amber-400">
              <StarIcon size={13} /> {score}
            </span>
            {combo >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-emerald-700 dark:text-emerald-300">
                <Flame size={13} /> {combo}×
              </span>
            )}
            {activeGame === 'rapid_fire' && !summary && (
              <>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 ${
                    rapidTimeLeft <= 12
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                  }`}
                >
                  <Timer size={13} /> {rapidTimeLeft}s
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-lg bg-rose-500/10 px-2 py-1.5 text-rose-500">
                  {Array.from({ length: isWeakDrillRound ? 5 : diffCfg.lives }).map((_, i) => (
                    <Heart
                      key={i}
                      size={13}
                      className={i < rapidLives ? 'fill-rose-500 text-rose-500' : 'opacity-25'}
                    />
                  ))}
                </span>
              </>
            )}
            {activeGame === 'true_false' && !summary && (
              <>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 ${
                    tfTimeLeft <= 10
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                  }`}
                >
                  <Timer size={13} /> {tfTimeLeft}s
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-lg bg-rose-500/10 px-2 py-1.5 text-rose-500">
                  {Array.from({ length: isWeakDrillRound ? 5 : diffCfg.lives }).map((_, i) => (
                    <Heart
                      key={i}
                      size={13}
                      className={i < tfLives ? 'fill-rose-500 text-rose-500' : 'opacity-25'}
                    />
                  ))}
                </span>
              </>
            )}
            <button
              type="button"
              onClick={() => setPlayState(togglePlaySound())}
              aria-label="Toggle sound"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            >
              {playState.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
          </div>
        </div>

        {/* Live Timer Bar for Timed Modes */}
        {!summary && (activeGame === 'rapid_fire' || activeGame === 'true_false') && (
          <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                (activeGame === 'rapid_fire' ? rapidTimeLeft : tfTimeLeft) <= 10
                  ? 'bg-rose-500'
                  : 'bg-blue-500'
              }`}
              style={{
                width: `${
                  activeGame === 'rapid_fire'
                    ? (rapidTimeLeft / Math.max(1, rapidMaxSec)) * 100
                    : (tfTimeLeft / Math.max(1, tfMaxSec)) * 100
                }%`,
              }}
            />
          </div>
        )}

        {/* ROUND SUMMARY + MISTAKE REVIEW */}
        {summary ? (
          <div className="space-y-4">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-lg dark:border-slate-800 dark:bg-slate-900">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md">
                <Trophy size={28} />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {summary.isNewBest ? 'New High Score!' : 'Round Complete!'}
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {meta.title} · {diffCfg.label} Mode
                {summary.isWeakDrill ? ' · Weak Cards Drill' : ''}
              </p>

              <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/80">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Score / स्कोर
                  </div>
                  <div className="mt-0.5 text-xl font-extrabold text-slate-900 dark:text-white">
                    {summary.score}
                  </div>
                </div>
                <div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
                  <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    Accuracy / सटीकता
                  </div>
                  <div className="mt-0.5 text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {Math.round((summary.correct / Math.max(1, summary.total)) * 100)}%
                  </div>
                </div>
                <div className="rounded-2xl bg-blue-50 p-3 dark:bg-blue-500/10">
                  <div className="text-[11px] font-medium text-blue-700 dark:text-blue-300">
                    Study XP मिला
                  </div>
                  <div className="mt-0.5 text-xl font-extrabold text-blue-600 dark:text-blue-400">
                    +{summary.xpEarned + summary.badgeBonusXp}
                  </div>
                  {summary.badgeBonusXp > 0 && (
                    <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                      (+{summary.badgeBonusXp} badge bonus)
                    </div>
                  )}
                </div>
              </div>

              {summary.newBadges.length > 0 && (
                <div className="mx-auto mt-4 max-w-md rounded-2xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                  <div className="flex items-center justify-center gap-1.5 font-bold">
                    <Award size={15} /> Badge Unlocked! नया बैज मिला (+{summary.badgeBonusXp} XP)
                  </div>
                  <div className="mt-1 font-medium">
                    {summary.newBadges
                      .map((id) => {
                        const b = ALL_PLAY_BADGES.find((item) => item.id === id);
                        return b ? `${b.label} (${b.labelHi})` : id;
                      })
                      .join(' · ')}
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => startGame(summary.gameId)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-500"
                >
                  <RefreshCw size={15} /> Play Fresh Cards
                </button>
                {summary.mistakes.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      startGame(
                        summary.gameId === 'memory_flip' || summary.gameId === 'speed_match'
                          ? 'rapid_fire'
                          : summary.gameId,
                        summary.mistakes.map((m) => m.card)
                      )
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-500"
                  >
                    <Target size={15} /> Practice Weak ({summary.mistakes.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExitGame}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-100 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  All Games
                </button>
              </div>
            </div>

            {/* Post-Round Mistake Review */}
            {summary.mistakes.length > 0 && (
              <div className="rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setShowMistakes((v) => !v)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500">
                      <XCircle size={17} />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        Mistake Review ({summary.mistakes.length})
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        सही जवाब व परिभाषा तुरंत दोहराएँ
                      </div>
                    </div>
                  </div>
                  {showMistakes ? (
                    <ChevronUp size={18} className="text-slate-400" />
                  ) : (
                    <ChevronDown size={18} className="text-slate-400" />
                  )}
                </button>
                {showMistakes && (
                  <div className="space-y-2.5 border-t border-slate-100 px-5 pb-5 pt-3 dark:border-slate-800">
                    {summary.mistakes.map((m, idx) => (
                      <div
                        key={`${m.card.id}-${idx}`}
                        className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="font-bold text-slate-900 dark:text-white">
                          {idx + 1}. {m.promptShown}
                        </div>
                        <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:gap-4">
                          <span className="text-rose-600 dark:text-rose-400">
                            <strong>Your pick:</strong> {shortText(m.chosenLabel, 75)}
                          </span>
                          <span className="text-emerald-700 dark:text-emerald-400">
                            <strong>Correct:</strong> {shortText(m.correctLabel, 85)}
                          </span>
                        </div>
                        {(m.card.definitionHi || m.card.definition) && (
                          <div className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                            {m.card.definitionHi || m.card.definition}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : activeGame === 'speed_match' ? (
          /* ---------------- SPEED MATCH ---------------- */
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-md dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Speed Match · तेज़ मिलान
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tap a question on the left, then tap its matching answer on the right.
                </p>
              </div>
              <span className="rounded-xl bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                {matchedIds.length}/{matchPairs.length}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Questions
                </div>
                {matchPairs.map((pair) => {
                  const isMatched = matchedIds.includes(pair.id);
                  const isSelected = selectedLeftId === pair.id;
                  return (
                    <button
                      key={`L-${pair.id}`}
                      type="button"
                      disabled={isMatched}
                      onClick={() => {
                        playSfx('tap', playState.soundEnabled);
                        setSelectedLeftId(pair.id);
                      }}
                      className={`min-h-[54px] w-full rounded-2xl border p-3 text-left text-xs font-semibold leading-snug transition sm:text-sm ${
                        isMatched
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 opacity-65 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                          : isSelected
                            ? 'border-blue-500 bg-blue-50 text-blue-900 ring-2 ring-blue-500/20 dark:bg-blue-500/20 dark:text-blue-100'
                            : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-300 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-100'
                      }`}
                    >
                      {pair.qText}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Answers
                </div>
                {matchRightOrder.map((pair) => {
                  const isMatched = matchedIds.includes(pair.id);
                  const isWrong = wrongPairFlash === pair.id;
                  return (
                    <button
                      key={`R-${pair.id}`}
                      type="button"
                      disabled={isMatched || !selectedLeftId}
                      onClick={() => handleMatchRightPick(pair)}
                      className={`min-h-[54px] w-full rounded-2xl border p-3 text-left text-xs font-semibold leading-snug transition sm:text-sm ${
                        isMatched
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 opacity-65 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                          : isWrong
                            ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200'
                            : selectedLeftId
                              ? 'border-slate-200 bg-white text-slate-800 hover:border-amber-400 hover:bg-amber-50/40 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100'
                              : 'border-slate-200/70 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400'
                      }`}
                    >
                      {pair.aText}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : activeGame === 'rapid_fire' && currentRapid ? (
          /* ---------------- RAPID FIRE ---------------- */
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-3 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>{currentRapid.card.subject}</span>
              <span>
                Q {rapidIdx + 1} / {rapidQueue.length}
              </span>
            </div>
            <h3 className="text-base font-extrabold leading-snug text-slate-900 dark:text-white sm:text-lg">
              {currentRapid.card.front}
            </h3>
            {currentRapid.card.frontHi && currentRapid.card.frontHi !== currentRapid.card.front && (
              <p className="mt-1.5 text-sm font-medium text-blue-700 dark:text-blue-300">
                {currentRapid.card.frontHi}
              </p>
            )}

            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {currentRapid.options.map((opt, idx) => {
                const picked = rapidPickedId === opt.id;
                const showResult = Boolean(rapidPickedId);
                let style =
                  'border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100';
                if (showResult) {
                  if (opt.isCorrect) {
                    style =
                      'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100';
                  } else if (picked) {
                    style =
                      'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-500/20 dark:text-rose-100';
                  } else {
                    style =
                      'border-slate-200/60 bg-slate-50/60 text-slate-400 opacity-55 dark:border-slate-800 dark:bg-slate-800/30';
                  }
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={showResult}
                    onClick={() => handleRapidOption(opt)}
                    className={`flex min-h-[56px] w-full items-start gap-2.5 rounded-2xl border p-3.5 text-left text-xs font-semibold leading-snug transition sm:text-sm ${style}`}
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-900/10 text-[11px] font-bold dark:bg-white/10">
                      {idx + 1}
                    </span>
                    <span className="flex-1">
                      <span>{opt.text}</span>
                      {opt.textHi && opt.textHi !== opt.text && (
                        <span className="mt-0.5 block text-[11px] font-normal opacity-80">
                          {opt.textHi}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {rapidPickedId && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Paribhasha / Explanation
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {currentRapid.card.definitionHi ||
                    currentRapid.card.definition ||
                    currentRapid.card.back}
                </p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="hidden text-[11px] text-slate-400 sm:inline">
                    Tip: Press Enter / Space for next
                  </span>
                  <button
                    type="button"
                    onClick={handleRapidNext}
                    className="ml-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-5 text-xs font-bold text-white hover:bg-blue-500"
                  >
                    {rapidIdx + 1 >= rapidQueue.length || rapidLives <= 0 ? 'See Results' : 'Next'}
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : activeGame === 'true_false' && currentTf ? (
          /* ---------------- TRUE / FALSE BLITZ (BILINGUAL HI + EN) ---------------- */
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-3 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>{currentTf.card.subject} · सही या गलत (True / False)</span>
              <span>
                Q {tfIdx + 1} / {tfQueue.length}
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-700/80 dark:bg-slate-800/50">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Question / प्रश्न
              </div>
              <h3 className="mt-1.5 text-base font-extrabold leading-snug text-slate-900 dark:text-white sm:text-lg">
                {currentTf.card.front}
              </h3>
              {currentTf.card.frontHi && currentTf.card.frontHi !== currentTf.card.front && (
                <p className="mt-1.5 rounded-xl bg-blue-500/10 px-3 py-2 text-sm font-semibold leading-relaxed text-blue-800 dark:bg-blue-500/15 dark:text-blue-200">
                  {currentTf.card.frontHi}
                </p>
              )}

              <div className="mt-4 border-t border-slate-200 pt-3.5 dark:border-slate-700">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Given Answer / दिया गया उत्तर — क्या यह सही है?
                </div>
                <div className="mt-1.5 text-base font-bold leading-snug text-slate-900 dark:text-white">
                  {currentTf.shownAnswer}
                </div>
                {currentTf.shownAnswerHi && currentTf.shownAnswerHi !== currentTf.shownAnswer && (
                  <div className="mt-1.5 rounded-xl bg-amber-500/10 px-3 py-2 text-sm font-semibold leading-relaxed text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
                    {currentTf.shownAnswerHi}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={tfPicked !== null}
                onClick={() => handleTfAnswer(false)}
                className={`flex min-h-[64px] flex-col items-center justify-center rounded-2xl border-2 text-sm font-extrabold transition ${
                  tfPicked !== null
                    ? !currentTf.isStatementTrue
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                      : tfPicked === false
                        ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                        : 'border-slate-200 opacity-50 dark:border-slate-800'
                    : 'border-rose-200 bg-rose-50/70 text-rose-700 hover:border-rose-400 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <X size={18} /> FALSE · गलत
                </span>
                <span className="mt-0.5 text-[11px] font-medium opacity-75">Shortcut: F</span>
              </button>
              <button
                type="button"
                disabled={tfPicked !== null}
                onClick={() => handleTfAnswer(true)}
                className={`flex min-h-[64px] flex-col items-center justify-center rounded-2xl border-2 text-sm font-extrabold transition ${
                  tfPicked !== null
                    ? currentTf.isStatementTrue
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                      : tfPicked === true
                        ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                        : 'border-slate-200 opacity-50 dark:border-slate-800'
                    : 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:border-emerald-400 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Check size={18} /> TRUE · सही
                </span>
                <span className="mt-0.5 text-[11px] font-medium opacity-75">Shortcut: T</span>
              </button>
            </div>

            {tfPicked !== null && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
                  {tfPicked === currentTf.isStatementTrue ? (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      ✓ Correct! सही जवाब —
                    </span>
                  ) : (
                    <span className="text-rose-600 dark:text-rose-400">
                      ✗ Wrong! गलत जवाब —
                    </span>
                  )}
                  <span>
                    {currentTf.isStatementTrue
                      ? 'यह कथन बिल्कुल सही (TRUE) है!'
                      : 'यह कथन गलत (FALSE) है!'}
                  </span>
                </div>
                {!currentTf.isStatementTrue && (
                  <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                    <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      Real Answer / सही उत्तर:
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-emerald-900 dark:text-emerald-100">
                      {currentTf.card.back}
                    </p>
                    {currentTf.card.backHi && currentTf.card.backHi !== currentTf.card.back && (
                      <p className="mt-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                        {currentTf.card.backHi}
                      </p>
                    )}
                  </div>
                )}
                {(currentTf.card.definitionHi || currentTf.card.definition) && (
                  <div className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    <strong className="text-slate-800 dark:text-slate-200">
                      व्याख्या / Explanation:{' '}
                    </strong>
                    {currentTf.card.definitionHi || currentTf.card.definition}
                    {currentTf.card.definition &&
                      currentTf.card.definitionHi &&
                      currentTf.card.definition !== currentTf.card.definitionHi && (
                        <span className="mt-1 block text-[11px] opacity-80">
                          {currentTf.card.definition}
                        </span>
                      )}
                  </div>
                )}
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={handleTfNext}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-5 text-xs font-bold text-white hover:bg-blue-500"
                  >
                    {tfIdx + 1 >= tfQueue.length || tfLives <= 0
                      ? 'See Results / परिणाम देखें'
                      : 'Next / अगला सवाल'}
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : activeGame === 'word_puzzle' && currentPuzzle ? (
          /* ---------------- TERM CHALLENGE ---------------- */
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-3 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>{currentPuzzle.card.subject} · Term Challenge</span>
              <span>
                {puzzleIdx + 1} / {puzzleQueue.length}
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
              <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                Clue: {currentPuzzle.clue}
              </div>
              <div className="mt-2 text-base font-extrabold leading-relaxed text-slate-900 dark:text-white sm:text-lg">
                {currentPuzzle.masked}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {currentPuzzle.options.map((opt, idx) => {
                const isCorrect = opt.toLowerCase() === currentPuzzle.answer.toLowerCase();
                const isPicked = puzzlePicked === opt;
                let style =
                  'border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100';
                if (puzzlePicked) {
                  if (isCorrect) {
                    style =
                      'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100';
                  } else if (isPicked) {
                    style =
                      'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-500/20 dark:text-rose-100';
                  } else {
                    style =
                      'border-slate-200/60 opacity-50 dark:border-slate-800';
                  }
                }
                return (
                  <button
                    key={`${opt}-${idx}`}
                    type="button"
                    disabled={Boolean(puzzlePicked)}
                    onClick={() => handlePuzzlePick(opt)}
                    className={`min-h-[52px] rounded-2xl border px-3.5 py-2.5 text-center text-sm font-bold transition ${style}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {puzzlePicked && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="text-xs text-slate-700 dark:text-slate-300">
                  <strong>Full Answer:</strong> {currentPuzzle.card.back}
                </div>
                <button
                  type="button"
                  onClick={handlePuzzleNext}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  {puzzleIdx + 1 >= puzzleQueue.length ? 'Finish' : 'Next'} <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        ) : activeGame === 'memory_flip' ? (
          /* ---------------- MEMORY FLIP ---------------- */
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-md dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Memory Flip · स्मृति चुनौती
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Flip two tiles to pair each question (Q) with its answer (A).
                </p>
              </div>
              <span className="rounded-xl bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
                Moves: {memMoves} · {memMatched.length}/{memTiles.length / 2}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {memTiles.map((tile) => {
                const isRevealed = memFlipped.includes(tile.uid) || memMatched.includes(tile.pairId);
                const isDone = memMatched.includes(tile.pairId);
                return (
                  <button
                    key={tile.uid}
                    type="button"
                    disabled={isDone || memLock}
                    onClick={() => handleMemTileClick(tile)}
                    className={`flex min-h-[104px] flex-col items-center justify-center rounded-2xl border p-2.5 text-center transition ${
                      isDone
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                        : isRevealed
                          ? tile.kind === 'q'
                            ? 'border-blue-400 bg-blue-50 text-blue-950 dark:bg-blue-500/20 dark:text-blue-100'
                            : 'border-amber-400 bg-amber-50 text-amber-950 dark:bg-amber-500/20 dark:text-amber-100'
                          : 'border-slate-200 bg-gradient-to-br from-slate-800 to-slate-900 text-slate-200 hover:from-blue-700 hover:to-indigo-800 dark:border-slate-700'
                    }`}
                  >
                    {isRevealed ? (
                      <>
                        <span className="mb-1 text-[10px] font-extrabold uppercase tracking-wider opacity-65">
                          {tile.kind === 'q' ? 'Question' : 'Answer'}
                        </span>
                        <span className="text-[11px] font-semibold leading-snug">{tile.label}</span>
                      </>
                    ) : (
                      <Sparkles size={20} className="opacity-65" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  // ---------------- Main Arena Hub ----------------
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3 py-4 sm:px-6 sm:py-6">
      {/* Command Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-gradient-to-br from-[#0b1326] via-[#101c38] to-[#0c162c] p-5 text-white shadow-xl sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              to="/flashcards"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 transition hover:text-white"
            >
              <ArrowLeft size={14} /> Flashcards
            </Link>
            <div className="mt-2 flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-500/20 text-blue-300 ring-1 ring-blue-400/25">
                <Gamepad2 size={22} />
              </span>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  Play &amp; Learn Arena
                </h1>
                <p className="text-xs text-slate-300">
                  खेल-खेल में स्मार्ट पढ़ाई · {allCards.length.toLocaleString()}+ Offline Cards
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openBadgesModal}
              className="flex min-w-[200px] items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-left transition hover:bg-white/10"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                <Trophy size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-xs font-bold text-white">
                    {currentBadge.title}
                  </span>
                  <span className="text-xs font-extrabold text-amber-300">
                    {studyXp} XP
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-blue-400 transition-all"
                    style={{ width: `${badgeProgressPercent}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-slate-300">
                  {nextBadge ? `Next: ${nextBadge.title}` : 'Top level achieved'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPlayState(togglePlaySound())}
              aria-label="Toggle sound effects"
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/10"
            >
              {playState.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
        </div>
      </section>

      {/* Class Selector */}
      <section className="grid grid-cols-3 gap-2.5">
        {FLASHCARD_CLASSES.map((cls) => {
          const isSelected = selectedClass === cls.id;
          const count = allCards.filter((c) => c.classLevel === cls.id).length;
          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => handleClassChange(cls.id)}
              className={`rounded-2xl border px-3 py-3 text-left transition sm:px-4 ${
                isSelected
                  ? 'border-blue-500 bg-white shadow-md ring-2 ring-blue-500/15 dark:bg-slate-800'
                  : 'border-slate-200 bg-white/80 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700'
              }`}
            >
              <div className="truncate text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">
                {cls.label}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                {cls.labelHi} · {count} cards
              </div>
            </button>
          );
        })}
      </section>

      {/* Smart Control Bar: Subject Filter, Adaptive Difficulty & Zero-Repeat Coverage */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Subject Filter */}
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Choose Subject (विषय चुनें)
              </span>
              <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                {activePool.length} unique cards ready
              </span>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  playSfx('tap', playState.soundEnabled);
                  setActiveDeckFilter('all');
                }}
                className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  activeDeckFilter === 'all'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                All ({classCards.length})
              </button>
              {decksForClass.map((d) => {
                const cnt = deckCounts[d.id] || 0;
                const active = activeDeckFilter === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      playSfx('tap', playState.soundEnabled);
                      setActiveDeckFilter(d.id);
                    }}
                    className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${
                      active
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {d.name} ({cnt})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty Switcher */}
          <div className="shrink-0">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Difficulty ({diffCfg.rapidSec}s · {diffCfg.lives}❤ · {diffCfg.xpMultiplier}× XP)
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(['easy', 'normal', 'pro'] as PlayDifficulty[]).map((level) => {
                const cfg = PLAY_DIFFICULTIES[level];
                const isAct = difficulty === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => handleDifficultyChange(level)}
                    className={`min-h-[34px] rounded-lg px-3.5 text-xs font-bold transition ${
                      isAct
                        ? level === 'pro'
                          ? 'bg-rose-600 text-white shadow-sm'
                          : level === 'easy'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Zero-Repeat Deck Coverage Strip */}
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <div className="min-w-[180px] flex-1">
            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold">
              <span className="text-slate-600 dark:text-slate-300">
                Zero-Repeat Progress: {validSeenCount} / {activePool.length} cards practiced
              </span>
              <span className="text-emerald-600 dark:text-emerald-400">{coveragePct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${coveragePct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleFreshShuffle}
            disabled={validSeenCount === 0}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RotateCcw size={13} /> Fresh Shuffle
          </button>
        </div>

        {shuffleNotice && (
          <div className="mt-2.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {shuffleNotice}
          </div>
        )}
      </section>

      {/* Daily Missions */}
      <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {dailyMissions.map((m) => {
          const pct = Math.round((m.current / m.target) * 100);
          return (
            <div
              key={m.id}
              className={`rounded-2xl border p-3.5 transition ${
                m.done
                  ? 'border-emerald-300/70 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/10'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">{m.label}</span>
                <span
                  className={`text-[11px] font-extrabold ${
                    m.done
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {m.current}/{m.target}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{m.labelHi}</div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all ${
                    m.done ? 'bg-emerald-500' : 'bg-blue-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </section>

      {/* 5 Game Mode Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {GAME_MODES.map((game) => {
          const Icon = game.icon;
          const bestScore = playState.highScores[`${game.id}:${selectedClass}`] || 0;
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => startGame(game.id)}
              className="group flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500/60"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${game.iconBg}`}>
                    <Icon size={22} />
                  </span>
                  {bestScore > 0 && (
                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                      Best {bestScore}
                    </span>
                  )}
                </div>
                <h2 className="mt-3.5 text-base font-extrabold text-slate-900 dark:text-white">
                  {game.title}
                </h2>
                <div className={`text-xs font-semibold ${game.accentText}`}>{game.titleHi}</div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {game.subtitle}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-bold text-slate-800 dark:border-slate-800 dark:text-slate-200">
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {game.roundTag} · Earn Study XP
                </span>
                <span className="inline-flex items-center gap-1 text-blue-600 transition group-hover:translate-x-0.5 dark:text-blue-400">
                  Play <ArrowRight size={14} />
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Achievement Badges — Upgraded with Tiers, Live Progress & Bonus Study XP */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
              <Trophy size={20} />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Achievement Badges · उपलब्धियाँ
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Har badge unlock karne par bonus Study XP aapke account me add hota hai!
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="rounded-xl bg-amber-500/15 px-3 py-1.5 text-amber-700 dark:text-amber-300">
              {unlockedCount}/{ALL_PLAY_BADGES.length} Unlocked
            </span>
            <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {totalUniquePracticed} cards
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ALL_PLAY_BADGES.map((badge) => {
            const prog = getPlayBadgeProgress(badge, playState);
            const tierStyle = BADGE_TIER_STYLE[badge.tier];
            return (
              <div
                key={badge.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  prog.unlocked
                    ? `${tierStyle.unlockedCard} shadow-sm`
                    : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        prog.unlocked
                          ? tierStyle.iconWrap
                          : 'bg-slate-200/80 text-slate-400 dark:bg-slate-700/60 dark:text-slate-500'
                      }`}
                    >
                      {prog.unlocked ? <Award size={18} /> : <Trophy size={16} />}
                    </span>
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                        prog.unlocked
                          ? tierStyle.chip
                          : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      {prog.unlocked ? 'Unlocked ✓' : `+${badge.xpBonus} XP`}
                    </span>
                  </div>

                  <div className="mt-3 text-sm font-extrabold text-slate-900 dark:text-white">
                    {badge.label}
                  </div>
                  <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                    {badge.labelHi}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                    {badge.descriptionHi}
                  </p>
                </div>

                <div className="mt-3.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60">
                  <div className="mb-1 flex items-center justify-between text-[10px] font-bold">
                    <span className="text-slate-500 dark:text-slate-400">
                      {prog.unlocked ? tierStyle.labelHi : `${prog.current} / ${prog.target}`}
                    </span>
                    <span
                      className={
                        prog.unlocked
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      {prog.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/70">
                    <div
                      className={`h-full rounded-full transition-all ${
                        prog.unlocked ? tierStyle.bar : 'bg-blue-500/70'
                      }`}
                      style={{ width: `${prog.pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Collapsible How It Works */}
      <section className="rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setShowHowItWorks((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div className="flex items-center gap-2.5">
            <HelpCircle size={18} className="text-blue-500" />
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                How Smart Play &amp; Learn Works (खेल-खेल में पढ़ाई कैसे काम करती है?)
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Zero-repeat engine · {allCards.length.toLocaleString()}+ flashcards · Synced Study XP
              </div>
            </div>
          </div>
          {showHowItWorks ? (
            <ChevronUp size={18} className="text-slate-400" />
          ) : (
            <ChevronDown size={18} className="text-slate-400" />
          )}
        </button>
        {showHowItWorks && (
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 px-5 pb-5 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300 sm:grid-cols-3">
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
              <div className="font-bold text-slate-900 dark:text-white">1. Zero-Repeat Engine</div>
              <p className="mt-1 leading-relaxed">
                Every new round automatically picks unseen flashcards first until you finish all
                100+ cards in a subject. Hit Fresh Shuffle anytime to restart.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
              <div className="font-bold text-slate-900 dark:text-white">
                2. Adaptive Difficulty &amp; Modes
              </div>
              <p className="mt-1 leading-relaxed">
                Switch between Easy, Normal, and Pro (+50% XP). Try Rapid Fire, True/False Blitz,
                Speed Match, Term Challenge, or Memory Flip with keyboard shortcuts.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
              <div className="font-bold text-slate-900 dark:text-white">
                3. Weak Cards Review
              </div>
              <p className="mt-1 leading-relaxed">
                After every round, review missed answers with Hindi/English explanations and tap
                Practice Weak to master only the cards you got wrong.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

// Tiny clean inline icon helper to keep badge header uncluttered
function StarIcon({ size }: { size: number }) {
  return <Sparkles size={size} />;
}
