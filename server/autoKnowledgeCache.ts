import crypto from "crypto";
import fs from "fs";
import path from "path";

export interface KnowledgeCacheEntry {
  id: string;
  question: string;
  normalizedQuery: string;
  keywords: string[];
  answer: string;
  language: string;
  category: string;
  source: "builtin" | "gemini-learned";
  hits: number;
  createdAt: string;
  updatedAt: string;
}

const MAX_LEARNED_ENTRIES = 1500;
const PRIMARY_DIR = path.resolve(process.cwd(), "data", "auto-kb");
const MIRROR_DIR = path.resolve(process.cwd(), ".data", "auto-kb");
const PRIMARY_FILE = path.join(PRIMARY_DIR, "learned.json");
const MIRROR_FILE = path.join(MIRROR_DIR, "learned.json");

function ensureDirs(): void {
  for (const dir of [PRIMARY_DIR, MIRROR_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
  }
}

const STOP_WORDS = new Set([
  "what", "is", "are", "the", "of", "in", "on", "to", "for", "and", "or", "a", "an",
  "who", "where", "when", "which", "how", "why", "tell", "me", "about", "please",
  "kya", "hai", "hain", "ka", "ki", "ke", "ko", "mein", "me", "se", "par", "aur",
  "kaun", "kahan", "kab", "kaise", "kyun", "batao", "bataiye", "samjhao", "naam",
  "क्या", "है", "हैं", "का", "की", "के", "को", "में", "से", "पर", "और",
  "कौन", "कहाँ", "कहां", "कब", "कैसे", "क्यों", "बताओ", "बताइए", "समझाओ",
]);

function normalizeText(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractKeywords(raw: string): string[] {
  const norm = normalizeText(raw);
  if (!norm) return [];
  const tokens = norm.split(" ").filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  return Array.from(new Set(tokens)).slice(0, 18);
}

// --- Rich Built-In Offline Knowledge Pack (India + World GK, Science, History, Polity, Tech) ---
const BUILTIN_SEED: Array<{
  id: string;
  question: string;
  keywords: string[];
  answer: string;
  category: string;
}> = [
  // India Core GK
  {
    id: "in-capital",
    question: "भारत की राजधानी क्या है? / Capital of India",
    keywords: ["india", "bharat", "भारत", "capital", "rajdhani", "राजधानी", "new delhi", "दिल्ली"],
    answer: "भारत की राजधानी नई दिल्ली (New Delhi) है। इसे 1911 में घोषित किया गया था और 1931 में औपचारिक रूप से उद्घाटन हुआ था।",
    category: "India GK",
  },
  {
    id: "in-states",
    question: "भारत में कितने राज्य और केंद्र शासित प्रदेश हैं? / States and UTs of India",
    keywords: ["india", "bharat", "भारत", "states", "rajya", "राज्य", "union", "territories", "केंद्र", "शासित", "ut", "how many", "kitne", "कितने"],
    answer: "भारत में कुल 28 राज्य (States) और 8 केंद्र शासित प्रदेश (Union Territories) हैं। क्षेत्रफल में सबसे बड़ा राज्य राजस्थान और सबसे छोटा गोवा है; जनसंख्या में सबसे बड़ा राज्य उत्तर प्रदेश (UP) है।",
    category: "India GK",
  },
  {
    id: "in-up",
    question: "उत्तर प्रदेश (UP) की राजधानी और मुख्य जानकारी / Uttar Pradesh GK",
    keywords: ["uttar", "pradesh", "up", "उत्तर", "प्रदेश", "lucknow", "लखनऊ", "capital", "राजधानी"],
    answer: "उत्तर प्रदेश (UP) की राजधानी लखनऊ (नवाबों का शहर) है। यह भारत का सर्वाधिक जनसंख्या वाला राज्य है, जिसमें 75 जिले हैं। प्रयागराज में उच्च न्यायालय स्थित है और वाराणसी विश्व के प्राचीनतम शहरों में से एक है।",
    category: "India GK",
  },
  {
    id: "in-national-symbols",
    question: "भारत के राष्ट्रीय प्रतीक / National Symbols of India",
    keywords: ["national", "rashtriya", "राष्ट्रीय", "animal", "bird", "flower", "tree", "anthem", "song", "flag", "symbol", "प्रतीक", "पशु", "पक्षी", "फूल", "गान", "गीत", "तिरंगा"],
    answer: "भारत के मुख्य राष्ट्रीय प्रतीक: राष्ट्रीय पशु — बाघ (Royal Bengal Tiger), राष्ट्रीय पक्षी — मोर (Peacock), राष्ट्रीय फूल — कमल (Lotus), राष्ट्रीय वृक्ष — बरगद (Banyan), राष्ट्रीय फल — आम (Mango), राष्ट्रीय जलीय जीव — गंगा डॉल्फिन, राष्ट्रीय नदी — गंगा, राष्ट्रीय गान — जन गण मन (रवींद्रनाथ टैगोर), राष्ट्रीय गीत — वंदे मातरम् (बंकिमचंद्र चटर्जी)।",
    category: "India GK",
  },
  {
    id: "in-constitution",
    question: "भारतीय संविधान किसने लिखा और कब लागू हुआ? / Indian Constitution",
    keywords: ["constitution", "samvidhan", "संविधान", "ambedkar", "अंबेडकर", "1950", "republic", "गणतंत्र", "fundamental", "rights", "मौलिक"],
    answer: "भारतीय संविधान के निर्माण की प्रारूप समिति (Drafting Committee) के अध्यक्ष डॉ. भीमराव अंबेडकर थे। यह 26 नवंबर 1949 को अंगीकृत हुआ और 26 जनवरी 1950 को लागू हुआ। इसे बनने में 2 वर्ष, 11 महीने और 18 दिन लगे।",
    category: "Polity",
  },
  {
    id: "in-rivers",
    question: "भारत की प्रमुख नदियाँ / Major Rivers of India",
    keywords: ["river", "nadi", "नदी", "नदियां", "ganga", "गंगा", "yamuna", "यमुना", "brahmaputra", "ब्रह्मपुत्र", "godavari", "गोदावरी", "longest", "सबसे लंबी"],
    answer: "भारत की सबसे लंबी नदी गंगा (2,525 किमी) है जो गंगोत्री (उत्तराखंड) से निकलती है। प्रायद्वीपीय (दक्षिण) भारत की सबसे लंबी नदी गोदावरी (दक्षिण गंगा) है। अन्य प्रमुख नदियाँ: यमुना, सिंधु, ब्रह्मपुत्र, नर्मदा, कृष्णा, कावेरी और महानदी।",
    category: "Geography",
  },
  {
    id: "in-capitals-north",
    question: "उत्तर व मध्य भारत के राज्यों की राजधानियाँ / North & Central India Capitals",
    keywords: ["capital", "rajdhani", "राजधानी", "bihar", "बिहार", "mp", "मध्य प्रदेश", "rajasthan", "राजस्थान", "punjab", "पंजाब", "haryana", "हरियाणा", "uttarakhand", "उत्तराखंड", "jharkhand", "झारखंड", "gujarat", "गुजरात"],
    answer: "प्रमुख राज्य व राजधानियाँ: उत्तर प्रदेश — लखनऊ, बिहार — पटना, मध्य प्रदेश — भोपाल, राजस्थान — जयपुर, गुजरात — गांधीनगर, महाराष्ट्र — मुंबई, पंजाब व हरियाणा — चंडीगढ़, उत्तराखंड — देहरादून (शीतकालीन)/गैरसैंण, झारखंड — रांची, छत्तीसगढ़ — रायपुर।",
    category: "India GK",
  },
  {
    id: "in-capitals-south-east",
    question: "दक्षिण व पूर्व भारत के राज्यों की राजधानियाँ / South & East India Capitals",
    keywords: ["capital", "rajdhani", "राजधानी", "tamil", "nadu", "kerala", "karnataka", "telangana", "andhra", "bengal", "odisha", "assam", "तमिलनाडु", "केरल", "कर्नाटक", "बंगाल", "ओडिशा", "असम"],
    answer: "दक्षिण व पूर्व भारत की राजधानियाँ: पश्चिम बंगाल — कोलकाता, ओडिशा — भुवनेश्वर, असम — दिसपुर, तमिलनाडु — चेन्नई, केरल — तिरुवनंतपुरम, कर्नाटक — बेंगलुरु, तेलंगाना — हैदराबाद, आंध्र प्रदेश — अमरावती, गोवा — पणजी।",
    category: "India GK",
  },
  {
    id: "in-taj-mahal",
    question: "ताजमहल कहाँ है और किसने बनवाया था? / Taj Mahal facts",
    keywords: ["taj", "mahal", "ताजमहल", "ताज", "महल", "agra", "आगरा", "shah jahan", "शाहजहाँ", "mumtaz", "मुमताज", "wonder"],
    answer: "ताजमहल उत्तर प्रदेश के आगरा शहर में यमुना नदी के किनारे स्थित है। इसे मुगल सम्राट शाहजहाँ ने अपनी पत्नी मुमताज महल की याद में बनवाया था (1632–1653)। यह सफेद संगमरमर से बना विश्व के 7 अजूबों में से एक और UNESCO विश्व धरोहर स्थल है।",
    category: "India Monuments",
  },
  {
    id: "in-india-gate",
    question: "इंडिया गेट कहाँ है और क्यों बनवाया गया? / India Gate",
    keywords: ["india", "gate", "इंडिया", "गेट", "delhi", "दिल्ली", "war", "memorial", "amar jawan"],
    answer: "इंडिया गेट नई दिल्ली के कर्तव्य पथ पर स्थित एक ऐतिहासिक युद्ध स्मारक है। इसे प्रथम विश्व युद्ध व तीसरे एंग्लो-अफगान युद्ध में शहीद हुए भारतीय सैनिकों की स्मृति में एडविन लुटियंस ने डिज़ाइन किया था (1921–1931)।",
    category: "India Monuments",
  },
  {
    id: "in-red-fort",
    question: "लाल किला कहाँ है और किसने बनवाया? / Red Fort (Lal Qila)",
    keywords: ["red", "fort", "lal", "qila", "लाल", "किला", "delhi", "दिल्ली", "shah jahan", "independence"],
    answer: "लाल किला नई दिल्ली में स्थित है। इसे मुगल सम्राट शाहजहाँ ने 1638–1648 के बीच लाल बलुआ पत्थर से बनवाया था। हर वर्ष 15 अगस्त को प्रधानमंत्री यहीं से तिरंगा फहराकर देश को संबोधित करते हैं।",
    category: "India Monuments",
  },
  {
    id: "in-state-boards",
    question: "भारत के प्रमुख कक्षा 10 और 12 बोर्ड कौन से हैं? / Indian State Boards",
    keywords: ["board", "upmsp", "cbse", "icse", "bseb", "mpbse", "rbse", "msbshse", "gseb", "बोर्ड", "up board", "bihar board", "state board"],
    answer: "भारत के प्रमुख शिक्षा बोर्ड: CBSE (केंद्रीय), CISCE/ICSE-ISC, UP Board (UPMSP, प्रयागराज), बिहार बोर्ड (BSEB, पटना), MP Board (MPBSE, भोपाल), राजस्थान (RBSE, अजमेर), महाराष्ट्र (MSBSHSE, पुणे), गुजरात (GSEB), पश्चिम बंगाल (WBBSE/WBCHSE), हरियाणा (HBSE), पंजाब (PSEB), झारखंड (JAC), तमिलनाडु (TNDGE), कर्नाटक (KSEAB) व केरल (KBPE)।",
    category: "Education",
  },
  {
    id: "in-physics-ohm",
    question: "ओम का नियम क्या है? / What is Ohm's Law?",
    keywords: ["ohm", "law", "ओम", "नियम", "resistance", "प्रतिरोध", "voltage", "विभवांतर", "current", "धारा", "physics"],
    answer: "ओम का नियम: स्थिर ताप व भौतिक अवस्था में किसी चालक से प्रवाहित विद्युत धारा (I), उसके सिरों के बीच लगाए गए विभवांतर (V) के अनुक्रमानुपाती होती है। सूत्र: V = I × R। जहाँ R प्रतिरोध है और इसका SI मात्रक ओम (Ω) होता है।",
    category: "Physics",
  },
  {
    id: "in-science-photosynthesis",
    question: "प्रकाश संश्लेषण क्या है? / Photosynthesis",
    keywords: ["photosynthesis", "prakash", "sanshleshan", "प्रकाश", "संश्लेषण", "chlorophyll", "क्लोरोफिल", "glucose", "plant"],
    answer: "प्रकाश संश्लेषण वह प्रक्रिया है जिसमें हरे पौधे सूर्य के प्रकाश और क्लोरोफिल की उपस्थिति में CO₂ तथा जल (H₂O) से ग्लूकोज़ (भोजन) और ऑक्सीजन (O₂) बनाते हैं। समीकरण: 6CO₂ + 12H₂O → C₆H₁₂O₆ + 6O₂ + 6H₂O।",
    category: "Biology",
  },
  {
    id: "in-freedom-fighters",
    question: "भारत के प्रमुख स्वतंत्रता सेनानी व नारे / Freedom Fighters & Slogans",
    keywords: ["freedom", "swatantrata", "स्वतंत्रता", "gandhi", "गांधी", "bhagat", "singh", "भगत सिंह", "bose", "बोस", "nehru", "नेहरू", "patel", "पटेल", "slogan", "नारा"],
    answer: "प्रमुख नारे: 'करो या मरो' — महात्मा गांधी, 'तुम मुझे खून दो, मैं तुम्हें आज़ादी दूँगा' — नेताजी सुभाष चंद्र बोस, 'इंकलाब ज़िंदाबाद' — भगत सिंह, 'स्वराज मेरा जन्मसिद्ध अधिकार है' — बाल गंगाधर तिलक, 'सारे जहाँ से अच्छा' — इक़बाल, 'जय जवान जय किसान' — लाल बहादुर शास्त्री।",
    category: "History",
  },
  {
    id: "in-history-timeline",
    question: "भारत के इतिहास की महत्वपूर्ण तिथियाँ / Important Indian History Dates",
    keywords: ["history", "itihas", "इतिहास", "1857", "1947", "independence", "आजादी", "panipat", "पानीपत", "quit", "india", "dandi", "दांडी", "jallianwala"],
    answer: "प्रमुख ऐतिहासिक वर्ष: 1526 — पानीपत का प्रथम युद्ध (बाबर), 1857 — प्रथम स्वतंत्रता संग्राम, 1885 — भारतीय राष्ट्रीय कांग्रेस की स्थापना, 1919 — जलियांवाला बाग हत्याकांड, 1930 — दांडी मार्च, 1942 — भारत छोड़ो आंदोलन, 15 अगस्त 1947 — भारत स्वतंत्र हुआ।",
    category: "History",
  },
  {
    id: "in-monuments",
    question: "भारत के प्रमुख ऐतिहासिक स्मारक / Famous Monuments of India",
    keywords: ["taj", "mahal", "ताजमहल", "india", "gate", "इंडिया गेट", "red", "fort", "लाल किला", "qutub", "minar", "कुतुब", "monument", "स्मारक", "charminar", "konark", "ajanta"],
    answer: "प्रमुख भारतीय स्मारक: ताजमहल (आगरा, शाहजहाँ द्वारा निर्मित), लाल किला व कुतुब मीनार व इंडिया गेट (दिल्ली), हवा महल (जयपुर), चारमीनार (हैदराबाद), गेटवे ऑफ इंडिया (मुंबई), कोणार्क सूर्य मंदिर (ओडिशा), काशी विश्वनाथ मंदिर (वाराणसी), स्वर्ण मंदिर (अमृतसर)।",
    category: "India GK",
  },
  // World Geography & GK
  {
    id: "world-continents-oceans",
    question: "विश्व में कितने महाद्वीप और महासागर हैं? / Continents and Oceans",
    keywords: ["continent", "mahadweep", "महाद्वीप", "ocean", "mahasagar", "महासागर", "world", "vishwa", "विश्व", "duniya", "दुनिया", "pacific", "प्रशांत", "asia", "एशिया"],
    answer: "विश्व में 7 महाद्वीप हैं: एशिया (सबसे बड़ा), अफ्रीका, उत्तरी अमेरिका, दक्षिणी अमेरिका, अंटार्कटिका, यूरोप और ऑस्ट्रेलिया (सबसे छोटा)। 5 महासागर हैं: प्रशांत (सबसे बड़ा व गहरा), अटलांटिक, हिंद, दक्षिणी (अंटार्कटिक) और आर्कटिक महासागर।",
    category: "World GK",
  },
  {
    id: "world-superlatives",
    question: "विश्व में सबसे बड़ा, ऊँचा और लंबा / World Superlatives GK",
    keywords: ["largest", "longest", "highest", "tallest", "smallest", "deepest", "everest", "एवरेस्ट", "nile", "नील", "amazon", "अमेजन", "sahara", "सहारा", "mariana", "मारियाना", "russia", "रूस", "vatican"],
    answer: "विश्व के प्रमुख रिकॉर्ड: सबसे ऊँचा पर्वत — माउंट एवरेस्ट (8,848.86 मी.), सबसे लंबी नदी — नील नदी (अफ्रीका), सबसे चौड़ी/अधिक जल वाली नदी — अमेज़न, सबसे बड़ा मरुस्थल — सहारा (अफ्रीका), सबसे बड़ा देश (क्षेत्रफल) — रूस, सबसे छोटा देश — वेटिकन सिटी, सबसे गहरा स्थान — मारियाना ट्रेंच।",
    category: "World GK",
  },
  {
    id: "world-capitals",
    question: "दुनिया के प्रमुख देशों की राजधानियाँ / World Countries & Capitals",
    keywords: ["world", "country", "desh", "देश", "capital", "rajdhani", "राजधानी", "usa", "uk", "japan", "china", "russia", "france", "germany", "nepal", "sri lanka", "bangladesh", "pakistan", "australia"],
    answer: "प्रमुख देशों की राजधानियाँ: अमेरिका — वाशिंगटन डी.सी., ब्रिटेन — लंदन, जापान — टोक्यो, चीन — बीजिंग, रूस — मॉस्को, फ्रांस — पेरिस, जर्मनी — बर्लिन, ऑस्ट्रेलिया — कैनबरा, नेपाल — काठमांडू, श्रीलंका — श्री जयवर्धनेपुरा कोट्टे, बांग्लादेश — ढाका, भूटान — थिम्पू।",
    category: "World GK",
  },
  {
    id: "world-solar-system",
    question: "सौरमंडल (Solar System) के ग्रह व मुख्य तथ्य",
    keywords: ["solar", "system", "planet", "grah", "ग्रह", "सौरमंडल", "sun", "सूर्य", "jupiter", "बृहस्पति", "mars", "मंगल", "venus", "शुक्र", "earth", "पृथ्वी", "mercury", "बुध", "saturn", "शनि"],
    answer: "सौरमंडल में 8 ग्रह हैं (सूर्य से क्रम): बुध (सबसे छोटा व निकटतम), शुक्र (सबसे गर्म व चमकीला / भोर का तारा), पृथ्वी (नीला ग्रह), मंगल (लाल ग्रह), बृहस्पति (सबसे बड़ा ग्रह), शनि (छल्लों वाला ग्रह), अरुण और वरुण (सबसे ठंडा व दूरस्थ)।",
    category: "Science",
  },
  // Science & Human Body
  {
    id: "sci-human-body",
    question: "मानव शरीर के महत्वपूर्ण तथ्य / Human Body GK",
    keywords: ["human", "body", "manav", "sharir", "मानव", "शरीर", "bones", "हड्डियाँ", "हड्डी", "blood", "रक्त", "heart", "हृदय", "brain", "मस्तिष्क", "chromosome", "गुणसूत्र"],
    answer: "मानव शरीर के प्रमुख तथ्य: कुल हड्डियाँ — 206 (नवजात में ~300), सबसे बड़ी हड्डी — फीमर (जाँघ), सबसे छोटी हड्डी — स्टेपीज़ (कान), कुल गुणसूत्र — 46 (23 जोड़े), सामान्य तापमान — 37°C (98.6°F), सामान्य रक्तचाप — 120/80 mmHg, हृदय की धड़कन — लगभग 72 बार/मिनट, सर्वदाता रक्त समूह — O-, सर्वग्राही — AB+।",
    category: "Biology",
  },
  {
    id: "sci-vitamins",
    question: "विटामिन और उनकी कमी से होने वाले रोग / Vitamins & Deficiency Diseases",
    keywords: ["vitamin", "विटामिन", "deficiency", "disease", "rog", "रोग", "scurvy", "rickets", "beriberi", "night blindness", "रतौंधी"],
    answer: "विटामिन व कमी से रोग: Vitamin A — रतौंधी, Vitamin B1 — बेरी-बेरी, Vitamin C — स्कर्वी, Vitamin D — रिकेट्स (सूखा रोग), Vitamin E — प्रजनन क्षमता में कमी, Vitamin K — रक्त का थक्का न जमना।",
    category: "Biology",
  },
  {
    id: "sci-si-units",
    question: "भौतिक विज्ञान की प्रमुख SI इकाइयाँ / SI Units Physics",
    keywords: ["si", "unit", "matrak", "मात्रक", "इकाई", "force", "बल", "newton", "न्यूटन", "energy", "ऊर्जा", "joule", "power", "watt", "pressure", "pascal", "current", "ampere", "voltage"],
    answer: "प्रमुख SI मात्रक: बल — न्यूटन (N), कार्य/ऊर्जा — जूल (J), शक्ति — वाट (W), दाब — पास्कल (Pa), विद्युत धारा — एम्पियर (A), विभवांतर — वोल्ट (V), प्रतिरोध — ओम (Ω), आवृत्ति — हर्ट्ज़ (Hz), दूरी — मीटर (m), द्रव्यमान — किलोग्राम (kg), समय — सेकंड (s)।",
    category: "Physics",
  },
  {
    id: "sci-newton-laws",
    question: "न्यूटन के गति के तीनों नियम / Newton's Laws of Motion",
    keywords: ["newton", "न्यूटन", "law", "laws", "motion", "gati", "गति", "niyam", "नियम", "inertia", "जड़त्व", "f=ma", "action", "reaction"],
    answer: "न्यूटन के गति के तीन नियम: (1) जड़त्व का नियम — जब तक बाह्य बल न लगे, वस्तु अपनी स्थिति बनाए रखती है। (2) F = m × a — बल वस्तु के द्रव्यमान और त्वरण के गुणनफल के बराबर होता है। (3) क्रिया-प्रतिक्रिया का नियम — हर क्रिया की बराबर और विपरीत प्रतिक्रिया होती है।",
    category: "Physics",
  },
  {
    id: "sci-ohms-law",
    question: "ओम का नियम (Ohm's Law) क्या है?",
    keywords: ["ohm", "ओम", "law", "niyam", "नियम", "v=ir", "resistance", "प्रतिरोध", "current", "voltage", "विद्युत"],
    answer: "ओम का नियम: स्थिर ताप पर किसी चालक से प्रवाहित विद्युत धारा (I), उसके सिरों के बीच के विभवांतर (V) के समानुपाती होती है। सूत्र: V = I × R (जहाँ R प्रतिरोध है, मात्रक ओम Ω)।",
    category: "Physics",
  },
  {
    id: "sci-photosynthesis",
    question: "प्रकाश संश्लेषण (Photosynthesis) क्या है?",
    keywords: ["photosynthesis", "प्रकाश", "संश्लेषण", "chlorophyll", "क्लोरोफिल", "plant", "पौधे", "oxygen", "ऑक्सीजन", "glucose"],
    answer: "प्रकाश संश्लेषण वह प्रक्रिया है जिसमें हरे पौधे सूर्य के प्रकाश, क्लोरोफिल, जल (H2O) और कार्बन डाइऑक्साइड (CO2) की सहायता से ग्लूकोज़ (भोजन) बनाते हैं और ऑक्सीजन (O2) गैस छोड़ते हैं। समीकरण: 6CO2 + 6H2O → C6H12O6 + 6O2।",
    category: "Biology",
  },
  {
    id: "sci-isro",
    question: "ISRO और भारत के प्रमुख अंतरिक्ष मिशन / Space & ISRO GK",
    keywords: ["isro", "इसरो", "chandrayaan", "चंद्रयान", "mangalyaan", "मंगलयान", "aditya", "आदित्य", "space", "अंतरिक्ष", "rocket", "nasa"],
    answer: "ISRO (भारतीय अंतरिक्ष अनुसंधान संगठन) की स्थापना 15 अगस्त 1969 को हुई; मुख्यालय बेंगलुरु में है। प्रमुख मिशन: आर्यभट्ट (1975 — पहला उपग्रह), चंद्रयान-1 (2008), मंगलयान (2013), चंद्रयान-3 (23 अगस्त 2023 — चंद्रमा के दक्षिणी ध्रुव पर सफल लैंडिंग), आदित्य-L1 (सूर्य मिशन)।",
    category: "Science & Tech",
  },
  // Chemistry Core
  {
    id: "chem-ph-scale",
    question: "pH स्केल और सामान्य पदार्थों के pH मान / pH Scale",
    keywords: ["ph", "acid", "aml", "अम्ल", "base", "kshar", "क्षार", "neutral", "उदासीन", "water", "blood", "lemon"],
    answer: "pH स्केल 0 से 14 तक होता है: pH < 7 अम्लीय (Acidic), pH = 7 उदासीन (शुद्ध जल), pH > 7 क्षारीय (Basic)। प्रमुख मान: नींबू रस ~2.2, सिरका ~3, दूध ~6.5, मानव रक्त ~7.4, समुद्री जल ~8.1।",
    category: "Chemistry",
  },
  {
    id: "chem-formulas",
    question: "महत्वपूर्ण रासायनिक सूत्र / Important Chemical Formulas",
    keywords: ["chemical", "formula", "rasayanik", "sutra", "रासायनिक", "सूत्र", "baking", "soda", "washing", "bleaching", "salt", "नमक", "जल", "water", "h2o", "nacl"],
    answer: "महत्वपूर्ण सूत्र: जल — H2O, साधारण नमक — NaCl, बेकिंग सोडा — NaHCO3, धोने का सोडा — Na2CO3·10H2O, ब्लीचिंग पाउडर — CaOCl2, बुझा चूना — Ca(OH)2, बिना बुझा चूना — CaO, ग्लूकोज़ — C6H12O6, सल्फ्यूरिक अम्ल — H2SO4।",
    category: "Chemistry",
  },
  // Computer, Math & Awards
  {
    id: "tech-computer-basics",
    question: "कंप्यूटर की मूल जानकारी और फुल फॉर्म / Computer GK",
    keywords: ["computer", "कंप्यूटर", "cpu", "ram", "rom", "www", "http", "internet", "ai", "charles", "babbage", "full form"],
    answer: "कंप्यूटर के जनक चार्ल्स बैबेज हैं। मुख्य फुल फॉर्म: CPU — Central Processing Unit, RAM — Random Access Memory, ROM — Read Only Memory, HTTP — Hypertext Transfer Protocol, WWW — World Wide Web, AI — Artificial Intelligence, PDF — Portable Document Format।",
    category: "Computer & Tech",
  },
  {
    id: "math-core-formulas",
    question: "गणित के महत्वपूर्ण सूत्र / Important Maths Formulas",
    keywords: ["math", "maths", "ganit", "गणित", "formula", "sutra", "सूत्र", "pythagoras", "पाइथागोरस", "circle", "वृत्त", "area", "क्षेत्रफल", "quadratic", "द्विघात"],
    answer: "प्रमुख गणित सूत्र: (a+b)² = a² + 2ab + b², (a-b)² = a² - 2ab + b², a²-b² = (a-b)(a+b), पाइथागोरस प्रमेय: कर्ण² = लंब² + आधार², वृत्त का क्षेत्रफल = πr², परिधि = 2πr, त्रिभुज का क्षेत्रफल = ½ × आधार × ऊँचाई, द्विघात सूत्र: x = (-b ± √(b²-4ac)) / 2a।",
    category: "Mathematics",
  },
  {
    id: "gk-important-days",
    question: "भारत व विश्व के महत्वपूर्ण दिवस / Important Days GK",
    keywords: ["day", "diwas", "दिवस", "environment", "पर्यावरण", "yoga", "योग", "science", "विज्ञान", "teacher", "शिक्षक", "earth", "पृथ्वी", "republic", "independence"],
    answer: "प्रमुख दिवस: 26 जनवरी — गणतंत्र दिवस, 28 फरवरी — राष्ट्रीय विज्ञान दिवस, 22 अप्रैल — पृथ्वी दिवस, 5 जून — विश्व पर्यावरण दिवस, 21 जून — अंतरराष्ट्रीय योग दिवस, 15 अगस्त — स्वतंत्रता दिवस, 5 सितंबर — शिक्षक दिवस, 14 नवंबर — बाल दिवस, 10 दिसंबर — मानवाधिकार दिवस।",
    category: "General Knowledge",
  },
  {
    id: "gk-awards-sports",
    question: "भारत व विश्व के सर्वोच्च पुरस्कार और खेल GK / Awards & Sports",
    keywords: ["award", "puraskar", "पुरस्कार", "bharat ratna", "भारत रत्न", "nobel", "नोबेल", "olympic", "ओलंपिक", "cricket", "क्रिकेट", "hockey", "हॉकी"],
    answer: "सर्वोच्च सम्मान: भारत का सर्वोच्च नागरिक सम्मान — भारत रत्न (1954 में शुरू)। विश्व का प्रसिद्ध सम्मान — नोबेल पुरस्कार (6 क्षेत्र)। खेलों में सर्वोच्च भारतीय सम्मान — मेजर ध्यानचंद खेल रत्न पुरस्कार। राष्ट्रीय खेल दिवस 29 अगस्त (मेजर ध्यानचंद जन्मदिवस) को मनाया जाता है।",
    category: "Awards & Sports",
  },
  {
    id: "gk-un-orgs",
    question: "संयुक्त राष्ट्र (UN) व प्रमुख अंतरराष्ट्रीय संगठन",
    keywords: ["un", "united nations", "who", "unesco", "unicef", "world bank", "imf", "headquarters", "मुख्यालय", "संगठन"],
    answer: "प्रमुख अंतरराष्ट्रीय संगठन व मुख्यालय: UN (संयुक्त राष्ट्र) — न्यूयॉर्क (स्थापना 24 अक्टूबर 1945), WHO — जिनेवा, UNESCO — पेरिस, UNICEF — न्यूयॉर्क, IMF व World Bank — वाशिंगटन डी.सी., अंतर्राष्ट्रीय न्यायालय (ICJ) — द हेग (नीदरलैंड)।",
    category: "World GK",
  },
];

let learnedCache: KnowledgeCacheEntry[] | null = null;

function buildBuiltinEntries(): KnowledgeCacheEntry[] {
  const now = "2026-01-01T00:00:00.000Z";
  return BUILTIN_SEED.map((item) => ({
    id: item.id,
    question: item.question,
    normalizedQuery: normalizeText(item.question),
    keywords: Array.from(new Set([...item.keywords.map(normalizeText), ...extractKeywords(item.question)])).filter(Boolean),
    answer: item.answer,
    language: "Hindi",
    category: item.category,
    source: "builtin",
    hits: 0,
    createdAt: now,
    updatedAt: now,
  }));
}

const BUILTIN_ENTRIES = buildBuiltinEntries();

function loadLearnedCache(): KnowledgeCacheEntry[] {
  if (learnedCache) return learnedCache;
  learnedCache = [];
  for (const candidate of [PRIMARY_FILE, MIRROR_FILE]) {
    try {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, "utf8"));
        if (Array.isArray(parsed?.entries)) {
          learnedCache = parsed.entries.filter(
            (e: any) =>
              e &&
              typeof e.id === "string" &&
              typeof e.question === "string" &&
              typeof e.answer === "string"
          );
          break;
        }
      }
    } catch {
      // Try mirror fallback
    }
  }
  return learnedCache;
}

function persistLearnedCache(entries: KnowledgeCacheEntry[]): void {
  try {
    ensureDirs();
    const payload = JSON.stringify({ updatedAt: new Date().toISOString(), entries }, null, 2);
    fs.writeFileSync(PRIMARY_FILE, payload, { mode: 0o600 });
    fs.writeFileSync(MIRROR_FILE, payload, { mode: 0o600 });
  } catch (err) {
    console.warn("Could not persist auto-knowledge cache:", (err as Error)?.message);
  }
}

function scoreMatch(entry: KnowledgeCacheEntry, normQuery: string, queryKeywords: string[]): number {
  if (!normQuery) return 0;
  if (entry.normalizedQuery === normQuery) return 100;
  if (entry.normalizedQuery.includes(normQuery) && normQuery.length >= 8) return 85;
  if (queryKeywords.length === 0) return 0;

  let hits = 0;
  for (const qk of queryKeywords) {
    if (entry.keywords.includes(qk)) {
      hits += 1;
    } else if (qk.length >= 4 && entry.keywords.some((ek) => ek.includes(qk) || qk.includes(ek))) {
      hits += 0.65;
    }
  }
  const ratio = hits / Math.max(1, queryKeywords.length);
  if (entry.source === "gemini-learned") {
    return ratio >= 0.72 && hits >= 2 ? ratio * 90 : 0;
  }
  // Built-in entries match well with 2+ keywords or strong single-topic keyword match
  if (hits >= 2 && ratio >= 0.45) return ratio * 82 + hits * 4;
  if (hits >= 1 && queryKeywords.length <= 2 && ratio >= 0.5) return 55;
  return 0;
}

export function lookupAutoKnowledge(query: string): KnowledgeCacheEntry | null {
  const normQuery = normalizeText(query);
  if (normQuery.length < 3) return null;
  const queryKeywords = extractKeywords(query);
  const learned = loadLearnedCache();
  const pool = [...learned, ...BUILTIN_ENTRIES];

  let best: KnowledgeCacheEntry | null = null;
  let bestScore = 0;
  for (const entry of pool) {
    const score = scoreMatch(entry, normQuery, queryKeywords);
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  if (!best || bestScore < 50) return null;

  if (best.source === "gemini-learned") {
    best.hits = (best.hits || 0) + 1;
    best.updatedAt = new Date().toISOString();
    persistLearnedCache(learned);
  }
  return best;
}

function shouldCacheQuestionAnswer(question: string, answer: string): boolean {
  const q = String(question || "").trim();
  const a = String(answer || "").trim();
  if (q.length < 6 || q.length > 400) return false;
  if (a.length < 24 || a.length > 2500) return false;
  // Never cache time-sensitive live/weather/price/personal/error messages
  if (/(error|sorry|quota|rate limit|api key|429|try again|unavailable|offline)/i.test(a)) return false;
  if (/(mera naam|my name|meri photo|my photo|aaj ka mausam|weather right now|live score|share price|bitcoin price|smart board chalu|open whiteboard|password|token)/i.test(q)) {
    return false;
  }
  return true;
}

export function recordAutoKnowledge(params: {
  question: string;
  answer: string;
  language?: string;
  category?: string;
}): KnowledgeCacheEntry | null {
  if (!shouldCacheQuestionAnswer(params.question, params.answer)) return null;
  const normQuery = normalizeText(params.question);
  if (normQuery.length < 5) return null;
  const keywords = extractKeywords(params.question);
  if (keywords.length === 0) return null;

  const learned = loadLearnedCache();
  const existing = learned.find((e) => e.normalizedQuery === normQuery);
  const now = new Date().toISOString();

  if (existing) {
    existing.answer = params.answer.trim().slice(0, 2200);
    existing.language = String(params.language || existing.language || "Hindi").slice(0, 40);
    existing.updatedAt = now;
    existing.hits = (existing.hits || 0) + 1;
    persistLearnedCache(learned);
    return existing;
  }

  const entry: KnowledgeCacheEntry = {
    id: `kb_${crypto.createHash("sha1").update(normQuery).digest("hex").slice(0, 12)}`,
    question: params.question.trim().slice(0, 280),
    normalizedQuery: normQuery,
    keywords,
    answer: params.answer.trim().slice(0, 2200),
    language: String(params.language || "Hindi").slice(0, 40),
    category: String(params.category || "Auto-Learned").slice(0, 60),
    source: "gemini-learned",
    hits: 1,
    createdAt: now,
    updatedAt: now,
  };

  learned.unshift(entry);
  if (learned.length > MAX_LEARNED_ENTRIES) {
    learned.length = MAX_LEARNED_ENTRIES;
  }
  persistLearnedCache(learned);
  return entry;
}

export function getAutoKnowledgePack() {
  const learned = loadLearnedCache();
  return {
    builtinCount: BUILTIN_ENTRIES.length,
    learnedCount: learned.length,
    totalCount: BUILTIN_ENTRIES.length + learned.length,
    entries: [...BUILTIN_ENTRIES, ...learned.slice(0, 350)].map((e) => ({
      id: e.id,
      question: e.question,
      keywords: e.keywords,
      answer: e.answer,
      category: e.category,
      source: e.source,
      hits: e.hits,
    })),
  };
}

export function listAdminAutoKnowledge() {
  const learned = loadLearnedCache();
  return {
    builtinCount: BUILTIN_ENTRIES.length,
    learnedCount: learned.length,
    totalCount: BUILTIN_ENTRIES.length + learned.length,
    totalHits: learned.reduce((sum, e) => sum + (e.hits || 0), 0),
    learned: learned.slice(0, 300),
    builtinSampleCount: BUILTIN_ENTRIES.length,
  };
}

export function deleteAutoKnowledgeItem(id: string): boolean {
  const learned = loadLearnedCache();
  const idx = learned.findIndex((e) => e.id === id);
  if (idx === -1) return false;
  learned.splice(idx, 1);
  persistLearnedCache(learned);
  return true;
}
