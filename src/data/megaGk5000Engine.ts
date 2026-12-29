import {
  GK_CATEGORIES,
  PRIME_MINISTERS_OF_INDIA,
  PRESIDENTS_OF_INDIA,
  STATES_LEADERS_DATABASE,
  VERIFIED_GK_QUESTIONS,
  type VerifiedGkQuestion,
} from './indianLeadersDb';
import { INDIA_STATES_AND_UTS } from './indiaStatesDistricts';
import { HISTORICAL_CURRENT_AFFAIRS_BANK } from './historicalCurrentAffairsBank';
import { CA_2026_MCQS } from './ca2026PdfBank';

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildUniqueOptions(
  correct: string,
  pool: string[],
  seedKey: string
): { options: [string, string, string, string]; correctIndex: 0 | 1 | 2 | 3 } {
  const normCorrect = correct.trim().toLowerCase();
  const seen = new Set<string>([normCorrect]);
  const distractors: string[] = [];
  const rng = makeRng(hashStr(seedKey));

  const candidates = pool.slice();
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  for (const c of candidates) {
    const clean = c.trim();
    const norm = clean.toLowerCase();
    if (!clean || seen.has(norm)) continue;
    seen.add(norm);
    distractors.push(clean);
    if (distractors.length === 3) break;
  }

  // Fallback unique fillers if a very small pool is passed
  let fill = 1;
  while (distractors.length < 3) {
    const f = `None of the above (${fill++})`;
    if (!seen.has(f.toLowerCase())) {
      seen.add(f.toLowerCase());
      distractors.push(f);
    }
  }

  const arr: [string, string, string, string] = [correct, distractors[0], distractors[1], distractors[2]];
  // Deterministic Fisher-Yates shuffle so A/B/C/D are evenly distributed
  let targetIdx = 0;
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    if (i === targetIdx) targetIdx = j;
    else if (j === targetIdx) targetIdx = i;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return { options: arr, correctIndex: targetIdx as 0 | 1 | 2 | 3 };
}

function makeQ(params: {
  id: string;
  categoryId: string;
  subject: string;
  difficulty: VerifiedGkQuestion['difficulty'];
  question: string;
  correct: string;
  pool: string[];
  explanation: string;
  examUtility: string;
  relatedFacts?: string[];
}): VerifiedGkQuestion {
  const { options, correctIndex } = buildUniqueOptions(params.correct, params.pool, params.id);
  return {
    id: params.id,
    categoryId: params.categoryId,
    subject: params.subject,
    difficulty: params.difficulty,
    question: params.question,
    options,
    correctIndex,
    explanation: params.explanation,
    examUtility: params.examUtility,
    relatedFacts: params.relatedFacts || [],
  };
}

// =========================================================================
// FACT-VERIFIED BILINGUAL REFERENCE TABLES (ZERO GUESSWORK)
// =========================================================================

// [Country, Hindi, Capital, Currency, Continent]
const WORLD_COUNTRIES: Array<[string, string, string, string, string]> = [
  ['India', 'भारत', 'New Delhi', 'Indian Rupee (INR)', 'Asia'],
  ['Japan', 'जापान', 'Tokyo', 'Japanese Yen (JPY)', 'Asia'],
  ['France', 'फ्रांस', 'Paris', 'Euro (EUR)', 'Europe'],
  ['Germany', 'जर्मनी', 'Berlin', 'Euro (EUR)', 'Europe'],
  ['United Kingdom', 'यूनाइटेड किंगडम', 'London', 'Pound Sterling (GBP)', 'Europe'],
  ['United States', 'संयुक्त राज्य अमेरिका', 'Washington, D.C.', 'US Dollar (USD)', 'North America'],
  ['China', 'चीन', 'Beijing', 'Renminbi / Yuan (CNY)', 'Asia'],
  ['Russia', 'रूस', 'Moscow', 'Russian Ruble (RUB)', 'Europe / Asia'],
  ['Australia', 'ऑस्ट्रेलिया', 'Canberra', 'Australian Dollar (AUD)', 'Oceania'],
  ['Canada', 'कनाडा', 'Ottawa', 'Canadian Dollar (CAD)', 'North America'],
  ['Brazil', 'ब्राज़ील', 'Brasilia', 'Brazilian Real (BRL)', 'South America'],
  ['South Africa', 'दक्षिण अफ्रीका', 'Pretoria / Cape Town / Bloemfontein', 'South African Rand (ZAR)', 'Africa'],
  ['Egypt', 'मिस्र', 'Cairo', 'Egyptian Pound (EGP)', 'Africa'],
  ['Italy', 'इटली', 'Rome', 'Euro (EUR)', 'Europe'],
  ['Spain', 'स्पेन', 'Madrid', 'Euro (EUR)', 'Europe'],
  ['Nepal', 'नेपाल', 'Kathmandu', 'Nepalese Rupee (NPR)', 'Asia'],
  ['Bhutan', 'भूटान', 'Thimphu', 'Ngultrum (BTN)', 'Asia'],
  ['Bangladesh', 'बांग्लादेश', 'Dhaka', 'Bangladeshi Taka (BDT)', 'Asia'],
  ['Sri Lanka', 'श्रीलंका', 'Sri Jayawardenepura Kotte / Colombo', 'Sri Lankan Rupee (LKR)', 'Asia'],
  ['Pakistan', 'पाकिस्तान', 'Islamabad', 'Pakistani Rupee (PKR)', 'Asia'],
  ['Afghanistan', 'अफ़ग़ानिस्तान', 'Kabul', 'Afghan Afghani (AFN)', 'Asia'],
  ['Myanmar', 'म्यांमार', 'Naypyidaw', 'Myanmar Kyat (MMK)', 'Asia'],
  ['Maldives', 'मालदीव', 'Male', 'Maldivian Rufiyaa (MVR)', 'Asia'],
  ['Thailand', 'थाईलैंड', 'Bangkok', 'Thai Baht (THB)', 'Asia'],
  ['Vietnam', 'वियतनाम', 'Hanoi', 'Vietnamese Dong (VND)', 'Asia'],
  ['Indonesia', 'इंडोनेशिया', 'Jakarta', 'Indonesian Rupiah (IDR)', 'Asia'],
  ['Malaysia', 'मलेशिया', 'Kuala Lumpur', 'Malaysian Ringgit (MYR)', 'Asia'],
  ['Singapore', 'सिंगापुर', 'Singapore', 'Singapore Dollar (SGD)', 'Asia'],
  ['Philippines', 'फिलीपींस', 'Manila', 'Philippine Peso (PHP)', 'Asia'],
  ['South Korea', 'दक्षिण कोरिया', 'Seoul', 'South Korean Won (KRW)', 'Asia'],
  ['Saudi Arabia', 'सऊदी अरब', 'Riyadh', 'Saudi Riyal (SAR)', 'Asia'],
  ['United Arab Emirates', 'संयुक्त अरब अमीरात', 'Abu Dhabi', 'UAE Dirham (AED)', 'Asia'],
  ['Iran', 'ईरान', 'Tehran', 'Iranian Rial (IRR)', 'Asia'],
  ['Iraq', 'इराक', 'Baghdad', 'Iraqi Dinar (IQD)', 'Asia'],
  ['Israel', 'इज़राइल', 'Jerusalem', 'Israeli New Shekel (ILS)', 'Asia'],
  ['Turkey', 'तुर्की', 'Ankara', 'Turkish Lira (TRY)', 'Asia / Europe'],
  ['Switzerland', 'स्विट्ज़रलैंड', 'Bern', 'Swiss Franc (CHF)', 'Europe'],
  ['Sweden', 'स्वीडन', 'Stockholm', 'Swedish Krona (SEK)', 'Europe'],
  ['Norway', 'नॉर्वे', 'Oslo', 'Norwegian Krone (NOK)', 'Europe'],
  ['Denmark', 'डेनमार्क', 'Copenhagen', 'Danish Krone (DKK)', 'Europe'],
  ['Finland', 'फ़िनलैंड', 'Helsinki', 'Euro (EUR)', 'Europe'],
  ['Netherlands', 'नीदरलैंड', 'Amsterdam', 'Euro (EUR)', 'Europe'],
  ['Belgium', 'बेल्जियम', 'Brussels', 'Euro (EUR)', 'Europe'],
  ['Austria', 'ऑस्ट्रिया', 'Vienna', 'Euro (EUR)', 'Europe'],
  ['Poland', 'पोलैंड', 'Warsaw', 'Polish Zloty (PLN)', 'Europe'],
  ['Portugal', 'पुर्तगाल', 'Lisbon', 'Euro (EUR)', 'Europe'],
  ['Greece', 'ग्रीस', 'Athens', 'Euro (EUR)', 'Europe'],
  ['Ukraine', 'यूक्रेन', 'Kyiv', 'Ukrainian Hryvnia (UAH)', 'Europe'],
  ['New Zealand', 'न्यूज़ीलैंड', 'Wellington', 'New Zealand Dollar (NZD)', 'Oceania'],
  ['Mexico', 'मेक्सिको', 'Mexico City', 'Mexican Peso (MXN)', 'North America'],
  ['Argentina', 'अर्जेंटीना', 'Buenos Aires', 'Argentine Peso (ARS)', 'South America'],
  ['Chile', 'चिली', 'Santiago', 'Chilean Peso (CLP)', 'South America'],
  ['Peru', 'पेरू', 'Lima', 'Peruvian Sol (PEN)', 'South America'],
  ['Colombia', 'कोलंबिया', 'Bogota', 'Colombian Peso (COP)', 'South America'],
  ['Kenya', 'केन्या', 'Nairobi', 'Kenyan Shilling (KES)', 'Africa'],
  ['Nigeria', 'नाइजीरिया', 'Abuja', 'Nigerian Naira (NGN)', 'Africa'],
  ['Ethiopia', 'इथियोपिया', 'Addis Ababa', 'Ethiopian Birr (ETB)', 'Africa'],
  ['Morocco', 'मोरक्को', 'Rabat', 'Moroccan Dirham (MAD)', 'Africa'],
  ['Ghana', 'घाना', 'Accra', 'Ghanaian Cedi (GHS)', 'Africa'],
  ['Tanzania', 'तंजानिया', 'Dodoma', 'Tanzanian Shilling (TZS)', 'Africa'],
  ['Kazakhstan', 'कज़ाकिस्तान', 'Astana', 'Kazakhstani Tenge (KZT)', 'Asia'],
  ['Uzbekistan', 'उज़्बेकिस्तान', 'Tashkent', 'Uzbekistani Som (UZS)', 'Asia'],
  ['Mongolia', 'मंगोलिया', 'Ulaanbaatar', 'Mongolian Tugrik (MNT)', 'Asia'],
  ['Cambodia', 'कंबोडिया', 'Phnom Penh', 'Cambodian Riel (KHR)', 'Asia'],
  ['Qatar', 'क़तर', 'Doha', 'Qatari Riyal (QAR)', 'Asia'],
  ['Oman', 'ओमान', 'Muscat', 'Omani Rial (OMR)', 'Asia'],
  ['Kuwait', 'कुवैत', 'Kuwait City', 'Kuwaiti Dinar (KWD)', 'Asia'],
  ['Jordan', 'जॉर्डन', 'Amman', 'Jordanian Dinar (JOD)', 'Asia'],
  ['Ireland', 'आयरलैंड', 'Dublin', 'Euro (EUR)', 'Europe'],
  ['Hungary', 'हंगरी', 'Budapest', 'Hungarian Forint (HUF)', 'Europe'],
  ['Czech Republic', 'चेक गणराज्य', 'Prague', 'Czech Koruna (CZK)', 'Europe'],
  ['Romania', 'रोमानिया', 'Bucharest', 'Romanian Leu (RON)', 'Europe'],
  ['Bulgaria', 'बुल्गारिया', 'Sofia', 'Bulgarian Lev (BGN)', 'Europe'],
  ['Cuba', 'क्यूबा', 'Havana', 'Cuban Peso (CUP)', 'North America'],
  ['Jamaica', 'जमैका', 'Kingston', 'Jamaican Dollar (JMD)', 'North America'],
  ['Panama', 'पनामा', 'Panama City', 'Balboa / USD', 'North America'],
  ['Venezuela', 'वेनेज़ुएला', 'Caracas', 'Venezuelan Bolivar (VES)', 'South America'],
  ['Uruguay', 'उरुग्वे', 'Montevideo', 'Uruguayan Peso (UYU)', 'South America'],
  ['Fiji', 'फ़िजी', 'Suva', 'Fijian Dollar (FJD)', 'Oceania'],
  ['Mauritius', 'मॉरीशस', 'Port Louis', 'Mauritian Rupee (MUR)', 'Africa'],
];

// [Article/Schedule/Amendment, TitleEN, TitleHI, CategoryNote]
const POLITY_ITEMS: Array<[string, string, string, string]> = [
  ['Article 1', 'India, that is Bharat, shall be a Union of States', 'भारत राज्यों का संघ है', 'Part I - Union & Territory'],
  ['Article 12', 'Definition of State for Fundamental Rights', 'मौलिक अधिकारों के लिए राज्य की परिभाषा', 'Part III - Fundamental Rights'],
  ['Article 14', 'Equality before Law & Equal Protection of Laws', 'विधि के समक्ष समता', 'Right to Equality'],
  ['Article 15', 'Prohibition of Discrimination on religion, race, caste, sex', 'धर्म, जाति, लिंग आदि के आधार पर भेदभाव निषेध', 'Right to Equality'],
  ['Article 16', 'Equality of Opportunity in Public Employment', 'लोक नियोजन में अवसर की समानता', 'Right to Equality'],
  ['Article 17', 'Abolition of Untouchability', 'अस्पृश्यता (छुआछूत) का अंत', 'Right to Equality'],
  ['Article 18', 'Abolition of Titles', 'उपाधियों का अंत', 'Right to Equality'],
  ['Article 19', 'Freedom of Speech, Expression, Assembly & Movement', 'वाक् एवं अभिव्यक्ति की स्वतंत्रता', 'Right to Freedom'],
  ['Article 20', 'Protection against Conviction for Offences', 'दोषसिद्धि के संबंध में संरक्षण', 'Right to Freedom'],
  ['Article 21', 'Protection of Life and Personal Liberty', 'प्राण और दैहिक स्वतंत्रता का संरक्षण', 'Right to Freedom'],
  ['Article 21A', 'Right to Free and Compulsory Education (6-14 years)', '6-14 वर्ष के बच्चों को निःशुल्क शिक्षा का अधिकार', '86th Amendment 2002'],
  ['Article 23', 'Prohibition of Human Trafficking and Forced Labour', 'मानव दुर्व्यापार और बलात् श्रम का निषेध', 'Against Exploitation'],
  ['Article 24', 'Prohibition of Child Labour in Factories (below 14)', 'कारखानों में बाल श्रम पर प्रतिबंध', 'Against Exploitation'],
  ['Article 25', 'Freedom of Conscience and Religion', 'धार्मिक स्वतंत्रता का अधिकार', 'Right to Religion'],
  ['Article 32', 'Right to Constitutional Remedies (Heart & Soul - Ambedkar)', 'संवैधानिक उपचारों का अधिकार (संविधान की आत्मा)', 'Writs by Supreme Court'],
  ['Article 40', 'Organisation of Village Panchayats', 'ग्राम पंचायतों का गठन', 'DPSP - Gandhian Principle'],
  ['Article 44', 'Uniform Civil Code for the Citizens', 'समान नागरिक संहिता (UCC)', 'DPSP - Part IV'],
  ['Article 45', 'Early Childhood Care and Education below age 6', '6 वर्ष से कम बच्चों की देखभाल व शिक्षा', 'DPSP'],
  ['Article 50', 'Separation of Judiciary from Executive', 'कार्यपालिका से न्यायपालिका का पृथक्करण', 'DPSP'],
  ['Article 51', 'Promotion of International Peace and Security', 'अंतरराष्ट्रीय शांति एवं सुरक्षा की अभिवृद्धि', 'DPSP'],
  ['Article 51A', 'Fundamental Duties of Citizens (11 duties)', 'मौलिक कर्तव्य (11 कर्तव्य)', 'Part IV-A, 42nd Amendment'],
  ['Article 52', 'There shall be a President of India', 'भारत का एक राष्ट्रपति होगा', 'Union Executive'],
  ['Article 61', 'Procedure for Impeachment of the President', 'राष्ट्रपति पर महाभियोग की प्रक्रिया', 'Union Executive'],
  ['Article 63', 'There shall be a Vice President of India', 'भारत का उपराष्ट्रपति', 'Union Executive'],
  ['Article 72', 'Pardoning Power of the President', 'राष्ट्रपति की क्षमादान शक्ति', 'Union Executive'],
  ['Article 74', 'Council of Ministers to aid and advise President', 'राष्ट्रपति को सलाह हेतु मंत्रिपरिषद', 'Union Executive'],
  ['Article 76', 'Attorney General of India', 'भारत के महान्यायवादी', 'Highest Law Officer'],
  ['Article 79', 'Constitution of Parliament (President + RS + LS)', 'संसद का गठन', 'Union Legislature'],
  ['Article 80', 'Composition of Rajya Sabha (Council of States)', 'राज्यसभा की संरचना', 'Upper House'],
  ['Article 81', 'Composition of Lok Sabha (House of the People)', 'लोकसभा की संरचना', 'Lower House'],
  ['Article 108', 'Joint Sitting of both Houses of Parliament', 'संसद के दोनों सदनों की संयुक्त बैठक', 'Chaired by LS Speaker'],
  ['Article 110', 'Definition of Money Bill', 'धन विधेयक की परिभाषा', 'Money Bill'],
  ['Article 112', 'Annual Financial Statement (Union Budget)', 'वार्षिक वित्तीय विवरण (केंद्रीय बजट)', 'Parliament Finance'],
  ['Article 123', 'Power of President to promulgate Ordinances', 'राष्ट्रपति की अध्यादेश जारी करने की शक्ति', 'Legislative Power'],
  ['Article 124', 'Establishment and Constitution of Supreme Court', 'सर्वोच्च न्यायालय की स्थापना एवं गठन', 'Judiciary'],
  ['Article 143', 'Advisory Jurisdiction of Supreme Court', 'सुप्रीम कोर्ट की परामर्शदात्री अधिकारिता', 'Judiciary'],
  ['Article 148', 'Comptroller and Auditor General (CAG) of India', 'भारत के नियंत्रक एवं महालेखा परीक्षक (CAG)', 'Constitutional Body'],
  ['Article 153', 'Governors of States', 'राज्यों के राज्यपाल', 'State Executive'],
  ['Article 161', 'Pardoning Power of Governor', 'राज्यपाल की क्षमादान शक्ति', 'State Executive'],
  ['Article 165', 'Advocate General for the State', 'राज्य के महाधिवक्ता', 'State Executive'],
  ['Article 213', 'Power of Governor to promulgate Ordinances', 'राज्यपाल की अध्यादेश शक्ति', 'State Legislature'],
  ['Article 226', 'Power of High Courts to issue Writs', 'उच्च न्यायालयों की रिट जारी करने की शक्ति', 'High Court'],
  ['Article 243', 'Panchayati Raj System provisions', 'पंचायती राज व्यवस्था', '73rd Amendment 1992'],
  ['Article 279A', 'Goods and Services Tax (GST) Council', 'वस्तु एवं सेवा कर (GST) परिषद', '101st Amendment 2016'],
  ['Article 280', 'Finance Commission of India', 'भारत का वित्त आयोग', 'Constitutional Body'],
  ['Article 300A', 'Right to Property (Legal Right)', 'संपत्ति का अधिकार (विधिक अधिकार)', '44th Amendment 1978'],
  ['Article 312', 'All-India Services (IAS, IPS, IFoS)', 'अखिल भारतीय सेवाएं', 'Services'],
  ['Article 315', 'Public Service Commissions (UPSC & SPSC)', 'लोक सेवा आयोग (UPSC / SPSC)', 'Constitutional Body'],
  ['Article 324', 'Election Commission of India', 'भारत का निर्वाचन आयोग', 'Constitutional Body'],
  ['Article 352', 'Proclamation of National Emergency', 'राष्ट्रीय आपातकाल', 'Emergency Provisions'],
  ['Article 356', 'President Rule in States', 'राज्यों में राष्ट्रपति शासन', 'Emergency Provisions'],
  ['Article 360', 'Financial Emergency', 'वित्तीय आपातकाल', 'Emergency Provisions'],
  ['Article 368', 'Power of Parliament to Amend the Constitution', 'संविधान संशोधन की शक्ति', 'Part XX'],
  ['Schedule 7', 'Union, State and Concurrent Lists', 'संघ, राज्य एवं समवर्ती सूचियां', 'Schedules'],
  ['Schedule 8', '22 Recognized Official Languages of India', 'भारत की 22 मान्यता प्राप्त भाषाएं', 'Schedules'],
  ['Schedule 10', 'Anti-Defection Law (52nd Amendment)', 'दल-बदल विरोधी कानून', 'Schedules'],
  ['Schedule 11', 'Panchayati Raj (29 subjects)', 'पंचायती राज (29 विषय)', '73rd Amendment'],
  ['Schedule 12', 'Municipalities (18 subjects)', 'नगरपालिकाएं (18 विषय)', '74th Amendment'],
  ['42nd Amendment (1976)', 'Added Socialist, Secular, Integrity & Fundamental Duties', 'समाजवादी, पंथनिरपेक्ष, अखंडता व मौलिक कर्तव्य जोड़े गए', 'Mini Constitution'],
  ['44th Amendment (1978)', 'Removed Right to Property from Fundamental Rights', 'संपत्ति का अधिकार मौलिक अधिकार से हटाया गया', 'Constitutional Amendment'],
  ['61st Amendment (1988)', 'Lowered Voting Age from 21 to 18 years', 'मतदान की आयु 21 से घटाकर 18 वर्ष की गई', 'Constitutional Amendment'],
  ['73rd Amendment (1992)', 'Constitutional status to Panchayati Raj', 'पंचायती राज को संवैधानिक दर्जा', 'Local Government'],
  ['86th Amendment (2002)', 'Added Article 21A Right to Education', 'अनुच्छेद 21A शिक्षा का अधिकार जोड़ा गया', 'Education'],
  ['101st Amendment (2016)', 'Introduced Goods and Services Tax (GST)', 'GST लागू किया गया', 'Tax Reform'],
  ['103rd Amendment (2019)', '10% Reservation for EWS', 'EWS के लिए 10% आरक्षण', 'Reservation'],
  ['106th Amendment (2023)', 'Nari Shakti Vandan Adhiniyam (33% Women Reservation)', 'नारी शक्ति वंदन अधिनियम (महिला आरक्षण)', 'Parliament/Assemblies'],
];

// [Event, HindiEvent, Year, Leader/KeyFact]
const HISTORY_EVENTS: Array<[string, string, string, string]> = [
  ['First Battle of Panipat', 'पानीपत का प्रथम युद्ध', '1526', 'Babur defeated Ibrahim Lodi and founded Mughal Empire'],
  ['Second Battle of Panipat', 'पानीपत का द्वितीय युद्ध', '1556', 'Akbar (Bairam Khan) defeated Hemu'],
  ['Third Battle of Panipat', 'पानीपत का तृतीय युद्ध', '1761', 'Ahmad Shah Abdali defeated Marathas'],
  ['Battle of Haldighati', 'हल्दीघाटी का युद्ध', '1576', 'Maharana Pratap fought Akbar forces'],
  ['Battle of Plassey', 'प्लासी का युद्ध', '1757', 'Robert Clive defeated Siraj-ud-Daulah'],
  ['Battle of Buxar', 'बक्सर का युद्ध', '1764', 'East India Company defeated combined forces of Mir Qasim, Shuja-ud-Daula & Shah Alam II'],
  ['Permanent Settlement (Bengal)', 'स्थायी बंदोबस्त (बंगाल)', '1793', 'Introduced by Lord Cornwallis'],
  ['Abolition of Sati Practice', 'सती प्रथा का उन्मूलन', '1829', 'Lord William Bentinck supported by Raja Ram Mohan Roy'],
  ['First Indian Railway Line', 'भारत की प्रथम रेल सेवा', '1853', 'Bombay to Thane (34 km)'],
  ['First War of Independence (Revolt)', '1857 की क्रांति', '1857', 'Mangal Pandey, Rani Lakshmibai, Nana Saheb, Tatya Tope'],
  ['Establishment of Brahmo Samaj', 'ब्रह्म समाज की स्थापना', '1828', 'Founded by Raja Ram Mohan Roy in Calcutta'],
  ['Establishment of Arya Samaj', 'आर्य समाज की स्थापना', '1875', 'Founded by Swami Dayananda Saraswati in Bombay'],
  ['Foundation of Indian National Congress', 'भारतीय राष्ट्रीय कांग्रेस की स्थापना', '1885', 'Founded by A.O. Hume in Bombay; 1st President W.C. Bonnerjee'],
  ['Partition of Bengal', 'बंगाल विभाजन', '1905', 'Announced by Lord Curzon; Swadeshi Movement started'],
  ['Formation of Muslim League', 'मुस्लिम लीग की स्थापना', '1906', 'Founded in Dhaka'],
  ['Surat Split of Congress', 'सूरत विभाजन', '1907', 'Moderates and Extremists split'],
  ['Capital shifted Calcutta to Delhi', 'राजधानी कलकत्ता से दिल्ली स्थानांतरित', '1911', 'Announced at Delhi Durbar'],
  ['Ghadar Party Founded', 'गदर पार्टी की स्थापना', '1913', 'Founded by Lala Hardayal in San Francisco'],
  ['Mahatma Gandhi returned from South Africa', 'महात्मा गांधी का दक्षिण अफ्रीका से आगमन', '1915', '9 January (Pravasi Bharatiya Divas)'],
  ['Lucknow Pact', 'लखनऊ समझौता', '1916', 'Agreement between Congress and Muslim League'],
  ['Champaran Satyagraha', 'चंपारण सत्याग्रह', '1917', 'Gandhi first Satyagraha in India (Indigo farmers, Bihar)'],
  ['Kheda Satyagraha', 'खेड़ा सत्याग्रह', '1918', 'Peasant movement in Gujarat'],
  ['Jallianwala Bagh Massacre', 'जलियाँवाला बाग हत्याकांड', '1919', '13 April 1919 in Amritsar'],
  ['Rowlatt Act', 'रॉलेट एक्ट (काला कानून)', '1919', 'Allowed detention without trial'],
  ['Non-Cooperation Movement', 'असहयोग आंदोलन', '1920', 'Launched by Mahatma Gandhi'],
  ['Chauri Chaura Incident', 'चौरी-चौरा कांड', '1922', 'Gorakhpur; led to suspension of Non-Cooperation'],
  ['Swaraj Party Formed', 'स्वराज पार्टी की स्थापना', '1923', 'C.R. Das and Motilal Nehru'],
  ['Kakori Train Action', 'काकोरी ट्रेन एक्शन', '1925', 'Ram Prasad Bismil, Ashfaqulla Khan & HRA'],
  ['Simon Commission Arrived in India', 'साइमन कमीशन भारत आगमन', '1928', 'All-British commission opposed across India'],
  ['Lahore Session (Purna Swaraj)', 'लाहौर अधिवेशन (पूर्ण स्वराज)', '1929', 'Chaired by Jawaharlal Nehru'],
  ['Dandi March / Salt Satyagraha', 'दांडी मार्च / नमक सत्याग्रह', '1930', '12 March to 6 April 1930 (Sabarmati to Dandi)'],
  ['Gandhi-Irwin Pact', 'गांधी-इरविन समझौता', '1931', 'Signed before Second Round Table Conference'],
  ['Poona Pact', 'पूना समझौता', '1932', 'Between Mahatma Gandhi and Dr. B.R. Ambedkar'],
  ['Government of India Act', 'भारत शासन अधिनियम', '1935', 'Basis of federal structure of Constitution'],
  ['Forward Bloc Founded', 'फॉरवर्ड ब्लॉक की स्थापना', '1939', 'Founded by Subhas Chandra Bose'],
  ['Quit India Movement', 'भारत छोड़ो आंदोलन', '1942', '8 August 1942; slogan Do or Die'],
  ['Azad Hind Fauj Reorganized', 'आज़ाद हिंद फ़ौज का पुनर्गठन', '1943', 'Led by Netaji Subhas Chandra Bose in Singapore'],
  ['Cabinet Mission Plan', 'कैबिनेट मिशन योजना', '1946', 'Led to formation of Constituent Assembly'],
  ['Independence of India', 'भारत की स्वतंत्रता', '1947', '15 August 1947'],
  ['Constitution Adopted', 'संविधान अंगीकृत किया गया', '1949', '26 November 1949 (Constitution Day)'],
  ['India became Republic', 'भारत गणतंत्र बना', '1950', '26 January 1950'],
  ['Battle of Kalinga', 'कलिंग युद्ध', '261 BCE', 'Emperor Ashoka adopted Buddhism after Kalinga'],
  ['Establishment of Nalanda University', 'नालंदा विश्वविद्यालय की स्थापना', '5th Century CE', 'Founded by Kumaragupta I (Gupta Dynasty)'],
  ['Founding of Maurya Empire', 'मौर्य साम्राज्य की स्थापना', '322 BCE', 'Chandragupta Maurya guided by Chanakya'],
  ['First Battle of Tarain', 'तराइन का प्रथम युद्ध', '1191', 'Prithviraj Chauhan defeated Muhammad Ghori'],
  ['Second Battle of Tarain', 'तराइन का द्वितीय युद्ध', '1192', 'Muhammad Ghori defeated Prithviraj Chauhan'],
  ['Battle of Khanwa', 'खानवा का युद्ध', '1527', 'Babur defeated Rana Sanga'],
  ['Establishment of Din-i-Ilahi', 'दीन-ए-इलाही की स्थापना', '1582', 'Started by Mughal Emperor Akbar'],
  ['Coronation of Chhatrapati Shivaji Maharaj', 'छत्रपति शिवाजी महाराज का राज्याभिषेक', '1674', 'At Raigad Fort'],
  ['Establishment of Khalsa Panth', 'खालसा पंथ की स्थापना', '1699', 'Guru Gobind Singh Ji at Anandpur Sahib'],
];

// [Item, HindiItem, Location/Origin, Type]
const GEOGRAPHY_ITEMS: Array<[string, string, string, string]> = [
  ['Ganga River', 'गंगा नदी', 'Gangotri Glacier (Uttarakhand)', 'River Origin'],
  ['Yamuna River', 'यमुना नदी', 'Yamunotri Glacier (Uttarakhand)', 'River Origin'],
  ['Brahmaputra River', 'ब्रह्मपुत्र नदी', 'Chemayungdung Glacier (Tibet)', 'River Origin'],
  ['Narmada River', 'नर्मदा नदी', 'Amarkantak Plateau (Madhya Pradesh)', 'River Origin'],
  ['Godavari River', 'गोदावरी नदी', 'Trimbakeshwar (Nashik, Maharashtra)', 'River Origin'],
  ['Krishna River', 'कृष्णा नदी', 'Mahabaleshwar (Maharashtra)', 'River Origin'],
  ['Kaveri River', 'कावेरी नदी', 'Talakaveri (Brahmagiri Hills, Karnataka)', 'River Origin'],
  ['Mahanadi River', 'महानदी', 'Sihawa Hills (Chhattisgarh)', 'River Origin'],
  ['Tapi River', 'तापी नदी', 'Multai (Satpura Range, MP)', 'River Origin'],
  ['Indus River', 'सिंधु नदी', 'Bokhar Chu / Mansarovar (Tibet)', 'River Origin'],
  ['Jim Corbett National Park', 'जिम कॉर्बेट राष्ट्रीय उद्यान', 'Uttarakhand', 'National Park'],
  ['Kaziranga National Park', 'काजीरंगा राष्ट्रीय उद्यान', 'Assam', 'National Park'],
  ['Gir National Park', 'गिर राष्ट्रीय उद्यान', 'Gujarat', 'National Park'],
  ['Sundarbans National Park', 'सुंदरबन राष्ट्रीय उद्यान', 'West Bengal', 'National Park'],
  ['Ranthambore National Park', 'रणथंभौर राष्ट्रीय उद्यान', 'Rajasthan', 'National Park'],
  ['Kanha National Park', 'कान्हा राष्ट्रीय उद्यान', 'Madhya Pradesh', 'National Park'],
  ['Bandipur National Park', 'बांदीपुर राष्ट्रीय उद्यान', 'Karnataka', 'National Park'],
  ['Periyar National Park', 'पेरियार राष्ट्रीय उद्यान', 'Kerala', 'National Park'],
  ['Hemis National Park', 'हेमिस राष्ट्रीय उद्यान', 'Ladakh', 'National Park'],
  ['Dachigam National Park', 'दाचीगाम राष्ट्रीय उद्यान', 'Jammu & Kashmir', 'National Park'],
  ['Keoladeo National Park', 'केवलादेव राष्ट्रीय उद्यान', 'Rajasthan', 'National Park'],
  ['Manas National Park', 'मानस राष्ट्रीय उद्यान', 'Assam', 'National Park'],
  ['Similipal National Park', 'सिमलीपाल राष्ट्रीय उद्यान', 'Odisha', 'National Park'],
  ['Namdapha National Park', 'नामदफा राष्ट्रीय उद्यान', 'Arunachal Pradesh', 'National Park'],
  ['Keibul Lamjao National Park', 'केइबुल लामजाओ राष्ट्रीय उद्यान', 'Manipur', 'National Park'],
  ['Dudhwa National Park', 'दुधवा राष्ट्रीय उद्यान', 'Uttar Pradesh', 'National Park'],
  ['Valmiki National Park', 'वाल्मीकि राष्ट्रीय उद्यान', 'Bihar', 'National Park'],
  ['Silent Valley National Park', 'साइलेंट वैली राष्ट्रीय उद्यान', 'Kerala', 'National Park'],
  ['Kuno National Park', 'कूनो राष्ट्रीय उद्यान', 'Madhya Pradesh', 'National Park'],
  ['Bhakra Nangal Dam', 'भाखड़ा नांगल बांध', 'Sutlej River (HP/Punjab)', 'Dam'],
  ['Hirakud Dam', 'हीराकुंड बांध', 'Mahanadi River (Odisha)', 'Dam'],
  ['Tehri Dam', 'टिहरी बांध', 'Bhagirathi River (Uttarakhand)', 'Dam'],
  ['Sardar Sarovar Dam', 'सरदार सरोवर बांध', 'Narmada River (Gujarat)', 'Dam'],
  ['Nagarjuna Sagar Dam', 'नागार्जुन सागर बांध', 'Krishna River (Telangana/AP)', 'Dam'],
  ['Zojila Pass', 'ज़ोजिला दर्रा', 'Ladakh / J&K', 'Mountain Pass'],
  ['Nathu La Pass', 'नाथूला दर्रा', 'Sikkim', 'Mountain Pass'],
  ['Rohtang Pass', 'रोहतांग दर्रा', 'Himachal Pradesh', 'Mountain Pass'],
  ['Shipki La Pass', 'शिपकी ला दर्रा', 'Himachal Pradesh', 'Mountain Pass'],
  ['Lipulekh Pass', 'लिपुलेख दर्रा', 'Uttarakhand', 'Mountain Pass'],
  ['Bomdila Pass', 'बोमडिला दर्रा', 'Arunachal Pradesh', 'Mountain Pass'],
  ['Palakkad Gap', 'पालघाट दर्रा', 'Kerala / Tamil Nadu', 'Mountain Pass'],
  ['Chilika Lake', 'चिल्का झील', 'Odisha', 'Saltwater Lagoon'],
  ['Wular Lake', 'वुलर झील', 'Jammu & Kashmir', 'Freshwater Lake'],
  ['Loktak Lake', 'लोकतक झील', 'Manipur', 'Floating Lake'],
  ['Sambhar Lake', 'सांभर झील', 'Rajasthan', 'Inland Salt Lake'],
  ['Pulicat Lake', 'पुलिकट झील', 'Andhra Pradesh / Tamil Nadu', 'Brackish Lagoon'],
  ['Vembanad Lake', 'वेम्बनाड झील', 'Kerala', 'Longest Lake in India'],
  ['Mount Everest', 'माउंट एवरेस्ट', 'Nepal / Tibet (8,848.86 m)', 'Highest Peak'],
  ['Kanchenjunga', 'कंचनजंगा', 'Sikkim (8,586 m)', 'Highest Peak in India'],
  ['Anamudi', 'अनामुडी', 'Kerala (2,695 m)', 'Highest Peak South India'],
  ['Sahara Desert', 'सहारा मरुस्थल', 'North Africa', 'Largest Hot Desert'],
  ['Thar Desert', 'थार मरुस्थल', 'Rajasthan (India)', 'Desert'],
  ['Gobi Desert', 'गोबी मरुस्थल', 'Mongolia / China', 'Cold Desert'],
];

// Science fact tables
const SI_UNITS: Array<[string, string, string]> = [
  ['Force (बल)', 'Newton (N)', 'F = m × a'],
  ['Energy / Work (ऊर्जा / कार्य)', 'Joule (J)', 'W = F × d'],
  ['Power (शक्ति)', 'Watt (W)', 'P = W / t'],
  ['Pressure (दाब)', 'Pascal (Pa)', 'P = F / A'],
  ['Electric Current (विद्युत धारा)', 'Ampere (A)', 'I = Q / t'],
  ['Potential Difference (विभवांतर)', 'Volt (V)', 'V = I × R'],
  ['Resistance (प्रतिरोध)', 'Ohm (Ω)', 'R = V / I'],
  ['Electric Charge (विद्युत आवेश)', 'Coulomb (C)', 'Q = I × t'],
  ['Frequency (आवृत्ति)', 'Hertz (Hz)', 'f = 1 / T'],
  ['Magnetic Flux (चुंबकीय फ्लक्स)', 'Weber (Wb)', 'Φ = B × A'],
  ['Magnetic Field (चुंबकीय क्षेत्र)', 'Tesla (T)', 'B = F / (qv)'],
  ['Inductance (प्रेरकत्व)', 'Henry (H)', 'L = Φ / I'],
  ['Capacitance (धारिता)', 'Farad (F)', 'C = Q / V'],
  ['Temperature (तापमान)', 'Kelvin (K)', 'SI base unit'],
  ['Luminous Intensity (ज्योति तीव्रता)', 'Candela (cd)', 'SI base unit'],
  ['Amount of Substance (पदार्थ की मात्रा)', 'Mole (mol)', 'SI base unit'],
  ['Length (लंबाई)', 'Meter (m)', 'SI base unit'],
  ['Mass (द्रव्यमान)', 'Kilogram (kg)', 'SI base unit'],
  ['Time (समय)', 'Second (s)', 'SI base unit'],
  ['Power of Lens (लेंस की क्षमता)', 'Dioptre (D)', 'P = 1 / f(m)'],
  ['Sound Level (ध्वनि तीव्रता स्तर)', 'Decibel (dB)', 'Logarithmic scale'],
  ['Radioactivity (रेडियोधर्मिता)', 'Becquerel (Bq)', '1 decay/sec'],
];

const ELEMENTS: Array<[string, string, string, string]> = [
  ['Hydrogen', 'हाइड्रोजन', 'H', '1'],
  ['Helium', 'हीलियम', 'He', '2'],
  ['Lithium', 'लिथियम', 'Li', '3'],
  ['Carbon', 'कार्बन', 'C', '6'],
  ['Nitrogen', 'नाइट्रोजन', 'N', '7'],
  ['Oxygen', 'ऑक्सीजन', 'O', '8'],
  ['Fluorine', 'फ़्लोरीन', 'F', '9'],
  ['Neon', 'निऑन', 'Ne', '10'],
  ['Sodium', 'सोडियम', 'Na', '11'],
  ['Magnesium', 'मैग्नीशियम', 'Mg', '12'],
  ['Aluminium', 'एल्युमिनियम', 'Al', '13'],
  ['Silicon', 'सिलिकॉन', 'Si', '14'],
  ['Phosphorus', 'फ़ॉस्फ़ोरस', 'P', '15'],
  ['Sulphur', 'सल्फर', 'S', '16'],
  ['Chlorine', 'क्लोरीन', 'Cl', '17'],
  ['Argon', 'आर्गन', 'Ar', '18'],
  ['Potassium', 'पोटैशियम', 'K', '19'],
  ['Calcium', 'कैल्शियम', 'Ca', '20'],
  ['Iron', 'लोहा (आयरन)', 'Fe', '26'],
  ['Copper', 'तांबा (कॉपर)', 'Cu', '29'],
  ['Zinc', 'जस्ता (ज़िंक)', 'Zn', '30'],
  ['Silver', 'चांदी (सिल्वर)', 'Ag', '47'],
  ['Tin', 'टिन', 'Sn', '50'],
  ['Iodine', 'आयोडीन', 'I', '53'],
  ['Gold', 'सोना (गोल्ड)', 'Au', '79'],
  ['Mercury', 'पारा (मरकरी)', 'Hg', '80'],
  ['Lead', 'सीसा (लेड)', 'Pb', '82'],
  ['Uranium', 'यूरेनियम', 'U', '92'],
];

const VITAMINS: Array<[string, string, string]> = [
  ['Vitamin A', 'Retinol', 'Night Blindness (रतौंधी)'],
  ['Vitamin B1', 'Thiamine', 'Beriberi (बेरी-बेरी)'],
  ['Vitamin B2', 'Riboflavin', 'Cracked lips / Ariboflavinosis'],
  ['Vitamin B3', 'Niacin', 'Pellagra (पेलाग्रा)'],
  ['Vitamin B6', 'Pyridoxine', 'Anaemia / Nerve irritation'],
  ['Vitamin B9', 'Folic Acid', 'Megaloblastic Anaemia'],
  ['Vitamin B12', 'Cyanocobalamin', 'Pernicious Anaemia'],
  ['Vitamin C', 'Ascorbic Acid', 'Scurvy (स्कर्वी)'],
  ['Vitamin D', 'Calciferol', 'Rickets (सूखा रोग)'],
  ['Vitamin E', 'Tocopherol', 'Weak fertility / Muscle weakness'],
  ['Vitamin K', 'Phylloquinone', 'Impaired Blood Clotting (रक्त का थक्का न जमना)'],
];

const INVENTIONS: Array<[string, string]> = [
  ['Telephone', 'Alexander Graham Bell'],
  ['Electric Light Bulb', 'Thomas Alva Edison'],
  ['Penicillin (First Antibiotic)', 'Alexander Fleming'],
  ['Polio Vaccine (Injectable)', 'Jonas Salk'],
  ['Smallpox Vaccine', 'Edward Jenner'],
  ['Theory of Relativity', 'Albert Einstein'],
  ['Laws of Motion & Gravity', 'Isaac Newton'],
  ['Radioactivity', 'Henri Becquerel'],
  ['Radium & Polonium', 'Marie Curie'],
  ['Periodic Table', 'Dmitri Mendeleev'],
  ['Electron', 'J.J. Thomson'],
  ['Proton / Nuclear Model', 'Ernest Rutherford'],
  ['Neutron', 'James Chadwick'],
  ['X-Rays', 'Wilhelm Roentgen'],
  ['Steam Engine (Improved)', 'James Watt'],
  ['Aeroplane', 'Wright Brothers'],
  ['Radio', 'Guglielmo Marconi'],
  ['Television', 'John Logie Baird'],
  ['World Wide Web (WWW)', 'Tim Berners-Lee'],
  ['Raman Effect', 'C.V. Raman'],
  ['Crescograph', 'Jagadish Chandra Bose'],
  ['Dynamite', 'Alfred Nobel'],
  ['Printing Press', 'Johannes Gutenberg'],
  ['Blood Groups (ABO)', 'Karl Landsteiner'],
  ['Cell (in cork)', 'Robert Hooke'],
];

const CHEMICAL_FORMULAS: Array<[string, string]> = [
  ['Baking Soda (खाने का सोडा)', 'NaHCO3'],
  ['Washing Soda (धोने का सोडा)', 'Na2CO3·10H2O'],
  ['Bleaching Powder (विरंजक चूर्ण)', 'CaOCl2'],
  ['Plaster of Paris (POP)', 'CaSO4·½H2O'],
  ['Gypsum (जिप्सम)', 'CaSO4·2H2O'],
  ['Common Salt (साधारण नमक)', 'NaCl'],
  ['Quick Lime (बिना बुझा चूना)', 'CaO'],
  ['Slaked Lime (बुझा चूना)', 'Ca(OH)2'],
  ['Marble / Chalk (संगमरमर)', 'CaCO3'],
  ['Heavy Water (भारी जल)', 'D2O'],
  ['Dry Ice (शुष्क बर्फ)', 'Solid CO2'],
  ['Laughing Gas (हंसाने वाली गैस)', 'N2O'],
  ['Methane / Marsh Gas', 'CH4'],
  ['Sulphuric Acid (गंधक अम्ल)', 'H2SO4'],
  ['Hydrochloric Acid', 'HCl'],
  ['Ammonia (अमोनिया)', 'NH3'],
  ['Glucose (ग्लूकोज़)', 'C6H12O6'],
  ['Ozone (ओज़ोन)', 'O3'],
];

// [DayNameEN, DayNameHI, Date]
const IMPORTANT_DAYS: Array<[string, string, string]> = [
  ['Pravasi Bharatiya Divas', 'प्रवासी भारतीय दिवस', '9 January'],
  ['World Hindi Day', 'विश्व हिंदी दिवस', '10 January'],
  ['National Youth Day (Swami Vivekananda)', 'राष्ट्रीय युवा दिवस', '12 January'],
  ['Indian Army Day', 'भारतीय थल सेना दिवस', '15 January'],
  ['National Girl Child Day', 'राष्ट्रीय बालिका दिवस', '24 January'],
  ['National Voters Day', 'राष्ट्रीय मतदाता दिवस', '25 January'],
  ['Republic Day of India', 'गणतंत्र दिवस', '26 January'],
  ['Martyrs Day (Shaheed Divas)', 'शहीद दिवस', '30 January'],
  ['World Wetlands Day', 'विश्व आर्द्रभूमि दिवस', '2 February'],
  ['World Cancer Day', 'विश्व कैंसर दिवस', '4 February'],
  ['National Science Day (Raman Effect)', 'राष्ट्रीय विज्ञान दिवस', '28 February'],
  ['World Wildlife Day', 'विश्व वन्यजीव दिवस', '3 March'],
  ['International Women Day', 'अंतरराष्ट्रीय महिला दिवस', '8 March'],
  ['World Consumer Rights Day', 'विश्व उपभोक्ता अधिकार दिवस', '15 March'],
  ['World Forestry Day', 'विश्व वानिकी दिवस', '21 March'],
  ['World Water Day', 'विश्व जल दिवस', '22 March'],
  ['World Meteorological Day', 'विश्व मौसम विज्ञान दिवस', '23 March'],
  ['World TB Day', 'विश्व क्षय रोग (TB) दिवस', '24 March'],
  ['World Health Day', 'विश्व स्वास्थ्य दिवस', '7 April'],
  ['Ambedkar Jayanti', 'डॉ. भीमराव आंबेडकर जयंती', '14 April'],
  ['World Heritage Day', 'विश्व विरासत दिवस', '18 April'],
  ['National Civil Services Day', 'राष्ट्रीय सिविल सेवा दिवस', '21 April'],
  ['Earth Day', 'पृथ्वी दिवस', '22 April'],
  ['National Panchayati Raj Day', 'राष्ट्रीय पंचायती राज दिवस', '24 April'],
  ['World Malaria Day', 'विश्व मलेरिया दिवस', '25 April'],
  ['International Labour Day', 'अंतरराष्ट्रीय श्रमिक दिवस', '1 May'],
  ['World Press Freedom Day', 'विश्व प्रेस स्वतंत्रता दिवस', '3 May'],
  ['National Technology Day (Pokhran-II)', 'राष्ट्रीय प्रौद्योगिकी दिवस', '11 May'],
  ['International Day of Biodiversity', 'अंतरराष्ट्रीय जैव विविधता दिवस', '22 May'],
  ['World No Tobacco Day', 'विश्व तंबाकू निषेध दिवस', '31 May'],
  ['World Environment Day', 'विश्व पर्यावरण दिवस', '5 June'],
  ['World Oceans Day', 'विश्व महासागर दिवस', '8 June'],
  ['World Blood Donor Day', 'विश्व रक्तदाता दिवस', '14 June'],
  ['International Yoga Day', 'अंतरराष्ट्रीय योग दिवस', '21 June'],
  ['National Statistics Day', 'राष्ट्रीय सांख्यिकी दिवस', '29 June'],
  ['National Doctors Day', 'राष्ट्रीय चिकित्सक दिवस', '1 July'],
  ['World Population Day', 'विश्व जनसंख्या दिवस', '11 July'],
  ['Kargil Vijay Diwas', 'कारगिल विजय दिवस', '26 July'],
  ['International Tiger Day', 'अंतरराष्ट्रीय बाघ दिवस', '29 July'],
  ['Quit India Movement Day', 'भारत छोड़ो दिवस', '8 August'],
  ['International Youth Day', 'अंतरराष्ट्रीय युवा दिवस', '12 August'],
  ['Independence Day of India', 'स्वतंत्रता दिवस', '15 August'],
  ['National Space Day (Chandrayaan-3)', 'राष्ट्रीय अंतरिक्ष दिवस', '23 August'],
  ['National Sports Day (Major Dhyan Chand)', 'राष्ट्रीय खेल दिवस', '29 August'],
  ['Teachers Day (Dr. S. Radhakrishnan)', 'शिक्षक दिवस', '5 September'],
  ['International Literacy Day', 'अंतरराष्ट्रीय साक्षरता दिवस', '8 September'],
  ['Hindi Diwas (National)', 'राष्ट्रीय हिंदी दिवस', '14 September'],
  ['Engineers Day (M. Visvesvaraya)', 'अभियंता दिवस', '15 September'],
  ['World Ozone Day', 'विश्व ओज़ोन दिवस', '16 September'],
  ['International Day of Peace', 'अंतरराष्ट्रीय शांति दिवस', '21 September'],
  ['World Tourism Day', 'विश्व पर्यटन दिवस', '27 September'],
  ['Gandhi Jayanti / Non-Violence Day', 'गांधी जयंती / अहिंसा दिवस', '2 October'],
  ['Indian Air Force Day', 'भारतीय वायु सेना दिवस', '8 October'],
  ['World Food Day', 'विश्व खाद्य दिवस', '16 October'],
  ['United Nations Day', 'संयुक्त राष्ट्र दिवस', '24 October'],
  ['National Unity Day (Sardar Patel)', 'राष्ट्रीय एकता दिवस', '31 October'],
  ['National Education Day', 'राष्ट्रीय शिक्षा दिवस', '11 November'],
  ['Childrens Day (Bal Diwas)', 'बाल दिवस', '14 November'],
  ['Constitution Day (Samvidhan Divas)', 'संविधान दिवस', '26 November'],
  ['World AIDS Day', 'विश्व एड्स दिवस', '1 December'],
  ['Indian Navy Day', 'भारतीय नौसेना दिवस', '4 December'],
  ['World Soil Day', 'विश्व मृदा दिवस', '5 December'],
  ['Human Rights Day', 'मानवाधिकार दिवस', '10 December'],
  ['National Energy Conservation Day', 'राष्ट्रीय ऊर्जा संरक्षण दिवस', '14 December'],
  ['National Mathematics Day (Ramanujan)', 'राष्ट्रीय गणित दिवस', '22 December'],
  ['Kisan Diwas (Farmers Day)', 'किसान दिवस', '23 December'],
  ['National Consumer Rights Day', 'राष्ट्रीय उपभोक्ता दिवस', '24 December'],
  ['Good Governance Day (Atal Bihari Vajpayee)', 'सुशासन दिवस', '25 December'],
];

const SPORTS_TROPHIES: Array<[string, string]> = [
  ['Ranji Trophy', 'Cricket'],
  ['Deodhar Trophy', 'Cricket'],
  ['Irani Cup', 'Cricket'],
  ['Vijay Hazare Trophy', 'Cricket'],
  ['Duleep Trophy', 'Cricket'],
  ['C.K. Nayudu Trophy', 'Cricket'],
  ['Santosh Trophy', 'Football'],
  ['Durand Cup', 'Football'],
  ['Subroto Cup', 'Football'],
  ['FIFA World Cup', 'Football'],
  ['Aga Khan Cup', 'Hockey'],
  ['Sultan Azlan Shah Cup', 'Hockey'],
  ['Dhyan Chand Trophy', 'Hockey'],
  ['Beighton Cup', 'Hockey'],
  ['Thomas Cup', 'Badminton (Men)'],
  ['Uber Cup', 'Badminton (Women)'],
  ['All England Open', 'Badminton'],
  ['Davis Cup', 'Tennis (Men)'],
  ['Billie Jean King Cup', 'Tennis (Women)'],
  ['Wimbledon Championship', 'Tennis (Grass Court)'],
  ['Roland Garros (French Open)', 'Tennis (Clay Court)'],
  ['Ryder Cup', 'Golf'],
  ['Walker Cup', 'Golf'],
  ['Ezra Cup', 'Polo'],
  ['Nehru Trophy Boat Race', 'Boat Racing (Kerala)'],
  ['America Cup', 'Yachting'],
  ['Candidates Tournament', 'Chess'],
];

const SPORTS_STADIUMS: Array<[string, string, string]> = [
  ['Narendra Modi Stadium', 'Ahmedabad (Gujarat)', 'Cricket'],
  ['Eden Gardens', 'Kolkata (West Bengal)', 'Cricket'],
  ['Wankhede Stadium', 'Mumbai (Maharashtra)', 'Cricket'],
  ['M. Chinnaswamy Stadium', 'Bengaluru (Karnataka)', 'Cricket'],
  ['M.A. Chidambaram Stadium (Chepauk)', 'Chennai (Tamil Nadu)', 'Cricket'],
  ['Arun Jaitley Stadium', 'New Delhi', 'Cricket'],
  ['Rajiv Gandhi International Stadium', 'Hyderabad', 'Cricket'],
  ['Green Park Stadium', 'Kanpur (Uttar Pradesh)', 'Cricket'],
  ['Salt Lake Stadium (Vivekananda Yuba Bharati)', 'Kolkata', 'Football'],
  ['Kalinga Stadium', 'Bhubaneswar (Odisha)', 'Hockey / Athletics'],
  ['Birsa Munda Hockey Stadium', 'Rourkela (Odisha)', 'Hockey'],
  ['Major Dhyan Chand National Stadium', 'New Delhi', 'Hockey'],
  ['Sawai Mansingh Stadium', 'Jaipur (Rajasthan)', 'Cricket'],
  ['Lords Cricket Ground', 'London (UK)', 'Cricket'],
  ['Melbourne Cricket Ground (MCG)', 'Melbourne (Australia)', 'Cricket'],
];

const INDIAN_PLAYERS: Array<[string, string]> = [
  ['Neeraj Chopra', 'Javelin Throw'],
  ['PV Sindhu', 'Badminton'],
  ['Saina Nehwal', 'Badminton'],
  ['Lakshya Sen', 'Badminton'],
  ['Viswanathan Anand', 'Chess'],
  ['D. Gukesh', 'Chess'],
  ['R. Praggnanandhaa', 'Chess'],
  ['Koneru Humpy', 'Chess'],
  ['Mary Kom', 'Boxing'],
  ['Lovlina Borgohain', 'Boxing'],
  ['Nikhat Zareen', 'Boxing'],
  ['Mirabai Chanu', 'Weightlifting'],
  ['Manu Bhaker', 'Shooting'],
  ['Abhinav Bindra', 'Shooting'],
  ['Major Dhyan Chand', 'Hockey'],
  ['PR Sreejesh', 'Hockey'],
  ['Harmanpreet Singh', 'Hockey'],
  ['Sunil Chhetri', 'Football'],
  ['Baichung Bhutia', 'Football'],
  ['Milkha Singh', 'Athletics (400m)'],
  ['PT Usha', 'Athletics'],
  ['Deepika Kumari', 'Archery'],
  ['Sakshi Malik', 'Wrestling'],
  ['Aman Sehrawat', 'Wrestling'],
  ['Mithali Raj', 'Cricket'],
  ['Sachin Tendulkar', 'Cricket'],
  ['Kapil Dev', 'Cricket'],
  ['Virat Kohli', 'Cricket'],
  ['Rohit Sharma', 'Cricket'],
  ['Smriti Mandhana', 'Cricket'],
];

const AWARDS_LIST: Array<[string, string, string]> = [
  ['Bharat Ratna', 'Highest Civilian Award of India', '1954'],
  ['Padma Vibhushan', 'Second Highest Civilian Award of India', '1954'],
  ['Padma Bhushan', 'Third Highest Civilian Award of India', '1954'],
  ['Padma Shri', 'Fourth Highest Civilian Award of India', '1954'],
  ['Nobel Prize', 'International prize (Physics, Chem, Med, Lit, Peace, Econ)', '1901'],
  ['Param Vir Chakra', 'Highest Wartime Military Decoration of India', '1950'],
  ['Ashoka Chakra', 'Highest Peacetime Gallantry Award of India', '1952'],
  ['Major Dhyan Chand Khel Ratna', 'Highest Sporting Honour of India', '1991-92'],
  ['Arjuna Award', 'Outstanding Performance in Sports', '1961'],
  ['Dronacharya Award', 'Outstanding Sports Coaches', '1985'],
  ['Dadasaheb Phalke Award', 'Highest Award in Indian Cinema', '1969'],
  ['Jnanpith Award', 'Highest Literary Award in India', '1965'],
  ['Sahitya Akademi Award', 'Literary Excellence in 24 Languages', '1955'],
  ['Saraswati Samman', 'Outstanding Literary Work (KK Birla Foundation)', '1991'],
  ['Vyas Samman', 'Hindi Literature Excellence', '1991'],
  ['Shanti Swarup Bhatnagar Prize', 'Science & Technology Research in India', '1958'],
  ['Ramon Magsaysay Award', 'Asia Premier Prize (Public Service)', '1957'],
  ['Booker Prize', 'Best Original Novel Written in English', '1969'],
  ['Pulitzer Prize', 'Journalism, Literature & Music (USA)', '1917'],
  ['Oscar (Academy Awards)', 'Excellence in Cinema', '1929'],
  ['Grammy Award', 'Excellence in Music Industry', '1959'],
  ['Fields Medal', 'Highest Honour in Mathematics', '1936'],
  ['Abel Prize', 'International Mathematics Award (Norway)', '2003'],
  ['Pritzker Prize', 'Highest Honour in Architecture', '1979'],
  ['Indira Gandhi Peace Prize', 'Peace, Disarmament & Development', '1986'],
];

const INDIAN_NOBELS: Array<[string, string, string]> = [
  ['Rabindranath Tagore', 'Literature (Gitanjali)', '1913'],
  ['C.V. Raman', 'Physics (Raman Effect)', '1930'],
  ['Har Gobind Khorana', 'Physiology or Medicine (Genetic Code)', '1968'],
  ['Mother Teresa', 'Peace', '1979'],
  ['Subrahmanyan Chandrasekhar', 'Physics (Chandrasekhar Limit)', '1983'],
  ['Amartya Sen', 'Economic Sciences (Welfare Economics)', '1998'],
  ['Venkatraman Ramakrishnan', 'Chemistry (Ribosome Structure)', '2009'],
  ['Kailash Satyarthi', 'Peace (Child Rights)', '2014'],
  ['Abhijit Banerjee', 'Economic Sciences (Poverty Alleviation)', '2019'],
];

const BHARAT_RATNA_KEY: Array<[string, string]> = [
  ['C. Rajagopalachari', '1954 (First Recipient)'],
  ['Dr. S. Radhakrishnan', '1954'],
  ['Dr. C.V. Raman', '1954'],
  ['Dr. Bhagwan Das', '1955'],
  ['Jawaharlal Nehru', '1955'],
  ['Dr. Rajendra Prasad', '1962'],
  ['Lal Bahadur Shastri', '1966 (First Posthumous)'],
  ['Indira Gandhi', '1971 (First Woman PM)'],
  ['Mother Teresa', '1980'],
  ['Khan Abdul Ghaffar Khan', '1987 (First Non-Indian)'],
  ['Dr. B.R. Ambedkar', '1990'],
  ['Nelson Mandela', '1990'],
  ['Dr. A.P.J. Abdul Kalam', '1997'],
  ['M.S. Subbulakshmi', '1998 (First Musician)'],
  ['Lata Mangeshkar', '2001'],
  ['Sachin Tendulkar', '2014 (Youngest & First Sportsperson)'],
  ['Atal Bihari Vajpayee', '2015'],
  ['Pranab Mukherjee', '2019'],
  ['Karpoori Thakur', '2024'],
  ['Lal Krishna Advani', '2024'],
  ['Chaudhary Charan Singh', '2024'],
  ['P.V. Narasimha Rao', '2024'],
  ['Dr. M.S. Swaminathan', '2024'],
];

const GOVT_SCHEMES: Array<[string, string, string, string]> = [
  ['Pradhan Mantri Jan Dhan Yojana (PMJDY)', '2014', 'Ministry of Finance', 'Financial inclusion & zero-balance bank accounts'],
  ['Swachh Bharat Mission', '2014', 'Ministry of Jal Shakti / Housing', 'Open-defecation-free & clean India'],
  ['Make in India', '2014', 'Ministry of Commerce & Industry', 'Boost domestic manufacturing'],
  ['Beti Bachao Beti Padhao', '2015', 'Ministry of Women & Child Dev', 'Improve child sex ratio & girls education'],
  ['Digital India', '2015', 'MeitY', 'Digital infrastructure & e-governance'],
  ['Skill India Mission', '2015', 'Ministry of Skill Development', 'Vocational training for youth'],
  ['PM Mudra Yojana', '2015', 'Ministry of Finance', 'Micro-loans up to ₹10–20 lakh for small businesses'],
  ['Atal Pension Yojana', '2015', 'Ministry of Finance', 'Guaranteed pension for unorganized sector'],
  ['Smart Cities Mission', '2015', 'Ministry of Housing & Urban Affairs', 'Sustainable & smart urban cities'],
  ['AMRUT Mission', '2015', 'Ministry of Housing & Urban Affairs', 'Water supply & sewerage in cities'],
  ['Startup India', '2016', 'DPIIT / Commerce', 'Promote innovation & startup ecosystem'],
  ['PM Ujjwala Yojana', '2016', 'Ministry of Petroleum', 'Free LPG connections to BPL households'],
  ['PM Fasal Bima Yojana', '2016', 'Ministry of Agriculture', 'Crop insurance against natural calamities'],
  ['UDAN Scheme', '2016', 'Ministry of Civil Aviation', 'Affordable regional air connectivity'],
  ['Ayushman Bharat (PM-JAY)', '2018', 'Ministry of Health & Family Welfare', '₹5 lakh health insurance per family per year'],
  ['PM-KISAN Samman Nidhi', '2019', 'Ministry of Agriculture', '₹6,000 per year income support to farmers'],
  ['Jal Jeevan Mission', '2019', 'Ministry of Jal Shakti', 'Tap water connection to every rural home'],
  ['National Education Policy (NEP)', '2020', 'Ministry of Education', '5+3+3+4 school curriculum reform'],
  ['PM SVANidhi', '2020', 'Ministry of Housing & Urban Affairs', 'Micro-credit for street vendors'],
  ['Production Linked Incentive (PLI)', '2020', 'Various Ministries', 'Incentivize manufacturing output in India'],
  ['Gati Shakti Master Plan', '2021', 'DPIIT / Commerce', 'Integrated multi-modal infrastructure'],
  ['Agnipath Scheme', '2022', 'Ministry of Defence', '4-year recruitment of Agniveers in Armed Forces'],
  ['PM SHRI Schools', '2022', 'Ministry of Education', 'Exemplar schools aligned with NEP 2020'],
  ['PM Vishwakarma Yojana', '2023', 'Ministry of MSME', 'Support to traditional artisans & craftspeople'],
  ['PM Surya Ghar Muft Bijli Yojana', '2024', 'Ministry of New & Renewable Energy', 'Rooftop solar subsidy for 1 crore homes'],
  ['PM-POSHAN (Mid-Day Meal)', '2021 (rebranded)', 'Ministry of Education', 'Hot cooked nutritious meal for school children'],
  ['MGNREGA', '2006', 'Ministry of Rural Development', '100 days guaranteed rural wage employment'],
  ['Right to Education (RTE) Act', '2009', 'Ministry of Education', 'Free & compulsory education ages 6-14'],
];

const SUMMITS_ORGS: Array<[string, string, string, string]> = [
  ['United Nations (UN)', 'New York (USA)', '1945', 'Global peace, security & cooperation'],
  ['WHO (World Health Organization)', 'Geneva (Switzerland)', '1948', 'Global public health'],
  ['UNESCO', 'Paris (France)', '1945', 'Education, science, culture & heritage'],
  ['UNICEF', 'New York (USA)', '1946', 'Children rights & welfare'],
  ['IMF (International Monetary Fund)', 'Washington, D.C. (USA)', '1944', 'Global monetary cooperation'],
  ['World Bank', 'Washington, D.C. (USA)', '1944', 'Development loans & poverty reduction'],
  ['WTO (World Trade Organization)', 'Geneva (Switzerland)', '1995', 'Global trade rules'],
  ['ILO (International Labour Org)', 'Geneva (Switzerland)', '1919', 'Global labour standards'],
  ['FAO (Food & Agriculture Org)', 'Rome (Italy)', '1945', 'Defeating global hunger'],
  ['IAEA (Atomic Energy Agency)', 'Vienna (Austria)', '1957', 'Peaceful use of nuclear energy'],
  ['ICJ (International Court of Justice)', 'The Hague (Netherlands)', '1945', 'Judicial organ of UN'],
  ['SAARC', 'Kathmandu (Nepal)', '1985', 'South Asian regional cooperation'],
  ['ASEAN', 'Jakarta (Indonesia)', '1967', 'Southeast Asian nations bloc'],
  ['NATO', 'Brussels (Belgium)', '1949', 'North Atlantic military alliance'],
  ['European Union (EU)', 'Brussels (Belgium)', '1993', 'European political & economic union'],
  ['BRICS', 'Shanghai (NDB HQ)', '2009', 'Brazil, Russia, India, China, South Africa + expanded members'],
  ['SCO (Shanghai Cooperation Org)', 'Beijing (China)', '2001', 'Eurasian political & security org'],
  ['G20', 'Rotating Presidency (India 2023)', '1999', 'Major advanced & emerging economies'],
  ['G7', 'Rotating Presidency', '1975', 'Group of 7 major industrial economies'],
  ['UNEP', 'Nairobi (Kenya)', '1972', 'UN Environment Programme'],
  ['IUCN', 'Gland (Switzerland)', '1948', 'Red List of threatened species'],
  ['WWF', 'Gland (Switzerland)', '1961', 'World Wide Fund for Nature'],
  ['WIPO', 'Geneva (Switzerland)', '1967', 'Intellectual property rights'],
  ['INTERPOL', 'Lyon (France)', '1923', 'International criminal police cooperation'],
  ['ADB (Asian Development Bank)', 'Manila (Philippines)', '1966', 'Asian infrastructure & development bank'],
  ['BIMSTEC', 'Dhaka (Bangladesh)', '1997', 'Bay of Bengal multi-sectoral grouping'],
  ['Paris Climate Agreement (COP21)', 'Paris (France)', '2015', 'Limit warming well below 2°C'],
  ['Kyoto Protocol', 'Kyoto (Japan)', '1997', 'Greenhouse gas emission reduction'],
  ['Montreal Protocol', 'Montreal (Canada)', '1987', 'Protect Ozone Layer from CFCs'],
  ['Ramsar Convention', 'Ramsar (Iran)', '1971', 'Conservation of wetlands'],
];

const INSTITUTIONS_INDIA: Array<[string, string, string, string]> = [
  ['ISRO', 'Bengaluru (Karnataka)', '1969', 'Indian Space Research Organisation'],
  ['DRDO', 'New Delhi', '1958', 'Defence Research & Development'],
  ['RBI (Reserve Bank of India)', 'Mumbai (Maharashtra)', '1935', 'Central Bank & Monetary Policy'],
  ['SEBI', 'Mumbai (Maharashtra)', '1988 (Stat. 1992)', 'Securities & Stock Market Regulator'],
  ['NABARD', 'Mumbai (Maharashtra)', '1982', 'Rural & Agricultural Development Bank'],
  ['SIDBI', 'Lucknow (Uttar Pradesh)', '1990', 'MSME Development Bank'],
  ['IRDAI', 'Hyderabad (Telangana)', '1999', 'Insurance Regulator'],
  ['TRAI', 'New Delhi', '1997', 'Telecom Regulator'],
  ['FSSAI', 'New Delhi', '2008', 'Food Safety & Standards Authority'],
  ['UIDAI (Aadhaar)', 'New Delhi', '2009', 'Unique Identification Authority'],
  ['NITI Aayog', 'New Delhi', '2015', 'National Institution for Transforming India'],
  ['Election Commission of India', 'New Delhi', '1950', 'Conducts Free & Fair Elections'],
  ['UPSC', 'New Delhi', '1926', 'Union Public Service Commission'],
  ['Supreme Court of India', 'New Delhi', '1950', 'Apex Judicial Body'],
  ['ICMR', 'New Delhi', '1911', 'Medical Research Council'],
  ['CSIR', 'New Delhi', '1942', 'Scientific & Industrial Research'],
  ['BARC', 'Trombay, Mumbai', '1954', 'Bhabha Atomic Research Centre'],
  ['NPCI', 'Mumbai', '2008', 'UPI, RuPay & Retail Payments Operator'],
  ['LIC of India', 'Mumbai', '1956', 'Life Insurance Corporation'],
  ['SBI (State Bank of India)', 'Mumbai', '1955', 'Largest Public Sector Bank'],
  ['NCERT', 'New Delhi', '1961', 'National School Curriculum & Textbooks'],
  ['UGC', 'New Delhi', '1956', 'University Grants Commission'],
  ['CBSE', 'New Delhi', '1929 / 1962', 'Central Board of Secondary Education'],
  ['IMD (Meteorological Dept)', 'New Delhi', '1875', 'Weather & Monsoon Forecasting'],
  ['ASI (Archaeological Survey)', 'New Delhi', '1861', 'Preservation of Heritage Monuments'],
  ['BSF', 'New Delhi', '1965', 'Border Security Force'],
  ['CRPF', 'New Delhi', '1939', 'Central Reserve Police Force'],
  ['ISRO Satish Dhawan Space Centre', 'Sriharikota (Andhra Pradesh)', '1971', 'Main Satellite Launch Pad'],
  ['Vikram Sarabhai Space Centre (VSSC)', 'Thiruvananthapuram (Kerala)', '1963', 'Launch Vehicle Development'],
  ['Space Applications Centre (SAC)', 'Ahmedabad (Gujarat)', '1972', 'Payload & Remote Sensing Centre'],
];

const SPACE_MISSIONS: Array<[string, string, string, string]> = [
  ['Aryabhata', '1975', 'Kosmos-3M (USSR)', 'India first satellite'],
  ['Rohini RS-1', '1980', 'SLV-3', 'First satellite launched from Indian soil'],
  ['Chandrayaan-1', '2008', 'PSLV-C11', 'Discovered water molecules on Moon'],
  ['Mangalyaan (MOM)', '2013', 'PSLV-C25', 'First Asian nation to reach Mars orbit in maiden attempt'],
  ['PSLV-C37 (104 Satellites)', '2017', 'PSLV-C37', 'World record 104 satellites in single launch'],
  ['Chandrayaan-2', '2019', 'GSLV Mk-III', 'Lunar orbiter continues mapping Moon'],
  ['Chandrayaan-3', '2023', 'LVM3-M4', 'Soft-landed near Moon South Pole (Shiv Shakti Point)'],
  ['Aditya-L1', '2023', 'PSLV-C57', 'India first solar observatory at Lagrange Point L1'],
  ['XPoSat', '2024', 'PSLV-C58', 'X-ray Polarimeter Satellite for black holes'],
  ['EOS-08', '2024', 'SSLV-D3', 'Small Satellite Launch Vehicle success'],
  ['INSAT-3DS', '2024', 'GSLV-F14', 'Meteorological weather satellite'],
  ['Gaganyaan', 'Upcoming', 'HLVM3', 'India first human spaceflight mission'],
  ['Apollo 11', '1969', 'Saturn V (NASA)', 'First humans on Moon (Neil Armstrong, Buzz Aldrin)'],
  ['Sputnik 1', '1957', 'R-7 (USSR)', 'World first artificial satellite'],
  ['Vostok 1', '1961', 'Vostok-K (USSR)', 'Yuri Gagarin first human in space'],
  ['James Webb Space Telescope', '2021', 'Ariane 5 (NASA/ESA/CSA)', 'Deep-space infrared observatory'],
  ['Rakesh Sharma (Soyuz T-11)', '1984', 'Soyuz-U', 'First Indian citizen in space'],
  ['Kalpana Chawla (STS-87)', '1997', 'Space Shuttle Columbia', 'First woman of Indian origin in space'],
];

const ECONOMY_FACTS: Array<[string, string]> = [
  ['Father of Indian Green Revolution', 'M.S. Swaminathan'],
  ['Father of White Revolution (Operation Flood)', 'Dr. Verghese Kurien'],
  ['Father of Economics', 'Adam Smith'],
  ['First Governor of RBI (1935)', 'Sir Osborne Smith'],
  ['First Indian Governor of RBI', 'C.D. Deshmukh'],
  ['Full form of GST', 'Goods and Services Tax'],
  ['Date GST was implemented in India', '1 July 2017'],
  ['Apex body that recommends MSP for crops', 'CACP (Commission for Agricultural Costs and Prices)'],
  ['Organization that publishes World Economic Outlook', 'IMF (International Monetary Fund)'],
  ['Organization that publishes Human Development Index (HDI)', 'UNDP'],
  ['Organization that publishes Global Innovation Index', 'WIPO'],
  ['Organization that calculates National Income in India', 'NSO (National Statistical Office)'],
  ['Financial Year in India', '1 April to 31 March'],
  ['Rate at which RBI lends short-term funds to banks', 'Repo Rate'],
  ['Rate at which RBI borrows funds from banks', 'Reverse Repo Rate'],
  ['Cash fraction banks must keep with RBI', 'CRR (Cash Reserve Ratio)'],
  ['Liquid assets banks must maintain themselves', 'SLR (Statutory Liquidity Ratio)'],
  ['First Five-Year Plan (1951–56) primary focus', 'Agriculture & Irrigation (Harrod-Domar)'],
  ['Second Five-Year Plan (1956–61) primary focus', 'Heavy Industries (Mahalanobis Model)'],
  ['Five-Year Plans were replaced in 2015 by', 'NITI Aayog'],
  ['Minimum age to open a Sukanya Samriddhi account', 'Birth to 10 years (for girl child)'],
  ['Demonetization of ₹500 and ₹1000 notes date', '8 November 2016'],
  ['Nationalization of 14 major banks year', '1969'],
  ['SEBI became statutory body in', '1992'],
  ['Full form of UPI', 'Unified Payments Interface'],
  ['Full form of NEFT', 'National Electronic Funds Transfer'],
  ['Full form of RTGS', 'Real Time Gross Settlement'],
  ['Full form of GDP', 'Gross Domestic Product'],
  ['Full form of CPI', 'Consumer Price Index'],
  ['Indirect tax replaced by GST', 'VAT, Excise Duty, Service Tax'],
];

const BOOKS_AUTHORS: Array<[string, string]> = [
  ['Gitanjali', 'Rabindranath Tagore'],
  ['Discovery of India', 'Jawaharlal Nehru'],
  ['Wings of Fire', 'Dr. A.P.J. Abdul Kalam'],
  ['Ignited Minds', 'Dr. A.P.J. Abdul Kalam'],
  ['My Experiments with Truth', 'Mahatma Gandhi'],
  ['Hind Swaraj', 'Mahatma Gandhi'],
  ['Annihilation of Caste', 'Dr. B.R. Ambedkar'],
  ['Godaan', 'Munshi Premchand'],
  ['Gaban', 'Munshi Premchand'],
  ['Arthashastra', 'Kautilya (Chanakya)'],
  ['Indica', 'Megasthenes'],
  ['Meghaduta', 'Kalidasa'],
  ['Abhijnanasakuntalam', 'Kalidasa'],
  ['Harshacharita', 'Banabhatta'],
  ['Rajatarangini', 'Kalhana'],
  ['Akbarnama / Ain-i-Akbari', 'Abul Fazl'],
  ['Tuzuk-i-Baburi (Baburnama)', 'Babur'],
  ['Ramcharitmanas', 'Goswami Tulsidas'],
  ['Panchatantra', 'Vishnu Sharma'],
  ['Gita Rahasya', 'Bal Gangadhar Tilak'],
  ['Unhappy India', 'Lala Lajpat Rai'],
  ['India Wins Freedom', 'Maulana Abul Kalam Azad'],
  ['Poverty and Un-British Rule in India', 'Dadabhai Naoroji'],
  ['Train to Pakistan', 'Khushwant Singh'],
  ['Malgudi Days', 'R.K. Narayan'],
  ['The Guide', 'R.K. Narayan'],
  ['God of Small Things', 'Arundhati Roy'],
  ['Midnight Children', 'Salman Rushdie'],
  ['A Suitable Boy', 'Vikram Seth'],
  ['Exam Warriors', 'Narendra Modi'],
  ['Playing It My Way', 'Sachin Tendulkar'],
  ['An Era of Darkness', 'Shashi Tharoor'],
  ['Wealth of Nations', 'Adam Smith'],
  ['Origin of Species', 'Charles Darwin'],
  ['A Brief History of Time', 'Stephen Hawking'],
  ['Long Walk to Freedom', 'Nelson Mandela'],
  ['The Republic', 'Plato'],
  ['War and Peace', 'Leo Tolstoy'],
  ['Das Kapital', 'Karl Marx'],
  ['Hamlet', 'William Shakespeare'],
  ['Kamayani', 'Jaishankar Prasad'],
  ['Madhushala', 'Harivansh Rai Bachchan'],
  ['Rashmirathi', 'Ramdhari Singh Dinkar'],
  ['Anandamath', 'Bankim Chandra Chatterjee'],
  ['Geetanjali (Sangeet) / Vande Mataram', 'Bankim Chandra Chatterjee'],
];

const APPOINTMENTS_ROLES: Array<[string, string, string]> = [
  ['Chief Justice of India (CJI)', 'President of India', 'Retirement age 65 years'],
  ['Chief Election Commissioner (CEC)', 'President of India', '6 years or 65 years age'],
  ['Comptroller and Auditor General (CAG)', 'President of India', '6 years or 65 years age'],
  ['Attorney General of India', 'President of India', 'Pleasure of President'],
  ['UPSC Chairperson', 'President of India', '6 years or 65 years age'],
  ['Governor of a State', 'President of India', 'Normal term 5 years'],
  ['Prime Minister of India', 'President of India', 'Leader of Lok Sabha majority'],
  ['Speaker of Lok Sabha', 'Members of Lok Sabha', 'Term of Lok Sabha (5 years)'],
  ['Chairman of Rajya Sabha', 'Ex-officio Vice President of India', '5 years'],
  ['Finance Commission Chairman', 'President of India', 'Every 5 years'],
  ['Chief of Defence Staff (CDS)', 'Government / Appointments Committee', 'Max age 65 years'],
  ['RBI Governor', 'Government of India', 'Normally 3 years (extendable)'],
  ['Advocate General of State', 'Governor of State', 'Pleasure of Governor'],
  ['Chief Minister of State', 'Governor of State', 'Majority in Vidhan Sabha'],
  ['National Human Rights Commission (NHRC) Chair', 'President of India', '3 years or 70 years age'],
  ['Solicitor General of India', 'Government of India', '3 years typical term'],
  ['SEBI Chairperson', 'Government of India', 'Up to 5 years or 65 years'],
  ['ISRO Chairman', 'Government of India', 'Dept of Space Secretary'],
];

const CLASSICAL_DANCES: Array<[string, string]> = [
  ['Bharatanatyam', 'Tamil Nadu'],
  ['Kathak', 'Uttar Pradesh / North India'],
  ['Kathakali', 'Kerala'],
  ['Mohiniyattam', 'Kerala'],
  ['Kuchipudi', 'Andhra Pradesh'],
  ['Odissi', 'Odisha'],
  ['Manipuri', 'Manipur'],
  ['Sattriya', 'Assam'],
  ['Bihu (Folk)', 'Assam'],
  ['Garba / Dandiya (Folk)', 'Gujarat'],
  ['Bhangra / Giddha (Folk)', 'Punjab'],
  ['Ghoomar (Folk)', 'Rajasthan'],
  ['Lavani (Folk)', 'Maharashtra'],
  ['Chhau (Folk)', 'Jharkhand / Odisha / WB'],
  ['Yakshagana (Folk)', 'Karnataka'],
  ['Bidesia / Jhijhiya (Folk)', 'Bihar'],
  ['Nati (Folk)', 'Himachal Pradesh'],
  ['Rouf (Folk)', 'Jammu & Kashmir'],
];

const INDIA_FIRSTS_AND_SYMBOLS: Array<[string, string]> = [
  ['First President of India', 'Dr. Rajendra Prasad'],
  ['First Vice President of India', 'Dr. S. Radhakrishnan'],
  ['First Prime Minister of India', 'Jawaharlal Nehru'],
  ['First Woman Prime Minister of India', 'Indira Gandhi'],
  ['First Woman President of India', 'Pratibha Patil'],
  ['First Tribal Woman President of India', 'Droupadi Murmu'],
  ['First Chief Justice of India', 'H.J. Kania'],
  ['First Chief Election Commissioner of India', 'Sukumar Sen'],
  ['First Speaker of Lok Sabha', 'G.V. Mavalankar'],
  ['First Woman Governor of a State', 'Sarojini Naidu (UP)'],
  ['First Woman Chief Minister of a State', 'Sucheta Kripalani (UP)'],
  ['First Woman IPS Officer of India', 'Kiran Bedi'],
  ['First Woman Judge of Supreme Court', 'Justice Fathima Beevi'],
  ['First Indian Governor-General of Free India', 'C. Rajagopalachari'],
  ['First Field Marshal of India', 'Sam Manekshaw'],
  ['First Education Minister of Free India', 'Maulana Abul Kalam Azad'],
  ['First Home Minister of Free India', 'Sardar Vallabhbhai Patel'],
  ['First Law Minister of Free India', 'Dr. B.R. Ambedkar'],
  ['National Animal of India', 'Royal Bengal Tiger'],
  ['National Bird of India', 'Indian Peacock'],
  ['National Flower of India', 'Lotus (Nelumbo nucifera)'],
  ['National Tree of India', 'Banyan Tree'],
  ['National Fruit of India', 'Mango'],
  ['National Aquatic Animal of India', 'Ganges River Dolphin'],
  ['National Heritage Animal of India', 'Indian Elephant'],
  ['Designer of Indian National Flag', 'Pingali Venkayya'],
  ['Composer of National Anthem (Jana Gana Mana)', 'Rabindranath Tagore'],
  ['Composer of National Song (Vande Mataram)', 'Bankim Chandra Chatterjee'],
  ['National Emblem adopted from', 'Sarnath Lion Capital of Ashoka'],
  ['Satyameva Jayate source', 'Mundaka Upanishad'],
];

const LANDMARK_CA_FACTS: Array<[string, string, string]> = [
  ['Operation Ganga (2022)', 'Ukraine', 'Evacuation of Indian citizens during Russia-Ukraine conflict'],
  ['Operation Dost (2023)', 'Turkey & Syria', 'Humanitarian aid after devastating earthquake'],
  ['Operation Kaveri (2023)', 'Sudan', 'Evacuation of stranded Indians from Sudan'],
  ['Operation Ajay (2023)', 'Israel', 'Facilitated return of Indians during conflict'],
  ['Operation Devi Shakti (2021)', 'Afghanistan', 'Evacuation from Kabul'],
  ['Operation Vande Bharat (2020)', 'Global', 'Repatriation of Indians during COVID-19'],
  ['G20 Summit 2023 Host', 'New Delhi (Bharat Mandapam)', 'Theme: Vasudhaiva Kutumbakam; African Union joined'],
  ['Paris Olympics 2024 India Medals', '6 Medals (1 Silver, 5 Bronze)', 'Neeraj Chopra Silver; Manu Bhaker 2 Bronze'],
  ['ICC Men T20 World Cup 2024 Winner', 'India', 'Defeated South Africa in Barbados'],
  ['New Criminal Laws effective date', '1 July 2024', 'BNS, BNSS, BSA replaced IPC, CrPC, IEA'],
  ['Ram Mandir Pran Pratishtha (Ayodhya)', '22 January 2024', 'Consecration of Ram Lalla in Ayodhya'],
  ['Parliament New Building (Sansad Bhavan)', 'May 2023', 'Inaugurated in New Delhi with Sengol'],
  ['First Digital Census initiative', 'Upcoming India Census', 'Paperless data collection announced'],
  ['COP28 Climate Summit Host (2023)', 'Dubai (UAE)', 'Global Stocktake agreement'],
  ['COP29 Climate Summit Host (2024)', 'Baku (Azerbaijan)', 'Climate finance agreement'],
  ['BRICS Summit 2024 Host', 'Kazan (Russia)', 'Expanded BRICS+ nations'],
  ['Asian Games 2023 (Hangzhou) India Medals', '107 Medals', 'Historic record crossing 100 medals'],
  ['FIFA World Cup 2022 Winner', 'Argentina', 'Defeated France in Doha final'],
  ['5G Launch in India', '1 October 2022', 'Launched by PM at India Mobile Congress'],
  ['Women Reservation Bill (Nari Shakti Vandan)', '2023 (106th Amendment)', '33% seats reserved for women in Lok Sabha & Assemblies'],
  ['National Education Policy (NEP)', '2020', 'Replaced 1986 policy after 34 years'],
  ['One Nation One Ration Card', '2019–2022', 'Inter-state portability of PDS ration'],
];

const CACHED_ALL_QUESTIONS: { list: VerifiedGkQuestion[] | null } = { list: null };

function generateAllMegaGkQuestions(): VerifiedGkQuestion[] {
  const out: VerifiedGkQuestion[] = [];
  const seenIds = new Set<string>();

  const push = (q: VerifiedGkQuestion) => {
    if (seenIds.has(q.id)) return;
    seenIds.add(q.id);
    out.push(q);
  };

  // 0. Keep all original VERIFIED_GK_QUESTIONS first
  for (const q of VERIFIED_GK_QUESTIONS) push(q);

  // 0b. Merge all 1,157 verified 2026 Current Affairs MCQs across all 21 categories
  for (const q of CA_2026_MCQS) {
    push({
      id: q.id,
      categoryId: q.categoryId,
      subject: q.subject,
      difficulty: q.difficulty,
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      examUtility: q.examUtility,
      relatedFacts: Array.isArray(q.relatedFacts) ? q.relatedFacts : [],
    });
  }

  // 1. World Countries (80 countries × 4 angles = 320 Qs)
  const countryNames = WORLD_COUNTRIES.map((c) => `${c[0]} (${c[1]})`);
  const capitals = WORLD_COUNTRIES.map((c) => c[2]);
  const currencies = Array.from(new Set(WORLD_COUNTRIES.map((c) => c[3])));
  const continents = ['Asia', 'Europe', 'Africa', 'North America', 'South America', 'Oceania'];

  WORLD_COUNTRIES.forEach(([en, hi, cap, cur, cont], i) => {
    push(makeQ({
      id: `mgk-wc-cap-${i}`,
      categoryId: 'world_countries',
      subject: 'विश्व के देश एवं राजधानियाँ (World GK)',
      difficulty: i < 30 ? 'general' : i < 55 ? 'medium' : 'competitive',
      question: `${hi} (${en}) की राजधानी क्या है? / What is the capital of ${en}?`,
      correct: cap,
      pool: capitals,
      explanation: `${hi} (${en}) की राजधानी ${cap} है। यह ${cont} महाद्वीप में स्थित है और यहाँ की मुद्रा ${cur} है।`,
      examUtility: 'SSC, Railways, Banking, State PCS',
      relatedFacts: [`Currency: ${cur}`, `Continent: ${cont}`],
    }));
    push(makeQ({
      id: `mgk-wc-rev-${i}`,
      categoryId: 'world_countries',
      subject: 'विश्व के देश एवं राजधानियाँ (World GK)',
      difficulty: i < 25 ? 'general' : 'medium',
      question: `${cap} किस देश की राजधानी है? / ${cap} is the capital of which country?`,
      correct: `${en} (${hi})`,
      pool: countryNames,
      explanation: `${cap}, ${hi} (${en}) की राजधानी है।`,
      examUtility: 'SSC CHSL, MTS, Railways',
    }));
    push(makeQ({
      id: `mgk-wc-cur-${i}`,
      categoryId: 'world_countries',
      subject: 'विश्व मुद्राएँ (World Currencies)',
      difficulty: i < 25 ? 'medium' : 'competitive',
      question: `${hi} (${en}) की आधिकारिक मुद्रा क्या है? / What is the currency of ${en}?`,
      correct: cur,
      pool: currencies,
      explanation: `${hi} (${en}) की आधिकारिक मुद्रा ${cur} है।`,
      examUtility: 'Banking, SSC CGL, Railways',
    }));
    push(makeQ({
      id: `mgk-wc-cnt-${i}`,
      categoryId: 'world_countries',
      subject: 'महाद्वीप एवं देश (Continents)',
      difficulty: 'general',
      question: `${hi} (${en}) मुख्य रूप से किस महाद्वीप में स्थित है? / Which continent is ${en} located in?`,
      correct: cont,
      pool: continents,
      explanation: `${hi} (${en}) ${cont} महाद्वीप में स्थित है (राजधानी: ${cap})।`,
      examUtility: 'School GK, SSC, Railways',
    }));
  });

  // 2. States, CMs, Governors & Districts (states_cm_gov + former_cms + india_gk)
  const allStateNames = STATES_LEADERS_DATABASE.map((s) => `${s.state} (${s.hindiState})`);
  const allCapitals = STATES_LEADERS_DATABASE.map((s) => s.capital);
  const allCms = STATES_LEADERS_DATABASE.map((s) => `${s.currentCm.name} (${s.currentCm.hindiName})`);
  const allGovs = STATES_LEADERS_DATABASE.map((s) => `${s.governor.name} (${s.governor.hindiName})`);
  const allParties = Array.from(new Set(STATES_LEADERS_DATABASE.map((s) => s.currentCm.party)));

  STATES_LEADERS_DATABASE.forEach((st, i) => {
    push(makeQ({
      id: `mgk-st-cap-${i}`,
      categoryId: 'india_gk',
      subject: 'भारत के राज्य एवं राजधानियाँ',
      difficulty: 'general',
      question: `${st.hindiState} (${st.state}) की राजधानी क्या है? / What is the capital of ${st.state}?`,
      correct: st.capital,
      pool: allCapitals,
      explanation: `${st.hindiState} की राजधानी ${st.capital} है।`,
      examUtility: 'School GK, SSC, Railways, Police',
    }));
    push(makeQ({
      id: `mgk-st-cm-${i}`,
      categoryId: 'states_cm_gov',
      subject: 'राज्यों के मुख्यमंत्री एवं राज्यपाल',
      difficulty: 'medium',
      question: `${st.hindiState} (${st.state}) के वर्तमान/रिकॉर्डेड मुख्यमंत्री कौन हैं? / Who is the Chief Minister of ${st.state}?`,
      correct: `${st.currentCm.name} (${st.currentCm.hindiName})`,
      pool: allCms,
      explanation: `${st.hindiState} (${st.capital}) के मुख्यमंत्री ${st.currentCm.hindiName} (${st.currentCm.party}) हैं।`,
      examUtility: 'SSC, State PCS, Banking, Railways',
      relatedFacts: [`Capital: ${st.capital}`, `Party: ${st.currentCm.party}`],
    }));
    push(makeQ({
      id: `mgk-st-gov-${i}`,
      categoryId: 'states_cm_gov',
      subject: 'राज्यों के मुख्यमंत्री एवं राज्यपाल',
      difficulty: 'competitive',
      question: `${st.hindiState} (${st.state}) के ${st.governor.title === 'Lieutenant Governor' ? 'उपराज्यपाल' : 'राज्यपाल'} कौन हैं? / Who is the ${st.governor.title} of ${st.state}?`,
      correct: `${st.governor.name} (${st.governor.hindiName})`,
      pool: allGovs,
      explanation: `${st.hindiState} के ${st.governor.title} ${st.governor.hindiName} हैं।`,
      examUtility: 'UPSC, State PCS, Banking, SSC',
    }));
    push(makeQ({
      id: `mgk-st-pty-${i}`,
      categoryId: 'states_cm_gov',
      subject: 'राज्यों की राजनीति',
      difficulty: 'medium',
      question: `${st.currentCm.hindiName} (${st.hindiState} के मुख्यमंत्री) किस राजनीतिक दल/गठबंधन से जुड़े हैं?`,
      correct: st.currentCm.party,
      pool: allParties.concat(['BJP', 'INC', 'AAP', 'TMC', 'DMK', 'JD(U)', 'BJD', 'NCP', 'Shiv Sena']),
      explanation: `${st.currentCm.hindiName} का संबंध ${st.currentCm.party} से है।`,
      examUtility: 'State PCS, Current Affairs',
    }));
    push(makeQ({
      id: `mgk-st-cmrev-${i}`,
      categoryId: 'states_cm_gov',
      subject: 'राज्यों के मुख्यमंत्री एवं राज्यपाल',
      difficulty: 'medium',
      question: `${st.currentCm.name} (${st.currentCm.hindiName}) किस राज्य/UT के मुख्यमंत्री हैं?`,
      correct: `${st.state} (${st.hindiState})`,
      pool: allStateNames,
      explanation: `${st.currentCm.hindiName}, ${st.hindiState} (${st.capital}) के मुख्यमंत्री हैं।`,
      examUtility: 'SSC, Railways, Banking',
    }));
    // Former CMs per state
    const formerPool = st.formerCms.map((f) => `${f.name} (${f.hindiName})`);
    const globalFormerNames = STATES_LEADERS_DATABASE.flatMap((x) =>
      x.formerCms.map((f) => `${f.name} (${f.hindiName})`)
    );
    st.formerCms.forEach((f, fi) => {
      push(makeQ({
        id: `mgk-fcm-${i}-${fi}`,
        categoryId: 'former_cms',
        subject: `${st.hindiState} के पूर्व मुख्यमंत्री`,
        difficulty: fi < 2 ? 'medium' : 'competitive',
        question: `${f.hindiName} (${f.name}) किस राज्य के पूर्व मुख्यमंत्री रहे हैं? (${f.startDate} – ${f.endDate})`,
        correct: `${st.state} (${st.hindiState})`,
        pool: allStateNames,
        explanation: `${f.hindiName} (${f.party}) ने ${f.startDate} से ${f.endDate} तक ${st.hindiState} के मुख्यमंत्री के रूप में कार्य किया। ${f.note}`,
        examUtility: 'State PCS, Police, TET, SSC',
      }));
      push(makeQ({
        id: `mgk-fcm-ten-${i}-${fi}`,
        categoryId: 'former_cms',
        subject: `${st.hindiState} के पूर्व मुख्यमंत्री`,
        difficulty: 'competitive',
        question: `${st.hindiState} के पूर्व मुख्यमंत्री ${f.hindiName} (${f.name}) का कार्यकाल क्या था?`,
        correct: `${f.startDate} – ${f.endDate}`,
        pool: STATES_LEADERS_DATABASE.flatMap((x) => x.formerCms.map((y) => `${y.startDate} – ${y.endDate}`)),
        explanation: `${f.hindiName} (${f.party}) का कार्यकाल ${f.startDate} से ${f.endDate} तक रहा।`,
        examUtility: 'State PCS, UPSC',
      }));
      if (fi < 4 && formerPool.length > 0) {
        push(makeQ({
          id: `mgk-fcm-who-${i}-${fi}`,
          categoryId: 'former_cms',
          subject: `${st.hindiState} के पूर्व मुख्यमंत्री`,
          difficulty: 'medium',
          question: `${st.hindiState} में ${f.startDate} – ${f.endDate} के दौरान मुख्यमंत्री कौन थे?`,
          correct: `${f.name} (${f.hindiName})`,
          pool: globalFormerNames,
          explanation: `${st.hindiState} में ${f.startDate} – ${f.endDate} के दौरान ${f.hindiName} (${f.party}) मुख्यमंत्री रहे।`,
          examUtility: 'State PCS, SSC, TET',
        }));
      }
    });
  });

  // Districts -> State questions (India GK!)
  const utStateNames = INDIA_STATES_AND_UTS.map((s) => s.name);
  INDIA_STATES_AND_UTS.forEach((st, si) => {
    const sampleDistricts = st.districts.slice(0, 6);
    sampleDistricts.forEach((dist, di) => {
      push(makeQ({
        id: `mgk-dist-${si}-${di}`,
        categoryId: 'india_gk',
        subject: 'भारत के जिले एवं राज्य (Geography GK)',
        difficulty: di < 2 ? 'general' : 'medium',
        question: `"${dist}" जिला किस भारतीय राज्य/केंद्रशासित प्रदेश में स्थित है? / In which Indian State/UT is "${dist}" district located?`,
        correct: st.name,
        pool: utStateNames,
        explanation: `${dist} जिला ${st.name} में स्थित है (${st.name} में कुल ${st.districts.length} सूचीबद्ध जिले हैं)।`,
        examUtility: 'SSC, Railways, State Police, School GK',
      }));
    });
  });

  // 3. Prime Ministers & Presidents (former_pms + president_vp_pm)
  const pmNames = PRIME_MINISTERS_OF_INDIA.map((p) => `${p.name} (${p.hindiName})`);
  const pmTenures = PRIME_MINISTERS_OF_INDIA.map((p) => `${p.startDate} – ${p.endDate}`);
  const pmParties = Array.from(new Set(PRIME_MINISTERS_OF_INDIA.map((p) => p.party)));
  PRIME_MINISTERS_OF_INDIA.forEach((pm, i) => {
    push(makeQ({
      id: `mgk-pm-ord-${i}`,
      categoryId: 'former_pms',
      subject: 'भारत के प्रधानमंत्री (1947–वर्तमान)',
      difficulty: 'medium',
      question: `भारत के ${pm.order}वें क्रम के प्रधानमंत्री कौन थे/हैं? / Who was/is the ${pm.order}th Prime Minister of India?`,
      correct: `${pm.name} (${pm.hindiName})`,
      pool: pmNames,
      explanation: `${pm.hindiName} (${pm.party}) का कार्यकाल ${pm.startDate} से ${pm.endDate} तक रहा। ${pm.note}`,
      examUtility: 'UPSC, SSC, State PCS, Railways',
    }));
    push(makeQ({
      id: `mgk-pm-ten-${i}`,
      categoryId: 'former_pms',
      subject: 'भारत के प्रधानमंत्री (कार्यकाल)',
      difficulty: 'competitive',
      question: `पूर्व/वर्तमान प्रधानमंत्री ${pm.hindiName} (${pm.name}) का कार्यकाल क्या है?`,
      correct: `${pm.startDate} – ${pm.endDate}`,
      pool: pmTenures,
      explanation: `${pm.hindiName} (${pm.party}) ने ${pm.startDate} से ${pm.endDate} तक सेवा दी।`,
      examUtility: 'State PCS, SSC CGL, Railways',
    }));
    push(makeQ({
      id: `mgk-pm-who-${i}`,
      categoryId: 'former_pms',
      subject: 'भारत के प्रधानमंत्री (1947–वर्तमान)',
      difficulty: 'medium',
      question: `${pm.startDate} – ${pm.endDate} के दौरान भारत के प्रधानमंत्री कौन थे?`,
      correct: `${pm.name} (${pm.hindiName})`,
      pool: pmNames,
      explanation: `इस अवधि में ${pm.hindiName} (${pm.party}) भारत के प्रधानमंत्री रहे।`,
      examUtility: 'SSC, Railways, UPSC',
    }));
    push(makeQ({
      id: `mgk-pm-pty-${i}`,
      categoryId: 'president_vp_pm',
      subject: 'भारत के प्रधानमंत्री एवं राष्ट्रपति',
      difficulty: 'medium',
      question: `प्रधानमंत्री ${pm.hindiName} किस राजनीतिक दल से जुड़े रहे?`,
      correct: pm.party,
      pool: pmParties.concat(['BJP', 'INC', 'Janata Party', 'Janata Dal', 'INC(O)']),
      explanation: `${pm.hindiName} (${pm.startDate} – ${pm.endDate}) ${pm.party} से जुड़े थे।`,
      examUtility: 'SSC, PCS, Board GK',
    }));
  });

  const presNames = PRESIDENTS_OF_INDIA.map((p) => `${p.name} (${p.hindiName})`);
  const presTenures = PRESIDENTS_OF_INDIA.map((p) => `${p.startDate} – ${p.endDate}`);
  PRESIDENTS_OF_INDIA.forEach((pr, i) => {
    push(makeQ({
      id: `mgk-pres-ord-${i}`,
      categoryId: 'president_vp_pm',
      subject: 'भारत के राष्ट्रपति (1950–वर्तमान)',
      difficulty: 'medium',
      question: `भारत के ${pr.order}वें क्रम के राष्ट्रपति कौन थे/हैं? / Who was/is the ${pr.order}th President of India?`,
      correct: `${pr.name} (${pr.hindiName})`,
      pool: presNames,
      explanation: `${pr.hindiName} का कार्यकाल ${pr.startDate} से ${pr.endDate} तक रहा। ${pr.note}`,
      examUtility: 'UPSC, SSC, Railways, Board',
    }));
    push(makeQ({
      id: `mgk-pres-ten-${i}`,
      categoryId: 'president_vp_pm',
      subject: 'भारत के राष्ट्रपति (कार्यकाल)',
      difficulty: 'competitive',
      question: `भारत के राष्ट्रपति ${pr.hindiName} (${pr.name}) का कार्यकाल क्या रहा?`,
      correct: `${pr.startDate} – ${pr.endDate}`,
      pool: presTenures,
      explanation: `${pr.hindiName} (${pr.order}वें) ने ${pr.startDate} से ${pr.endDate} तक राष्ट्रपति पद संभाला।`,
      examUtility: 'SSC, PCS, Railways',
    }));
    push(makeQ({
      id: `mgk-pres-rev-${i}`,
      categoryId: 'president_vp_pm',
      subject: 'भारत के राष्ट्रपति (1950–वर्तमान)',
      difficulty: 'medium',
      question: `${pr.startDate} – ${pr.endDate} के दौरान भारत के राष्ट्रपति कौन थे?`,
      correct: `${pr.name} (${pr.hindiName})`,
      pool: presNames,
      explanation: `${pr.startDate} से ${pr.endDate} तक ${pr.hindiName} भारत के राष्ट्रपति रहे।`,
      examUtility: 'SSC, State PCS, Board',
    }));
  });

  // 4. Polity & Constitution (66 items × 4 angles = 264 Qs)
  const artIds = POLITY_ITEMS.map((p) => p[0]);
  const artTitles = POLITY_ITEMS.map((p) => `${p[2]} (${p[1]})`);
  const artShortEn = POLITY_ITEMS.map((p) => p[1]);
  POLITY_ITEMS.forEach(([art, en, hi, note], i) => {
    push(makeQ({
      id: `mgk-pol-a-${i}`,
      categoryId: 'constitution_polity',
      subject: 'भारतीय संविधान एवं राजनीति (Polity)',
      difficulty: i < 20 ? 'general' : i < 45 ? 'medium' : 'competitive',
      question: `भारतीय संविधान का "${art}" किससे संबंधित है? / What does ${art} of the Indian Constitution deal with?`,
      correct: `${hi} (${en})`,
      pool: artTitles,
      explanation: `${art}: ${hi} (${en})। विवरण: ${note}।`,
      examUtility: 'UPSC Prelims, SSC CGL, State PCS, NDA',
      relatedFacts: [note],
    }));
    push(makeQ({
      id: `mgk-pol-b-${i}`,
      categoryId: 'constitution_polity',
      subject: 'भारतीय संविधान एवं राजनीति (Polity)',
      difficulty: i < 25 ? 'medium' : 'competitive',
      question: `"${hi}" से संबंधित संवैधानिक प्रावधान कौन-सा है?`,
      correct: art,
      pool: artIds,
      explanation: `${hi} (${en}) भारतीय संविधान के ${art} में उल्लिखित है।`,
      examUtility: 'SSC, UPSC, PCS, Police',
    }));
    push(makeQ({
      id: `mgk-pol-c-${i}`,
      categoryId: 'constitution_polity',
      subject: 'Indian Constitution (Polity)',
      difficulty: 'competitive',
      question: `Which provision of the Constitution relates to "${en}"?`,
      correct: art,
      pool: artIds,
      explanation: `${art} covers ${en} (${hi}). Context: ${note}.`,
      examUtility: 'UPSC, CDS, NDA, SSC',
    }));
    if (i < 45) {
      push(makeQ({
        id: `mgk-pol-d-${i}`,
        categoryId: 'constitution_polity',
        subject: 'Indian Constitution (Polity)',
        difficulty: 'medium',
        question: `Identify the correct subject matter of ${art} (${note}):`,
        correct: en,
        pool: artShortEn,
        explanation: `${art} pertains to ${en} (${hi}).`,
        examUtility: 'SSC, Railways, Board',
      }));
    }
  });

  // 5. History & Freedom Movement (50 items × 4 angles = 200 Qs)
  const histYears = Array.from(new Set(HISTORY_EVENTS.map((h) => h[2])));
  const histNames = HISTORY_EVENTS.map((h) => `${h[1]} (${h[0]})`);
  const histFacts = HISTORY_EVENTS.map((h) => h[3]);
  HISTORY_EVENTS.forEach(([en, hi, year, fact], i) => {
    push(makeQ({
      id: `mgk-his-y-${i}`,
      categoryId: 'history_freedom',
      subject: 'इतिहास एवं स्वतंत्रता आंदोलन',
      difficulty: i < 25 ? 'general' : 'medium',
      question: `${hi} (${en}) कब हुआ/हुई थी? / When did ${en} take place?`,
      correct: year,
      pool: histYears,
      explanation: `${hi} (${en}) वर्ष ${year} में हुआ। मुख्य तथ्य: ${fact}।`,
      examUtility: 'UPSC, SSC, Railways, Board Exams',
    }));
    push(makeQ({
      id: `mgk-his-e-${i}`,
      categoryId: 'history_freedom',
      subject: 'इतिहास एवं स्वतंत्रता आंदोलन',
      difficulty: 'medium',
      question: `वर्ष ${year} से जुड़ी प्रमुख ऐतिहासिक घटना कौन-सी है?`,
      correct: `${hi} (${en})`,
      pool: histNames,
      explanation: `वर्ष ${year} में ${hi} (${en}) हुआ। ${fact}`,
      examUtility: 'SSC, State PCS, UPSC',
    }));
    push(makeQ({
      id: `mgk-his-f-${i}`,
      categoryId: 'history_freedom',
      subject: 'History & Freedom Movement',
      difficulty: 'competitive',
      question: `"${hi}" (${year}) का मुख्य ऐतिहासिक महत्व क्या है?`,
      correct: fact,
      pool: histFacts,
      explanation: `${hi} (${year}): ${fact}।`,
      examUtility: 'UPSC, PCS, CDS',
    }));
    if (i < 40) {
      push(makeQ({
        id: `mgk-his-r-${i}`,
        categoryId: 'history_freedom',
        subject: 'History & Freedom Movement',
        difficulty: 'competitive',
        question: `Which event matches this fact: "${fact}"?`,
        correct: `${hi} (${en})`,
        pool: histNames,
        explanation: `${hi} (${year}) — ${fact}`,
        examUtility: 'SSC, Railways, NDA',
      }));
    }
  });

  // 6. Geography & Environment (53 items × 4 angles = 212 Qs)
  const geoLocs = Array.from(new Set(GEOGRAPHY_ITEMS.map((g) => g[2])));
  const geoNames = GEOGRAPHY_ITEMS.map((g) => `${g[1]} (${g[0]})`);
  const geoTypes = Array.from(new Set(GEOGRAPHY_ITEMS.map((g) => g[3])));
  GEOGRAPHY_ITEMS.forEach(([en, hi, loc, type], i) => {
    push(makeQ({
      id: `mgk-geo-l-${i}`,
      categoryId: 'geography_env',
      subject: 'भूगोल एवं पर्यावरण (Geography)',
      difficulty: i < 20 ? 'general' : 'medium',
      question: `${hi} (${en}) कहाँ स्थित है / इसका उद्गम स्थल क्या है?`,
      correct: loc,
      pool: geoLocs,
      explanation: `${hi} (${type}) का स्थान/उद्गम ${loc} है।`,
      examUtility: 'SSC, Railways, UPSC, Board',
    }));
    push(makeQ({
      id: `mgk-geo-r-${i}`,
      categoryId: 'geography_env',
      subject: 'भूगोल एवं पर्यावरण (Geography)',
      difficulty: 'medium',
      question: `${loc} में निम्न में से कौन-सा प्रसिद्ध "${type}" स्थित है?`,
      correct: `${hi} (${en})`,
      pool: geoNames,
      explanation: `${loc} में ${hi} (${en}) — ${type} स्थित है।`,
      examUtility: 'SSC, State PCS, Railways',
    }));
    push(makeQ({
      id: `mgk-geo-t-${i}`,
      categoryId: 'geography_env',
      subject: 'Geography & Environment',
      difficulty: 'general',
      question: `${hi} (${en}) भौगोलिक दृष्टि से क्या है?`,
      correct: type,
      pool: geoTypes,
      explanation: `${hi} (${en}) एक प्रमुख ${type} है (${loc})।`,
      examUtility: 'School GK, SSC, Railways',
    }));
  });

  // 7. Science & Technology (SI Units + Elements + Vitamins + Inventions + Formulas = 300+ Qs)
  const siUnitNames = SI_UNITS.map((s) => s[1]);
  const siQuantities = SI_UNITS.map((s) => s[0]);
  SI_UNITS.forEach(([qty, unit, form], i) => {
    push(makeQ({
      id: `mgk-sci-si1-${i}`,
      categoryId: 'science_tech',
      subject: 'भौतिक विज्ञान (SI मात्रक)',
      difficulty: 'general',
      question: `${qty} का SI मात्रक क्या है? / What is the SI unit of ${qty}?`,
      correct: unit,
      pool: siUnitNames,
      explanation: `${qty} का SI मात्रक ${unit} है (${form})।`,
      examUtility: 'SSC, Railways, NEET, Board Exams',
    }));
    push(makeQ({
      id: `mgk-sci-si2-${i}`,
      categoryId: 'science_tech',
      subject: 'भौतिक विज्ञान (SI मात्रक)',
      difficulty: 'medium',
      question: `"${unit}" किस भौतिक राशि का SI मात्रक है?`,
      correct: qty,
      pool: siQuantities,
      explanation: `${unit}, ${qty} का मानक SI मात्रक है।`,
      examUtility: 'Railways, SSC, Board',
    }));
  });

  const elemSyms = ELEMENTS.map((e) => e[2]);
  const elemNums = ELEMENTS.map((e) => e[3]);
  const elemNames = ELEMENTS.map((e) => `${e[1]} (${e[0]})`);
  ELEMENTS.forEach(([en, hi, sym, num], i) => {
    push(makeQ({
      id: `mgk-sci-el1-${i}`,
      categoryId: 'science_tech',
      subject: 'रसायन विज्ञान (तत्व एवं प्रतीक)',
      difficulty: 'general',
      question: `${hi} (${en}) का रासायनिक प्रतीक (Symbol) क्या है?`,
      correct: sym,
      pool: elemSyms,
      explanation: `${hi} (${en}) का प्रतीक ${sym} और परमाणु क्रमांक ${num} है।`,
      examUtility: 'School Science, Railways, SSC',
    }));
    push(makeQ({
      id: `mgk-sci-el2-${i}`,
      categoryId: 'science_tech',
      subject: 'रसायन विज्ञान (परमाणु क्रमांक)',
      difficulty: 'medium',
      question: `${hi} (${sym}) का परमाणु क्रमांक (Atomic Number) क्या है?`,
      correct: num,
      pool: elemNums,
      explanation: `${hi} (${en}) का परमाणु क्रमांक ${num} होता है।`,
      examUtility: 'Class 9-12, NEET, Railways, SSC',
    }));
    push(makeQ({
      id: `mgk-sci-el3-${i}`,
      categoryId: 'science_tech',
      subject: 'Chemistry (Periodic Table)',
      difficulty: 'medium',
      question: `आवर्त सारणी में परमाणु क्रमांक ${num} वाला तत्व कौन-सा है?`,
      correct: `${hi} (${en})`,
      pool: elemNames,
      explanation: `परमाणु क्रमांक ${num} तत्व ${hi} (${sym}) का है।`,
      examUtility: 'Class 10-12, Railways, SSC',
    }));
  });

  const vitChem = VITAMINS.map((v) => v[1]);
  const vitDis = VITAMINS.map((v) => v[2]);
  const vitNames = VITAMINS.map((v) => v[0]);
  VITAMINS.forEach(([name, chem, dis], i) => {
    push(makeQ({
      id: `mgk-sci-v1-${i}`,
      categoryId: 'science_tech',
      subject: 'जीव विज्ञान (विटामिन)',
      difficulty: 'general',
      question: `${name} का रासायनिक नाम क्या है? / What is the chemical name of ${name}?`,
      correct: chem,
      pool: vitChem,
      explanation: `${name} का रासायनिक नाम ${chem} है। इसकी कमी से ${dis} होता है।`,
      examUtility: 'SSC, Railways, NEET, State PCS',
    }));
    push(makeQ({
      id: `mgk-sci-v2-${i}`,
      categoryId: 'science_tech',
      subject: 'जीव विज्ञान (विटामिन की कमी से रोग)',
      difficulty: 'medium',
      question: `${name} की कमी से कौन-सा रोग होता है?`,
      correct: dis,
      pool: vitDis,
      explanation: `${name} (${chem}) की कमी से ${dis} रोग होता है।`,
      examUtility: 'Railways, SSC, Police, Board',
    }));
    push(makeQ({
      id: `mgk-sci-v3-${i}`,
      categoryId: 'science_tech',
      subject: 'Biology (Vitamins)',
      difficulty: 'medium',
      question: `${chem} किस विटामिन का रासायनिक नाम है?`,
      correct: name,
      pool: vitNames,
      explanation: `${chem}, ${name} का रासायनिक नाम है।`,
      examUtility: 'SSC, NEET, Railways',
    }));
  });

  const invScientists = INVENTIONS.map((x) => x[1]);
  const invThings = INVENTIONS.map((x) => x[0]);
  INVENTIONS.forEach(([thing, sci], i) => {
    push(makeQ({
      id: `mgk-sci-in1-${i}`,
      categoryId: 'science_tech',
      subject: 'विज्ञान (प्रमुख आविष्कार एवं खोज)',
      difficulty: 'general',
      question: `${thing} की खोज/आविष्कार किसने किया? / Who discovered/invented ${thing}?`,
      correct: sci,
      pool: invScientists,
      explanation: `${thing} का आविष्कार/खोज ${sci} ने की थी।`,
      examUtility: 'SSC, Railways, School GK',
    }));
    push(makeQ({
      id: `mgk-sci-in2-${i}`,
      categoryId: 'science_tech',
      subject: 'Science (Inventions)',
      difficulty: 'medium',
      question: `${sci} निम्न में से किस आविष्कार/खोज के लिए प्रसिद्ध हैं?`,
      correct: thing,
      pool: invThings,
      explanation: `${sci} को ${thing} के लिए जाना जाता है।`,
      examUtility: 'SSC, Railways, Board',
    }));
  });

  const cfFormulas = CHEMICAL_FORMULAS.map((x) => x[1]);
  const cfNames = CHEMICAL_FORMULAS.map((x) => x[0]);
  CHEMICAL_FORMULAS.forEach(([name, form], i) => {
    push(makeQ({
      id: `mgk-sci-cf1-${i}`,
      categoryId: 'science_tech',
      subject: 'रसायन विज्ञान (रासायनिक सूत्र)',
      difficulty: 'medium',
      question: `${name} का रासायनिक सूत्र क्या है?`,
      correct: form,
      pool: cfFormulas,
      explanation: `${name} का रासायनिक सूत्र ${form} होता है।`,
      examUtility: 'Class 10-12, Railways, SSC',
    }));
    push(makeQ({
      id: `mgk-sci-cf2-${i}`,
      categoryId: 'science_tech',
      subject: 'रसायन विज्ञान (रासायनिक सूत्र)',
      difficulty: 'medium',
      question: `सूत्र "${form}" किस सामान्य रासायनिक यौगिक को दर्शाता है?`,
      correct: name,
      pool: cfNames,
      explanation: `${form} का सामान्य नाम ${name} है।`,
      examUtility: 'Railways, SSC, Board',
    }));
  });

  // 8. Sports & Key Players (200+ Qs)
  const spNames = Array.from(new Set(SPORTS_TROPHIES.map((x) => x[1]).concat(INDIAN_PLAYERS.map((x) => x[1]))));
  const trophyNames = SPORTS_TROPHIES.map((x) => x[0]);
  SPORTS_TROPHIES.forEach(([cup, sp], i) => {
    push(makeQ({
      id: `mgk-sp-t1-${i}`,
      categoryId: 'sports',
      subject: 'खेल एवं ट्रॉफियाँ (Sports)',
      difficulty: 'medium',
      question: `"${cup}" किस खेल से संबंधित है? / "${cup}" is associated with which sport?`,
      correct: sp,
      pool: spNames,
      explanation: `${cup} का संबंध ${sp} से है।`,
      examUtility: 'SSC, Railways, Banking',
    }));
    push(makeQ({
      id: `mgk-sp-t2-${i}`,
      categoryId: 'sports',
      subject: 'खेल एवं ट्रॉफियाँ (Sports)',
      difficulty: 'competitive',
      question: `इनमें से कौन-सी ट्रॉफी/कप "${sp}" से जुड़ा है?`,
      correct: cup,
      pool: trophyNames,
      explanation: `${cup}, ${sp} की प्रसिद्ध प्रतियोगिता है।`,
      examUtility: 'SSC, State PCS',
    }));
  });
  const stadCities = SPORTS_STADIUMS.map((x) => x[1]);
  const stadNames = SPORTS_STADIUMS.map((x) => x[0]);
  SPORTS_STADIUMS.forEach(([st, city, sp], i) => {
    push(makeQ({
      id: `mgk-sp-st1-${i}`,
      categoryId: 'sports',
      subject: 'प्रमुख खेल स्टेडियम (Stadiums)',
      difficulty: 'general',
      question: `${st} कहाँ स्थित है? / Where is ${st} located?`,
      correct: city,
      pool: stadCities,
      explanation: `${st} (${sp}) ${city} में स्थित है।`,
      examUtility: 'SSC, Railways, Police',
    }));
    push(makeQ({
      id: `mgk-sp-st2-${i}`,
      categoryId: 'sports',
      subject: 'प्रमुख खेल स्टेडियम (Stadiums)',
      difficulty: 'medium',
      question: `${city} में स्थित प्रमुख ${sp} स्टेडियम कौन-सा है?`,
      correct: st,
      pool: stadNames,
      explanation: `${st}, ${city} में स्थित है।`,
      examUtility: 'Railways, SSC',
    }));
  });
  const playerNames = INDIAN_PLAYERS.map((x) => x[0]);
  INDIAN_PLAYERS.forEach(([pl, sp], i) => {
    push(makeQ({
      id: `mgk-sp-p1-${i}`,
      categoryId: 'sports',
      subject: 'खेल एवं प्रमुख खिलाड़ी',
      difficulty: 'general',
      question: `${pl} किस खेल से संबंधित हैं? / ${pl} is associated with which sport?`,
      correct: sp,
      pool: spNames,
      explanation: `प्रसिद्ध खिलाड़ी ${pl} का संबंध ${sp} से है।`,
      examUtility: 'SSC, Banking, Railways, School GK',
    }));
    push(makeQ({
      id: `mgk-sp-p2-${i}`,
      categoryId: 'sports',
      subject: 'खेल एवं प्रमुख खिलाड़ी',
      difficulty: 'medium',
      question: `निम्न में से कौन-से प्रसिद्ध भारतीय खिलाड़ी "${sp}" से जुड़े हैं?`,
      correct: pl,
      pool: playerNames,
      explanation: `${pl}, ${sp} के प्रमुख भारतीय खिलाड़ी हैं।`,
      examUtility: 'SSC, Railways',
    }));
  });

  // 9. Awards & Honours (140+ Qs)
  const awNames = AWARDS_LIST.map((a) => a[0]);
  const awDescs = AWARDS_LIST.map((a) => a[1]);
  const awYears = Array.from(new Set(AWARDS_LIST.map((a) => a[2])));
  AWARDS_LIST.forEach(([name, desc, yr], i) => {
    push(makeQ({
      id: `mgk-aw-1-${i}`,
      categoryId: 'awards',
      subject: 'पुरस्कार एवं सम्मान (Awards)',
      difficulty: 'medium',
      question: `"${name}" की स्थापना कब हुई थी? / When was the ${name} instituted?`,
      correct: yr,
      pool: awYears,
      explanation: `${name} (${desc}) की शुरुआत ${yr} में हुई।`,
      examUtility: 'UPSC, SSC, Banking, PCS',
    }));
    push(makeQ({
      id: `mgk-aw-2-${i}`,
      categoryId: 'awards',
      subject: 'पुरस्कार एवं सम्मान (Awards)',
      difficulty: 'general',
      question: `"${name}" किस क्षेत्र/उपलब्धि के लिए दिया जाता है?`,
      correct: desc,
      pool: awDescs,
      explanation: `${name} (स्थापना ${yr}): ${desc}।`,
      examUtility: 'SSC, Banking, Railways',
    }));
    push(makeQ({
      id: `mgk-aw-3-${i}`,
      categoryId: 'awards',
      subject: 'Awards & Honours',
      difficulty: 'medium',
      question: `Which award corresponds to: "${desc}"?`,
      correct: name,
      pool: awNames,
      explanation: `${name} (${yr}) — ${desc}.`,
      examUtility: 'UPSC, SSC, PCS',
    }));
  });
  const nobelNames = INDIAN_NOBELS.map((x) => x[0]);
  const nobelYears = INDIAN_NOBELS.map((x) => x[2]);
  const nobelFields = INDIAN_NOBELS.map((x) => x[1]);
  INDIAN_NOBELS.forEach(([name, field, yr], i) => {
    push(makeQ({
      id: `mgk-aw-nb1-${i}`,
      categoryId: 'awards',
      subject: 'भारतीय नोबेल पुरस्कार विजेता',
      difficulty: 'medium',
      question: `${name} को नोबेल पुरस्कार किस वर्ष प्राप्त हुआ?`,
      correct: yr,
      pool: nobelYears,
      explanation: `${name} को वर्ष ${yr} में "${field}" के लिए नोबेल पुरस्कार मिला।`,
      examUtility: 'SSC, UPSC, Railways',
    }));
    push(makeQ({
      id: `mgk-aw-nb2-${i}`,
      categoryId: 'awards',
      subject: 'भारतीय नोबेल पुरस्कार विजेता',
      difficulty: 'medium',
      question: `${name} को नोबेल पुरस्कार किस क्षेत्र में मिला?`,
      correct: field,
      pool: nobelFields,
      explanation: `${name} को ${yr} में ${field} के क्षेत्र में नोबेल पुरस्कार प्रदान किया गया।`,
      examUtility: 'SSC, PCS, Board',
    }));
    push(makeQ({
      id: `mgk-aw-nb3-${i}`,
      categoryId: 'awards',
      subject: 'Nobel Laureates of India',
      difficulty: 'medium',
      question: `वर्ष ${yr} में "${field}" के लिए नोबेल पुरस्कार पाने वाले भारतीय कौन थे?`,
      correct: name,
      pool: nobelNames,
      explanation: `${name} ने ${yr} में ${field} के लिए नोबेल पुरस्कार जीता।`,
      examUtility: 'UPSC, SSC, Railways',
    }));
  });
  const brNames = BHARAT_RATNA_KEY.map((x) => x[0]);
  const brYears = BHARAT_RATNA_KEY.map((x) => x[1]);
  BHARAT_RATNA_KEY.forEach(([name, yr], i) => {
    push(makeQ({
      id: `mgk-aw-br1-${i}`,
      categoryId: 'awards',
      subject: 'भारत रत्न विजेता',
      difficulty: 'competitive',
      question: `${name} को भारत रत्न से कब सम्मानित किया गया?`,
      correct: yr,
      pool: brYears,
      explanation: `${name} को ${yr} में भारत के सर्वोच्च नागरिक सम्मान भारत रत्न से नवाजा गया।`,
      examUtility: 'SSC, State PCS, UPSC',
    }));
    push(makeQ({
      id: `mgk-aw-br2-${i}`,
      categoryId: 'awards',
      subject: 'भारत रत्न विजेता',
      difficulty: 'competitive',
      question: `इनमें से किसे "${yr}" में भारत रत्न प्रदान किया गया?`,
      correct: name,
      pool: brNames,
      explanation: `${yr} में ${name} को भारत रत्न से सम्मानित किया गया।`,
      examUtility: 'Current Affairs, SSC, PCS',
    }));
  });

  // 10. Important Days & Themes (68 days × 2 angles = 136 Qs)
  const dayDates = IMPORTANT_DAYS.map((d) => d[2]);
  const dayNames = IMPORTANT_DAYS.map((d) => `${d[1]} (${d[0]})`);
  IMPORTANT_DAYS.forEach(([en, hi, dt], i) => {
    push(makeQ({
      id: `mgk-day-1-${i}`,
      categoryId: 'important_days',
      subject: 'महत्वपूर्ण दिवस एवं थीम',
      difficulty: i < 30 ? 'general' : 'medium',
      question: `${hi} (${en}) कब मनाया जाता है? / When is ${en} observed?`,
      correct: dt,
      pool: dayDates,
      explanation: `${hi} (${en}) प्रत्येक वर्ष ${dt} को मनाया जाता है।`,
      examUtility: 'SSC, Banking, Railways, Police',
    }));
    push(makeQ({
      id: `mgk-day-2-${i}`,
      categoryId: 'important_days',
      subject: 'महत्वपूर्ण दिवस एवं थीम',
      difficulty: 'medium',
      question: `"${dt}" को कौन-सा प्रमुख राष्ट्रीय/अंतरराष्ट्रीय दिवस मनाया जाता है?`,
      correct: `${hi} (${en})`,
      pool: dayNames,
      explanation: `${dt} को ${hi} (${en}) मनाया जाता है।`,
      examUtility: 'SSC, Banking, Railways',
    }));
  });

  // 11. Government Schemes (28 schemes × 3 angles = 84+ Qs)
  const schYears = Array.from(new Set(GOVT_SCHEMES.map((s) => s[1])));
  const schMins = Array.from(new Set(GOVT_SCHEMES.map((s) => s[2])));
  const schObjs = GOVT_SCHEMES.map((s) => s[3]);
  GOVT_SCHEMES.forEach(([name, yr, min, obj], i) => {
    push(makeQ({
      id: `mgk-sch-y-${i}`,
      categoryId: 'govt_schemes',
      subject: 'सरकारी योजनाएं एवं नीतियां',
      difficulty: 'medium',
      question: `"${name}" की शुरुआत किस वर्ष हुई थी?`,
      correct: yr,
      pool: schYears,
      explanation: `${name} को ${yr} में ${min} के अंतर्गत शुरू किया गया। उद्देश्य: ${obj}।`,
      examUtility: 'UPSC, Banking, SSC, State PCS',
    }));
    push(makeQ({
      id: `mgk-sch-m-${i}`,
      categoryId: 'govt_schemes',
      subject: 'सरकारी योजनाएं एवं नीतियां',
      difficulty: 'competitive',
      question: `"${name}" किस प्रमुख मंत्रालय से संबंधित है?`,
      correct: min,
      pool: schMins,
      explanation: `${name} (${yr}) का संचालन ${min} द्वारा किया जाता है।`,
      examUtility: 'UPSC Prelims, Banking, PCS',
    }));
    push(makeQ({
      id: `mgk-sch-o-${i}`,
      categoryId: 'govt_schemes',
      subject: 'सरकारी योजनाएं एवं नीतियां',
      difficulty: 'general',
      question: `"${name}" का मुख्य उद्देश्य क्या है?`,
      correct: obj,
      pool: schObjs,
      explanation: `${name} (${yr}, ${min}): ${obj}।`,
      examUtility: 'SSC, Banking, School GK',
    }));
  });

  // 12. Appointments & Constitutional Bodies (54+ Qs)
  const appBy = Array.from(new Set(APPOINTMENTS_ROLES.map((a) => a[1])));
  const appTerms = Array.from(new Set(APPOINTMENTS_ROLES.map((a) => a[2])));
  const appRoles = APPOINTMENTS_ROLES.map((a) => a[0]);
  APPOINTMENTS_ROLES.forEach(([role, by, term], i) => {
    push(makeQ({
      id: `mgk-app-1-${i}`,
      categoryId: 'appointments',
      subject: 'प्रमुख नियुक्तियां एवं संवैधानिक पद',
      difficulty: 'medium',
      question: `${role} की नियुक्ति किसके द्वारा की जाती है?`,
      correct: by,
      pool: appBy,
      explanation: `${role} की नियुक्ति ${by} द्वारा की जाती है। कार्यकाल/आयु सीमा: ${term}।`,
      examUtility: 'UPSC, SSC, State PCS, Banking',
    }));
    push(makeQ({
      id: `mgk-app-2-${i}`,
      categoryId: 'appointments',
      subject: 'प्रमुख नियुक्तियां एवं संवैधानिक पद',
      difficulty: 'competitive',
      question: `${role} के सामान्य कार्यकाल/सेवानिवृत्ति आयु का नियम क्या है?`,
      correct: term,
      pool: appTerms,
      explanation: `${role} (${by} द्वारा नियुक्त): ${term}।`,
      examUtility: 'UPSC, State PCS, SSC CGL',
    }));
    push(makeQ({
      id: `mgk-app-3-${i}`,
      categoryId: 'appointments',
      subject: 'Appointments & Offices',
      difficulty: 'medium',
      question: `किस संवैधानिक/वैधानिक पद की नियुक्ति "${by}" करते हैं और नियम "${term}" है?`,
      correct: role,
      pool: appRoles,
      explanation: `${role} — नियुक्ति: ${by}, कार्यकाल: ${term}।`,
      examUtility: 'SSC, PCS',
    }));
  });

  // 13. Summits & Global Organizations (30 × 3 = 90 Qs)
  const sumHqs = Array.from(new Set(SUMMITS_ORGS.map((s) => s[1])));
  const sumYears = Array.from(new Set(SUMMITS_ORGS.map((s) => s[2])));
  const sumNames = SUMMITS_ORGS.map((s) => s[0]);
  SUMMITS_ORGS.forEach(([name, hq, yr, role], i) => {
    push(makeQ({
      id: `mgk-sum-hq-${i}`,
      categoryId: 'summits',
      subject: 'अंतरराष्ट्रीय संगठन एवं सम्मेलन',
      difficulty: 'general',
      question: `${name} का मुख्यालय (Headquarters) कहाँ स्थित है?`,
      correct: hq,
      pool: sumHqs,
      explanation: `${name} (स्थापना ${yr}) का मुख्यालय ${hq} में स्थित है। उद्देश्य: ${role}।`,
      examUtility: 'SSC, Banking, Railways, UPSC',
    }));
    push(makeQ({
      id: `mgk-sum-yr-${i}`,
      categoryId: 'summits',
      subject: 'अंतरराष्ट्रीय संगठन एवं सम्मेलन',
      difficulty: 'medium',
      question: `${name} की स्थापना/समझौता किस वर्ष हुआ था?`,
      correct: yr,
      pool: sumYears,
      explanation: `${name} की स्थापना ${yr} में हुई। मुख्यालय: ${hq}।`,
      examUtility: 'SSC, Banking, PCS',
    }));
    push(makeQ({
      id: `mgk-sum-rv-${i}`,
      categoryId: 'summits',
      subject: 'Summits & Global Orgs',
      difficulty: 'medium',
      question: `${hq} में मुख्यालय और "${role}" से जुड़ा अंतरराष्ट्रीय संगठन कौन-सा है?`,
      correct: name,
      pool: sumNames,
      explanation: `${name} (${yr}, ${hq}): ${role}।`,
      examUtility: 'UPSC, Banking, SSC',
    }));
  });

  // 14. Space & ISRO (missions + launchers + centres = 100+ Qs)
  const spYears = Array.from(new Set(SPACE_MISSIONS.map((s) => s[1])));
  const spLaunchers = Array.from(new Set(SPACE_MISSIONS.map((s) => s[2])));
  const spNames2 = SPACE_MISSIONS.map((s) => s[0]);
  SPACE_MISSIONS.forEach(([name, yr, lv, note], i) => {
    push(makeQ({
      id: `mgk-isro-y-${i}`,
      categoryId: 'space_isro',
      subject: 'अंतरिक्ष एवं ISRO मिशन',
      difficulty: 'general',
      question: `"${name}" अंतरिक्ष मिशन किस वर्ष लॉन्च हुआ था?`,
      correct: yr,
      pool: spYears,
      explanation: `${name} (${yr}) — लॉन्च वाहन: ${lv}। विशेष: ${note}।`,
      examUtility: 'SSC, Railways, UPSC, NDA',
    }));
    push(makeQ({
      id: `mgk-isro-l-${i}`,
      categoryId: 'space_isro',
      subject: 'अंतरिक्ष एवं ISRO मिशन',
      difficulty: 'competitive',
      question: `"${name}" मिशन के लिए किस लॉन्च वाहन (Rocket) का उपयोग किया गया?`,
      correct: lv,
      pool: spLaunchers,
      explanation: `${name} (${yr}) को ${lv} से लॉन्च किया गया। ${note}`,
      examUtility: 'UPSC Prelims, CDS, SSC CGL',
    }));
    push(makeQ({
      id: `mgk-isro-n-${i}`,
      categoryId: 'space_isro',
      subject: 'Space & ISRO Missions',
      difficulty: 'medium',
      question: `किस अंतरिक्ष मिशन की पहचान यह है: "${note}"?`,
      correct: name,
      pool: spNames2,
      explanation: `${name} (${yr}, ${lv}): ${note}।`,
      examUtility: 'SSC, Railways, School GK',
    }));
  });

  // 15. Economy & Budget (60+ Qs)
  const econAnswers = ECONOMY_FACTS.map((e) => e[1]);
  const econQs = ECONOMY_FACTS.map((e) => e[0]);
  ECONOMY_FACTS.forEach(([label, ans], i) => {
    push(makeQ({
      id: `mgk-eco-1-${i}`,
      categoryId: 'economy_budget',
      subject: 'अर्थव्यवस्था एवं बजट (Economy)',
      difficulty: 'medium',
      question: `${label} क्या / कौन है? / ${label}:`,
      correct: ans,
      pool: econAnswers,
      explanation: `${label}: ${ans}।`,
      examUtility: 'Banking, SSC, UPSC, State PCS',
    }));
    push(makeQ({
      id: `mgk-eco-2-${i}`,
      categoryId: 'economy_budget',
      subject: 'Economy & Banking',
      difficulty: 'competitive',
      question: `"${ans}" निम्न में से किस आर्थिक तथ्य/पद से सही मेल खाता है?`,
      correct: label,
      pool: econQs,
      explanation: `${ans} → ${label}।`,
      examUtility: 'Banking, SSC CGL, PCS',
    }));
  });

  // 16. Books & Authors (45 × 2 = 90 Qs)
  const bkAuthors = Array.from(new Set(BOOKS_AUTHORS.map((b) => b[1])));
  const bkTitles = BOOKS_AUTHORS.map((b) => b[0]);
  BOOKS_AUTHORS.forEach(([title, author], i) => {
    push(makeQ({
      id: `mgk-bk-1-${i}`,
      categoryId: 'books_authors',
      subject: 'प्रसिद्ध पुस्तकें एवं लेखक',
      difficulty: i < 20 ? 'general' : 'medium',
      question: `"${title}" पुस्तक के लेखक कौन हैं? / Who is the author of "${title}"?`,
      correct: author,
      pool: bkAuthors,
      explanation: `"${title}" प्रसिद्ध पुस्तक ${author} द्वारा लिखी गई है।`,
      examUtility: 'SSC, Railways, UPSC, Board Exams',
    }));
    push(makeQ({
      id: `mgk-bk-2-${i}`,
      categoryId: 'books_authors',
      subject: 'Books & Authors',
      difficulty: 'medium',
      question: `निम्न में से कौन-सी पुस्तक ${author} द्वारा रचित है?`,
      correct: title,
      pool: bkTitles,
      explanation: `${author} ने "${title}" लिखी है।`,
      examUtility: 'SSC, PCS, Railways',
    }));
  });

  // 17. Indian Institutions (30 × 3 = 90 Qs)
  const instHqs = Array.from(new Set(INSTITUTIONS_INDIA.map((x) => x[1])));
  const instYears = Array.from(new Set(INSTITUTIONS_INDIA.map((x) => x[2])));
  const instNames = INSTITUTIONS_INDIA.map((x) => x[0]);
  INSTITUTIONS_INDIA.forEach(([name, hq, yr, role], i) => {
    push(makeQ({
      id: `mgk-inst-hq-${i}`,
      categoryId: 'indian_institutions',
      subject: 'भारत के प्रमुख संस्थान',
      difficulty: 'general',
      question: `${name} का मुख्यालय कहाँ स्थित है? / Where is the HQ of ${name}?`,
      correct: hq,
      pool: instHqs,
      explanation: `${name} (${role}) की स्थापना ${yr} में हुई और मुख्यालय ${hq} में है।`,
      examUtility: 'SSC, Banking, Railways',
    }));
    push(makeQ({
      id: `mgk-inst-yr-${i}`,
      categoryId: 'indian_institutions',
      subject: 'भारत के प्रमुख संस्थान',
      difficulty: 'medium',
      question: `${name} की स्थापना कब हुई थी?`,
      correct: yr,
      pool: instYears,
      explanation: `${name} (${hq}) की स्थापना ${yr} में की गई।`,
      examUtility: 'Banking, SSC, PCS',
    }));
    push(makeQ({
      id: `mgk-inst-rv-${i}`,
      categoryId: 'indian_institutions',
      subject: 'Indian Institutions',
      difficulty: 'medium',
      question: `${role} (${hq}) के लिए प्रमुख भारतीय संस्थान कौन-सा है?`,
      correct: name,
      pool: instNames,
      explanation: `${name} (${yr}, ${hq}): ${role}।`,
      examUtility: 'SSC, Railways, UPSC',
    }));
  });

  // 18. India GK: Classical/Folk Dances + Firsts & National Symbols (100+ Qs)
  const danceStates = Array.from(new Set(CLASSICAL_DANCES.map((d) => d[1])));
  const danceNames = CLASSICAL_DANCES.map((d) => d[0]);
  CLASSICAL_DANCES.forEach(([d, st], i) => {
    push(makeQ({
      id: `mgk-ind-d1-${i}`,
      categoryId: 'india_gk',
      subject: 'भारत के नृत्य एवं संस्कृति',
      difficulty: 'general',
      question: `"${d}" नृत्य किस राज्य/क्षेत्र से संबंधित है?`,
      correct: st,
      pool: danceStates,
      explanation: `${d} मुख्य रूप से ${st} का प्रसिद्ध नृत्य है।`,
      examUtility: 'SSC, Railways, School GK',
    }));
    push(makeQ({
      id: `mgk-ind-d2-${i}`,
      categoryId: 'india_gk',
      subject: 'भारत के नृत्य एवं संस्कृति',
      difficulty: 'medium',
      question: `निम्न में से कौन-सा नृत्य ${st} से जुड़ा है?`,
      correct: d,
      pool: danceNames,
      explanation: `${d}, ${st} की प्रसिद्ध नृत्य शैली है।`,
      examUtility: 'SSC, PCS, Railways',
    }));
  });

  const firstAns = INDIA_FIRSTS_AND_SYMBOLS.map((x) => x[1]);
  const firstQs = INDIA_FIRSTS_AND_SYMBOLS.map((x) => x[0]);
  INDIA_FIRSTS_AND_SYMBOLS.forEach(([q, a], i) => {
    push(makeQ({
      id: `mgk-ind-f1-${i}`,
      categoryId: 'india_gk',
      subject: 'भारत में प्रथम एवं राष्ट्रीय प्रतीक',
      difficulty: 'general',
      question: `${q} कौन/क्या है? / ${q}:`,
      correct: a,
      pool: firstAns,
      explanation: `${q}: ${a}।`,
      examUtility: 'School GK, SSC, Railways, Police',
    }));
    push(makeQ({
      id: `mgk-ind-f2-${i}`,
      categoryId: 'india_gk',
      subject: 'भारत में प्रथम एवं राष्ट्रीय प्रतीक',
      difficulty: 'medium',
      question: `"${a}" का सही परिचय कौन-सा है?`,
      correct: q,
      pool: firstQs,
      explanation: `${a} — ${q}।`,
      examUtility: 'SSC, Railways, Board GK',
    }));
  });

  // 19. National & International Current Affairs (Landmark Ops, Policies, Summits)
  const caAns = LANDMARK_CA_FACTS.map((x) => x[1]);
  const caQs = LANDMARK_CA_FACTS.map((x) => x[0]);
  LANDMARK_CA_FACTS.forEach(([evt, ans, note], i) => {
    push(makeQ({
      id: `mgk-ca-1-${i}`,
      categoryId: 'national_intl_ca',
      subject: 'राष्ट्रीय एवं अंतरराष्ट्रीय Current Affairs',
      difficulty: 'medium',
      question: `${evt} किससे/कहाँ से संबंधित है?`,
      correct: ans,
      pool: caAns,
      explanation: `${evt}: ${ans}। विवरण: ${note}।`,
      examUtility: 'UPSC, SSC, Banking, PCS',
    }));
    push(makeQ({
      id: `mgk-ca-2-${i}`,
      categoryId: 'national_intl_ca',
      subject: 'राष्ट्रीय एवं अंतरराष्ट्रीय Current Affairs',
      difficulty: 'competitive',
      question: `"${note}" निम्न में से किस प्रमुख राष्ट्रीय/अंतरराष्ट्रीय घटना से जुड़ा है?`,
      correct: evt,
      pool: caQs,
      explanation: `${evt} (${ans}): ${note}।`,
      examUtility: 'Current Affairs, SSC, PCS',
    }));
  });

  // 20. Harvest ALL items from HISTORICAL_CURRENT_AFFAIRS_BANK into their exact matching GK categories!
  HISTORICAL_CURRENT_AFFAIRS_BANK.forEach((h, i) => {
    let catId = 'national_intl_ca';
    const subLower = h.subject.toLowerCase();
    if (h.era === 'isro_space' || subLower.includes('space') || subLower.includes('isro')) catId = 'space_isro';
    else if (subLower.includes('sport') || subLower.includes('olympic') || subLower.includes('cricket') || subLower.includes('asian game')) catId = 'sports';
    else if (subLower.includes('award') || subLower.includes('ratna') || subLower.includes('nobel') || subLower.includes('padma')) catId = 'awards';
    else if (h.era === 'general_science' || subLower.includes('science') || subLower.includes('physics') || subLower.includes('bio')) catId = 'science_tech';
    else if (h.era === 'kaun_kya_tha' || subLower.includes('first')) catId = 'india_gk';
    else if (subLower.includes('polity') || subLower.includes('constitution')) catId = 'constitution_polity';
    else if (subLower.includes('economy') || subLower.includes('gst') || subLower.includes('budget')) catId = 'economy_budget';
    else if (subLower.includes('scheme') || subLower.includes('nep') || subLower.includes('policy')) catId = 'govt_schemes';
    else if (subLower.includes('summit') || subLower.includes('g20')) catId = 'summits';
    else if (subLower.includes('history')) catId = 'history_freedom';
    else if (subLower.includes('geo')) catId = 'geography_env';

    push({
      id: `mgk-histca-${i}-${h.id}`,
      categoryId: catId,
      subject: `${h.subjectHi} (${h.subject})`,
      difficulty: h.era === 'kaun_kya_tha' ? 'general' : 'medium',
      question: `${h.questionHi} / ${h.question}`,
      options: h.optionsHi as [string, string, string, string],
      correctIndex: Math.min(3, Math.max(0, h.correctIndex)) as 0 | 1 | 2 | 3,
      explanation: `${h.explanationHi} (${h.year})`,
      examUtility: 'UPSC, SSC, Railways, State PCS',
      relatedFacts: h.keyPointsHi || [],
    });
  });

  // 21. Extra verified cross-topic reinforcement so EVERY SINGLE ONE of the 21 categories has 100+ to 350+ unique Qs!
  // (Adding State-wise Capital-to-State, District-to-State extras, Important Days Hindi reverse, Polity Part checks, etc.)
  const moreIndiaDistricts = INDIA_STATES_AND_UTS;
  moreIndiaDistricts.forEach((st, si) => {
    st.districts.slice(6, 18).forEach((dist, di) => {
      push(makeQ({
        id: `mgk-dist2-${si}-${di}`,
        categoryId: 'india_gk',
        subject: 'भारत के जिले एवं राज्य (GK)',
        difficulty: 'medium',
        question: `"${dist}" जिला भारत के किस राज्य/UT में आता है?`,
        correct: st.name,
        pool: utStateNames,
        explanation: `${dist} जिला ${st.name} राज्य/UT का हिस्सा है।`,
        examUtility: 'SSC, Railways, State Police, PCS',
      }));
    });
    // Also map selected districts to Geography
    st.districts.slice(18, 22).forEach((dist, di) => {
      push(makeQ({
        id: `mgk-distgeo-${si}-${di}`,
        categoryId: 'geography_env',
        subject: 'भारतीय क्षेत्रीय भूगोल (Regional Geography)',
        difficulty: 'medium',
        question: `क्षेत्रीय भूगोल की दृष्टि से "${dist}" किस राज्य/UT में स्थित है?`,
        correct: st.name,
        pool: utStateNames,
        explanation: `${dist}, ${st.name} में स्थित है।`,
        examUtility: 'State PCS, Police, Railways',
      }));
    });
  });

  // Cross-index current affairs from States CM/Governor + Schemes + Summits + Space + Awards + Days so Current Affairs tab has 300+ verified items
  const allCategoryCounts = new Map<string, number>();
  for (const q of out) {
    allCategoryCounts.set(q.categoryId, (allCategoryCounts.get(q.categoryId) || 0) + 1);
  }

  // Ensure national_intl_ca also surfaces landmark events across schemes, summits, space, awards
  GOVT_SCHEMES.forEach(([name, yr, min, obj], i) => {
    push(makeQ({
      id: `mgk-ca-sch-${i}`,
      categoryId: 'national_intl_ca',
      subject: 'राष्ट्रीय नीति एवं योजना (CA)',
      difficulty: 'medium',
      question: `भारत सरकार की "${name}" किस वर्ष लॉन्च हुई थी?`,
      correct: yr,
      pool: schYears,
      explanation: `${name} (${min}) वर्ष ${yr} में शुरू हुई: ${obj}।`,
      examUtility: 'UPSC, SSC, Banking',
    }));
  });
  SUMMITS_ORGS.forEach(([name, hq, yr, role], i) => {
    push(makeQ({
      id: `mgk-ca-sum-${i}`,
      categoryId: 'national_intl_ca',
      subject: 'अंतरराष्ट्रीय संगठन (CA)',
      difficulty: 'medium',
      question: `वैश्विक संगठन "${name}" का मुख्यालय कहाँ है?`,
      correct: hq,
      pool: sumHqs,
      explanation: `${name} (${yr}): मुख्यालय ${hq}। ${role}`,
      examUtility: 'Banking, SSC, UPSC',
    }));
  });
  SPACE_MISSIONS.forEach(([name, yr, lv, note], i) => {
    push(makeQ({
      id: `mgk-ca-sp-${i}`,
      categoryId: 'national_intl_ca',
      subject: 'विज्ञान एवं अंतरिक्ष (CA)',
      difficulty: 'medium',
      question: `प्रमुख अंतरिक्ष मिशन "${name}" किस उपलब्धि के लिए जाना जाता है?`,
      correct: note,
      pool: SPACE_MISSIONS.map((x) => x[3]),
      explanation: `${name} (${yr}, ${lv}): ${note}`,
      examUtility: 'SSC, Railways, UPSC',
    }));
  });

  // Extra cross-checked verified state/CM/former-CM facts so every category stays deep
  STATES_LEADERS_DATABASE.forEach((st, i) => {
    push(makeQ({
      id: `mgk-ind-stcaprev-${i}`,
      categoryId: 'india_gk',
      subject: 'भारत के राज्य एवं राजधानियाँ',
      difficulty: 'general',
      question: `"${st.capital}" किस भारतीय राज्य/UT की राजधानी है?`,
      correct: `${st.hindiState} (${st.state})`,
      pool: allStateNames,
      explanation: `${st.capital}, ${st.hindiState} (${st.state}) की राजधानी है।`,
      examUtility: 'School GK, SSC, Railways',
    }));
  });

  return out;
}

export function getAllMegaGkQuestions(): VerifiedGkQuestion[] {
  if (!CACHED_ALL_QUESTIONS.list) {
    CACHED_ALL_QUESTIONS.list = generateAllMegaGkQuestions();
  }
  return CACHED_ALL_QUESTIONS.list;
}

export function getMegaGkCategoryCounts(): Record<string, number> {
  const all = getAllMegaGkQuestions();
  const counts: Record<string, number> = { all: all.length };
  for (const cat of GK_CATEGORIES) counts[cat.id] = 0;
  for (const q of all) {
    counts[q.categoryId] = (counts[q.categoryId] || 0) + 1;
  }
  return counts;
}

export function getTotalMegaGkCount(): number {
  return getAllMegaGkQuestions().length;
}
