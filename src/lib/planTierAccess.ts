import type { User } from 'firebase/auth';
import type { MembershipPlanId, PlanFeatureKey } from './membershipConfig';
import { FOUNDER_VOICE_ID, type VoiceProfile } from './voiceCatalog';
import { isVerifiedOwnerUser } from './ownerConfig';

export type RequiredPlanTier = 'free' | 'plus' | 'pro';

const FREE_VOICE_IDS = new Set<string>([
  FOUNDER_VOICE_ID, // Developer / Founder NIRAJ VOICE — always FREE for all users
  'indian_male_teacher_1',
  'indian_female_teacher_1',
  'man_arjun_madhur',
  'woman_kavita_graceful',
  'orig_friendly_indian_male_teacher',
  'orig_calm_educational_narrator',
]);

const PLUS_VOICE_IDS = new Set<string>([
  'indian_male_teacher_2',
  'indian_female_teacher_2',
  'man_vikram_bold',
  'girl_ananya_sweet',
  'woman_priya_mahila',
  'kid_chotu_boy',
  'cartoon_tinku_fun',
  'orig_indian_female_educator',
  'orig_friendly_female_tutor',
  'orig_clear_mathematics_teacher',
  'orig_deep_indian_male_educator',
  'global_indian_english_narrator',
  'global_american_male',
]);

const PRO_VOICE_IDS = new Set<string>([
  'indian_male_teacher_3',
  'indian_female_teacher_3',
  'man_raghav_deep',
  'girl_riya_cheerful',
  'kid_munni_girl',
  'cartoon_mimi_cute',
  'orig_powerful_motivational_speaker',
  'orig_professional_indian_narrator',
  'orig_expressive_storytelling_voice',
  'orig_indian_documentary_narrator',
  'global_american_female',
  'global_british_male',
  'global_british_female',
  'global_australian_male',
  'global_international_female',
]);

/**
 * Resolves the effective plan tier for feature gating.
 * The verified Founder / Owner Gmail always receives full Pro access.
 */
export function resolveEffectivePlanTier(
  activePlan: MembershipPlanId,
  user?: User | null
): MembershipPlanId {
  if (isVerifiedOwnerUser(user)) return 'pro';
  return activePlan;
}

export function isPlusOrHigher(plan: MembershipPlanId): boolean {
  return plan === 'plus' || plan === 'pro';
}

export function isProPlan(plan: MembershipPlanId): boolean {
  return plan === 'pro';
}

export interface VoicePlanAccess {
  allowed: boolean;
  requiredPlan: RequiredPlanTier;
  tierLabel: string;
  upgradeMessage: string;
}

/**
 * Determines which membership tier unlocks a given voice in AI Voice Studio:
 * - Free: Developer NIRAJ VOICE + starter Indian Male/Female/Teacher/Narrator voices
 * - Plus: Popular expressive voices (Girls, Mahila, Bold Purush, Kids, Cartoon, Teachers, Indian/US English)
 * - Pro: Finest premium voices (Deep Royal Purush, Cheerful Girl, Cute Kids/Cartoon, Motivational/Documentary, Global UK/AU/Intl)
 */
export function getVoicePlanAccess(
  voice: VoiceProfile,
  effectivePlan: MembershipPlanId,
  hasFeature?: (f: PlanFeatureKey) => boolean
): VoicePlanAccess {
  // 1. Free voices (includes Developer NIRAJ VOICE for every user)
  if (FREE_VOICE_IDS.has(voice.id) || voice.isFounderDefault) {
    return {
      allowed: true,
      requiredPlan: 'free',
      tierLabel: 'Free',
      upgradeMessage: '',
    };
  }

  // 2. Pro flagship & premium studio voices
  if (PRO_VOICE_IDS.has(voice.id) || voice.category === 'global_voices' && !PLUS_VOICE_IDS.has(voice.id)) {
    const allowed =
      isProPlan(effectivePlan) &&
      (hasFeature ? hasFeature('voiceStudioGlobalPersonal') || effectivePlan === 'pro' : true);
    return {
      allowed,
      requiredPlan: 'pro',
      tierLabel: 'Pro',
      upgradeMessage:
        'Upgrade to Pro (₹99) to unlock our finest premium studio, motivational, storytelling, cartoon & Global Multilingual voices.',
    };
  }

  // 3. Plus voices (unlocked for Plus & Pro plans)
  if (
    PLUS_VOICE_IDS.has(voice.id) ||
    voice.category === 'indian_teachers' ||
    voice.category === 'original_ai' ||
    voice.category === 'men_purush' ||
    voice.category === 'girls_women' ||
    voice.category === 'kids_cartoon'
  ) {
    const allowed =
      isPlusOrHigher(effectivePlan) &&
      (hasFeature ? hasFeature('voiceStudioIndianOriginal') || effectivePlan === 'pro' : true);
    return {
      allowed,
      requiredPlan: 'plus',
      tierLabel: 'Plus',
      upgradeMessage:
        'Upgrade to Plus (₹49) or Pro (₹99) to unlock expressive Girls, Mahila, Purush, Kids, Cartoon & Indian Teacher voices.',
    };
  }

  // Default fallback -> Pro
  const allowed = isProPlan(effectivePlan);
  return {
    allowed,
    requiredPlan: 'pro',
    tierLabel: 'Pro',
    upgradeMessage: 'Upgrade to Pro (₹99) to unlock this premium voice.',
  };
}

export interface ScreenSharePlanAccess {
  allowed: boolean;
  isUnlimitedHd: boolean;
  maxSessionMinutes: number | null;
  tierLabel: string;
  upgradeMessage: string;
}

export function getScreenSharePlanAccess(
  effectivePlan: MembershipPlanId,
  hasFeature?: (f: PlanFeatureKey) => boolean
): ScreenSharePlanAccess {
  if (isProPlan(effectivePlan)) {
    return {
      allowed: true,
      isUnlimitedHd: true,
      maxSessionMinutes: null,
      tierLabel: 'Pro · Unlimited HD',
      upgradeMessage: '',
    };
  }
  if (
    effectivePlan === 'plus' &&
    (!hasFeature || hasFeature('liveScreenShare'))
  ) {
    return {
      allowed: true,
      isUnlimitedHd: false,
      maxSessionMinutes: 5,
      tierLabel: 'Plus · 5 min / session',
      upgradeMessage: 'Upgrade to Pro (₹99) for Unlimited HD Priority Live Screen Sharing.',
    };
  }
  return {
    allowed: false,
    isUnlimitedHd: false,
    maxSessionMinutes: 0,
    tierLabel: 'Plus / Pro Feature',
    upgradeMessage:
      'Live Screen Sharing is available on Plus (Standard 5-min sessions) and Pro (Unlimited HD Priority). Upgrade to unlock real-time AI screen guidance!',
  };
}

export interface PomodoroTimetablePlanAccess {
  canCustomizeDurations: boolean;
  maxAlarmTunes: number; // 2 for free/guest, 5 for plus/pro
  maxSubjects: number; // 4 for free/guest, 24 for plus/pro
  maxTimeSlots: number; // 4 for free/guest, 16 for plus/pro
  canPrintTimetable: boolean;
  canExportTimetable: boolean;
  canUseAmbientFocusMusic: boolean;
  canViewDetailedAnalytics: boolean;
  tierName: string;
}

export function getPomodoroTimetablePlanAccess(
  effectivePlan: MembershipPlanId,
  hasFeature?: (f: PlanFeatureKey) => boolean
): PomodoroTimetablePlanAccess {
  const hasPlus =
    isPlusOrHigher(effectivePlan) &&
    (!hasFeature || hasFeature('advancedPomodoroTimetable') || effectivePlan === 'pro');
  const hasPro =
    isProPlan(effectivePlan) &&
    (!hasFeature || hasFeature('proStudyFocusSuite') || effectivePlan === 'pro');

  if (hasPro) {
    return {
      canCustomizeDurations: true,
      maxAlarmTunes: 5,
      maxSubjects: 24,
      maxTimeSlots: 16,
      canPrintTimetable: true,
      canExportTimetable: true,
      canUseAmbientFocusMusic: true,
      canViewDetailedAnalytics: true,
      tierName: 'Pro Focus Suite',
    };
  }
  if (hasPlus) {
    return {
      canCustomizeDurations: true,
      maxAlarmTunes: 5,
      maxSubjects: 24,
      maxTimeSlots: 16,
      canPrintTimetable: true,
      canExportTimetable: false,
      canUseAmbientFocusMusic: false,
      canViewDetailedAnalytics: false,
      tierName: 'Plus Study Planner',
    };
  }
  return {
    canCustomizeDurations: false,
    maxAlarmTunes: 2,
    maxSubjects: 4,
    maxTimeSlots: 4,
    canPrintTimetable: false,
    canExportTimetable: false,
    canUseAmbientFocusMusic: false,
    canViewDetailedAnalytics: false,
    tierName: 'Free Starter',
  };
}

export interface SmartStoragePlanAccess {
  canCleanCacheAndTemp: boolean;
  canCleanDuplicatesAndVersions: boolean;
  canConfigureAutoRules: boolean;
  canExportAndImportBackup: boolean;
}

export function getSmartStoragePlanAccess(
  effectivePlan: MembershipPlanId,
  hasFeature?: (f: PlanFeatureKey) => boolean
): SmartStoragePlanAccess {
  const hasPlus =
    isPlusOrHigher(effectivePlan) &&
    (!hasFeature || hasFeature('smartStorageAdvanced') || effectivePlan === 'pro');
  const hasPro =
    isProPlan(effectivePlan) &&
    (!hasFeature || hasFeature('smartStorageBackup') || effectivePlan === 'pro');

  return {
    canCleanCacheAndTemp: true,
    canCleanDuplicatesAndVersions: hasPlus,
    canConfigureAutoRules: hasPlus,
    canExportAndImportBackup: hasPro,
  };
}
