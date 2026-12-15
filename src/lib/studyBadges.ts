export interface StudyBadgeLevel {
  level: number;
  title: string;
  badgeName: string;
  minXp: number;
  xpLabel: string;
  accentText: string;
  unlockedCardClass: string;
  currentRingClass: string;
  progressBarClass: string;
}

export const STUDY_BADGE_LEVELS: StudyBadgeLevel[] = [
  {
    level: 1,
    title: 'Beginner Student',
    badgeName: 'Bronze Shield Badge',
    minXp: 0,
    xpLabel: '0 XP',
    accentText: 'text-amber-700 dark:text-amber-400',
    unlockedCardClass:
      'bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/60',
    currentRingClass: 'ring-2 ring-amber-500/60',
    progressBarClass: 'bg-amber-600',
  },
  {
    level: 2,
    title: 'Curious Learner',
    badgeName: 'Silver Wing Badge',
    minXp: 500,
    xpLabel: '500 XP',
    accentText: 'text-slate-600 dark:text-slate-300',
    unlockedCardClass:
      'bg-slate-100/90 dark:bg-slate-800/50 border-slate-300 dark:border-slate-600',
    currentRingClass: 'ring-2 ring-slate-400/70',
    progressBarClass: 'bg-slate-500',
  },
  {
    level: 3,
    title: 'Active Reader',
    badgeName: 'Gold Star Badge',
    minXp: 1200,
    xpLabel: '1,200 XP',
    accentText: 'text-yellow-700 dark:text-yellow-400',
    unlockedCardClass:
      'bg-yellow-50/90 dark:bg-yellow-950/25 border-yellow-300 dark:border-yellow-700/60',
    currentRingClass: 'ring-2 ring-yellow-500/70',
    progressBarClass: 'bg-yellow-500',
  },
  {
    level: 4,
    title: 'Focused Scholar',
    badgeName: 'Emerald Crest Badge',
    minXp: 2500,
    xpLabel: '2,500 XP',
    accentText: 'text-emerald-700 dark:text-emerald-400',
    unlockedCardClass:
      'bg-emerald-50/85 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60',
    currentRingClass: 'ring-2 ring-emerald-500/70',
    progressBarClass: 'bg-emerald-600',
  },
  {
    level: 5,
    title: 'Quiz Challenger',
    badgeName: 'Purple Crown Badge',
    minXp: 4500,
    xpLabel: '4,500 XP',
    accentText: 'text-purple-700 dark:text-purple-400',
    unlockedCardClass:
      'bg-purple-50/85 dark:bg-purple-950/25 border-purple-200 dark:border-purple-800/60',
    currentRingClass: 'ring-2 ring-purple-500/70',
    progressBarClass: 'bg-purple-600',
  },
  {
    level: 6,
    title: 'Knowledge Seeker',
    badgeName: 'Magenta Gem Badge',
    minXp: 7000,
    xpLabel: '7,000 XP',
    accentText: 'text-fuchsia-700 dark:text-fuchsia-400',
    unlockedCardClass:
      'bg-fuchsia-50/85 dark:bg-fuchsia-950/25 border-fuchsia-200 dark:border-fuchsia-800/60',
    currentRingClass: 'ring-2 ring-fuchsia-500/70',
    progressBarClass: 'bg-fuchsia-600',
  },
  {
    level: 7,
    title: 'Smart Achiever',
    badgeName: 'Royal Blue Medal Badge',
    minXp: 10500,
    xpLabel: '10,500 XP',
    accentText: 'text-blue-700 dark:text-blue-400',
    unlockedCardClass:
      'bg-blue-50/85 dark:bg-blue-950/25 border-blue-200 dark:border-blue-800/60',
    currentRingClass: 'ring-2 ring-blue-500/70',
    progressBarClass: 'bg-blue-600',
  },
  {
    level: 8,
    title: 'Top Performer',
    badgeName: 'Lime Champion Badge',
    minXp: 14500,
    xpLabel: '14,500 XP',
    accentText: 'text-lime-700 dark:text-lime-400',
    unlockedCardClass:
      'bg-lime-50/85 dark:bg-lime-950/25 border-lime-300 dark:border-lime-800/60',
    currentRingClass: 'ring-2 ring-lime-500/70',
    progressBarClass: 'bg-lime-600',
  },
  {
    level: 9,
    title: 'Brilliant Mind',
    badgeName: 'Diamond Halo Badge',
    minXp: 19000,
    xpLabel: '19,000 XP',
    accentText: 'text-cyan-700 dark:text-cyan-400',
    unlockedCardClass:
      'bg-cyan-50/85 dark:bg-cyan-950/25 border-cyan-200 dark:border-cyan-800/60',
    currentRingClass: 'ring-2 ring-cyan-500/70',
    progressBarClass: 'bg-cyan-500',
  },
  {
    level: 10,
    title: 'Master Student',
    badgeName: 'Golden Imperial Trophy Badge',
    minXp: 25000,
    xpLabel: '25,000+ XP',
    accentText: 'text-amber-600 dark:text-amber-300',
    unlockedCardClass:
      'bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 dark:from-amber-950/40 dark:via-yellow-950/25 dark:to-orange-950/30 border-amber-300 dark:border-amber-600/70',
    currentRingClass: 'ring-2 ring-amber-400',
    progressBarClass: 'bg-amber-500',
  },
];

export function getStudyBadgeProgress(studyXp: number): {
  currentBadge: StudyBadgeLevel;
  nextBadge: StudyBadgeLevel | null;
  xpToNextLevel: number;
  progressPercent: number;
  unlockedCount: number;
} {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(studyXp) ? studyXp : 0));
  let currentIndex = 0;
  for (let i = 0; i < STUDY_BADGE_LEVELS.length; i++) {
    if (safeXp >= STUDY_BADGE_LEVELS[i].minXp) {
      currentIndex = i;
    } else {
      break;
    }
  }

  const currentBadge = STUDY_BADGE_LEVELS[currentIndex];
  const nextBadge =
    currentIndex < STUDY_BADGE_LEVELS.length - 1 ? STUDY_BADGE_LEVELS[currentIndex + 1] : null;

  if (!nextBadge) {
    return {
      currentBadge,
      nextBadge: null,
      xpToNextLevel: 0,
      progressPercent: 100,
      unlockedCount: STUDY_BADGE_LEVELS.length,
    };
  }

  const span = Math.max(1, nextBadge.minXp - currentBadge.minXp);
  const gained = Math.max(0, safeXp - currentBadge.minXp);
  const xpToNextLevel = Math.max(0, nextBadge.minXp - safeXp);
  const progressPercent = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));

  return {
    currentBadge,
    nextBadge,
    xpToNextLevel,
    progressPercent,
    unlockedCount: currentIndex + 1,
  };
}
