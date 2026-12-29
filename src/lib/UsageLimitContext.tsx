import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, clampString } from '../firebase';
import { useAuth } from './AuthContext';
import { useMembership } from './MembershipContext';
import { isVerifiedOwnerUser } from './ownerConfig';
import { syncUserToLeaderboard } from './leaderboardService';
import {
  UsageTimeSummary,
  getUsageTimeSummary,
  recordActiveSeconds,
  setClientAccountBlocked,
} from './activityTracker';
import {
  fetchAndCacheDeviceGeo,
  getDeviceInfoSnapshot,
  hydratePersistentDeviceIdentity,
} from './deviceIdentity';
import {
  captureFirstTouchTrafficSource,
  getTrafficSourceSnapshot,
  isLikelyBotUserAgent,
} from './trafficSource';
import { syncOfflineBrainFromServer } from './offlineBrain';
import { setFlashcardsAccountScope } from './flashcardsStore';
import { setPlayLearnAccountScope } from './playLearnStore';
import {
  TIER_CONFIG,
  TIER_ORDER,
  XP_RULES,
  PROFILE_LIMITS,
  FEATURE_ACCESS,
  AppFeatureId,
  UserTier,
  SignedInTier,
  TierDefinition,
  computeQuizXp,
  computeSignedInTier,
  getHigherSignedInTier,
  getNextTier,
  getTimeUntilMidnightReset,
  getTodayDateKey,
  hasTierAccessForFeature,
  isAlwaysFreeFeature,
  isValidSignedInTier,
  registerUsageGate,
} from './levelLimits';
import { getGuestNotes, getGuestQuizResults, getCurrentLocalStreak } from './studyUtils';
import { getStudyBadgeProgress, StudyBadgeLevel } from './studyBadges';
import {
  GuestIdentity,
  GUEST_IDENTITY_EVENT,
  claimAndSaveGuestUsername,
  ensureGuestUsernameClaimed,
  generateAvailableGuestUsername,
  getOrCreateGuestIdentity,
  removeGuestAvatarPhoto,
  uploadAndSaveGuestPhoto,
} from './guestIdentity';

const GUEST_USAGE_STORAGE_KEY = 'niraj_guest_usage_v1';
const GUEST_CLOUD_SYNCED_KEY = 'niraj_guest_cloud_created_v1';
const XP_HISTORY_STORAGE_PREFIX = 'niraj_xp_history_v1_';
const MAX_XP_HISTORY_ENTRIES = 100;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export type XpHistorySource =
  | 'daily_streak'
  | 'quiz'
  | 'play_learn'
  | 'note'
  | 'scan'
  | 'daily_goal'
  | 'achievement'
  | 'guest_welcome'
  | 'google_welcome'
  | 'plus_bonus'
  | 'pro_bonus'
  | 'app_review'
  | 'other';

export interface XpHistoryEntry {
  id: string;
  amount: number;
  source: XpHistorySource;
  title: string;
  detail: string;
  dateKey: string;
  timestamp: string;
}

interface StoredUsageProfile {
  storedLevel: SignedInTier;
  studyXp: number;
  quizzesCompleted: number;
  quizAccuracySum: number;
  dailyUsageDate: string;
  dailyUsageCount: number;
  dailyNoteXpDate: string;
  dailyNoteXpCount: number;
  streakXpDate: string;
  joinedAt?: string;
  guestWelcomeBonusClaimed?: boolean;
  googleWelcomeBonusClaimed?: boolean;
  plusXpBonusClaimed?: boolean;
  proXpBonusClaimed?: boolean;
  level10WeeklyRewardClaimed?: boolean;
  reviewXpBonusClaimed?: boolean;
}

export interface LevelUpEvent {
  from: UserTier;
  to: SignedInTier;
  newLimit: number;
  reason: string;
}

export interface XpGainToast {
  id: number;
  amount: number;
  label: string;
}

export interface BadgeUnlockEvent {
  badge: StudyBadgeLevel;
  studyXp: number;
}

export interface UsageLimitContextValue {
  ready: boolean;
  isGuest: boolean;
  isBlocked: boolean;
  blockedReason: string;
  usageTime: UsageTimeSummary;
  guestId: string;
  guestUsername: string;
  guestPhotoURL: string | null;
  updateGuestUsername: (nextName: string) => Promise<{
    ok: boolean;
    username?: string;
    reason?: 'invalid' | 'taken' | 'error';
    message?: string;
    suggestions?: string[];
  }>;
  updateGuestPhoto: (file: File) => Promise<{
    ok: boolean;
    photoURL?: string;
    error?: string;
  }>;
  removeGuestPhoto: () => Promise<void>;
  generateUniqueGuestUsername: (baseHint?: string) => Promise<string>;
  tier: UserTier;
  tierInfo: TierDefinition;
  nextTier: TierDefinition | null;
  studyXp: number;
  currentBadge: StudyBadgeLevel;
  nextBadge: StudyBadgeLevel | null;
  xpToNextBadge: number;
  badgeProgressPercent: number;
  quizzesCompleted: number;
  avgQuizAccuracy: number;
  dailyLimit: number;
  dailyUsed: number;
  dailyRemaining: number;
  usagePercent: number;
  resetCountdown: string;
  limitModalOpen: boolean;
  limitModalFeature: string | null;
  openLimitModal: (feature?: string) => void;
  closeLimitModal: () => void;
  badgesModalOpen: boolean;
  openBadgesModal: () => void;
  closeBadgesModal: () => void;
  levelUpEvent: LevelUpEvent | null;
  dismissLevelUp: () => void;
  badgeUnlockEvent: BadgeUnlockEvent | null;
  dismissBadgeUnlock: () => void;
  xpToast: XpGainToast | null;
  hasFeatureAccess: (featureId: AppFeatureId) => boolean;
  upgradeToTier: (targetTier: 'plus' | 'pro') => Promise<boolean>;
  awardQuizCompletion: (
    score: number,
    total: number,
    accuracy: number,
    options?: { isRetryWrong?: boolean }
  ) => Promise<{ earnedXp: number; bonusXp: number; leveledUpTo: SignedInTier | null }>;
  awardNoteSaved: () => Promise<{ earnedXp: number; cappedToday: boolean }>;
  awardPlayLearnXp: (params: {
    gameTitle: string;
    score: number;
    correctCount: number;
    totalCount: number;
    maxCombo: number;
    earnedXp: number;
  }) => Promise<{ earnedXp: number }>;
  awardQuestionScan: (subjectLabel?: string) => Promise<{ earnedXp: number }>;
  awardGamificationBonus: (params: {
    source: 'daily_goal' | 'achievement';
    title: string;
    detail: string;
    earnedXp: number;
    toastLabel?: string;
  }) => Promise<{ earnedXp: number }>;
  awardDailyStreakBonus: () => Promise<number>;
  awardAppReviewBonus: () => Promise<{ awarded: boolean; earnedXp: number }>;
  reviewXpBonusClaimed: boolean;
  level10WeeklyRewardClaimed: boolean;
  xpHistory: XpHistoryEntry[];
  todayEarnedXp: number;
  dailyStreakXpClaimedToday: boolean;
}

const DEFAULT_STORED_STATE = (): StoredUsageProfile => {
  const today = getTodayDateKey();
  return {
    storedLevel: 'free',
    studyXp: 0,
    quizzesCompleted: 0,
    quizAccuracySum: 0,
    dailyUsageDate: today,
    dailyUsageCount: 0,
    dailyNoteXpDate: today,
    dailyNoteXpCount: 0,
    streakXpDate: '',
  };
};

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.floor(val)));
}

function readGuestProfile(): StoredUsageProfile {
  const fallback = DEFAULT_STORED_STATE();
  try {
    const raw = localStorage.getItem(GUEST_USAGE_STORAGE_KEY);
    if (!raw) {
      // Seed XP from any existing guest quizzes/notes
      const notes = getGuestNotes();
      const quizzes = getGuestQuizResults();
      const quizXp = quizzes.reduce(
        (sum, q) => sum + computeQuizXp(q.score || 0, q.accuracy || 0).totalXp,
        0
      );
      const accuracySum = quizzes.reduce((sum, q) => sum + (Number(q.accuracy) || 0), 0);
      return {
        ...fallback,
        studyXp: clampInt(notes.length * XP_RULES.PER_SAVED_NOTE + quizXp, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
        quizzesCompleted: clampInt(quizzes.length, 0, PROFILE_LIMITS.MAX_QUIZZES_COMPLETED),
        quizAccuracySum: Math.min(PROFILE_LIMITS.MAX_ACCURACY_SUM, Math.max(0, Math.round(accuracySum))),
      };
    }
    const parsed = JSON.parse(raw);
    const today = getTodayDateKey();
    const sameUsageDay = parsed?.dailyUsageDate === today;
    const sameNoteDay = parsed?.dailyNoteXpDate === today;
    return {
      storedLevel: isValidSignedInTier(parsed?.storedLevel) ? parsed.storedLevel : 'free',
      studyXp: clampInt(Number(parsed?.studyXp) || 0, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
      quizzesCompleted: clampInt(Number(parsed?.quizzesCompleted) || 0, 0, PROFILE_LIMITS.MAX_QUIZZES_COMPLETED),
      quizAccuracySum: Math.min(PROFILE_LIMITS.MAX_ACCURACY_SUM, Math.max(0, Number(parsed?.quizAccuracySum) || 0)),
      dailyUsageDate: today,
      dailyUsageCount: sameUsageDay
        ? clampInt(Number(parsed?.dailyUsageCount) || 0, 0, PROFILE_LIMITS.MAX_DAILY_USAGE)
        : 0,
      dailyNoteXpDate: today,
      dailyNoteXpCount: sameNoteDay
        ? clampInt(Number(parsed?.dailyNoteXpCount) || 0, 0, PROFILE_LIMITS.MAX_DAILY_NOTE_XP_COUNT)
        : 0,
      streakXpDate: typeof parsed?.streakXpDate === 'string' ? parsed.streakXpDate : '',
      guestWelcomeBonusClaimed: Boolean(parsed?.guestWelcomeBonusClaimed),
      reviewXpBonusClaimed: Boolean(parsed?.reviewXpBonusClaimed),
    };
  } catch {
    return fallback;
  }
}

function writeGuestProfile(profile: StoredUsageProfile, allowLower = false): void {
  try {
    let existingXp = 0;
    const raw = localStorage.getItem(GUEST_USAGE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      existingXp = Math.max(0, Math.floor(Number(parsed?.studyXp) || 0));
    }
    const nextXp = Math.max(0, Math.floor(profile.studyXp || 0));
    const safeProfile: StoredUsageProfile = {
      ...profile,
      studyXp: allowLower ? nextXp : Math.max(existingXp, nextXp),
    };
    localStorage.setItem(GUEST_USAGE_STORAGE_KEY, JSON.stringify(safeProfile));
  } catch {
    // Ignore storage quota errors
  }
}

const LEAKED_OWNER_FLOOR_XP = 25050;

function sanitizeLeakedGuestProfile(guest: StoredUsageProfile): { profile: StoredUsageProfile; healed: boolean } {
  // Detect accidental cross-account leak from Founder/Owner floor (25,050 XP) onto a Guest account
  if (guest.studyXp >= LEAKED_OWNER_FLOOR_XP && guest.quizzesCompleted < 25) {
    const restoredXp = Math.max(0, guest.studyXp - LEAKED_OWNER_FLOOR_XP);
    const healedProfile: StoredUsageProfile = {
      ...guest,
      studyXp: restoredXp,
    };
    writeGuestProfile(healedProfile, true);
    return { profile: healedProfile, healed: true };
  }
  return { profile: guest, healed: false };
}

interface SignedInXpVault {
  studyXp: number;
  quizzesCompleted: number;
  quizAccuracySum: number;
  dailyNoteXpDate: string;
  dailyNoteXpCount: number;
  streakXpDate: string;
  googleWelcomeBonusClaimed: boolean;
  plusXpBonusClaimed: boolean;
  proXpBonusClaimed: boolean;
  level10WeeklyRewardClaimed: boolean;
  reviewXpBonusClaimed: boolean;
}

const USER_XP_VAULT_PREFIX = 'niraj_user_xp_vault_v1_';
const LAST_SIGNED_IN_UID_KEY = 'niraj_last_signed_in_uid_v1';

function readInitialHydratedProfile(): StoredUsageProfile {
  // Always start strictly from the isolated guest profile so a signed-in Founder/User XP
  // can NEVER leak into a Guest account before Firebase Auth finishes resolving.
  // Signed-in users still hydrate instantaneously from their per-UID vault inside load().
  const { profile } = sanitizeLeakedGuestProfile(readGuestProfile());
  return profile;
}

function readUserXpVault(uid: string): SignedInXpVault | null {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(`${USER_XP_VAULT_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      studyXp: Math.max(0, Math.floor(Number(parsed?.studyXp) || 0)),
      quizzesCompleted: Math.max(0, Math.floor(Number(parsed?.quizzesCompleted) || 0)),
      quizAccuracySum: Math.max(0, Math.round(Number(parsed?.quizAccuracySum) || 0)),
      dailyNoteXpDate: typeof parsed?.dailyNoteXpDate === 'string' ? parsed.dailyNoteXpDate : '',
      dailyNoteXpCount: Math.max(0, Math.floor(Number(parsed?.dailyNoteXpCount) || 0)),
      streakXpDate: typeof parsed?.streakXpDate === 'string' ? parsed.streakXpDate : '',
      googleWelcomeBonusClaimed: Boolean(parsed?.googleWelcomeBonusClaimed),
      plusXpBonusClaimed: Boolean(parsed?.plusXpBonusClaimed),
      proXpBonusClaimed: Boolean(parsed?.proXpBonusClaimed),
      level10WeeklyRewardClaimed: Boolean(parsed?.level10WeeklyRewardClaimed),
      reviewXpBonusClaimed: Boolean(parsed?.reviewXpBonusClaimed),
    };
  } catch {
    return null;
  }
}

function writeUserXpVault(uid: string, profile: StoredUsageProfile): void {
  if (!uid) return;
  try {
    const prev = readUserXpVault(uid);
    const today = getTodayDateKey();
    const prevSameNoteDay = prev?.dailyNoteXpDate === today;
    const nextSameNoteDay = profile.dailyNoteXpDate === today;
    const merged: SignedInXpVault = {
      studyXp: Math.max(prev?.studyXp ?? 0, Math.max(0, Math.floor(profile.studyXp || 0))),
      quizzesCompleted: Math.max(
        prev?.quizzesCompleted ?? 0,
        Math.max(0, Math.floor(profile.quizzesCompleted || 0))
      ),
      quizAccuracySum: Math.max(
        prev?.quizAccuracySum ?? 0,
        Math.max(0, Math.round(profile.quizAccuracySum || 0))
      ),
      dailyNoteXpDate: today,
      dailyNoteXpCount: Math.max(
        prevSameNoteDay ? prev?.dailyNoteXpCount ?? 0 : 0,
        nextSameNoteDay ? Math.max(0, Math.floor(profile.dailyNoteXpCount || 0)) : 0
      ),
      streakXpDate:
        profile.streakXpDate === today || prev?.streakXpDate === today
          ? today
          : profile.streakXpDate || prev?.streakXpDate || '',
      googleWelcomeBonusClaimed: Boolean(
        prev?.googleWelcomeBonusClaimed || profile.googleWelcomeBonusClaimed
      ),
      plusXpBonusClaimed: Boolean(prev?.plusXpBonusClaimed || profile.plusXpBonusClaimed),
      proXpBonusClaimed: Boolean(prev?.proXpBonusClaimed || profile.proXpBonusClaimed),
      level10WeeklyRewardClaimed: Boolean(
        prev?.level10WeeklyRewardClaimed || profile.level10WeeklyRewardClaimed
      ),
      reviewXpBonusClaimed: Boolean(prev?.reviewXpBonusClaimed || profile.reviewXpBonusClaimed),
    };
    localStorage.setItem(`${USER_XP_VAULT_PREFIX}${uid}`, JSON.stringify(merged));
    localStorage.setItem(LAST_SIGNED_IN_UID_KEY, uid);
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeForToday(profile: StoredUsageProfile): StoredUsageProfile {
  const today = getTodayDateKey();
  if (profile.dailyUsageDate === today && profile.dailyNoteXpDate === today) {
    return profile;
  }
  return {
    ...profile,
    dailyUsageDate: today,
    dailyUsageCount: profile.dailyUsageDate === today ? profile.dailyUsageCount : 0,
    dailyNoteXpDate: today,
    dailyNoteXpCount: profile.dailyNoteXpDate === today ? profile.dailyNoteXpCount : 0,
  };
}

function readXpHistory(accountKey: string): XpHistoryEntry[] {
  if (!accountKey) return [];
  try {
    const raw = localStorage.getItem(`${XP_HISTORY_STORAGE_PREFIX}${accountKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          typeof item.amount === 'number' &&
          item.amount > 0 &&
          typeof item.title === 'string'
      )
      .slice(0, MAX_XP_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

function writeXpHistory(accountKey: string, entries: XpHistoryEntry[]): void {
  if (!accountKey) return;
  try {
    localStorage.setItem(
      `${XP_HISTORY_STORAGE_PREFIX}${accountKey}`,
      JSON.stringify(entries.slice(0, MAX_XP_HISTORY_ENTRIES))
    );
  } catch {
    // Ignore storage quota errors
  }
}

function buildInitialXpHistorySeed(
  profile: StoredUsageProfile,
  isSignedIn: boolean,
  accountKey: string
): XpHistoryEntry[] {
  const seeded: XpHistoryEntry[] = [];
  const baseTs = profile.joinedAt && Number.isFinite(Date.parse(profile.joinedAt))
    ? profile.joinedAt
    : new Date().toISOString();
  const baseDateKey = baseTs.slice(0, 10);
  const today = getTodayDateKey();

  if (profile.streakXpDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.streakXpDate)) {
    const liveStreak = getCurrentLocalStreak(isSignedIn ? accountKey : 'guest');
    seeded.push({
      id: `seed-streak-${profile.streakXpDate}`,
      amount: XP_RULES.DAILY_STREAK_BONUS,
      source: 'daily_streak',
      title: 'Daily Study Streak Bonus',
      detail:
        liveStreak > 1
          ? `Day ${liveStreak} active study streak reward`
          : 'Daily login & active study streak reward',
      dateKey: profile.streakXpDate,
      timestamp:
        profile.streakXpDate === today
          ? new Date().toISOString()
          : `${profile.streakXpDate}T12:00:00.000Z`,
    });
  }

  if (profile.proXpBonusClaimed) {
    seeded.push({
      id: 'seed-pro-bonus',
      amount: XP_RULES.PRO_MEMBERSHIP_BONUS,
      source: 'pro_bonus',
      title: 'Pro Membership Activation Bonus',
      detail: 'One-time Pro Plan activation XP reward',
      dateKey: baseDateKey,
      timestamp: baseTs,
    });
  }
  if (profile.plusXpBonusClaimed) {
    seeded.push({
      id: 'seed-plus-bonus',
      amount: XP_RULES.PLUS_MEMBERSHIP_BONUS,
      source: 'plus_bonus',
      title: 'Plus Membership Activation Bonus',
      detail: 'One-time Plus Plan activation XP reward',
      dateKey: baseDateKey,
      timestamp: baseTs,
    });
  }
  if (profile.reviewXpBonusClaimed) {
    seeded.push({
      id: 'seed-review-bonus',
      amount: XP_RULES.REVIEW_BONUS,
      source: 'app_review',
      title: 'App Review Bonus',
      detail: 'One-time reward for rating & reviewing NIRAJ SmartStudy AI',
      dateKey: baseDateKey,
      timestamp: baseTs,
    });
  }
  if (isSignedIn && profile.googleWelcomeBonusClaimed) {
    seeded.push({
      id: 'seed-google-welcome',
      amount: XP_RULES.GOOGLE_WELCOME_BONUS,
      source: 'google_welcome',
      title: 'Google Sign-In Welcome Bonus',
      detail: 'One-time bonus for signing in with Google',
      dateKey: baseDateKey,
      timestamp: baseTs,
    });
  }
  if (!isSignedIn && profile.guestWelcomeBonusClaimed) {
    seeded.push({
      id: 'seed-guest-welcome',
      amount: XP_RULES.GUEST_WELCOME_BONUS,
      source: 'guest_welcome',
      title: 'Guest Account Welcome Bonus',
      detail: 'One-time welcome XP for exploring NIRAJ SmartStudy AI',
      dateKey: baseDateKey,
      timestamp: baseTs,
    });
  }

  if (!isSignedIn) {
    const guestQuizzes = getGuestQuizResults().slice(0, 15);
    guestQuizzes.forEach((q, idx) => {
      const { bonusXp, totalXp } = computeQuizXp(q.score || 0, q.accuracy || 0);
      if (totalXp <= 0) return;
      const ts =
        typeof q.timestamp === 'string' && Number.isFinite(Date.parse(q.timestamp))
          ? q.timestamp
          : new Date().toISOString();
      seeded.push({
        id: `seed-quiz-${q.id || idx}`,
        amount: totalXp,
        source: 'quiz',
        title: bonusXp > 0 ? 'Smart Quiz + High Accuracy Bonus' : 'Smart Quiz Completed',
        detail: `${q.subject || 'General'} · ${q.score}/${q.total} correct (${q.accuracy || 0}%)`,
        dateKey: ts.slice(0, 10),
        timestamp: ts,
      });
    });

    const guestNotes = getGuestNotes().slice(0, 15);
    guestNotes.forEach((n, idx) => {
      const ts =
        typeof n.createdAt === 'string' && Number.isFinite(Date.parse(n.createdAt))
          ? n.createdAt
          : new Date().toISOString();
      seeded.push({
        id: `seed-note-${n.id || idx}`,
        amount: XP_RULES.PER_SAVED_NOTE,
        source: 'note',
        title: 'Study Note Saved',
        detail: n.title ? `${n.title.slice(0, 56)}` : 'Saved study note',
        dateKey: ts.slice(0, 10),
        timestamp: ts,
      });
    });
  }

  return seeded
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, MAX_XP_HISTORY_ENTRIES);
}

const UsageLimitContext = createContext<UsageLimitContextValue | null>(null);

export const UsageLimitProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady, displayName: googleDisplayName, photoURL: googlePhotoURL } = useAuth();
  const { activePlan, subscription, ready: membershipReady } = useMembership();
  const uid = user?.uid ?? null;
  const activePlanRef = useRef(activePlan);
  useEffect(() => {
    activePlanRef.current = activePlan;
  }, [activePlan]);

  const [ready, setReady] = useState(false);
  const [guestIdentity, setGuestIdentity] = useState<GuestIdentity>(() => getOrCreateGuestIdentity());

  useEffect(() => {
    const scope = uid ? `user_${uid}` : `guest_${guestIdentity.id}`;
    setFlashcardsAccountScope(scope);
    setPlayLearnAccountScope(scope);
  }, [uid, guestIdentity.id]);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockedReason, setBlockedReason] = useState('');
  const [usageTime, setUsageTime] = useState<UsageTimeSummary>(() =>
    getUsageTimeSummary(uid || getOrCreateGuestIdentity().id)
  );
  const [profile, setProfile] = useState<StoredUsageProfile>(() => readInitialHydratedProfile());
  const [limitModalOpen, setLimitModalOpen] = useState(false);
  const [limitModalFeature, setLimitModalFeature] = useState<string | null>(null);
  const [badgesModalOpen, setBadgesModalOpen] = useState(false);
  const [levelUpEvent, setLevelUpEvent] = useState<LevelUpEvent | null>(null);
  const [badgeUnlockEvent, setBadgeUnlockEvent] = useState<BadgeUnlockEvent | null>(null);
  const [xpToast, setXpToast] = useState<XpGainToast | null>(null);
  const [xpHistory, setXpHistory] = useState<XpHistoryEntry[]>(() =>
    readXpHistory(uid || getOrCreateGuestIdentity().id)
  );
  const [resetCountdown, setResetCountdown] = useState(() => getTimeUntilMidnightReset().formatted);

  const profileRef = useRef<StoredUsageProfile>(profile);
  const userRef = useRef(user);
  const guestIdentityRef = useRef<GuestIdentity>(guestIdentity);
  const guestClaimAttemptedRef = useRef<boolean>(false);
  const cloudDocExistsRef = useRef<boolean | null>(null);
  const cloudDocHasJoinedAtRef = useRef<boolean>(false);
  const lastGuestCloudSignatureRef = useRef<string>('');
  const lastLeaderboardSignatureRef = useRef<string>('');
  const pageMountMsRef = useRef<number>(Date.now());
  const hasUserInteractedRef = useRef<boolean>(false);
  const [guestEngagementUnlocked, setGuestEngagementUnlocked] = useState<boolean>(false);
  const level10ClaimInFlightRef = useRef<boolean>(false);
  const bonusClaimInFlightRef = useRef<boolean>(false);
  const streakClaimInFlightRef = useRef<boolean>(false);
  const xpToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const xpToastSeqRef = useRef(0);
  const levelUpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Capture first-touch traffic attribution once on landing & detect real human interaction
  useEffect(() => {
    captureFirstTouchTrafficSource();
    const markInteracted = () => {
      hasUserInteractedRef.current = true;
      if (Date.now() - pageMountMsRef.current >= 12_000) {
        setGuestEngagementUnlocked(true);
      }
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, markInteracted, { passive: true, once: true }));
    const unlockTimer = setTimeout(() => {
      if (hasUserInteractedRef.current) {
        setGuestEngagementUnlocked(true);
      }
    }, 12_500);
    return () => {
      clearTimeout(unlockTimer);
      events.forEach((ev) => window.removeEventListener(ev, markInteracted));
    };
  }, []);

  const getActiveAccountKey = useCallback(
    () => userRef.current?.uid || guestIdentityRef.current.id,
    []
  );

  const recordXpHistoryEntry = useCallback(
    (entry: Omit<XpHistoryEntry, 'id' | 'dateKey' | 'timestamp'> & { dateKey?: string; timestamp?: string }) => {
      if (!entry.amount || entry.amount <= 0) return;
      const accountKey = getActiveAccountKey();
      const nowIso = entry.timestamp || new Date().toISOString();
      const dateKey = entry.dateKey || getTodayDateKey();
      const newItem: XpHistoryEntry = {
        id: `xp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        amount: Math.round(entry.amount),
        source: entry.source,
        title: entry.title,
        detail: entry.detail,
        dateKey,
        timestamp: nowIso,
      };
      setXpHistory((prev) => {
        // Avoid duplicating daily_streak for the same calendar day
        const filtered =
          newItem.source === 'daily_streak'
            ? prev.filter((item) => !(item.source === 'daily_streak' && item.dateKey === dateKey))
            : prev;
        const next = [newItem, ...filtered].slice(0, MAX_XP_HISTORY_ENTRIES);
        writeXpHistory(accountKey, next);
        return next;
      });
    },
    [getActiveAccountKey]
  );

  useEffect(() => {
    guestIdentityRef.current = guestIdentity;
  }, [guestIdentity]);

  useEffect(() => {
    const onGuestIdentityUpdated = (e: Event) => {
      const detail = (e as CustomEvent<GuestIdentity>)?.detail;
      if (detail?.id && detail?.username) {
        setGuestIdentity(detail);
      }
    };
    window.addEventListener(GUEST_IDENTITY_EVENT, onGuestIdentityUpdated);
    return () => window.removeEventListener(GUEST_IDENTITY_EVENT, onGuestIdentityUpdated);
  }, []);

  // Ensure every guest's auto-generated username is globally claimed in Firestore once per session
  useEffect(() => {
    if (!authReady || uid || guestClaimAttemptedRef.current) return;
    guestClaimAttemptedRef.current = true;
    ensureGuestUsernameClaimed(guestIdentityRef.current)
      .then((claimed) => {
        if (claimed.username !== guestIdentityRef.current.username) {
          guestIdentityRef.current = claimed;
          setGuestIdentity(claimed);
        }
      })
      .catch(() => {
        // Non-blocking background reservation
      });
  }, [authReady, uid]);

  const updateGuestUsername = useCallback(async (nextName: string) => {
    const result = await claimAndSaveGuestUsername(nextName, guestIdentityRef.current);
    if (result.ok && result.identity) {
      guestIdentityRef.current = result.identity;
      setGuestIdentity(result.identity);
      // Force immediate re-sync to Firestore & Admin Panel
      lastGuestCloudSignatureRef.current = '';
      return { ok: true, username: result.identity.username };
    }
    return {
      ok: false,
      reason: result.reason,
      message: result.message,
      suggestions: result.suggestions,
    };
  }, []);

  const generateUniqueGuestUsername = useCallback(async (baseHint?: string) => {
    return generateAvailableGuestUsername(guestIdentityRef.current.id, baseHint);
  }, []);

  const updateGuestPhoto = useCallback(async (file: File) => {
    const result = await uploadAndSaveGuestPhoto(
      file,
      guestIdentityRef.current,
      profileRef.current.studyXp
    );
    if (result.ok && result.identity) {
      guestIdentityRef.current = result.identity;
      setGuestIdentity(result.identity);
      lastLeaderboardSignatureRef.current = '';
      return { ok: true, photoURL: result.photoURL };
    }
    return { ok: false, error: result.error };
  }, []);

  const removeGuestPhoto = useCallback(async () => {
    const updated = await removeGuestAvatarPhoto(guestIdentityRef.current);
    guestIdentityRef.current = updated;
    setGuestIdentity(updated);
    lastLeaderboardSignatureRef.current = '';
  }, []);

  // Real-time block enforcement listener (/blockedUsers/{activeId}) for BOTH Google and Guest accounts
  useEffect(() => {
    if (!authReady) return;
    const activeId = uid || guestIdentity.id;
    if (!activeId) return;
    let cancelled = false;
    const blockRef = doc(db, 'blockedUsers', activeId);

    const applySnapshot = (exists: boolean, data: any) => {
      if (cancelled) return;
      if (exists && data?.blocked === true) {
        const reason = typeof data?.reason === 'string' ? data.reason : '';
        setIsBlocked(true);
        setBlockedReason(reason);
        setClientAccountBlocked(true, reason);
      } else {
        setIsBlocked(false);
        setBlockedReason('');
        setClientAccountBlocked(false, '');
      }
    };

    // Immediate one-shot check on login/switch so blocked accounts are locked instantly
    getDoc(blockRef)
      .then((snap) => applySnapshot(snap.exists(), snap.data()))
      .catch(() => {});

    const unsub = onSnapshot(
      blockRef,
      (snap) => applySnapshot(snap.exists(), snap.data()),
      () => {
        // Non-fatal if offline
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, guestIdentity.id]);

  // Active usage time tracker (tracks daily / weekly / monthly time while app tab is visible)
  useEffect(() => {
    if (!authReady) return;
    const activeId = uid || guestIdentity.id;
    if (!activeId) return;

    setUsageTime(getUsageTimeSummary(activeId));

    let ticksSincePublish = 0;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      const nextTime = recordActiveSeconds(activeId, 15);
      ticksSincePublish += 1;
      // Publish to React state / cloud sync once per minute to stay quota-friendly
      if (ticksSincePublish >= 4) {
        ticksSincePublish = 0;
        setUsageTime(nextTime);
      }
    }, 15_000);

    return () => clearInterval(timer);
  }, [authReady, uid, guestIdentity.id]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    userRef.current = user;
    cloudDocExistsRef.current = null;
    cloudDocHasJoinedAtRef.current = false;
  }, [user]);

  const showXpToast = useCallback((amount: number, label: string) => {
    if (amount <= 0) return;
    if (xpToastTimerRef.current) clearTimeout(xpToastTimerRef.current);
    xpToastSeqRef.current += 1;
    setXpToast({ id: Date.now() * 1000 + (xpToastSeqRef.current % 1000), amount, label });
    xpToastTimerRef.current = setTimeout(() => {
      setXpToast(null);
    }, 3400);
  }, []);

  const checkAndTriggerBadgeUnlock = useCallback((prevXp: number, nextXp: number) => {
    if (nextXp <= prevXp) return;
    const prevBadge = getStudyBadgeProgress(prevXp).currentBadge;
    const nextBadge = getStudyBadgeProgress(nextXp).currentBadge;
    if (nextBadge.level > prevBadge.level) {
      setBadgeUnlockEvent({ badge: nextBadge, studyXp: nextXp });
    }
  }, []);

  const triggerLevelUp = useCallback((from: UserTier, to: SignedInTier, reason: string) => {
    if (TIER_ORDER[to] <= TIER_ORDER[from]) return;
    if (levelUpTimerRef.current) clearTimeout(levelUpTimerRef.current);
    setLevelUpEvent({
      from,
      to,
      newLimit: TIER_CONFIG[to].dailyLimit,
      reason,
    });
    levelUpTimerRef.current = setTimeout(() => {
      setLevelUpEvent(null);
    }, 9000);
  }, []);

  const persistProfileToCloud = useCallback(
    async (next: StoredUsageProfile, computedTier: SignedInTier) => {
      const activeUser = userRef.current;
      if (!activeUser?.uid || !activeUser.email || !EMAIL_REGEX.test(activeUser.email)) return;

      // Immediately lock higher XP into local monotonic vault before cloud sync
      writeUserXpVault(activeUser.uid, next);
      const vaultNow = readUserXpVault(activeUser.uid);
      const safeTotalPoints = Math.max(
        vaultNow?.studyXp ?? 0,
        Math.max(0, Math.floor(next.studyXp || 0))
      );
      const safeQuizzes = Math.max(
        vaultNow?.quizzesCompleted ?? 0,
        Math.max(0, Math.floor(next.quizzesCompleted || 0))
      );
      const safeAccuracySum = Math.max(
        vaultNow?.quizAccuracySum ?? 0,
        Math.max(0, Math.round(next.quizAccuracySum || 0))
      );
      const safeDailyNoteXpCount = Math.max(0, Math.floor(next.dailyNoteXpCount || 0));

      const userDocRef = doc(db, 'users', activeUser.uid);
      const userJoinedIso =
        next.joinedAt ||
        (activeUser.metadata?.creationTime && Number.isFinite(Date.parse(activeUser.metadata.creationTime))
          ? new Date(activeUser.metadata.creationTime).toISOString()
          : new Date().toISOString());

      const timeNow = getUsageTimeSummary(activeUser.uid);
      const sanitizedUpdate: Record<string, unknown> = {
        totalPoints: safeTotalPoints,
        level: computedTier,
        quizzesCompleted: safeQuizzes,
        quizAccuracySum: safeAccuracySum,
        dailyUsageDate: next.dailyUsageDate,
        dailyUsageCount: clampInt(next.dailyUsageCount, 0, PROFILE_LIMITS.MAX_DAILY_USAGE),
        dailyNoteXpDate: next.dailyNoteXpDate,
        dailyNoteXpCount: safeDailyNoteXpCount,
        dailyTimeDate: timeNow.dailyTimeDate,
        dailyTimeSec: clampInt(timeNow.dailyTimeSec, 0, 86400),
        weeklyTimeSec: clampInt(timeNow.weeklyTimeSec, 0, 604800),
        monthlyTimeSec: clampInt(timeNow.monthlyTimeSec, 0, 2678400),
        lastActive: serverTimestamp(),
      };
      if (activeUser.displayName) {
        sanitizedUpdate.displayName = clampString(activeUser.displayName, 100);
      }
      if (activeUser.photoURL && activeUser.photoURL.length <= 1000) {
        sanitizedUpdate.photoURL = activeUser.photoURL;
      }
      if (next.streakXpDate && /^\d{4}-\d{2}-\d{2}$/.test(next.streakXpDate)) {
        sanitizedUpdate.streakXpDate = next.streakXpDate;
      }
      if (next.googleWelcomeBonusClaimed === true) {
        sanitizedUpdate.googleWelcomeBonusClaimed = true;
      }
      if (next.plusXpBonusClaimed === true) {
        sanitizedUpdate.plusXpBonusClaimed = true;
      }
      if (next.proXpBonusClaimed === true) {
        sanitizedUpdate.proXpBonusClaimed = true;
      }
      if (next.level10WeeklyRewardClaimed === true) {
        sanitizedUpdate.level10WeeklyRewardClaimed = true;
      }
      if (next.reviewXpBonusClaimed === true) {
        sanitizedUpdate.reviewXpBonusClaimed = true;
      }

      const buildMetaPayload = (): Record<string, string> => {
        const dev = getDeviceInfoSnapshot();
        const src = getTrafficSourceSnapshot();
        const out: Record<string, string> = {};
        if (dev.deviceId) out.deviceId = clampString(dev.deviceId, 32);
        if (dev.deviceKey) out.deviceKey = clampString(dev.deviceKey, 24);
        if (dev.deviceLabel) out.deviceLabel = clampString(dev.deviceLabel, 64);
        if (dev.os) out.os = clampString(dev.os, 48);
        if (dev.browser) out.browser = clampString(dev.browser, 36);
        if (dev.region) out.region = clampString(dev.region, 64);
        if (dev.city) out.city = clampString(dev.city, 64);
        if (dev.country) out.country = clampString(dev.country, 64);
        if (src.trafficSource) out.trafficSource = clampString(src.trafficSource, 40);
        if (src.referrerHost) out.referrerHost = clampString(src.referrerHost, 80);
        if (src.utmSource) out.utmSource = clampString(src.utmSource, 60);
        if (src.utmMedium) out.utmMedium = clampString(src.utmMedium, 60);
        if (src.utmCampaign) out.utmCampaign = clampString(src.utmCampaign, 80);
        if (src.entryPath) out.entryPath = clampString(src.entryPath, 120);
        return out;
      };

      const buildCreatePayload = (): Record<string, unknown> => ({
        uid: activeUser.uid,
        email: activeUser.email,
        streak: getCurrentLocalStreak(activeUser.uid),
        joinedAt: userJoinedIso,
        ...buildMetaPayload(),
        ...sanitizedUpdate,
      });

      try {
        let docExists = cloudDocExistsRef.current;
        if (docExists === null) {
          const check = await getDoc(userDocRef);
          docExists = check.exists();
          cloudDocExistsRef.current = docExists;
          cloudDocHasJoinedAtRef.current = Boolean(check.exists() && check.data()?.joinedAt);
        }

        if (!docExists) {
          await setDoc(userDocRef, buildCreatePayload());
          cloudDocExistsRef.current = true;
          cloudDocHasJoinedAtRef.current = true;
          return;
        }

        await updateDoc(userDocRef, sanitizedUpdate);
        cloudDocHasJoinedAtRef.current = true;
      } catch (err: any) {
        try {
          const check = await getDoc(userDocRef);
          if (!check.exists()) {
            await setDoc(userDocRef, buildCreatePayload());
            cloudDocExistsRef.current = true;
            cloudDocHasJoinedAtRef.current = true;
            return;
          }
          // Core-XP fallback update so XP is NEVER lost even if an auxiliary field was rejected
          await updateDoc(userDocRef, {
            totalPoints: safeTotalPoints,
            quizzesCompleted: safeQuizzes,
            quizAccuracySum: safeAccuracySum,
            lastActive: serverTimestamp(),
          });
          cloudDocExistsRef.current = true;
          return;
        } catch (fallbackErr) {
          console.warn('Could not sync user XP to Firestore (preserved in local vault):', fallbackErr, err);
        }
      }
    },
    []
  );

  // Load profile on auth change (Guest localStorage vs Signed-In Firestore + Monotonic XP Vault)
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      const activeUser = userRef.current;
      if (!uid || !activeUser) {
        try {
          localStorage.removeItem(LAST_SIGNED_IN_UID_KEY);
        } catch {
          // Ignore storage error
        }
        const { profile: guest } = sanitizeLeakedGuestProfile(normalizeForToday(readGuestProfile()));
        const acctKey = guestIdentityRef.current.id;
        let existingHistory = readXpHistory(acctKey);
        if (existingHistory.length === 0) {
          existingHistory = buildInitialXpHistorySeed(guest, false, acctKey);
          if (existingHistory.length > 0) writeXpHistory(acctKey, existingHistory);
        }
        if (!cancelled) {
          profileRef.current = guest;
          setProfile(guest);
          setXpHistory(existingHistory);
          setReady(true);
        }
        return;
      }

      const today = getTodayDateKey();
      const guestSnapshot = normalizeForToday(readGuestProfile());
      const vault = readUserXpVault(uid);
      const guestTodayUsed =
        guestSnapshot.dailyUsageDate === today ? guestSnapshot.dailyUsageCount : 0;

      // Instant 0ms hydration from per-UID local XP vault so user NEVER sees 0 XP while Firestore loads
      if (vault && !cancelled) {
        const instantProfile: StoredUsageProfile = {
          ...profileRef.current,
          studyXp: Math.max(
            vault.studyXp,
            isVerifiedOwnerUser(activeUser) ? 25050 : 0
          ),
          quizzesCompleted: Math.max(profileRef.current.quizzesCompleted, vault.quizzesCompleted),
          quizAccuracySum: Math.max(profileRef.current.quizAccuracySum, vault.quizAccuracySum),
          dailyUsageDate: today,
          dailyUsageCount: Math.max(profileRef.current.dailyUsageCount, guestTodayUsed),
          dailyNoteXpDate: today,
          dailyNoteXpCount:
            vault.dailyNoteXpDate === today ? vault.dailyNoteXpCount : 0,
          streakXpDate: vault.streakXpDate || profileRef.current.streakXpDate,
          googleWelcomeBonusClaimed: Boolean(vault.googleWelcomeBonusClaimed),
          plusXpBonusClaimed: Boolean(vault.plusXpBonusClaimed),
          proXpBonusClaimed: Boolean(vault.proXpBonusClaimed),
          level10WeeklyRewardClaimed: Boolean(vault.level10WeeklyRewardClaimed),
          reviewXpBonusClaimed: Boolean(vault.reviewXpBonusClaimed),
        };
        profileRef.current = instantProfile;
        setProfile(instantProfile);
        const instantHist = readXpHistory(uid);
        if (instantHist.length > 0) setXpHistory(instantHist);
      }

      try {
        const userDocRef = doc(db, 'users', uid);
        const snap = await getDoc(userDocRef);
        const data = snap.exists() ? snap.data() : null;
        cloudDocExistsRef.current = snap.exists();
        cloudDocHasJoinedAtRef.current = Boolean(data?.joinedAt);

        let storedLevel: SignedInTier =
          data && isValidSignedInTier(data.level) ? data.level : 'free';
        const cloudRawTotalPoints = Math.max(0, Math.floor(Number(data?.totalPoints) || 0));
        let studyXp = cloudRawTotalPoints;
        let quizzesCompleted = 0;
        let quizAccuracySum = 0;
        let dailyUsageCount = guestTodayUsed;
        let dailyNoteXpCount = 0;
        let streakXpDate = '';
        let needsBackfillSave = !snap.exists() || !data?.joinedAt || !data?.displayName;

        if (data && typeof data.quizzesCompleted === 'number') {
          studyXp = cloudRawTotalPoints;
          quizzesCompleted = Math.max(0, Math.floor(data.quizzesCompleted));
          quizAccuracySum = Math.max(0, Math.round(Number(data.quizAccuracySum) || 0));
          const storedUsageCount =
            data.dailyUsageDate === today ? Number(data.dailyUsageCount) || 0 : 0;
          dailyUsageCount = clampInt(
            Math.max(storedUsageCount, guestTodayUsed),
            0,
            PROFILE_LIMITS.MAX_DAILY_USAGE
          );
          dailyNoteXpCount =
            data.dailyNoteXpDate === today
              ? Math.max(0, Math.floor(Number(data.dailyNoteXpCount) || 0))
              : 0;
          streakXpDate = typeof data.streakXpDate === 'string' ? data.streakXpDate : '';

          if (data.dailyUsageDate !== today || dailyUsageCount !== storedUsageCount) {
            needsBackfillSave = true;
          }
        } else {
          // One-time migration for existing signed-in users: compute real XP from past notes & quizzes
          // NEVER lower an existing cloud totalPoints value!
          needsBackfillSave = true;
          try {
            const [notesSnap, quizSnap] = await Promise.all([
              getDocs(query(collection(db, 'notes'), where('userId', '==', uid), limit(100))),
              getDocs(query(collection(db, 'quizResults'), where('userId', '==', uid), limit(100))),
            ]);
            const notesXp = notesSnap.size * XP_RULES.PER_SAVED_NOTE;
            let quizzesXp = 0;
            let accSum = 0;
            quizSnap.docs.forEach((d) => {
              const q = d.data();
              const sc = Number(q.score) || 0;
              const tot = Math.max(1, Number(q.total) || 1);
              const acc =
                typeof q.accuracy === 'number' ? q.accuracy : Math.round((sc / tot) * 100);
              quizzesXp += computeQuizXp(sc, acc).totalXp;
              accSum += acc;
            });
            const streakBonus = Math.max(0, Number(data?.streak) || 0) * XP_RULES.DAILY_STREAK_BONUS;
            studyXp = Math.max(cloudRawTotalPoints, Math.floor(notesXp + quizzesXp + streakBonus));
            quizzesCompleted = Math.max(0, quizSnap.size);
            quizAccuracySum = Math.max(0, Math.round(accSum));
          } catch (backfillErr) {
            console.warn('Initial XP backfill skipped:', backfillErr);
          }
        }

        // Strictly monotonic merge with local per-UID vault so XP NEVER drops on reload or offline sync lag!
        if (vault) {
          if (vault.studyXp > studyXp) {
            studyXp = vault.studyXp;
            needsBackfillSave = true;
          }
          if (vault.quizzesCompleted > quizzesCompleted) {
            quizzesCompleted = vault.quizzesCompleted;
            needsBackfillSave = true;
          }
          if (vault.quizAccuracySum > quizAccuracySum) {
            quizAccuracySum = vault.quizAccuracySum;
            needsBackfillSave = true;
          }
          if (vault.dailyNoteXpDate === today && vault.dailyNoteXpCount > dailyNoteXpCount) {
            dailyNoteXpCount = vault.dailyNoteXpCount;
          }
          if (vault.streakXpDate === today && streakXpDate !== today) {
            streakXpDate = today;
          }
        }

        // Exclusive Founder Level 10 (25,000+ XP) unlock strictly for nirajkannaujiya920@gmail.com
        const FOUNDER_MIN_LEVEL10_XP = 25050;
        if (isVerifiedOwnerUser(activeUser) && studyXp < FOUNDER_MIN_LEVEL10_XP) {
          studyXp = FOUNDER_MIN_LEVEL10_XP;
          needsBackfillSave = true;
        }

        // XP strictly unlocks Study Levels & Badges — Membership tier comes ONLY from verified Subscription
        const verifiedTier: SignedInTier =
          activePlanRef.current === 'pro' || activePlanRef.current === 'plus'
            ? activePlanRef.current
            : 'free';
        if (storedLevel !== verifiedTier) {
          needsBackfillSave = true;
        }
        storedLevel = verifiedTier;

        const existingJoinedRaw = data?.joinedAt;
        let resolvedJoinedAt =
          activeUser.metadata?.creationTime &&
          Number.isFinite(Date.parse(activeUser.metadata.creationTime))
            ? new Date(activeUser.metadata.creationTime).toISOString()
            : new Date().toISOString();
        if (typeof existingJoinedRaw === 'string' && Number.isFinite(Date.parse(existingJoinedRaw))) {
          resolvedJoinedAt = new Date(existingJoinedRaw).toISOString();
        } else if (existingJoinedRaw && typeof existingJoinedRaw.toDate === 'function') {
          resolvedJoinedAt = existingJoinedRaw.toDate().toISOString();
        }

        const loaded: StoredUsageProfile = {
          storedLevel,
          studyXp,
          quizzesCompleted,
          quizAccuracySum,
          dailyUsageDate: today,
          dailyUsageCount,
          dailyNoteXpDate: today,
          dailyNoteXpCount,
          streakXpDate,
          joinedAt: resolvedJoinedAt,
          googleWelcomeBonusClaimed: Boolean(
            data?.googleWelcomeBonusClaimed || vault?.googleWelcomeBonusClaimed
          ),
          plusXpBonusClaimed: Boolean(data?.plusXpBonusClaimed || vault?.plusXpBonusClaimed),
          proXpBonusClaimed: Boolean(data?.proXpBonusClaimed || vault?.proXpBonusClaimed),
          level10WeeklyRewardClaimed: Boolean(
            data?.level10WeeklyRewardClaimed || vault?.level10WeeklyRewardClaimed
          ),
          reviewXpBonusClaimed: Boolean(
            data?.reviewXpBonusClaimed || vault?.reviewXpBonusClaimed
          ),
        };

        writeUserXpVault(uid, loaded);

        let existingHistory = readXpHistory(uid);
        if (existingHistory.length === 0) {
          existingHistory = buildInitialXpHistorySeed(loaded, true, uid);
          if (existingHistory.length > 0) writeXpHistory(uid, existingHistory);
        }

        if (!cancelled) {
          profileRef.current = loaded;
          setProfile(loaded);
          setXpHistory(existingHistory);
          setReady(true);
        }

        if (needsBackfillSave) {
          await persistProfileToCloud(loaded, storedLevel);
        }
      } catch (err) {
        console.warn('Could not load Firestore level profile, falling back to local vault:', err);
        if (!cancelled) {
          const baseXp = Math.max(
            vault?.studyXp ?? 0,
            guestSnapshot.studyXp,
            isVerifiedOwnerUser(activeUser) ? 25050 : 0
          );
          const fallbackProfile: StoredUsageProfile = {
            ...guestSnapshot,
            studyXp: baseXp,
            quizzesCompleted: Math.max(vault?.quizzesCompleted ?? 0, guestSnapshot.quizzesCompleted),
            quizAccuracySum: Math.max(vault?.quizAccuracySum ?? 0, guestSnapshot.quizAccuracySum),
            streakXpDate: vault?.streakXpDate || guestSnapshot.streakXpDate,
            googleWelcomeBonusClaimed: Boolean(vault?.googleWelcomeBonusClaimed),
            plusXpBonusClaimed: Boolean(vault?.plusXpBonusClaimed),
            proXpBonusClaimed: Boolean(vault?.proXpBonusClaimed),
            level10WeeklyRewardClaimed: Boolean(vault?.level10WeeklyRewardClaimed),
            reviewXpBonusClaimed: Boolean(vault?.reviewXpBonusClaimed),
          };
          profileRef.current = fallbackProfile;
          setProfile(fallbackProfile);
          setReady(true);
        }
      }
    };

    load();

    // Real-time Firestore listener on users/{uid} so cross-device / admin XP changes show immediately
    let unsubscribeUserSnap: (() => void) | null = null;
    if (uid) {
      try {
        unsubscribeUserSnap = onSnapshot(
          doc(db, 'users', uid),
          (snap) => {
            if (cancelled || !snap.exists()) return;
            const data = snap.data();
            const cloudXp = Math.max(0, Math.floor(Number(data?.totalPoints) || 0));
            const cloudQuizzes = Math.max(0, Math.floor(Number(data?.quizzesCompleted) || 0));
            const cloudAccSum = Math.max(0, Math.round(Number(data?.quizAccuracySum) || 0));
            const prev = profileRef.current;
            const nextXp = Math.max(prev.studyXp, cloudXp);
            const nextQuizzes = Math.max(prev.quizzesCompleted, cloudQuizzes);
            const nextAccSum = Math.max(prev.quizAccuracySum, cloudAccSum);
            if (
              nextXp !== prev.studyXp ||
              nextQuizzes !== prev.quizzesCompleted ||
              nextAccSum !== prev.quizAccuracySum
            ) {
              const updated: StoredUsageProfile = {
                ...prev,
                studyXp: nextXp,
                quizzesCompleted: nextQuizzes,
                quizAccuracySum: nextAccSum,
              };
              profileRef.current = updated;
              setProfile(updated);
              writeUserXpVault(uid, updated);
            }
          },
          () => {
            // Non-fatal real-time listener fallback
          }
        );
      } catch {
        // Ignore snapshot setup error
      }
    }

    return () => {
      cancelled = true;
      if (unsubscribeUserSnap) unsubscribeUserSnap();
    };
  }, [authReady, uid, persistProfileToCloud]);

  // Keep midnight reset countdown fresh & roll over counter if date ticks past midnight
  useEffect(() => {
    const checkDateRollover = () => {
      setResetCountdown(getTimeUntilMidnightReset().formatted);
      const today = getTodayDateKey();
      if (profileRef.current.dailyUsageDate !== today) {
        const rolled = normalizeForToday(profileRef.current);
        profileRef.current = rolled;
        setProfile(rolled);
        if (!userRef.current && authReady && ready) {
          writeGuestProfile(rolled);
        }
      }
      if (ready && profileRef.current.streakXpDate !== today) {
        window.dispatchEvent(new Event('niraj-xp-streak-active'));
      }
    };

    const timer = setInterval(checkDateRollover, 30_000);
    const onVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        checkDateRollover();
      }
    };
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [ready]);

  // Derived tier & daily quota numbers:
  // STRICT RULE: Study XP unlocks Levels 1–10, Titles, Badges & Certificates ONLY.
  // Plus & Pro tiers unlock ONLY through an active Membership Subscription (paid or Admin-granted).
  const isGuest = !uid;
  const avgQuizAccuracy =
    profile.quizzesCompleted > 0
      ? Math.round(profile.quizAccuracySum / profile.quizzesCompleted)
      : 0;
  const tier: UserTier = isGuest ? 'guest' : activePlan;
  const tierInfo = TIER_CONFIG[tier];
  const nextTier = getNextTier(tier);
  const todayKey = getTodayDateKey();

  const dailyUsed = profile.dailyUsageDate === todayKey ? profile.dailyUsageCount : 0;
  const dailyLimit = tierInfo.dailyLimit;
  const dailyRemaining = Math.max(0, dailyLimit - dailyUsed);
  const usagePercent = Math.min(100, Math.round((dailyUsed / Math.max(1, dailyLimit)) * 100));
  const {
    currentBadge,
    nextBadge,
    xpToNextLevel: xpToNextBadge,
    progressPercent: badgeProgressPercent,
  } = getStudyBadgeProgress(profile.studyXp);

  const hasFeatureAccess = useCallback(
    (featureId: AppFeatureId) => hasTierAccessForFeature(tier, featureId),
    [tier]
  );

  const openLimitModal = useCallback((feature?: string) => {
    setLimitModalFeature(feature || null);
    setLimitModalOpen(true);
  }, []);

  const closeLimitModal = useCallback(() => {
    setLimitModalOpen(false);
  }, []);

  const openBadgesModal = useCallback(() => {
    setBadgesModalOpen(true);
  }, []);

  const closeBadgesModal = useCallback(() => {
    setBadgesModalOpen(false);
  }, []);

  const dismissLevelUp = useCallback(() => {
    setLevelUpEvent(null);
  }, []);

  const dismissBadgeUnlock = useCallback(() => {
    setBadgeUnlockEvent(null);
  }, []);

  const upgradeToTier = useCallback(
    async (targetTier: 'plus' | 'pro'): Promise<boolean> => {
      if (!userRef.current?.uid) {
        return false;
      }
      const current = normalizeForToday(profileRef.current);
      const avgAcc =
        current.quizzesCompleted > 0
          ? Math.round(current.quizAccuracySum / current.quizzesCompleted)
          : 0;
      const prevTier = getHigherSignedInTier(
        current.storedLevel,
        computeSignedInTier(current.studyXp, current.quizzesCompleted, avgAcc)
      );
      const nextLevel = getHigherSignedInTier(prevTier, targetTier);
      const next: StoredUsageProfile = {
        ...current,
        storedLevel: nextLevel,
      };
      profileRef.current = next;
      setProfile(next);
      await persistProfileToCloud(next, nextLevel);
      if (TIER_ORDER[nextLevel] > TIER_ORDER[prevTier]) {
        triggerLevelUp(
          prevTier,
          nextLevel,
          'Voice Explain, Scan, Summarizer & Smart Quiz are now unlocked!'
        );
      }
      setLimitModalOpen(false);
      return true;
    },
    [persistProfileToCloud, triggerLevelUp]
  );

  // Register central AI gateway bridge so upgraded features enforce tier + daily quota
  // while permanently free features (Live AI Assistant, Ask Doubt, Translation) remain unlimited
  useEffect(() => {
    registerUsageGate({
      checkQuota: (_feature?: string, featureId?: AppFeatureId) => {
        const current = normalizeForToday(profileRef.current);
        const signedIn = Boolean(userRef.current?.uid);
        const activeTier: UserTier = signedIn ? activePlanRef.current : 'guest';
        const cap = TIER_CONFIG[activeTier].dailyLimit;

        if (isAlwaysFreeFeature(featureId)) {
          return {
            allowed: true,
            tier: activeTier,
            dailyLimit: cap,
            dailyUsed: current.dailyUsageCount,
          };
        }

        if (featureId && !hasTierAccessForFeature(activeTier, featureId)) {
          return {
            allowed: false,
            reason: 'tier_locked',
            requiredTier: FEATURE_ACCESS[featureId].minTier,
            tier: activeTier,
            dailyLimit: cap,
            dailyUsed: current.dailyUsageCount,
          };
        }

        return {
          allowed: current.dailyUsageCount < cap,
          reason: current.dailyUsageCount < cap ? undefined : 'daily_limit',
          tier: activeTier,
          dailyLimit: cap,
          dailyUsed: current.dailyUsageCount,
        };
      },
      consumeQuota: async (_feature?: string, featureId?: AppFeatureId) => {
        if (isAlwaysFreeFeature(featureId)) return;
        const current = normalizeForToday(profileRef.current);
        const next: StoredUsageProfile = {
          ...current,
          dailyUsageDate: getTodayDateKey(),
          dailyUsageCount: clampInt(current.dailyUsageCount + 1, 0, PROFILE_LIMITS.MAX_DAILY_USAGE),
        };
        profileRef.current = next;
        setProfile(next);

        if (!userRef.current?.uid) {
          writeGuestProfile(next);
          return;
        }
        const verifiedTier: SignedInTier =
          activePlanRef.current === 'pro' || activePlanRef.current === 'plus'
            ? activePlanRef.current
            : 'free';
        await persistProfileToCloud(next, verifiedTier);
      },
      notifyLimitReached: (feature?: string) => {
        openLimitModal(feature);
      },
    });

    return () => {
      registerUsageGate(null);
    };
  }, [persistProfileToCloud, openLimitModal]);

  // --- XP Reward Actions ---

  const awardQuizCompletion = useCallback(
    async (
      score: number,
      total: number,
      accuracy: number,
      options?: { isRetryWrong?: boolean }
    ) => {
      const current = normalizeForToday(profileRef.current);
      const signedIn = Boolean(userRef.current?.uid);
      const isRetryWrong = Boolean(options?.isRetryWrong);

      const baseCalc = computeQuizXp(score, accuracy);
      const bonusXp = isRetryWrong ? 0 : baseCalc.bonusXp;
      const totalXp = isRetryWrong ? Math.max(0, Math.floor(score)) * 5 : baseCalc.totalXp;
      const safeAccuracy = Math.max(0, Math.min(100, Math.round(accuracy)));

      const next: StoredUsageProfile = {
        ...current,
        studyXp: clampInt(current.studyXp + totalXp, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
        quizzesCompleted: isRetryWrong
          ? current.quizzesCompleted
          : clampInt(
              current.quizzesCompleted + 1,
              0,
              PROFILE_LIMITS.MAX_QUIZZES_COMPLETED
            ),
        quizAccuracySum: isRetryWrong
          ? current.quizAccuracySum
          : Math.min(
              PROFILE_LIMITS.MAX_ACCURACY_SUM,
              current.quizAccuracySum + safeAccuracy
            ),
      };

      const verifiedTier: SignedInTier =
        activePlanRef.current === 'pro' || activePlanRef.current === 'plus'
          ? activePlanRef.current
          : 'free';

      if (totalXp > 0) {
        recordXpHistoryEntry({
          amount: totalXp,
          source: 'quiz',
          title: isRetryWrong
            ? 'Wrong Question Retry Practice'
            : bonusXp > 0
              ? 'Smart Quiz + High Accuracy Bonus'
              : 'Smart Quiz Completed',
          detail: isRetryWrong
            ? `${score}/${Math.max(1, total)} fixed on retry (+5 XP each, no accuracy bonus)`
            : `${score}/${Math.max(1, total)} correct (${safeAccuracy}% accuracy)${
                bonusXp > 0 ? ` · includes +${bonusXp} XP accuracy bonus` : ''
              }`,
        });
        checkAndTriggerBadgeUnlock(current.studyXp, next.studyXp);
        showXpToast(
          totalXp,
          isRetryWrong
            ? 'Wrong Question Fixed! (+5 XP/Q)'
            : bonusXp > 0
              ? 'Quiz Complete + High Accuracy Bonus!'
              : 'Quiz Completed!'
        );
      }

      if (!signedIn) {
        profileRef.current = next;
        setProfile(next);
        writeGuestProfile(next);
      } else {
        const syncedNext: StoredUsageProfile = { ...next, storedLevel: verifiedTier };
        profileRef.current = syncedNext;
        setProfile(syncedNext);
        if (userRef.current?.uid) {
          writeUserXpVault(userRef.current.uid, syncedNext);
        }
        void persistProfileToCloud(syncedNext, verifiedTier);
      }

      return { earnedXp: totalXp, bonusXp, leveledUpTo: null };
    },
    [persistProfileToCloud, showXpToast, checkAndTriggerBadgeUnlock, recordXpHistoryEntry]
  );

  const awardNoteSaved = useCallback(async () => {
    const current = normalizeForToday(profileRef.current);
    const today = getTodayDateKey();
    const usedToday = current.dailyNoteXpDate === today ? current.dailyNoteXpCount : 0;

    // Unlimited XP: every saved study note awards +20 XP with NO daily cap!
    const signedIn = Boolean(userRef.current?.uid);
    const earnedXp = XP_RULES.PER_SAVED_NOTE;
    const next: StoredUsageProfile = {
      ...current,
      studyXp: Math.max(0, Math.floor(current.studyXp + earnedXp)),
      dailyNoteXpDate: today,
      dailyNoteXpCount: Math.max(0, Math.floor(usedToday + 1)),
    };

    recordXpHistoryEntry({
      amount: earnedXp,
      source: 'note',
      title: 'Study Note Saved',
      detail: `Saved study note #${usedToday + 1} today · Unlimited XP`,
    });
    showXpToast(earnedXp, 'Study Note Saved');
    checkAndTriggerBadgeUnlock(current.studyXp, next.studyXp);

    const verifiedTier: SignedInTier =
      activePlanRef.current === 'pro' || activePlanRef.current === 'plus'
        ? activePlanRef.current
        : 'free';

    if (!signedIn) {
      profileRef.current = next;
      setProfile(next);
      writeGuestProfile(next);
    } else {
      const syncedNext: StoredUsageProfile = { ...next, storedLevel: verifiedTier };
      profileRef.current = syncedNext;
      setProfile(syncedNext);
      await persistProfileToCloud(syncedNext, verifiedTier);
    }

    return { earnedXp, cappedToday: false };
  }, [persistProfileToCloud, showXpToast, checkAndTriggerBadgeUnlock, recordXpHistoryEntry]);

  const awardPlayLearnXp = useCallback(
    async (params: {
      gameTitle: string;
      score: number;
      correctCount: number;
      totalCount: number;
      maxCombo: number;
      earnedXp: number;
    }) => {
      const safeEarnedXp = Math.max(0, Math.min(80, Math.round(params.earnedXp || 0)));
      if (safeEarnedXp <= 0) {
        return { earnedXp: 0 };
      }

      const current = normalizeForToday(profileRef.current);
      const signedIn = Boolean(userRef.current?.uid);
      const next: StoredUsageProfile = {
        ...current,
        studyXp: clampInt(current.studyXp + safeEarnedXp, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
      };

      const verifiedTier: SignedInTier =
        activePlanRef.current === 'pro' || activePlanRef.current === 'plus'
          ? activePlanRef.current
          : 'free';

      recordXpHistoryEntry({
        amount: safeEarnedXp,
        source: 'play_learn',
        title: `Play & Learn · ${params.gameTitle}`,
        detail: `Score ${params.score} · ${params.correctCount}/${Math.max(1, params.totalCount)} correct · ${params.maxCombo}x max combo`,
      });
      checkAndTriggerBadgeUnlock(current.studyXp, next.studyXp);
      showXpToast(safeEarnedXp, `${params.gameTitle} Complete!`);

      if (!signedIn) {
        profileRef.current = next;
        setProfile(next);
        writeGuestProfile(next);
      } else {
        const syncedNext: StoredUsageProfile = { ...next, storedLevel: verifiedTier };
        profileRef.current = syncedNext;
        setProfile(syncedNext);
        if (userRef.current?.uid) {
          writeUserXpVault(userRef.current.uid, syncedNext);
        }
        void persistProfileToCloud(syncedNext, verifiedTier);
      }

      return { earnedXp: safeEarnedXp };
    },
    [persistProfileToCloud, showXpToast, checkAndTriggerBadgeUnlock, recordXpHistoryEntry]
  );

  const awardQuestionScan = useCallback(
    async (subjectLabel?: string) => {
      const earnedXp = XP_RULES.PER_QUESTION_SCAN;
      const current = normalizeForToday(profileRef.current);
      const signedIn = Boolean(userRef.current?.uid);
      const next: StoredUsageProfile = {
        ...current,
        studyXp: clampInt(current.studyXp + earnedXp, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
      };
      const verifiedTier: SignedInTier =
        activePlanRef.current === 'pro' || activePlanRef.current === 'plus'
          ? activePlanRef.current
          : 'free';

      recordXpHistoryEntry({
        amount: earnedXp,
        source: 'scan',
        title: 'Question Scanned & Solved',
        detail: subjectLabel ? `Subject: ${subjectLabel} · Photo AI solution` : 'Photo AI question solver',
      });
      checkAndTriggerBadgeUnlock(current.studyXp, next.studyXp);
      showXpToast(earnedXp, 'Question Scan Solved!');

      if (!signedIn) {
        profileRef.current = next;
        setProfile(next);
        writeGuestProfile(next);
      } else {
        const syncedNext: StoredUsageProfile = { ...next, storedLevel: verifiedTier };
        profileRef.current = syncedNext;
        setProfile(syncedNext);
        if (userRef.current?.uid) {
          writeUserXpVault(userRef.current.uid, syncedNext);
        }
        void persistProfileToCloud(syncedNext, verifiedTier);
      }
      return { earnedXp };
    },
    [persistProfileToCloud, showXpToast, checkAndTriggerBadgeUnlock, recordXpHistoryEntry]
  );

  const awardGamificationBonus = useCallback(
    async (params: {
      source: 'daily_goal' | 'achievement';
      title: string;
      detail: string;
      earnedXp: number;
      toastLabel?: string;
    }) => {
      const safeEarnedXp = Math.max(0, Math.min(250, Math.round(params.earnedXp || 0)));
      if (safeEarnedXp <= 0) return { earnedXp: 0 };
      const current = normalizeForToday(profileRef.current);
      const signedIn = Boolean(userRef.current?.uid);
      const next: StoredUsageProfile = {
        ...current,
        studyXp: clampInt(current.studyXp + safeEarnedXp, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
      };
      const verifiedTier: SignedInTier =
        activePlanRef.current === 'pro' || activePlanRef.current === 'plus'
          ? activePlanRef.current
          : 'free';

      recordXpHistoryEntry({
        amount: safeEarnedXp,
        source: params.source,
        title: params.title,
        detail: params.detail,
      });
      checkAndTriggerBadgeUnlock(current.studyXp, next.studyXp);
      showXpToast(safeEarnedXp, params.toastLabel || params.title);

      if (!signedIn) {
        profileRef.current = next;
        setProfile(next);
        writeGuestProfile(next);
      } else {
        const syncedNext: StoredUsageProfile = { ...next, storedLevel: verifiedTier };
        profileRef.current = syncedNext;
        setProfile(syncedNext);
        if (userRef.current?.uid) {
          writeUserXpVault(userRef.current.uid, syncedNext);
        }
        void persistProfileToCloud(syncedNext, verifiedTier);
      }
      return { earnedXp: safeEarnedXp };
    },
    [persistProfileToCloud, showXpToast, checkAndTriggerBadgeUnlock, recordXpHistoryEntry]
  );

  const awardDailyStreakBonus = useCallback(async () => {
    if (streakClaimInFlightRef.current) return 0;
    const current = normalizeForToday(profileRef.current);
    const today = getTodayDateKey();
    if (current.streakXpDate === today) return 0;

    streakClaimInFlightRef.current = true;
    try {
      const signedIn = Boolean(userRef.current?.uid);
      const earnedXp = XP_RULES.DAILY_STREAK_BONUS;
      const liveStreak = Math.max(
        1,
        getCurrentLocalStreak(userRef.current?.uid || 'guest')
      );
      const next: StoredUsageProfile = {
        ...current,
        studyXp: clampInt(current.studyXp + earnedXp, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
        streakXpDate: today,
      };

      recordXpHistoryEntry({
        amount: earnedXp,
        source: 'daily_streak',
        title: 'Daily Study Streak Bonus',
        detail:
          liveStreak > 1
            ? `Day ${liveStreak} consecutive study streak · Daily XP reward`
            : 'Daily login & study streak reward',
        dateKey: today,
      });
      showXpToast(earnedXp, `Daily Study Streak Bonus (Day ${liveStreak})!`);
      checkAndTriggerBadgeUnlock(current.studyXp, next.studyXp);

      const verifiedTier: SignedInTier =
        activePlanRef.current === 'pro' || activePlanRef.current === 'plus'
          ? activePlanRef.current
          : 'free';

      if (!signedIn) {
        profileRef.current = next;
        setProfile(next);
        writeGuestProfile(next);
      } else {
        const syncedNext: StoredUsageProfile = { ...next, storedLevel: verifiedTier };
        profileRef.current = syncedNext;
        setProfile(syncedNext);
        await persistProfileToCloud(syncedNext, verifiedTier);
      }

      return earnedXp;
    } finally {
      streakClaimInFlightRef.current = false;
    }
  }, [persistProfileToCloud, showXpToast, checkAndTriggerBadgeUnlock, recordXpHistoryEntry]);

  const awardAppReviewBonus = useCallback(async () => {
    const current = normalizeForToday(profileRef.current);
    // Strictly one-time per account — never award again even if user edits or re-submits review
    if (current.reviewXpBonusClaimed) {
      return { awarded: false, earnedXp: 0 };
    }

    const signedIn = Boolean(userRef.current?.uid);
    const earnedXp = XP_RULES.REVIEW_BONUS;
    const verifiedTier: SignedInTier =
      activePlanRef.current === 'pro' || activePlanRef.current === 'plus'
        ? activePlanRef.current
        : 'free';

    const next: StoredUsageProfile = {
      ...current,
      storedLevel: signedIn ? verifiedTier : current.storedLevel,
      studyXp: clampInt(current.studyXp + earnedXp, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
      reviewXpBonusClaimed: true,
    };

    profileRef.current = next;
    setProfile(next);

    if (!signedIn) {
      writeGuestProfile(next);
    } else {
      await persistProfileToCloud(next, verifiedTier);
    }

    recordXpHistoryEntry({
      amount: earnedXp,
      source: 'app_review',
      title: 'App Review Bonus (One-Time)',
      detail: 'Submitted rating & review for NIRAJ SmartStudy AI',
    });
    checkAndTriggerBadgeUnlock(current.studyXp, next.studyXp);
    showXpToast(earnedXp, 'App Review Bonus (One-Time)!');

    return { awarded: true, earnedXp };
  }, [persistProfileToCloud, showXpToast, checkAndTriggerBadgeUnlock, recordXpHistoryEntry]);

  // Automatically award daily login/study streak XP (+30 XP) once per day after profile loads
  useEffect(() => {
    if (!ready) return;
    const today = getTodayDateKey();
    if (profileRef.current.streakXpDate !== today) {
      awardDailyStreakBonus().catch(() => {});
    }
  }, [ready, uid, awardDailyStreakBonus]);

  // One-Time Welcome & Membership XP Bonuses:
  // - Guest Account Login: +30 XP (one-time)
  // - Google Account Login: +50 XP (one-time)
  // - Plus Membership Activation: +200 XP (one-time)
  // - Pro Membership Activation: +500 XP (one-time; excludes automatic Level 10 free weekly reward)
  useEffect(() => {
    if (!ready || bonusClaimInFlightRef.current) return;
    const current = normalizeForToday(profileRef.current);

    if (!uid) {
      if (!current.guestWelcomeBonusClaimed) {
        bonusClaimInFlightRef.current = true;
        const earned = XP_RULES.GUEST_WELCOME_BONUS;
        const next: StoredUsageProfile = {
          ...current,
          studyXp: clampInt(current.studyXp + earned, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
          guestWelcomeBonusClaimed: true,
        };
        profileRef.current = next;
        setProfile(next);
        writeGuestProfile(next);
        recordXpHistoryEntry({
          amount: earned,
          source: 'guest_welcome',
          title: 'Guest Welcome Bonus (One-Time)',
          detail: 'Started studying on NIRAJ SmartStudy AI',
        });
        checkAndTriggerBadgeUnlock(current.studyXp, next.studyXp);
        showXpToast(earned, 'Guest Welcome Bonus (One-Time)!');
        bonusClaimInFlightRef.current = false;
      }
      return;
    }

    if (!membershipReady) return;

    let bonusToAdd = 0;
    let bonusLabel = '';
    const nextFlags: Partial<StoredUsageProfile> = {};
    const pendingHistoryEntries: Array<Omit<XpHistoryEntry, 'id' | 'dateKey' | 'timestamp'>> = [];

    if (!current.googleWelcomeBonusClaimed) {
      bonusToAdd += XP_RULES.GOOGLE_WELCOME_BONUS;
      bonusLabel = 'Google Login Welcome Bonus (One-Time)!';
      nextFlags.googleWelcomeBonusClaimed = true;
      pendingHistoryEntries.push({
        amount: XP_RULES.GOOGLE_WELCOME_BONUS,
        source: 'google_welcome',
        title: 'Google Sign-In Bonus (One-Time)',
        detail: 'Signed in with Google account for cloud sync',
      });
    }

    const isPaidOrAdminPlan = subscription?.paymentProvider !== 'level10_reward';
    if (activePlan === 'plus' && !current.plusXpBonusClaimed) {
      bonusToAdd += XP_RULES.PLUS_MEMBERSHIP_BONUS;
      bonusLabel = bonusLabel
        ? 'Google + Plus Membership XP Bonus!'
        : 'Plus Membership Activation Bonus (+200 XP)!';
      nextFlags.plusXpBonusClaimed = true;
      pendingHistoryEntries.push({
        amount: XP_RULES.PLUS_MEMBERSHIP_BONUS,
        source: 'plus_bonus',
        title: 'Plus Membership Activation Bonus',
        detail: 'One-time reward for activating Plus Plan',
      });
    } else if (activePlan === 'pro' && isPaidOrAdminPlan && !current.proXpBonusClaimed) {
      bonusToAdd += XP_RULES.PRO_MEMBERSHIP_BONUS;
      bonusLabel = bonusLabel
        ? 'Google + Pro Membership XP Bonus!'
        : 'Pro Membership Activation Bonus (+500 XP)!';
      nextFlags.proXpBonusClaimed = true;
      pendingHistoryEntries.push({
        amount: XP_RULES.PRO_MEMBERSHIP_BONUS,
        source: 'pro_bonus',
        title: 'Pro Membership Activation Bonus',
        detail: 'One-time reward for activating Pro Plan',
      });
    }

    if (bonusToAdd <= 0) return;

    bonusClaimInFlightRef.current = true;
    const verifiedTier: SignedInTier =
      activePlan === 'pro' || activePlan === 'plus' ? activePlan : 'free';
    const next: StoredUsageProfile = {
      ...current,
      ...nextFlags,
      storedLevel: verifiedTier,
      studyXp: clampInt(current.studyXp + bonusToAdd, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
    };
    profileRef.current = next;
    setProfile(next);

    persistProfileToCloud(next, verifiedTier)
      .then(() => {
        pendingHistoryEntries.forEach((item) => recordXpHistoryEntry(item));
        checkAndTriggerBadgeUnlock(current.studyXp, next.studyXp);
        showXpToast(bonusToAdd, bonusLabel);
      })
      .catch(() => {})
      .finally(() => {
        bonusClaimInFlightRef.current = false;
      });
  }, [
    ready,
    uid,
    membershipReady,
    activePlan,
    subscription?.paymentProvider,
    persistProfileToCloud,
    checkAndTriggerBadgeUnlock,
    showXpToast,
    recordXpHistoryEntry,
  ]);

  // Level 10 (25,000+ XP) Automatic 1-Week (7 Days) FREE Weekly Plus & Pro Membership Reward
  useEffect(() => {
    if (!ready || !membershipReady || !uid || !user?.emailVerified) return;
    if (profile.studyXp < XP_RULES.LEVEL_10_MIN_XP) return;
    if (profile.level10WeeklyRewardClaimed) return;
    if (level10ClaimInFlightRef.current) return;
    // Do not overwrite an already-active paid/admin Pro subscription
    if (
      activePlan === 'pro' &&
      subscription?.status === 'active' &&
      subscription?.paymentProvider !== 'level10_reward'
    ) {
      return;
    }

    level10ClaimInFlightRef.current = true;
    const prevTier: UserTier = activePlan;

    (async () => {
      try {
        // Ensure Firestore users/{uid} has totalPoints >= 25000 before the atomic batch executes
        await persistProfileToCloud(profileRef.current, activePlan === 'plus' ? 'plus' : 'free');

        const now = new Date();
        const expires = new Date(
          now.getTime() + XP_RULES.LEVEL_10_REWARD_DAYS * 24 * 60 * 60 * 1000
        );
        const nowIso = now.toISOString();
        const expiresIso = expires.toISOString();

        const batch = writeBatch(db);
        const userRefDoc = doc(db, 'users', uid);
        const subRefDoc = doc(db, 'userSubscriptions', uid);
        const notifRefDoc = doc(collection(db, 'userNotifications'));

        batch.update(userRefDoc, {
          level10WeeklyRewardClaimed: true,
          level10RewardClaimedAt: nowIso,
          lastActive: serverTimestamp(),
        });

        const subPayload: Record<string, unknown> = {
          userId: uid,
          plan: 'pro',
          billingCycle: 'weekly',
          status: 'active',
          paymentStatus: 'admin_granted',
          paymentProvider: 'level10_reward',
          paymentReference: 'LEVEL10_FREE_WEEKLY_7D',
          amountPaidInr: 0,
          startsAt: nowIso,
          expiresAt: expiresIso,
          updatedAt: serverTimestamp(),
        };
        if (user.email && EMAIL_REGEX.test(user.email)) {
          subPayload.email = user.email;
        }
        batch.set(subRefDoc, subPayload);

        batch.set(notifRefDoc, {
          userId: uid,
          type: 'level10_reward',
          title: 'Level 10 Reward: 1 Week FREE Plus & Pro!',
          message:
            'Congratulations on reaching Level 10 (25,000+ XP)! Your 1-Week (7 Days) FREE Weekly Plus & Pro Membership is now active automatically.',
          relatedId: 'LEVEL10_FREE_WEEKLY_7D',
          read: false,
          createdAt: serverTimestamp(),
        });

        await batch.commit();

        const updatedProfile: StoredUsageProfile = {
          ...profileRef.current,
          storedLevel: 'pro',
          level10WeeklyRewardClaimed: true,
        };
        profileRef.current = updatedProfile;
        setProfile(updatedProfile);

        triggerLevelUp(
          prevTier,
          'pro',
          'Level 10 Achieved (25,000+ XP)! Your 1-Week (7 Days) FREE Weekly Plus & Pro Membership is now active automatically!'
        );
      } catch (err) {
        console.warn('Could not auto-activate Level 10 weekly reward:', err);
      } finally {
        level10ClaimInFlightRef.current = false;
      }
    })();
  }, [
    ready,
    membershipReady,
    uid,
    user,
    profile.studyXp,
    profile.level10WeeklyRewardClaimed,
    activePlan,
    subscription,
    persistProfileToCloud,
    triggerLevelUp,
  ]);

  // Listen for custom study note / streak events dispatched by studyUtils
  useEffect(() => {
    const onNoteSaved = () => {
      awardNoteSaved().catch(() => {});
    };
    const onStreakRecorded = () => {
      awardDailyStreakBonus().catch(() => {});
    };
    const onStreakUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ streak?: number; broken?: boolean }>)?.detail;
      if (detail && !detail.broken && (detail.streak ?? 0) > 0) {
        awardDailyStreakBonus().catch(() => {});
      }
    };
    window.addEventListener('niraj-xp-note-saved', onNoteSaved);
    window.addEventListener('niraj-xp-streak-active', onStreakRecorded);
    window.addEventListener('niraj-streak-updated', onStreakUpdated);
    return () => {
      window.removeEventListener('niraj-xp-note-saved', onNoteSaved);
      window.removeEventListener('niraj-xp-streak-active', onStreakRecorded);
      window.removeEventListener('niraj-streak-updated', onStreakUpdated);
    };
  }, [awardNoteSaved, awardDailyStreakBonus]);

  // Debounced heartbeat to sync live Google & Guest user stats for Admin Panel tracking
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      const activeGuest = guestIdentityRef.current;
      const liveStreak = Math.max(
        0,
        Math.floor(getCurrentLocalStreak(user ? user.uid : 'guest'))
      );

      const resolvedGoogleName = googleDisplayName || user?.displayName || 'Student';
      const resolvedGooglePhoto = googlePhotoURL || user?.photoURL || null;

      const deviceInfo = getDeviceInfoSnapshot();
      const trafficInfo = getTrafficSourceSnapshot();
      const guestNotesCountForGate = user ? 0 : clampInt(getGuestNotes().length, 0, 100000);
      const isBot = !user && isLikelyBotUserAgent();
      const hasRealGuestActivity =
        profile.studyXp > 0 ||
        profile.quizzesCompleted > 0 ||
        guestNotesCountForGate > 0 ||
        dailyUsed > 0 ||
        usageTime.dailyTimeSec >= 12;
      const isGuestEligibleForCloudSync =
        Boolean(user) ||
        (!isBot &&
          (hasRealGuestActivity ||
            guestEngagementUnlocked ||
            (hasUserInteractedRef.current && Date.now() - pageMountMsRef.current >= 12_000)));

      const buildCleanCloudMeta = (): Record<string, string> => {
        const meta: Record<string, string> = {};
        if (deviceInfo.deviceId) meta.deviceId = clampString(deviceInfo.deviceId, 32);
        if (deviceInfo.deviceKey) meta.deviceKey = clampString(deviceInfo.deviceKey, 24);
        if (deviceInfo.deviceLabel) meta.deviceLabel = clampString(deviceInfo.deviceLabel, 64);
        if (deviceInfo.os) meta.os = clampString(deviceInfo.os, 48);
        if (deviceInfo.browser) meta.browser = clampString(deviceInfo.browser, 36);
        if (deviceInfo.region) meta.region = clampString(deviceInfo.region, 64);
        if (deviceInfo.city) meta.city = clampString(deviceInfo.city, 64);
        if (deviceInfo.country) meta.country = clampString(deviceInfo.country, 64);
        if (trafficInfo.trafficSource) meta.trafficSource = clampString(trafficInfo.trafficSource, 40);
        if (trafficInfo.referrerHost) meta.referrerHost = clampString(trafficInfo.referrerHost, 80);
        if (trafficInfo.utmSource) meta.utmSource = clampString(trafficInfo.utmSource, 60);
        if (trafficInfo.utmMedium) meta.utmMedium = clampString(trafficInfo.utmMedium, 60);
        if (trafficInfo.utmCampaign) meta.utmCampaign = clampString(trafficInfo.utmCampaign, 80);
        if (trafficInfo.entryPath) meta.entryPath = clampString(trafficInfo.entryPath, 120);
        return meta;
      };

      const payload = user
        ? {
            id: user.uid,
            accountType: 'google',
            displayName: resolvedGoogleName,
            email: user.email || null,
            photoURL: resolvedGooglePhoto,
            joinedAt:
              profile.joinedAt ||
              (user.metadata?.creationTime
                ? new Date(user.metadata.creationTime).toISOString()
                : new Date().toISOString()),
            lastActiveAt: new Date().toISOString(),
            studyXp: profile.studyXp,
            dailyUsed,
            dailyUsageDate: todayKey,
            quizzesCompleted: profile.quizzesCompleted,
            avgQuizAccuracy,
            streak: liveStreak,
            dailyTimeDate: usageTime.dailyTimeDate,
            dailyTimeSec: usageTime.dailyTimeSec,
            weeklyTimeSec: usageTime.weeklyTimeSec,
            monthlyTimeSec: usageTime.monthlyTimeSec,
            ...deviceInfo,
            ...trafficInfo,
          }
        : {
            id: activeGuest.id,
            accountType: 'guest',
            displayName: activeGuest.username,
            email: null,
            photoURL: activeGuest.photoURL || null,
            joinedAt: activeGuest.joinedAt,
            lastActiveAt: new Date().toISOString(),
            studyXp: profile.studyXp,
            dailyUsed,
            dailyUsageDate: todayKey,
            quizzesCompleted: profile.quizzesCompleted,
            avgQuizAccuracy,
            streak: liveStreak,
            notesCount: guestNotesCountForGate,
            dailyTimeDate: usageTime.dailyTimeDate,
            dailyTimeSec: usageTime.dailyTimeSec,
            weeklyTimeSec: usageTime.weeklyTimeSec,
            monthlyTimeSec: usageTime.monthlyTimeSec,
            ...deviceInfo,
            ...trafficInfo,
          };

      if (isGuestEligibleForCloudSync) {
        fetch('/api/users/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(() => {
          // Non-blocking background sync
        });
      }

      // Refresh cached approx device location, IndexedDB device lock & offline brain in the background
      void hydratePersistentDeviceIdentity();
      void fetchAndCacheDeviceGeo();
      void syncOfflineBrainFromServer();

      // Keep public Top 100 XP Leaderboard synced (skip bots/empty bounce guests)
      if (user || (isGuestEligibleForCloudSync && profile.studyXp > 0)) {
        const lbEntryId = user ? user.uid : activeGuest.id;
        const lbName = user ? resolvedGoogleName : activeGuest.username;
        const lbPhoto = user ? resolvedGooglePhoto || '' : activeGuest.photoURL || '';
        const lbSignature = [lbEntryId, lbName, profile.studyXp, liveStreak, lbPhoto].join('|');
        if (lastLeaderboardSignatureRef.current !== lbSignature) {
          lastLeaderboardSignatureRef.current = lbSignature;
          syncUserToLeaderboard({
            entryId: lbEntryId,
            displayName: lbName,
            accountType: user ? 'google' : 'guest',
            studyXp: profile.studyXp,
            streak: liveStreak,
            photoURL: user ? resolvedGooglePhoto : activeGuest.photoURL || null,
          }).catch(() => {});
        }
      }

      // Keep Google user's usage time + device/source metadata synced to Firestore
      if (user && usageTime.dailyTimeSec > 0 && cloudDocExistsRef.current === true) {
        const meta = buildCleanCloudMeta();
        updateDoc(doc(db, 'users', user.uid), {
          dailyTimeDate: usageTime.dailyTimeDate,
          dailyTimeSec: clampInt(usageTime.dailyTimeSec, 0, 86400),
          weeklyTimeSec: clampInt(usageTime.weeklyTimeSec, 0, 604800),
          monthlyTimeSec: clampInt(usageTime.monthlyTimeSec, 0, 2678400),
          lastActive: serverTimestamp(),
          ...meta,
        }).catch(() => {
          // Fallback without optional fields if doc already has immutable trafficSource
          updateDoc(doc(db, 'users', user.uid), {
            dailyTimeDate: usageTime.dailyTimeDate,
            dailyTimeSec: clampInt(usageTime.dailyTimeSec, 0, 86400),
            weeklyTimeSec: clampInt(usageTime.weeklyTimeSec, 0, 604800),
            monthlyTimeSec: clampInt(usageTime.monthlyTimeSec, 0, 2678400),
            lastActive: serverTimestamp(),
          }).catch(() => {});
        });
      }

      // Sync Guest sessions to Firestore /guestSessions/{guestId} ONLY for real engaged humans (blocks preview bots/crawlers)
      if (!user && isGuestEligibleForCloudSync) {
        const guestNotesCount = guestNotesCountForGate;
        const guestSignature = [
          activeGuest.id,
          activeGuest.username,
          profile.studyXp,
          profile.quizzesCompleted,
          avgQuizAccuracy,
          liveStreak,
          guestNotesCount,
          todayKey,
          dailyUsed,
          usageTime.dailyTimeDate,
          Math.floor(usageTime.dailyTimeSec / 60),
          trafficInfo.trafficSource,
          deviceInfo.city,
          deviceInfo.region,
        ].join('|');

        if (lastGuestCloudSignatureRef.current !== guestSignature) {
          lastGuestCloudSignatureRef.current = guestSignature;
          const guestDocRef = doc(db, 'guestSessions', activeGuest.id);
          const cleanMeta = buildCleanCloudMeta();
          const createPayload = {
            guestId: activeGuest.id,
            displayName: activeGuest.username,
            joinedAt: activeGuest.joinedAt,
            lastActive: serverTimestamp(),
            studyXp: clampInt(profile.studyXp, 0, PROFILE_LIMITS.MAX_TOTAL_POINTS),
            quizzesCompleted: clampInt(profile.quizzesCompleted, 0, PROFILE_LIMITS.MAX_QUIZZES_COMPLETED),
            avgQuizAccuracy: clampInt(avgQuizAccuracy, 0, 100),
            streak: liveStreak,
            notesCount: guestNotesCount,
            dailyUsageDate: todayKey,
            dailyUsageCount: clampInt(dailyUsed, 0, PROFILE_LIMITS.MAX_DAILY_USAGE),
            dailyTimeDate: usageTime.dailyTimeDate,
            dailyTimeSec: clampInt(usageTime.dailyTimeSec, 0, 86400),
            weeklyTimeSec: clampInt(usageTime.weeklyTimeSec, 0, 604800),
            monthlyTimeSec: clampInt(usageTime.monthlyTimeSec, 0, 2678400),
            ...cleanMeta,
          };
          const updatePayload = {
            displayName: activeGuest.username,
            lastActive: serverTimestamp(),
            studyXp: createPayload.studyXp,
            quizzesCompleted: createPayload.quizzesCompleted,
            avgQuizAccuracy: createPayload.avgQuizAccuracy,
            streak: createPayload.streak,
            notesCount: createPayload.notesCount,
            dailyUsageDate: createPayload.dailyUsageDate,
            dailyUsageCount: createPayload.dailyUsageCount,
            dailyTimeDate: createPayload.dailyTimeDate,
            dailyTimeSec: createPayload.dailyTimeSec,
            weeklyTimeSec: createPayload.weeklyTimeSec,
            monthlyTimeSec: createPayload.monthlyTimeSec,
            ...cleanMeta,
          };

          const alreadyCreated = (() => {
            try {
              return localStorage.getItem(GUEST_CLOUD_SYNCED_KEY) === activeGuest.id;
            } catch {
              return false;
            }
          })();

          const markCreated = () => {
            try {
              localStorage.setItem(GUEST_CLOUD_SYNCED_KEY, activeGuest.id);
            } catch {
              // Ignore storage quota errors
            }
          };

          (async () => {
            try {
              if (alreadyCreated) {
                await updateDoc(guestDocRef, updatePayload);
              } else {
                await setDoc(guestDocRef, createPayload);
                markCreated();
              }
            } catch {
              // Fallback without immutable traffic fields in case doc already locked a prior source
              try {
                const safeUpdate: Record<string, unknown> = { ...updatePayload };
                delete safeUpdate.trafficSource;
                delete safeUpdate.referrerHost;
                delete safeUpdate.utmSource;
                delete safeUpdate.utmMedium;
                delete safeUpdate.utmCampaign;
                delete safeUpdate.entryPath;
                if (alreadyCreated) {
                  await updateDoc(guestDocRef, safeUpdate);
                } else {
                  await updateDoc(guestDocRef, safeUpdate);
                  markCreated();
                }
              } catch {
                try {
                  await setDoc(guestDocRef, createPayload);
                  markCreated();
                } catch {
                  // Non-blocking background sync
                }
              }
            }
          })();
        }
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [
    ready,
    user,
    googleDisplayName,
    googlePhotoURL,
    guestIdentity.id,
    guestIdentity.username,
    guestIdentity.photoURL,
    profile.joinedAt,
    profile.studyXp,
    profile.quizzesCompleted,
    avgQuizAccuracy,
    dailyUsed,
    todayKey,
    usageTime.dailyTimeDate,
    usageTime.dailyTimeSec,
    usageTime.weeklyTimeSec,
    usageTime.monthlyTimeSec,
    guestEngagementUnlocked,
  ]);

  return (
    <UsageLimitContext.Provider
      value={{
        ready,
        isGuest,
        isBlocked,
        blockedReason,
        usageTime,
        guestId: guestIdentity.id,
        guestUsername: guestIdentity.username,
        guestPhotoURL: guestIdentity.photoURL || guestIdentity.photoFallbackDataUrl || null,
        updateGuestUsername,
        updateGuestPhoto,
        removeGuestPhoto,
        generateUniqueGuestUsername,
        tier,
        tierInfo,
        nextTier,
        studyXp: profile.studyXp,
        currentBadge,
        nextBadge,
        xpToNextBadge,
        badgeProgressPercent,
        quizzesCompleted: profile.quizzesCompleted,
        avgQuizAccuracy,
        dailyLimit,
        dailyUsed,
        dailyRemaining,
        usagePercent,
        resetCountdown,
        limitModalOpen,
        limitModalFeature,
        openLimitModal,
        closeLimitModal,
        badgesModalOpen,
        openBadgesModal,
        closeBadgesModal,
        levelUpEvent,
        dismissLevelUp,
        badgeUnlockEvent,
        dismissBadgeUnlock,
        xpToast,
        hasFeatureAccess,
        upgradeToTier,
        awardQuizCompletion,
        awardNoteSaved,
        awardPlayLearnXp,
        awardQuestionScan,
        awardGamificationBonus,
        awardDailyStreakBonus,
        awardAppReviewBonus,
        reviewXpBonusClaimed: Boolean(profile.reviewXpBonusClaimed),
        level10WeeklyRewardClaimed: Boolean(profile.level10WeeklyRewardClaimed),
        xpHistory,
        todayEarnedXp: xpHistory
          .filter((entry) => entry.dateKey === todayKey)
          .reduce((sum, entry) => sum + entry.amount, 0),
        dailyStreakXpClaimedToday: profile.streakXpDate === todayKey,
      }}
    >
      {children}
    </UsageLimitContext.Provider>
  );
};

export function useUsageLimits(): UsageLimitContextValue {
  const ctx = useContext(UsageLimitContext);
  if (!ctx) {
    throw new Error('useUsageLimits must be used within a UsageLimitProvider');
  }
  return ctx;
}
