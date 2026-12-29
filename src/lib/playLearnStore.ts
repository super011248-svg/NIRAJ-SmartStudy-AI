import type { FlashcardClassLevel } from '../data/flashcardDecks';

const PLAY_STORE_PREFIX = 'niraj_play_learn_v2__';
export const PLAY_LEARN_UPDATED_EVENT = 'niraj-play-learn-updated';

let activePlayScope = 'default';

function getPlayStorageKey(): string {
  return `${PLAY_STORE_PREFIX}${activePlayScope}`;
}

export function setPlayLearnAccountScope(scope: string): void {
  const safe = (scope || 'default').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'default';
  if (activePlayScope === safe) return;
  activePlayScope = safe;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PLAY_LEARN_UPDATED_EVENT));
  }
}

export type PlayGameId =
  | 'speed_match'
  | 'rapid_fire'
  | 'word_puzzle'
  | 'memory_flip'
  | 'true_false';

export type PlayDifficulty = 'easy' | 'normal' | 'pro';

export interface PlayDifficultyConfig {
  id: PlayDifficulty;
  label: string;
  labelHi: string;
  rapidSec: number;
  tfSec: number;
  lives: number;
  xpMultiplier: number;
  scoreMultiplier: number;
}

export const PLAY_DIFFICULTIES: Record<PlayDifficulty, PlayDifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    labelHi: 'आसान',
    rapidSec: 75,
    tfSec: 60,
    lives: 4,
    xpMultiplier: 0.9,
    scoreMultiplier: 1,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    labelHi: 'सामान्य',
    rapidSec: 60,
    tfSec: 45,
    lives: 3,
    xpMultiplier: 1.0,
    scoreMultiplier: 1,
  },
  pro: {
    id: 'pro',
    label: 'Pro',
    labelHi: 'प्रो',
    rapidSec: 45,
    tfSec: 35,
    lives: 2,
    xpMultiplier: 1.5,
    scoreMultiplier: 1.25,
  },
};

export type PlayBadgeTier = 'bronze' | 'silver' | 'gold' | 'diamond';

export interface PlayLearnBadge {
  id: string;
  label: string;
  labelHi: string;
  description: string;
  descriptionHi: string;
  tier: PlayBadgeTier;
  xpBonus: number;
  target: number;
  unlockedAt?: number;
}

export interface PlayLearnState {
  totalXp: number;
  gamesPlayed: number;
  totalCorrect: number;
  bestCombo: number;
  soundEnabled: boolean;
  difficulty: PlayDifficulty;
  highScores: Record<string, number>; // `${gameId}:${classLevel}` -> score
  unlockedBadges: Record<string, number>;
  seenCardIdsByScope: Record<string, string[]>; // scope key -> seen card ids
  lastPlayedDate: string;
  playedTodayCount: number;
  correctTodayCount: number;
  bestComboToday: number;
}

export const ALL_PLAY_BADGES: PlayLearnBadge[] = [
  {
    id: 'first_win',
    label: 'First Spark',
    labelHi: 'पहली जीत',
    description: 'Complete your first Play & Learn round',
    descriptionHi: 'पहला गेम राउंड पूरा करें',
    tier: 'bronze',
    xpBonus: 15,
    target: 1,
  },
  {
    id: 'combo_5',
    label: 'Combo King',
    labelHi: 'कॉम्बो किंग',
    description: 'Hit a 5× streak combo in any game',
    descriptionHi: 'लगातार 5 सही उत्तर दें',
    tier: 'silver',
    xpBonus: 25,
    target: 5,
  },
  {
    id: 'tf_sharp',
    label: 'Fact Checker',
    labelHi: 'तथ्य पारखी',
    description: 'Score 80+ in True / False Blitz',
    descriptionHi: 'सही/गलत ब्लिट्ज़ में 80+ स्कोर',
    tier: 'silver',
    xpBonus: 25,
    target: 80,
  },
  {
    id: 'memory_3star',
    label: 'Memory Ace',
    labelHi: 'स्मृति उस्ताद',
    description: 'Finish 5 rounds with sharp recall',
    descriptionHi: 'कुल 5 गेम राउंड पूरे करें',
    tier: 'silver',
    xpBonus: 30,
    target: 5,
  },
  {
    id: 'deck_explorer',
    label: 'Fresh Mind',
    labelHi: 'जिज्ञासु विद्यार्थी',
    description: 'Practice 50+ unique cards without repeats',
    descriptionHi: '50+ अलग-अलग सवाल हल करें',
    tier: 'gold',
    xpBonus: 35,
    target: 50,
  },
  {
    id: 'xp_100',
    label: 'Rising Scholar',
    labelHi: 'उभरता विद्वान',
    description: 'Earn 100 Study XP in Play & Learn',
    descriptionHi: 'गेम्स से 100 Study XP कमाएँ',
    tier: 'gold',
    xpBonus: 30,
    target: 100,
  },
  {
    id: 'speed_master',
    label: 'Lightning Brain',
    labelHi: 'तेज़ दिमाग',
    description: 'Score 120+ in Rapid Fire Sprint',
    descriptionHi: 'रैपिड फायर में 120+ स्कोर बनाएँ',
    tier: 'gold',
    xpBonus: 40,
    target: 120,
  },
  {
    id: 'xp_500',
    label: 'Arena Champion',
    labelHi: 'एरिना चैंपियन',
    description: 'Earn 500 Study XP in Play & Learn',
    descriptionHi: 'गेम्स से 500 Study XP कमाएँ',
    tier: 'diamond',
    xpBonus: 50,
    target: 500,
  },
];

export function getPlayBadgeProgress(
  badge: PlayLearnBadge,
  state: PlayLearnState
): { current: number; target: number; pct: number; unlocked: boolean } {
  const unlocked = Boolean(state.unlockedBadges[badge.id]);
  let raw = 0;
  if (badge.id === 'first_win' || badge.id === 'memory_3star') {
    raw = state.gamesPlayed;
  } else if (badge.id === 'combo_5') {
    raw = state.bestCombo;
  } else if (badge.id === 'xp_100' || badge.id === 'xp_500') {
    raw = state.totalXp;
  } else if (badge.id === 'speed_master') {
    raw = Math.max(
      0,
      ...Object.entries(state.highScores)
        .filter(([k]) => k.startsWith('rapid_fire:'))
        .map(([, v]) => Number(v) || 0)
    );
  } else if (badge.id === 'tf_sharp') {
    raw = Math.max(
      0,
      ...Object.entries(state.highScores)
        .filter(([k]) => k.startsWith('true_false:'))
        .map(([, v]) => Number(v) || 0)
    );
  } else if (badge.id === 'deck_explorer') {
    raw = getTotalUniqueSeenCount(state);
  }
  const current = unlocked ? badge.target : Math.min(badge.target, Math.max(0, raw));
  const pct = unlocked ? 100 : Math.min(100, Math.round((current / Math.max(1, badge.target)) * 100));
  return { current, target: badge.target, pct, unlocked };
}

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getDefaultPlayState(): PlayLearnState {
  return {
    totalXp: 0,
    gamesPlayed: 0,
    totalCorrect: 0,
    bestCombo: 0,
    soundEnabled: true,
    difficulty: 'normal',
    highScores: {},
    unlockedBadges: {},
    seenCardIdsByScope: {},
    lastPlayedDate: getTodayKey(),
    playedTodayCount: 0,
    correctTodayCount: 0,
    bestComboToday: 0,
  };
}

function isDifficulty(v: unknown): v is PlayDifficulty {
  return v === 'easy' || v === 'normal' || v === 'pro';
}

export function loadPlayLearnState(): PlayLearnState {
  try {
    const raw = localStorage.getItem(getPlayStorageKey());
    if (!raw) return getDefaultPlayState();
    const p = JSON.parse(raw) as Partial<PlayLearnState>;
    const today = getTodayKey();
    const isToday = p.lastPlayedDate === today;
    const rawSeen = p.seenCardIdsByScope;
    const cleanSeen: Record<string, string[]> = {};
    if (rawSeen && typeof rawSeen === 'object') {
      for (const [k, v] of Object.entries(rawSeen)) {
        if (Array.isArray(v)) {
          cleanSeen[k] = v.filter((id): id is string => typeof id === 'string').slice(-2500);
        }
      }
    }
    return {
      totalXp: Math.max(0, Number(p.totalXp) || 0),
      gamesPlayed: Math.max(0, Number(p.gamesPlayed) || 0),
      totalCorrect: Math.max(0, Number(p.totalCorrect) || 0),
      bestCombo: Math.max(0, Number(p.bestCombo) || 0),
      soundEnabled: p.soundEnabled !== false,
      difficulty: isDifficulty(p.difficulty) ? p.difficulty : 'normal',
      highScores: p.highScores && typeof p.highScores === 'object' ? p.highScores : {},
      unlockedBadges: p.unlockedBadges && typeof p.unlockedBadges === 'object' ? p.unlockedBadges : {},
      seenCardIdsByScope: cleanSeen,
      lastPlayedDate: today,
      playedTodayCount: isToday ? Math.max(0, Number(p.playedTodayCount) || 0) : 0,
      correctTodayCount: isToday ? Math.max(0, Number(p.correctTodayCount) || 0) : 0,
      bestComboToday: isToday ? Math.max(0, Number(p.bestComboToday) || 0) : 0,
    };
  } catch {
    return getDefaultPlayState();
  }
}

function savePlayLearnState(state: PlayLearnState): void {
  try {
    localStorage.setItem(getPlayStorageKey(), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PLAY_LEARN_UPDATED_EVENT));
  }
}

/** Fisher-Yates unbiased shuffle */
export function shuffleList<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Smart zero-repeat card selector:
 * Always picks unseen cards first (shuffled). Only wraps around to seen cards
 * when the unseen pool has fewer than `count` items remaining.
 */
export function pickUnseenCards<T extends { id: string }>(
  pool: T[],
  count: number,
  seenIds: string[]
): T[] {
  if (pool.length === 0 || count <= 0) return [];
  const seenSet = new Set(seenIds);
  const unseen = shuffleList(pool.filter((item) => !seenSet.has(item.id)));
  if (unseen.length >= count) {
    return unseen.slice(0, count);
  }
  const seen = shuffleList(pool.filter((item) => seenSet.has(item.id)));
  return [...unseen, ...seen].slice(0, Math.min(count, pool.length));
}

export function getTotalUniqueSeenCount(state: PlayLearnState): number {
  const unique = new Set<string>();
  for (const ids of Object.values(state.seenCardIdsByScope)) {
    for (const id of ids) unique.add(id);
  }
  return unique.size;
}

export function markCardsSeen(scopeKey: string, cardIds: string[]): PlayLearnState {
  const s = loadPlayLearnState();
  if (cardIds.length === 0) return s;
  const existing = s.seenCardIdsByScope[scopeKey] || [];
  const set = new Set(existing);
  let changed = false;
  for (const id of cardIds) {
    if (id && !set.has(id)) {
      set.add(id);
      changed = true;
    }
  }
  if (!changed) return s;
  s.seenCardIdsByScope[scopeKey] = Array.from(set).slice(-2500);

  if (getTotalUniqueSeenCount(s) >= 50 && !s.unlockedBadges.deck_explorer) {
    s.unlockedBadges.deck_explorer = Date.now();
  }
  savePlayLearnState(s);
  return s;
}

export function resetSeenCards(scopeKey: string): PlayLearnState {
  const s = loadPlayLearnState();
  if (scopeKey === 'ALL') {
    s.seenCardIdsByScope = {};
  } else {
    delete s.seenCardIdsByScope[scopeKey];
  }
  savePlayLearnState(s);
  return s;
}

export function setPlayDifficulty(difficulty: PlayDifficulty): PlayLearnState {
  const s = loadPlayLearnState();
  if (s.difficulty === difficulty) return s;
  s.difficulty = difficulty;
  savePlayLearnState(s);
  return s;
}

export function getLevelInfo(totalXp: number): {
  level: number;
  title: string;
  progressPct: number;
  nextThreshold: number;
} {
  const tiers = [
    { min: 0, title: 'Explorer' },
    { min: 100, title: 'Learner' },
    { min: 250, title: 'Scholar' },
    { min: 500, title: 'Champion' },
    { min: 1000, title: 'Mastermind' },
  ];
  let idx = 0;
  for (let i = tiers.length - 1; i >= 0; i--) {
    if (totalXp >= tiers[i].min) {
      idx = i;
      break;
    }
  }
  const current = tiers[idx];
  const next = tiers[idx + 1];
  if (!next) {
    return { level: idx + 1, title: current.title, progressPct: 100, nextThreshold: current.min };
  }
  const span = Math.max(1, next.min - current.min);
  const pct = Math.min(100, Math.round(((totalXp - current.min) / span) * 100));
  return { level: idx + 1, title: current.title, progressPct: pct, nextThreshold: next.min };
}

export function togglePlaySound(): PlayLearnState {
  const s = loadPlayLearnState();
  s.soundEnabled = !s.soundEnabled;
  savePlayLearnState(s);
  return s;
}

export function recordPlayGameResult(params: {
  gameId: PlayGameId;
  classLevel: FlashcardClassLevel;
  score: number;
  correctCount: number;
  maxCombo: number;
  xpEarned: number;
  seenScopeKey?: string;
  seenCardIds?: string[];
}): { state: PlayLearnState; newBadges: string[]; isNewBest: boolean } {
  const s = loadPlayLearnState();
  const key = `${params.gameId}:${params.classLevel}`;
  const prevBest = s.highScores[key] || 0;
  const isNewBest = params.score > prevBest;
  if (isNewBest) {
    s.highScores[key] = params.score;
  }

  s.totalXp += Math.max(0, Math.round(params.xpEarned));
  s.gamesPlayed += 1;
  s.totalCorrect += Math.max(0, params.correctCount);
  s.bestCombo = Math.max(s.bestCombo, params.maxCombo);
  s.lastPlayedDate = getTodayKey();
  s.playedTodayCount += 1;
  s.correctTodayCount += Math.max(0, params.correctCount);
  s.bestComboToday = Math.max(s.bestComboToday, params.maxCombo);

  if (params.seenScopeKey && params.seenCardIds && params.seenCardIds.length > 0) {
    const existing = new Set(s.seenCardIdsByScope[params.seenScopeKey] || []);
    for (const id of params.seenCardIds) {
      if (id) existing.add(id);
    }
    s.seenCardIdsByScope[params.seenScopeKey] = Array.from(existing).slice(-2500);
  }

  const newBadges: string[] = [];
  const unlock = (id: string) => {
    if (!s.unlockedBadges[id]) {
      s.unlockedBadges[id] = Date.now();
      newBadges.push(id);
    }
  };

  if (s.gamesPlayed >= 1) unlock('first_win');
  if (s.bestCombo >= 5) unlock('combo_5');
  if (s.totalXp >= 100) unlock('xp_100');
  if (s.totalXp >= 500) unlock('xp_500');
  if (params.gameId === 'rapid_fire' && params.score >= 120) unlock('speed_master');
  if (params.gameId === 'true_false' && params.score >= 80) unlock('tf_sharp');
  if (s.gamesPlayed >= 5) unlock('memory_3star');
  if (getTotalUniqueSeenCount(s) >= 50) unlock('deck_explorer');

  savePlayLearnState(s);
  return { state: s, newBadges, isNewBest };
}

// ---------- Offline Web Audio Synthesized Sound Effects ----------
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  freq: number,
  durationMs: number,
  type: OscillatorType = 'sine',
  gainVal = 0.08,
  delayMs = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationMs / 1000 + 0.02);
  } catch {
    // ignore audio errors
  }
}

export function playSfx(
  kind: 'tap' | 'correct' | 'wrong' | 'combo' | 'win',
  enabled = true
): void {
  if (!enabled) return;
  if (kind === 'tap') {
    playTone(520, 60, 'sine', 0.045);
  } else if (kind === 'correct') {
    playTone(587.33, 120, 'triangle', 0.08, 0);
    playTone(880, 180, 'triangle', 0.08, 70);
  } else if (kind === 'combo') {
    playTone(523.25, 90, 'triangle', 0.08, 0);
    playTone(659.25, 90, 'triangle', 0.08, 55);
    playTone(1046.5, 210, 'triangle', 0.09, 110);
  } else if (kind === 'wrong') {
    playTone(210, 140, 'sawtooth', 0.045, 0);
    playTone(165, 190, 'sawtooth', 0.045, 90);
  } else if (kind === 'win') {
    playTone(523.25, 120, 'triangle', 0.08, 0);
    playTone(659.25, 120, 'triangle', 0.08, 90);
    playTone(783.99, 120, 'triangle', 0.08, 180);
    playTone(1046.5, 320, 'triangle', 0.095, 270);
  }
}
