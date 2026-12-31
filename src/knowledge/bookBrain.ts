import type { WhiteboardDiagramShape, WhiteboardLessonData } from '../components/ClassroomSmartBoard';
import chapter01Data from './book-bhautik-vigyan-12-bhag1/chapter-01.json';

export interface BookMushkilShabd {
  shabd: string;
  matlab: string;
}

export interface BookMcqItem {
  sawal: string;
  option: string[];
  sahi: number;
  karan: string;
}

export interface BookShortQuestion {
  sawal: string;
  jawab: string;
}

export interface BookLongQuestion {
  sawal: string;
  jawabPoint: string[];
}

export interface BookMindMapBranch {
  naam: string;
  baat: string;
}

export interface BookDiagramSpec {
  naam: string;
  hisse: string[];
  vivaran: string;
}

export interface BookChapterKnowledge {
  id: string;
  book: string;
  classLevel: number;
  subject: string;
  chapter: number;
  chapterName: string;
  topic: string;
  boardJaruri: boolean;
  bhasha: 'hindi' | 'bhojpuri' | 'english' | 'hinglish';
  saransh: string;
  bhojpuriSar: string;
  mushkilShabd: BookMushkilShabd[];
  mcq: BookMcqItem[];
  chhoteSawal: BookShortQuestion[];
  badeSawal: BookLongQuestion[];
  mindMap: {
    badaTopic: string;
    shakha: BookMindMapBranch[];
  };
  diagram: BookDiagramSpec[];
}

export interface BookBrainContext {
  isOnline?: boolean;
  channel?: 'chat' | 'voice' | 'video';
}

export interface OfflineLibraryMcqItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subject: string;
  chapter: string;
  paribhasha?: string;
  keyPoints?: string[];
  formulaOrRule?: string;
  example?: string;
  examTip?: string;
}

const CHAPTER_01: BookChapterKnowledge = chapter01Data as BookChapterKnowledge;
export const BOOK_KNOWLEDGE_CHAPTERS: BookChapterKnowledge[] = [CHAPTER_01];

const PENDING_MCQ_STORAGE_KEY = 'niraj_book_pending_mcq_v1';
const MCQ_TTL_MS = 10 * 60 * 1000;
const FOLLOWUP_TTL_MS = 5 * 60 * 1000;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface PendingMcqState {
  chapterId: string;
  index: number;
  askedAt: number;
  lastGradedAt?: number;
  nextCursor: number;
}

let inMemoryMcqState: PendingMcqState | null = null;

function readMcqState(): PendingMcqState | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(PENDING_MCQ_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PendingMcqState;
        inMemoryMcqState = parsed;
        return parsed;
      }
    } catch {}
  }
  return inMemoryMcqState;
}

function writeMcqState(state: PendingMcqState | null): void {
  inMemoryMcqState = state;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      if (!state) {
        window.localStorage.removeItem(PENDING_MCQ_STORAGE_KEY);
      } else {
        window.localStorage.setItem(PENDING_MCQ_STORAGE_KEY, JSON.stringify(state));
      }
    } catch {}
  }
}

export function clearPendingBookMcq(): void {
  writeMcqState(null);
}

export function hasPendingBookMcq(): boolean {
  const st = readMcqState();
  if (!st || st.index < 0) return false;
  return Date.now() - st.askedAt < MCQ_TTL_MS;
}

function hasRecentGradedMcq(): boolean {
  const st = readMcqState();
  if (!st || st.index >= 0 || !st.lastGradedAt) return false;
  return Date.now() - st.lastGradedAt < FOLLOWUP_TTL_MS;
}

function getChapterById(id: string): BookChapterKnowledge {
  return BOOK_KNOWLEDGE_CHAPTERS.find((c) => c.id === id) || CHAPTER_01;
}

function getSourceBanner(ch: BookChapterKnowledge, lang?: string): string {
  if (lang === 'bhojpuri') {
    return `स्रोत: ${ch.book}, अध्याय ${ch.chapter} (${ch.chapterName})`;
  }
  if (lang === 'english') {
    return `Source: ${ch.book}, Chapter ${ch.chapter} (${ch.chapterName})`;
  }
  return `स्रोत: ${ch.book}, अध्याय ${ch.chapter} (${ch.chapterName})`;
}

function formatMcqPrompt(ch: BookChapterKnowledge, index: number, lang?: string): string {
  const safeIdx = ((index % ch.mcq.length) + ch.mcq.length) % ch.mcq.length;
  const item = ch.mcq[safeIdx];
  const nextCursor = (safeIdx + 1) % ch.mcq.length;

  writeMcqState({
    chapterId: ch.id,
    index: safeIdx,
    askedAt: Date.now(),
    nextCursor,
  });

  const header =
    lang === 'bhojpuri'
      ? `${ch.book}, अध्याय ${ch.chapter} (${ch.chapterName}) से MCQ सवाल #${safeIdx + 1}:`
      : `${ch.book}, अध्याय ${ch.chapter} (${ch.chapterName}) से MCQ प्रश्न #${safeIdx + 1}:`;

  const optionsBlock = item.option
    .map((opt, idx) => `${OPTION_LETTERS[idx]}) ${opt}`)
    .join('\n');

  const promptLine =
    lang === 'bhojpuri'
      ? 'अपना जवाब लिख के भेजीं (A, B, C या D) — फिर हम सही उत्तर आ कारण बताइब।'
      : 'अपना उत्तर चुनें (A, B, C या D लिखें) — फिर मैं सही जवाब और कारण बताऊँगा।';

  return `${header}\n\n${item.sawal}\n\n${optionsBlock}\n\n${promptLine}`;
}

function parseMcqChoice(rawQuery: string, options: string[]): number | null {
  const q = rawQuery.trim();
  if (!q) return null;
  const lower = q.toLowerCase();

  // Direct letter/digit choice (handles "A", "b", "option B", "jawab 2", "(c)", "ख")
  const explicitMatch = lower.match(
    /^(?:option|opt|vikalp|विकल्प|jawab|answer|ans|uttar|उत्तर)?\s*[:\-(\[]*\s*([a-d1-4कखगघ])\s*[)\].!?\s]*$/i
  );
  if (explicitMatch) {
    const tok = explicitMatch[1].toLowerCase();
    if (tok === 'a' || tok === '1' || tok === 'क') return 0;
    if (tok === 'b' || tok === '2' || tok === 'ख') return 1;
    if (tok === 'c' || tok === '3' || tok === 'ग') return 2;
    if (tok === 'd' || tok === '4' || tok === 'घ') return 3;
  }

  // Phrases like "option B sahi hai", "b wala", "answer is c"
  const phraseMatch = lower.match(
    /^(?:i\s+think|mera\s+jawab|mera\s+uttar|answer\s+is|ans\s+is|option|vikalp)?\s*\b([a-d])\b(?:\s*(?:hai|he|h|wala|sahi|correct|option))?[.!?\s]*$/i
  );
  if (phraseMatch) {
    const tok = phraseMatch[1].toLowerCase();
    if (tok === 'a') return 0;
    if (tok === 'b') return 1;
    if (tok === 'c') return 2;
    if (tok === 'd') return 3;
  }

  // Matching option substring when user types the option text itself (min 4 chars)
  if (lower.length >= 4 && !/(mind\s*map|saransh|summary|diagram|chitra|kitab|chapter|adhyay)/i.test(lower)) {
    const matchedIdx = options.findIndex((opt) => {
      const o = opt.toLowerCase();
      return o === lower || (lower.length >= 6 && o.includes(lower));
    });
    if (matchedIdx >= 0) return matchedIdx;
  }

  return null;
}

export function evaluatePendingMcqReply(query: string, lang?: string): string | null {
  const st = readMcqState();
  if (!st || st.index < 0 || Date.now() - st.askedAt >= MCQ_TTL_MS) {
    return null;
  }

  const ch = getChapterById(st.chapterId);
  const item = ch.mcq[st.index];
  if (!item) return null;

  const chosen = parseMcqChoice(query, item.option);
  if (chosen === null) return null;

  const rightLetter = OPTION_LETTERS[item.sahi];
  const chosenLetter = OPTION_LETTERS[chosen];
  const isCorrect = chosen === item.sahi;

  writeMcqState({
    chapterId: ch.id,
    index: -1,
    askedAt: 0,
    lastGradedAt: Date.now(),
    nextCursor: st.nextCursor,
  });

  if (isCorrect) {
    const head =
      lang === 'bhojpuri'
        ? `बहुत बढ़िया! विकल्प ${chosenLetter} बिल्कुल सही उत्तर बा।`
        : `बिल्कुल सही जवाब! विकल्प ${chosenLetter} (${item.option[item.sahi]}) सही है।`;
    const askMore =
      lang === 'bhojpuri'
        ? 'का इहे पाठ से एक अउरी MCQ पूछीं?'
        : 'क्या इसी अध्याय से एक और MCQ पूछूँ?';
    return `${head}\n\nकारण: ${item.karan}\n\n(${getSourceBanner(ch, lang)})\n${askMore}`;
  }

  const wrongHead =
    lang === 'bhojpuri'
      ? `रउआ विकल्प ${chosenLetter} चुननी, पर सही उत्तर विकल्प ${rightLetter} (${item.option[item.sahi]}) बा।`
      : `आपने विकल्प ${chosenLetter} चुना, लेकिन सही उत्तर विकल्प ${rightLetter} (${item.option[item.sahi]}) है।`;
  const askMore =
    lang === 'bhojpuri'
      ? 'घबराईं मत, एक अउरी MCQ आज़मावल जाव?'
      : 'कोई बात नहीं, गलती से ही सीखते हैं। क्या अगला MCQ आज़माएँ?';
  return `${wrongHead}\n\nकारण: ${item.karan}\n\n(${getSourceBanner(ch, lang)})\n${askMore}`;
}

function isCh1ScopeMentioned(s: string, raw: string): boolean {
  return (
    /\b(chapter\s*[-–:]?\s*(1|01|one|ek)|ch\s*[-–:]?\s*(1|01)|adhyay\s*[-–:]?\s*(1|01|ek)|paath\s*[-–:]?\s*1|path\s*[-–:]?\s*1|bhautik\s*vigyan\s*(bhag\s*1|12|class\s*12)|vaidyut\s*aavesh|vidyut\s*aavesh|electrostatics)\b/i.test(
      s
    ) ||
    /(अध्याय\s*[-–:]?\s*(1|01|एक)|पाठ\s*[-–:]?\s*(1|01|एक)|चैप्टर\s*[-–:]?\s*(1|01|एक)|वैद्युत\s*आवेश\s*(तथा|और|एवं)?\s*क्षेत्र|भौतिक\s*विज्ञान\s*भाग\s*1|स्थिरवैद्युतिकी)/i.test(
      raw
    )
  );
}

function isExplicitBookScope(s: string, raw: string): boolean {
  return (
    /\b(is\s+kitab|is\s+book|is\s+pustak|kitab\s+me|kitab\s+mein|book\s+me|book\s+mein|pustak\s+me|ncert\s+physics\s*(class\s*12|12|bhag\s*1)?|class\s*12\s*(ki\s*)?(physics|bhautik)|12th\s*(ki\s*)?(physics|bhautik))\b/i.test(
      s
    ) ||
    /(इस\s*किताब|इस\s*पुस्तक|किताब\s*में|पुस्तक\s*में|बुक\s*में|कक्षा\s*12\s*(की\s*)?भौतिक)/i.test(raw) ||
    isCh1ScopeMentioned(s, raw)
  );
}

function isConversationalStudyComplaint(s: string): boolean {
  // Preserve PART 24 DAILY_TALK entries like "physics mushkil hai", "numerical nahi hota"
  return /\b(physics\s+mushkil\s+hai|numerical\s+nahi\s+hota|physics\s+samajh\s+nahi\s+aati)\b/i.test(s) &&
    !/\b(chapter|adhyay|saransh|mcq|mind\s*map|diagram|coulomb|gauss|flux|dipole|quant)\b/i.test(s);
}

function hasSpecificCh1Concept(s: string, raw: string): boolean {
  return (
    /\b(coulomb|gauss|gaus|gaaus|gaussian|quantis|quantiz|q\s*=\s*ne|electric\s+flux|vaidyut\s+flux|vidyut\s+flux|electric\s+dipole|vaidyut\s+dvidhruv|vidyut\s+dvidhruv|dvidhruv|electric\s+field\s+line|kshetra\s+rekha|superposition|adhyaropan|electroscope|vidyutdarshi|swarn\s+patra|gold\s+leaf|aavesh\s+sanrakshan|aavesh\s+ke\s+gun|satah\s+aavesh|spherical\s+shell|goliy\s+khol|goliya\s+khol|dipole\s+moment|torque\s+on\s+dipole)\b/i.test(
      s
    ) ||
    /(कूलॉम|गाउस|गॉस|गाउसीय|क्वांटमीकरण|क्वांटीकरण|वैद्युत\s*फ्लक्स|विद्युत\s*फ्लक्स|वैद्युत\s*द्विध्रुव|विद्युत\s*द्विध्रुव|द्विध्रुव\s*आघूर्ण|क्षेत्र\s*रेखा|अध्यारोपण|विद्युतदर्शी|स्वर्ण\s*पत्र|आवेश\s*संरक्षण|आवेश\s*के\s*(गुण|मूल\s*गुण)|गोलीय\s*खोल|योज्यता)/i.test(
      raw
    )
  );
}

function isNextMcqFollowUp(s: string, raw: string): boolean {
  if (
    /^(aur\s+mcq|ek\s+aur\s+mcq|next\s+mcq|agla\s+mcq|dusra\s+mcq|more\s+mcq|another\s+mcq|mcq\s+aur|एक\s*और\s*mcq|अगला\s*mcq|दूसरा\s*mcq)/i.test(
      s.trim()
    ) ||
    /^(एक\s*और\s*(प्रश्न|सवाल)|अगला\s*(प्रश्न|सवाल))/i.test(raw.trim())
  ) {
    return true;
  }
  if (
    hasRecentGradedMcq() &&
    /^(haan|ha|han|yes|ji|ji\s+haan|aur|ek\s+aur|next|chalo|thik\s+hai|हाँ|हां|जी|और|अगला)[.!?\s]*$/i.test(
      raw.trim()
    )
  ) {
    return true;
  }
  return false;
}

function detectCh1Mode(
  s: string,
  raw: string
): 'mcq' | 'mindmap' | 'diagram' | 'saransh' | 'bhojpuri_sar' | 'mushkil_shabd' | 'bade_sawal' | 'chhote_sawal' | null {
  if (/\b(mcq|m\.c\.q|quiz|multiple\s+choice|objective|vikalp|test\s+lo|ek\s+sawal\s+puch|ek\s+prashn)\b/i.test(s) || /(एमसीक्यू|बहुविकल्पीय|क्विज|सवाल\s*पूछो|प्रश्न\s*पूछो)/i.test(raw)) {
    return 'mcq';
  }
  if (/\b(mind\s*map|mindmap|flow\s*chart|flowchart|naksha|concept\s*map)\b/i.test(s) || /(माइंड\s*मैप|नक्शा|चार्ट)/i.test(raw)) {
    return 'mindmap';
  }
  if (/\b(diagram|diagrams|chitra|figure|figures|aakriti|draw)\b/i.test(s) || /(डायग्राम|चित्र|आकृति|रेखाचित्र)/i.test(raw)) {
    return 'diagram';
  }
  if (/\b(bhojpuri\s*(me\s*)?(sar|saransh|summary|batao)|bhojpuri\s+saar)\b/i.test(s) || /(भोजपुरी\s*(में\s*)?(सार|सारांश))/i.test(raw)) {
    return 'bhojpuri_sar';
  }
  if (/\b(saransh|summary|saar|sar|overview|short\s+notes|pura\s+chapter|chapter\s*1\s+samjhao|chapter\s*1\s+batao|adhyay\s*1\s+batao|adhyay\s*1\s+samjhao)\b/i.test(s) || /(सारांश|सार|संक्षेप|पूरा\s*(अध्याय|चैप्टर|पाठ)|अध्याय\s*1\s*(बताओ|समझाओ))/i.test(raw)) {
    return 'saransh';
  }
  if (/\b(mushkil\s+shabd|shabdavali|kathin\s+shabd|glossary|shabd\s+arth)\b/i.test(s) || /(मुश्किल\s*शब्द|कठिन\s*शब्द|शब्दावली|परिभाषाएँ)/i.test(raw)) {
    return 'mushkil_shabd';
  }
  if (/\b(bade\s+sawal|bada\s+sawal|long\s+question|long\s+answer|board\s+(ke\s+)?(jaruri|important|sawal|question)|mahatvapurna\s+prashn|important\s+question)\b/i.test(s) || /(बड़े\s*(सवाल|प्रश्न)|दीर्घ\s*उत्तरीय|बोर्ड\s*(के\s*)?(जरूरी|महत्वपूर्ण)\s*(सवाल|प्रश्न)|महत्वपूर्ण\s*प्रश्न)/i.test(raw)) {
    return 'bade_sawal';
  }
  if (/\b(chhote\s+sawal|chhota\s+sawal|short\s+question|short\s+answer|2\s+number)\b/i.test(s) || /(छोटे\s*(सवाल|प्रश्न)|लघु\s*उत्तरीय)/i.test(raw)) {
    return 'chhote_sawal';
  }
  return null;
}

function matchSpecificCh1TopicReply(s: string, raw: string, ch: BookChapterKnowledge, lang?: string): string | null {
  const src = getSourceBanner(ch, lang);

  // 1. Coulomb's law & Superposition
  if (/\b(coulomb|adhyaropan|superposition)\b/i.test(s) || /(कूलॉम|कूलम्ब|अध्यारोपण)/i.test(raw)) {
    return `${src}

**कूलॉम का नियम (Coulomb's Law) व अध्यारोपण सिद्धांत:**
जैसे दो चुंबक पास लाने पर धक्का या खिंचाव लगता है, वैसे ही दो रुके आवेशों के बीच वैद्युत बल काम करता है।

1. **मुख्य सूत्र:** $F = \\frac{1}{4\\pi\\varepsilon_0} \\cdot \\frac{|q_1 q_2|}{r^2}$
   • यहाँ $k = \\frac{1}{4\\pi\\varepsilon_0} \\approx 9 \\times 10^9\\text{ N m}^2\\text{ C}^{-2}$ और $\\varepsilon_0 = 8.854 \\times 10^{-12}\\text{ C}^2\\text{ N}^{-1}\\text{ m}^{-2}$ है।
2. **सदिश रूप:** $\\mathbf{F}_{21} = \\frac{1}{4\\pi\\varepsilon_0} \\frac{q_1 q_2}{r_{21}^2}\\hat{\\mathbf{r}}_{21}$ (न्यूटन के तीसरे नियम की तरह $\\mathbf{F}_{12} = -\\mathbf{F}_{21}$)।
3. **अध्यारोपण सिद्धांत:** कई आवेश होने पर किसी एक आवेश पर कुल बल हर अलग-अलग आवेश द्वारा लगाए गए बलों के सदिश जोड़ ($\\mathbf{F}_1 = \\mathbf{F}_{12} + \\mathbf{F}_{13} + \\dots$) के बराबर होता है।

जाँच प्रश्न: अगर दो आवेशों के बीच की दूरी आधी कर दी जाए, तो उनके बीच लगने वाला बल कितने गुना हो जाएगा?`;
  }

  // 2. Gauss's law & its 3 applications
  if (/\b(gauss|gaus|gaaus|gaussian|goliy\s+khol|goliya\s+khol|spherical\s+shell)\b/i.test(s) || /(गाउस|गॉस|गाउसीय|गोलीय\s*खोल)/i.test(raw)) {
    return `${src}

**गाउस का नियम (Gauss's Law) और मुख्य सूत्र:**
सोचिए एक बंद थैले के अंदर बल्ब जल रहा है — बाहर कितनी रोशनी निकलेगी, यह अंदर रखे बल्ब की ताकत पर निर्भर करेगा, थैले के आकार पर नहीं।

1. **नियम:** किसी बंद सतह (गाउसीय पृष्ठ) से गुजरने वाला कुल वैद्युत फ्लक्स $\\phi = \\frac{q}{\\varepsilon_0}$ होता है, जहाँ $q$ सतह के भीतर बंद कुल आवेश है।
2. **तीन प्रमुख अनुप्रयोग (Board परीक्षा के लिए जरूरी):**
   • अनंत सीधा तार (रैखिक घनत्व $\\lambda$): $E = \\frac{\\lambda}{2\\pi\\varepsilon_0 r}$
   • अनंत समतल चादर (पृष्ठीय घनत्व $\\sigma$): $E = \\frac{\\sigma}{2\\varepsilon_0}$ (दूरी पर निर्भर नहीं!)
   • पतला आवेशित गोलीय खोल (त्रिज्या $R$): बाहर ($r \\ge R$) $E = \\frac{q}{4\\pi\\varepsilon_0 r^2}$, और **खोल के भीतर ($r < R$) हमेशा $E = 0$** होता है।

जाँच प्रश्न: यदि किसी बंद घन के भीतर कुल नेट आवेश शून्य हो, तो उससे गुजरने वाला कुल वैद्युत फ्लक्स कितना होगा?`;
  }

  // 3. Electric Flux
  if (/\b(electric\s+flux|vaidyut\s+flux|vidyut\s+flux|flux)\b/i.test(s) || /(वैद्युत\s*फ्लक्स|विद्युत\s*फ्लक्स|फ्लक्स)/i.test(raw)) {
    if (!/\b(magnetic|chumbak|faraday|lenz)\b/i.test(s) && !/(चुंबकीय|फैराडे|लेंज)/i.test(raw)) {
      return `${src}

**वैद्युत फ्लक्स (Electric Flux):**
जैसे बारिश में खुली बाल्टी में कितना पानी गिरेगा यह बाल्टी के मुँह की दिशा पर निर्भर करता है, वैसे ही किसी सतह से लंबवत गुजरने वाली वैद्युत क्षेत्र रेखाओं की माप **वैद्युत फ्लक्स ($\\phi$)** कहलाती है।

1. **सूत्र:** $\\Delta\\phi = \\mathbf{E} \\cdot \\Delta\\mathbf{S} = E\\,\\Delta S\\,\\cos\\theta$
   • $\\theta$ वैद्युत क्षेत्र $\\mathbf{E}$ और क्षेत्रफल सदिश $\\Delta\\mathbf{S}$ (बंद पृष्ठ पर बाहर की ओर अभिलंब) के बीच का कोण है।
2. **SI मात्रक:** $\\text{N m}^2\\text{ C}^{-1}$ या $\\text{V m}$ (अदिश राशि)।
3. **खास स्थिति:** जब क्षेत्र सतह के समांतर हो ($\\theta = 90^\\circ$), तो $\\cos 90^\\circ = 0$ होने से फ्लक्स शून्य होता है।

जाँच प्रश्न: अगर $\\mathbf{E}$ और क्षेत्रफल सदिश $\\Delta\\mathbf{S}$ एक ही दिशा में ($\\theta = 0^\\circ$) हों, तो फ्लक्स अधिकतम होगा या शून्य?`;
    }
  }

  // 4. Electric Dipole
  if (/\b(dipole|dvidhruv|dviddhruv)\b/i.test(s) || /(द्विध्रुव)/i.test(raw)) {
    return `${src}

**वैद्युत द्विध्रुव (Electric Dipole):**
बराबर और विपरीत मात्रा के दो बिंदु आवेश ($+q$ तथा $-q$) जब बहुत छोटी दूरी $2a$ पर रखे हों, तो इसे वैद्युत द्विध्रुव कहते हैं (जैसे जल अणु $\\text{H}_2\\text{O}$ या $\\text{HCl}$)।

1. **द्विध्रुव आघूर्ण:** $\\mathbf{p} = q \\times 2a\\,\\hat{\\mathbf{p}}$ (दिशा हमेशा $-q$ से $+q$ की ओर, मात्रक $\\text{C m}$)।
2. **अधिक दूरी ($r \\gg a$) पर वैद्युत क्षेत्र:**
   • अक्षीय स्थिति: $\\mathbf{E}_{\\text{अक्षीय}} = \\frac{2\\mathbf{p}}{4\\pi\\varepsilon_0 r^3}$ (द्विध्रुव आघूर्ण की दिशा में)
   • विषुवतीय / निरक्षीय समतल: $\\mathbf{E}_{\\text{निरक्षीय}} = -\\frac{\\mathbf{p}}{4\\pi\\varepsilon_0 r^3}$ ($\\mathbf{p}$ के विपरीत, आधा मान)
3. **एकसमान क्षेत्र में:** नेट बल हमेशा $0$ रहता है, पर बल आघूर्ण $\\boldsymbol{\\tau} = \\mathbf{p} \\times \\mathbf{E}$ ($\\tau = pE\\sin\\theta$) लगता है जो इसे क्षेत्र की दिशा में घुमाना चाहता है।

जाँच प्रश्न: वैद्युत द्विध्रुव का वैद्युत क्षेत्र दूरी $r$ के साथ $1/r^2$ से घटता है या $1/r^3$ से?`;
  }

  // 5. Electric Field Lines & Electric Field
  if (
    /\b(electric\s+field\s*line|field\s+lines|kshetra\s+rekha|vaidyut\s+kshetra|electric\s+field)\b/i.test(s) ||
    /(वैद्युत\s*क्षेत्र\s*(रेखा|की\s*तीव्रता)?|विद्युत\s*क्षेत्र\s*रेखा)/i.test(raw)
  ) {
    return `${src}

**वैद्युत क्षेत्र और क्षेत्र रेखाएँ (Electric Field & Field Lines):**
कोई भी आवेश अपने चारों ओर एक प्रभाव-क्षेत्र बनाता है; किसी बिंदु पर इकाई धनावेश जितना बल अनुभव करे, वही **वैद्युत क्षेत्र ($\\mathbf{E} = \\mathbf{F}/q$)** है (मात्रक: $\\text{N/C}$ या $\\text{V/m}$)।

**वैद्युत क्षेत्र रेखाओं के 4 पक्के गुण (Board Exam Favorite):**
1. ये धनावेश ($+$) से निकलकर ऋणावेश ($-$) पर समाप्त होती हैं।
2. आवेश रहित स्थान में ये बिना टूटे सतत वक्र बनाती हैं।
3. **दो क्षेत्र रेखाएँ कभी एक-दूसरे को नहीं काटतीं** — क्योंकि कटान बिंदु पर क्षेत्र की दो दिशाएँ मिलेंगी, जो संभव नहीं।
4. स्थिरवैद्युत क्षेत्र रेखाएँ **बंद लूप (closed loop) नहीं बनातीं**।

जाँच प्रश्न: एकल धनावेश ($+q$) की क्षेत्र रेखाएँ बाहर की ओर निकलती हैं या अंदर आती हैं?`;
  }

  // 6. Charge properties, Quantization, Conservation, Conductors, Electroscope
  if (
    /\b(quantis|quantiz|q\s*=\s*ne|aavesh\s+sanrakshan|aavesh\s+ke\s+gun|yojyata|electroscope|vidyutdarshi|swarn\s+patra|gold\s+leaf|chalak\s+aur\s+vidyutrodhi|vaidyut\s+aavesh)\b/i.test(
      s
    ) ||
    /(क्वांटमीकरण|क्वांटीकरण|आवेश\s*(संरक्षण|के\s*गुण|के\s*मूल\s*गुण)|योज्यता|स्वर्ण\s*पत्र|विद्युतदर्शी|वैद्युत\s*आवेश)/i.test(
      raw
    )
  ) {
    return `${src}

**वैद्युत आवेश व उसके तीन मूल गुण:**
सर्दियों में सूखा स्वेटर उतारते समय चट-चट आवाज़ या सूखे बालों में कंघी का कागज़ खींचना — ये इलेक्ट्रॉनों के स्थानांतरण (स्थिर आवेश) के कारण होता है।

1. **योज्यता (Additivity):** किसी निकाय का कुल आवेश सभी आवेशों का चिह्न सहित सीधा बीजगणितीय जोड़ होता है ($q = q_1 + q_2 + \\dots + q_n$)।
2. **आवेश संरक्षण (Conservation):** किसी वियुक्त निकाय का कुल आवेश हमेशा नियत रहता है; रगड़ने पर नया आवेश नहीं बनता, बस इलेक्ट्रॉन एक वस्तु से दूसरी में जाते हैं।
3. **क्वांटमीकरण (Quantisation):** किसी वस्तु पर कुल आवेश मूल आवेश $e = 1.6 \\times 10^{-19}\\text{ C}$ का पूर्णांक गुणज होता है — $q = ne$ ($n = 0, \\pm 1, \\pm 2, \\dots$)।
4. **पहचान यंत्र:** **स्वर्ण पत्र विद्युतदर्शी (Gold Leaf Electroscope)** की सोने की पत्तियाँ आवेश मिलने पर समान आवेश के कारण फैल जाती हैं।

जाँच प्रश्न: किसी वस्तु पर $q = 1.5\\,e$ आवेश संभव है या नहीं, और क्यों?`;
  }

  return null;
}

export function hasBookKnowledgeMatch(query: string): boolean {
  const raw = String(query || '').trim();
  if (!raw) return false;
  const s = raw.toLowerCase();

  if (isConversationalStudyComplaint(s)) return false;

  // 1. Pending MCQ reply (e.g. "B", "2", "option c")
  const st = readMcqState();
  if (st && st.index >= 0 && Date.now() - st.askedAt < MCQ_TTL_MS) {
    const ch = getChapterById(st.chapterId);
    const item = ch.mcq[st.index];
    if (item && parseMcqChoice(raw, item.option) !== null) {
      return true;
    }
  }

  // 2. Follow-up for next MCQ
  if (isNextMcqFollowUp(s, raw)) return true;

  // 3. Explicit Chapter 1 modes (Saransh / MCQ / MindMap / Diagram / Mushkil Shabd / Important Questions)
  const mode = detectCh1Mode(s, raw);
  if (mode && isExplicitBookScope(s, raw)) return true;
  if (mode === 'mindmap' && /aavesh|vaidyut|physics|bhautik|chapter|adhyay/i.test(s)) return true;
  if (mode === 'diagram' && /electroscope|vidyutdarshi|swarn\s+patra|dipole|gauss|kshetra\s+rekha|chapter\s*1|adhyay\s*1/i.test(s)) {
    return true;
  }

  // 4. Specific Chapter 1 concepts
  if (hasSpecificCh1Concept(s, raw)) return true;

  // 5. Explicit book-scoped questions (so offline fallback returns strict out-of-book message when unsupported)
  if (isExplicitBookScope(s, raw)) return true;

  return false;
}

export function queryBookKnowledge(
  query: string,
  lang?: string,
  _context?: BookBrainContext
): string | null {
  const raw = String(query || '').trim();
  if (!raw) return null;
  const s = raw.toLowerCase();

  if (isConversationalStudyComplaint(s)) return null;

  // 1. Check active MCQ answer first
  const graded = evaluatePendingMcqReply(raw, lang);
  if (graded) return graded;

  const ch = CHAPTER_01;
  const src = getSourceBanner(ch, lang);

  // 2. Next MCQ request
  if (isNextMcqFollowUp(s, raw)) {
    const prev = readMcqState();
    const nextIdx = prev ? prev.nextCursor : 0;
    return formatMcqPrompt(ch, nextIdx, lang);
  }

  const mode = detectCh1Mode(s, raw);
  const inCh1Scope = isExplicitBookScope(s, raw);

  // Reject different chapter number (e.g., "Chapter 9") while referencing the book
  const otherChapterMatch =
    s.match(/\b(?:chapter|ch|adhyay|paath|path)\s*[-–:]?\s*(\d{1,2})\b/i) ||
    raw.match(/(?:अध्याय|पाठ|चैप्टर)\s*[-–:]?\s*(\d{1,2})/);
  if (otherChapterMatch && Number(otherChapterMatch[1]) !== 1) {
    return 'Ye baat is kitab me nahi mili.';
  }

  // Detect clear out-of-Chapter-1 topics even if "chapter 1" or "is kitab" was mentioned
  const clearlyOutOfChapter1Topic =
    /\b(photosynthesis|akbar|babur|mughal|shahjahan|ashoka|ohm'?s?\s+law|kirchhoff|faraday|lenz|transformer|alternating\s+current|ray\s+optics|lens\s+maker|refraction|diffraction|bohr|nuclear\s+fission|semiconductor|diode|transistor|newton|gravitation|thermodynamics|mitochondria|dna|rna|python|javascript|biology|chemistry|history|geography|solar\s+system|magnetism|current\s+electricity)\b/i.test(
      s
    ) ||
    /(प्रकाश\s*संश्लेषण|अकबर|बाबर|मुगल|ओम\s*का\s*नियम|किरचॉफ|लेंज|ट्रांसफार्मर|प्रत्यावर्ती\s*धारा|किरण\s*प्रकाशिकी|अर्धचालक|डायोड|गुरुत्वाकर्षण|माइटोकॉन्ड्रिया|न्यूटन|चुंबकत्व|विद्युत\s*धारा)/i.test(
      raw
    );
  if (clearlyOutOfChapter1Topic && inCh1Scope) {
    return 'Ye baat is kitab me nahi mili.';
  }

  // 3. Specific Chapter 1 topic explanations
  if (!mode || mode === 'saransh') {
    const topicReply = matchSpecificCh1TopicReply(s, raw, ch, lang);
    const wantsFullSummary =
      /\b(saransh|summary|saar|sar|pura\s+chapter|complete\s+chapter)\b/i.test(s) ||
      /(सारांश|सार|पूरा\s*(अध्याय|चैप्टर))/i.test(raw);
    if (topicReply && !wantsFullSummary) {
      return topicReply;
    }
  }

  // 4. Modes explicitly tied to Chapter 1
  if (mode === 'mcq' && (inCh1Scope || hasSpecificCh1Concept(s, raw))) {
    const prev = readMcqState();
    const nextIdx = prev ? prev.nextCursor : 0;
    return formatMcqPrompt(ch, nextIdx, lang);
  }

  if (mode === 'mindmap' && (inCh1Scope || /aavesh|vaidyut|physics|bhautik/i.test(s))) {
    const branches = ch.mindMap.shakha
      .map((b) => `• **${b.naam}**\n  ${b.baat}`)
      .join('\n\n');
    return `${src}\n\n🧠 **माइंड मैप — ${ch.mindMap.badaTopic}**\n\n${branches}\n\nइनमें से कौन-सी शाखा विस्तार से समझनी है या इस पर MCQ आज़माना है?`;
  }

  if (
    mode === 'diagram' &&
    (inCh1Scope || /electroscope|vidyutdarshi|swarn\s+patra|dipole|gauss|kshetra\s+rekha/i.test(s))
  ) {
    const specificMatched = ch.diagram.filter((d) => {
      if (/electroscope|vidyutdarshi|swarn/i.test(s) || /(विद्युतदर्शी|स्वर्ण)/.test(raw)) {
        return d.naam.includes('विद्युतदर्शी');
      }
      if (/rekha|field\s*line/i.test(s) || /(क्षेत्र\s*रेखा)/.test(raw)) {
        return d.naam.includes('क्षेत्र रेखाएँ');
      }
      if (/dipole|dvidhruv/i.test(s) || /(द्विध्रुव)/.test(raw)) {
        return d.naam.includes('द्विध्रुव');
      }
      if (/gauss|gaus/i.test(s) || /(गाउसीय)/.test(raw)) {
        return d.naam.includes('गाउसीय');
      }
      return false;
    });
    const list = specificMatched.length > 0 ? specificMatched : ch.diagram;
    const formatted = list
      .map((d, i) => {
        const parts = d.hisse.map((h) => `  - ${h}`).join('\n');
        return `${i + 1}. **${d.naam}**\n${parts}\n   विवरण: ${d.vivaran}`;
      })
      .join('\n\n');
    return `${src}\n\n📐 **अध्याय 1 के प्रमुख चित्र (Diagrams):**\n\n${formatted}\n\nइनमें से किस चित्र को स्मार्ट व्हाइटबोर्ड पर या विस्तार से समझना चाहेंगे?`;
  }

  if (mode === 'bhojpuri_sar' && inCh1Scope) {
    return `${src}\n\n**भोजपुरी में आसान सार (अध्याय ${ch.chapter} — ${ch.chapterName}):**\n${ch.bhojpuriSar}\n\nमुख्य सूत्र याद रखीं:\n• क्वांटमीकरण: $q = ne$\n• कूलॉम बल: $F = \\frac{1}{4\\pi\\varepsilon_0}\\frac{|q_1 q_2|}{r^2}$\n• गाउस नियम: $\\phi = \\frac{q}{\\varepsilon_0}$\n\nका अब एह पाठ से एगो MCQ पूछीं या विस्तार से हिंदी सारांश बताईं?`;
  }

  if (mode === 'saransh' && inCh1Scope) {
    const bhojpuriNote =
      lang === 'english'
        ? ''
        : `\n\n**गाँव के आसान शब्दों में सार (भोजपुरी):** ${ch.bhojpuriSar}`;
    return `${src}\n\n📘 **अध्याय ${ch.chapter}: ${ch.chapterName} — विस्तारित सारांश**\n\n${ch.saransh}${bhojpuriNote}\n\nजाँच प्रश्न: किसी आवेशित पतले गोलीय खोल के भीतर वैद्युत क्षेत्र कितना होता है — शून्य या अधिकतम?`;
  }

  if (mode === 'mushkil_shabd' && inCh1Scope) {
    const list = ch.mushkilShabd
      .map((w, idx) => `${idx + 1}. **${w.shabd}:** ${w.matlab}`)
      .join('\n');
    return `${src}\n\n📖 **अध्याय ${ch.chapter} के कठिन शब्द और आसान मतलब:**\n\n${list}\n\nइनमें से किस शब्द का सूत्र या उदाहरण जानना है?`;
  }

  if (mode === 'bade_sawal' && inCh1Scope) {
    const list = ch.badeSawal
      .map(
        (q, i) =>
          `**प्रश्न ${i + 1}: ${q.sawal}**\n${q.jawabPoint.map((p) => `  • ${p}`).join('\n')}`
      )
      .join('\n\n');
    return `${src}\n\n⭐ **बोर्ड परीक्षा के लिए महत्वपूर्ण दीर्घ प्रश्न (5 अंक श्रेणी):**\n\n${list}\n\nबोर्ड टिप: व्युत्पत्ति में हर सूत्र के साथ दिशा, मात्रक और चित्र जरूर बनाएँ। इनमें से कौन-सा प्रश्न स्टेप-बाय-स्टेप अभ्यास करना है?`;
  }

  if (mode === 'chhote_sawal' && inCh1Scope) {
    const list = ch.chhoteSawal
      .map((q, i) => `**${i + 1}. ${q.sawal}**\nउत्तर: ${q.jawab}`)
      .join('\n\n');
    return `${src}\n\n✍️ **अध्याय ${ch.chapter} के छोटे महत्वपूर्ण प्रश्न (2–3 अंक):**\n\n${list}\n\nक्या अब इन्हीं टॉपिक पर 1 MCQ से खुद को परखना चाहेंगे?`;
  }

  // General Chapter 1 overview ONLY when user asks specifically about Chapter 1 itself
  const asksChapterOverviewOnly =
    /^(?:please\s+)?(?:class\s*12\s*(?:ki\s*)?)?(?:ncert\s*)?(?:bhautik\s*vigyan\s*(?:bhag\s*1\s*)?|physics\s*)?(?:chapter|ch|adhyay|paath|path)\s*[-–:]?\s*(?:1|01|one|ek)\s*(?:ka\s+naam|kya\s+hai|ke\s+bare\s+me\s*(?:batao|bataiye)?|padhao|padhna\s+hai|batao|bataiye|sikhao|topics?)?\s*[?!.]*$/i.test(
      s
    ) ||
    /^(?:कक्षा\s*12\s*(?:की\s*)?)?(?:भौतिक\s*विज्ञान\s*(?:भाग\s*1\s*)?)?(?:अध्याय|पाठ|चैप्टर)\s*[-–:]?\s*(?:1|01|एक)\s*(?:क्या\s*है|के\s*बारे\s*में\s*(?:बताओ|बताइए)?|पढ़ाओ|बताओ|बताइए|समझाओ)?\s*[?!।.]*$/i.test(
      raw
    );
  if (asksChapterOverviewOnly && !clearlyOutOfChapter1Topic) {
    return `${src}\n\n📘 **अध्याय ${ch.chapter}: ${ch.chapterName}**\nमुख्य विषय: ${ch.topic}\n\n${ch.saransh}\n\nबताइए, क्या आप इसका **माइंड मैप**, **डायग्राम**, **MCQ अभ्यास**, या कोई खास टॉपिक (जैसे कूलॉम नियम / गाउस नियम) पढ़ना चाहेंगे?`;
  }

  // Strictly reject any explicitly book-scoped query whose subject/topic isn't found in the PDF knowledge
  if (inCh1Scope) {
    return 'Ye baat is kitab me nahi mili.';
  }

  return null;
}

export function getOfflinePhysicsCh1Mcqs(medium: 'hindi' | 'english' = 'hindi'): OfflineLibraryMcqItem[] {
  const ch = CHAPTER_01;
  return ch.mcq.map((m, idx) => ({
    id: `phys12_ch1_offline_${idx + 1}`,
    question: m.sawal,
    options: m.option,
    correctIndex: m.sahi,
    explanation: m.karan,
    subject: medium === 'hindi' ? 'भौतिक विज्ञान' : 'Physics',
    chapter: `अध्याय ${ch.chapter}: ${ch.chapterName}`,
    paribhasha: ch.mushkilShabd[idx % ch.mushkilShabd.length]?.matlab,
    keyPoints: ch.mindMap.shakha.slice(0, 3).map((b) => `${b.naam}: ${b.baat}`),
    formulaOrRule: 'F = (1/4πε₀)|q₁q₂|/r², q = ne, φ = q/ε₀',
    examTip: 'Class 12 UP Board / CBSE NCERT अध्याय 1 का महत्वपूर्ण प्रश्न',
  }));
}

function buildChapter1DiagramShapes(topicLower: string): {
  diagramTitle: string;
  diagramShapes: WhiteboardDiagramShape[];
  diagramNotes: string[];
  formula?: string;
} {
  if (/electroscope|vidyutdarshi|swarn|विद्युतदर्शी|स्वर्ण/.test(topicLower)) {
    return {
      diagramTitle: 'स्वर्ण पत्र विद्युतदर्शी (Gold Leaf Electroscope)',
      formula: 'सजातीय आवेश ⇒ पत्तियों में प्रतिकर्षण (फैलाव)',
      diagramNotes: [
        '1. ऊपर धातु की घुंडी को आवेशित छड़ से छुआ जाता है।',
        '2. धातु की छड़ से होकर आवेश नीचे दोनों सोने की पत्तियों पर जाता है।',
        '3. समान आवेश मिलने से दोनों पत्तियाँ एक-दूसरे से दूर फैल जाती हैं।',
      ],
      diagramShapes: [
        { kind: 'rect', x: 185, y: 120, w: 150, h: 170, color: '#64748b', fill: 'rgba(148,163,184,0.08)', strokeWidth: 2 },
        { kind: 'rect', x: 245, y: 112, w: 30, h: 16, color: '#475569', fill: '#94a3b8' },
        { kind: 'circle', x: 260, y: 58, r: 16, color: '#f59e0b', fill: 'rgba(245,158,11,0.35)', strokeWidth: 2.5 },
        { kind: 'line', x1: 260, y1: 74, x2: 260, y2: 205, color: '#d97706', strokeWidth: 4 },
        { kind: 'line', x1: 260, y1: 205, x2: 232, y2: 262, color: '#eab308', strokeWidth: 3 },
        { kind: 'line', x1: 260, y1: 205, x2: 288, y2: 262, color: '#eab308', strokeWidth: 3 },
        { kind: 'label', x: 295, y: 62, text: 'धातु की घुंडी (+)', color: '#fbbf24', fontSize: 13 },
        { kind: 'label', x: 295, y: 126, text: 'रबड़ का डाट', color: '#cbd5e1', fontSize: 12 },
        { kind: 'label', x: 295, y: 248, text: 'स्वर्ण पत्र (फैलाव)', color: '#fde047', fontSize: 13 },
        { kind: 'label', x: 192, y: 308, text: 'काँच की खिड़की वाला बॉक्स', color: '#94a3b8', fontSize: 12 },
      ],
    };
  }

  if (/dipole|dvidhruv|द्विध्रुव/.test(topicLower)) {
    return {
      diagramTitle: 'वैद्युत द्विध्रुव तथा आघूर्ण सदिश p',
      formula: 'p = q × 2a (दिशा −q से +q)  |  E_अक्षीय = 2p / (4πε₀r³)  |  E_निरक्षीय = -p / (4πε₀r³)',
      diagramNotes: [
        '1. बराबर व विपरीत आवेश (−q और +q) छोटी दूरी 2a पर स्थित हैं।',
        '2. द्विध्रुव आघूर्ण सदिश p की दिशा हमेशा −q से +q की ओर होती है।',
        '3. अधिक दूरी r >> a पर वैद्युत क्षेत्र 1/r³ के अनुसार घटता है।',
      ],
      diagramShapes: [
        { kind: 'line', x1: 110, y1: 170, x2: 420, y2: 170, color: '#94a3b8', strokeWidth: 1.5 },
        { kind: 'circle', x1: 0, x: 165, y: 170, r: 22, color: '#38bdf8', fill: 'rgba(56,189,248,0.28)', strokeWidth: 2.5 },
        { kind: 'circle', x: 355, y: 170, r: 22, color: '#f87171', fill: 'rgba(248,113,113,0.28)', strokeWidth: 2.5 },
        { kind: 'label', x: 155, y: 175, text: '−q', color: '#7dd3fc', fontSize: 16 },
        { kind: 'label', x: 345, y: 175, text: '+q', color: '#fca5a5', fontSize: 16 },
        { kind: 'circle', x: 260, y: 170, r: 4, color: '#e2e8f0', fill: '#e2e8f0' },
        { kind: 'label', x: 254, y: 192, text: 'O', color: '#e2e8f0', fontSize: 13 },
        { kind: 'arrow', x1: 196, y1: 140, x2: 324, y2: 140, color: '#34d399', strokeWidth: 3 },
        { kind: 'label', x: 235, y: 128, text: 'p = q × 2a', color: '#6ee7b7', fontSize: 14 },
        { kind: 'line', x1: 165, y1: 215, x2: 355, y2: 215, color: '#cbd5e1', strokeWidth: 1.5 },
        { kind: 'label', x: 248, y: 234, text: 'दूरी 2a', color: '#cbd5e1', fontSize: 13 },
      ],
    };
  }

  return {
    diagramTitle: 'वैद्युत क्षेत्र रेखाएँ व गाउसीय पृष्ठ (अध्याय 1)',
    formula: 'φ = ∮ E · dS = q / ε₀',
    diagramNotes: [
      '1. केंद्र पर धनावेश (+q) से क्षेत्र रेखाएँ बाहर की ओर अरीय (radial) निकलती हैं।',
      '2. चारों ओर r त्रिज्या का बंद गोला गाउसीय पृष्ठ (Gaussian Surface) दर्शाता है।',
      '3. पृष्ठ के हर बिंदु पर E और क्षेत्रफल सदिश ΔS समांतर होने से कुल फ्लक्स φ = q / ε₀ मिलता है।',
    ],
    diagramShapes: [
      { kind: 'circle', x: 260, y: 165, r: 95, color: '#38bdf8', fill: 'rgba(56,189,248,0.08)', strokeWidth: 2 },
      { kind: 'circle', x: 260, y: 165, r: 18, color: '#f87171', fill: 'rgba(248,113,113,0.35)', strokeWidth: 2.5 },
      { kind: 'label', x: 251, y: 170, text: '+q', color: '#fecaca', fontSize: 15 },
      { kind: 'arrow', x1: 278, y1: 165, x2: 392, y2: 165, color: '#fbbf24', strokeWidth: 2.2 },
      { kind: 'arrow', x1: 242, y1: 165, x2: 128, y2: 165, color: '#fbbf24', strokeWidth: 2.2 },
      { kind: 'arrow', x1: 260, y1: 147, x2: 260, y2: 42, color: '#fbbf24', strokeWidth: 2.2 },
      { kind: 'arrow', x1: 260, y1: 183, x2: 260, y2: 288, color: '#fbbf24', strokeWidth: 2.2 },
      { kind: 'arrow', x1: 273, y1: 152, x2: 348, y2: 78, color: '#fbbf24', strokeWidth: 2 },
      { kind: 'arrow', x1: 247, y1: 178, x2: 172, y2: 252, color: '#fbbf24', strokeWidth: 2 },
      { kind: 'label', x: 362, y: 154, text: 'E , ΔS', color: '#fde047', fontSize: 13 },
      { kind: 'label', x: 170, y: 58, text: 'गाउसीय पृष्ठ (त्रिज्या r)', color: '#7dd3fc', fontSize: 13 },
    ],
  };
}

export function getChapter1WhiteboardLesson(
  topic: string,
  mode: 'notes' | 'solve' | 'diagram' | 'definition' | 'mindmap' = 'notes',
  language = 'Hindi'
): WhiteboardLessonData | null {
  const raw = String(topic || '').trim();
  if (!raw) return null;
  const s = raw.toLowerCase();
  if (!hasBookKnowledgeMatch(raw)) return null;

  const ch = CHAPTER_01;

  if (mode === 'mindmap' || /\b(mind\s*map|mindmap)\b|माइंड\s*मैप/i.test(raw)) {
    const palette = ['#38bdf8', '#34d399', '#f59e0b', '#a78bfa', '#fb7185', '#2dd4bf'];
    return {
      title: ch.mindMap.badaTopic,
      subject: 'Physics (Class 12)',
      language,
      mode: 'mindmap',
      lines: ch.mindMap.shakha.map((b) => `${b.naam}: ${b.baat}`),
      formula: 'q = ne | F = k|q₁q₂|/r² | E = F/q | τ = p × E | φ = q/ε₀',
      summary: `${ch.book} — ${ch.chapterName} का पूरा ऑफलाइन माइंड मैप`,
      mindMap: {
        centerTitle: `अध्याय 1: ${ch.chapterName}`,
        subtitle: ch.book,
        branches: ch.mindMap.shakha.map((b, idx) => ({
          title: b.naam,
          color: palette[idx % palette.length],
          points: [b.baat],
        })),
      },
      updatedAt: Date.now(),
    };
  }

  if (
    mode === 'diagram' ||
    /\b(diagram|chitra|figure|electroscope|vidyutdarshi)\b|चित्र|डायग्राम|विद्युतदर्शी/i.test(raw)
  ) {
    const diag = buildChapter1DiagramShapes(s);
    return {
      title: diag.diagramTitle,
      subject: 'Physics (Class 12)',
      language,
      mode: 'diagram',
      lines: diag.diagramNotes,
      formula: diag.formula,
      summary: `${ch.book}, अध्याय 1 (${ch.chapterName}) का चित्र व मुख्य भाग`,
      diagramTitle: diag.diagramTitle,
      diagramShapes: diag.diagramShapes,
      updatedAt: Date.now(),
    };
  }

  if (/\b(coulomb|adhyaropan)\b|कूलॉम|अध्यारोपण/i.test(raw)) {
    return {
      title: 'कूलॉम नियम व अध्यारोपण सिद्धांत (अध्याय 1)',
      subject: 'Physics (Class 12)',
      language,
      mode,
      formula: 'F = (1 / 4πε₀) × |q₁q₂| / r²   (k ≈ 9 × 10⁹ N m² C⁻²)',
      lines: [
        '1. दो स्थिर बिंदु आवेशों के बीच बल आवेशों के गुणनफल के अनुक्रमानुपाती होता है।',
        '2. यह बल उनके बीच की दूरी के वर्ग (r²) के व्युत्क्रमानुपाती होता है।',
        '3. सदिश रूप: F₂₁ = (1/4πε₀)(q₁q₂/r²₂₁) r̂₂₁ तथा F₁₂ = −F₂₁।',
        '4. अध्यारोपण सिद्धांत: बहुल आवेशों में कुल बल सभी अलग-अलग बलों का सदिश योग है।',
      ],
      summary: `${ch.book}, अध्याय 1 — सदिश व अदिश रूप`,
      updatedAt: Date.now(),
    };
  }

  if (/\b(gauss|gaus|flux)\b|गाउस|गॉस|फ्लक्स/i.test(raw)) {
    return {
      title: 'वैद्युत फ्लक्स तथा गाउस नियम (अध्याय 1)',
      subject: 'Physics (Class 12)',
      language,
      mode,
      formula: 'φ = ∮ E · dS = q / ε₀',
      lines: [
        '1. वैद्युत फ्लक्स: Δφ = E ΔS cosθ (SI मात्रक: N m² C⁻¹)।',
        '2. गाउस नियम: बंद पृष्ठ से गुजरने वाला कुल फ्लक्स अंदर बंद आवेश का 1/ε₀ गुना है।',
        '3. अनंत सीधा तार: E = λ / (2πε₀r) | अनंत चादर: E = σ / (2ε₀)।',
        '4. पतला गोलीय खोल: बाहर E = q / (4πε₀r²), और भीतर (r < R) E = 0।',
      ],
      summary: `${ch.book}, अध्याय 1 — ऑफलाइन NCERT बोर्ड नोट्स`,
      updatedAt: Date.now(),
    };
  }

  if (/\b(dipole|dvidhruv)\b|द्विध्रुव/i.test(raw)) {
    return {
      title: 'वैद्युत द्विध्रुव व आघूर्ण (अध्याय 1)',
      subject: 'Physics (Class 12)',
      language,
      mode,
      formula: 'p = q × 2a | E_अक्षीय = 2p/(4πε₀r³) | τ = p × E',
      lines: [
        '1. परिभाषा: समान व विपरीत आवेशों (+q, −q) का 2a दूरी पर बना युग्म।',
        '2. दिशा: द्विध्रुव आघूर्ण p की दिशा −q से +q आवेश की ओर होती है (मात्रक C m)।',
        '3. अक्षीय क्षेत्र = 2p/(4πε₀r³); निरक्षीय क्षेत्र = −p/(4πε₀r³) (r >> a)।',
        '4. एकसमान क्षेत्र में नेट बल = 0, पर बल आघूर्ण τ = pE sinθ लगता है।',
      ],
      summary: `${ch.book}, अध्याय 1 — महत्वपूर्ण बोर्ड सूत्र`,
      updatedAt: Date.now(),
    };
  }

  return {
    title: `अध्याय ${ch.chapter}: ${ch.chapterName}`,
    subject: 'Physics (Class 12)',
    language,
    mode,
    formula: 'q = ne | F = k|q₁q₂|/r² | E = F/q | φ = q/ε₀',
    lines: ch.saransh.split('\n').slice(0, 6),
    summary: ch.bhojpuriSar,
    updatedAt: Date.now(),
  };
}
