export interface SubBookMeta {
  id: string;
  name: string;
  nameHi: string;
  part?: number;
  topics?: string[];
  topicsHi?: string[];
}

/**
 * Complete NCERT book / sub-book / topic structure for Classes 1 to 12.
 * Keyed by `${classId}:${subjectKey}` so existing subject IDs and uploaded
 * records remain 100% preserved and compatible.
 */
export const NCERT_SUB_BOOKS: Record<string, SubBookMeta[]> = {
  // ===== CLASS 1 =====
  '1:hindi': [
    { id: 'veena', name: 'Veena', nameHi: 'वीणा' },
    { id: 'rimjhim', name: 'Rimjhim', nameHi: 'रिमझिम' },
  ],
  '1:english': [
    { id: 'mridang', name: 'Mridang', nameHi: 'मृदंग' },
    { id: 'raindrops', name: 'Raindrops', nameHi: 'रेनड्रॉप्स' },
  ],
  '1:maths': [
    { id: 'joyful_maths', name: 'Joyful Mathematics', nameHi: 'आनंदमय गणित' },
  ],

  // ===== CLASS 2 =====
  '2:hindi': [
    { id: 'veena', name: 'Veena', nameHi: 'वीणा' },
    { id: 'rimjhim', name: 'Rimjhim', nameHi: 'रिमझिम' },
  ],
  '2:english': [
    { id: 'mridang', name: 'Mridang', nameHi: 'मृदंग' },
    { id: 'raindrops', name: 'Raindrops', nameHi: 'रेनड्रॉप्स' },
  ],
  '2:maths': [
    { id: 'joyful_maths', name: 'Joyful Mathematics', nameHi: 'आनंदमय गणित' },
  ],

  // ===== CLASS 3 =====
  '3:hindi': [
    { id: 'veena', name: 'Veena', nameHi: 'वीणा' },
  ],
  '3:english': [
    { id: 'santoor', name: 'Santoor', nameHi: 'सांतूर' },
  ],
  '3:maths': [
    { id: 'maths_mela', name: 'Maths Mela', nameHi: 'मैथ मेला' },
  ],
  '3:evs': [
    { id: 'our_wondrous_world', name: 'Our Wondrous World', nameHi: 'आवर वंडरस वर्ल्ड' },
  ],

  // ===== CLASS 4 =====
  '4:hindi': [
    { id: 'veena', name: 'Veena', nameHi: 'वीणा' },
  ],
  '4:english': [
    { id: 'santoor', name: 'Santoor', nameHi: 'सांतूर' },
  ],
  '4:maths': [
    { id: 'maths_mela', name: 'Maths Mela', nameHi: 'मैथ मेला' },
  ],
  '4:evs': [
    { id: 'our_wondrous_world', name: 'Our Wondrous World', nameHi: 'आवर वंडरस वर्ल्ड' },
  ],

  // ===== CLASS 5 =====
  '5:hindi': [
    { id: 'veena', name: 'Veena', nameHi: 'वीणा' },
  ],
  '5:english': [
    { id: 'santoor', name: 'Santoor', nameHi: 'सांतूर' },
  ],
  '5:maths': [
    { id: 'maths_mela', name: 'Maths Mela', nameHi: 'मैथ मेला' },
  ],
  '5:evs': [
    { id: 'our_wondrous_world', name: 'Our Wondrous World', nameHi: 'आवर वंडरस वर्ल्ड' },
  ],

  // ===== CLASS 6 =====
  '6:hindi': [
    { id: 'vasant', name: 'Vasant', nameHi: 'वसंत' },
    { id: 'bal_ramkatha', name: 'Bal Ramkatha', nameHi: 'बाल रामकथा' },
  ],
  '6:english': [
    { id: 'honeysuckle', name: 'Honeysuckle', nameHi: 'Honeysuckle' },
    { id: 'pact_with_sun', name: 'A Pact with the Sun', nameHi: 'A Pact with the Sun' },
  ],
  '6:maths': [
    { id: 'ganita_prakash', name: 'Ganita Prakash', nameHi: 'गणित प्रकाश' },
  ],
  '6:science': [
    { id: 'vigyan', name: 'Vigyan', nameHi: 'विज्ञान' },
  ],
  '6:sst': [
    { id: 'prithvi_hamara_avas', name: 'The Earth: Our Habitat', nameHi: 'पृथ्वी - हमारा आवास' },
    { id: 'hamare_atit_1', name: 'Our Pasts (I)', nameHi: 'हमारे अतीत (1)', part: 1 },
    { id: 'samajik_rajnitik_1', name: 'Social & Political Life (I)', nameHi: 'सामाजिक एवं राजनीतिक जीवन (1)', part: 1 },
  ],
  '6:sanskrit': [
    { id: 'ruchira_1', name: 'Ruchira (1)', nameHi: 'Ruchira (1)', part: 1 },
  ],
  '6:pe_health': [
    {
      id: 'khel_yatra',
      name: 'Khel Yatra',
      nameHi: 'Khel Yatra (खेल यात्रा)',
      topics: [
        'Unit 1: Importance of Physical Education & Well-being',
        'Unit 2: Motor Fitness',
        'Unit 3: Fundamental Skills of Kho-Kho',
        'Unit 4: Fundamental Skills of Handball',
        'Unit 5: Yoga',
      ],
      topicsHi: [
        'इकाई 1: शारीरिक शिक्षा का महत्व',
        'इकाई 2: गामक दक्षता',
        'इकाई 3: खो-खो',
        'इकाई 4: हैंडबॉल',
        'इकाई 5: योग',
      ],
    },
  ],

  // ===== CLASS 7 =====
  '7:hindi': [
    { id: 'vasant_2', name: 'Vasant (2)', nameHi: 'वसंत (2)', part: 2 },
    { id: 'durva_2', name: 'Durva (2)', nameHi: 'दूर्वा (2)', part: 2 },
  ],
  '7:english': [
    { id: 'honeycomb', name: 'Honeycomb', nameHi: 'Honeycomb' },
    { id: 'alien_hand', name: 'An Alien Hand', nameHi: 'An Alien Hand' },
  ],
  '7:maths': [
    { id: 'ganit', name: 'Ganit', nameHi: 'गणित' },
  ],
  '7:science': [
    { id: 'vigyan', name: 'Vigyan', nameHi: 'विज्ञान' },
  ],
  '7:sst': [
    { id: 'hamara_paryavaran', name: 'Our Environment', nameHi: 'हमारा पर्यावरण' },
    { id: 'hamare_atit_2', name: 'Our Pasts (II)', nameHi: 'हमारे अतीत (2)', part: 2 },
    { id: 'samajik_rajnitik_2', name: 'Social & Political Life (II)', nameHi: 'सामाजिक एवं राजनीतिक जीवन (2)', part: 2 },
  ],
  '7:sanskrit': [
    { id: 'ruchira_2', name: 'Ruchira (2)', nameHi: 'Ruchira (2)', part: 2 },
  ],

  // ===== CLASS 8 =====
  '8:hindi': [
    { id: 'vasant_3', name: 'Vasant (3)', nameHi: 'वसंत (3)', part: 3 },
    { id: 'durva_3', name: 'Durva (3)', nameHi: 'दूर्वा (3)', part: 3 },
    { id: 'bharat_ki_khoj', name: 'Bharat Ki Khoj', nameHi: 'भारत की खोज' },
  ],
  '8:english': [
    { id: 'honeysuckle', name: 'Honeysuckle', nameHi: 'Honeysuckle' },
    { id: 'it_so_happened', name: 'It So Happened', nameHi: 'It So Happened' },
  ],
  '8:maths': [
    { id: 'ganita_prakash', name: 'Ganita Prakash', nameHi: 'गणित प्रकाश' },
  ],
  '8:science': [
    { id: 'vigyan', name: 'Vigyan', nameHi: 'विज्ञान' },
  ],
  '8:sst': [
    { id: 'samaj_ka_adhyayan', name: 'Exploring Society: India and Beyond', nameHi: 'समाज का अध्ययन - भारत और उसके आगे' },
  ],
  '8:sanskrit': [
    { id: 'ruchira_3', name: 'Ruchira (3)', nameHi: 'Ruchira (3)', part: 3 },
  ],

  // ===== CLASS 9 =====
  '9:hindi': [
    { id: 'kshitij_1', name: 'Kshitij (1)', nameHi: 'Kshitij (1)', part: 1 },
    { id: 'kritika_1', name: 'Kritika (1)', nameHi: 'Kritika (1)', part: 1 },
    { id: 'sparsh_1', name: 'Sparsh (1)', nameHi: 'Sparsh (1)', part: 1 },
    { id: 'sanchayan_1', name: 'Sanchayan (1)', nameHi: 'Sanchayan (1)', part: 1 },
  ],
  '9:english': [
    { id: 'beehive', name: 'Beehive', nameHi: 'Beehive' },
    { id: 'moments', name: 'Moments', nameHi: 'Moments' },
    { id: 'words_and_expressions_1', name: 'Words and Expressions (1)', nameHi: 'Words and Expressions (1)', part: 1 },
  ],
  '9:maths': [
    { id: 'ganit', name: 'Ganit', nameHi: 'गणित' },
  ],
  '9:science': [
    { id: 'vigyan', name: 'Vigyan', nameHi: 'विज्ञान' },
  ],
  '9:sst': [
    { id: 'loktantrik_rajniti_1', name: 'Loktantrik Rajniti (1)', nameHi: 'Loktantrik Rajniti (1)', part: 1 },
    { id: 'samkaleen_bharat_1', name: 'Samkaleen Bharat (1)', nameHi: 'Samkaleen Bharat (1)', part: 1 },
    { id: 'arthashastra', name: 'Arthashastra', nameHi: 'Arthashastra' },
    { id: 'bharat_aur_samkaleen_1', name: 'Bharat Aur Samkaleen Vishwa (1)', nameHi: 'Bharat Aur Samkaleen Vishwa (1)', part: 1 },
  ],
  '9:sanskrit': [
    { id: 'shemushi_1', name: 'Shemushi (1)', nameHi: 'Shemushi (1)', part: 1 },
    { id: 'vyakaranavithi', name: 'Vyakaranavithi', nameHi: 'Vyakaranavithi' },
  ],

  // ===== CLASS 10 =====
  '10:hindi': [
    { id: 'kshitij_2', name: 'Kshitij (2)', nameHi: 'Kshitij (2)', part: 2 },
    { id: 'kritika_2', name: 'Kritika (2)', nameHi: 'Kritika (2)', part: 2 },
    { id: 'sparsh_2', name: 'Sparsh (2)', nameHi: 'Sparsh (2)', part: 2 },
    { id: 'sanchayan_2', name: 'Sanchayan (2)', nameHi: 'Sanchayan (2)', part: 2 },
  ],
  '10:english': [
    { id: 'first_flight', name: 'First Flight', nameHi: 'First Flight' },
    { id: 'footprints_without_feet', name: 'Footprints Without Feet', nameHi: 'Footprints Without Feet' },
    { id: 'words_and_expressions_2', name: 'Words and Expressions (2)', nameHi: 'Words and Expressions (2)', part: 2 },
  ],
  '10:maths': [
    { id: 'ganit', name: 'Ganit', nameHi: 'गणित' },
  ],
  '10:science': [
    { id: 'vigyan', name: 'Vigyan', nameHi: 'विज्ञान' },
  ],
  '10:sst': [
    { id: 'samkaleen_bharat_2', name: 'Samkaleen Bharat (2)', nameHi: 'Samkaleen Bharat (2)', part: 2 },
    { id: 'arthik_vikas_ki_samajh', name: 'Arthik Vikas Ki Samajh', nameHi: 'Arthik Vikas Ki Samajh' },
    { id: 'bharat_aur_samkaleen_2', name: 'Bharat Aur Samkaleen Vishwa (2)', nameHi: 'Bharat Aur Samkaleen Vishwa (2)', part: 2 },
    { id: 'loktantrik_rajniti_2', name: 'Loktantrik Rajniti (2)', nameHi: 'Loktantrik Rajniti (2)', part: 2 },
  ],
  '10:sanskrit': [
    { id: 'shemushi_2', name: 'Shemushi (2)', nameHi: 'Shemushi (2)', part: 2 },
    { id: 'vyakaranavithi', name: 'Vyakaranavithi', nameHi: 'Vyakaranavithi' },
  ],

  // ===== CLASS 11 =====
  '11:hindi': [
    { id: 'aroh_1', name: 'Aroh (1)', nameHi: 'Aroh (1)', part: 1 },
    { id: 'vitan_1', name: 'Vitan (1)', nameHi: 'Vitan (1)', part: 1 },
    { id: 'antra_1', name: 'Antra (1)', nameHi: 'Antra (1)', part: 1 },
    { id: 'antaral_1', name: 'Antaral (1)', nameHi: 'Antaral (1)', part: 1 },
  ],
  '11:english': [
    { id: 'hornbill', name: 'Hornbill', nameHi: 'Hornbill' },
    { id: 'snapshots', name: 'Snapshots', nameHi: 'Snapshots' },
    { id: 'woven_words', name: 'Woven Words', nameHi: 'Woven Words' },
  ],
  '11:maths': [
    { id: 'ganit', name: 'Ganit', nameHi: 'गणित' },
  ],
  '11:physics': [
    { id: 'bhautiki_1', name: 'Bhautiki (1)', nameHi: 'Bhautiki (1)', part: 1 },
    { id: 'bhautiki_2', name: 'Bhautiki (2)', nameHi: 'Bhautiki (2)', part: 2 },
  ],
  '11:chemistry': [
    { id: 'rasayan_1', name: 'Rasayan Vigyan (1)', nameHi: 'Rasayan Vigyan (1)', part: 1 },
    { id: 'rasayan_2', name: 'Rasayan Vigyan (2)', nameHi: 'Rasayan Vigyan (2)', part: 2 },
  ],
  '11:biology': [
    { id: 'jeev_vigyan', name: 'Jeev Vigyan', nameHi: 'Jeev Vigyan' },
  ],
  '11:history': [
    { id: 'itihas', name: 'Itihas', nameHi: 'Itihas' },
  ],
  '11:pol_science': [
    { id: 'rajniti_vigyan', name: 'Rajniti Vigyan', nameHi: 'Rajniti Vigyan' },
  ],
  '11:geography': [
    { id: 'bhugol', name: 'Bhugol', nameHi: 'Bhugol' },
  ],
  '11:economics': [
    { id: 'vyashti', name: 'Arthashastra (Vyashti)', nameHi: 'Arthashastra (Vyashti)' },
    { id: 'samashti', name: 'Arthashastra (Samashti)', nameHi: 'Arthashastra (Samashti)' },
  ],
  '11:psychology': [
    { id: 'manovigyan', name: 'Manovigyan', nameHi: 'Manovigyan' },
  ],
  '11:sociology': [
    { id: 'samajshastra', name: 'Samajshastra', nameHi: 'Samajshastra' },
  ],
  '11:accountancy': [
    { id: 'lekhashastra', name: 'Lekhashastra', nameHi: 'Lekhashastra' },
  ],
  '11:business': [
    { id: 'vyavasay_adhyayan', name: 'Vyavasay Adhyayan', nameHi: 'Vyavasay Adhyayan' },
  ],

  // ===== CLASS 12 =====
  '12:hindi': [
    { id: 'aroh_2', name: 'Aroh (2)', nameHi: 'Aroh (2)', part: 2 },
    { id: 'vitan_2', name: 'Vitan (2)', nameHi: 'Vitan (2)', part: 2 },
    { id: 'antra_2', name: 'Antra (2)', nameHi: 'Antra (2)', part: 2 },
    { id: 'antaral_2', name: 'Antaral (2)', nameHi: 'Antaral (2)', part: 2 },
  ],
  '12:english': [
    { id: 'flamingo', name: 'Flamingo', nameHi: 'Flamingo' },
    { id: 'vistas', name: 'Vistas', nameHi: 'Vista' },
    { id: 'kaleidoscope', name: 'Kaleidoscope', nameHi: 'Kaleidoscope' },
  ],
  '12:maths': [
    { id: 'ganit_1', name: 'Ganit (1)', nameHi: 'गणित (1)', part: 1 },
    { id: 'ganit_2', name: 'Ganit (2)', nameHi: 'गणित (2)', part: 2 },
  ],
  '12:physics': [
    { id: 'bhautiki_1', name: 'Bhautiki (1)', nameHi: 'Bhautiki (1)', part: 1 },
    { id: 'bhautiki_2', name: 'Bhautiki (2)', nameHi: 'Bhautiki (2)', part: 2 },
  ],
  '12:chemistry': [
    { id: 'rasayan_1', name: 'Rasayan Vigyan (1)', nameHi: 'Rasayan Vigyan (1)', part: 1 },
    { id: 'rasayan_2', name: 'Rasayan Vigyan (2)', nameHi: 'Rasayan Vigyan (2)', part: 2 },
  ],
  '12:biology': [
    { id: 'jeev_vigyan', name: 'Jeev Vigyan', nameHi: 'Jeev Vigyan' },
  ],
  '12:history': [
    { id: 'itihas', name: 'Itihas', nameHi: 'Itihas' },
  ],
  '12:pol_science': [
    { id: 'rajniti_vigyan', name: 'Rajniti Vigyan', nameHi: 'Rajniti Vigyan' },
  ],
  '12:geography': [
    { id: 'bhugol', name: 'Bhugol', nameHi: 'Bhugol' },
  ],
  '12:economics': [
    { id: 'vyashti', name: 'Arthashastra (Vyashti)', nameHi: 'Arthashastra (Vyashti)' },
    { id: 'samasthi', name: 'Arthashastra (Samasthi)', nameHi: 'Arthashastra (Samasthi / Sumasthi)' },
  ],
  '12:psychology': [
    { id: 'manovigyan', name: 'Manovigyan', nameHi: 'Manovigyan' },
  ],
  '12:sociology': [
    { id: 'samajshastra', name: 'Samajshastra', nameHi: 'Samajshastra' },
  ],
  '12:accountancy': [
    { id: 'lekhashastra', name: 'Lekhashastra', nameHi: 'Lekhashastra' },
  ],
  '12:business': [
    { id: 'vyavasay_adhyayan', name: 'Vyavasay Adhyayan', nameHi: 'Vyavasay Adhyayan' },
  ],
};

export function getSubBooksFor(classId: string, subjectKey: string): SubBookMeta[] {
  const normalizedKey = subjectKey === 'mathematics' ? 'maths' : subjectKey;
  return NCERT_SUB_BOOKS[`${classId}:${subjectKey}`] || NCERT_SUB_BOOKS[`${classId}:${normalizedKey}`] || [];
}

function stripPartSuffix(name: string): string {
  return String(name || '')
    .replace(/\s*\(\s*[12I|]+\s*\)\s*$/i, '')
    .replace(/\s*(?:part|भाग)\s*[12]\s*$/i, '')
    .trim()
    .toLowerCase();
}

export interface ShelfFilterConfig {
  /** 'parts' = show ONLY All / Part 1 / Part 2; 'sub_books' = show ONLY distinct sub-book chips; 'none' = show nothing */
  mode: 'none' | 'parts' | 'sub_books';
  /** Distinct sub-books when mode === 'sub_books' */
  subBooks: SubBookMeta[];
  /** Numbered parts available when mode === 'parts' (e.g. [1, 2]) */
  parts: number[];
}

/**
 * Decides ONE clean filter bar per subject shelf so users never see
 * redundant Part 1/2 tabs AND Ganit (1)/Ganit (2) sub-book chips together,
 * and single-book subjects (like Biology) stay completely uncluttered.
 */
export function getShelfFilterConfig(
  classId: string,
  subjectKey: string,
  books: Array<{ part?: number | string; subBook?: string; bookNumber?: string; title?: string; titleHi?: string }> = []
): ShelfFilterConfig {
  const metaSubs = getSubBooksFor(classId, subjectKey);

  // Detect numbered parts present in uploaded books
  const bookParts = new Set<number>();
  const bookSubIds = new Set<string>();
  for (const b of books) {
    const p = Math.round(Number(b.part));
    if (p === 1 || p === 2) bookParts.add(p);
    else {
      const hay = `${b.bookNumber || ''} ${b.title || ''} ${b.titleHi || ''}`;
      if (/\bpart[\s_-]*1\b|भाग[\s_-]*1|-p1-/i.test(hay)) bookParts.add(1);
      else if (/\bpart[\s_-]*2\b|भाग[\s_-]*2|-p2-/i.test(hay)) bookParts.add(2);
    }
    if (b.subBook) bookSubIds.add(String(b.subBook).trim().toLowerCase());
  }

  // Case 1: Sub-books in catalog are literally Part 1 & Part 2 of the same textbook
  // (e.g. Ganit (1) / Ganit (2), Bhautiki (1) / Bhautiki (2), Rasayan Vigyan (1) / Rasayan Vigyan (2))
  if (metaSubs.length >= 2) {
    const uniqueBases = new Set(metaSubs.map((s) => stripPartSuffix(s.name)));
    const allNumberedParts = metaSubs.every((s) => s.part === 1 || s.part === 2);
    if (uniqueBases.size === 1 && allNumberedParts) {
      const partNums = Array.from(
        new Set([...metaSubs.map((s) => s.part!).filter((n) => n === 1 || n === 2), ...bookParts])
      ).sort((a, b) => a - b);
      return { mode: 'parts', subBooks: [], parts: partNums };
    }
    // Distinct named sub-books (e.g. Vasant / Bal Ramkatha, Kshitij / Kritika, Flamingo / Vistas)
    return { mode: 'sub_books', subBooks: metaSubs, parts: [] };
  }

  // Case 2: Single/no catalog sub-book, but uploaded PDFs actually span Part 1 & Part 2
  if (bookParts.size >= 2) {
    return { mode: 'parts', subBooks: [], parts: Array.from(bookParts).sort((a, b) => a - b) };
  }

  // Case 3: Single textbook (e.g. Biology, Class 6-10 Maths/Science) -> no redundant filter bar
  return { mode: 'none', subBooks: [], parts: [] };
}

export function getSubBookLabel(
  classId: string,
  subjectKey: string,
  subBookId: string | undefined,
  isHi: boolean
): string {
  const clean = String(subBookId || '').trim().toLowerCase();
  if (!clean) return '';
  const match = getSubBooksFor(classId, subjectKey).find((s) => s.id.toLowerCase() === clean);
  if (match) return isHi ? match.nameHi || match.name : match.name;
  return subBookId || '';
}

