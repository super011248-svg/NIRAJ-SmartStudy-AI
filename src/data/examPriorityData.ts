import type { ExamTargetId } from '../lib/ExamModeContext';
import { EXPANDED_PYQ_BANK } from './examExpandedBank';
import { CLASS_10_AND_12_BOARD_BANK } from './class10And12BoardBank';
import { UP_BOARD_CLASS_12_PYQ_2022_2025 } from './upBoardClass12Pyq2022_2025';
import { USER_CURATED_100_QUIZ_BANK } from './userCurated100QuizBank';
import { detectNcertClassBand, getNcertParibhashaQuizItems } from './ncertClass1to12Bank';
import { QUIZ_MEGA_EXPANSION_BANK } from './quizMegaExpansion';
import { QUIZ_EXAM_MEGA_BANK_A } from './quizExamMegaBankA';
import { QUIZ_EXAM_MEGA_BANK_B } from './quizExamMegaBankB';
import { QUIZ_EXAM_MEGA_BANK_C } from './quizExamMegaBankC';

export type ExamPriorityLevel = 'critical' | 'high' | 'expected';

export interface ExpectedExamTopic {
  id: string;
  title: string;
  titleHi: string;
  subject: string;
  subjectHi: string;
  priority: ExamPriorityLevel;
  frequencyLabel: string;
  frequencyLabelHi: string;
  weightageHint: string;
  exams: ExamTargetId[];
  expectedQuestionStyle: string;
  expectedQuestionStyleHi: string;
  keyRevisionPoints: string[];
  keyRevisionPointsHi: string[];
  quizTopic: string;
  summaryPrompt: string;
}

export interface FrequentPyqQuestion {
  id: string;
  question: string;
  questionHi: string;
  options: string[];
  optionsHi: string[];
  correctIndex: number;
  explanation: string;
  explanationHi: string;
  subject: string;
  subjectHi: string;
  priority: ExamPriorityLevel;
  askedTag: string;
  askedTagHi: string;
  exams: ExamTargetId[];
}

export const CURATED_EXPECTED_TOPICS: ExpectedExamTopic[] = [
  // ============ CLASS 10 BOARD ONLY (STRICT ISOLATION — NO JEE/NEET!) ============
  {
    id: 'c10_bio_heart',
    title: 'Human Heart & Double Circulation',
    titleHi: 'मानव हृदय एवं दोहरा परिसंचरण तंत्र',
    subject: 'Science (Biology)',
    subjectHi: 'विज्ञान (जीव विज्ञान)',
    priority: 'critical',
    frequencyLabel: 'Board Repeated · 5× in 6 yrs',
    frequencyLabelHi: 'बोर्ड में 6 में से 5 बार पूछा गया',
    weightageHint: '5–6 Marks',
    exams: ['all', 'board_10'],
    expectedQuestionStyle: 'Labeled diagram + oxygenated vs deoxygenated blood flow & valve functions',
    expectedQuestionStyleHi: 'नामांकित चित्र + शुद्ध व अशुद्ध रक्त प्रवाह तथा वाल्व के कार्य',
    keyRevisionPoints: [
      '4 chambers: Left & Right Atria (upper), Left & Right Ventricles (lower, thicker walls)',
      'Double circulation: Pulmonary (heart ↔ lungs) + Systemic (heart ↔ body)',
      'Left ventricle pumps oxygenated blood into the Aorta under high pressure',
      'Normal heartbeat rate: ~72 beats/minute',
    ],
    keyRevisionPointsHi: [
      '4 कक्ष: बायाँ व दायाँ आलिंद (ऊपरी), बायाँ व दायाँ निलय (निचले, मोटी भित्ति)',
      'दोहरा परिसंचरण: फुफ्फुसीय (हृदय ↔ फेफड़े) + दैहिक (हृदय ↔ शरीर)',
      'बायाँ निलय शुद्ध (ऑक्सीजनयुक्त) रक्त को महाधमनी द्वारा पूरे शरीर में भेजता है',
      'सामान्य हृदय स्पंदन दर: लगभग 72 बार प्रति मिनट',
    ],
    quizTopic: 'Class 10 Board Human Heart and Circulation',
    summaryPrompt: 'Explain Class 10 Human Heart structure and double circulation for Board exam.',
  },
  {
    id: 'c10_phy_ohms',
    title: "Ohm's Law, Series & Parallel Circuits",
    titleHi: 'ओम का नियम, श्रेणी व समानांतर संयोजन',
    subject: 'Science (Physics)',
    subjectHi: 'विज्ञान (भौतिक विज्ञान)',
    priority: 'critical',
    frequencyLabel: 'Board Repeated · Every Year',
    frequencyLabelHi: 'लगभग हर वर्ष बोर्ड परीक्षा में पूछा जाता है',
    weightageHint: '4–6 Marks (Numerical)',
    exams: ['all', 'board_10'],
    expectedQuestionStyle: 'State Ohm’s law + equivalent resistance circuit numericals + SI unit',
    expectedQuestionStyleHi: 'ओम का नियम, प्रतिरोध का मात्रक व परिपथ के आंकिक प्रश्न',
    keyRevisionPoints: [
      'V = IR ; SI unit of resistance R is Ohm (Ω)',
      'Series: R = R₁ + R₂ + R₃ (current stays same)',
      'Parallel: 1/R = 1/R₁ + 1/R₂ + 1/R₃ (voltage stays same)',
      'Electric Power P = VI = I²R ; 1 kWh = 3.6 × 10⁶ Joule',
    ],
    keyRevisionPointsHi: [
      'सूत्र: V = IR ; प्रतिरोध R का SI मात्रक ओम (Ω) है',
      'श्रेणीक्रम: R = R₁ + R₂ + R₃ (विद्युत धारा समान रहती है)',
      'समानांतर क्रम: 1/R = 1/R₁ + 1/R₂ + 1/R₃ (विभवांतर समान रहता है)',
      'विद्युत शक्ति P = VI = I²R ; 1 kWh = 3.6 × 10⁶ जूल',
    ],
    quizTopic: "Class 10 Board Ohm's Law Resistance Numericals",
    summaryPrompt: "Class 10 Board exam revision notes on Ohm's Law, series/parallel resistors, and power.",
  },
  {
    id: 'c10_chem_salts',
    title: 'Acids, Bases, pH & Important Salts',
    titleHi: 'अम्ल, क्षार, pH स्केल व महत्वपूर्ण लवण',
    subject: 'Science (Chemistry)',
    subjectHi: 'विज्ञान (रसायन विज्ञान)',
    priority: 'critical',
    frequencyLabel: 'Board Repeated · 5× in 6 yrs',
    frequencyLabelHi: 'बोर्ड में 6 में से 5 बार पूछा गया',
    weightageHint: '3–5 Marks',
    exams: ['all', 'board_10'],
    expectedQuestionStyle: 'Formula, preparation method & 2 uses of POP, Baking Soda & Washing Soda',
    expectedQuestionStyleHi: 'POP, बेकिंग सोडा व धावन सोडा का सूत्र, निर्माण विधि व 2 उपयोग',
    keyRevisionPoints: [
      'pH < 7 acidic, pH = 7 neutral (pure water), pH > 7 basic',
      'Plaster of Paris: CaSO₄·½H₂O (from heating Gypsum at 373 K)',
      'Baking Soda: NaHCO₃ | Washing Soda: Na₂CO₃·10H₂O',
      'Bleaching Powder: CaOCl₂',
    ],
    keyRevisionPointsHi: [
      'pH < 7 अम्लीय, pH = 7 उदासीन (शुद्ध जल), pH > 7 क्षारीय',
      'प्लास्टर ऑफ पेरिस (POP): CaSO₄·½H₂O (जिप्सम को 373 K पर गर्म करने पर)',
      'बेकिंग सोडा: NaHCO₃ | धावन सोडा: Na₂CO₃·10H₂O',
      'विरंजक चूर्ण (Bleaching Powder): CaOCl₂',
    ],
    quizTopic: 'Class 10 Board Acids Bases Salts POP Baking Soda',
    summaryPrompt: 'Class 10 Board notes for pH scale, Plaster of Paris, Baking Soda and Washing Soda.',
  },
  {
    id: 'c10_math_irrational',
    title: 'Prove √2 is Irrational & Quadratic Roots',
    titleHi: 'सिद्ध करो √2 अपरिमेय है व द्विघात समीकरण',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'critical',
    frequencyLabel: 'Board Repeated · Almost Guaranteed',
    frequencyLabelHi: 'लगभग हर साल बोर्ड परीक्षा में आता है',
    weightageHint: '4–6 Marks',
    exams: ['all', 'board_10'],
    expectedQuestionStyle: 'Step-by-step contradiction proof + discriminant nature of roots',
    expectedQuestionStyleHi: 'विरोधाभास विधि से सिद्ध करने व विविक्तकर D पर प्रश्न',
    keyRevisionPoints: [
      'Assume √2 = a/b in lowest terms (coprime); prove 2 divides both a and b → contradiction',
      'Discriminant D = b² − 4ac',
      'D > 0: two distinct real roots | D = 0: two equal roots | D < 0: no real roots',
      'Quadratic formula: x = (−b ± √D) / 2a',
    ],
    keyRevisionPointsHi: [
      'मान लो √2 = a/b (सह-अभाज्य); सिद्ध करें कि 2 दोनों a व b को विभाजित करता है → विरोधाभास',
      'विविक्तकर (Discriminant): D = b² − 4ac',
      'D > 0: दो भिन्न वास्तविक मूल | D = 0: दो बराबर मूल | D < 0: कोई वास्तविक मूल नहीं',
      'श्रीधराचार्य / द्विघात सूत्र: x = (−b ± √D) / 2a',
    ],
    quizTopic: 'Class 10 Board Real Numbers and Quadratic Equations',
    summaryPrompt: 'Class 10 Board Maths notes on irrationality proof of √2 and quadratic discriminant.',
  },
  {
    id: 'c10_sst_gandhi',
    title: 'Nationalism in India (1919–1932)',
    titleHi: 'भारत में राष्ट्रवाद (1919–1932)',
    subject: 'Social Science',
    subjectHi: 'सामाजिक विज्ञान',
    priority: 'high',
    frequencyLabel: 'Board Repeated · 5× in 6 yrs',
    frequencyLabelHi: 'बोर्ड में 6 में से 5 बार पूछा गया',
    weightageHint: '4–6 Marks + Map',
    exams: ['all', 'board_10'],
    expectedQuestionStyle: 'Reasons for Non-Cooperation withdrawal, Dandi March & Map locations',
    expectedQuestionStyleHi: 'असहयोग आंदोलन स्थगन, दांडी यात्रा व मानचित्र स्थान',
    keyRevisionPoints: [
      '13 April 1919: Jallianwala Bagh massacre (Amritsar)',
      '1920: Non-Cooperation Movement; 1922: called off after Chauri-Chaura incident',
      '1930: Dandi March (Salt Satyagraha) from Sabarmati to Dandi',
      '1932: Poona Pact (Gandhiji & Dr. B.R. Ambedkar)',
    ],
    keyRevisionPointsHi: [
      '13 अप्रैल 1919: जलियाँवाला बाग हत्याकांड (अमृतसर)',
      '1920: असहयोग आंदोलन; 1922: चौरी-चौरा कांड के बाद स्थगित',
      '1930: दांडी यात्रा (नमक सत्याग्रह) साबरमती से दांडी तक',
      '1932: पूना पैक्ट (गांधीजी एवं डॉ. बी.आर. अंबेडकर)',
    ],
    quizTopic: 'Class 10 Board Nationalism in India History',
    summaryPrompt: 'Class 10 Board History notes on Gandhian movements and 1919–1932 timeline.',
  },

  // ============ CLASS 12 BOARD ONLY (STRICT ISOLATION) ============
  {
    id: 'c12_phy_gauss',
    title: "Gauss's Theorem & Kirchhoff's Laws",
    titleHi: 'गॉस की प्रमेय एवं किरचॉफ के नियम',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'critical',
    frequencyLabel: 'Class 12 Board · Every Year',
    frequencyLabelHi: 'कक्षा 12 बोर्ड में हर वर्ष पूछा जाता है',
    weightageHint: '5 + 3 Marks',
    exams: ['all', 'board_12'],
    expectedQuestionStyle: 'Full derivation of E = λ/(2πε₀r) + conservation laws behind KCL & KVL',
    expectedQuestionStyleHi: 'E = λ/(2πε₀r) का निगमन तथा KCL/KVL संरक्षण सिद्धांत',
    keyRevisionPoints: [
      'Gauss Law: Φ = ∮ E·dA = q_in / ε₀ (ε₀ = 8.85 × 10⁻¹² C²/N·m²)',
      'Infinite line charge: E = λ / (2πε₀r) ; Infinite sheet: E = σ / (2ε₀)',
      'Kirchhoff 1st Law (ΣI = 0): Conservation of Charge',
      'Kirchhoff 2nd Law (ΣE = ΣIR): Conservation of Energy',
    ],
    keyRevisionPointsHi: [
      'गॉस प्रमेय: Φ = ∮ E·dA = q_in / ε₀ (ε₀ = 8.85 × 10⁻¹² C²/N·m²)',
      'अनंत लंबाई का तार: E = λ / (2πε₀r) ; अनंत समतल चादर: E = σ / (2ε₀)',
      'किरचॉफ प्रथम नियम (ΣI = 0): आवेश संरक्षण पर आधारित',
      'किरचॉफ द्वितीय नियम (ΣE = ΣIR): ऊर्जा संरक्षण पर आधारित',
    ],
    quizTopic: 'Class 12 Board Electrostatics Gauss Law Kirchhoff',
    summaryPrompt: 'Class 12 Board Physics derivation notes for Gauss theorem and Kirchhoff laws.',
  },
  {
    id: 'c12_chem_kinetics',
    title: 'First-Order Kinetics, Kohlrausch & Named Reactions',
    titleHi: 'प्रथम कोटि बलगतिकी, कोलराउश नियम व नाम अभिक्रियाएँ',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    priority: 'critical',
    frequencyLabel: 'Class 12 Board · 5× in 6 yrs',
    frequencyLabelHi: 'कक्षा 12 बोर्ड में बार-बार पूछा गया',
    weightageHint: '5–8 Marks',
    exams: ['all', 'board_12'],
    expectedQuestionStyle: 'Half-life formula + Cannizzaro, Aldol & Reimer-Tiemann equations',
    expectedQuestionStyleHi: 'अर्ध-आयु सूत्र + कैनिजारो, एल्डोल व राइमर-टीमैन समीकरण',
    keyRevisionPoints: [
      'First-order half-life: t₁/₂ = 0.693 / k (independent of initial concentration)',
      'Kohlrausch Law: Λ°_m = ν₊λ°₊ + ν₋λ°₋',
      'Cannizzaro: 2HCHO + NaOH → CH₃OH + HCOONa (no α-H aldehydes)',
      'Aldol Condensation: aldehydes with α-H + dilute NaOH',
    ],
    keyRevisionPointsHi: [
      'प्रथम कोटि अर्ध-आयु: t₁/₂ = 0.693 / k (प्रारंभिक सांद्रता पर निर्भर नहीं)',
      'कोलराउश नियम: Λ°_m = ν₊λ°₊ + ν₋λ°₋',
      'कैनिजारो: 2HCHO + NaOH → CH₃OH + HCOONa (α-H रहित एल्डिहाइड)',
      'एल्डोल संघनन: α-H युक्त एल्डिहाइड + तनु NaOH',
    ],
    quizTopic: 'Class 12 Board Chemical Kinetics and Named Reactions',
    summaryPrompt: 'Class 12 Board Chemistry notes on first-order kinetics and Cannizzaro/Aldol reactions.',
  },
  {
    id: 'c12_bio_dna',
    title: 'DNA vs RNA & Double Fertilization',
    titleHi: 'DNA बनाम RNA एवं द्वि-निषेचन',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'high',
    frequencyLabel: 'Class 12 Board · 5× in 6 yrs',
    frequencyLabelHi: 'कक्षा 12 बोर्ड में हर बार महत्वपूर्ण',
    weightageHint: '3–5 Marks',
    exams: ['all', 'board_12'],
    expectedQuestionStyle: 'Tabular differences + labeled embryo sac diagram + PCR steps',
    expectedQuestionStyleHi: 'तालिका में अंतर + भ्रूणकोष चित्र + PCR के चरण',
    keyRevisionPoints: [
      'DNA: double-stranded, deoxyribose sugar, A-T-G-C | RNA: single-stranded, ribose, A-U-G-C',
      'Double fertilization = Syngamy (2n zygote) + Triple fusion (3n endosperm)',
      'Start Codon: AUG (Methionine) | Stop Codons: UAA, UAG, UGA',
      'PCR steps: Denaturation (94°C) → Annealing (55°C) → Extension (72°C)',
    ],
    keyRevisionPointsHi: [
      'DNA: द्वि-रज्जुकी, डीऑक्सीराइबोज़, A-T-G-C | RNA: एक-रज्जुकी, राइबोज़, A-U-G-C',
      'द्वि-निषेचन = सत्य निषेचन (2n युग्मनज) + त्रिसंलयन (3n भ्रूणपोष)',
      'प्रारंभिक कोडॉन: AUG | समापन कोडॉन: UAA, UAG, UGA',
      'PCR चरण: निष्क्रियकरण (94°C) → तापाणुशीलन (55°C) → विस्तार (72°C)',
    ],
    quizTopic: 'Class 12 Board DNA RNA Double Fertilization PCR',
    summaryPrompt: 'Class 12 Board Biology revision on DNA vs RNA, double fertilization and PCR.',
  },
  {
    id: 'c12_math_integrals',
    title: 'King Property Definite Integrals & Matrix Inverse',
    titleHi: 'निश्चित समाकलन (किंग प्रॉपर्टी) एवं आव्यूह प्रतिलोम',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'critical',
    frequencyLabel: 'Class 12 Board · 8-Mark Favorite',
    frequencyLabelHi: 'कक्षा 12 बोर्ड का 8-अंक वाला पसंदीदा टॉपिक',
    weightageHint: '8–12 Marks',
    exams: ['all', 'board_12'],
    expectedQuestionStyle: 'Evaluate ∫₀^(π/2) √sinx/(√sinx+√cosx) dx & solve linear eq. by A⁻¹',
    expectedQuestionStyleHi: '∫₀^(π/2) √sinx/(√sinx+√cosx) dx तथा आव्यूह विधि A⁻¹',
    keyRevisionPoints: [
      'King property: ∫₀ᵃ f(x)dx = ∫₀ᵃ f(a − x)dx',
      'Inverse Matrix: A⁻¹ = adj(A) / |A| (exists only when |A| ≠ 0)',
      'Perpendicular vectors condition: a · b = 0',
      'If f(−x) = −f(x) (odd function), ∫₋ₐᵃ f(x)dx = 0',
    ],
    keyRevisionPointsHi: [
      'किंग प्रॉपर्टी: ∫₀ᵃ f(x)dx = ∫₀ᵃ f(a − x)dx',
      'प्रतिलोम आव्यूह: A⁻¹ = adj(A) / |A| (यदि |A| ≠ 0)',
      'दो लंबवत सदिशों की शर्त: a · b = 0',
      'यदि f(−x) = −f(x) (विषम फलन), तो ∫₋ₐᵃ f(x)dx = 0',
    ],
    quizTopic: 'Class 12 Board Definite Integrals and Matrices',
    summaryPrompt: 'Class 12 Board Maths notes on King property integrals and matrix inverse method.',
  },

  // ============ COMPETITIVE EXAMS (JEE / NEET / SSC / UPSC / RAILWAY / BANKING) ============
  {
    id: 'jee_calc_mechanics',
    title: 'Definite Integrals, Vectors & Modern Physics',
    titleHi: 'निश्चित समाकलन, सदिश एवं आधुनिक भौतिकी',
    subject: 'PCM (JEE)',
    subjectHi: 'PCM (JEE Main)',
    priority: 'critical',
    frequencyLabel: 'JEE Main High-Weightage',
    frequencyLabelHi: 'JEE Main सर्वाधिक अंक वाला टॉपिक',
    weightageHint: '6–10 Questions',
    exams: ['jee'],
    expectedQuestionStyle: 'Multi-concept numericals on King property, photoelectric effect & de Broglie λ',
    expectedQuestionStyleHi: 'किंग प्रॉपर्टी, प्रकाश-वैद्युत प्रभाव व डी-ब्रोग्ली तरंगदैर्घ्य आंकिक प्रश्न',
    keyRevisionPoints: [
      'Einstein Photoelectric Eq.: K_max = hc/λ − φ₀',
      'de Broglie wavelength: λ = h / p = h / √(2mK)',
      'Vector projection of a on b = (a · b) / |b|',
    ],
    keyRevisionPointsHi: [
      'आइंस्टीन समीकरण: K_max = hc/λ − φ₀',
      'डी-ब्रोग्ली तरंगदैर्घ्य: λ = h / p = h / √(2mK)',
      'a का b पर प्रक्षेप = (a · b) / |b|',
    ],
    quizTopic: 'JEE Main Modern Physics Vectors Definite Integrals',
    summaryPrompt: 'High-weightage JEE Main revision sheet for Modern Physics and Definite Integrals.',
  },
  {
    id: 'neet_ncert_bio',
    title: 'NCERT Line-by-Line Genetics & Human Physiology',
    titleHi: 'NCERT आनुवंशिकी एवं मानव शरीर क्रिया विज्ञान',
    subject: 'Biology (NEET)',
    subjectHi: 'जीव विज्ञान (NEET)',
    priority: 'critical',
    frequencyLabel: 'NEET UG · 25+ Qs Weightage',
    frequencyLabelHi: 'NEET UG में 25+ प्रश्न यहाँ से आते हैं',
    weightageHint: '100+ Marks',
    exams: ['neet'],
    expectedQuestionStyle: 'Assertion-Reason & NCERT diagram statements on cardiac cycle, lac operon & hormones',
    expectedQuestionStyleHi: 'कथन-कारण व NCERT पंक्ति आधारित प्रश्न (लैक ओपेरॉन, हार्मोन, हृदय चक्र)',
    keyRevisionPoints: [
      'SA node initiates cardiac impulse (70–75/min); stroke volume ≈ 70 mL',
      'Lac operon: inducible operon regulated by repressor protein (Jacob & Monod)',
      'Codon chart: 61 sense codons + 3 stop codons (UAA, UAG, UGA)',
    ],
    keyRevisionPointsHi: [
      'SA नोड प्राकृतिक पेसमेकर (70–75/मिनट); स्ट्रोक आयतन ≈ 70 mL',
      'लैक ओपेरॉन: प्रेरणीय ओपेरॉन (जैकब व मोनोड)',
      '61 सेंस कोडॉन + 3 समापन कोडॉन (UAA, UAG, UGA)',
    ],
    quizTopic: 'NEET UG Genetics Lac Operon Human Physiology',
    summaryPrompt: 'NEET UG NCERT Biology revision for Genetics and Human Physiology.',
  },
  {
    id: 'comp_polity',
    title: 'Fundamental Rights, DPSP & Key Amendments',
    titleHi: 'मौलिक अधिकार, DPSP एवं प्रमुख संविधान संशोधन',
    subject: 'Polity & GK',
    subjectHi: 'राजव्यवस्था एवं सामान्य ज्ञान',
    priority: 'critical',
    frequencyLabel: 'Asked 7× in 6 yrs',
    frequencyLabelHi: 'पिछले 6 वर्षों में 7 बार पूछा गया',
    weightageHint: '3–5 MCQs',
    exams: ['upsc', 'ssc', 'railway', 'banking'],
    expectedQuestionStyle: 'Exact Article numbers (14, 17, 21, 32, 51A) & 42nd/44th/73rd/101st Amendments',
    expectedQuestionStyleHi: 'अनुच्छेद 14, 17, 21, 32, 51A व 42वाँ/44वाँ/73वाँ/101वाँ संशोधन',
    keyRevisionPoints: [
      'Art 14 Equality | Art 17 Untouchability | Art 21 Life & Liberty | Art 32 Writs',
      '42nd Amendment (1976): added Socialist, Secular, Integrity & Fundamental Duties',
      '44th Amendment (1978): Right to Property moved to Art 300A (legal right)',
      '101st Amendment: GST | 73rd/74th: Panchayati Raj & Municipalities',
    ],
    keyRevisionPointsHi: [
      'अनु. 14 समानता | अनु. 17 अस्पृश्यता अंत | अनु. 21 प्राण एवं दैहिक स्वतंत्रता | अनु. 32 रिट',
      '42वाँ संशोधन (1976): समाजवादी, पंथनिरपेक्ष, अखंडता व मौलिक कर्तव्य जोड़े गए',
      '44वाँ संशोधन (1978): संपत्ति का अधिकार कानूनी अधिकार (अनु. 300A) बना',
      '101वाँ संशोधन: GST | 73वाँ/74वाँ: पंचायती राज एवं नगर पालिकाएँ',
    ],
    quizTopic: 'Indian Constitution Fundamental Rights and Amendments',
    summaryPrompt: 'Competitive exam Polity revision on Fundamental Rights and key Amendments.',
  },
  {
    id: 'comp_rbi',
    title: 'RBI Monetary Policy, Repo, CRR & SLR',
    titleHi: 'RBI मौद्रिक नीति, रेपो दर, CRR व SLR',
    subject: 'Economy',
    subjectHi: 'अर्थव्यवस्था',
    priority: 'high',
    frequencyLabel: 'Banking & UPSC High-Yield',
    frequencyLabelHi: 'बैंकिंग एवं UPSC में सर्वाधिक पूछा जाने वाला',
    weightageHint: '4–6 MCQs',
    exams: ['banking', 'upsc', 'ssc'],
    expectedQuestionStyle: 'Effect of raising Repo Rate on inflation & liquidity + RBI foundation year',
    expectedQuestionStyleHi: 'रेपो दर बढ़ने का मुद्रास्फीति व तरलता पर प्रभाव तथा RBI स्थापना वर्ष',
    keyRevisionPoints: [
      'RBI established: 1 April 1935 | Nationalized: 1 Jan 1949',
      'Higher Repo Rate → costlier loans → reduces inflation & liquidity',
      'CRR kept as cash with RBI; SLR kept as liquid assets with the bank',
    ],
    keyRevisionPointsHi: [
      'RBI स्थापना: 1 अप्रैल 1935 | राष्ट्रीयकरण: 1 जनवरी 1949',
      'रेपो दर बढ़ने पर → ऋण महँगे → मुद्रास्फीति व तरलता घटती है',
      'CRR नकद के रूप में RBI के पास; SLR बैंक स्वयं तरल संपत्ति में रखता है',
    ],
    quizTopic: 'RBI Monetary Policy Repo Rate CRR SLR',
    summaryPrompt: 'Banking and SSC Economy notes on RBI policy tools and inflation.',
  },
];

export const CURATED_PYQ_BANK: FrequentPyqQuestion[] = [
  // ============ CLASS 10 BOARD PYQs (STRICT — NO JEE/NEET!) ============
  {
    id: 'c10_pyq_1',
    question: 'Which chemical compound is known as Plaster of Paris?',
    questionHi: 'प्लास्टर ऑफ पेरिस (POP) का रासायनिक सूत्र कौन-सा है?',
    options: ['CaSO₄·2H₂O', 'CaSO₄·½H₂O', 'CaOCl₂', 'NaHCO₃'],
    optionsHi: ['CaSO₄·2H₂O (जिप्सम)', 'CaSO₄·½H₂O (कैल्शियम सल्फेट हेमीहाइड्रेट)', 'CaOCl₂ (विरंजक चूर्ण)', 'NaHCO₃ (बेकिंग सोडा)'],
    correctIndex: 1,
    explanation: 'Plaster of Paris is CaSO₄·½H₂O, obtained by heating Gypsum (CaSO₄·2H₂O) carefully at 373 K.',
    explanationHi: 'जिप्सम (CaSO₄·2H₂O) को 373 K पर गर्म करने पर प्लास्टर ऑफ पेरिस (CaSO₄·½H₂O) बनता है।',
    subject: 'Science',
    subjectHi: 'विज्ञान',
    priority: 'critical',
    askedTag: 'Class 10 Board · Repeated 5+ times',
    askedTagHi: 'कक्षा 10 बोर्ड · 5+ बार पूछा गया',
    exams: ['all', 'board_10'],
  },
  {
    id: 'c10_pyq_2',
    question: 'What is the SI unit of electrical resistance?',
    questionHi: 'विद्युत प्रतिरोध का SI मात्रक क्या होता है?',
    options: ['Volt (V)', 'Ampere (A)', 'Ohm (Ω)', 'Coulomb (C)'],
    optionsHi: ['वोल्ट (V)', 'एम्पियर (A)', 'ओम (Ω)', 'कूलॉम (C)'],
    correctIndex: 2,
    explanation: 'From Ohm’s Law R = V / I, the SI unit of resistance is Volt/Ampere = Ohm (Ω).',
    explanationHi: 'ओम के नियम R = V/I के अनुसार प्रतिरोध का SI मात्रक ओम (Ω) होता है।',
    subject: 'Science',
    subjectHi: 'विज्ञान',
    priority: 'critical',
    askedTag: 'Class 10 Board · Repeated Every Year',
    askedTagHi: 'कक्षा 10 बोर्ड · हर साल पूछा जाता है',
    exams: ['all', 'board_10'],
  },
  {
    id: 'c10_pyq_3',
    question: 'Three resistors of 6 Ω each are connected in parallel. What is their equivalent resistance?',
    questionHi: '6 Ω के तीन प्रतिरोध समानांतर क्रम में जुड़े हैं। तुल्य प्रतिरोध कितना होगा?',
    options: ['18 Ω', '6 Ω', '3 Ω', '2 Ω'],
    optionsHi: ['18 Ω', '6 Ω', '3 Ω', '2 Ω'],
    correctIndex: 3,
    explanation: '1/R = 1/6 + 1/6 + 1/6 = 3/6 = 1/2 ⇒ R = 2 Ω.',
    explanationHi: '1/R = 1/6 + 1/6 + 1/6 = 3/6 = 1/2 ⇒ R = 2 Ω।',
    subject: 'Science',
    subjectHi: 'विज्ञान',
    priority: 'critical',
    askedTag: 'Class 10 Board · Repeated Numerical',
    askedTagHi: 'कक्षा 10 बोर्ड · बार-बार पूछा गया आंकिक प्रश्न',
    exams: ['all', 'board_10'],
  },
  {
    id: 'c10_pyq_4',
    question: 'Which defect of vision is corrected using a Concave Lens?',
    questionHi: 'निकट दृष्टि दोष (Myopia) के निवारण के लिए किस लेंस का उपयोग किया जाता है?',
    options: ['Concave Lens', 'Convex Lens', 'Cylindrical Lens', 'Plane Mirror'],
    optionsHi: ['अवतल लेंस (Concave Lens)', 'उत्तल लेंस (Convex Lens)', 'बेलनाकार लेंस', 'समतल दर्पण'],
    correctIndex: 0,
    explanation: 'In Myopia, distant objects focus in front of the retina. A concave (diverging) lens focuses rays back on the retina.',
    explanationHi: 'निकट दृष्टि दोष में दूर की वस्तु का प्रतिबिंब रेटिना के आगे बनता है; अवतल लेंस इसे ठीक रेटिना पर बनाता है।',
    subject: 'Science',
    subjectHi: 'विज्ञान',
    priority: 'high',
    askedTag: 'Class 10 Board · High Priority',
    askedTagHi: 'कक्षा 10 बोर्ड · अति महत्वपूर्ण',
    exams: ['all', 'board_10'],
  },
  {
    id: 'c10_pyq_5',
    question: 'If discriminant (b² − 4ac) of a quadratic equation is 0, what is the nature of its roots?',
    questionHi: 'यदि द्विघात समीकरण का विविक्तकर (b² − 4ac) शून्य हो, तो मूलों की प्रकृति क्या होगी?',
    options: ['Two distinct real roots', 'Two equal real roots', 'No real roots', 'One imaginary root'],
    optionsHi: ['दो भिन्न वास्तविक मूल', 'दो बराबर वास्तविक मूल', 'कोई वास्तविक मूल नहीं', 'एक काल्पनिक मूल'],
    correctIndex: 1,
    explanation: 'When D = b² − 4ac = 0, both roots are real and equal: x = −b / (2a).',
    explanationHi: 'जब D = b² − 4ac = 0 होता है, तो दोनों मूल वास्तविक और समान (−b/2a) होते हैं।',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'critical',
    askedTag: 'Class 10 Board Maths · 5+ times',
    askedTagHi: 'कक्षा 10 बोर्ड गणित · 5+ बार पूछा गया',
    exams: ['all', 'board_10'],
  },
  {
    id: 'c10_pyq_6',
    question: 'What is the value of (1 + tan²θ) / (1 + cot²θ)?',
    questionHi: '(1 + tan²θ) / (1 + cot²θ) का मान क्या होता है?',
    options: ['sin²θ', 'cos²θ', 'tan²θ', 'cot²θ'],
    optionsHi: ['sin²θ', 'cos²θ', 'tan²θ', 'cot²θ'],
    correctIndex: 2,
    explanation: '1+tan²θ = sec²θ = 1/cos²θ and 1+cot²θ = cosec²θ = 1/sin²θ. Ratio = sin²θ/cos²θ = tan²θ.',
    explanationHi: '1+tan²θ = sec²θ तथा 1+cot²θ = cosec²θ; भाग देने पर sin²θ/cos²θ = tan²θ मिलता है।',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'high',
    askedTag: 'Class 10 Board Maths · Repeated',
    askedTagHi: 'कक्षा 10 बोर्ड गणित · बार-बार पूछा गया',
    exams: ['all', 'board_10'],
  },
  {
    id: 'c10_pyq_7',
    question: 'In which year did the Chauri-Chaura incident lead to calling off the Non-Cooperation Movement?',
    questionHi: 'चौरी-चौरा कांड के कारण गांधीजी ने असहयोग आंदोलन किस वर्ष स्थगित किया था?',
    options: ['1919', '1920', '1922', '1930'],
    optionsHi: ['1919', '1920', '1922', '1930'],
    correctIndex: 2,
    explanation: 'On 5 February 1922 at Chauri-Chaura (Gorakhpur, UP), violence broke out, prompting Gandhiji to suspend the movement.',
    explanationHi: '5 फरवरी 1922 को गोरखपुर (UP) के चौरी-चौरा में हिंसा होने के कारण गांधीजी ने असहयोग आंदोलन स्थगित कर दिया।',
    subject: 'Social Science',
    subjectHi: 'सामाजिक विज्ञान',
    priority: 'critical',
    askedTag: 'Class 10 Board SST · Repeated',
    askedTagHi: 'कक्षा 10 बोर्ड सामाजिक विज्ञान · बार-बार पूछा गया',
    exams: ['all', 'board_10'],
  },
  {
    id: 'c10_pyq_8',
    question: 'Which soil is best suited for growing cotton in India?',
    questionHi: 'भारत में कपास की खेती के लिए सबसे उपयुक्त मिट्टी कौन-सी है?',
    options: ['Alluvial Soil', 'Black Soil (Regur)', 'Red Soil', 'Desert Soil'],
    optionsHi: ['जलोढ़ मिट्टी', 'काली मिट्टी (रेगुर मृदा)', 'लाल मिट्टी', 'मरुस्थलीय मिट्टी'],
    correctIndex: 1,
    explanation: 'Black soil (Regur) retains moisture well and is ideal for cotton cultivation.',
    explanationHi: 'काली मिट्टी (रेगुर मृदा) में नमी धारण करने की क्षमता अधिक होती है; यह कपास के लिए सर्वोत्तम है।',
    subject: 'Social Science',
    subjectHi: 'सामाजिक विज्ञान',
    priority: 'high',
    askedTag: 'Class 10 Board SST · Map & MCQ',
    askedTagHi: 'कक्षा 10 बोर्ड SST · बहुविकल्पीय व मानचित्र',
    exams: ['all', 'board_10'],
  },

  // ============ CLASS 12 BOARD PYQs (STRICT — NO JEE/NEET MIXING!) ============
  {
    id: 'c12_pyq_1',
    question: 'Kirchhoff’s First Law (Junction Rule, ΣI = 0) is based on the conservation of:',
    questionHi: 'किरचॉफ का प्रथम नियम (संधि नियम, ΣI = 0) किस संरक्षण सिद्धांत पर आधारित है?',
    options: ['Energy', 'Charge', 'Momentum', 'Mass'],
    optionsHi: ['ऊर्जा संरक्षण', 'आवेश संरक्षण', 'संवेग संरक्षण', 'द्रव्यमान संरक्षण'],
    correctIndex: 1,
    explanation: 'At any electrical junction, total incoming charge per second equals total outgoing charge per second (Charge Conservation).',
    explanationHi: 'किसी संधि पर प्रवेश करने वाली कुल धारा = निकलने वाली कुल धारा; यह आवेश संरक्षण पर आधारित है।',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'critical',
    askedTag: 'Class 12 Board Physics · Repeated 6×',
    askedTagHi: 'कक्षा 12 बोर्ड भौतिक विज्ञान · 6 बार पूछा गया',
    exams: ['all', 'board_12'],
  },
  {
    id: 'c12_pyq_2',
    question: 'What is the SI unit of Electric Flux (Φ)?',
    questionHi: 'विद्युत फ्लक्स (Φ) का SI मात्रक क्या होता है?',
    options: ['N/C', 'N·m²/C (or V·m)', 'J/s', 'C/m²'],
    optionsHi: ['N/C', 'N·m²/C (या V·m)', 'J/s', 'C/m²'],
    correctIndex: 1,
    explanation: 'Φ = E · A, where E is N/C (or V/m) and A is m², giving N·m²/C or V·m.',
    explanationHi: 'Φ = E · A होता है, अतः मात्रक (N/C)×m² = N·m²/C या V·m होता है।',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'high',
    askedTag: 'Class 12 Board Physics · OMR/MCQ',
    askedTagHi: 'कक्षा 12 बोर्ड भौतिक विज्ञान · MCQ',
    exams: ['all', 'board_12'],
  },
  {
    id: 'c12_pyq_3',
    question: 'For a first-order chemical reaction, half-life (t₁/₂) depends on:',
    questionHi: 'प्रथम कोटि की रासायनिक अभिक्रिया का अर्ध-आयु काल (t₁/₂) किस पर निर्भर करता है?',
    options: ['Initial concentration [R]₀', 'Square of [R]₀', 'Rate constant k only', 'Pressure only'],
    optionsHi: ['प्रारंभिक सांद्रता [R]₀ पर', '[R]₀ के वर्ग पर', 'केवल वेग स्थिरांक k पर', 'केवल दाब पर'],
    correctIndex: 2,
    explanation: 't₁/₂ = 0.693 / k is completely independent of initial reactant concentration.',
    explanationHi: 'सूत्र t₁/₂ = 0.693 / k होता है — यह प्रारंभिक सांद्रता पर निर्भर नहीं करता।',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    priority: 'critical',
    askedTag: 'Class 12 Board Chemistry · 5+ times',
    askedTagHi: 'कक्षा 12 बोर्ड रसायन विज्ञान · 5+ बार पूछा गया',
    exams: ['all', 'board_12'],
  },
  {
    id: 'c12_pyq_4',
    question: 'In angiosperms (flowering plants), the endosperm formed after triple fusion is:',
    questionHi: 'आवृतबीजी (पुष्पी) पादपों में त्रिसंलयन से बना भ्रूणपोष (Endosperm) होता है:',
    options: ['Haploid (n)', 'Diploid (2n)', 'Triploid (3n)', 'Tetraploid (4n)'],
    optionsHi: ['अगुणित (n)', 'द्विगुणित (2n)', 'त्रिगुणित (3n)', 'चतुर्गुणित (4n)'],
    correctIndex: 2,
    explanation: 'One male gamete (n) fuses with two polar nuclei (n+n) to form a triploid (3n) endosperm.',
    explanationHi: 'एक नर युग्मक (n) दो ध्रुवीय केंद्रकों (n+n) से मिलकर त्रिगुणित (3n) भ्रूणपोष बनाता है।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'high',
    askedTag: 'Class 12 Board Biology · Repeated',
    askedTagHi: 'कक्षा 12 बोर्ड जीव विज्ञान · बार-बार पूछा गया',
    exams: ['all', 'board_12'],
  },
  {
    id: 'c12_pyq_5',
    question: 'What is the value of ∫₀^(π/2) [√sin x / (√sin x + √cos x)] dx?',
    questionHi: '∫₀^(π/2) [√sin x / (√sin x + √cos x)] dx का मान ज्ञात कीजिए:',
    options: ['π/2', 'π/4', '1', '0'],
    optionsHi: ['π/2', 'π/4', '1', '0'],
    correctIndex: 1,
    explanation: 'Applying King property x → π/2 − x gives 2I = ∫₀^(π/2) 1 dx = π/2 ⇒ I = π/4.',
    explanationHi: 'किंग प्रॉपर्टी (x → π/2 − x) से 2I = π/2 ⇒ I = π/4 प्राप्त होता है।',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'critical',
    askedTag: 'Class 12 Board Maths · Repeated 6×',
    askedTagHi: 'कक्षा 12 बोर्ड गणित · 6 बार पूछा गया',
    exams: ['all', 'board_12'],
  },

  // ============ COMPETITIVE EXAMS (JEE / NEET / SSC / UPSC / RAILWAY / BANKING) ============
  {
    id: 'jee_pyq_1',
    question: 'If the kinetic energy of a moving particle is quadrupled (4×), its de Broglie wavelength becomes:',
    questionHi: 'यदि किसी कण की गतिज ऊर्जा 4 गुनी कर दी जाए, तो उसकी डी-ब्रोग्ली तरंगदैर्घ्य हो जाएगी:',
    options: ['4 times', '2 times', 'Half (1/2)', 'One-fourth (1/4)'],
    optionsHi: ['4 गुनी', '2 गुनी', 'आधी (1/2)', 'एक-चौथाई (1/4)'],
    correctIndex: 2,
    explanation: 'λ = h / √(2mK) ⇒ λ ∝ 1/√K. When K becomes 4K, √4 = 2 so λ becomes λ/2.',
    explanationHi: 'λ = h/√(2mK) ⇒ K को 4K करने पर λ आधी (1/2) रह जाती है।',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'critical',
    askedTag: 'JEE Main · Modern Physics PYQ',
    askedTagHi: 'JEE Main · आधुनिक भौतिकी PYQ',
    exams: ['jee'],
  },
  {
    id: 'neet_pyq_1',
    question: 'Which chamber of the human heart pumps oxygenated blood into the Aorta?',
    questionHi: 'मानव हृदय का कौन-सा कक्ष शुद्ध (ऑक्सीजनयुक्त) रक्त को महाधमनी में पंप करता है?',
    options: ['Right Atrium', 'Right Ventricle', 'Left Atrium', 'Left Ventricle'],
    optionsHi: ['दायाँ आलिंद', 'दायाँ निलय', 'बायाँ आलिंद', 'बायाँ निलय'],
    correctIndex: 3,
    explanation: 'The Left Ventricle has the thickest muscular wall to pump oxygenated blood to the entire body through the Aorta.',
    explanationHi: 'बाएँ निलय की पेशीय भित्ति सबसे मोटी होती है ताकि यह शुद्ध रक्त पूरे शरीर में पंप कर सके।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'critical',
    askedTag: 'NEET UG · NCERT Line PYQ',
    askedTagHi: 'NEET UG · NCERT आधारित प्रश्न',
    exams: ['neet'],
  },
  {
    id: 'neet_pyq_2',
    question: 'Where does the Light-dependent reaction of photosynthesis occur inside a chloroplast?',
    questionHi: 'हरितलवक में प्रकाश संश्लेषण की प्रकाश अभिक्रिया कहाँ होती है?',
    options: ['Stroma', 'Thylakoid / Grana', 'Mitochondria', 'Cytoplasm'],
    optionsHi: ['स्ट्रोमा', 'थाइलाकोइड / ग्राना', 'माइटोकॉन्ड्रिया', 'कोशिका द्रव्य'],
    correctIndex: 1,
    explanation: 'Light reaction occurs in Grana/Thylakoids (ATP & NADPH formed); Dark reaction (Calvin cycle) occurs in Stroma.',
    explanationHi: 'प्रकाश अभिक्रिया ग्राना/थाइलाकोइड में होती है और अंधकार अभिक्रिया स्ट्रोमा में।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'high',
    askedTag: 'NEET UG · Repeated 4×',
    askedTagHi: 'NEET UG · 4 बार पूछा गया',
    exams: ['neet'],
  },
  {
    id: 'comp_pyq_1',
    question: 'Which Article of the Indian Constitution was called the "Heart and Soul" by Dr. B.R. Ambedkar?',
    questionHi: 'डॉ. भीमराव अंबेडकर ने किस अनुच्छेद को "संविधान की आत्मा" कहा था?',
    options: ['Article 14', 'Article 19', 'Article 21', 'Article 32'],
    optionsHi: ['अनुच्छेद 14', 'अनुच्छेद 19', 'अनुच्छेद 21', 'अनुच्छेद 32'],
    correctIndex: 3,
    explanation: 'Article 32 guarantees Right to Constitutional Remedies allowing citizens to move the Supreme Court for enforcement of Fundamental Rights.',
    explanationHi: 'अनुच्छेद 32 संवैधानिक उपचारों का अधिकार देता है, जिसके तहत नागरिक सीधे सर्वोच्च न्यायालय जा सकते हैं।',
    subject: 'Polity',
    subjectHi: 'राजव्यवस्था',
    priority: 'critical',
    askedTag: 'UPSC, SSC CGL, RRB (Asked 6+ times)',
    askedTagHi: 'UPSC, SSC CGL, RRB (6+ बार पूछा गया)',
    exams: ['upsc', 'ssc', 'railway', 'banking'],
  },
  {
    id: 'comp_pyq_2',
    question: 'Which Amendment added "Socialist", "Secular" and "Integrity" to the Preamble?',
    questionHi: 'किस संविधान संशोधन द्वारा प्रस्तावना में "समाजवादी", "पंथनिरपेक्ष" और "अखंडता" शब्द जोड़े गए?',
    options: ['24th (1971)', '42nd (1976)', '44th (1978)', '73rd (1992)'],
    optionsHi: ['24वाँ (1971)', '42वाँ (1976)', '44वाँ (1978)', '73वाँ (1992)'],
    correctIndex: 1,
    explanation: 'The 42nd Constitutional Amendment (1976), known as Mini-Constitution, added those three words and Fundamental Duties.',
    explanationHi: '42वाँ संशोधन (1976) "लघु संविधान" कहलाता है; इसने ये तीन शब्द व मौलिक कर्तव्य जोड़े।',
    subject: 'Polity',
    subjectHi: 'राजव्यवस्था',
    priority: 'critical',
    askedTag: 'UPSC, SSC, State PCS (7+ times)',
    askedTagHi: 'UPSC, SSC, State PCS (7+ बार पूछा गया)',
    exams: ['upsc', 'ssc', 'railway', 'banking'],
  },
  {
    id: 'comp_pyq_3',
    question: 'What happens to liquidity when RBI INCREASES the Repo Rate?',
    questionHi: 'जब RBI रेपो दर (Repo Rate) बढ़ाता है, तो बाजार में तरलता (पैसा) पर क्या असर पड़ता है?',
    options: ['Liquidity increases sharply', 'Borrowing gets costlier & liquidity tightens', 'No effect on loans', 'Inflation doubles automatically'],
    optionsHi: ['तरलता तेजी से बढ़ती है', 'कर्ज महँगा होता है व तरलता घटती है', 'कर्ज पर कोई असर नहीं', 'महँगाई अपने-आप दोगुनी होती है'],
    correctIndex: 1,
    explanation: 'Higher Repo Rate raises commercial banks’ borrowing cost from RBI, curbing excess liquidity and inflation.',
    explanationHi: 'रेपो दर बढ़ने से बैंकों के लिए RBI से कर्ज महँगा होता है, जिससे बाजार की तरलता व महँगाई नियंत्रित होती है।',
    subject: 'Economy',
    subjectHi: 'अर्थव्यवस्था',
    priority: 'high',
    askedTag: 'IBPS, SBI, UPSC, SSC',
    askedTagHi: 'IBPS, SBI, UPSC, SSC',
    exams: ['banking', 'upsc', 'ssc'],
  },
  {
    id: 'comp_pyq_4',
    question: 'Which river flows WESTWARD into the Arabian Sea forming an estuary?',
    questionHi: 'निम्न में से कौन-सी नदी पश्चिम की ओर अरब सागर में बहकर एश्चुअरी (ज्वारनदमुख) बनाती है?',
    options: ['Godavari', 'Krishna', 'Narmada', 'Mahanadi'],
    optionsHi: ['गोदावरी', 'कृष्णा', 'नर्मदा', 'महानदी'],
    correctIndex: 2,
    explanation: 'Narmada and Tapi are major west-flowing rivers emptying into the Arabian Sea.',
    explanationHi: 'नर्मदा और तापी पश्चिम की ओर बहकर अरब सागर में गिरती हैं और एश्चुअरी बनाती हैं।',
    subject: 'Geography',
    subjectHi: 'भूगोल',
    priority: 'high',
    askedTag: 'SSC, Railway, UPSC',
    askedTagHi: 'SSC, रेलवे, UPSC',
    exams: ['upsc', 'ssc', 'railway'],
  },
  // Extra Class 10 Board PYQs (strictly Class 10 only)
  {
    id: 'b10_pyq_9',
    question: 'What is the pH value of pure neutral water at 25°C?',
    questionHi: '25°C पर शुद्ध उदासीन जल का pH मान कितना होता है?',
    options: ['0', '5', '7', '14'],
    optionsHi: ['0', '5', '7', '14'],
    correctIndex: 2,
    explanation: 'Neutral solutions have pH = 7. Below 7 is acidic, above 7 is basic.',
    explanationHi: 'उदासीन विलयन का pH मान 7 होता है। 7 से कम अम्लीय और 7 से अधिक क्षारीय होता है।',
    subject: 'Science',
    subjectHi: 'विज्ञान',
    priority: 'critical',
    askedTag: 'Class 10 Board · Repeated 6×',
    askedTagHi: 'कक्षा 10 बोर्ड · 6 बार पूछा गया',
    exams: ['all', 'board_10'],
  },
  {
    id: 'b10_pyq_10',
    question: 'Which gas is released during photosynthesis by green plants?',
    questionHi: 'हरे पौधों में प्रकाश संश्लेषण के दौरान कौन-सी गैस निकलती है?',
    options: ['Carbon dioxide', 'Nitrogen', 'Oxygen', 'Methane'],
    optionsHi: ['कार्बन डाइऑक्साइड', 'नाइट्रोजन', 'ऑक्सीजन', 'मीथेन'],
    correctIndex: 2,
    explanation: 'During photosynthesis, plants take in CO₂ and water to produce glucose and release Oxygen (O₂).',
    explanationHi: 'प्रकाश संश्लेषण में पौधे CO₂ व जल से ग्लूकोज़ बनाते हैं और ऑक्सीजन गैस बाहर छोड़ते हैं।',
    subject: 'Science',
    subjectHi: 'विज्ञान',
    priority: 'high',
    askedTag: 'Class 10 Board · Biology MCQ',
    askedTagHi: 'कक्षा 10 बोर्ड · जीव विज्ञान MCQ',
    exams: ['all', 'board_10'],
  },
  {
    id: 'b10_pyq_11',
    question: 'What is the sum of the first n natural numbers?',
    questionHi: 'प्रथम n प्राकृतिक संख्याओं का योगफल क्या होता है?',
    options: ['n(n − 1)/2', 'n(n + 1)/2', 'n²', '2n + 1'],
    optionsHi: ['n(n − 1)/2', 'n(n + 1)/2', 'n²', '2n + 1'],
    correctIndex: 1,
    explanation: 'Using the AP sum formula Sₙ = (n/2)(a + l) = n(n + 1)/2.',
    explanationHi: 'समांतर श्रेणी सूत्र Sₙ = (n/2)(a + l) से प्रथम n प्राकृतिक संख्याओं का योग n(n+1)/2 होता है।',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'high',
    askedTag: 'Class 10 Board · AP Formula',
    askedTagHi: 'कक्षा 10 बोर्ड · समांतर श्रेणी सूत्र',
    exams: ['all', 'board_10'],
  },
  {
    id: 'b10_pyq_12',
    question: 'Who was the author of "Hind Swaraj"?',
    questionHi: '"हिंद स्वराज" पुस्तक के लेखक कौन थे?',
    options: ['Jawaharlal Nehru', 'Mahatma Gandhi', 'Bal Gangadhar Tilak', 'Subhas Chandra Bose'],
    optionsHi: ['जवाहरलाल नेहरू', 'महात्मा गांधी', 'बाल गंगाधर तिलक', 'सुभाष चंद्र बोस'],
    correctIndex: 1,
    explanation: 'Mahatma Gandhi wrote Hind Swaraj in 1909 emphasizing non-violence and self-rule.',
    explanationHi: 'महात्मा गांधी ने 1909 में "हिंद स्वराज" पुस्तक लिखी थी।',
    subject: 'Social Science',
    subjectHi: 'सामाजिक विज्ञान',
    priority: 'critical',
    askedTag: 'Class 10 Board · History Repeated',
    askedTagHi: 'कक्षा 10 बोर्ड · इतिहास (बार-बार पूछा गया)',
    exams: ['all', 'board_10'],
  },
  // Extra Class 12 Board PYQs (strictly Class 12 only)
  {
    id: 'b12_pyq_6',
    question: 'Which lens is used to correct Hypermetropia (far-sightedness)?',
    questionHi: 'दूर दृष्टि दोष (Hypermetropia) के निवारण के लिए किस लेंस का उपयोग किया जाता है?',
    options: ['Concave lens', 'Convex lens', 'Plane mirror', 'Prism'],
    optionsHi: ['अवतल लेंस', 'उत्तल लेंस', 'समतल दर्पण', 'प्रिज़्म'],
    correctIndex: 1,
    explanation: 'A convex (converging) lens converges rays before they enter the eye so the image forms on the retina.',
    explanationHi: 'उत्तल (अभिसारी) लेंस प्रकाश किरणों को रेटिना पर केंद्रित करके दूर दृष्टि दोष ठीक करता है।',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'high',
    askedTag: 'Class 12 Board · Ray Optics',
    askedTagHi: 'कक्षा 12 बोर्ड · किरण प्रकाशिकी',
    exams: ['all', 'board_12'],
  },
  {
    id: 'b12_pyq_7',
    question: 'What is the hybridization of carbon in methane (CH₄)?',
    questionHi: 'मेथेन (CH₄) में कार्बन का संकरण (Hybridization) क्या होता है?',
    options: ['sp', 'sp²', 'sp³', 'sp³d'],
    optionsHi: ['sp', 'sp²', 'sp³', 'sp³d'],
    correctIndex: 2,
    explanation: 'Methane has 4 sigma bonds around carbon giving tetrahedral geometry and sp³ hybridization (109.5°).',
    explanationHi: 'मेथेन में 4 सिग्मा बंध होते हैं, इसलिए इसका संकरण sp³ और ज्यामिति चतुष्फलकीय होती है।',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    priority: 'critical',
    askedTag: 'Class 12 Board · Repeated MCQ',
    askedTagHi: 'कक्षा 12 बोर्ड · बार-बार पूछा गया',
    exams: ['all', 'board_12'],
  },
  {
    id: 'b12_pyq_8',
    question: 'What is the derivative of sin(x) with respect to x?',
    questionHi: 'x के सापेक्ष sin(x) का अवकलज (Derivative) क्या होता है?',
    options: ['−cos(x)', 'cos(x)', '−sin(x)', 'sec²(x)'],
    optionsHi: ['−cos(x)', 'cos(x)', '−sin(x)', 'sec²(x)'],
    correctIndex: 1,
    explanation: 'd/dx [sin(x)] = cos(x).',
    explanationHi: 'सूत्रानुसार d/dx [sin(x)] = cos(x) होता है।',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'high',
    askedTag: 'Class 12 Board · Calculus 1-Mark',
    askedTagHi: 'कक्षा 12 बोर्ड · अवकलन MCQ',
    exams: ['all', 'board_12'],
  },
  {
    id: 'b12_pyq_9',
    question: 'Which enzyme is called "Molecular Scissors" in Genetic Engineering?',
    questionHi: 'जेनेटिक इंजीनियरिंग में "आणविक कैंची" किस एंजाइम को कहा जाता है?',
    options: ['DNA Ligase', 'Restriction Endonuclease', 'RNA Polymerase', 'Amylase'],
    optionsHi: ['डीएनए लाइगेज', 'प्रतिबंधन एंडोन्यूक्लिएज', 'आरएनए पॉलीमरेज', 'एमाइलेज'],
    correctIndex: 1,
    explanation: 'Restriction endonucleases cut DNA at specific recognition sequences.',
    explanationHi: 'प्रतिबंधन एंडोन्यूक्लिएज DNA को विशिष्ट स्थानों पर काटते हैं, इसलिए इन्हें आणविक कैंची कहते हैं।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'critical',
    askedTag: 'Class 12 Board · Biotechnology',
    askedTagHi: 'कक्षा 12 बोर्ड · जैव प्रौद्योगिकी',
    exams: ['all', 'board_12'],
  },
  {
    id: 'b12_pyq_10',
    question: 'In a pure inductive AC circuit, what is the phase difference between voltage and current?',
    questionHi: 'शुद्ध प्रेरकीय प्रत्यावर्ती धारा परिपथ में वोल्टेज और धारा के बीच कलांतर कितना होता है?',
    options: ['0°', '45°', '90° (Current lags)', '180°'],
    optionsHi: ['0°', '45°', '90° (धारा पीछे रहती है)', '180°'],
    correctIndex: 2,
    explanation: 'In a pure inductor, current lags behind the applied voltage by π/2 (90°).',
    explanationHi: 'शुद्ध प्रेरक में धारा वोल्टेज से π/2 (90°) पश्चगामी (पीछे) होती है।',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'critical',
    askedTag: 'Class 12 Board · AC Circuit PYQ',
    askedTagHi: 'कक्षा 12 बोर्ड · प्रत्यावर्ती धारा PYQ',
    exams: ['all', 'board_12'],
  },
  // Extra JEE Main PYQs
  {
    id: 'jee_pyq_2',
    question: 'What is the dimensional formula of Planck’s constant (h)?',
    questionHi: 'प्लांक नियतांक (h) का विमीय सूत्र क्या होता है?',
    options: ['[ML²T⁻¹]', '[ML²T⁻²]', '[MLT⁻¹]', '[M⁰L²T⁻¹]'],
    optionsHi: ['[ML²T⁻¹]', '[ML²T⁻²]', '[MLT⁻¹]', '[M⁰L²T⁻¹]'],
    correctIndex: 0,
    explanation: 'E = hν ⇒ h = E/ν = [ML²T⁻²] / [T⁻¹] = [ML²T⁻¹] (same as angular momentum).',
    explanationHi: 'E = hν ⇒ h = E/ν = [ML²T⁻²]/[T⁻¹] = [ML²T⁻¹] (कोणीय संवेग के समान)।',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'critical',
    askedTag: 'JEE Main · Units & Dimensions',
    askedTagHi: 'JEE Main · मात्रक व विमाएँ',
    exams: ['jee'],
  },
  {
    id: 'jee_pyq_3',
    question: 'The value of lim (x→0) [sin(x)/x] is:',
    questionHi: 'lim (x→0) [sin(x)/x] का मान क्या होता है?',
    options: ['0', '1', '∞', '−1'],
    optionsHi: ['0', '1', '∞', '−1'],
    correctIndex: 1,
    explanation: 'By standard limit identity (or L’Hôpital’s rule), lim x→0 sin(x)/x = 1.',
    explanationHi: 'मानक सीमा सूत्र के अनुसार lim x→0 sin(x)/x = 1 होता है।',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'high',
    askedTag: 'JEE Main · Limits PYQ',
    askedTagHi: 'JEE Main · सीमा (Limits) PYQ',
    exams: ['jee'],
  },
  {
    id: 'jee_pyq_4',
    question: 'Which compound shows the highest boiling point among H₂O, H₂S, H₂Se, H₂Te?',
    questionHi: 'H₂O, H₂S, H₂Se और H₂Te में किसका क्वथनांक सबसे अधिक होता है?',
    options: ['H₂O', 'H₂S', 'H₂Se', 'H₂Te'],
    optionsHi: ['H₂O', 'H₂S', 'H₂Se', 'H₂Te'],
    correctIndex: 0,
    explanation: 'Water (H₂O) forms strong intermolecular hydrogen bonds, giving it the highest boiling point.',
    explanationHi: 'जल (H₂O) में प्रबल अंतरआण्विक हाइड्रोजन बंध के कारण इसका क्वथनांक सर्वाधिक होता है।',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    priority: 'critical',
    askedTag: 'JEE Main · Chemical Bonding',
    askedTagHi: 'JEE Main · रासायनिक बंधन',
    exams: ['jee'],
  },
  {
    id: 'jee_pyq_5',
    question: 'For a projectile thrown at angle θ, horizontal range is maximum when θ equals:',
    questionHi: 'किसी प्रक्षेप्य का क्षैतिज परास अधिकतम किस कोण θ पर होता है?',
    options: ['30°', '45°', '60°', '90°'],
    optionsHi: ['30°', '45°', '60°', '90°'],
    correctIndex: 1,
    explanation: 'R = (u² sin2θ)/g is maximum when sin2θ = 1 ⇒ 2θ = 90° ⇒ θ = 45°.',
    explanationHi: 'R = (u² sin2θ)/g अधिकतम तब होता है जब 2θ = 90°, अर्थात् θ = 45°।',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'high',
    askedTag: 'JEE Main · Kinematics',
    askedTagHi: 'JEE Main · गतिकी PYQ',
    exams: ['jee'],
  },
  {
    id: 'jee_pyq_6',
    question: 'What is the eccentricity (e) of a parabola?',
    questionHi: 'परवलय (Parabola) की उत्केंद्रता (e) का मान क्या होता है?',
    options: ['e < 1', 'e = 1', 'e > 1', 'e = 0'],
    optionsHi: ['e < 1', 'e = 1', 'e > 1', 'e = 0'],
    correctIndex: 1,
    explanation: 'Circle: e = 0, Ellipse: e < 1, Parabola: e = 1, Hyperbola: e > 1.',
    explanationHi: 'वृत्त: e=0, दीर्घवृत्त: e<1, परवलय: e=1, अतिपरवलय: e>1।',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'expected',
    askedTag: 'JEE Main · Conic Sections',
    askedTagHi: 'JEE Main · शांकव परिच्छेद',
    exams: ['jee'],
  },
  // Extra NEET UG PYQs
  {
    id: 'neet_pyq_3',
    question: 'Which organelle is known as the "Powerhouse of the Cell"?',
    questionHi: 'किस कोशिकांग को "कोशिका का बिजलीघर (Powerhouse)" कहा जाता है?',
    options: ['Golgi apparatus', 'Ribosome', 'Mitochondria', 'Lysosome'],
    optionsHi: ['गॉल्जीकाय', 'राइबोसोम', 'माइटोकॉन्ड्रिया', 'लाइसोसोम'],
    correctIndex: 2,
    explanation: 'Mitochondria generate ATP via aerobic cellular respiration.',
    explanationHi: 'माइटोकॉन्ड्रिया वायवीय श्वसन द्वारा ATP ऊर्जा उत्पन्न करता है।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'critical',
    askedTag: 'NEET UG · Cell Biology',
    askedTagHi: 'NEET UG · कोशिका विज्ञान',
    exams: ['neet'],
  },
  {
    id: 'neet_pyq_4',
    question: 'Deficiency of Vitamin D in children causes which disease?',
    questionHi: 'बच्चों में विटामिन D की कमी से कौन-सा रोग होता है?',
    options: ['Scurvy', 'Rickets', 'Beriberi', 'Night blindness'],
    optionsHi: ['स्कर्वी', 'रिकेट्स (सूखा रोग)', 'बेरी-बेरी', 'रतौंधी'],
    correctIndex: 1,
    explanation: 'Vitamin D regulates calcium absorption; deficiency causes Rickets in children.',
    explanationHi: 'विटामिन D की कमी से बच्चों की हड्डियाँ कमजोर हो जाती हैं जिसे रिकेट्स कहते हैं।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'high',
    askedTag: 'NEET UG · Human Nutrition',
    askedTagHi: 'NEET UG · मानव पोषण',
    exams: ['neet'],
  },
  {
    id: 'neet_pyq_5',
    question: 'Which hormone lowers blood glucose level in the human body?',
    questionHi: 'मानव शरीर में रक्त शर्करा (Blood Glucose) का स्तर कौन-सा हार्मोन कम करता है?',
    options: ['Glucagon', 'Insulin', 'Adrenaline', 'Thyroxine'],
    optionsHi: ['ग्लूकागॉन', 'इंसुलिन', 'एड्रिनेलिन', 'थायरोक्सिन'],
    correctIndex: 1,
    explanation: 'Insulin secreted by beta-cells of pancreas lowers blood sugar by promoting glycogen storage.',
    explanationHi: 'अग्न्याशय की बीटा कोशिकाओं से स्रावित इंसुलिन रक्त में शर्करा कम करता है।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'critical',
    askedTag: 'NEET UG · Endocrine System',
    askedTagHi: 'NEET UG · अंतःस्रावी तंत्र',
    exams: ['neet'],
  },
  {
    id: 'neet_pyq_6',
    question: 'Which blood group is known as the "Universal Donor"?',
    questionHi: 'कौन-सा रक्त समूह "सर्वदाता (Universal Donor)" कहलाता है?',
    options: ['AB+', 'O−', 'A+', 'B−'],
    optionsHi: ['AB+', 'O−', 'A+', 'B−'],
    correctIndex: 1,
    explanation: 'O negative (O−) RBCs lack A, B, and Rh antigens, making it the universal red-cell donor.',
    explanationHi: 'O− रक्त समूह में A, B और Rh एंटीजन नहीं होते, इसलिए यह सर्वदाता होता है।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'high',
    askedTag: 'NEET UG · Body Fluids',
    askedTagHi: 'NEET UG · शरीर द्रव एवं परिसंचरण',
    exams: ['neet'],
  },
  // Extra Competitive (SSC / UPSC / Railway / Banking) PYQs
  {
    id: 'comp_pyq_5',
    question: 'Who was the first President of Independent India?',
    questionHi: 'स्वतंत्र भारत के प्रथम राष्ट्रपति कौन थे?',
    options: ['Dr. S. Radhakrishnan', 'Dr. Rajendra Prasad', 'Jawaharlal Nehru', 'Sardar Patel'],
    optionsHi: ['डॉ. एस. राधाकृष्णन', 'डॉ. राजेंद्र प्रसाद', 'जवाहरलाल नेहरू', 'सरदार पटेल'],
    correctIndex: 1,
    explanation: 'Dr. Rajendra Prasad served as the first President of India (1950–1962).',
    explanationHi: 'डॉ. राजेंद्र प्रसाद भारत के प्रथम राष्ट्रपति (1950–1962) थे।',
    subject: 'Polity',
    subjectHi: 'राजव्यवस्था',
    priority: 'high',
    askedTag: 'SSC, Railway, Banking GK',
    askedTagHi: 'SSC, रेलवे, बैंकिंग GK',
    exams: ['upsc', 'ssc', 'railway', 'banking'],
  },
  {
    id: 'comp_pyq_6',
    question: 'Which gas is known as "Laughing Gas"?',
    questionHi: 'किस गैस को "हँसाने वाली गैस (Laughing Gas)" कहा जाता है?',
    options: ['Nitric oxide (NO)', 'Nitrous oxide (N₂O)', 'Nitrogen dioxide (NO₂)', 'Carbon monoxide'],
    optionsHi: ['नाइट्रिक ऑक्साइड (NO)', 'नाइट्रस ऑक्साइड (N₂O)', 'नाइट्रोजन डाइऑक्साइड (NO₂)', 'कार्बन मोनोऑक्साइड'],
    correctIndex: 1,
    explanation: 'Nitrous oxide (N₂O) causes mild euphoria and is commonly called laughing gas.',
    explanationHi: 'नाइट्रस ऑक्साइड (N₂O) को हँसाने वाली गैस कहा जाता है।',
    subject: 'Science',
    subjectHi: 'विज्ञान',
    priority: 'critical',
    askedTag: 'SSC CGL, RRB NTPC Repeated',
    askedTagHi: 'SSC CGL, RRB NTPC (बार-बार पूछा गया)',
    exams: ['ssc', 'railway', 'upsc'],
  },
  {
    id: 'comp_pyq_7',
    question: 'Where is the headquarters of the Reserve Bank of India (RBI)?',
    questionHi: 'भारतीय रिज़र्व बैंक (RBI) का मुख्यालय कहाँ स्थित है?',
    options: ['New Delhi', 'Mumbai', 'Kolkata', 'Chennai'],
    optionsHi: ['नई दिल्ली', 'मुंबई', 'कोलकाता', 'चेन्नई'],
    correctIndex: 1,
    explanation: 'RBI was established in 1935 in Kolkata and permanently shifted its headquarters to Mumbai in 1937.',
    explanationHi: 'RBI की स्थापना 1935 में हुई और 1937 में इसका मुख्यालय मुंबई स्थानांतरित हो गया।',
    subject: 'Economy',
    subjectHi: 'अर्थव्यवस्था',
    priority: 'critical',
    askedTag: 'IBPS, SBI, Banking, SSC',
    askedTagHi: 'IBPS, SBI, बैंकिंग, SSC',
    exams: ['banking', 'ssc', 'railway', 'upsc'],
  },
  {
    id: 'comp_pyq_8',
    question: 'Which Indian bank is the largest public sector bank in India?',
    questionHi: 'भारत का सबसे बड़ा सार्वजनिक क्षेत्र का बैंक कौन-सा है?',
    options: ['Punjab National Bank', 'State Bank of India', 'Bank of Baroda', 'Canara Bank'],
    optionsHi: ['पंजाब नेशनल बैंक', 'भारतीय स्टेट बैंक (SBI)', 'बैंक ऑफ बड़ौदा', 'केनरा बैंक'],
    correctIndex: 1,
    explanation: 'State Bank of India (SBI) is the largest commercial and public sector bank in India.',
    explanationHi: 'भारतीय स्टेट बैंक (SBI) देश का सबसे बड़ा सार्वजनिक क्षेत्र का बैंक है।',
    subject: 'Economy',
    subjectHi: 'अर्थव्यवस्था',
    priority: 'high',
    askedTag: 'IBPS, SBI, RBI Assistant',
    askedTagHi: 'IBPS, SBI, RBI असिस्टेंट',
    exams: ['banking'],
  },
  // ======== HIGH-LEVEL REPEATED EXAM HALL ADDITIONS ========
  // JEE Main High-Level Repeated Numericals & Concepts
  {
    id: 'jee_hl_1',
    question: 'An electric dipole of moment p is placed in a uniform electric field E at angle θ. The torque τ and potential energy U are:',
    questionHi: 'एकसमान विद्युत क्षेत्र E में कोण θ पर रखे द्विध्रुव आघूर्ण p वाले विद्युत द्विध्रुव का बल-आघूर्ण (τ) तथा स्थितिज ऊर्जा (U) क्रमशः होती है:',
    options: [
      'τ = pE cosθ, U = −pE sinθ',
      'τ = pE sinθ, U = −pE cosθ',
      'τ = pE sinθ, U = +pE cosθ',
      'τ = pE tanθ, U = −pE cosθ',
    ],
    optionsHi: [
      'τ = pE cosθ, U = −pE sinθ',
      'τ = pE sinθ, U = −pE cosθ',
      'τ = pE sinθ, U = +pE cosθ',
      'τ = pE tanθ, U = −pE cosθ',
    ],
    correctIndex: 1,
    explanation: 'Torque τ = p × E ⇒ pE sinθ. Potential energy U = −p · E ⇒ −pE cosθ (minimum at θ = 0°).',
    explanationHi: 'बल-आघूर्ण τ = p × E = pE sinθ तथा स्थितिज ऊर्जा U = −p · E = −pE cosθ होती है (θ = 0° पर स्थायी संतुलन)।',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'critical',
    askedTag: 'JEE Main 2020–2025 · Electrostatics',
    askedTagHi: 'JEE Main 2020–2025 · स्थिरवैद्युतिकी',
    exams: ['jee'],
  },
  {
    id: 'jee_hl_2',
    question: 'For the reaction N₂(g) + 3H₂(g) ⇌ 2NH₃(g), what is the exact relation between Kp and Kc?',
    questionHi: 'अभिक्रिया N₂(g) + 3H₂(g) ⇌ 2NH₃(g) के लिए Kp और Kc के बीच सही संबंध है:',
    options: ['Kp = Kc(RT)²', 'Kp = Kc(RT)⁻²', 'Kp = Kc(RT)', 'Kp = Kc'],
    optionsHi: ['Kp = Kc(RT)²', 'Kp = Kc(RT)⁻²', 'Kp = Kc(RT)', 'Kp = Kc'],
    correctIndex: 1,
    explanation: 'Δng = n(products) − n(reactants) = 2 − (1 + 3) = −2. Since Kp = Kc(RT)^Δng, Kp = Kc(RT)⁻².',
    explanationHi: 'Δng = उत्पादों के मोल − अभिकारकों के मोल = 2 − 4 = −2। इसलिए Kp = Kc(RT)⁻²।',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    priority: 'critical',
    askedTag: 'JEE Main · Chemical Equilibrium PYQ',
    askedTagHi: 'JEE Main · रासायनिक साम्य PYQ',
    exams: ['jee'],
  },
  {
    id: 'jee_hl_3',
    question: 'The value of the definite integral ∫₀^(π/2) [sin²x / (sin²x + cos²x)] dx is:',
    questionHi: 'निश्चित समाकलन ∫₀^(π/2) [sin²x / (sin²x + cos²x)] dx का मान है:',
    options: ['π/2', 'π/4', '1', '0'],
    optionsHi: ['π/2', 'π/4', '1', '0'],
    correctIndex: 1,
    explanation: 'Using King property x → π/2 − x, I = ∫₀^(π/2) cos²x dx. Adding both gives 2I = ∫₀^(π/2) (sin²x + cos²x) dx = ∫₀^(π/2) 1 dx = π/2 ⇒ I = π/4.',
    explanationHi: 'किंग प्रॉपर्टी (x → π/2 − x) से I = ∫₀^(π/2) cos²x dx। दोनों जोड़ने पर 2I = ∫₀^(π/2) 1 dx = π/2 ⇒ I = π/4।',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'critical',
    askedTag: 'JEE Main · Definite Integration Trap',
    askedTagHi: 'JEE Main · निश्चित समाकलन (ट्रिकी)',
    exams: ['jee'],
  },
  {
    id: 'jee_hl_4',
    question: 'If a matrix A is of order 3×3 and |A| = 5, what is the value of |adj(A)|?',
    questionHi: 'यदि 3×3 कोटि के वर्ग आव्यूह A के लिए |A| = 5 है, तो |adj(A)| का मान क्या होगा?',
    options: ['5', '15', '25', '125'],
    optionsHi: ['5', '15', '25', '125'],
    correctIndex: 2,
    explanation: 'For an n×n matrix, |adj(A)| = |A|^(n−1). Here n = 3, so |adj(A)| = 5^(3−1) = 5² = 25.',
    explanationHi: 'सूत्र |adj(A)| = |A|^(n−1) से, n = 3 होने पर |adj(A)| = 5² = 25।',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'critical',
    askedTag: 'JEE Main 2021–2025 · Determinants',
    askedTagHi: 'JEE Main 2021–2025 · सारणिक PYQ',
    exams: ['jee'],
  },
  // NEET UG High-Level Repeated NCERT PYQs
  {
    id: 'neet_hl_1',
    question: 'In a typical Mendelian dihybrid cross (RrYy × RrYy), what is the phenotypic ratio in the F₂ generation?',
    questionHi: 'मेंडल के द्विसंकर क्रॉस (RrYy × RrYy) की F₂ पीढ़ी में लक्षणप्ररूप (Phenotypic) अनुपात क्या होता है?',
    options: ['3 : 1', '1 : 2 : 1', '9 : 3 : 3 : 1', '9 : 7'],
    optionsHi: ['3 : 1', '1 : 2 : 1', '9 : 3 : 3 : 1', '9 : 7'],
    correctIndex: 2,
    explanation: 'Independent assortment produces 4 phenotype classes in the classic 9 : 3 : 3 : 1 ratio.',
    explanationHi: 'स्वतंत्र अपव्यूहन के नियम के कारण F₂ पीढ़ी में 9 : 3 : 3 : 1 का लक्षणप्ररूप अनुपात मिलता है।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'critical',
    askedTag: 'NEET UG · Genetics High-Yield',
    askedTagHi: 'NEET UG · आनुवंशिकी (मोस्ट रिपीटेड)',
    exams: ['neet'],
  },
  {
    id: 'neet_hl_2',
    question: 'Which enzyme synthesizes RNA from a DNA template during transcription?',
    questionHi: 'अनुलेखन (Transcription) के दौरान DNA टेम्पलेट से RNA का संश्लेषण कौन-सा एंजाइम करता है?',
    options: ['DNA Ligase', 'RNA Polymerase', 'Helicase', 'Reverse Transcriptase'],
    optionsHi: ['DNA लाइगेज़', 'RNA पॉलीमरेज़', 'हेलिकेज़', 'रिवर्स ट्रांसक्रिप्टेज़'],
    correctIndex: 1,
    explanation: 'DNA-dependent RNA polymerase reads the 3′→5′ template strand and synthesizes RNA in the 5′→3′ direction.',
    explanationHi: 'DNA-आश्रित RNA पॉलीमरेज़ 3′→5′ टेम्पलेट रज्जुक पढ़कर 5′→3′ दिशा में RNA बनाता है।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'critical',
    askedTag: 'NEET UG 2019–2025 · Molecular Basis',
    askedTagHi: 'NEET UG 2019–2025 · आण्विक आधार',
    exams: ['neet'],
  },
  {
    id: 'neet_hl_3',
    question: 'What is the bond order of the O₂ molecule according to Molecular Orbital Theory (MOT)?',
    questionHi: 'आण्विक कक्षक सिद्धांत (MOT) के अनुसार O₂ अणु की बंध कोटि (Bond Order) कितनी होती है?',
    options: ['1', '1.5', '2', '2.5'],
    optionsHi: ['1', '1.5', '2', '2.5'],
    correctIndex: 2,
    explanation: 'For O₂ (16 electrons): Nb = 10, Na = 6 ⇒ Bond Order = (10 − 6)/2 = 2 (paramagnetic due to 2 unpaired π* electrons).',
    explanationHi: 'O₂ (16 इलेक्ट्रॉन) में Nb = 10 और Na = 6, इसलिए बंध कोटि = (10 − 6)/2 = 2 (अनुचुंबकीय)।',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    priority: 'critical',
    askedTag: 'NEET UG · Chemical Bonding PYQ',
    askedTagHi: 'NEET UG · रासायनिक बंधन PYQ',
    exams: ['neet'],
  },
  {
    id: 'neet_hl_4',
    question: 'The ratio of de Broglie wavelengths of an electron and a proton accelerated through the same potential V is proportional to:',
    questionHi: 'समान विभवांतर V से त्वरित इलेक्ट्रॉन और प्रोटॉन की डी-ब्रोग्ली तरंगदैर्घ्य (λ) किसके व्युत्क्रमानुपाती होती है?',
    options: ['m', '√m', 'm²', '1/√m'],
    optionsHi: ['m', '√m', 'm²', '1/√m'],
    correctIndex: 1,
    explanation: 'Since λ = h / √(2meV), for identical charge e and voltage V, λ is inversely proportional to √m.',
    explanationHi: 'सूत्र λ = h / √(2meV) के अनुसार समान आवेश और विभवांतर पर λ, √m के व्युत्क्रमानुपाती होती है।',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'high',
    askedTag: 'NEET UG · Dual Nature Numerical',
    askedTagHi: 'NEET UG · विकिरण की द्वैत प्रकृति',
    exams: ['neet'],
  },
  // Class 12 Board High-Level Repeated Questions
  {
    id: 'c12_hl_1',
    question: 'The rate constant of a first-order reaction is 0.693 min⁻¹. What is its half-life (t₁/₂)?',
    questionHi: 'एक प्रथम कोटि की अभिक्रिया का वेग स्थिरांक k = 0.693 min⁻¹ है। इसकी अर्ध-आयु (t₁/₂) होगी:',
    options: ['0.5 min', '1 min', '2 min', '10 min'],
    optionsHi: ['0.5 मिनट', '1 मिनट', '2 मिनट', '10 मिनट'],
    correctIndex: 1,
    explanation: 'For a first-order reaction, t₁/₂ = 0.693 / k = 0.693 / 0.693 = 1 minute.',
    explanationHi: 'प्रथम कोटि अभिक्रिया के लिए t₁/₂ = 0.693 / k = 0.693 / 0.693 = 1 मिनट।',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    priority: 'critical',
    askedTag: 'Class 12 Board · Chemical Kinetics (3–5M)',
    askedTagHi: 'कक्षा 12 बोर्ड · रासायनिक बलगतिकी',
    exams: ['board_12'],
  },
  {
    id: 'c12_hl_2',
    question: 'In Young’s Double Slit Experiment, if slit separation (d) is halved and screen distance (D) is doubled, fringe width (β) becomes:',
    questionHi: 'यंग के द्वि-स्लिट प्रयोग में यदि स्लिटों के बीच की दूरी (d) आधी कर दी जाए और पर्दे की दूरी (D) दोगुनी कर दी जाए, तो फ्रिंज चौड़ाई (β) होगी:',
    options: ['Half', 'Same', 'Double', '4 times'],
    optionsHi: ['आधी', 'अपरिवर्तित', 'दोगुनी', '4 गुनी'],
    correctIndex: 3,
    explanation: 'Fringe width β = λD / d. Replacing D → 2D and d → d/2 yields β′ = 4(λD/d) = 4β.',
    explanationHi: 'β = λD / d से D → 2D और d → d/2 रखने पर नई फ्रिंज चौड़ाई β′ = 4β हो जाती है।',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    priority: 'critical',
    askedTag: 'Class 12 Board · Wave Optics',
    askedTagHi: 'कक्षा 12 बोर्ड · तरंग प्रकाशिकी',
    exams: ['board_12'],
  },
  {
    id: 'c12_hl_3',
    question: 'Which enzyme acts as "molecular scissors" to cut DNA at specific recognition sequences in biotechnology?',
    questionHi: 'जैव प्रौद्योगिकी में DNA को विशिष्ट स्थानों पर काटने वाली "आण्विक कैंची (Molecular Scissors)" कौन-सा एंजाइम है?',
    options: ['DNA Polymerase', 'DNA Ligase', 'Restriction Endonuclease', 'Amylase'],
    optionsHi: ['DNA पॉलीमरेज़', 'DNA लाइगेज़', 'प्रतिबंधन एंडोन्यूक्लिएज़', 'एमाइलेज़'],
    correctIndex: 2,
    explanation: 'Restriction endonucleases recognize palindromic sequences and cleave DNA at specific sites.',
    explanationHi: 'प्रतिबंधन एंडोन्यूक्लिएज़ एंजाइम पैलिंड्रोमिक अनुक्रम को पहचानकर DNA को काटता है।',
    subject: 'Biology',
    subjectHi: 'जीव विज्ञान',
    priority: 'critical',
    askedTag: 'Class 12 Board · Biotechnology PYQ',
    askedTagHi: 'कक्षा 12 बोर्ड · जैव प्रौद्योगिकी PYQ',
    exams: ['board_12'],
  },
  // Class 10 Board High-Level Numericals
  {
    id: 'c10_hl_1',
    question: 'Two resistors of 6 Ω and 3 Ω are connected in parallel across a 6 V battery. What is the total current drawn?',
    questionHi: '6 Ω और 3 Ω के दो प्रतिरोध समांतर क्रम में 6 V की बैटरी से जुड़े हैं। परिपथ में कुल धारा कितनी होगी?',
    options: ['1 A', '2 A', '3 A', '6 A'],
    optionsHi: ['1 A', '2 A', '3 A', '6 A'],
    correctIndex: 2,
    explanation: '1/R = 1/6 + 1/3 = 3/6 ⇒ R = 2 Ω. By Ohm’s law, I = V/R = 6/2 = 3 A.',
    explanationHi: 'समांतर क्रम में 1/R = 1/6 + 1/3 = 1/2 ⇒ R = 2 Ω। ओम के नियम से I = V/R = 6/2 = 3 A।',
    subject: 'Science',
    subjectHi: 'विज्ञान',
    priority: 'critical',
    askedTag: 'Class 10 Board · Electricity Numerical',
    askedTagHi: 'कक्षा 10 बोर्ड · विद्युत (न्यूमेरिकल)',
    exams: ['board_10'],
  },
  {
    id: 'c10_hl_2',
    question: 'What is the power of a convex lens having focal length f = +25 cm?',
    questionHi: '+25 सेमी फोकस दूरी वाले उत्तल लेंस की क्षमता (Power) कितनी होगी?',
    options: ['+2 D', '+4 D', '−4 D', '+0.25 D'],
    optionsHi: ['+2 D', '+4 D', '−4 D', '+0.25 D'],
    correctIndex: 1,
    explanation: 'P = 100 / f(cm) = 100 / 25 = +4 Dioptre (+4 D).',
    explanationHi: 'लेंस की क्षमता P = 100 / f(cm) = 100 / 25 = +4 डायोप्टर (+4 D)।',
    subject: 'Science',
    subjectHi: 'विज्ञान',
    priority: 'critical',
    askedTag: 'Class 10 Board · Light Reflection & Refraction',
    askedTagHi: 'कक्षा 10 बोर्ड · प्रकाश परावर्तन व अपवर्तन',
    exams: ['board_10'],
  },
  // High-Level UPSC / SSC / Railway / Banking Analytical PYQs
  {
    id: 'comp_hl_1',
    question: 'Which Constitutional Amendment Act is known as the "Mini Constitution" of India?',
    questionHi: 'भारतीय संविधान के किस संशोधन को भारत का "मिनी संविधान (Mini Constitution)" कहा जाता है?',
    options: ['42nd Amendment (1976)', '44th Amendment (1978)', '73rd Amendment (1992)', '86th Amendment (2002)'],
    optionsHi: ['42वाँ संशोधन (1976)', '44वाँ संशोधन (1978)', '73वाँ संशोधन (1992)', '86वाँ संशोधन (2002)'],
    correctIndex: 0,
    explanation: 'The 42nd Amendment (1976) added Socialist, Secular, Integrity to the Preamble and Fundamental Duties (Part IV-A).',
    explanationHi: '42वें संशोधन (1976) द्वारा प्रस्तावना में समाजवादी, पंथनिरपेक्ष, अखंडता तथा मूल कर्तव्य (भाग IV-A) जोड़े गए।',
    subject: 'Polity',
    subjectHi: 'राजव्यवस्था',
    priority: 'critical',
    askedTag: 'UPSC Prelims & SSC CGL Most Repeated',
    askedTagHi: 'UPSC एवं SSC CGL (सबसे अधिक पूछा गया)',
    exams: ['upsc', 'ssc', 'railway'],
  },
  {
    id: 'comp_hl_2',
    question: 'When RBI increases the Repo Rate to control inflation, what happens to money supply and loan EMIs?',
    questionHi: 'जब RBI मुद्रास्फीति को नियंत्रित करने के लिए रेपो रेट बढ़ाता है, तो मुद्रा आपूर्ति और लोन EMI पर क्या प्रभाव पड़ता है?',
    options: [
      'Money supply rises, EMIs fall',
      'Money supply falls, EMIs rise',
      'Both rise equally',
      'No impact on economy',
    ],
    optionsHi: [
      'मुद्रा आपूर्ति बढ़ती है, EMI घटती है',
      'मुद्रा आपूर्ति घटती है, EMI बढ़ती है',
      'दोनों समान रूप से बढ़ते हैं',
      'अर्थव्यवस्था पर कोई प्रभाव नहीं',
    ],
    correctIndex: 1,
    explanation: 'Higher Repo Rate makes borrowing costlier for commercial banks, raising loan EMIs and reducing excess liquidity.',
    explanationHi: 'रेपो रेट बढ़ने से बैंकों को कर्ज महंगा मिलता है, जिससे लोन की EMI बढ़ती है और बाजार में अतिरिक्त नकदी घटती है।',
    subject: 'Economy',
    subjectHi: 'अर्थव्यवस्था',
    priority: 'critical',
    askedTag: 'UPSC, RBI & IBPS PO High-Level',
    askedTagHi: 'UPSC, RBI व IBPS PO उच्च स्तरीय',
    exams: ['upsc', 'banking'],
  },
  {
    id: 'comp_hl_3',
    question: 'In a train moving at 72 km/h, what is its exact speed in metres per second (m/s)?',
    questionHi: '72 किमी/घंटा की चाल से चल रही रेलगाड़ी की चाल मीटर/सेकंड (m/s) में कितनी होगी?',
    options: ['15 m/s', '18 m/s', '20 m/s', '24 m/s'],
    optionsHi: ['15 m/s', '18 m/s', '20 m/s', '24 m/s'],
    correctIndex: 2,
    explanation: 'Multiply km/h by 5/18: 72 × (5/18) = 4 × 5 = 20 m/s.',
    explanationHi: 'km/h को m/s में बदलने के लिए 5/18 से गुणा करें: 72 × (5/18) = 20 m/s।',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    priority: 'critical',
    askedTag: 'RRB NTPC & SSC GD Repeated Numerical',
    askedTagHi: 'RRB NTPC व SSC GD बार-बार पूछा गया',
    exams: ['railway', 'ssc'],
  },
  ...EXPANDED_PYQ_BANK,
  ...QUIZ_MEGA_EXPANSION_BANK,
  ...CLASS_10_AND_12_BOARD_BANK,
  ...UP_BOARD_CLASS_12_PYQ_2022_2025,
  ...USER_CURATED_100_QUIZ_BANK,
  ...QUIZ_EXAM_MEGA_BANK_A,
  ...QUIZ_EXAM_MEGA_BANK_B,
  ...QUIZ_EXAM_MEGA_BANK_C,
];

const PCM_SUBJECTS = new Set(['Physics', 'Chemistry', 'Mathematics', 'Math', 'Maths']);
const PCB_SUBJECTS = new Set(['Physics', 'Chemistry', 'Biology']);

export function matchesExamTarget(
  exams: ExamTargetId[],
  subject: string,
  targetExam: ExamTargetId
): boolean {
  if (targetExam === 'all') return true;
  if (exams.includes(targetExam)) return true;
  if (targetExam === 'board_12_pcm') {
    return (exams.includes('board_12') || exams.includes('board_12_pcm')) && PCM_SUBJECTS.has(subject);
  }
  if (targetExam === 'board_12_pcb') {
    return (exams.includes('board_12') || exams.includes('board_12_pcb')) && PCB_SUBJECTS.has(subject);
  }
  if (targetExam === 'board_12') {
    return exams.includes('board_12_pcm') || exams.includes('board_12_pcb');
  }
  return false;
}

export interface CuratedQuizItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subject: string;
  chapter?: string;
  paribhasha?: string;
  keyPoints?: string[];
  formulaOrRule?: string;
  example?: string;
  examTip?: string;
}

function detectClassFilter(studentClass?: string): '10' | '12' | '12_pcm' | '12_pcb' | 'any' {
  const s = (studentClass || '').toLowerCase();
  if (!s) return 'any';
  if (/\b12\b|xii|inter|कक्षा\s*12|बारहवीं/.test(s)) {
    if (/\bpcm\b|math|maths|गणित/.test(s)) return '12_pcm';
    if (/\bpcb\b|bio|biology|जीव/.test(s)) return '12_pcb';
    return '12';
  }
  if (/\b10\b|\bx\b|high\s*school|matric|कक्षा\s*10|दसवीं/.test(s)) return '10';
  return 'any';
}

function matchesSubjectKeyword(item: FrequentPyqQuestion, rawTopic: string): boolean {
  const t = rawTopic.toLowerCase();
  const sub = item.subject.toLowerCase();
  const subHi = item.subjectHi.toLowerCase();
  if (!t) return true;
  if (/hindi|हिंदी|हिन्दी|व्याकरण|साहित्य|grammar\s*hindi|gadya|padya/.test(t)) return sub === 'hindi';
  if (/english|अंग्रेज़ी|अंग्रेजी|angrezi|flamingo|vistas/.test(t)) return sub === 'english';
  if (/physics|भौतिक|bhautik|ohm|optics|electricity/.test(t)) return sub === 'physics' || (sub === 'science' && item.exams.includes('board_10'));
  if (/chem|रसायन|rasayan|acid|base|salt|organic|periodic/.test(t)) return sub === 'chemistry' || (sub === 'science' && item.exams.includes('board_10'));
  if (/bio|जीव|jeev|botany|zoology|genetics|dna|heart/.test(t)) return sub === 'biology' || (sub === 'science' && item.exams.includes('board_10'));
  if (/math|गणित|ganit|algebra|calculus|trigo|geometry/.test(t)) return sub === 'mathematics' || sub === 'math' || sub === 'maths';
  if (/history|इतिहास|itihas|freedom|revolution|gandhi/.test(t)) return sub === 'history' || sub === 'social science';
  if (/geo|भूगोल|bhugol|river|soil|climate|monsoon/.test(t)) return sub === 'geography' || sub === 'social science';
  if (/polity|राजनीति|संविधान|constitution|civics|parliament/.test(t)) return sub === 'polity' || sub === 'social science';
  if (/econ|अर्थशास्त्र|gdp|bank|rbi|budget|economy/.test(t)) return sub === 'economics' || sub === 'social science';
  if (/social|सामाजिक|sst|samajik/.test(t)) return ['social science', 'history', 'geography', 'polity', 'economics'].includes(sub);
  if (/science|विज्ञान|vigyan/.test(t)) return ['science', 'physics', 'chemistry', 'biology'].includes(sub);
  return sub.includes(t) || subHi.includes(t) || item.question.toLowerCase().includes(t) || item.questionHi.toLowerCase().includes(t);
}

export function getCuratedQuizPool(params: {
  quizType: string;
  topic?: string;
  studentClass?: string;
  language?: string;
  seenQuestions?: string[];
  targetExam?: ExamTargetId;
}): CuratedQuizItem[] {
  const { quizType, topic = '', studentClass = '', language = 'Hindi', seenQuestions = [], targetExam } = params;
  const isHindi = /hindi|hinglish|hi/i.test(language);
  const classHint = detectClassFilter(studentClass);
  const ncertBand = detectNcertClassBand(studentClass);

  // For junior/middle NCERT classes (1-2, 3-5, 6-8), strictly prioritize age-appropriate NCERT Paribhasha items!
  if (ncertBand === '1-2' || ncertBand === '3-5' || ncertBand === '6-8') {
    const bandItems = getNcertParibhashaQuizItems({
      classBand: ncertBand,
      subjectQuery: quizType === 'subject' ? topic : quizType === 'mixed' ? undefined : quizType,
      language,
    });
    const seenLower = new Set(seenQuestions.map((q) => q.trim().toLowerCase()));
    const unseenBand = bandItems.filter((it) => !seenLower.has(it.question.trim().toLowerCase()));
    const finalBand = unseenBand.length >= 3 ? unseenBand : bandItems;
    if (finalBand.length > 0) return finalBand;
  }

  // For Class 9-10 & 11-12, prepend rich NCERT A-to-Z Paribhasha items matching the class band
  const seniorNcertItems =
    ncertBand === '9-10' || ncertBand === '11-12'
      ? getNcertParibhashaQuizItems({
          classBand: ncertBand,
          subjectQuery: quizType === 'subject' ? topic : quizType === 'mixed' ? undefined : quizType,
          language,
        })
      : [];

  // 1. Filter by category / subject
  let pool = CURATED_PYQ_BANK.filter((item) => {
    const sub = item.subject.toLowerCase();
    switch (quizType) {
      case 'history':
        return sub === 'history' || sub === 'social science';
      case 'geography':
        return sub === 'geography' || sub === 'social science';
      case 'polity':
        return sub === 'polity' || sub === 'social science';
      case 'economy':
        return sub === 'economy' || sub === 'economics' || sub === 'social science';
      case 'science':
        return ['science', 'physics', 'chemistry', 'biology'].includes(sub);
      case 'computer_tech':
        return ['computer', 'computer & it', 'it'].includes(sub);
      case 'mind':
        return ['reasoning', 'aptitude', 'logic'].includes(sub);
      case 'sports':
        return sub === 'sports';
      case 'awards_books':
        return ['awards & books', 'awards', 'books'].includes(sub);
      case 'world_gk':
        return ['world gk', 'geography'].includes(sub);
      case 'india_gk':
        return ['history', 'geography', 'polity', 'economics', 'social science', 'general knowledge', 'gk', 'awards & books'].includes(sub);
      case 'competitive_mock':
        return item.exams.some((e) => ['upsc', 'ssc', 'railway', 'banking'].includes(e));
      case 'subject':
        return matchesSubjectKeyword(item, topic);
      case 'mixed':
      default:
        return true;
    }
  });

  // 2. Narrow by class/stream or exam target when it produces enough items
  const applyExamFilter = (list: FrequentPyqQuestion[], examId: ExamTargetId) =>
    list.filter((item) => matchesExamTarget(item.exams, item.subject, examId));

  if (targetExam && targetExam !== 'all') {
    const examScoped = applyExamFilter(pool, targetExam);
    if (examScoped.length >= 3) pool = examScoped;
  } else if (classHint !== 'any') {
    const mappedExam: ExamTargetId =
      classHint === '10'
        ? 'board_10'
        : classHint === '12_pcm'
          ? 'board_12_pcm'
          : classHint === '12_pcb'
            ? 'board_12_pcb'
            : 'board_12';
    const classScoped = applyExamFilter(pool, mappedExam);
    if (classScoped.length >= 3) pool = classScoped;
  }

  if (pool.length === 0) {
    pool = CURATED_PYQ_BANK;
  }

  // 3. Prefer unseen questions first
  const seenSet = new Set(seenQuestions.map((q) => q.trim().toLowerCase()));
  const unseen = pool.filter(
    (item) =>
      !seenSet.has(item.question.trim().toLowerCase()) &&
      !seenSet.has(item.questionHi.trim().toLowerCase())
  );
  const chosenPool = unseen.length >= 3 ? unseen : pool;

  const mappedPool: CuratedQuizItem[] = chosenPool.map((item) => {
    const rawOpts = isHindi ? item.optionsHi : item.options;
    const tagged = rawOpts.map((text, idx) => ({ text, isCorrect: idx === item.correctIndex }));
    for (let i = tagged.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = tagged[i];
      tagged[i] = tagged[j];
      tagged[j] = tmp;
    }
    return {
      question: isHindi ? item.questionHi : item.question,
      options: tagged.map((t) => t.text),
      correctIndex: Math.max(0, tagged.findIndex((t) => t.isCorrect)),
      explanation: isHindi ? item.explanationHi : item.explanation,
      subject: isHindi ? item.subjectHi : item.subject,
    };
  });
  // Blend senior NCERT Paribhasha items first so Class 9-10 / 11-12 students see rich A-to-Z cards immediately
  if (seniorNcertItems.length > 0) {
    const unseenSenior = seniorNcertItems.filter((it) => !seenSet.has(it.question.trim().toLowerCase()));
    const seniorFirst = unseenSenior.length > 0 ? unseenSenior : seniorNcertItems;
    const seenMerged = new Set<string>();
    const combined: CuratedQuizItem[] = [];
    for (const q of [...seniorFirst, ...mappedPool]) {
      const key = q.question.trim().toLowerCase();
      if (!seenMerged.has(key)) {
        seenMerged.add(key);
        combined.push(q);
      }
    }
    return combined;
  }
  return mappedPool;
}
