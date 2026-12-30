import {
  NCERT_CLASS_1_12_BANK,
  type NcertClassBand,
} from './ncertClass1to12Bank';
import { HISTORICAL_CURRENT_AFFAIRS_BANK } from './historicalCurrentAffairsBank';
import { canonicalizeSubjectKey, doesSubjectMatch } from './schoolSubjectMatcher';

export interface MegaOfflineQuestion {
  id: string;
  classBand: NcertClassBand | 'gs_gk';
  subject: string;
  chapter: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  paribhasha: string;
  keyPoints: string[];
  formulaOrRule?: string;
  example: string;
  examTip: string;
}

export const MEGA_BANK_CAPACITY_PER_CLASS: Record<NcertClassBand | 'gs_gk', number> = {
  '1-2': 1250,
  '3-5': 1250,
  '6-8': 1250,
  '9-10': 1300,
  '11-12': 1300,
  gs_gk: 1100,
};

export const FREE_STARTER_CAP_PER_CLASS = 120;

const TOTAL_ELEMENTS: Array<[number, string, string, string]> = [
  [1, 'H', 'Hydrogen', 'हाइड्रोजन'], [2, 'He', 'Helium', 'हीलियम'], [3, 'Li', 'Lithium', 'लीथियम'],
  [4, 'Be', 'Beryllium', 'बेरिलियम'], [5, 'B', 'Boron', 'बोरॉन'], [6, 'C', 'Carbon', 'कार्बन'],
  [7, 'N', 'Nitrogen', 'नाइट्रोजन'], [8, 'O', 'Oxygen', 'ऑक्सीजन'], [9, 'F', 'Fluorine', 'फ्लोरीन'],
  [10, 'Ne', 'Neon', 'निऑन'], [11, 'Na', 'Sodium', 'सोडियम'], [12, 'Mg', 'Magnesium', 'मैग्नीशियम'],
  [13, 'Al', 'Aluminium', 'एल्युमीनियम'], [14, 'Si', 'Silicon', 'सिलिकॉन'], [15, 'P', 'Phosphorus', 'फॉस्फोरस'],
  [16, 'S', 'Sulphur', 'सल्फर'], [17, 'Cl', 'Chlorine', 'क्लोरीन'], [18, 'Ar', 'Argon', 'आर्गन'],
  [19, 'K', 'Potassium', 'पोटैशियम'], [20, 'Ca', 'Calcium', 'कैल्शियम'], [26, 'Fe', 'Iron', 'लोहा (आयरन)'],
  [29, 'Cu', 'Copper', 'ताँबा (कॉपर)'], [30, 'Zn', 'Zinc', 'जस्ता (ज़िंक)'], [47, 'Ag', 'Silver', 'चाँदी'],
  [53, 'I', 'Iodine', 'आयोडीन'], [79, 'Au', 'Gold', 'सोना (गोल्ड)'], [80, 'Hg', 'Mercury', 'पारा'],
  [82, 'Pb', 'Lead', 'सीसा'], [92, 'U', 'Uranium', 'यूरेनियम'],
];

const INDIA_STATES_CAPITALS: Array<[string, string, string, string]> = [
  ['Andhra Pradesh', 'Amaravati', 'आंध्र प्रदेश', 'अमरावती'],
  ['Arunachal Pradesh', 'Itanagar', 'अरुणाचल प्रदेश', 'ईटानगर'],
  ['Assam', 'Dispur', 'असम', 'दिसपुर'],
  ['Bihar', 'Patna', 'बिहार', 'पटना'],
  ['Chhattisgarh', 'Raipur', 'छत्तीसगढ़', 'रायपुर'],
  ['Goa', 'Panaji', 'गोवा', 'पणजी'],
  ['Gujarat', 'Gandhinagar', 'गुजरात', 'गांधीनगर'],
  ['Haryana', 'Chandigarh', 'हरियाणा', 'चंडीगढ़'],
  ['Himachal Pradesh', 'Shimla', 'हिमाचल प्रदेश', 'शिमला'],
  ['Jharkhand', 'Ranchi', 'झारखंड', 'रांची'],
  ['Karnataka', 'Bengaluru', 'कर्नाटक', 'बेंगलुरु'],
  ['Kerala', 'Thiruvananthapuram', 'केरल', 'तिरुवनंतपुरम'],
  ['Madhya Pradesh', 'Bhopal', 'मध्य प्रदेश', 'भोपाल'],
  ['Maharashtra', 'Mumbai', 'महाराष्ट्र', 'मुंबई'],
  ['Manipur', 'Imphal', 'मणिपुर', 'इम्फाल'],
  ['Meghalaya', 'Shillong', 'मेघालय', 'शिलांग'],
  ['Mizoram', 'Aizawl', 'मिज़ोरम', 'आइज़ोल'],
  ['Nagaland', 'Kohima', 'नागालैंड', 'कोहिमा'],
  ['Odisha', 'Bhubaneswar', 'ओडिशा', 'भुवनेश्वर'],
  ['Punjab', 'Chandigarh', 'पंजाब', 'चंडीगढ़'],
  ['Rajasthan', 'Jaipur', 'राजस्थान', 'जयपुर'],
  ['Sikkim', 'Gangtok', 'सिक्किम', 'गंगटोक'],
  ['Tamil Nadu', 'Chennai', 'तमिलनाडु', 'चेन्नई'],
  ['Telangana', 'Hyderabad', 'तेलंगाना', 'हैदराबाद'],
  ['Tripura', 'Agartala', 'त्रिपुरा', 'अगरतला'],
  ['Uttar Pradesh', 'Lucknow', 'उत्तर प्रदेश', 'लखनऊ'],
  ['Uttarakhand', 'Dehradun', 'उत्तराखंड', 'देहरादून'],
  ['West Bengal', 'Kolkata', 'पश्चिम बंगाल', 'कोलकाता'],
];

const SI_UNITS_TABLE: Array<[string, string, string, string]> = [
  ['Force', 'Newton (N)', 'बल', 'न्यूटन (N)'],
  ['Energy / Work', 'Joule (J)', 'ऊर्जा / कार्य', 'जूल (J)'],
  ['Power', 'Watt (W)', 'शक्ति', 'वाट (W)'],
  ['Pressure', 'Pascal (Pa)', 'दाब', 'पास्कल (Pa)'],
  ['Electric Current', 'Ampere (A)', 'विद्युत धारा', 'एम्पियर (A)'],
  ['Resistance', 'Ohm (Ω)', 'प्रतिरोध', 'ओम (Ω)'],
  ['Potential Difference', 'Volt (V)', 'विभवांतर', 'वोल्ट (V)'],
  ['Electric Charge', 'Coulomb (C)', 'विद्युत आवेश', 'कूलॉम (C)'],
  ['Frequency', 'Hertz (Hz)', 'आवृत्ति', 'हर्ट्ज़ (Hz)'],
  ['Magnetic Flux', 'Weber (Wb)', 'चुंबकीय फ्लक्स', 'वेबर (Wb)'],
  ['Magnetic Field', 'Tesla (T)', 'चुंबकीय क्षेत्र', 'टेस्ला (T)'],
  ['Capacitance', 'Farad (F)', 'धारिता', 'फैरड (F)'],
  ['Inductance', 'Henry (H)', 'प्रेरकत्व', 'हेनरी (H)'],
  ['Temperature', 'Kelvin (K)', 'तापमान', 'केल्विन (K)'],
  ['Luminous Intensity', 'Candela (cd)', 'ज्योति तीव्रता', 'कैंडेला (cd)'],
  ['Radioactivity', 'Becquerel (Bq)', 'रेडियोधर्मिता', 'बेकरेल (Bq)'],
];

const IMPORTANT_DAYS_TABLE: Array<[string, string, string]> = [
  ['12 January', 'National Youth Day', 'राष्ट्रीय युवा दिवस'],
  ['15 January', 'Indian Army Day', 'भारतीय थल सेना दिवस'],
  ['26 January', 'Republic Day of India', 'गणतंत्र दिवस'],
  ['28 February', 'National Science Day', 'राष्ट्रीय विज्ञान दिवस'],
  ['8 March', 'International Women’s Day', 'अंतरराष्ट्रीय महिला दिवस'],
  ['22 March', 'World Water Day', 'विश्व जल दिवस'],
  ['7 April', 'World Health Day', 'विश्व स्वास्थ्य दिवस'],
  ['22 April', 'Earth Day', 'पृथ्वी दिवस'],
  ['5 June', 'World Environment Day', 'विश्व पर्यावरण दिवस'],
  ['21 June', 'International Yoga Day', 'अंतरराष्ट्रीय योग दिवस'],
  ['1 July', 'National Doctors’ & GST Day', 'राष्ट्रीय चिकित्सक एवं GST दिवस'],
  ['23 August', 'National Space Day (Chandrayaan-3)', 'राष्ट्रीय अंतरिक्ष दिवस'],
  ['5 September', 'Teachers’ Day (India)', 'शिक्षक दिवस'],
  ['14 September', 'Hindi Diwas', 'हिंदी दिवस'],
  ['16 September', 'World Ozone Day', 'विश्व ओज़ोन दिवस'],
  ['2 October', 'Gandhi Jayanti / Non-Violence Day', 'गांधी जयंती / अहिंसा दिवस'],
  ['11 November', 'National Education Day', 'राष्ट्रीय शिक्षा दिवस'],
  ['14 November', 'Children’s Day', 'बाल दिवस'],
  ['26 November', 'Constitution Day of India', 'संविधान दिवस'],
  ['1 December', 'World AIDS Day', 'विश्व एड्स दिवस'],
  ['10 December', 'Human Rights Day', 'मानवाधिकार दिवस'],
];

const INVENTIONS_TABLE: Array<[string, string, string]> = [
  ['Light Bulb', 'Thomas Alva Edison', 'विद्युत बल्ब'],
  ['Telephone', 'Alexander Graham Bell', 'टेलीफ़ोन'],
  ['Radio', 'Guglielmo Marconi', 'रेडियो'],
  ['Gravity Law', 'Isaac Newton', 'गुरुत्वाकर्षण नियम'],
  ['Theory of Relativity', 'Albert Einstein', 'सापेक्षता का सिद्धांत'],
  ['Raman Effect', 'C. V. Raman', 'रमन प्रभाव'],
  ['Penicillin', 'Alexander Fleming', 'पेनिसिलिन'],
  ['Smallpox Vaccine', 'Edward Jenner', 'चेचक का टीका'],
  ['Steam Engine', 'James Watt', 'भाप का इंजन'],
  ['Aeroplane', 'Wright Brothers', 'हवाई जहाज़'],
  ['Periodic Table', 'Dmitri Mendeleev', 'आवर्त सारणी'],
  ['World Wide Web (WWW)', 'Tim Berners-Lee', 'वर्ल्ड वाइड वेब (WWW)'],
  ['Blood Groups (ABO)', 'Karl Landsteiner', 'रक्त समूह (ABO)'],
  ['Zero (0) Concept', 'Aryabhata (India)', 'शून्य (0) की अवधारणा'],
];

const HINDI_OPPOSITES: Array<[string, string]> = [
  ['दिन', 'रात'], ['सुख', 'दुख'], ['अच्छा', 'बुरा'], ['बड़ा', 'छोटा'], ['ऊपर', 'नीचे'],
  ['नया', 'पुराना'], ['ठंडा', 'गर्म'], ['सत्य', 'असत्य'], ['मित्र', 'शत्रु'], ['लाभ', 'हानि'],
  ['आकाश', 'पाताल'], ['ज्ञान', 'अज्ञान'], ['प्रेम', 'घृणा'], ['जीत', 'हार'], ['प्रकाश', 'अंधकार'],
  ['जीवन', 'मृत्यु'], ['आदर', 'अनादर'], ['सरल', 'कठिन'], ['साफ़', 'गंदा'], ['तेज़', 'धीमा'],
];

const ENGLISH_OPPOSITES: Array<[string, string]> = [
  ['Happy', 'Sad'], ['Big', 'Small'], ['Hot', 'Cold'], ['Fast', 'Slow'], ['Day', 'Night'],
  ['Strong', 'Weak'], ['Rich', 'Poor'], ['Clean', 'Dirty'], ['Early', 'Late'], ['Heavy', 'Light'],
  ['Open', 'Close'], ['Brave', 'Coward'], ['Bright', 'Dark'], ['Ancient', 'Modern'], ['Honest', 'Dishonest'],
];

const CONSTITUTION_ARTICLES: Array<[string, string, string]> = [
  ['Article 14', 'Equality before Law', 'कानून के समक्ष समानता'],
  ['Article 17', 'Abolition of Untouchability', 'अस्पृश्यता (छुआछूत) का अंत'],
  ['Article 19', 'Freedom of Speech & Expression', 'वाक् एवं अभिव्यक्ति की स्वतंत्रता'],
  ['Article 21', 'Right to Life & Personal Liberty', 'जीवन एवं दैहिक स्वतंत्रता'],
  ['Article 21A', 'Right to Education (6–14 yrs)', 'निःशुल्क शिक्षा का अधिकार'],
  ['Article 32', 'Constitutional Remedies (Heart & Soul)', 'संवैधानिक उपचारों का अधिकार'],
  ['Article 40', 'Village Panchayats (DPSP)', 'ग्राम पंचायतों का गठन'],
  ['Article 51A', 'Fundamental Duties', 'मौलिक कर्तव्य'],
  ['Article 72', 'President’s Pardoning Power', 'राष्ट्रपति की क्षमादान शक्ति'],
  ['Article 123', 'President’s Ordinance Power', 'राष्ट्रपति की अध्यादेश शक्ति'],
  ['Article 148', 'CAG of India', 'भारत के नियंत्रक एवं महालेखा परीक्षक'],
  ['Article 280', 'Finance Commission', 'वित्त आयोग'],
  ['Article 324', 'Election Commission of India', 'निर्वाचन आयोग'],
  ['Article 352', 'National Emergency', 'राष्ट्रीय आपातकाल'],
  ['Article 356', 'President’s Rule in State', 'राज्य में राष्ट्रपति शासन'],
  ['Article 360', 'Financial Emergency', 'वित्तीय आपातकाल'],
  ['Article 368', 'Constitutional Amendment Procedure', 'संविधान संशोधन प्रक्रिया'],
];

function hashRand(seed: number): number {
  let x = (seed ^ 0x6d2b79f5) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 1 | x);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

function makeNumericOptions(correct: number, deltas: number[], suffix = ''): { options: string[]; correctIndex: number } {
  const seen = new Set<string>();
  const correctStr = `${correct}${suffix}`;
  seen.add(correctStr);
  const raw: Array<{ text: string; isCorrect: boolean }> = [{ text: correctStr, isCorrect: true }];
  for (const d of deltas) {
    const val = correct + d;
    if (val === correct) continue;
    const s = `${val}${suffix}`;
    if (!seen.has(s)) {
      seen.add(s);
      raw.push({ text: s, isCorrect: false });
    }
    if (raw.length === 4) break;
  }
  let bump = 1;
  while (raw.length < 4) {
    const s = `${correct + bump}${suffix}`;
    bump++;
    if (!seen.has(s)) {
      seen.add(s);
      raw.push({ text: s, isCorrect: false });
    }
  }
  // Fisher-Yates shuffle
  for (let i = raw.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [raw[i], raw[j]] = [raw[j], raw[i]];
  }
  return {
    options: raw.map((r) => r.text),
    correctIndex: Math.max(0, raw.findIndex((r) => r.isCorrect)),
  };
}

function pickDistractors(correct: string, pool: string[], seed: number): { options: string[]; correctIndex: number } {
  const candidates = pool.filter((p) => p !== correct);
  const chosen: string[] = [correct];
  let step = 0;
  while (chosen.length < 4 && step < candidates.length * 2) {
    const idx = Math.floor(hashRand(seed + step * 31) * candidates.length);
    const val = candidates[idx];
    if (val && !chosen.includes(val)) chosen.push(val);
    step++;
  }
  const tagged = chosen.map((text, idx) => ({ text, isCorrect: idx === 0 }));
  for (let i = tagged.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
  }
  return {
    options: tagged.map((t) => t.text),
    correctIndex: Math.max(0, tagged.findIndex((t) => t.isCorrect)),
  };
}

function buildDynamicQuestion(
  band: NcertClassBand | 'gs_gk',
  seq: number,
  isHindi: boolean
): MegaOfflineQuestion {
  const id = `mega_${band}_${seq}`;

  // ---------- CLASS 1–2 ----------
  if (band === '1-2') {
    const kind = seq % 5;
    if (kind === 0) {
      const a = 2 + ((seq * 3) % 45);
      const b = 1 + ((seq * 7) % 35);
      const ans = a + b;
      const { options, correctIndex } = makeNumericOptions(ans, [1, -1, 2, -2, 10]);
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'जोड़' : 'Addition',
        question: isHindi ? `${a} + ${b} का सही योग क्या होगा?` : `What is ${a} + ${b}?`,
        options, correctIndex,
        explanation: isHindi ? `${a} में ${b} जोड़ने पर ${ans} प्राप्त होता है।` : `Adding ${b} to ${a} equals ${ans}.`,
        paribhasha: isHindi ? 'जोड़ (Addition) का अर्थ दो या अधिक संख्याओं को मिलाकर कुल संख्या निकालना है।' : 'Addition means combining two or more numbers to find the total sum.',
        keyPoints: isHindi ? ['चिन्ह "+" का उपयोग होता है।', 'क्रम बदलने पर उत्तर समान रहता है।'] : ['Symbol used is "+".', 'Order does not change the sum.'],
        formulaOrRule: `${a} + ${b} = ${ans}`,
        example: isHindi ? `${a} पेंसिल + ${b} पेंसिल = ${ans} पेंसिल।` : `${a} pencils + ${b} pencils = ${ans} pencils.`,
        examTip: isHindi ? 'हमेशा इकाई अंक पहले जोड़ें।' : 'Always add the ones place first.',
      };
    }
    if (kind === 1) {
      const a = 20 + ((seq * 5) % 75);
      const b = 2 + ((seq * 3) % (a - 5));
      const ans = a - b;
      const { options, correctIndex } = makeNumericOptions(ans, [1, -1, 2, 10]);
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'घटाना' : 'Subtraction',
        question: isHindi ? `${a} − ${b} का मान कितना है?` : `What is ${a} − ${b}?`,
        options, correctIndex,
        explanation: isHindi ? `${a} में से ${b} घटाने पर ${ans} बचता है।` : `${a} minus ${b} equals ${ans}.`,
        paribhasha: isHindi ? 'घटाना बड़ी संख्या में से छोटी संख्या निकालकर शेष ज्ञात करना है।' : 'Subtraction finds what remains when a smaller number is taken away.',
        keyPoints: isHindi ? ['चिन्ह "−" होता है।', 'उत्तर को अंतर (Difference) कहते हैं।'] : ['Symbol used is "−".', 'Result is called the difference.'],
        formulaOrRule: `${a} − ${b} = ${ans}`,
        example: isHindi ? `जाँच: ${ans} + ${b} = ${a}।` : `Check: ${ans} + ${b} = ${a}.`,
        examTip: isHindi ? 'जोड़कर अपना उत्तर दोबारा जाँचें।' : 'Verify subtraction by adding back.',
      };
    }
    if (kind === 2) {
      const t = 2 + (seq % 9);
      const m = 1 + (Math.floor(seq / 9) % 10);
      const ans = t * m;
      const { options, correctIndex } = makeNumericOptions(ans, [t, -t, 1, 2, 3]);
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'पहाड़े और गुणा' : 'Tables & Multiplication',
        question: isHindi ? `${t} × ${m} = ?` : `What is ${t} × ${m}?`,
        options, correctIndex,
        explanation: isHindi ? `${t} का पहाड़ा ${m} बार पढ़ने पर ${ans} आता है।` : `${t} multiplied by ${m} equals ${ans}.`,
        paribhasha: isHindi ? 'गुणा एक ही संख्या को बार-बार जोड़ने का तेज़ तरीका है।' : 'Multiplication is repeated addition of the same number.',
        keyPoints: isHindi ? ['किसी संख्या × 0 = 0।', 'किसी संख्या × 1 = वही संख्या।'] : ['Any number × 0 = 0.', 'Any number × 1 = same number.'],
        formulaOrRule: `${t} × ${m} = ${ans}`,
        example: isHindi ? `${m} थैलों में ${t}- ${t} फल = ${ans} फल।` : `${m} bags with ${t} fruits each = ${ans} fruits.`,
        examTip: isHindi ? '2 से 10 तक पहाड़े पक्के याद करें।' : 'Revise tables 2–10 daily.',
      };
    }
    if (kind === 3) {
      const num = 11 + (seq % 89);
      const tens = Math.floor(num / 10);
      const { options, correctIndex } = makeNumericOptions(tens, [1, -1, 2, num % 10 === tens ? 3 : (num % 10) - tens]);
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'इकाई और दहाई' : 'Place Value',
        question: isHindi ? `संख्या ${num} में कितनी दहाई (Tens) हैं?` : `How many tens are there in ${num}?`,
        options, correctIndex,
        explanation: isHindi ? `${num} = ${tens} दहाई (${tens * 10}) + ${num % 10} इकाई।` : `${num} = ${tens} tens (${tens * 10}) + ${num % 10} ones.`,
        paribhasha: isHindi ? 'स्थानीय मान बताता है कि संख्या में अंक किस स्थान (इकाई/दहाई) पर है।' : 'Place value shows the worth of each digit by its position.',
        keyPoints: isHindi ? ['1 दहाई = 10 इकाई।', 'दाएँ वाला अंक इकाई है।'] : ['1 ten = 10 ones.', 'Rightmost digit is ones.'],
        formulaOrRule: `${num} = (${tens} × 10) + ${num % 10}`,
        example: isHindi ? `45 = 4 दहाई + 5 इकाई।` : `45 = 4 tens + 5 ones.`,
        examTip: isHindi ? 'हमेशा दाएँ से बाएँ स्थान देखें।' : 'Read place value from right to left.',
      };
    }
    // Opposites Hindi/English
    if (isHindi) {
      const [w, opp] = HINDI_OPPOSITES[seq % HINDI_OPPOSITES.length];
      const { options, correctIndex } = pickDistractors(opp, HINDI_OPPOSITES.map((p) => p[1]), seq * 13);
      return {
        id, classBand: band, subject: 'हिंदी', chapter: 'विलोम शब्द',
        question: `"${w}" का सही विलोम (उल्टा) शब्द कौन-सा है?`,
        options, correctIndex,
        explanation: `"${w}" का विपरीत अर्थ "${opp}" होता है।`,
        paribhasha: 'एक-दूसरे का उल्टा अर्थ बताने वाले शब्द विलोम शब्द कहलाते हैं।',
        keyPoints: ['हमेशा ठीक विपरीत अर्थ चुनें।', 'सुख ↔ दुख, दिन ↔ रात।'],
        example: `${w} ↔ ${opp}।`, examTip: 'विलोम और पर्यायवाची में अंतर याद रखें।',
      };
    }
    const [w, opp] = ENGLISH_OPPOSITES[seq % ENGLISH_OPPOSITES.length];
    const { options, correctIndex } = pickDistractors(opp, ENGLISH_OPPOSITES.map((p) => p[1]), seq * 13);
    return {
      id, classBand: band, subject: 'English', chapter: 'Opposites (Antonyms)',
      question: `What is the opposite (antonym) of "${w}"?`,
      options, correctIndex,
      explanation: `The opposite of "${w}" is "${opp}".`,
      paribhasha: 'Antonyms are words that have completely opposite meanings.',
      keyPoints: ['Day ↔ Night', 'Happy ↔ Sad', 'Big ↔ Small'],
      example: `${w} ↔ ${opp}.`, examTip: 'Always pick the opposite, never a synonym.',
    };
  }

  // ---------- CLASS 3–5 ----------
  if (band === '3-5') {
    const kind = seq % 5;
    if (kind === 0) {
      const l = 4 + (seq % 20);
      const w = 3 + (Math.floor(seq / 5) % 15);
      const isArea = seq % 2 === 0;
      const ans = isArea ? l * w : 2 * (l + w);
      const { options, correctIndex } = makeNumericOptions(ans, [l, w, 2, -2, 4], isArea ? ' cm²' : ' cm');
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'परिमाप व क्षेत्रफल' : 'Perimeter & Area',
        question: isHindi
          ? `लंबाई ${l} सेमी और चौड़ाई ${w} सेमी वाले आयत का ${isArea ? 'क्षेत्रफल' : 'परिमाप'} कितना होगा?`
          : `What is the ${isArea ? 'area' : 'perimeter'} of a rectangle with length ${l} cm and breadth ${w} cm?`,
        options, correctIndex,
        explanation: isArea ? `${l} × ${w} = ${ans} cm².` : `2 × (${l} + ${w}) = ${ans} cm.`,
        paribhasha: isHindi ? 'परिमाप बाहरी सीमा की लंबाई है और क्षेत्रफल अंदर का स्थान है।' : 'Perimeter is the boundary length; area is the space enclosed inside.',
        keyPoints: isHindi ? ['परिमाप = 2(लंबाई + चौड़ाई)।', 'क्षेत्रफल = लंबाई × चौड़ाई।'] : ['Perimeter = 2(l + b).', 'Area = l × b.'],
        formulaOrRule: isArea ? 'Area = l × b' : 'Perimeter = 2 × (l + b)',
        example: isHindi ? `5 सेमी × 3 सेमी = 15 सेमी²।` : `5 cm × 3 cm = 15 cm².`,
        examTip: isHindi ? 'क्षेत्रफल का मात्रक cm² होता है।' : 'Area always uses square units (cm²).',
      };
    }
    if (kind === 1) {
      const hrs = 1 + (seq % 6);
      const mins = (seq * 5) % 60;
      const ans = hrs * 60 + mins;
      const { options, correctIndex } = makeNumericOptions(ans, [15, -15, 30, 60, -10], isHindi ? ' मिनट' : ' min');
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'समय रूपांतरण' : 'Time Conversion',
        question: isHindi
          ? `${hrs} घंटे ${mins} मिनट में कुल कितने मिनट होते हैं?`
          : `Convert ${hrs} hr ${mins} min into total minutes:`,
        options, correctIndex,
        explanation: `${hrs} × 60 + ${mins} = ${ans} min.`,
        paribhasha: isHindi ? 'समय को घंटे, मिनट और सेकंड में बदला जाता है (1 घंटा = 60 मिनट)।' : 'Time units convert using 1 hour = 60 minutes and 1 minute = 60 seconds.',
        keyPoints: isHindi ? ['1 घंटा = 60 मिनट।', '1 मिनट = 60 सेकंड।'] : ['1 hour = 60 minutes.', '1 min = 60 seconds.'],
        formulaOrRule: 'Total min = (hr × 60) + min',
        example: isHindi ? `2 घंटे = 120 मिनट।` : `2 hours = 120 minutes.`,
        examTip: isHindi ? 'पहले घंटे को 60 से गुणा करें।' : 'Multiply hours by 60 before adding minutes.',
      };
    }
    if (kind === 2) {
      const [enSt, enCap, hiSt, hiCap] = INDIA_STATES_CAPITALS[seq % INDIA_STATES_CAPITALS.length];
      const pool = INDIA_STATES_CAPITALS.map((r) => (isHindi ? r[3] : r[1]));
      const { options, correctIndex } = pickDistractors(isHindi ? hiCap : enCap, pool, seq * 17);
      return {
        id, classBand: band, subject: isHindi ? 'सामान्य ज्ञान' : 'India GK', chapter: isHindi ? 'भारत के राज्य व राजधानियाँ' : 'States & Capitals',
        question: isHindi ? `${hiSt} राज्य की राजधानी क्या है?` : `What is the capital of ${enSt}?`,
        options, correctIndex,
        explanation: isHindi ? `${hiSt} की राजधानी ${hiCap} है।` : `The capital of ${enSt} is ${enCap}.`,
        paribhasha: isHindi ? 'भारत में कुल 28 राज्य और 8 केंद्र शासित प्रदेश हैं।' : 'India consists of 28 states and 8 union territories.',
        keyPoints: isHindi ? ['कुल राज्य: 28।', 'कुल केंद्र शासित प्रदेश: 8।'] : ['Total States: 28.', 'Total UTs: 8.'],
        example: isHindi ? `उत्तर प्रदेश → लखनऊ।` : `Maharashtra → Mumbai.`,
        examTip: isHindi ? 'पूर्वोत्तर राज्यों की राजधानियाँ ख़ास याद करें।' : 'Revise North-East capitals carefully.',
      };
    }
    if (kind === 3) {
      const d = 2 + (seq % 11);
      const qVal = 4 + (Math.floor(seq / 4) % 25);
      const dividend = d * qVal;
      const { options, correctIndex } = makeNumericOptions(qVal, [1, -1, 2, 3, -2]);
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'भाग (Division)' : 'Division',
        question: isHindi ? `${dividend} ÷ ${d} का भागफल क्या होगा?` : `What is ${dividend} ÷ ${d}?`,
        options, correctIndex,
        explanation: `${d} × ${qVal} = ${dividend}.`,
        paribhasha: isHindi ? 'भाग किसी संख्या को बराबर समूहों में बाँटने की क्रिया है।' : 'Division splits a number into equal parts or groups.',
        keyPoints: isHindi ? ['भाज्य = भाजक × भागफल + शेषफल।'] : ['Dividend = Divisor × Quotient + Remainder.'],
        formulaOrRule: `${dividend} ÷ ${d} = ${qVal}`,
        example: isHindi ? `12 ÷ 3 = 4।` : `12 ÷ 3 = 4.`,
        examTip: isHindi ? 'गुणा करके भागफल की जाँच करें।' : 'Multiply quotient × divisor to verify.',
      };
    }
    const kg = 1 + (seq % 15);
    const gm = (seq * 100) % 1000;
    const ans = kg * 1000 + gm;
    const { options, correctIndex } = makeNumericOptions(ans, [100, -100, 500, 1000], ' g');
    return {
      id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'मापन (Measurement)' : 'Measurement',
      question: isHindi ? `${kg} किग्रा ${gm} ग्राम में कुल कितने ग्राम होंगे?` : `Convert ${kg} kg ${gm} g into grams:`,
      options, correctIndex,
      explanation: `${kg} × 1000 + ${gm} = ${ans} g.`,
      paribhasha: isHindi ? 'भार मापने की मानक इकाई किलोग्राम (kg) और ग्राम (g) है (1 kg = 1000 g)।' : 'Standard metric mass conversion uses 1 kg = 1000 g.',
      keyPoints: isHindi ? ['1 kg = 1000 g।', '1 km = 1000 m।', '1 L = 1000 mL।'] : ['1 kg = 1000 g.', '1 km = 1000 m.', '1 L = 1000 mL.'],
      formulaOrRule: '1 kg = 1000 g',
      example: isHindi ? `2 kg 500 g = 2500 g।` : `2 kg 500 g = 2500 g.`,
      examTip: isHindi ? 'किलो का अर्थ हमेशा 1000 होता है।' : 'Prefix "kilo" always means 1000.',
    };
  }

  // ---------- CLASS 6–8 ----------
  if (band === '6-8') {
    const kind = seq % 5;
    if (kind === 0) {
      const pcts = [10, 20, 25, 50, 75, 15, 30, 40];
      const p = pcts[seq % pcts.length];
      const base = 40 * (1 + (Math.floor(seq / 4) % 25));
      const ans = Math.round((p * base) / 100);
      const { options, correctIndex } = makeNumericOptions(ans, [10, -10, 20, 5, -5]);
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'प्रतिशत' : 'Percentage',
        question: isHindi ? `${base} का ${p}% कितना होगा?` : `What is ${p}% of ${base}?`,
        options, correctIndex,
        explanation: `(${p}/100) × ${base} = ${ans}.`,
        paribhasha: isHindi ? 'प्रतिशत का अर्थ "प्रति सौ" (हर = 100) होता है।' : 'Percentage means "per hundred", a fraction with denominator 100.',
        keyPoints: isHindi ? ['25% = 1/4, 50% = 1/2, 20% = 1/5।', 'लाभ % = (लाभ/CP) × 100।'] : ['25% = 1/4, 50% = 1/2.', 'Profit % = (Profit/CP) × 100.'],
        formulaOrRule: 'x% of y = (x/100) × y',
        example: isHindi ? `50% of 200 = 100।` : `50% of 200 = 100.`,
        examTip: isHindi ? 'तेज़ हल हेतु प्रतिशत को भिन्न में बदलें।' : 'Convert common % into simple fractions.',
      };
    }
    if (kind === 1) {
      const [z, sym, enName, hiName] = TOTAL_ELEMENTS[seq % TOTAL_ELEMENTS.length];
      const pool = TOTAL_ELEMENTS.map((e) => e[1]);
      const { options, correctIndex } = pickDistractors(sym, pool, seq * 19);
      return {
        id, classBand: band, subject: isHindi ? 'विज्ञान' : 'Science', chapter: isHindi ? 'तत्व और प्रतीक' : 'Elements & Symbols',
        question: isHindi ? `${hiName} (${enName}) का रासायनिक प्रतीक (Symbol) क्या है?` : `What is the chemical symbol of ${enName}?`,
        options, correctIndex,
        explanation: isHindi ? `${hiName} का प्रतीक ${sym} और परमाणु क्रमांक ${z} है।` : `${enName} has symbol ${sym} and atomic number ${z}.`,
        paribhasha: isHindi ? 'रासायनिक प्रतीक तत्व के लैटिन या अंग्रेज़ी नाम का 1–2 अक्षर का संक्षिप्त रूप होता है।' : 'A chemical symbol is a 1- or 2-letter abbreviation representing an element.',
        keyPoints: isHindi ? [`परमाणु क्रमांक (Z): ${z}।`, 'पहला अक्षर बड़ा और दूसरा छोटा लिखा जाता है।'] : [`Atomic number (Z): ${z}.`, 'First letter capital, second lowercase.'],
        formulaOrRule: `${enName} → ${sym} (Z = ${z})`,
        example: isHindi ? `सोडियम → Na (Natrium), लोहा → Fe (Ferrum)।` : `Sodium → Na, Iron → Fe, Gold → Au.`,
        examTip: isHindi ? 'लैटिन नाम वाले तत्व (Na, K, Fe, Cu, Ag, Au) ज़रूर याद करें।' : 'Memorize Latin-derived symbols like Na, K, Fe, Cu, Au.',
      };
    }
    if (kind === 2) {
      const n = 2 + (seq % 28);
      const ans = n * n;
      const { options, correctIndex } = makeNumericOptions(ans, [n, -n, 1, 2, -2]);
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'वर्ग और वर्गमूल' : 'Squares & Roots',
        question: isHindi ? `${n} का वर्ग (${n}²) कितना होता है?` : `What is the square of ${n} (${n}²)?`,
        options, correctIndex,
        explanation: `${n} × ${n} = ${ans}.`,
        paribhasha: isHindi ? 'किसी संख्या को उसी से गुणा करने पर प्राप्त संख्या उसका वर्ग (Square) कहलाती है।' : 'The square of a number is obtained by multiplying the number by itself.',
        keyPoints: isHindi ? ['वर्ग संख्या हमेशा 0,1,4,5,6,9 पर समाप्त होती है।', 'कभी 2,3,7,8 पर समाप्त नहीं होती।'] : ['Perfect squares end only in 0,1,4,5,6,9.', 'Never end in 2,3,7,8.'],
        formulaOrRule: `n² = n × n`,
        example: isHindi ? `12² = 144, 15² = 225।` : `12² = 144, 15² = 225.`,
        examTip: isHindi ? '1 से 30 तक वर्ग याद रखें।' : 'Memorize squares from 1 to 30.',
      };
    }
    if (kind === 3) {
      const [enQty, unit, hiQty] = SI_UNITS_TABLE[seq % SI_UNITS_TABLE.length];
      const pool = SI_UNITS_TABLE.map((u) => u[1]);
      const { options, correctIndex } = pickDistractors(unit, pool, seq * 23);
      return {
        id, classBand: band, subject: isHindi ? 'विज्ञान' : 'Science', chapter: isHindi ? 'मात्रक और मापन' : 'SI Units',
        question: isHindi ? `${hiQty} (${enQty}) का SI मात्रक क्या है?` : `What is the SI unit of ${enQty}?`,
        options, correctIndex,
        explanation: isHindi ? `${hiQty} का मानक SI मात्रक ${unit} है।` : `The standard SI unit of ${enQty} is ${unit}.`,
        paribhasha: isHindi ? 'SI प्रणाली दुनिया भर में प्रयुक्त मानक अंतरराष्ट्रीय मात्रक पद्धति है।' : 'The SI system is the globally standardized system of scientific measurement units.',
        keyPoints: isHindi ? ['7 मूल मात्रक होते हैं।', 'वैज्ञानिक के नाम पर मात्रक का चिन्ह बड़े अक्षर से शुरू होता है।'] : ['7 base SI units exist.', 'Units named after scientists use capital symbols (N, J, W).'],
        example: isHindi ? `बल → न्यूटन (N), ऊर्जा → जूल (J)।` : `Force → N, Energy → J.`,
        examTip: isHindi ? 'SI मात्रक हर स्कूल व कॉम्पिटिटिव परीक्षा में आते हैं।' : 'SI units appear in nearly every science & GK exam.',
      };
    }
    const p = 100 * (2 + (seq % 20));
    const r = 2 + (seq % 8);
    const t = 1 + (seq % 4);
    const si = Math.round((p * r * t) / 100);
    const { options, correctIndex } = makeNumericOptions(si, [10, -10, 50, 20, -20], ' ₹');
    return {
      id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'साधारण ब्याज' : 'Simple Interest',
      question: isHindi
        ? `₹${p} पर ${r}% वार्षिक दर से ${t} वर्ष का साधारण ब्याज (SI) कितना होगा?`
        : `Find the Simple Interest on ₹${p} at ${r}% p.a. for ${t} year(s):`,
      options, correctIndex,
      explanation: `SI = (${p} × ${r} × ${t}) / 100 = ₹${si}.`,
      paribhasha: isHindi ? 'साधारण ब्याज केवल मूलधन पर एक निश्चित दर और समय के लिए निकाला जाता है।' : 'Simple interest is calculated only on the original principal amount.',
      keyPoints: isHindi ? ['SI = (P × R × T) / 100।', 'मिश्रधन (A) = P + SI।'] : ['SI = (P × R × T) / 100.', 'Amount (A) = P + SI.'],
      formulaOrRule: 'SI = (P × R × T) / 100',
      example: isHindi ? `P=1000, R=10%, T=2 → SI = ₹200।` : `P=1000, R=10%, T=2 → SI = ₹200.`,
      examTip: isHindi ? 'समय हमेशा वर्षों में रखें।' : 'Always convert time into years first.',
    };
  }

  // ---------- CLASS 9–10 BOARD / NCERT ----------
  if (band === '9-10') {
    const kind = seq % 5;
    if (kind === 0) {
      const i = 1 + (seq % 12);
      const r = 2 + (Math.floor(seq / 3) % 15);
      const v = i * r;
      const { options, correctIndex } = makeNumericOptions(v, [r, i, 2, -2, 5], ' V');
      return {
        id, classBand: band, subject: isHindi ? 'विज्ञान (भौतिकी)' : 'Physics', chapter: isHindi ? 'विद्युत — ओम का नियम' : 'Electricity — Ohm’s Law',
        question: isHindi
          ? `यदि धारा I = ${i} A और प्रतिरोध R = ${r} Ω है, तो विभवांतर V कितना होगा?`
          : `If current I = ${i} A and resistance R = ${r} Ω, find potential difference V:`,
        options, correctIndex,
        explanation: `V = I × R = ${i} × ${r} = ${v} V.`,
        paribhasha: isHindi ? 'स्थिर ताप पर किसी चालक का विभवांतर उसमें प्रवाहित विद्युत धारा के समानुपाती होता है।' : 'At constant temperature, voltage across a conductor is directly proportional to current.',
        keyPoints: isHindi ? ['V = IR।', 'श्रेणी क्रम: R_eq = R₁ + R₂।', 'समांतर क्रम: 1/R_eq = 1/R₁ + 1/R₂।'] : ['V = IR.', 'Series: R_eq = R₁ + R₂.', 'Parallel: 1/R_eq = 1/R₁ + 1/R₂.'],
        formulaOrRule: 'V = I × R  |  P = V × I',
        example: isHindi ? `I = 2A, R = 6Ω → V = 12V।` : `I = 2A, R = 6Ω → V = 12V.`,
        examTip: isHindi ? 'विद्युत शक्ति का मात्रक वाट (W) होता है।' : 'SI unit of electric power is Watt (W).',
      };
    }
    if (kind === 1) {
      const a = 1 + (seq % 5);
      const b = 4 + (seq % 12);
      const c = 1 + (Math.floor(seq / 4) % 6);
      const d = b * b - 4 * a * c;
      const { options, correctIndex } = makeNumericOptions(d, [4 * a * c, 8 * a * c, 4, -4, 2]);
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'द्विघात समीकरण' : 'Quadratic Equations',
        question: isHindi
          ? `द्विघात समीकरण ${a}x² + ${b}x + ${c} = 0 का विविक्तकर (D) क्या होगा?`
          : `Find the discriminant D of ${a}x² + ${b}x + ${c} = 0:`,
        options, correctIndex,
        explanation: `D = b² − 4ac = ${b}² − 4(${a})(${c}) = ${b * b} − ${4 * a * c} = ${d}.`,
        paribhasha: isHindi ? 'विविक्तकर D = b² − 4ac द्विघात समीकरण के मूलों की प्रकृति बताता है।' : 'Discriminant D = b² − 4ac determines the nature of quadratic roots.',
        keyPoints: isHindi ? ['D > 0: दो भिन्न वास्तविक मूल।', 'D = 0: समान मूल।', 'D < 0: कोई वास्तविक मूल नहीं।'] : ['D > 0: distinct real roots.', 'D = 0: equal roots.', 'D < 0: no real roots.'],
        formulaOrRule: 'D = b² − 4ac',
        example: isHindi ? `x² − 4x + 4 = 0 में D = 0।` : `x² − 4x + 4 = 0 gives D = 0.`,
        examTip: isHindi ? 'चिन्ह (−4ac) की गणना ध्यान से करें।' : 'Watch the minus sign in −4ac carefully.',
      };
    }
    if (kind === 2) {
      const a = 1 + (seq % 15);
      const diff = 2 + (seq % 7);
      const n = 5 + (seq % 15);
      const an = a + (n - 1) * diff;
      const { options, correctIndex } = makeNumericOptions(an, [diff, -diff, a, 1, -1]);
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Math', chapter: isHindi ? 'समांतर श्रेणी (AP)' : 'Arithmetic Progression',
        question: isHindi
          ? `AP में प्रथम पद a = ${a}, सार्व अंतर d = ${diff} हो, तो ${n}वाँ पद (a_${n}) क्या होगा?`
          : `In an AP with first term a = ${a} and common difference d = ${diff}, find term a_${n}:`,
        options, correctIndex,
        explanation: `a_${n} = ${a} + (${n} − 1)×${diff} = ${an}.`,
        paribhasha: isHindi ? 'समांतर श्रेणी में प्रत्येक दो क्रमिक पदों का अंतर (d) स्थिर होता है।' : 'An AP is a sequence with constant difference (d) between consecutive terms.',
        keyPoints: isHindi ? ['aₙ = a + (n − 1)d।', 'Sₙ = (n/2)[2a + (n − 1)d]।'] : ['aₙ = a + (n − 1)d.', 'Sₙ = (n/2)[2a + (n − 1)d].'],
        formulaOrRule: 'aₙ = a + (n − 1)d',
        example: isHindi ? `3, 6, 9, 12… में d = 3।` : `3, 6, 9, 12… has d = 3.`,
        examTip: isHindi ? 'हमेशा (n − 1) गुणा करें, n नहीं।' : 'Always multiply by (n − 1), never n.',
      };
    }
    if (kind === 3) {
      const [z, sym, enName, hiName] = TOTAL_ELEMENTS[seq % TOTAL_ELEMENTS.length];
      const { options, correctIndex } = makeNumericOptions(z, [1, -1, 2, -2, 8]);
      return {
        id, classBand: band, subject: isHindi ? 'विज्ञान (रसायन)' : 'Chemistry', chapter: isHindi ? 'आवर्त सारणी' : 'Periodic Classification',
        question: isHindi ? `${hiName} (${sym}) का परमाणु क्रमांक (Atomic Number) क्या है?` : `What is the atomic number (Z) of ${enName} (${sym})?`,
        options, correctIndex,
        explanation: isHindi ? `${hiName} (${sym}) में ${z} प्रोटॉन होते हैं, अतः Z = ${z}।` : `${enName} (${sym}) has ${z} protons, so Z = ${z}.`,
        paribhasha: isHindi ? 'किसी परमाणु के नाभिक में उपस्थित प्रोटॉनों की कुल संख्या परमाणु क्रमांक (Z) कहलाती है।' : 'Atomic number (Z) equals the total number of protons in an atom’s nucleus.',
        keyPoints: isHindi ? ['आधुनिक आवर्त नियम: हेनरी मोज़ले।', 'उदासीन परमाणु में प्रोटॉन = इलेक्ट्रॉन।'] : ['Modern periodic law: Henry Moseley.', 'Neutral atom: protons = electrons.'],
        formulaOrRule: 'Z = Number of Protons',
        example: isHindi ? `कार्बन (C): Z = 6, ऑक्सीजन (O): Z = 8।` : `Carbon (C): Z = 6, Oxygen (O): Z = 8.`,
        examTip: isHindi ? 'Z = 1 से 30 तक तत्व क्रम से याद करें।' : 'Memorize atomic numbers 1–30 in order.',
      };
    }
    const r1 = 2 + (seq % 10);
    const r2 = 3 + (Math.floor(seq / 3) % 12);
    const rSeries = r1 + r2;
    const { options, correctIndex } = makeNumericOptions(rSeries, [2, -2, r1, 1, 4], ' Ω');
    return {
      id, classBand: band, subject: isHindi ? 'विज्ञान (भौतिकी)' : 'Physics', chapter: isHindi ? 'प्रतिरोधों का संयोजन' : 'Resistors in Series',
      question: isHindi
        ? `${r1} Ω और ${r2} Ω के दो प्रतिरोध श्रेणी क्रम (Series) में जुड़े हैं। तुल्य प्रतिरोध क्या होगा?`
        : `Two resistors of ${r1} Ω and ${r2} Ω are connected in series. Find equivalent resistance:`,
      options, correctIndex,
      explanation: `R_series = ${r1} + ${r2} = ${rSeries} Ω.`,
      paribhasha: isHindi ? 'श्रेणी क्रम संयोजन में कुल प्रतिरोध सभी प्रतिरोधों के योग के बराबर होता है।' : 'In series connection, total resistance is the direct sum of individual resistances.',
      keyPoints: isHindi ? ['श्रेणी में धारा (I) समान रहती है।', 'समांतर में विभवांतर (V) समान रहता है।'] : ['Series: same current I.', 'Parallel: same voltage V.'],
      formulaOrRule: 'R_s = R₁ + R₂ + R₃…',
      example: isHindi ? `4 Ω + 6 Ω = 10 Ω।` : `4 Ω + 6 Ω = 10 Ω.`,
      examTip: isHindi ? 'घरेलू परिपथ समांतर क्रम में जोड़े जाते हैं।' : 'Household circuits use parallel wiring.',
    };
  }

  // ---------- CLASS 11–12 SENIOR BOARD / NCERT ----------
  if (band === '11-12') {
    const kind = seq % 5;
    if (kind === 0) {
      const aPct = 15 + (seq % 21);
      const gcPct = 50 - aPct;
      const { options, correctIndex } = makeNumericOptions(gcPct, [5, -5, 10, aPct - gcPct, 2], '%');
      return {
        id, classBand: band, subject: isHindi ? 'जीव विज्ञान' : 'Biology', chapter: isHindi ? 'DNA व चारगाफ नियम' : 'Molecular Inheritance',
        question: isHindi
          ? `एक द्विरज्जुक DNA में यदि एडेनीन (A) = ${aPct}% है, तो गुआनीन (G) कितना प्रतिशत होगा?`
          : `In a double-stranded DNA sample, if Adenine (A) = ${aPct}%, what is the % of Guanine (G)?`,
        options, correctIndex,
        explanation: `A = T = ${aPct}%, so G + C = 100 − ${2 * aPct} = ${2 * gcPct}%, hence G = ${gcPct}%.`,
        paribhasha: isHindi ? 'चारगाफ नियम के अनुसार द्विरज्जुक DNA में A = T तथा G = C होता है।' : 'Chargaff’s Rule states that in double-stranded DNA, A = T and G = C.',
        keyPoints: isHindi ? ['A = T (2 H-bonds), G ≡ C (3 H-bonds)।', 'प्यूरीन (A+G) = पिरिमिडीन (T+C)।'] : ['A = T (2 H-bonds), G ≡ C (3 H-bonds).', 'Purines = Pyrimidines.'],
        formulaOrRule: 'A% + G% = 50%',
        example: isHindi ? `A = 20% → T = 20%, G = 30%, C = 30%।` : `A = 20% → G = 30%.`,
        examTip: isHindi ? 'शॉर्टकट: G% = 50% − A%।' : 'Shortcut: G% = 50% − A%.',
      };
    }
    if (kind === 1) {
      const a11 = 1 + (seq % 7);
      const a12 = 1 + (Math.floor(seq / 3) % 6);
      const a21 = 1 + (Math.floor(seq / 5) % 5);
      const a22 = 2 + (seq % 8);
      const det = a11 * a22 - a12 * a21;
      const { options, correctIndex } = makeNumericOptions(det, [2 * a12 * a21, 2, -2, 4, -4]);
      return {
        id, classBand: band, subject: isHindi ? 'गणित' : 'Mathematics', chapter: isHindi ? 'सारणिक (Determinants)' : 'Determinants',
        question: isHindi
          ? `2×2 आव्यूह [[${a11}, ${a12}], [${a21}, ${a22}]] के सारणिक का मान क्या है?`
          : `Evaluate the 2×2 determinant | [[${a11}, ${a12}], [${a21}, ${a22}]] |:`,
        options, correctIndex,
        explanation: `(${a11}×${a22}) − (${a12}×${a21}) = ${a11 * a22} − ${a12 * a21} = ${det}.`,
        paribhasha: isHindi ? 'सारणिक प्रत्येक वर्ग आव्यूह से जुड़ा एक विशिष्ट संख्यात्मक मान होता है।' : 'A determinant assigns a scalar value to every square matrix.',
        keyPoints: isHindi ? ['|A| = 0 होने पर आव्यूह Singular होता है।', '|A| ≠ 0 होने पर A⁻¹ संभव है।'] : ['|A| = 0 → Singular matrix.', '|A| ≠ 0 → Inverse exists.'],
        formulaOrRule: '|[[a,b],[c,d]]| = ad − bc',
        example: isHindi ? `|[[3,1],[2,4]]| = 12 − 2 = 10।` : `|[[3,1],[2,4]]| = 10.`,
        examTip: isHindi ? 'हमेशा मुख्य विकर्ण (ad) में से (bc) घटाएँ।' : 'Always compute ad − bc, never ad + bc.',
      };
    }
    if (kind === 2) {
      const m = 2 + (seq % 8);
      const v = 2 + (Math.floor(seq / 4) % 9);
      const ke = Math.round(0.5 * m * v * v);
      const { options, correctIndex } = makeNumericOptions(ke, [m * v, -m, 10, -10, 4], ' J');
      return {
        id, classBand: band, subject: isHindi ? 'भौतिक विज्ञान' : 'Physics', chapter: isHindi ? 'कार्य, ऊर्जा एवं शक्ति' : 'Work, Energy & Power',
        question: isHindi
          ? `द्रव्यमान ${m} kg और वेग ${v} m/s वाली वस्तु की गतिज ऊर्जा (KE) कितनी होगी?`
          : `Calculate the kinetic energy of a ${m} kg object moving at ${v} m/s:`,
        options, correctIndex,
        explanation: `KE = ½mv² = 0.5 × ${m} × ${v}² = ${ke} J.`,
        paribhasha: isHindi ? 'किसी वस्तु में उसकी गति के कारण निहित ऊर्जा को गतिज ऊर्जा कहते हैं।' : 'Kinetic energy is the energy possessed by a body due to its motion.',
        keyPoints: isHindi ? ['SI मात्रक: जूल (J)।', 'वेग दोगुना करने पर KE चार गुना हो जाती है।'] : ['SI unit: Joule (J).', 'Doubling speed quadruples KE.'],
        formulaOrRule: 'KE = ½ m v²',
        example: isHindi ? `m = 2kg, v = 3m/s → KE = 9 J।` : `m = 2kg, v = 3m/s → KE = 9 J.`,
        examTip: isHindi ? 'संवेग p और KE का संबंध: KE = p² / 2m।' : 'Link to momentum: KE = p² / 2m.',
      };
    }
    if (kind === 3) {
      const [art, enTxt, hiTxt] = CONSTITUTION_ARTICLES[seq % CONSTITUTION_ARTICLES.length];
      const pool = CONSTITUTION_ARTICLES.map((a) => (isHindi ? a[2] : a[1]));
      const { options, correctIndex } = pickDistractors(isHindi ? hiTxt : enTxt, pool, seq * 29);
      return {
        id, classBand: band, subject: isHindi ? 'राजनीति विज्ञान' : 'Polity', chapter: isHindi ? 'संविधान के अनुच्छेद' : 'Constitutional Articles',
        question: isHindi ? `भारतीय संविधान का ${art} किससे संबंधित है?` : `${art} of the Indian Constitution deals with:`,
        options, correctIndex,
        explanation: isHindi ? `${art}: ${hiTxt}।` : `${art}: ${enTxt}.`,
        paribhasha: isHindi ? 'अनुच्छेद भारतीय संविधान में नागरिकों के अधिकार, कर्तव्य और शासन व्यवस्था की परिभाषा देते हैं।' : 'Articles define constitutional rights, duties, powers, and federal governance in India.',
        keyPoints: isHindi ? ['मौलिक अधिकार: अनुच्छेद 12–35।', 'संविधान लागू: 26 जनवरी 1950।'] : ['Fundamental Rights: Art 12–35.', 'Enforced: 26 Jan 1950.'],
        example: isHindi ? `अनुच्छेद 32 → संवैधानिक उपचार।` : `Art 21 → Right to Life.`,
        examTip: isHindi ? 'Art 14, 17, 21, 32, 123, 280, 324, 368 ज़रूर याद करें।' : 'Focus heavily on Art 14, 17, 21, 32, 123, 280, 324, 368.',
      };
    }
    const n = 2 + (seq % 10);
    const c = 1 + (Math.floor(seq / 5) % 8);
    const ansText = `${c * n}x^${n - 1}`;
    const dists = [`${c}x^${n - 1}`, `${c * n}x^${n}`, `${n}x^${n + 1}`, `${c * (n - 1)}x^${n - 1}`];
    const { options, correctIndex } = pickDistractors(ansText, [ansText, ...dists], seq * 11);
    return {
      id, classBand: band, subject: isHindi ? 'गणित' : 'Mathematics', chapter: isHindi ? 'अवकलन (Derivatives)' : 'Differentiation',
      question: isHindi ? `d/dx (${c}x^${n}) का मान क्या होगा?` : `Find d/dx (${c}x^${n}):`,
      options, correctIndex,
      explanation: `Using power rule d/dx(xⁿ) = n·xⁿ⁻¹, result = ${ansText}.`,
      paribhasha: isHindi ? 'अवकलन किसी फलन के तात्कालिक परिवर्तन की दर बताता है।' : 'Differentiation measures the instantaneous rate of change of a function.',
      keyPoints: isHindi ? ['d/dx(xⁿ) = n xⁿ⁻¹।', 'अचर (constant) का अवकलन 0 होता है।'] : ['d/dx(xⁿ) = n xⁿ⁻¹.', 'Derivative of a constant is 0.'],
      formulaOrRule: 'd/dx (c·xⁿ) = c·n·xⁿ⁻¹',
      example: isHindi ? `d/dx(3x⁴) = 12x³।` : `d/dx(3x⁴) = 12x³.`,
      examTip: isHindi ? 'घात को आगे लाकर 1 घटाएँ।' : 'Bring power down and subtract 1.',
    };
  }

  // ---------- GENERAL SCIENCE & GENERAL KNOWLEDGE ----------
  const gkKind = seq % 4;
  if (gkKind === 0) {
    const [date, enDay, hiDay] = IMPORTANT_DAYS_TABLE[seq % IMPORTANT_DAYS_TABLE.length];
    const pool = IMPORTANT_DAYS_TABLE.map((d) => (isHindi ? d[2] : d[1]));
    const { options, correctIndex } = pickDistractors(isHindi ? hiDay : enDay, pool, seq * 37);
    return {
      id, classBand: 'gs_gk', subject: isHindi ? 'सामान्य ज्ञान' : 'General Knowledge', chapter: isHindi ? 'प्रमुख दिवस' : 'Important Days',
      question: isHindi ? `${date} को कौन-सा प्रमुख दिवस मनाया जाता है?` : `Which important day is celebrated on ${date}?`,
      options, correctIndex,
      explanation: isHindi ? `${date} को ${hiDay} (${enDay}) मनाया जाता है।` : `${date} is observed as ${enDay}.`,
      paribhasha: isHindi ? 'राष्ट्रीय और अंतरराष्ट्रीय दिवस विशेष ऐतिहासिक या वैज्ञानिक महत्व को दर्शाते हैं।' : 'National and international days commemorate historic milestones and raise public awareness.',
      keyPoints: isHindi ? ['23 अगस्त: राष्ट्रीय अंतरिक्ष दिवस।', '28 फरवरी: राष्ट्रीय विज्ञान दिवस।'] : ['23 Aug: National Space Day.', '28 Feb: National Science Day.'],
      example: isHindi ? `5 सितंबर → शिक्षक दिवस।` : `5 June → World Environment Day.`,
      examTip: isHindi ? 'तिथियाँ हमेशा महीने के साथ क्रम से याद करें।' : 'Revise important days month-by-month.',
    };
  }
  if (gkKind === 1) {
    const [enInv, scientist, hiInv] = INVENTIONS_TABLE[seq % INVENTIONS_TABLE.length];
    const pool = INVENTIONS_TABLE.map((x) => x[1]);
    const { options, correctIndex } = pickDistractors(scientist, pool, seq * 41);
    return {
      id, classBand: 'gs_gk', subject: isHindi ? 'सामान्य विज्ञान' : 'General Science', chapter: isHindi ? 'खोज एवं आविष्कार' : 'Inventions & Discoveries',
      question: isHindi ? `${hiInv} (${enInv}) की खोज/आविष्कार किसने किया था?` : `Who discovered/invented ${enInv}?`,
      options, correctIndex,
      explanation: isHindi ? `${hiInv} के आविष्कारक/खोजकर्ता ${scientist} थे।` : `${enInv} is credited to ${scientist}.`,
      paribhasha: isHindi ? 'वैज्ञानिक खोजों और आविष्कारों ने मानव जीवन, चिकित्सा और तकनीक को बदला है।' : 'Landmark scientific discoveries shaped modern medicine, physics, and technology.',
      keyPoints: isHindi ? ['पेनिसिलिन → अलेक्जेंडर फ्लेमिंग।', 'रमन प्रभाव → सी.वी. रमन।'] : ['Penicillin → Fleming.', 'Raman Effect → C. V. Raman.'],
      example: isHindi ? `टेलीफ़ोन → ग्राहम बेल।` : `Radio → Guglielmo Marconi.`,
      examTip: isHindi ? 'भारतीय वैज्ञानिकों (सी.वी. रमन, आर्यभट्ट, बोस) पर विशेष ध्यान दें।' : 'Revise Indian Nobel scientists & ancient scholars.',
    };
  }
  if (gkKind === 2) {
    const [enQty, unit, hiQty] = SI_UNITS_TABLE[seq % SI_UNITS_TABLE.length];
    const pool = SI_UNITS_TABLE.map((u) => u[1]);
    const { options, correctIndex } = pickDistractors(unit, pool, seq * 43);
    return {
      id, classBand: 'gs_gk', subject: isHindi ? 'सामान्य विज्ञान' : 'General Science', chapter: 'SI Units',
      question: isHindi ? `${hiQty} (${enQty}) का मानक SI मात्रक क्या है?` : `What is the SI unit of ${enQty}?`,
      options, correctIndex,
      explanation: isHindi ? `${hiQty} का SI मात्रक ${unit} है।` : `SI unit of ${enQty} is ${unit}.`,
      paribhasha: isHindi ? 'SI प्रणाली भौतिक राशियों को मापने का अंतरराष्ट्रीय मानक है।' : 'SI units provide global consistency in science and engineering.',
      keyPoints: isHindi ? ['बल → N, शक्ति → W, ऊर्जा → J।'] : ['Force → N, Power → W, Energy → J.'],
      example: isHindi ? `आवृत्ति → हर्ट्ज़ (Hz)।` : `Frequency → Hertz (Hz).`,
      examTip: isHindi ? 'मात्रक और मापक यंत्र अक्सर जोड़े में पूछे जाते हैं।' : 'Pair SI units with measuring instruments when revising.',
    };
  }
  const [enSt, enCap, hiSt, hiCap] = INDIA_STATES_CAPITALS[seq % INDIA_STATES_CAPITALS.length];
  const pool = INDIA_STATES_CAPITALS.map((r) => (isHindi ? r[3] : r[1]));
  const { options, correctIndex } = pickDistractors(isHindi ? hiCap : enCap, pool, seq * 47);
  return {
    id, classBand: 'gs_gk', subject: isHindi ? 'सामान्य ज्ञान' : 'India GK', chapter: isHindi ? 'राज्य व राजधानियाँ' : 'States & Capitals',
    question: isHindi ? `${hiSt} की राजधानी कौन-सी है?` : `Which city is the capital of ${enSt}?`,
    options, correctIndex,
    explanation: isHindi ? `${hiSt} की राजधानी ${hiCap} है।` : `The capital of ${enSt} is ${enCap}.`,
    paribhasha: isHindi ? 'भारत एक संघीय गणराज्य है जिसमें 28 राज्य और 8 केंद्र शासित प्रदेश हैं।' : 'India is a federal union of 28 states and 8 union territories.',
    keyPoints: isHindi ? ['क्षेत्रफल में सबसे बड़ा: राजस्थान।', 'जनसंख्या में सबसे बड़ा: उत्तर प्रदेश।'] : ['Largest by area: Rajasthan.', 'Largest by population: Uttar Pradesh.'],
    example: isHindi ? `असम → दिसपुर।` : `Assam → Dispur.`,
    examTip: isHindi ? 'सभी 28 राज्यों की राजधानियाँ व स्थापना वर्ष याद करें।' : 'Revise all 28 states and 8 UTs regularly.',
  };
}

export function getMegaOfflineBatch(params: {
  classBand: NcertClassBand | 'gs_gk';
  language?: string;
  count?: number;
  seenQuestions?: string[];
  allowFullBank?: boolean;
  subjectKey?: string;
}): {
  items: MegaOfflineQuestion[];
  totalAvailable: number;
  unlockedCap: number;
  isLockedPreview: boolean;
} {
  const {
    classBand,
    language = 'Hindi',
    count = 10,
    seenQuestions = [],
    allowFullBank = false,
    subjectKey,
  } = params;
  const isHindi = /hindi|hinglish|hi/i.test(language);
  const seenLower = new Set(seenQuestions.map((q) => q.trim().toLowerCase()));
  const totalAvailable = MEGA_BANK_CAPACITY_PER_CLASS[classBand];
  const unlockedCap = allowFullBank ? totalAvailable : Math.min(FREE_STARTER_CAP_PER_CLASS, totalAvailable);
  const canonicalSubject = canonicalizeSubjectKey(subjectKey);
  const hasSubjectFilter = Boolean(canonicalSubject && canonicalSubject !== 'all');
  const matchesSubject = (itemSubject: string): boolean => {
    if (!hasSubjectFilter) return true;
    return doesSubjectMatch(itemSubject, canonicalSubject, classBand === 'gs_gk' ? '10' : classBand);
  };

  // 1. Seed curated static NCERT / Historical CA items first (highest textbook polish)
  const curated: MegaOfflineQuestion[] =
    classBand === 'gs_gk'
      ? HISTORICAL_CURRENT_AFFAIRS_BANK.filter((it) => allowFullBank || !it.premiumOnly).map((it) => {
          const opts = isHindi ? it.optionsHi : it.options;
          const tagged = opts.map((text, idx) => ({ text, isCorrect: idx === it.correctIndex }));
          for (let i = tagged.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
          }
          return {
            id: it.id,
            classBand: 'gs_gk',
            subject: isHindi ? it.subjectHi : it.subject,
            chapter: `${it.year}`,
            question: isHindi ? it.questionHi : it.question,
            options: tagged.map((t) => t.text),
            correctIndex: Math.max(0, tagged.findIndex((t) => t.isCorrect)),
            explanation: isHindi ? it.explanationHi : it.explanation,
            paribhasha: isHindi ? it.paribhashaHi : it.paribhasha,
            keyPoints: isHindi ? it.keyPointsHi : it.keyPoints,
            example: it.source,
            examTip: it.examUtility,
          };
        })
      : NCERT_CLASS_1_12_BANK.filter(
          (it) => it.classBand === classBand && (!hasSubjectFilter || matchesSubject(it.subject) || matchesSubject(it.subjectHi))
        ).map((it) => {
          const opts = isHindi ? it.optionsHi : it.options;
          const tagged = opts.map((text, idx) => ({ text, isCorrect: idx === it.correctIndex }));
          for (let i = tagged.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
          }
          return {
            id: it.id,
            classBand,
            subject: isHindi ? it.subjectHi : it.subject,
            chapter: isHindi ? it.chapterHi : it.chapter,
            question: isHindi ? it.questionHi : it.question,
            options: tagged.map((t) => t.text),
            correctIndex: Math.max(0, tagged.findIndex((t) => t.isCorrect)),
            explanation: isHindi ? it.explanationHi : it.explanation,
            paribhasha: isHindi ? it.paribhashaHi : it.paribhasha,
            keyPoints: isHindi ? it.keyPointsHi : it.keyPoints,
            formulaOrRule: it.formulaOrRule,
            example: isHindi ? it.exampleHi : it.example,
            examTip: isHindi ? it.examTipHi : it.examTip,
          };
        });

  const out: MegaOfflineQuestion[] = [];
  const addedLower = new Set<string>();

  for (const item of curated) {
    if (!matchesSubject(item.subject)) continue;
    const k = item.question.trim().toLowerCase();
    if (!seenLower.has(k) && !addedLower.has(k)) {
      out.push(item);
      addedLower.add(k);
    }
    if (out.length >= count) break;
  }

  // 2. Top up cleanly with verified smart offline generator up to unlockedCap (strictly respecting subjectKey!)
  let attempts = 0;
  const maxAttempts = hasSubjectFilter ? count * 40 + 200 : count * 8 + 40;
  const startSeq = Math.floor(Math.random() * Math.max(10, unlockedCap - 50));
  while (out.length < count && attempts < maxAttempts) {
    const seq = (startSeq + attempts * (hasSubjectFilter ? 1 : 7)) % unlockedCap;
    const cand = buildDynamicQuestion(classBand, seq, isHindi);
    if (matchesSubject(cand.subject)) {
      const k = cand.question.trim().toLowerCase();
      if (!seenLower.has(k) && !addedLower.has(k)) {
        out.push(cand);
        addedLower.add(k);
      }
    }
    attempts++;
  }

  // 3. Final safety fallback ONLY matching subject if seen items were exhausted
  if (out.length < count) {
    for (let i = 0; i < (hasSubjectFilter ? count * 20 : count) && out.length < count; i++) {
      const cand = buildDynamicQuestion(classBand, (startSeq + i * (hasSubjectFilter ? 1 : 13)) % unlockedCap, isHindi);
      if (!matchesSubject(cand.subject)) continue;
      const k = cand.question.trim().toLowerCase();
      if (!addedLower.has(k)) {
        out.push(cand);
        addedLower.add(k);
      }
    }
  }

  return {
    items: out.slice(0, count),
    totalAvailable,
    unlockedCap,
    isLockedPreview: !allowFullBank,
  };
}

export function getTotalOfflineBankCount(): number {
  return Object.values(MEGA_BANK_CAPACITY_PER_CLASS).reduce((sum, n) => sum + n, 0);
}
