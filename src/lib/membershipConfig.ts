/**
 * Dynamic Membership, Subscription, AI Credits & Feature Access Configuration
 * for NIRAJ SmartStudy AI (Guest | Free | Plus | Pro).
 *
 * Defaults here serve ONLY as initial fallback values when Firestore
 * `/subscriptionPlans/{planId}` has not yet been customized by Admin.
 * Every limit, credit balance, feature toggle, price, validity, and
 * comparison table label can be edited live from Admin Panel -> Subscriptions
 * and immediately takes effect across frontend & backend via Firestore.
 */

export type MembershipPlanId = 'guest' | 'free' | 'plus' | 'pro';
export type BillingCycle = 'weekly' | 'monthly' | 'yearly';

export type CreditActionKey =
  | 'aiTeacher'
  | 'scanSolve'
  | 'advancedSolver'
  | 'quizGenerate'
  | 'summarize'
  | 'translate'
  | 'liveCurrentAffairs'
  | 'voiceExplain'
  | 'studyDiagram'
  | 'studyDiagram3d';

export type PlanFeatureKey =
  | 'basicGk'
  | 'currentAffairs'
  | 'advancedCurrentAffairs'
  | 'aiTeacher'
  | 'advancedAiTeacher'
  | 'basicQuiz'
  | 'advancedQuiz'
  | 'mockTests'
  | 'pyqPractice'
  | 'scanSolve'
  | 'handwrittenMultiScan'
  | 'mathSolver'
  | 'advancedMathSolver'
  | 'scienceSolver'
  | 'advancedScienceSolver'
  | 'summaryGenerator'
  | 'advancedSummary'
  | 'cloudNotes'
  | 'pdfExport'
  | 'studyAnalytics'
  | 'detailedAnalytics'
  | 'translation'
  | 'advancedTranslation260'
  | 'adFree'
  | 'priorityProcessing'
  | 'earlyAccess'
  | 'prioritySupport'
  | 'studyDiagrams'
  | 'diagram3d'
  | 'voiceStudioIndianOriginal'
  | 'voiceStudioGlobalPersonal'
  | 'liveScreenShare'
  | 'advancedPomodoroTimetable'
  | 'proStudyFocusSuite'
  | 'smartStorageAdvanced'
  | 'smartStorageBackup';

export interface CreditCostMap {
  aiTeacher: number;
  scanSolve: number;
  advancedSolver: number;
  quizGenerate: number;
  summarize: number;
  translate: number;
  liveCurrentAffairs: number;
  voiceExplain: number;
  studyDiagram: number;
  studyDiagram3d: number;
}

export interface ComparisonRowLabels {
  basicGk: string;
  currentAffairs: string;
  aiTeacher: string;
  quiz: string;
  scanSolve: string;
  mathsSolver: string;
  scienceSolver: string;
  summary: string;
  notes: string;
  pdfExport: string;
  mockTests: string;
  studyAnalytics: string;
  translation: string;
  photoTranslation: string;
  voiceStudio: string;
  smartWhiteboard?: string;
  liveScreenShare: string;
  pomodoroTimetable: string;
  smartStorage: string;
  aiCredits: string;
  adFree: string;
}

export interface MembershipPlanConfig {
  planId: MembershipPlanId;
  name: string;
  badgeText: string;
  tagline: string;
  weeklyPriceInr?: number;
  monthlyPriceInr: number;
  yearlyPriceInr: number;
  validityDaysWeekly?: number;
  validityDaysMonthly: number;
  validityDaysYearly: number;
  dailyCredits: number;
  monthlyCredits: number;
  dailyScanLimit: number;
  dailyQuizLimit: number;
  maxQuizQuestions: number;
  dailyPdfLimit: number;
  dailyDiagramLimit?: number;
  daily3dDiagramLimit?: number;
  creditCosts: CreditCostMap;
  features: Record<PlanFeatureKey, boolean>;
  comparisonLabels: ComparisonRowLabels;
  highlights: string[];
  customFeatures: string[];
  public: boolean;
}

export interface UserSubscriptionRecord {
  userId: string;
  email?: string;
  plan: 'free' | 'plus' | 'pro';
  billingCycle: BillingCycle | 'none';
  status: 'active' | 'expired' | 'cancelled' | 'pending_payment' | 'payment_failed';
  paymentStatus: 'paid' | 'unpaid' | 'failed' | 'admin_granted' | 'refunded';
  paymentProvider?: string;
  paymentReference?: string;
  amountPaidInr?: number;
  couponCode?: string;
  startsAt?: string;
  expiresAt?: string;
  updatedAt?: string;
}

export interface PromoCouponRecord {
  code: string;
  discountPercent: number;
  applicablePlans: Array<'plus' | 'pro'>;
  applicableCycles?: BillingCycle[];
  active: boolean;
  maxUses: number;
  usedCount: number;
  expiresAt: string;
  description: string;
  createdAt?: string;
}

export function getPlanBasePrice(
  plan: MembershipPlanConfig,
  cycle: BillingCycle
): number {
  if (cycle === 'weekly') {
    if (typeof plan.weeklyPriceInr === 'number' && plan.weeklyPriceInr >= 0) {
      return plan.weeklyPriceInr;
    }
    return plan.planId === 'pro' ? 39 : plan.planId === 'plus' ? 19 : 0;
  }
  if (cycle === 'yearly') return plan.yearlyPriceInr;
  return plan.monthlyPriceInr;
}

export function getPlanValidityDays(
  plan: MembershipPlanConfig,
  cycle: BillingCycle
): number {
  if (cycle === 'weekly') return plan.validityDaysWeekly || 7;
  if (cycle === 'yearly') return plan.validityDaysYearly || 365;
  return plan.validityDaysMonthly || 30;
}

export function computePromoPriceBreakdown(
  basePriceInr: number,
  discountPercent: number
): {
  basePrice: number;
  discountPercent: number;
  discountAmount: number;
  finalPrice: number;
} {
  const safeBase = Math.max(0, Math.round(basePriceInr));
  const safePct = Math.max(0, Math.min(100, Math.round(discountPercent)));
  if (safePct >= 100) {
    return {
      basePrice: safeBase,
      discountPercent: 100,
      discountAmount: safeBase,
      finalPrice: 0,
    };
  }
  const discountAmount = Math.round((safeBase * safePct) / 100);
  const finalPrice = Math.max(0, safeBase - discountAmount);
  return {
    basePrice: safeBase,
    discountPercent: safePct,
    discountAmount,
    finalPrice,
  };
}

export const PLAN_ORDER: Record<MembershipPlanId, number> = {
  guest: 0,
  free: 1,
  plus: 2,
  pro: 3,
};

export const ALL_PLAN_IDS: MembershipPlanId[] = ['guest', 'free', 'plus', 'pro'];

export const FEATURE_LABELS: Record<PlanFeatureKey, string> = {
  basicGk: 'Basic GK & Daily Facts',
  currentAffairs: 'Daily Current Affairs',
  advancedCurrentAffairs: 'Advanced GK & Weekly/Monthly Revision',
  aiTeacher: 'Personal AI Teacher',
  advancedAiTeacher: 'Advanced / Premium AI Teacher',
  basicQuiz: 'Basic & Daily Quiz',
  advancedQuiz: 'Advanced Quiz (10–100 Questions & Retry Wrong)',
  mockTests: 'Full-Length Competitive Mock Tests',
  pyqPractice: 'Previous Year Questions (PYQ)',
  scanSolve: 'Scan & Solve (Camera/Photo)',
  handwrittenMultiScan: 'Handwritten & Multi-Question Scan',
  mathSolver: 'Basic Mathematics Solver',
  advancedMathSolver: 'Advanced / Complex Maths Solver',
  scienceSolver: 'Basic Science Solver',
  advancedScienceSolver: 'Physics, Chemistry & Biology Deep Solver',
  summaryGenerator: 'Summary Generator',
  advancedSummary: '9-Mode Study Notes, Formulas & Large Summary',
  cloudNotes: 'Cloud Saved Notes & Bookmarks',
  pdfExport: 'PDF Notes Export',
  studyAnalytics: 'Learning Progress Analytics',
  detailedAnalytics: 'Detailed Analytics & Weak Topic Insights',
  translation: 'Smart Translator (Natural Tone Free)',
  advancedTranslation260: 'Smart Translator (Simple, Formal & Photo/Camera on Plus · Academic on Pro)',
  adFree: 'Ad-free Experience',
  priorityProcessing: 'Priority AI Processing',
  earlyAccess: 'Early Access to New AI Features',
  prioritySupport: 'Priority Support',
  studyDiagrams: 'NIRAJ Study Diagram (2D & Handwritten on Plus/Pro)',
  diagram3d: 'Realistic 3D Study Diagrams & 2D-to-3D Conversion (Plus & Pro)',
  voiceStudioIndianOriginal: 'AI Voice Studio: 20 Voices — Free 7 + 13 Expressive Plus Voices (Girls, Mahila, Purush, Kids, Cartoon & Teachers)',
  voiceStudioGlobalPersonal: 'AI Voice Studio: All 35 Voices — +15 Finest Pro Studio, Motivational, Storytelling & Global Multilingual Voices',
  liveScreenShare: 'Live Camera Video Call (Plus & Pro)',
  advancedPomodoroTimetable: 'Advanced Pomodoro, 5 Loud Student Alarms & Unlimited 7-Day Timetable (Plus & Pro)',
  proStudyFocusSuite: 'Pro Focus Soundscapes, Subject Analytics & Timetable Export (Pro)',
  smartStorageAdvanced: 'Developer Storage Optimization',
  smartStorageBackup: 'Developer Storage Backup',
};

export const COMPARISON_ROWS: Array<{
  key: keyof ComparisonRowLabels;
  label: string;
  hindiLabel: string;
}> = [
  { key: 'basicGk', label: 'Basic GK', hindiLabel: 'सामान्य ज्ञान (GK)' },
  { key: 'currentAffairs', label: 'Current Affairs', hindiLabel: 'करंट अफेयर्स' },
  { key: 'aiTeacher', label: 'AI Teacher', hindiLabel: 'पर्सनल AI टीचर' },
  { key: 'voiceStudio', label: 'AI Voice Studio', hindiLabel: 'AI वॉइस स्टूडियो (कैटेगरी-वाइज़)' },
  { key: 'smartWhiteboard', label: 'Smart Whiteboard (Live Classroom)', hindiLabel: 'स्मार्ट व्हाइटबोर्ड (Pro विशेष)' },
  { key: 'translation', label: 'Smart Translator Tones', hindiLabel: 'स्मार्ट ट्रांसलेटर टोन' },
  { key: 'photoTranslation', label: 'Photo & Camera Translate', hindiLabel: 'फोटो व कैमरा अनुवाद' },
  { key: 'liveScreenShare', label: 'Live Voice & Video Call', hindiLabel: 'लाइव वॉइस और वीडियो कॉल' },
  { key: 'pomodoroTimetable', label: 'Pomodoro & Timetable', hindiLabel: 'पोमोडोरो और टाइम टेबल' },
  { key: 'quiz', label: 'Quiz', hindiLabel: 'स्मार्ट क्विज़' },
  { key: 'scanSolve', label: 'Scan & Solve', hindiLabel: 'स्कैन एंड सॉल्व' },
  { key: 'mathsSolver', label: 'Maths Solver', hindiLabel: 'गणित सॉल्वर' },
  { key: 'scienceSolver', label: 'Science Solver', hindiLabel: 'विज्ञान सॉल्वर' },
  { key: 'summary', label: 'Summary', hindiLabel: 'सारांश (Summary)' },
  { key: 'notes', label: 'Notes', hindiLabel: 'स्मार्ट नोट्स' },
  { key: 'pdfExport', label: 'PDF Export', hindiLabel: 'PDF एक्सपोर्ट' },
  { key: 'mockTests', label: 'Mock Tests', hindiLabel: 'मॉक टेस्ट' },
  { key: 'studyAnalytics', label: 'Study Analytics', hindiLabel: 'स्टडी एनालिटिक्स' },
  { key: 'aiCredits', label: 'AI Credits', hindiLabel: 'AI क्रेडिट्स' },
  { key: 'adFree', label: 'Ad-free', hindiLabel: 'विज्ञापन-मुक्त अनुभव' },
];

export const DEFAULT_CREDIT_COSTS: CreditCostMap = {
  aiTeacher: 2,
  scanSolve: 5,
  advancedSolver: 6,
  quizGenerate: 4,
  summarize: 3,
  translate: 1,
  liveCurrentAffairs: 3,
  voiceExplain: 2,
  studyDiagram: 4,
  studyDiagram3d: 8,
};

export const DEFAULT_MEMBERSHIP_PLANS: Record<MembershipPlanId, MembershipPlanConfig> = {
  guest: {
    planId: 'guest',
    name: 'Guest',
    badgeText: 'GUEST DEMO',
    tagline: 'Explore NIRAJ SmartStudy AI without signing in',
    monthlyPriceInr: 0,
    yearlyPriceInr: 0,
    validityDaysMonthly: 0,
    validityDaysYearly: 0,
    dailyCredits: 20,
    monthlyCredits: 200,
    dailyScanLimit: 1,
    dailyQuizLimit: 2,
    maxQuizQuestions: 5,
    dailyPdfLimit: 0,
    dailyDiagramLimit: 1,
    daily3dDiagramLimit: 0,
    creditCosts: { ...DEFAULT_CREDIT_COSTS },
    features: {
      basicGk: true,
      currentAffairs: true,
      advancedCurrentAffairs: false,
      aiTeacher: true,
      advancedAiTeacher: false,
      basicQuiz: true,
      advancedQuiz: false,
      mockTests: false,
      pyqPractice: false,
      scanSolve: true,
      handwrittenMultiScan: false,
      mathSolver: true,
      advancedMathSolver: false,
      scienceSolver: true,
      advancedScienceSolver: false,
      summaryGenerator: true,
      advancedSummary: false,
      cloudNotes: false,
      pdfExport: false,
      studyAnalytics: false,
      detailedAnalytics: false,
      translation: true,
      advancedTranslation260: false,
      adFree: false,
      priorityProcessing: false,
      earlyAccess: false,
      prioritySupport: false,
      studyDiagrams: true,
      diagram3d: false,
      voiceStudioIndianOriginal: false,
      voiceStudioGlobalPersonal: false,
      liveScreenShare: false,
      advancedPomodoroTimetable: false,
      proStudyFocusSuite: false,
      smartStorageAdvanced: false,
      smartStorageBackup: false,
    },
    comparisonLabels: {
      basicGk: '✓',
      currentAffairs: 'Sample',
      aiTeacher: 'Demo',
      voiceStudio: 'NIRAJ + 6 Free (7)',
      smartWhiteboard: '— (Pro Only)',
      liveScreenShare: 'Voice Call Free',
      pomodoroTimetable: 'Basic Timer',
      smartStorage: 'Audit Only',
      quiz: 'Demo',
      scanSolve: 'Demo',
      mathsSolver: 'Sample',
      scienceSolver: 'Sample',
      summary: 'Sample',
      notes: 'Preview',
      pdfExport: '—',
      mockTests: '—',
      studyAnalytics: '—',
      translation: 'Natural (प्राकृतिक)',
      photoTranslation: '—',
      aiCredits: 'Very Low (20/day)',
      adFree: '✓ Clean Study UI',
    },
    highlights: [
      'Buy Plus/Pro Directly Without Google Login + Bind Account to Gmail Anytime (Keep XP & Membership)',
      'Official Developer NIRAJ VOICE + 6 Starter AI Voices (7 Free), Faster Live AI Voice Call & Natural Translator',
      'Smart Scan (+20 XP), 5-Q Quizzes, Basic Flashcards, Daily Goals & 16 Unlockable Achievement Badges',
      'Home Dashboard, Daily Important Facts, Basic Pomodoro Timer & Offline Study Access (20 Credits/day)',
    ],
    customFeatures: [],
    public: true,
  },
  free: {
    planId: 'free',
    name: 'Free',
    badgeText: 'GOOGLE ACCOUNT',
    tagline: 'Essential daily study toolkit with Google Cloud Sync',
    monthlyPriceInr: 0,
    yearlyPriceInr: 0,
    validityDaysMonthly: 0,
    validityDaysYearly: 0,
    dailyCredits: 60,
    monthlyCredits: 1200,
    dailyScanLimit: 2,
    dailyQuizLimit: 5,
    maxQuizQuestions: 10,
    dailyPdfLimit: 2,
    dailyDiagramLimit: 2,
    daily3dDiagramLimit: 0,
    creditCosts: { ...DEFAULT_CREDIT_COSTS },
    features: {
      basicGk: true,
      currentAffairs: true,
      advancedCurrentAffairs: false,
      aiTeacher: true,
      advancedAiTeacher: false,
      basicQuiz: true,
      advancedQuiz: false,
      mockTests: false,
      pyqPractice: false,
      scanSolve: true,
      handwrittenMultiScan: false,
      mathSolver: true,
      advancedMathSolver: false,
      scienceSolver: true,
      advancedScienceSolver: false,
      summaryGenerator: true,
      advancedSummary: false,
      cloudNotes: true,
      pdfExport: true,
      studyAnalytics: true,
      detailedAnalytics: false,
      translation: true,
      advancedTranslation260: false,
      adFree: false,
      priorityProcessing: false,
      earlyAccess: false,
      prioritySupport: false,
      studyDiagrams: true,
      diagram3d: false,
      voiceStudioIndianOriginal: false,
      voiceStudioGlobalPersonal: false,
      liveScreenShare: false,
      advancedPomodoroTimetable: false,
      proStudyFocusSuite: false,
      smartStorageAdvanced: false,
      smartStorageBackup: false,
    },
    comparisonLabels: {
      basicGk: '✓',
      currentAffairs: 'Limited',
      aiTeacher: 'Basic',
      voiceStudio: 'NIRAJ + 6 Free (7)',
      smartWhiteboard: '— (Pro Only)',
      liveScreenShare: 'Voice Call Free',
      pomodoroTimetable: '4 Subjects / 4 Slots',
      smartStorage: 'Cache Clean',
      quiz: 'Basic',
      scanSolve: 'Limited',
      mathsSolver: 'Basic',
      scienceSolver: 'Basic',
      summary: 'Basic',
      notes: 'Save',
      pdfExport: 'Limited',
      mockTests: 'Limited',
      studyAnalytics: 'Basic',
      translation: 'Natural (प्राकृतिक)',
      photoTranslation: '—',
      aiCredits: 'Limited (60/day)',
      adFree: '✓ Clean Study UI',
    },
    highlights: [
      '60 Daily / 1,200 Monthly Credits + Cloud Notes Sync & Smart Flashcards',
      'AI Study Accelerators: Weak-Area Coach, Bilingual SM-2 Flashcards, Mind-Map Explorer & Daily Audio Brief',
      'Earn XP & 16 Achievement Badges: Question Scans (+20 XP), Quizzes, Daily Study Goals (+40/+60 XP) & 10 Levels',
      'NIRAJ VOICE + 6 Free AI Voices (7 Total), Live AI Voice Call, Natural Translator, 2D Diagrams (2/day) & PDF Export (2/day)',
    ],
    customFeatures: [],
    public: true,
  },
  plus: {
    planId: 'plus',
    name: 'Plus',
    badgeText: 'PLUS PLAN',
    tagline: 'Advanced daily preparation for Board & Competitive Exams',
    weeklyPriceInr: 19,
    monthlyPriceInr: 49,
    yearlyPriceInr: 499,
    validityDaysWeekly: 7,
    validityDaysMonthly: 30,
    validityDaysYearly: 365,
    dailyCredits: 250,
    monthlyCredits: 6000,
    dailyScanLimit: 5,
    dailyQuizLimit: 25,
    maxQuizQuestions: 100,
    dailyPdfLimit: 20,
    dailyDiagramLimit: 10,
    daily3dDiagramLimit: 5,
    creditCosts: { ...DEFAULT_CREDIT_COSTS },
    features: {
      basicGk: true,
      currentAffairs: true,
      advancedCurrentAffairs: true,
      aiTeacher: true,
      advancedAiTeacher: true,
      basicQuiz: true,
      advancedQuiz: true,
      mockTests: true,
      pyqPractice: false,
      scanSolve: true,
      handwrittenMultiScan: true,
      mathSolver: true,
      advancedMathSolver: true,
      scienceSolver: true,
      advancedScienceSolver: true,
      summaryGenerator: true,
      advancedSummary: true,
      cloudNotes: true,
      pdfExport: true,
      studyAnalytics: true,
      detailedAnalytics: false,
      translation: true,
      advancedTranslation260: true,
      adFree: true,
      priorityProcessing: false,
      earlyAccess: false,
      prioritySupport: false,
      studyDiagrams: true,
      diagram3d: true,
      voiceStudioIndianOriginal: true,
      voiceStudioGlobalPersonal: false,
      liveScreenShare: true,
      advancedPomodoroTimetable: true,
      proStudyFocusSuite: false,
      smartStorageAdvanced: true,
      smartStorageBackup: false,
    },
    comparisonLabels: {
      basicGk: '✓',
      currentAffairs: 'Advanced',
      aiTeacher: 'Advanced',
      voiceStudio: '20 Voices (Girls, Kids, Teachers)',
      smartWhiteboard: '— (Pro Only)',
      liveScreenShare: '✓ Camera On/Off',
      pomodoroTimetable: 'Unlimited Grid + 5 Tunes',
      smartStorage: 'Duplicates + Versions',
      quiz: 'Advanced',
      scanSolve: 'Advanced',
      mathsSolver: 'Advanced',
      scienceSolver: 'Advanced',
      summary: 'Advanced',
      notes: 'Advanced',
      pdfExport: '✓',
      mockTests: '✓',
      studyAnalytics: 'Advanced',
      translation: 'Natural, Simple & Formal',
      photoTranslation: '✓ (Photo & Camera)',
      aiCredits: 'High (250/day)',
      adFree: '✓ 100% Ad-Free',
    },
    highlights: [
      '100% Ad-Free Distraction-Free Study — Works for Both Google & Guest IDs (Bind to Gmail Anytime)',
      'AI Voice Studio: 20 Expressive Voices (Girls, Mahila, Purush, Kids, Cartoon & Subject Teachers) + Faster Live AI',
      'Full AI Study Accelerators: Snap-to-Study Camera Solver, Weak-Area Coach, Mind-Map Explorer, Flashcards & Viva Practice',
      'Live Camera Video Call (Camera On/Off + Profile Photo/Initials) & Smart Translator (Simple, Formal + Photo/Camera)',
      '250 Daily / 6,000 Monthly Credits, 2D (10/day) + 3D Diagrams (5/day), 100-Q Quizzes & Cloud Sync',
      'Daily Study Goals, 16 Achievement Badges, Unlimited 7-Day Timetable & Founder-Signed Certificates (5/Level)',
    ],
    customFeatures: [],
    public: true,
  },
  pro: {
    planId: 'pro',
    name: 'Pro',
    badgeText: 'PRO PLAN',
    tagline: 'Ultimate AI learning experience with highest limits & priority',
    weeklyPriceInr: 39,
    monthlyPriceInr: 99,
    yearlyPriceInr: 999,
    validityDaysWeekly: 7,
    validityDaysMonthly: 30,
    validityDaysYearly: 365,
    dailyCredits: 800,
    monthlyCredits: 20000,
    dailyScanLimit: 10,
    dailyQuizLimit: 100,
    maxQuizQuestions: 100,
    dailyPdfLimit: 100,
    dailyDiagramLimit: 15,
    daily3dDiagramLimit: 10,
    creditCosts: { ...DEFAULT_CREDIT_COSTS },
    features: {
      basicGk: true,
      currentAffairs: true,
      advancedCurrentAffairs: true,
      aiTeacher: true,
      advancedAiTeacher: true,
      basicQuiz: true,
      advancedQuiz: true,
      mockTests: true,
      pyqPractice: true,
      scanSolve: true,
      handwrittenMultiScan: true,
      mathSolver: true,
      advancedMathSolver: true,
      scienceSolver: true,
      advancedScienceSolver: true,
      summaryGenerator: true,
      advancedSummary: true,
      cloudNotes: true,
      pdfExport: true,
      studyAnalytics: true,
      detailedAnalytics: true,
      translation: true,
      advancedTranslation260: true,
      adFree: true,
      priorityProcessing: true,
      earlyAccess: true,
      prioritySupport: true,
      studyDiagrams: true,
      diagram3d: true,
      voiceStudioIndianOriginal: true,
      voiceStudioGlobalPersonal: true,
      liveScreenShare: true,
      advancedPomodoroTimetable: true,
      proStudyFocusSuite: true,
      smartStorageAdvanced: true,
      smartStorageBackup: true,
    },
    comparisonLabels: {
      basicGk: '✓',
      currentAffairs: 'Advanced',
      aiTeacher: 'Premium',
      voiceStudio: 'All 35 Voices (Pro & Global)',
      smartWhiteboard: '✓ Pro Exclusive',
      liveScreenShare: '✓ Camera + Board',
      pomodoroTimetable: 'Full Suite + Focus Music',
      smartStorage: 'Admin Managed',
      quiz: 'Full',
      scanSolve: 'Advanced',
      mathsSolver: 'Premium',
      scienceSolver: 'Premium',
      summary: 'Advanced',
      notes: 'Advanced',
      pdfExport: '✓',
      mockTests: '✓',
      studyAnalytics: 'Detailed',
      translation: 'All 4 (+ Academic / शैक्षणिक)',
      photoTranslation: '✓ (Priority Photo & Camera)',
      aiCredits: 'Highest (800/day)',
      adFree: '✓ 100% Ad-Free',
    },
    highlights: [
      '100% Ad-Free VIP Experience — Highest Limits, Priority Speed & Instant Up-to-Date Answers',
      'EXCLUSIVE Interactive Smart Whiteboard: Tap-to-Swap AI ↔ Board, Write/Draw & Live Step-by-Step Checking',
      'ALL 35 AI Voices Unlocked with Portraits + Live Camera Video Call + Live Oral Exam & Viva Simulator',
      'All 6 AI Study Accelerators: Snap-to-Study, Weak-Area Coach, Daily Audio Brief, Mind-Map Explorer, SM-2 Flashcards & Viva',
      'Smart Translator All 4 Styles (+ Academic / शैक्षणिक) & Priority Photo/Camera Translation',
      '800 Daily / 20,000 Monthly Credits, 2D (15/day), 3D Models (10/day), Mock Tests, PYQs, 16 Badges & 10 Certificates/Level',
    ],
    customFeatures: [],
    public: true,
  },
};

export function getMonthCycleKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function isSubscriptionActive(sub: UserSubscriptionRecord | null | undefined): boolean {
  if (!sub) return false;
  if (sub.plan !== 'plus' && sub.plan !== 'pro') return false;
  if (sub.status !== 'active') return false;
  if (sub.paymentStatus !== 'paid' && sub.paymentStatus !== 'admin_granted') return false;
  if (sub.expiresAt) {
    const expMs = Date.parse(sub.expiresAt);
    if (Number.isFinite(expMs) && expMs < Date.now()) {
      return false;
    }
  }
  return true;
}

export function resolveEffectivePlan(
  isSignedIn: boolean,
  subscription: UserSubscriptionRecord | null | undefined
): MembershipPlanId {
  if (!isSignedIn) return 'guest';
  if (subscription && isSubscriptionActive(subscription)) {
    return subscription.plan;
  }
  return 'free';
}

export function mergePlanWithDefaults(
  planId: MembershipPlanId,
  raw: Partial<MembershipPlanConfig> | null | undefined
): MembershipPlanConfig {
  const base = DEFAULT_MEMBERSHIP_PLANS[planId];
  if (!raw || typeof raw !== 'object') return { ...base };

  const mergedFeatures: Record<PlanFeatureKey, boolean> = {
    ...base.features,
    ...(raw.features && typeof raw.features === 'object' ? raw.features : {}),
  };

  let dailyDiagramLimit =
    typeof raw.dailyDiagramLimit === 'number' && Number.isFinite(raw.dailyDiagramLimit)
      ? raw.dailyDiagramLimit
      : base.dailyDiagramLimit;
  let daily3dDiagramLimit =
    typeof raw.daily3dDiagramLimit === 'number' && Number.isFinite(raw.daily3dDiagramLimit)
      ? raw.daily3dDiagramLimit
      : base.daily3dDiagramLimit;

  // Ensure Plus and Pro always unlock their upgraded new feature flags even on older cached Firestore docs
  if (planId === 'plus' || planId === 'pro') {
    dailyDiagramLimit = Math.max(Number(dailyDiagramLimit) || 0, base.dailyDiagramLimit ?? 10);
    daily3dDiagramLimit = Math.max(Number(daily3dDiagramLimit) || 0, base.daily3dDiagramLimit ?? 5);
    mergedFeatures.diagram3d = true;
    mergedFeatures.voiceStudioIndianOriginal = true;
    mergedFeatures.liveScreenShare = true;
    mergedFeatures.advancedPomodoroTimetable = true;
    mergedFeatures.smartStorageAdvanced = true;
  }
  if (planId === 'pro') {
    mergedFeatures.voiceStudioGlobalPersonal = true;
    mergedFeatures.proStudyFocusSuite = true;
    mergedFeatures.smartStorageBackup = true;
  }

  const rawHighlights =
    Array.isArray(raw.highlights) && raw.highlights.length > 0 ? raw.highlights : base.highlights;

  // Upgrade outdated legacy Firestore highlight strings so users always see accurate new Voice, Video Call, Whiteboard & Translator benefits
  const hasLegacyHighlights = rawHighlights.some(
    (line) =>
      /Speed\s*&\s*Pitch/i.test(line) ||
      /NIRAJ\s*VOICE\s*&\s*2\s*Teacher/i.test(line) ||
      /All\s*6\s*Indian\s*Teachers\s*\+\s*10\s*Original/i.test(line) ||
      /NIRAJ\s*VOICE\s*Default\s*\+\s*Basic/i.test(line) ||
      /Screen\s*Shar|5-Min\s*Sessions/i.test(line) ||
      /Home Dashboard, Basic Pomodoro Timer & Daily Important Facts/i.test(line) ||
      /Personal AI Teacher Chat \(60 Daily Credits\) & Scan-to-Solve/i.test(line) ||
      /100% Ad-Free Distraction-Free Study Experience/i.test(line) ||
      /Safe & Respectful Guidance for Students, Parents & Teachers/i.test(line)
  );

  const normalizedHighlights = (hasLegacyHighlights ? base.highlights : rawHighlights).map((line) => {
    if (planId === 'plus' && /Diagrams\s*\(4\/day\)/i.test(line)) {
      return `NIRAJ 2D & Handwritten Diagrams (${dailyDiagramLimit}/day) + Realistic 3D Models (${daily3dDiagramLimit}/day)`;
    }
    if (planId === 'pro' && /Diagrams\s*\(8\/day\)/i.test(line)) {
      return `2D & Handwritten Diagrams (${dailyDiagramLimit}/day) + Realistic 3D Models (${daily3dDiagramLimit}/day)`;
    }
    return line;
  });

  const mergedComparisonLabels: ComparisonRowLabels = {
    ...base.comparisonLabels,
    ...(raw.comparisonLabels && typeof raw.comparisonLabels === 'object'
      ? raw.comparisonLabels
      : {}),
  };

  // Normalize legacy comparison labels stored in Firestore before Voice/Translator/Whiteboard tier updates
  if (
    /^(NIRAJ Voice|NIRAJ \+ 2 Voices|16\+ Indian & AI Voices|All Indian \+ Global AI Voices)$/i.test(
      mergedComparisonLabels.voiceStudio || ''
    )
  ) {
    mergedComparisonLabels.voiceStudio = base.comparisonLabels.voiceStudio;
  }
  if (/^(Basic|Advanced)$/i.test(mergedComparisonLabels.translation || '')) {
    mergedComparisonLabels.translation = base.comparisonLabels.translation;
  }
  if (!mergedComparisonLabels.liveScreenShare || /Screen|5m|5-min/i.test(mergedComparisonLabels.liveScreenShare)) {
    mergedComparisonLabels.liveScreenShare = base.comparisonLabels.liveScreenShare;
  }
  if (!mergedComparisonLabels.photoTranslation) {
    mergedComparisonLabels.photoTranslation = base.comparisonLabels.photoTranslation;
  }
  if (!mergedComparisonLabels.smartWhiteboard) {
    mergedComparisonLabels.smartWhiteboard = base.comparisonLabels.smartWhiteboard;
  }
  if (
    !mergedComparisonLabels.adFree ||
    mergedComparisonLabels.adFree === '—' ||
    mergedComparisonLabels.adFree === '✓'
  ) {
    mergedComparisonLabels.adFree = base.comparisonLabels.adFree;
  }

  return {
    ...base,
    ...raw,
    planId,
    dailyDiagramLimit,
    daily3dDiagramLimit,
    creditCosts: {
      ...base.creditCosts,
      ...(raw.creditCosts && typeof raw.creditCosts === 'object' ? raw.creditCosts : {}),
    },
    features: mergedFeatures,
    comparisonLabels: mergedComparisonLabels,
    highlights: normalizedHighlights,
    customFeatures: Array.isArray(raw.customFeatures) ? raw.customFeatures : base.customFeatures,
    public: true,
  };
}

// --- Manual UPI QR Payment & Verification Types ---

export type PaymentRequestStatus =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'revoked'
  | 'refunded';

export type RefundStatus = 'none' | 'pending' | 'refunded';

export interface UpiSettingsConfig {
  upiId: string;
  payeeName: string;
  merchantNote: string;
  customQrUrl: string;
  useDynamicAmountQr: boolean;
  instructions: string;
  public: true;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_UPI_SETTINGS: UpiSettingsConfig = {
  upiId: '9125425127@pthdfc',
  payeeName: 'Niraj Kumar Kannaujiya',
  merchantNote: 'NIRAJ SmartStudy AI Membership',
  customQrUrl: '',
  useDynamicAmountQr: true,
  instructions:
    'Google Pay, PhonePe ya Paytm se upar diya gaya QR code scan karein ya UPI ID copy karke exact amount pay karein. Payment ke baad 12-digit UTR / Transaction ID aur Payment Screenshot niche form mein submit karein.',
  public: true,
};

export interface PaymentRequestRecord {
  id: string;
  submissionId: string;
  userId: string;
  userName: string;
  userEmail: string;
  planId: 'plus' | 'pro';
  billingCycle: BillingCycle;
  durationDays: number;
  amountInr: number;
  couponCode?: string;
  utrNumber: string;
  paymentDate: string;
  screenshotUrl: string;
  status: PaymentRequestStatus;
  refundStatus: RefundStatus;
  adminReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  activatedAt?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'payment_submitted'
  | 'payment_under_review'
  | 'payment_approved'
  | 'membership_activated'
  | 'payment_rejected'
  | 'membership_cancelled'
  | 'membership_revoked'
  | 'membership_expired'
  | 'refund_updated';

export interface UserNotificationRecord {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

export interface AdminAuditLogRecord {
  id: string;
  action: string;
  targetUserId?: string;
  targetUserEmail?: string;
  requestId?: string;
  planId?: string;
  amountInr?: number;
  utrNumber?: string;
  reason?: string;
  adminEmail: string;
  createdAt: string;
}

