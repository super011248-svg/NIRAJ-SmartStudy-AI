export type UserTier = 'guest' | 'free' | 'plus' | 'pro';
export type SignedInTier = 'free' | 'plus' | 'pro';

export type AppFeatureId =
  | 'voice_assistant'
  | 'doubt'
  | 'translator'
  | 'current_affairs'
  | 'voice_explain'
  | 'scan'
  | 'summarizer'
  | 'smart_quiz'
  | 'study_diagram';

export interface FeatureAccessRule {
  id: AppFeatureId;
  label: string;
  route: string;
  minTier: UserTier;
  alwaysFree: boolean;
  description: string;
}

export const FEATURE_ACCESS: Record<AppFeatureId, FeatureAccessRule> = {
  voice_assistant: {
    id: 'voice_assistant',
    label: 'Live AI Assistant',
    route: '/voice-assistant',
    minTier: 'guest',
    alwaysFree: true,
    description: 'Live Talk & Knowledge',
  },
  doubt: {
    id: 'doubt',
    label: 'Ask Doubt',
    route: '/doubt',
    minTier: 'guest',
    alwaysFree: true,
    description: 'AI Chat support',
  },
  translator: {
    id: 'translator',
    label: 'Translation',
    route: '/translator',
    minTier: 'guest',
    alwaysFree: true,
    description: 'Indian & global language support',
  },
  current_affairs: {
    id: 'current_affairs',
    label: 'Current Affairs & GK',
    route: '/current-affairs',
    minTier: 'guest',
    alwaysFree: true,
    description: 'Daily GK, Live News & Leaders DB',
  },
  voice_explain: {
    id: 'voice_explain',
    label: 'Voice Explain',
    route: '/voice-learning',
    minTier: 'guest',
    alwaysFree: false,
    description: 'Type topic or name & listen',
  },
  scan: {
    id: 'scan',
    label: 'Scan',
    route: '/scan',
    minTier: 'guest',
    alwaysFree: false,
    description: 'Solve with photo',
  },
  summarizer: {
    id: 'summarizer',
    label: 'Summarizer',
    route: '/summarize',
    minTier: 'guest',
    alwaysFree: false,
    description: 'Shorten notes',
  },
  smart_quiz: {
    id: 'smart_quiz',
    label: 'Smart Quiz',
    route: '/quiz',
    minTier: 'guest',
    alwaysFree: false,
    description: 'Practice MCQs & Chapters',
  },
  study_diagram: {
    id: 'study_diagram',
    label: 'NIRAJ Study Diagram',
    route: '/diagrams',
    minTier: 'guest',
    alwaysFree: false,
    description: '2D, Handwritten & Realistic 3D Diagrams',
  },
};

export const ALWAYS_FREE_FEATURES: FeatureAccessRule[] = [
  FEATURE_ACCESS.voice_assistant,
  FEATURE_ACCESS.doubt,
  FEATURE_ACCESS.translator,
  FEATURE_ACCESS.current_affairs,
];

export const UPGRADE_ONLY_FEATURES: FeatureAccessRule[] = [
  FEATURE_ACCESS.voice_explain,
  FEATURE_ACCESS.scan,
  FEATURE_ACCESS.summarizer,
  FEATURE_ACCESS.smart_quiz,
];

export interface TierDefinition {
  id: UserTier;
  name: string;
  shortLabel: string;
  dailyLimit: number;
  minXp: number;
  minQuizzes: number;
  minAvgAccuracy: number;
  tagline: string;
  unlockHint: string;
}

export const TIER_CONFIG: Record<UserTier, TierDefinition> = {
  guest: {
    id: 'guest',
    name: 'Guest',
    shortLabel: 'GUEST',
    dailyLimit: 10,
    minXp: 0,
    minQuizzes: 0,
    minAvgAccuracy: 0,
    tagline: 'All study tools available · 10 daily calls',
    unlockHint: 'Sign up with Google to unlock Free Tier (25 calls/day)',
  },
  free: {
    id: 'free',
    name: 'Free',
    shortLabel: 'FREE',
    dailyLimit: 25,
    minXp: 0,
    minQuizzes: 0,
    minAvgAccuracy: 0,
    tagline: 'All study tools available · 25 daily calls + Cloud Sync',
    unlockHint: 'Unlocks automatically on Google Sign Up / Login',
  },
  plus: {
    id: 'plus',
    name: 'Plus',
    shortLabel: 'PLUS',
    dailyLimit: 60,
    minXp: 0,
    minQuizzes: 0,
    minAvgAccuracy: 0,
    tagline: 'Higher daily limit · 60 daily calls + 5 Certificates/Level',
    unlockHint: 'Unlocks with Plus Membership (or Level 10 1-Week Free Weekly Reward)',
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    shortLabel: 'PRO',
    dailyLimit: 150,
    minXp: 0,
    minQuizzes: 0,
    minAvgAccuracy: 0,
    tagline: 'Maximum daily limit · 150 daily calls + 10 Certificates/Level',
    unlockHint: 'Unlocks with Pro Membership (or Level 10 1-Week Free Weekly Reward)',
  },
};

export const SIGNED_IN_TIERS: SignedInTier[] = ['free', 'plus', 'pro'];

export const XP_RULES = {
  GUEST_WELCOME_BONUS: 30,
  GOOGLE_WELCOME_BONUS: 50,
  REVIEW_BONUS: 20,
  PLUS_MEMBERSHIP_BONUS: 200,
  PRO_MEMBERSHIP_BONUS: 500,
  DAILY_STREAK_BONUS: 30,
  PER_CORRECT_ANSWER: 15,
  HIGH_ACCURACY_THRESHOLD: 80,
  HIGH_ACCURACY_BONUS: 25,
  PER_SAVED_NOTE: 20,
  PER_QUESTION_SCAN: 20,
  DAILY_GOAL_COMPLETE_BONUS: 40,
  DAILY_TRIFECTA_BONUS: 60,
  MAX_REWARDED_NOTES_PER_DAY: Number.MAX_SAFE_INTEGER,
  LEVEL_10_MIN_XP: 25000,
  LEVEL_10_REWARD_DAYS: 7,
} as const;

export const PROFILE_LIMITS = {
  MAX_TOTAL_POINTS: Number.MAX_SAFE_INTEGER,
  MAX_QUIZZES_COMPLETED: Number.MAX_SAFE_INTEGER,
  MAX_ACCURACY_SUM: Number.MAX_SAFE_INTEGER,
  MAX_DAILY_USAGE: 5000,
  MAX_DAILY_NOTE_XP_COUNT: Number.MAX_SAFE_INTEGER,
} as const;

export const TIER_ORDER: Record<UserTier, number> = {
  guest: 0,
  free: 1,
  plus: 2,
  pro: 3,
};

export function isAlwaysFreeFeature(featureId?: AppFeatureId): boolean {
  if (!featureId) return false;
  return FEATURE_ACCESS[featureId]?.alwaysFree === true;
}

export function hasTierAccessForFeature(tier: UserTier, featureId: AppFeatureId): boolean {
  const rule = FEATURE_ACCESS[featureId];
  if (!rule || rule.alwaysFree) return true;
  return TIER_ORDER[tier] >= TIER_ORDER[rule.minTier];
}

export function getHigherSignedInTier(a: SignedInTier, b: SignedInTier): SignedInTier {
  return TIER_ORDER[a] >= TIER_ORDER[b] ? a : b;
}

export function getTodayDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTimeUntilMidnightReset(now: Date = new Date()): {
  hours: number;
  minutes: number;
  formatted: string;
} {
  const nextMidnight = new Date(now);
  nextMidnight.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const totalMinutes = Math.ceil(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return {
    hours,
    minutes,
    formatted: `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`,
  };
}

export function computeQuizXp(score: number, accuracy: number): {
  baseXp: number;
  bonusXp: number;
  totalXp: number;
} {
  const safeScore = Math.max(0, Math.floor(score));
  const safeAccuracy = Math.max(0, Math.min(100, Math.round(accuracy)));
  const baseXp = safeScore * XP_RULES.PER_CORRECT_ANSWER;
  const bonusXp =
    safeScore > 0 && safeAccuracy >= XP_RULES.HIGH_ACCURACY_THRESHOLD
      ? XP_RULES.HIGH_ACCURACY_BONUS
      : 0;
  return {
    baseXp,
    bonusXp,
    totalXp: baseXp + bonusXp,
  };
}

export function computeSignedInTier(
  _studyXp: number,
  _quizzesCompleted: number = 0,
  _avgQuizAccuracy: number = 0
): SignedInTier {
  // Study XP unlocks Study Levels, Badges & Certificates only; Plus & Pro require active membership.
  return 'free';
}

export function getNextTier(current: UserTier): TierDefinition | null {
  if (current === 'guest') return TIER_CONFIG.free;
  if (current === 'free') return TIER_CONFIG.plus;
  if (current === 'plus') return TIER_CONFIG.pro;
  return null;
}

export function isValidSignedInTier(value: unknown): value is SignedInTier {
  return value === 'free' || value === 'plus' || value === 'pro';
}

// --- Custom Error for Feature Tier & Daily Limit Enforcement ---

export class UsageLimitExceededError extends Error {
  public readonly tier: UserTier;
  public readonly dailyLimit: number;
  public readonly dailyUsed: number;
  public readonly feature?: string;
  public readonly reason: 'tier_locked' | 'daily_limit';
  public readonly requiredTier?: UserTier;

  constructor(
    tier: UserTier,
    dailyLimit: number,
    dailyUsed: number,
    feature?: string,
    reason: 'tier_locked' | 'daily_limit' = 'daily_limit',
    requiredTier?: UserTier
  ) {
    const label = TIER_CONFIG[tier].name;
    const message =
      tier === 'guest'
        ? `Guest daily limit (${dailyLimit}/${dailyLimit}) reached. Sign in with Google for Free Tier (25/day) or upgrade to Plus/Pro Membership.`
        : `${label} daily limit (${dailyLimit}/${dailyLimit}) reached. Upgrade to Plus or Pro Membership for higher daily limits, or wait for the 12:00 AM reset.`;
    super(message);
    this.name = 'UsageLimitExceededError';
    this.tier = tier;
    this.dailyLimit = dailyLimit;
    this.dailyUsed = dailyUsed;
    this.feature = feature;
    this.reason = reason;
    this.requiredTier = requiredTier;
  }
}

export function isUsageLimitError(err: unknown): err is UsageLimitExceededError {
  return (
    err instanceof UsageLimitExceededError ||
    (typeof err === 'object' &&
      err !== null &&
      (err as { name?: string }).name === 'UsageLimitExceededError')
  );
}

// --- Central AI Gateway Bridge ---

export interface UsageGateBridge {
  checkQuota: (feature?: string, featureId?: AppFeatureId) => {
    allowed: boolean;
    reason?: 'tier_locked' | 'daily_limit';
    requiredTier?: UserTier;
    tier: UserTier;
    dailyLimit: number;
    dailyUsed: number;
  };
  consumeQuota: (feature?: string, featureId?: AppFeatureId) => Promise<void>;
  notifyLimitReached: (feature?: string) => void;
}

let activeUsageGate: UsageGateBridge | null = null;

export function registerUsageGate(bridge: UsageGateBridge | null): void {
  activeUsageGate = bridge;
}

export function assertAiQuotaAvailable(feature?: string, featureId?: AppFeatureId): void {
  if (isAlwaysFreeFeature(featureId)) return;
  if (!activeUsageGate) return;
  const status = activeUsageGate.checkQuota(feature, featureId);
  if (!status.allowed) {
    activeUsageGate.notifyLimitReached(feature);
    throw new UsageLimitExceededError(
      status.tier,
      status.dailyLimit,
      status.dailyUsed,
      feature,
      status.reason || 'daily_limit',
      status.requiredTier
    );
  }
}

export function consumeAiQuotaOnSuccess(feature?: string, featureId?: AppFeatureId): void {
  if (isAlwaysFreeFeature(featureId)) return;
  if (!activeUsageGate) return;
  activeUsageGate.consumeQuota(feature, featureId).catch((err) => {
    console.warn('Could not persist AI usage increment:', err);
  });
}
