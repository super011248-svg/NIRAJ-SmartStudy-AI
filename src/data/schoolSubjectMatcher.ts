import type { LibraryStream } from './bookLibraryCatalog';

/**
 * Canonicalize any subject key, English label, or Hindi label into a clean canonical key
 * used consistently across SchoolQuizPage, bookPdfLibrary, examPriorityData, and megaOfflineQuestionEngine.
 */
export function canonicalizeSubjectKey(raw?: string | null): string {
  const s = String(raw || '')
    .trim()
    .toLowerCase();
  if (!s || s === 'all' || s === 'mixed' || s.includes('mixed subject') || s.includes('सभी विषय')) {
    return 'all';
  }

  // Physics
  if (/physics|भौतिक|bhautik/.test(s)) return 'physics';
  // Chemistry
  if (/chem|रसायन|rasayan/.test(s)) return 'chemistry';
  // Biology
  if (/bio|जीव\s*विज्ञान|jeev|botany|zoology/.test(s)) return 'biology';
  // Physical Education (must precede general physical/geography/etc.)
  if (/physical\s*education|pe_health|\bpe\b|शारीरिक\s*शिक्षा|खेल\s*यात्रा|khel\s*yatra/.test(s)) {
    return 'physical_education';
  }
  // Computer Science / IT
  if (/computer|informatics|\bit\b|कंप्यूटर|पायथन|python/.test(s)) return 'computer';
  // Social Science (broad school SST label)
  if (/social\s*science|\bsst\b|samajik|सामाजिक\s*विज्ञान/.test(s)) return 'social_science';
  // Political Science / Polity / Civics
  if (/political|pol_science|polity|civics|नागरिक\s*शास्त्र|राजनीति|राजव्यवस्था|संविधान/.test(s)) {
    return 'political_science';
  }
  // History
  if (/history|इतिहास|itihas/.test(s)) return 'history';
  // Geography
  if (/geo|भूगोल|bhugol/.test(s)) return 'geography';
  // Economics
  if (/econ|अर्थशास्त्र|अर्थव्यवस्था/.test(s)) return 'economics';
  // Accountancy
  if (/account|लेखाशास्त्र/.test(s)) return 'accountancy';
  // Business Studies
  if (/business|व्यवसाय/.test(s)) return 'business_studies';
  // Psychology
  if (/psycholog|मनोविज्ञान|manovigyan/.test(s)) return 'psychology';
  // Sociology
  if (/sociolog|समाजशास्त्र|samajshastra/.test(s)) return 'sociology';
  // Sanskrit
  if (/sanskrit|संस्कृत/.test(s)) return 'sanskrit';
  // EVS
  if (/\bevs\b|environmental|पर्यावरण|आसपास|our surroundings|wondrous world/.test(s)) return 'evs';
  // Mathematics
  if (/math|गणित|ganit/.test(s)) return 'mathematics';
  // Hindi
  if (/hindi|हिंदी|हिन्दी|व्याकरण/.test(s)) return 'hindi';
  // English
  if (/english|अंग्रेज़ी|अंग्रेजी|अंग्रेज|poorvi|flamingo|vistas|mridang|santoor|honeysuckle/.test(s)) {
    return 'english';
  }
  // Science (must check AFTER physics/chemistry/biology/computer/social_science/political_science/psychology/sociology!)
  if (/science|vigyan|विज्ञान/.test(s)) return 'science';
  // General Knowledge
  if (/\bgk\b|general\s*knowledge|india\s*gk|सामान्य\s*ज्ञान/.test(s)) return 'gk';

  return s.replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
}

/**
 * Check if a question's subject matches the target subject key for a given class (1–12).
 * Enforces strict isolation in Classes 11–12 (Physics ≠ Chemistry ≠ Biology, History ≠ Geography ≠ Polity),
 * while allowing Class 6–10 Science to accept Science (Physics/Chemistry/Biology) tagged for <=10,
 * and Class 6–10 Social Science to accept History/Geography/Polity/Economics tagged for <=10.
 */
export function doesSubjectMatch(
  questionSubject: string | undefined | null,
  targetSubjectKey: string | undefined | null,
  classIdOrBand?: string | number | null
): boolean {
  const target = canonicalizeSubjectKey(targetSubjectKey);
  if (!target || target === 'all') return true;

  const qRaw = String(questionSubject || '').trim();
  const qSub = canonicalizeSubjectKey(qRaw);
  if (!qSub || qSub === 'all') return false;

  if (qSub === target) return true;

  // Determine if school level is <= 10 (where Science & Social Science are composite subjects)
  const clsStr = String(classIdOrBand || '').trim().toLowerCase();
  const clsNum = Number(clsStr);
  const isSenior =
    clsNum === 11 ||
    clsNum === 12 ||
    clsStr === '11-12' ||
    /\b(11|12)\b/.test(clsStr);
  const isJuniorOrHigh = !isSenior;

  // Primary 1–5 EVS accepts basic Science/Environment questions marked for primary classes
  if (target === 'evs') {
    return qSub === 'evs' || (clsNum >= 1 && clsNum <= 5 && qSub === 'science');
  }

  // Class 6–10 Composite Science ("विज्ञान")
  if (target === 'science' && isJuniorOrHigh) {
    // Allow composite Science or sub-branches (only if item wasn't from senior level; caller checks class)
    return (
      qSub === 'science' ||
      qSub === 'physics' ||
      qSub === 'chemistry' ||
      qSub === 'biology'
    );
  }

  // Class 6–10 Composite Social Science ("सामाजिक विज्ञान (SST)")
  if (target === 'social_science' && isJuniorOrHigh) {
    return (
      qSub === 'social_science' ||
      qSub === 'history' ||
      qSub === 'geography' ||
      qSub === 'political_science' ||
      qSub === 'economics'
    );
  }

  // If question came tagged specifically as "Science (Physics)" etc. (e.g. examPriorityData)
  // in Class 6–10, handle explicit sub-branch queries gracefully:
  if (!isSenior && qRaw && /\([^)]+\)/.test(qRaw)) {
    const inside = canonicalizeSubjectKey(qRaw.replace(/^.*\(([^)]+)\).*$/, '$1'));
    if (inside && inside === target) return true;
  }

  return false;
}

/**
 * Allowed canonical subject keys for a given class (1–12) and optional stream (for Class 11–12).
 * Used in "Mixed Subjects" mode so unrelated subjects or out-of-stream subjects never appear.
 */
export function getAllowedSubjectsForClass(
  classId: string,
  stream: LibraryStream | 'all' = 'all'
): string[] {
  const n = Number(classId);
  if (n >= 1 && n <= 5) {
    return ['mathematics', 'evs', 'hindi', 'english', 'gk'];
  }
  if (n >= 6 && n <= 8) {
    return [
      'mathematics',
      'science',
      'social_science',
      'hindi',
      'english',
      'sanskrit',
      'computer',
      'physical_education',
    ];
  }
  if (n === 9 || n === 10) {
    return [
      'mathematics',
      'science',
      'social_science',
      'hindi',
      'english',
      'computer',
    ];
  }
  // Class 11 & 12
  if (stream === 'science_pcm') {
    return ['physics', 'chemistry', 'mathematics', 'english', 'hindi', 'computer'];
  }
  if (stream === 'science_pcb') {
    return ['physics', 'chemistry', 'biology', 'english', 'hindi'];
  }
  if (stream === 'commerce') {
    return ['accountancy', 'business_studies', 'economics', 'english', 'hindi'];
  }
  if (stream === 'arts') {
    return [
      'history',
      'geography',
      'political_science',
      'economics',
      'psychology',
      'sociology',
      'english',
      'hindi',
    ];
  }
  return [
    'physics',
    'chemistry',
    'mathematics',
    'biology',
    'hindi',
    'english',
    'economics',
    'accountancy',
    'business_studies',
    'history',
    'geography',
    'political_science',
    'computer',
    'psychology',
    'sociology',
  ];
}
