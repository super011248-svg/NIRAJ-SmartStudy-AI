import crypto from "crypto";
import fs from "fs";
import path from "path";
import { CLASS_12_DRIVE_STUDY_NOTES } from "../src/data/class12DrivePdfs.ts";

export type StudyNoteItemType = "note" | "pyq";

export interface StudyNoteLibraryItem {
  id: string;
  type: StudyNoteItemType;
  classLevel: string; // e.g., "Class 10", "Class 12", "Class 9", "Class 11", "Competitive"
  subject: string;
  chapter: string;
  title: string;
  yearLabel?: string; // e.g., "2024 Board Pattern", "Past 5 Years PYQ Set"
  board?: string; // e.g., "UP Board / CBSE"
  summary: string;
  content: string;
  keyPoints: string[];
  pdfUrl?: string;
  pdfFileName?: string;
  pdfOriginalName?: string;
  pdfSizeBytes?: number;
  fileUrl?: string;
  fileName?: string;
  originalFileName?: string;
  fileSizeBytes?: number;
  mimeType?: string;
  fileExt?: string;
  uploadedByUid?: string;
  uploadedByName?: string;
  builtIn: boolean;
  createdAt: string;
  updatedAt?: string;
}

const DATA_ROOT = path.resolve(process.cwd(), "data", "study-notes");
const MIRROR_ROOT = path.resolve(process.cwd(), ".data", "study-notes");
const METADATA_NAME = "items.json";
const HIDDEN_BUILTINS_NAME = "hidden-builtins.json";
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB max per legacy base64 PDF
export const MAX_NOTE_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB max per uploaded Study Note file
const SAFE_PDF_FILENAME_RE = /^sn_[a-zA-Z0-9_-]{6,64}\.pdf$/;
const SAFE_UPLOAD_FILENAME_RE = /^sn_[a-zA-Z0-9_-]{6,64}\.(pdf|doc|docx|png|jpg|jpeg|webp)$/i;

const ALLOWED_NOTE_EXTENSIONS: Record<string, string> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

function ensureDirs(): void {
  fs.mkdirSync(DATA_ROOT, { recursive: true });
  fs.mkdirSync(MIRROR_ROOT, { recursive: true });
}

function assertWithinDir(baseDir: string, targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error("Path traversal blocked.");
  }
  return resolved;
}

function readJsonMirror<T>(fileName: string, fallback: T): T {
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const fullPath = path.resolve(dir, fileName);
      if (fs.existsSync(fullPath)) {
        return JSON.parse(fs.readFileSync(fullPath, "utf8")) as T;
      }
    } catch {
      // continue to mirror
    }
  }
  return fallback;
}

function writeJsonMirror(fileName: string, data: unknown): void {
  ensureDirs();
  const payload = JSON.stringify(data, null, 2);
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const target = path.resolve(dir, fileName);
      const tmp = `${target}.tmp`;
      fs.writeFileSync(tmp, payload, { encoding: "utf8", mode: 0o600 });
      fs.renameSync(tmp, target);
    } catch {
      // best-effort mirror
    }
  }
}

export function validatePdfDataUrl(dataUrl: string): { buffer: Buffer } {
  if (typeof dataUrl !== "string" || !dataUrl.trim()) {
    throw new Error("PDF file data is empty.");
  }
  const match = dataUrl
    .trim()
    .match(/^data:application\/(?:pdf|x-pdf|octet-stream);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new Error("Only valid PDF files (.pdf) are allowed.");
  }
  const base64Clean = match[1].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Clean, "base64");
  if (buffer.length < 8) {
    throw new Error("Uploaded PDF file is empty or corrupted.");
  }
  if (buffer.length > MAX_PDF_BYTES) {
    throw new Error("PDF size must be 10 MB or less.");
  }
  // Strict %PDF- magic bytes validation
  const header = buffer.subarray(0, 5).toString("ascii");
  if (header !== "%PDF-") {
    throw new Error("Invalid PDF file header. Please upload a real PDF document.");
  }
  return { buffer };
}

function sanitizeText(val: unknown, maxLen: number): string {
  return String(val || "").trim().slice(0, maxLen);
}

function parseKeyPoints(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((x) => String(x || "").trim().slice(0, 300))
      .filter((x) => x.length > 0)
      .slice(0, 20);
  }
  if (typeof raw === "string") {
    return raw
      .split(/\r?\n|;/)
      .map((x) => x.replace(/^[-•*\d.)\s]+/, "").trim().slice(0, 300))
      .filter((x) => x.length > 0)
      .slice(0, 20);
  }
  return [];
}

/**
 * Curated Built-in Study Notes (Class 10 & Class 12) + Board Previous Year Q&A Sets
 * Ready offline & online immediately; Admin can also upload custom notes/PDFs or delete any item.
 */
export const BUILT_IN_STUDY_NOTES: StudyNoteLibraryItem[] = [
  // ============ CLASS 10 — STUDY NOTES ============
  {
    id: "builtin_c10_sci_ch1",
    type: "note",
    classLevel: "Class 10",
    subject: "Science",
    chapter: "Ch 1: रासायनिक अभिक्रियाएँ एवं समीकरण (Chemical Reactions)",
    title: "Chemical Reactions & Equations — Complete Revision Notes",
    board: "UP Board / CBSE",
    summary: "रासायनिक समीकरण संतुलित करना, अभिक्रियाओं के 5 मुख्य प्रकार, ऑक्सीकरण-अपचयन (Redox), संक्षारण एवं विकृतगंधिता।",
    keyPoints: [
      "द्रव्यमान संरक्षण के नियम के अनुसार समीकरण को संतुलित करना अनिवार्य है।",
      "संयोजन (Combination): दो या अधिक पदार्थ मिलकर एक उत्पाद बनाते हैं (जैसे CaO + H₂O → Ca(OH)₂)।",
      "वियोजन (Decomposition): ऊष्मा, प्रकाश या विद्युत से एक पदार्थ का टूटना (AgCl → Ag + Cl₂)।",
      "रेडॉक्स (Redox): ऑक्सीकरण (O₂ जुड़ना/H₂ हटना) और अपचयन (H₂ जुड़ना/O₂ हटना) साथ-साथ होते हैं।",
      "विकृतगंधिता (Rancidity) रोकने हेतु चिप्स के पैकेट में नाइट्रोजन गैस भरी जाती है।",
    ],
    content: `### 1. रासायनिक अभिक्रिया (Chemical Reaction)
जब एक या अधिक पदार्थ मिलकर नए गुणधर्म वाले पदार्थ बनाते हैं, तो इसे रासायनिक अभिक्रिया कहते हैं।
संकेत: अवस्था में परिवर्तन, रंग परिवर्तन, गैस निकलना, तापमान में परिवर्तन।

### 2. अभिक्रियाओं के प्रमुख प्रकार
- **संयोजन (Combination):** CaO(s) + H₂O(l) → Ca(OH)₂(aq) + ऊष्मा (ऊष्माक्षेपी)
- **वियोजन (Decomposition):** 2FeSO₄(s) —(ऊष्मा)→ Fe₂O₃(s) + SO₂(g) + SO₃(g)
- **विस्थापन (Displacement):** Fe(s) + CuSO₄(aq) → FeSO₄(aq) + Cu(s)
- **द्विविस्थापन (Double Displacement):** Na₂SO₄ + BaCl₂ → BaSO₄↓ (सफेद अवक्षेप) + 2NaCl
- **उपचयन व अपचयन (Redox):** CuO + H₂ —(ऊष्मा)→ Cu + H₂O

### 3. दैनिक जीवन में प्रभाव
- **संक्षारण (Corrosion):** लोहे पर जंग लगना (Fe₂O₃·xH₂O), चाँदी का काला होना। बचाव: पेंट, तेल, गैल्वेनीकरण।
- **विकृतगंधिता (Rancidity):** वसा व तेल युक्त भोजन का ऑक्सीकरण। बचाव: एंटीऑक्सीडेंट, वायुरोधी डिब्बे, N₂ गैस।`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_c10_sci_ch10",
    type: "note",
    classLevel: "Class 10",
    subject: "Science",
    chapter: "Ch 10: प्रकाश — परावर्तन तथा अपवर्तन (Light)",
    title: "Reflection, Refraction, Mirrors & Lenses — Key Formula Notes",
    board: "UP Board / CBSE",
    summary: "दर्पण सूत्र, लेंस सूत्र, स्नेल का नियम, आवर्धन (Magnification) तथा अवतल/उत्तल दर्पण के सभी बोर्ड-महत्वपूर्ण उपयोग।",
    keyPoints: [
      "दर्पण सूत्र: 1/f = 1/v + 1/u  |  आवर्धन m = -v/u = h'/h",
      "लेंस सूत्र: 1/f = 1/v - 1/u  |  आवर्धन m = v/u = h'/h",
      "लेंस की क्षमता P = 1/f (मीटर में), मात्रक = डायोप्टर (D)",
      "स्नेल का नियम: sin i / sin r = n (अपवर्तनांक)",
      "अवतल दर्पण: हेडलाइट, दाढ़ी बनाने वाला दर्पण, दंत चिकित्सक; उत्तल दर्पण: वाहनों का पश्च-दृश्य दर्पण।",
    ],
    content: `### 1. परावर्तन के नियम
1. आपतन कोण (i) = परावर्तन कोण (r)
2. आपतित किरण, परावर्तित किरण एवं अभिलंब एक ही तल में होते हैं।

### 2. महत्वपूर्ण सूत्र (Sign Convention के साथ)
- **फोकस दूरी व वक्रता त्रिज्या:** f = R / 2
- **दर्पण सूत्र:** 1/f = 1/v + 1/u
- **लेंस सूत्र:** 1/f = 1/v - 1/u
- **अपवर्तनांक:** n = c / v (जहाँ c = 3 × 10⁸ m/s)
- **लेंस की क्षमता:** P = 1/f(m) = 100/f(cm)

### 3. बोर्ड टिप्स
- अवतल दर्पण/लेंस की फोकस दूरी **ऋणात्मक (-)** होती है।
- उत्तल दर्पण/लेंस की फोकस दूरी **धनात्मक (+)** होती है।
- वस्तु की दूरी (u) सदैव **ऋणात्मक (-)** ली जाती है।`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_c10_sci_ch12",
    type: "note",
    classLevel: "Class 10",
    subject: "Science",
    chapter: "Ch 12: विद्युत (Electricity)",
    title: "Ohm's Law, Resistance Combination & Power — Full Notes",
    board: "UP Board / CBSE",
    summary: "ओम का नियम, श्रेणीक्रम व समानांतर क्रम संयोजन, जूल का तापन नियम और विद्युत शक्ति/ऊर्जा के सभी सूत्र।",
    keyPoints: [
      "ओम का नियम: V = IR (नियत तापमान पर)।",
      "श्रेणीक्रम: R_s = R₁ + R₂ + R₃ (धारा I समान रहती है)।",
      "समानांतर क्रम: 1/R_p = 1/R₁ + 1/R₂ + 1/R₃ (विभवांतर V समान रहता है)।",
      "जूल का तापन नियम: H = I²Rt (हीटर, प्रेस, बल्ब में उपयोगी)।",
      "विद्युत शक्ति P = VI = I²R = V²/R  |  1 kWh = 3.6 × 10⁶ Joule।",
    ],
    content: `### 1. विद्युत धारा एवं विभवांतर
- धारा: I = Q / t (मात्रक: एम्पियर A)
- विभवांतर: V = W / Q (मात्रक: वोल्ट V)

### 2. ओम का नियम एवं प्रतिरोध
- **V = IR**, जहाँ R प्रतिरोध (मात्रक: ओम Ω)
- प्रतिरोध की निर्भरता: **R = ρ (L / A)** (लंबाई, अनुप्रस्थ काट का क्षेत्रफल, पदार्थ व ताप पर)

### 3. घरेलू परिपथ में समानांतर संयोजन क्यों?
1. सभी उपकरणों को समान वोल्टेज (220V) मिलता है।
2. एक उपकरण खराब होने पर बाकी काम करते रहते हैं।
3. कुल प्रतिरोध कम होता है।

### 4. ऊर्जा और मात्रक
- **1 Unit (1 kWh) = 3.6 × 10⁶ J**`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_c10_math_ch8",
    type: "note",
    classLevel: "Class 10",
    subject: "Mathematics",
    chapter: "Ch 8: त्रिकोणमिति का परिचय (Trigonometry)",
    title: "Trigonometry Ratios, Identities & Standard Table Notes",
    board: "UP Board / CBSE",
    summary: "सभी 6 त्रिकोणमितीय अनुपात, 0° से 90° तक की सारणी और तीनों प्रमुख सर्वसमिकाएँ (Identities) एक साथ।",
    keyPoints: [
      "sin²θ + cos²θ = 1",
      "1 + tan²θ = sec²θ",
      "1 + cot²θ = cosec²θ",
      "sin 30° = 1/2, sin 45° = 1/√2, sin 60° = √3/2, sin 90° = 1",
      "tan θ = sin θ / cos θ  तथा  cot θ = cos θ / sin θ",
    ],
    content: `### 1. समकोण त्रिभुज के अनुपात (लाल / कक्का)
- sin θ = लंब / कर्ण (P/H)
- cos θ = आधार / कर्ण (B/H)
- tan θ = लंब / आधार (P/B)
- cosec θ = 1/sin θ, sec θ = 1/cos θ, cot θ = 1/tan θ

### 2. मान सारणी (0° से 90°)
- **sin θ:** 0, 1/2, 1/√2, √3/2, 1
- **cos θ:** 1, √3/2, 1/√2, 1/2, 0
- **tan θ:** 0, 1/√3, 1, √3, ∞ (अपरिभाषित)

### 3. बोर्ड परीक्षा के 3 गोल्डन सूत्र
1. sin²θ + cos²θ = 1 ⇒ sin²θ = 1 - cos²θ
2. sec²θ - tan²θ = 1
3. cosec²θ - cot²θ = 1`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_c10_sst_ch1",
    type: "note",
    classLevel: "Class 10",
    subject: "Social Science",
    chapter: "इतिहास — भारत में राष्ट्रवाद (Nationalism in India)",
    title: "Gandhiji Movements, Dandi March & 1919–1932 Timeline",
    board: "UP Board / CBSE",
    summary: "चंपारण, असहयोग आंदोलन, चौरी-चौरा, दांडी यात्रा, सविनय अवज्ञा आंदोलन एवं पूना पैक्ट की क्रमबद्ध समय-रेखा।",
    keyPoints: [
      "1917: चंपारण सत्याग्रह (नील की खेती), 1918: खेड़ा व अहमदाबाद मिल आंदोलन।",
      "13 अप्रैल 1919: जलियाँवाला बाग हत्याकांड (अमृतसर, जनरल डायर)।",
      "1920: असहयोग आंदोलन प्रारंभ; 1922: चौरी-चौरा कांड के बाद स्थगित।",
      "1930: दांडी यात्रा (नमक सत्याग्रह) एवं सविनय अवज्ञा आंदोलन।",
      "1932: पूना पैक्ट (गांधीजी एवं डॉ. बी.आर. अम्बेडकर)।",
    ],
    content: `### प्रमुख घटनाएँ व कारण
- **रॉलेट एक्ट (1919):** बिना मुकदमे के 2 वर्ष तक जेल में डालने का कानून — इसे 'काला कानून' कहा गया।
- **असहयोग आंदोलन (1920):** विदेशी वस्तुओं का बहिष्कार, स्वदेशी व खादी को बढ़ावा।
- **दांडी मार्च (12 मार्च – 6 अप्रैल 1930):** साबरमती से दांडी (240 मील) तक 78 अनुयायियों के साथ यात्रा कर नमक कानून तोड़ा।
- **भारत छोड़ो आंदोलन (1942):** गांधीजी ने 'करो या मरो' का नारा दिया।`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },

  // ============ CLASS 12 — STUDY NOTES ============
  {
    id: "builtin_c12_phy_ch1",
    type: "note",
    classLevel: "Class 12",
    subject: "Physics",
    chapter: "Ch 1: वैद्युत आवेश तथा क्षेत्र (Electrostatics & Gauss Law)",
    title: "Coulomb's Law, Electric Dipole & Gauss Theorem Notes",
    board: "UP Board / CBSE",
    summary: "कूलॉम का नियम, विद्युत क्षेत्र की तीव्रता, द्विध्रुव आघूर्ण और गॉस की प्रमेय के बोर्ड-महत्वपूर्ण व्यंजक व मात्रक।",
    keyPoints: [
      "कूलॉम का नियम: F = (1/4πε₀) · (q₁q₂ / r²), जहाँ 1/4πε₀ = 9 × 10⁹ N·m²/C²",
      "ε₀ = 8.85 × 10⁻¹² C²/(N·m²)",
      "विद्युत द्विध्रुव आघूर्ण: p = q × 2l (मात्रक: C·m, दिशा: -q से +q की ओर)",
      "गॉस की प्रमेय: Φ = ∮ E·dA = q_in / ε₀",
      "अक्षीय स्थिति: E = (1/4πε₀)(2p/r³) | निरक्षीय स्थिति: E = (1/4πε₀)(p/r³)",
    ],
    content: `### 1. आवेश के मूल गुण
- **क्वांटमीकरण:** q = ±ne (e = 1.6 × 10⁻¹⁹ C)
- **संरक्षण:** आवेश न तो उत्पन्न किया जा सकता है न नष्ट।

### 2. कूलॉम का नियम एवं विद्युत क्षेत्र
- F = k (q₁q₂ / r²)
- विद्युत क्षेत्र: E = F / q₀ (मात्रक: N/C या V/m)

### 3. गॉस का नियम (Gauss's Law) — 5 Marks Favorite
किसी बंद पृष्ठ से गुजरने वाला कुल विद्युत फ्लक्स, उस पृष्ठ से परिबद्ध कुल आवेश (q) का **1/ε₀ गुना** होता है।
- अनंत लंबाई के सीधे आवेशित तार के कारण: **E = λ / (2πε₀r)**
- अनंत समतल चादर के कारण: **E = σ / (2ε₀)**`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_c12_chem_ch1",
    type: "note",
    classLevel: "Class 12",
    subject: "Chemistry",
    chapter: "Ch 1: विलयन (Solutions)",
    title: "Molarity, Raoult's Law, Henry's Law & Colligative Properties",
    board: "UP Board / CBSE",
    summary: "मोलरता-मोललता, राउल्ट का नियम, हेनरी का नियम, परासरण दाब और अणुसंख्यक गुणधर्म के सभी आवश्यक सूत्र।",
    keyPoints: [
      "मोलरता (M) = विलेय के मोल / विलयन का आयतन (लीटर में)",
      "मोललता (m) = विलेय के मोल / विलायक का द्रव्यमान (kg में) — ताप पर निर्भर नहीं!",
      "राउल्ट का नियम: P_A = P_A° · X_A",
      "हेनरी का नियम: p = K_H · x (ताप बढ़ने पर गैस की विलेयता घटती है)",
      "परासरण दाब: π = CRT (वॉन्ट हॉफ कारक सहित: π = iCRT)",
    ],
    content: `### 1. सांद्रता के सूत्र
- **मोल अंश (Mole Fraction):** X_A = n_A / (n_A + n_B) तथा X_A + X_B = 1
- **मोललता (m):** यह तापमान से अप्रभावित रहती है।

### 2. अणुसंख्यक गुणधर्म (Colligative Properties)
1. **वाष्प दाब का आपेक्षिक अवनमन:** (P° - P)/P° = X_B
2. **क्वथनांक का उन्नयन:** ΔT_b = K_b · m
3. **हिमांक का अवनमन:** ΔT_f = K_f · m
4. **परासरण दाब:** π = CRT`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_c12_bio_ch6",
    type: "note",
    classLevel: "Class 12",
    subject: "Biology",
    chapter: "Ch 6: वंशागति का आणविक आधार (DNA & RNA)",
    title: "DNA Double Helix, Replication, Transcription & Genetic Code",
    board: "UP Board / CBSE",
    summary: "वाटसन-क्रिक DNA मॉडल, अर्ध-संरक्षी प्रतिकृति, अनुलेखन (Transcription), अनुवाद और mRNA/tRNA/rRNA के कार्य।",
    keyPoints: [
      "DNA में क्षारक युग्मन: A=T (2 हाइड्रोजन बंध), G≡C (3 हाइड्रोजन बंध)।",
      "RNA में थाइमिन (T) के स्थान पर यूरेसिल (U) पाया जाता है।",
      "मेसेल्सन और स्टाल ने सिद्ध किया कि DNA प्रतिकृति अर्ध-संरक्षी (Semi-conservative) है।",
      "सेंट्रल डोग्मा: DNA → (अनुलेखन) → mRNA → (अनुवाद) → प्रोटीन।",
      "प्रारंभिक कोडॉन: AUG (मेथिओनिन) | समापन कोडॉन: UAA, UAG, UGA।",
    ],
    content: `### 1. DNA बनाम RNA
- **DNA:** द्वि-रज्जुकी, डीऑक्सीराइबोज़ शर्करा, A, T, G, C क्षारक, आनुवंशिक पदार्थ।
- **RNA:** एक-रज्जुकी, राइबोज़ शर्करा, A, U, G, C क्षारक, प्रोटीन संश्लेषण में सहायक।

### 2. प्रमुख एंजाइम
- **DNA पॉलीमरेज़:** नए DNA रज्जुक का संश्लेषण (5' → 3')
- **DNA लाइगेज़:** ओकाज़ाकी खंडों को जोड़ना
- **हेलिकेज़:** दोनों रज्जुकों को खोलना`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_c12_math_ch7",
    type: "note",
    classLevel: "Class 12",
    subject: "Mathematics",
    chapter: "Ch 7: समाकलन (Integrals)",
    title: "Integration Master Formulas, By-Parts & Definite Integrals",
    board: "UP Board / CBSE",
    summary: "अनिश्चित व निश्चित समाकलन के सभी जरूरी सूत्र, ILATE नियम और किंग प्रॉपर्टी जो बोर्ड परीक्षा में सीधे पूछे जाते हैं।",
    keyPoints: [
      "∫ xⁿ dx = xⁿ⁺¹ / (n+1) + C  (n ≠ -1)",
      "∫ (1/x) dx = log|x| + C  |  ∫ eˣ dx = eˣ + C",
      "खंडशः समाकलन (ILATE): ∫ u·v dx = u∫v dx - ∫(u'·∫v dx) dx",
      "किंग प्रॉपर्टी: ∫₀ᵃ f(x) dx = ∫₀ᵃ f(a - x) dx (सबसे ज्यादा पूछा जाने वाला गुण!)",
      "∫ eˣ [f(x) + f'(x)] dx = eˣ f(x) + C",
    ],
    content: `### 1. मुख्य समाकलन सूत्र
- ∫ sin x dx = -cos x + C
- ∫ cos x dx = sin x + C
- ∫ sec²x dx = tan x + C
- ∫ cosec²x dx = -cot x + C
- ∫ dx / (a² + x²) = (1/a) tan⁻¹(x/a) + C
- ∫ dx / √(a² - x²) = sin⁻¹(x/a) + C

### 2. निश्चित समाकलन के बोर्ड नियम
- यदि f(-x) = -f(x) (विषम फलन), तो ∫₋ₐᵃ f(x) dx = **0**
- यदि f(-x) = f(x) (सम फलन), तो ∫₋ₐᵃ f(x) dx = **2 ∫₀ᵃ f(x) dx**`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },

  // ============ CLASS 10 — REAL BOARD PATTERN PYQ PAPERS (SOLVED) ============
  {
    id: "builtin_pyq_c10_sci",
    type: "pyq",
    classLevel: "Class 10",
    subject: "Science",
    chapter: "Real Board Paper Pattern — Science (विज्ञान · 824)",
    title: "Class 10 Science — Full Board Pattern PYQ Paper & Solved Answers",
    yearLabel: "UP/CBSE Real Pattern · 70 Marks",
    board: "UP Board / CBSE",
    summary: "पूर्णांक 70, समय 3 घंटे 15 मिनट — खंड अ (OMR MCQs), खंड ब (लघु एवं दीर्घ उत्तरीय) वास्तविक बोर्ड परीक्षा पैटर्न पर आधारित सर्वाधिक पूछे गए हल प्रश्न।",
    keyPoints: [
      "समय: 3 घंटे 15 मिनट | पूर्णांक: 70 (30 आंतरिक मूल्यांकन) | खंड अ: 20 OMR बहुविकल्पीय",
      "भौतिक विज्ञान: ओम का नियम (V=IR), श्रेणी/समानांतर क्रम, दर्पण सूत्र व विद्युत मोटर",
      "रसायन विज्ञान: रासायनिक समीकरण संतुलन, pH मान, POP/बेकिंग सोडा व संक्षारण",
      "जीव विज्ञान: मानव हृदय/नेफ्रॉन नामांकित चित्र, मेंडल के नियम व श्वसन तंत्र",
    ],
    content: `### परीक्षा निर्देश (UP Board / CBSE Real Format)
- **समय:** 3 घंटे 15 मिनट | **पूर्णांक:** 70 अंक | **खंड 'अ':** 20 अंक (बहुविकल्पीय / OMR) | **खंड 'ब':** 50 अंक (वर्णनात्मक)

### खंड 'अ' — वास्तविक बोर्ड बहुविकल्पीय प्रश्न (MCQs — 1×6 नमूना, हल सहित)
1. **समतल दर्पण की फोकस दूरी होती है?** — (a) शून्य (b) अनंत (c) 25 सेमी (d) -25 सेमी → **उत्तर: (b) अनंत**
2. **विद्युत आवेश का SI मात्रक क्या है?** — (a) जूल (b) वोल्ट (c) कूलॉम (d) एम्पियर → **उत्तर: (c) कूलॉम**
3. **शुद्ध जल का pH मान होता है?** — (a) 0 (b) 1 (c) 7 (d) 14 → **उत्तर: (c) 7**
4. **अधातु जो सामान्य ताप पर द्रव अवस्था में पाई जाती है?** — (a) पारा (b) ब्रोमीन (c) आयोडीन (d) गंधक → **उत्तर: (b) ब्रोमीन**
5. **मानव में गुणसूत्रों की संख्या होती है?** — (a) 42 (b) 44 (c) 46 (23 जोड़े) (d) 48 → **उत्तर: (c) 46**
6. **मेंडल के आनुवंशिकता के प्रयोग किस पौधे पर किए गए?** — (a) गेहूँ (b) मटर (Pisum sativum) (c) चना (d) गुलाब → **उत्तर: (b) मटर**

### खंड 'ब' — लघु उत्तरीय प्रश्न (Short Answer — 2 से 4 अंक)
### Q1. ओम का नियम लिखिए तथा प्रतिरोध का SI मात्रक बताइए। (4 अंक)
**उत्तर:** यदि किसी चालक की भौतिक अवस्था (ताप, दाब, आदि) अपरिवर्तित रहे, तो उसके सिरों के बीच लगाया गया विभवांतर (V) उसमें प्रवाहित धारा (I) के अनुक्रमानुपाती होता है।
- **सूत्र:** V ∝ I ⇒ **V = IR**
- जहाँ R एक नियतांक है जिसे चालक का **प्रतिरोध** कहते हैं। इसका SI मात्रक **ओम (Ω)** होता है।

### Q2. संक्षारण (Corrosion) क्या है? इसके बचाव के दो उपाय लिखिए। (2 अंक)
**उत्तर:** जब कोई धातु नमी, वायु या अम्ल के संपर्क में आकर धीरे-धीरे नष्ट होने लगती है, तो इसे संक्षारण कहते हैं (जैसे लोहे पर जंग लगना)।
- **बचाव:** (1) पेंट या ग्रीस लगाकर, (2) यशदलेपन (Galvanization — जस्ते की परत चढ़ाना)।

### Q3. प्लास्टर ऑफ पेरिस (POP) का रासायनिक सूत्र, बनाने की विधि व 2 उपयोग लिखिए। (4 अंक)
**उत्तर:** सूत्र: **CaSO₄ · ½H₂O** (कैल्शियम सल्फेट हेमीहाइड्रेट)।
- **निर्माण:** जिप्सम (CaSO₄·2H₂O) को 373 K (100°C) पर गर्म करने पर POP बनता है।
- **उपयोग:** (1) टूटी हड्डियों को जोड़ने के प्लास्टर में, (2) खिलौने व सजावटी सामग्री बनाने में।

### Q4. ऑक्सी तथा अनॉक्सी श्वसन में मुख्य अंतर लिखिए। (4 अंक)
**उत्तर:**
1. ऑक्सी श्वसन O₂ की उपस्थिति में होता है; अनॉक्सी श्वसन O₂ की अनुपस्थिति में होता है।
2. ऑक्सी में ग्लूकोज़ का पूर्ण ऑक्सीकरण होकर **38 ATP** बनती है; अनॉक्सी में आंशिक विखंडन होकर केवल **2 ATP** ऊर्जा बनती है।
3. ऑक्सी श्वसन के अंतिम उत्पाद CO₂ व H₂O हैं; अनॉक्सी में एथेनॉल/लैक्टिक अम्ल व CO₂ बनते हैं।

### दीर्घ उत्तरीय प्रश्न (Long Answer — 6 अंक)
### Q5. अवतल दर्पण और उत्तल दर्पण के उपयोग तथा प्रतिरोधों के श्रेणी व समानांतर संयोजन के सूत्र लिखिए।
**उत्तर:**
- **अवतल दर्पण:** वाहनों की हेडलाइट, टॉर्च, दाढ़ी बनाने के दर्पण व दंत चिकित्सक द्वारा।
- **उत्तल दर्पण:** वाहनों के साइड मिरर (पश्च-दृश्य) में एवं स्ट्रीट लाइट परावर्तक में।
- **श्रेणीक्रम तुल्य प्रतिरोध:** **R = R₁ + R₂ + R₃** (धारा समान रहती है)।
- **समानांतर क्रम तुल्य प्रतिरोध:** **1/R = 1/R₁ + 1/R₂ + 1/R₃** (विभवांतर समान रहता है)।
- **आंकिक उदाहरण:** 4Ω और 4Ω के दो प्रतिरोध समानांतर क्रम में → 1/R = 1/4 + 1/4 = 2/4 ⇒ **R = 2Ω**।`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_pyq_c10_math",
    type: "pyq",
    classLevel: "Class 10",
    subject: "Mathematics",
    chapter: "Real Board Paper Pattern — Mathematics (गणित · 822)",
    title: "Class 10 Maths — Full Board Pattern PYQ Paper & Solutions",
    yearLabel: "UP/CBSE Real Pattern · 70 Marks",
    board: "UP Board / CBSE",
    summary: "पूर्णांक 70, समय 3 घंटे 15 मिनट — बहुविकल्पीय, सिद्ध करो √2 अपरिमेय है, द्विघात सूत्र, त्रिकोणमिति और सांख्यिकी माध्य/माध्यिका सहित पूर्ण हल।",
    keyPoints: [
      "संख्या पद्धति: सिद्ध कीजिए √2 या √3 अपरिमेय संख्या है (लगभग हर वर्ष अनिवार्य)",
      "द्विघात समीकरण: मूलों की प्रकृति (विविक्तकर D = b² - 4ac)",
      "त्रिकोणमिति: मान ज्ञात करने व सर्वसमिका सिद्ध करने के प्रश्न + ऊँचाई-दूरी",
      "सांख्यिकी: माध्य, माध्यिका व बहुलक का सूत्र आधारित 4–6 अंक का प्रश्न",
    ],
    content: `### परीक्षा निर्देश (UP Board / CBSE Real Format)
- **समय:** 3 घंटे 15 मिनट | **पूर्णांक:** 70 अंक | **खंड 'अ':** 20 OMR MCQs | **खंड 'ब':** 50 वर्णनात्मक

### खंड 'अ' — बहुविकल्पीय प्रश्न (MCQs — हल सहित)
1. **दो सह-अभाज्य संख्याओं का HCF होता है?** → **उत्तर: 1**
2. **रैखिक समीकरण युग्म के अद्वितीय हल होने की शर्त?** → **उत्तर: a₁/a₂ ≠ b₁/b₂**
3. **बिंदु P(3, 4) की मूल बिंदु (0, 0) से दूरी?** → √(3²+4²) = √25 = **उत्तर: 5 इकाई**
4. **sin²θ + cos²θ का मान होता है?** → **उत्तर: 1**
5. **यदि वृत्त की त्रिज्या 7 सेमी है, तो परिधि होगी?** → 2 × (22/7) × 7 = **उत्तर: 44 सेमी**

### खंड 'ब' — लघु उत्तरीय प्रश्न (2 से 4 अंक)
### Q1. सिद्ध कीजिए कि √2 एक अपरिमेय संख्या है। (4 अंक)
**हल:** मान लीजिए √2 एक परिमेय संख्या है। तब √2 = a/b जहाँ a, b सह-अभाज्य पूर्णांक हैं (b ≠ 0)।
दोनों पक्षों का वर्ग करने पर: 2 = a²/b² ⇒ a² = 2b²।
अतः 2, a² को विभाजित करता है ⇒ 2, a को भी विभाजित करेगा।
माना a = 2c ⇒ (2c)² = 2b² ⇒ 4c² = 2b² ⇒ b² = 2c² ⇒ 2, b को भी विभाजित करेगा।
यह इस तथ्य का विरोधाभास है कि a और b सह-अभाज्य हैं। अतः **√2 एक अपरिमेय संख्या है।**

### Q2. यदि द्विघात समीकरण 2x² + kx + 3 = 0 के मूल बराबर हों, तो k का मान ज्ञात कीजिए। (2 अंक)
**हल:** बराबर मूलों के लिए विविक्तकर D = b² - 4ac = 0।
यहाँ a = 2, b = k, c = 3 ⇒ k² - 4(2)(3) = 0 ⇒ k² = 24 ⇒ **k = ±2√6**।

### Q3. मान ज्ञात कीजिए: 2 tan²45° + cos²30° - sin²60° (2 अंक)
**हल:** 2(1)² + (√3/2)² - (√3/2)² = 2 + 3/4 - 3/4 = **2**।

### दीर्घ उत्तरीय प्रश्न (Long Answer — 6 अंक)
### Q4. सिद्ध कीजिए: (sin A + cosec A)² + (cos A + sec A)² = 7 + tan²A + cot²A
**हल:** बायाँ पक्ष (LHS) = sin²A + cosec²A + 2sinA·cosecA + cos²A + sec²A + 2cosA·secA
= (sin²A + cos²A) + 2(1) + 2(1) + (1 + cot²A) + (1 + tan²A)
= 1 + 2 + 2 + 1 + 1 + tan²A + cot²A
= **7 + tan²A + cot²A = RHS (इति सिद्धम्)**।

### Q5. सांख्यिकी मुख्य सूत्र (बोर्ड प्रश्न में सीधे लिखें)
- **बहुलक (Mode):** L + [(f₁ - f₀) / (2f₁ - f₀ - f₂)] × h
- **माध्यिका (Median):** L + [(n/2 - cf) / f] × h
- **अंतर-संबंध:** 3 माध्यिका = बहुलक + 2 माध्य`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_pyq_c10_sst",
    type: "pyq",
    classLevel: "Class 10",
    subject: "Social Science",
    chapter: "Real Board Paper Pattern — Social Science (सामाजिक विज्ञान · 825)",
    title: "Class 10 Social Science — Full Board Pattern PYQ Paper & Answers",
    yearLabel: "UP/CBSE Real Pattern · 70 Marks",
    board: "UP Board / CBSE",
    summary: "पूर्णांक 70, समय 3 घंटे 15 मिनट — इतिहास, भूगोल, नागरिक शास्त्र, अर्थशास्त्र व मानचित्र कार्य के बार-बार पूछे जाने वाले वास्तविक पैटर्न प्रश्न।",
    keyPoints: [
      "इतिहास: राष्ट्रवाद, जलियाँवाला बाग (1919), असहयोग व चौरी-चौरा कांड (1922), दांडी यात्रा (1930)",
      "भूगोल: जलोढ़/काली मृदा, चिपको आंदोलन, खरीफ व रबी फसलें",
      "नागरिक शास्त्र व अर्थशास्त्र: संघवाद, लोकतंत्र, वैश्वीकरण व उपभोक्ता अधिकार",
      "मानचित्र कार्य (10 अंक): 5 इतिहास स्थान + 5 भूगोल बांध/खनिज/फसल स्थान",
    ],
    content: `### परीक्षा निर्देश (UP Board / CBSE Real Format)
- **समय:** 3 घंटे 15 मिनट | **पूर्णांक:** 70 अंक (20 बहुविकल्पीय + 40 वर्णनात्मक + 10 मानचित्र कार्य)

### खंड 'अ' — बहुविकल्पीय प्रश्न (MCQs — हल सहित)
1. **जलियाँवाला बाग हत्याकांड कब हुआ था?** → **उत्तर: 13 अप्रैल 1919 (अमृतसर)**
2. **'हिन्द स्वराज' पुस्तक के लेखक कौन थे?** → **उत्तर: महात्मा गांधी**
3. **कपास की खेती के लिए सबसे उपयुक्त मृदा?** → **उत्तर: काली मिट्टी (रेगुर मृदा)**
4. **भारतीय संविधान की आठवीं अनुसूची में कितनी भाषाएँ हैं?** → **उत्तर: 22 भाषाएँ**
5. **भारत में सबसे अधिक जलोढ़ मिट्टी कहाँ पाई जाती है?** → **उत्तर: उत्तरी भारत का मैदान**

### खंड 'ब' — लघु व दीर्घ उत्तरीय प्रश्न
### Q1. गांधीजी ने असहयोग आंदोलन क्यों स्थगित किया? (4 अंक)
**उत्तर:** 5 फरवरी 1922 को उत्तर प्रदेश के गोरखपुर जिले के **चौरी-चौरा** में आंदोलनकारियों की भीड़ ने पुलिस थाने में आग लगा दी जिसमें 22 पुलिसकर्मी मारे गए। अहिंसा के सिद्धांत के विरुद्ध होने के कारण गांधीजी ने 1922 में असहयोग आंदोलन स्थगित कर दिया।

### Q2. काली मिट्टी (रेगुर मृदा) की तीन विशेषताएँ व प्रमुख फसल लिखिए। (4 अंक)
**उत्तर:** (1) इसमें नमी धारण करने की क्षमता बहुत अधिक होती है। (2) सूखने पर इसमें गहरी दरारें पड़ जाती हैं। (3) यह कैल्शियम कार्बोनेट, मैग्नीशियम व पोटाश से समृद्ध है। **प्रमुख फसल:** कपास।

### Q3. संघीय शासन व्यवस्था (Federalism) की 3 प्रमुख विशेषताएँ लिखिए। (4 अंक)
**उत्तर:** (1) सरकार के दो या अधिक स्तर होते हैं (केंद्र व राज्य)। (2) संविधान में प्रत्येक स्तर के अधिकार क्षेत्र स्पष्ट रूप से विभाजित हैं। (3) न्यायपालिका स्वतंत्र होती है जो विवादों का निपटारा करती है।

### Q4. वैश्वीकरण (Globalization) क्या है? इसके दो लाभ लिखिए। (6 अंक)
**उत्तर:** विभिन्न देशों के बीच वस्तुओं, सेवाओं, निवेश, तकनीक और लोगों के मुक्त आदान-प्रदान द्वारा विश्व अर्थव्यवस्थाओं का परस्पर जुड़ना वैश्वीकरण कहलाता है।
- **लाभ:** (1) ग्राहकों को बेहतर गुणवत्ता व कम कीमत के विकल्प मिलते हैं। (2) देश में विदेशी निवेश (FDI) व रोजगार के अवसर बढ़ते हैं।

### मानचित्र अभ्यास (महत्वपूर्ण 5 स्थान — 10 अंक)
1. **कांग्रेस का 1927 अधिवेशन:** मद्रास (चेन्नई)
2. **नमक कानून तोड़ा गया:** दांडी (गुजरात)
3. **नील सत्याग्रह स्थल:** चंपारण (बिहार)
4. **भाखड़ा नांगल बांध:** सतलज नदी (हिमाचल/पंजाब)
5. **हीराकुंड बांध:** महानदी (ओडिशा)`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_pyq_c10_hindi",
    type: "pyq",
    classLevel: "Class 10",
    subject: "Hindi",
    chapter: "Real Board Paper Pattern — Hindi (हिंदी · 901)",
    title: "Class 10 Hindi — Full Board Pattern PYQ Paper & Solutions",
    yearLabel: "UP/CBSE Real Pattern · 70 Marks",
    board: "UP Board / CBSE",
    summary: "पूर्णांक 70, समय 3 घंटे 15 मिनट — हिंदी गद्य/पद्य साहित्य, रस, छंद, अलंकार, समास व प्रमुख जीवन परिचय सुझाव।",
    keyPoints: [
      "रस: हास्य रस (हास) एवं करुण रस (शोक) — परिभाषा व उदाहरण",
      "अलंकार: उपमा, रूपक एवं उत्प्रेक्षा अलंकार",
      "छंद: रोला एवं सोरठा (मात्रा गणना सहित)",
      "महत्वपूर्ण जीवन परिचय: आचार्य रामचंद्र शुक्ल, जयशंकर प्रसाद, तुलसीदास, सूरदास",
    ],
    content: `### परीक्षा निर्देश (UP Board / CBSE Real Format)
- **समय:** 3 घंटे 15 मिनट | **पूर्णांक:** 70 अंक | **खंड 'अ':** 20 OMR MCQs | **खंड 'ब':** 50 वर्णनात्मक

### खंड 'अ' — बहुविकल्पीय प्रश्न (MCQs — हल सहित)
1. **'गोदान' किस विधा की रचना है?** → **उत्तर: उपन्यास (मुंशी प्रेमचंद)**
2. **'चिंतामणि' के लेखक कौन हैं?** → **उत्तर: आचार्य रामचंद्र शुक्ल**
3. **करुण रस का स्थायी भाव क्या है?** → **उत्तर: शोक**
4. **'सप्तर्षि' में कौन-सा समास है?** → **उत्तर: द्विगु समास**
5. **'रामचरितमानस' के रचयिता हैं?** → **उत्तर: गोस्वामी तुलसीदास**

### खंड 'ब' — व्याकरण एवं काव्य सौंदर्य
### Q1. उपमा अलंकार की परिभाषा एवं उदाहरण लिखिए। (2 अंक)
**उत्तर:** जहाँ किसी वस्तु या व्यक्ति की किसी अत्यंत प्रसिद्ध वस्तु या व्यक्ति से गुण, धर्म या रूप के आधार पर समानता की जाती है, वहाँ उपमा अलंकार होता है। (वाचक शब्द: सा, सी, से, सम)
- **उदाहरण:** *"पीपर पात सरिस मन डोला।"*

### Q2. उत्प्रेक्षा अलंकार की परिभाषा व पहचान लिखिए। (2 अंक)
**उत्तर:** जहाँ उपमेय में उपमान की संभावना की जाए। पहचान शब्द: **मनु, मानो, जनु, जानो, ज्यों, त्यों**।
- **उदाहरण:** *"सोहत ओढ़े पीत पट, श्याम सलोने गात। मनहुँ नीलमणि शैल पर, आतप परयो प्रभात।"*

### Q3. 'करुण रस' का स्थायी भाव व उदाहरण लिखिए। (2 अंक)
**उत्तर:** स्थायी भाव: **शोक**। उदाहरण: *"मणि खोये भुजंग-सी जननी, फंसा पटक रही थी शीश। अंधी आज बनाकर मुझको, किया न्याय तुमने जगदीश।"*

### Q4. सोरठा छंद की पहचान लिखिए। (2 अंक)
**उत्तर:** यह दोहा का उल्टा अर्ध-सम मात्रिक छंद है। इसके पहले व तीसरे चरण में **11-11 मात्राएँ** तथा दूसरे व चौथे चरण में **13-13 मात्राएँ** होती हैं।`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_pyq_c10_eng",
    type: "pyq",
    classLevel: "Class 10",
    subject: "English",
    chapter: "Real Board Paper Pattern — English (917)",
    title: "Class 10 English — Full Board Pattern PYQ Paper & Solutions",
    yearLabel: "UP/CBSE Real Pattern · 70 Marks",
    board: "UP Board / CBSE",
    summary: "Time 3 hrs 15 mins, Marks 70 — Reading, Grammar (Active-Passive, Narration), Formal Letter, Literature (Lencho, Mandela, Anne Frank) with model answers.",
    keyPoints: [
      "Section A: Reading passage (MCQs + short Q&A)",
      "Section B: Formal Letter/Application & Descriptive paragraph (10 marks)",
      "Section C: Grammar — Narration, Voice, Punctuation & Hindi→English Translation",
      "Section D: Literature — Lencho, Nelson Mandela, Anne Frank & Central Idea",
    ],
    content: `### Exam Format (UP Board / CBSE Real Pattern)
- **Time:** 3 Hours 15 Minutes | **Marks:** 70 (20 Objective + 50 Descriptive)

### Section A — Objective Grammar Check
1. **Identify the adjective:** "The brave soldier fought well." → **Answer: brave**
2. **Passive Voice:** "He writes a letter." → **Answer: A letter is written by him.**
3. **Indirect Speech:** He said, "I am happy." → **Answer: He said that he was happy.**

### Section B — Formal Application Blueprint (4 Marks)
**To, The Principal,** [School Name], [City]  
**Subject:** Application for two days' sick leave.  
**Respected Sir/Madam,** Most respectfully, I beg to state that I have been suffering from fever since last night. Kindly grant me leave for two days.  
**Yours obediently,** XYZ | Class 10 | Roll No. ___

### Section D — Repeated Literature Answers
### Q1. Why did Lencho write a letter to God? (3 Marks)
**Answer:** Lencho's cornfield was completely destroyed by a severe hailstorm. Having unshakeable faith in God, he wrote a letter asking for **100 pesos** to sow his field again and survive until the next harvest.

### Q2. What does courage mean to Nelson Mandela? (3 Marks)
**Answer:** For Mandela, courage was not the absence of fear, but the **triumph over it**. A brave person is not someone who does not feel afraid, but someone who conquers that fear.

### Q3. Write the Central Idea of the poem "Dust of Snow". (3 Marks)
**Answer:** Robert Frost shows how a small, simple moment in nature—a crow shaking snow off a hemlock tree onto the poet—can completely change a sad mood and save the rest of the day from regret.`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },

  // ============ CLASS 12 — REAL BOARD PATTERN PYQ PAPERS (SOLVED) ============
  {
    id: "builtin_pyq_c12_phy",
    type: "pyq",
    classLevel: "Class 12",
    subject: "Physics",
    chapter: "Real Board Paper Pattern — Physics (भौतिक विज्ञान · 346)",
    title: "Class 12 Physics — Full Board Pattern PYQ Paper & Solutions",
    yearLabel: "UP/CBSE Real Pattern · 70 Marks",
    board: "UP Board / CBSE",
    summary: "पूर्णांक 70, समय 3 घंटे 15 मिनट — खंड अ से खंड य तक के वास्तविक बोर्ड पैटर्न प्रश्न: गॉस प्रमेय, किरचॉफ नियम, हाइगेन्स तरंग सिद्धांत, प्रकाश-वैद्युत समीकरण व p-n संधि डायोड।",
    keyPoints: [
      "खंड अ (बहुविकल्पीय): 6 अंक | खंड ब (अति लघु): 6 अंक | खंड स व द (लघु): 38 अंक | खंड य (दीर्घ): 20 अंक",
      "स्थिरवैद्युतिकी व धारा: गॉस की प्रमेय, किरचॉफ नियम, व्हीटस्टोन सेतु व अपवाह वेग",
      "प्रकाशिकी: अपवर्तन सूत्र, हाइगेन्स सिद्धांत व यंग का द्वि-स्लिट प्रयोग",
      "आधुनिक भौतिकी: आइंस्टीन समीकरण, बोर मॉडल व p-n संधि डायोड (अर्ध/पूर्ण तरंग दिष्टकारी)",
    ],
    content: `### परीक्षा निर्देश (UP Board / CBSE Real Format)
- **समय:** 3 घंटे 15 मिनट | **पूर्णांक:** 70 अंक (30 प्रयोगात्मक) | **सभी 5 खंड अनिवार्य:** खंड अ, ब, स, द, य

### खंड 'अ' — बहुविकल्पीय प्रश्न (1 अंक प्रत्येक — हल सहित)
1. **विद्युत फ्लक्स (Φ) का SI मात्रक होता है?** → **उत्तर: N·m²/C (या V·m)**
2. **विद्युत क्षेत्र की तीव्रता (E) व विभव (V) में संबंध?** → **उत्तर: E = -dV/dr**
3. **लेंज का नियम किस संरक्षण सिद्धांत का पालन करता है?** → **उत्तर: ऊर्जा संरक्षण**
4. **λ तरंगदैर्घ्य वाले फोटॉन की ऊर्जा?** → **उत्तर: E = hc / λ**
5. **p-प्रकार के अर्धचालक में बहुसंख्यक आवेश वाहक होते हैं?** → **उत्तर: कोटर (Holes)**

### खंड 'ब' — अति लघु उत्तरीय प्रश्न (1–2 अंक)
### Q1. आइंस्टीन का प्रकाश-वैद्युत समीकरण लिखिए।
**उत्तर:** **½ mv²_max = hν - hν₀ = hν - φ₀**, जहाँ ν₀ देहली आवृत्ति और φ₀ धातु का कार्य फलन है।

### Q2. अपवाह वेग (Drift Velocity) एवं विद्युत धारा में संबंध लिखिए।
**उत्तर:** **I = n · e · A · v_d** (जहाँ n प्रति एकांक आयतन मुक्त इलेक्ट्रॉनों की संख्या, A क्षेत्रफल, e इलेक्ट्रॉन आवेश है)।

### खंड 'स' व 'द' — लघु उत्तरीय प्रश्न (3 अंक)
### Q3. किरचॉफ के दोनों नियम लिखिए तथा बताइए वे किस संरक्षण सिद्धांत पर आधारित हैं।
**उत्तर:**
1. **प्रथम नियम (संधि नियम):** किसी संधि पर मिलने वाली सभी धाराओं का बीजगणितीय योग शून्य होता है (ΣI = 0)। यह **आवेश संरक्षण** पर आधारित है।
2. **द्वितीय नियम (लूप नियम):** किसी बंद लूप में विद्युत वाहक बलों व IR गुणनफलों का बीजगणितीय योग शून्य होता है (ΣE = ΣIR)। यह **ऊर्जा संरक्षण** पर आधारित है।

### खंड 'य' — दीर्घ उत्तरीय प्रश्न (5 अंक)
### Q4. गॉस की प्रमेय का कथन लिखिए और अनंत लंबाई के आवेशित तार के कारण विद्युत क्षेत्र ज्ञात कीजिए।
**उत्तर:** किसी बंद पृष्ठ से गुजरने वाला कुल विद्युत फ्लक्स Φ, उस पृष्ठ द्वारा परिबद्ध कुल आवेश (q_in) का **1/ε₀ गुना** होता है: **Φ = ∮ E·dA = q_in / ε₀**।
- **तार के लिए बेलनाकार गॉसियन पृष्ठ (त्रिज्या r, लंबाई l):**
  Φ = E · (2πrl) = (λl) / ε₀ ⇒ **E = λ / (2πε₀r)** (जहाँ λ रैखिक आवेश घनत्व है)।

### Q5. पूर्ण तरंग दिष्टकारी (Full-Wave Rectifier) के रूप में p-n संधि डायोड का सिद्धांत लिखिए।
**उत्तर:** इसमें दो डायोड (D₁ व D₂) और एक मध्य-टैप ट्रांसफार्मर प्रयुक्त होता है। धनात्मक अर्ध-चक्र में D₁ अग्र अभिनत होकर धारा प्रवाहित करता है तथा ऋणात्मक अर्ध-चक्र में D₂ अग्र अभिनत होकर लोड में उसी दिशा में धारा भेजता है — इस प्रकार AC को निरंतर DC में बदला जाता है।`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_pyq_c12_chem",
    type: "pyq",
    classLevel: "Class 12",
    subject: "Chemistry",
    chapter: "Real Board Paper Pattern — Chemistry (रसायन विज्ञान · 347)",
    title: "Class 12 Chemistry — Full Board Pattern PYQ Paper & Solutions",
    yearLabel: "UP/CBSE Real Pattern · 70 Marks",
    board: "UP Board / CBSE",
    summary: "पूर्णांक 70, समय 3 घंटे 15 मिनट — राउल्ट का नियम, कोलराउश नियम, प्रथम कोटि अर्ध-आयु, नाम अभिक्रियाएँ (कैनिजारो, एल्डोल, राइमर-टीमैन) व उपसहसंयोजन यौगिक।",
    keyPoints: [
      "भौतिक रसायन: मोलरता/मोललता, राउल्ट का नियम, नेर्नस्ट समीकरण, कोलराउश नियम व प्रथम कोटि बलगतिकी",
      "अकार्बनिक: संक्रमण तत्व (d-ब्लॉक) रंगीन आयन क्यों बनाते हैं, लिगेंड व IUPAC नामकरण",
      "कार्बनिक रसायन: कैनिजारो, एल्डोल संघनन, वुर्ट्ज़, राइमर-टीमैन व टॉलन परीक्षण",
    ],
    content: `### परीक्षा निर्देश (UP Board / CBSE Real Format)
- **समय:** 3 घंटे 15 मिनट | **पूर्णांक:** 70 अंक (30 प्रयोगात्मक)

### खंड 'अ' — बहुविकल्पीय प्रश्न (MCQs — हल सहित)
1. **शुद्ध जल की मोलरता होती है?** → **उत्तर: 55.56 mol/L**
2. **शून्य कोटि अभिक्रिया के वेग स्थिरांक (k) का मात्रक?** → **उत्तर: mol L⁻¹ s⁻¹**
3. **प्रथम कोटि अभिक्रिया का अर्ध-आयु काल (t₁/₂) निर्भर करता है?** → **उत्तर: केवल वेग स्थिरांक (k) पर**
4. **फॉर्मेल्डिहाइड (HCHO) से मेथिल अल्कोहल व सोडियम फॉर्मेट बनाने वाली अभिक्रिया?** → **उत्तर: कैनिजारो अभिक्रिया**

### लघु उत्तरीय प्रश्न (2–4 अंक)
### Q1. प्रथम कोटि अभिक्रिया का अर्ध-आयु काल (t₁/₂) सूत्र लिखिए। (2 अंक)
**उत्तर:** **t₁/₂ = 0.693 / k**। यह अभिकारक की **प्रारंभिक सांद्रता पर निर्भर नहीं करता**।

### Q2. कोलराउश का नियम एवं एक अनुप्रयोग लिखिए। (3 अंक)
**उत्तर:** अनंत तनुता पर किसी विद्युत अपघट्य की मोलर चालकता (Λ°_m), उसके धनायन और ऋणायन की व्यक्तिगत आयनिक चालकताओं के योग के बराबर होती है: **Λ°_m = ν₊λ°₊ + ν₋λ°₋**।
- **अनुप्रयोग:** दुर्बल विद्युत अपघट्यों की अनंत तनुता पर मोलर चालकता ज्ञात करना।

### Q3. कैनिजारो एवं एल्डोल संघनन अभिक्रियाएँ (समीकरण सहित) लिखिए। (5 अंक)
**उत्तर:**
1. **कैनिजारो अभिक्रिया (α-H रहित एल्डिहाइड + सांद्र NaOH):**
   2HCHO + NaOH → CH₃OH + HCOONa
2. **एल्डोल संघनन (α-H युक्त एल्डिहाइड + तनु NaOH):**
   2CH₃CHO → CH₃-CH(OH)-CH₂-CHO (β-हाइड्रॉक्सी ब्यूटेनल / एल्डोल)

### Q4. राइमर-टीमैन अभिक्रिया लिखिए। (3 अंक)
**उत्तर:** फिनोल की क्रिया क्लोरोफॉर्म (CHCl₃) व जलीय NaOH के साथ कराने पर **सैलिसिल्डिहाइड** बनता है।`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_pyq_c12_bio",
    type: "pyq",
    classLevel: "Class 12",
    subject: "Biology",
    chapter: "Real Board Paper Pattern — Biology (जीव विज्ञान · 348)",
    title: "Class 12 Biology — Full Board Pattern PYQ Paper & Solutions",
    yearLabel: "UP/CBSE Real Pattern · 70 Marks",
    board: "UP Board / CBSE",
    summary: "पूर्णांक 70, समय 3 घंटे 15 मिनट — द्वि-निषेचन, DNA vs RNA, मेंडल के नियम, PCR जैव प्रौद्योगिकी, प्रतिरक्षा तंत्र व पारिस्थितिक तंत्र के बोर्ड हल प्रश्न।",
    keyPoints: [
      "पुष्पी पादपों में लैंगिक जनन: द्वि-निषेचन एवं त्रिसंलयन (3 अंक)",
      "आनुवंशिकी: मेंडल के तीनों नियम, DNA प्रतिकृति (अर्ध-संरक्षी) व DNA/RNA अंतर",
      "जैव प्रौद्योगिकी: PCR, प्लाज्मिड, प्रतिबंधन एंडोन्यूक्लिएज़ (आणविक कैंची)",
      "मानव स्वास्थ्य: प्रतिरक्षी (H₂L₂) संरचना एवं सक्रिय बनाम निष्क्रिय प्रतिरक्षा",
    ],
    content: `### परीक्षा निर्देश (UP Board / CBSE Real Format)
- **समय:** 3 घंटे 15 मिनट | **पूर्णांक:** 70 अंक (30 प्रयोगात्मक)

### खंड 'अ' — बहुविकल्पीय प्रश्न (MCQs — हल सहित)
1. **आवृतबीजी पादपों में भ्रूणपोष (Endosperm) होता है?** → **उत्तर: त्रिगुणित (3n)**
2. **DNA से mRNA बनने की प्रक्रिया कहलाती है?** → **उत्तर: अनुलेखन (Transcription)**
3. **आणविक कैंची (Molecular Scissors) किसे कहते हैं?** → **उत्तर: प्रतिबंधन एंडोन्यूक्लिएज़ एंजाइम**
4. **प्रारंभिक कोडॉन (Start Codon) है?** → **उत्तर: AUG (मेथिओनिन)**

### लघु व दीर्घ उत्तरीय प्रश्न
### Q1. द्वि-निषेचन (Double Fertilization) क्या है? (3 अंक)
**उत्तर:** आवृतबीजी (पुष्पी) पौधों में एक नर युग्मक अंड कोशिका से जुड़कर **युग्मनज (2n)** बनाता है (सत्य निषेचन), जबकि दूसरा नर युग्मक द्वितीयक केंद्रक से जुड़कर **प्राथमिक भ्रूणपोष केंद्रक (3n)** बनाता है (त्रिसंलयन)। इन दोनों क्रियाओं को संयुक्त रूप से द्वि-निषेचन कहते हैं।

### Q2. DNA और RNA में 4 प्रमुख अंतर लिखिए। (4 अंक)
**उत्तर:**
1. DNA द्वि-रज्जुकी होता है; RNA प्रायः एक-रज्जुकी होता है।
2. DNA में डीऑक्सीराइबोज़ शर्करा होती है; RNA में राइबोज़ शर्करा होती है।
3. DNA में थाइमिन (T) होता है; RNA में थाइमिन के स्थान पर यूरेसिल (U) होता है।
4. DNA आनुवंशिक सूचना संग्रह करता है; RNA प्रोटीन संश्लेषण में कार्य करता है।

### Q3. PCR (Polymerase Chain Reaction) के तीन मुख्य चरण लिखिए। (5 अंक)
**उत्तर:** DNA की लाखों प्रतियाँ बनाने की तकनीक —
1. **निष्क्रियकरण (Denaturation — 94°C):** DNA के दोनों रज्जुक अलग होते हैं।
2. **तापाणुशीलन (Annealing — 50–60°C):** प्राइमर दोनों सिरों से जुड़ते हैं।
3. **विस्तार (Extension — 72°C):** *Taq पॉलीमरेज़* एंजाइम नया DNA रज्जुक संश्लेषित करता है।`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_pyq_c12_math",
    type: "pyq",
    classLevel: "Class 12",
    subject: "Mathematics",
    chapter: "Real Board Paper Pattern — Mathematics (गणित · 324)",
    title: "Class 12 Maths — Full Board Pattern PYQ Paper & Solutions",
    yearLabel: "UP/CBSE Real Pattern · 100 Marks",
    board: "UP Board / CBSE",
    summary: "पूर्णांक 100, समय 3 घंटे 15 मिनट — आव्यूह प्रतिलोम (A⁻¹), किंग प्रॉपर्टी निश्चित समाकलन, अवकल समीकरण, सदिश व प्रायिकता बेज प्रमेय।",
    keyPoints: [
      "पूर्णांक: 100 अंक (कोई प्रयोगात्मक नहीं) | समय: 3 घंटे 15 मिनट",
      "समाकलन: ∫₀^(π/2) √sinx/(√sinx+√cosx) dx = π/4 (हर साल का सबसे लोकप्रिय प्रश्न)",
      "आव्यूह व सारणिक: 3×3 आव्यूह का प्रतिलोम A⁻¹ = adj(A)/|A| (8 अंक)",
      "सदिश एवं 3D ज्यामिति: लंबवत शर्त a·b = 0 एवं न्यूनतम दूरी सूत्र",
    ],
    content: `### परीक्षा निर्देश (UP Board / CBSE Real Format)
- **समय:** 3 घंटे 15 मिनट | **पूर्णांक:** 100 अंक (UP Board) / 80 अंक (CBSE)

### खंड 'अ' — बहुविकल्पीय प्रश्न (MCQs — हल सहित)
1. **∫ sec²x dx का मान?** → **उत्तर: tan x + C**
2. **दो सदिश a व b परस्पर लंबवत होंगे यदि?** → **उत्तर: a · b = 0**
3. **अवकल समीकरण d²y/dx² + 3(dy/dx)³ = 0 की कोटि (Order)?** → **उत्तर: 2**
4. **यदि |A| = 0, तो आव्यूह A कहलाता है?** → **उत्तर: अव्युत्क्रमणीय आव्यूह (Singular Matrix)**

### लघु उत्तरीय प्रश्न (2–5 अंक)
### Q1. मान ज्ञात कीजिए: ∫₀^(π/2) [√sin x / (√sin x + √cos x)] dx (5 अंक)
**हल:** माना I = ∫₀^(π/2) [√sin x / (√sin x + √cos x)] dx ...(1)
किंग प्रॉपर्टी (x → π/2 - x) लगाने पर:
I = ∫₀^(π/2) [√cos x / (√cos x + √sin x)] dx ...(2)
समीकरण (1) + (2) जोड़ने पर:
2I = ∫₀^(π/2) 1 dx = π/2 ⇒ **I = π/4**।

### Q2. यदि सदिश a = 2î + λĵ + k̂ और b = î - 2ĵ + 3k̂ परस्पर लंबवत हैं, तो λ का मान ज्ञात कीजिए। (2 अंक)
**हल:** लंबवत के लिए a·b = 0 ⇒ 2(1) + λ(-2) + 1(3) = 0 ⇒ 5 - 2λ = 0 ⇒ **λ = 5/2**।

### दीर्घ उत्तरीय प्रश्न (8 अंक)
### Q3. आव्यूह विधि से रैखिक समीकरण हल करने के चरण लिखिए।
**हल:** समीकरण निकाय को **AX = B** के रूप में लिखते हैं। यदि **|A| ≠ 0**, तो **X = A⁻¹B**, जहाँ **A⁻¹ = adj(A) / |A|**।
(इसी सूत्र से 3×3 आव्यूह के बोर्ड प्रश्न पूरे 8 अंक में हल किए जाते हैं।)`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_pyq_c12_hindi",
    type: "pyq",
    classLevel: "Class 12",
    subject: "Hindi",
    chapter: "Real Board Paper Pattern — General Hindi (सामान्य हिंदी · 302)",
    title: "Class 12 General Hindi — Full Board Pattern PYQ Paper & Solutions",
    yearLabel: "UP Board Real Pattern · 100 Marks",
    board: "UP Board / CBSE",
    summary: "पूर्णांक 100, समय 3 घंटे 15 मिनट — साहित्यिक परिचय, पंचलाइट/बहादुर कहानी का उद्देश्य, रस-छंद-अलंकार, संधि व महत्वपूर्ण निबंध विषय।",
    keyPoints: [
      "खंड 'क' (50 अंक): गद्य/पद्य साहित्य इतिहास, गद्यांश-पद्यांश, साहित्यिक परिचय व खंडकाव्य",
      "खंड 'ख' (50 अंक): संस्कृत दिग्दर्शिका, रस-छंद-अलंकार, मुहावरे, पत्र लेखन व निबंध",
      "मोस्ट रिपीटेड साहित्यिक परिचय: वासुदेवशरण अग्रवाल, हजारीप्रसाद द्विवेदी, महादेवी वर्मा, मैथिलीशरण गुप्त",
    ],
    content: `### परीक्षा निर्देश (UP Board Real Format)
- **समय:** 3 घंटे 15 मिनट | **पूर्णांक:** 100 अंक | **खंड 'क':** 50 अंक | **खंड 'ख':** 50 अंक

### खंड 'क' — बहुविकल्पीय साहित्य प्रश्न (हल सहित)
1. **'आवारा मसीहा' किसकी जीवनी पर आधारित है?** → **उत्तर: शरतचंद्र चट्टोपाध्याय (लेखक: विष्णु प्रभाकर)**
2. **'कामायनी' के रचयिता कौन हैं?** → **उत्तर: जयशंकर प्रसाद**
3. **'हिंदी का प्रथम उपन्यास' माना जाता है?** → **उत्तर: परीक्षा गुरु (लाला श्रीनिवास दास)**
4. **'अशोक के फूल' निबंध संग्रह के लेखक हैं?** → **उत्तर: हजारीप्रसाद द्विवेदी**

### खंड 'ख' — अनिवार्य व्याकरण व काव्य सौंदर्य
### Q1. 'पंचलाइट' कहानी का उद्देश्य संक्षेप में लिखिए। (5 अंक)
**उत्तर:** फणीश्वरनाथ रेणु की कहानी 'पंचलाइट' में ग्राम समाज की रूढ़िवादिता व जाति-बिरादरी के अहंकार पर करारा व्यंग्य किया गया है। अंत में आवश्यकता पड़ने पर समाज गोधन की प्रतिभा का सम्मान कर उसे माफ कर देता है — संदेश है कि **आवश्यकता आविष्कार और एकता की जननी है**।

### Q2. श्लेष अलंकार की परिभाषा एवं उदाहरण लिखिए। (2 अंक)
**उत्तर:** जहाँ एक शब्द एक ही बार प्रयुक्त हो, पर उसके एक से अधिक अर्थ निकलें, वहाँ श्लेष अलंकार होता है।
- **उदाहरण:** *"रहिमन पानी राखिये, बिन पानी सब सून। पानी गये न ऊबरै, मोती, मानुष, चून।"*

### Q3. 'दोहा' एवं 'कुंडलिया' छंद की मुख्य विशेषता लिखिए। (2 अंक)
**उत्तर:** दोहा अर्ध-सम मात्रिक छंद है (प्रथम-तृतीय: **13-13 मात्राएँ**, द्वितीय-चतुर्थ: **11-11 मात्राएँ**)। कुंडलिया 6 चरणों वाला विषम मात्रिक छंद है (दोहा + रोला, जिस शब्द से शुरू उसी पर समाप्त)।`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "builtin_pyq_c12_eng",
    type: "pyq",
    classLevel: "Class 12",
    subject: "English",
    chapter: "Real Board Paper Pattern — English (316)",
    title: "Class 12 English — Full Board Pattern PYQ Paper & Solutions",
    yearLabel: "UP/CBSE Real Pattern · 100 Marks",
    board: "UP Board / CBSE",
    summary: "Time 3 hrs 15 mins, Marks 100 (UP) / 80 (CBSE) — Unseen Passage, Article & Letter, Synthesis/Transformation, and Flamingo/Vistas repeated Q&A.",
    keyPoints: [
      "Section A (Reading): 15 marks unseen passage + vocabulary",
      "Section B (Writing): Article writing (10 marks) & Letter to Editor/Complaint (10 marks)",
      "Section C (Grammar): Narration, Synthesis, Transformation, Syntax & Idioms",
      "Section D (Literature): The Last Lesson, Lost Spring, Deep Water & Central Idea",
    ],
    content: `### Exam Format (UP Board / CBSE Real Pattern)
- **Time:** 3 Hours 15 Minutes | **Marks:** 100 (UP Board) / 80 (CBSE)

### Section C — Grammar PYQs (Solved)
1. **Change to Indirect Speech:** She said to me, "Do you like tea?" → **Answer: She asked me if I liked tea.**
2. **Transformation (Passive):** "Who broke the glass?" → **Answer: By whom was the glass broken?**
3. **Syntax correction:** "He is senior than me." → **Answer: He is senior to me.**

### Section D — Literature Repeated Questions
### Q1. What did M. Hamel say about the French language in "The Last Lesson"? (4 Marks)
**Answer:** M. Hamel called French the **most beautiful, clearest, and most logical language** in the world. He urged the villagers to guard it among themselves because when people are enslaved, holding fast to their language is like having the key to their prison.

### Q2. How did Douglas overcome his fear of water in "Deep Water"? (4 Marks)
**Answer:** Douglas hired a swimming instructor who trained him step by step for months using a rope and pulley. Later, Douglas tested himself alone in Lake Wentworth and Warm Lake until every trace of terror vanished.

### Q3. Central Idea of "My Mother at Sixty-Six". (4 Marks)
**Answer:** Kamala Das portrays the universal pain of watching a parent grow old and the fear of separation. Despite her ache, she hides her sadness behind a warm smile, expressing love, hope, and reassurance.`,
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  ...(CLASS_12_DRIVE_STUDY_NOTES as StudyNoteLibraryItem[]),
];

function readCustomItems(): StudyNoteLibraryItem[] {
  const raw = readJsonMirror<unknown>(METADATA_NAME, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x: any) => x && typeof x.id === "string" && typeof x.title === "string")
    .map((x: any) => ({
      id: String(x.id).slice(0, 80),
      type: x.type === "pyq" ? "pyq" : "note",
      classLevel: sanitizeText(x.classLevel || "Class 10", 40),
      subject: sanitizeText(x.subject || "General", 80),
      chapter: sanitizeText(x.chapter || "General Chapter", 180),
      title: sanitizeText(x.title, 180),
      yearLabel: x.yearLabel ? sanitizeText(x.yearLabel, 80) : undefined,
      board: x.board ? sanitizeText(x.board, 80) : undefined,
      summary: sanitizeText(x.summary || "", 1000),
      content: sanitizeText(x.content || "", 30000),
      keyPoints: parseKeyPoints(x.keyPoints),
      pdfUrl: x.pdfUrl ? sanitizeText(x.pdfUrl, 260) : undefined,
      pdfFileName: typeof x.pdfFileName === "string" ? path.basename(x.pdfFileName) : undefined,
      pdfOriginalName: x.pdfOriginalName ? sanitizeText(x.pdfOriginalName, 160) : undefined,
      pdfSizeBytes: typeof x.pdfSizeBytes === "number" ? x.pdfSizeBytes : undefined,
      fileUrl: x.fileUrl ? sanitizeText(x.fileUrl, 260) : undefined,
      fileName: typeof x.fileName === "string" ? path.basename(x.fileName) : undefined,
      originalFileName: x.originalFileName ? sanitizeText(x.originalFileName, 180) : undefined,
      fileSizeBytes: typeof x.fileSizeBytes === "number" ? x.fileSizeBytes : undefined,
      mimeType: x.mimeType ? sanitizeText(x.mimeType, 100) : undefined,
      fileExt: x.fileExt ? sanitizeText(x.fileExt, 12) : undefined,
      uploadedByUid: x.uploadedByUid ? sanitizeText(x.uploadedByUid, 120) : undefined,
      uploadedByName: x.uploadedByName ? sanitizeText(x.uploadedByName, 120) : undefined,
      builtIn: false,
      createdAt: typeof x.createdAt === "string" ? x.createdAt : new Date().toISOString(),
      updatedAt: typeof x.updatedAt === "string" ? x.updatedAt : undefined,
    }));
}

function readHiddenBuiltInIds(): Set<string> {
  const raw = readJsonMirror<unknown>(HIDDEN_BUILTINS_NAME, []);
  if (!Array.isArray(raw)) return new Set();
  const valid = new Set(BUILT_IN_STUDY_NOTES.map((i) => i.id));
  return new Set(raw.filter((x): x is string => typeof x === "string" && valid.has(x)));
}

export function getHiddenBuiltInStudyNotesCount(): number {
  return readHiddenBuiltInIds().size;
}

export function restoreHiddenBuiltInStudyNotes(): number {
  const hidden = readHiddenBuiltInIds();
  const count = hidden.size;
  if (count > 0) {
    writeJsonMirror(HIDDEN_BUILTINS_NAME, []);
  }
  return count;
}

export function listAllStudyNotes(filters?: {
  type?: string;
  classLevel?: string;
  subject?: string;
}): StudyNoteLibraryItem[] {
  const hidden = readHiddenBuiltInIds();
  const custom = readCustomItems();
  const visibleBuiltIns = BUILT_IN_STUDY_NOTES.filter((i) => !hidden.has(i.id));
  let all = [...custom, ...visibleBuiltIns];

  if (filters?.type === "note" || filters?.type === "pyq") {
    all = all.filter((i) => i.type === filters.type);
  }
  if (filters?.classLevel && filters.classLevel.toLowerCase() !== "all") {
    const target = filters.classLevel.toLowerCase();
    all = all.filter((i) => i.classLevel.toLowerCase() === target);
  }
  if (filters?.subject && filters.subject.toLowerCase() !== "all") {
    const target = filters.subject.toLowerCase();
    all = all.filter((i) => i.subject.toLowerCase() === target);
  }
  return all;
}

export function addStudyNoteLibraryItem(input: {
  type: string;
  classLevel: string;
  subject: string;
  chapter: string;
  title: string;
  yearLabel?: string;
  board?: string;
  summary?: string;
  content?: string;
  keyPoints?: string | string[];
  pdfDataUrl?: string;
  pdfOriginalName?: string;
}): StudyNoteLibraryItem {
  const title = sanitizeText(input.title, 180);
  if (!title) {
    throw new Error("Please enter a title for the note or question paper.");
  }
  const classLevel = sanitizeText(input.classLevel || "Class 10", 40);
  const subject = sanitizeText(input.subject || "General", 80);
  const chapter = sanitizeText(input.chapter || title, 180);
  const itemType: StudyNoteItemType = input.type === "pyq" ? "pyq" : "note";
  const content = sanitizeText(input.content || "", 30000);
  const summary = sanitizeText(input.summary || "", 1000);

  let pdfUrl: string | undefined;
  let pdfFileName: string | undefined;
  let pdfOriginalName: string | undefined;
  let pdfSizeBytes: number | undefined;

  const id = `sn_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

  if (input.pdfDataUrl && input.pdfDataUrl.trim()) {
    const { buffer } = validatePdfDataUrl(input.pdfDataUrl);
    ensureDirs();
    pdfFileName = `${id}.pdf`;
    for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
      try {
        const dest = assertWithinDir(dir, path.join(dir, pdfFileName));
        fs.writeFileSync(dest, buffer, { mode: 0o644 });
      } catch {
        // best effort mirror
      }
    }
    pdfUrl = `/api/study-notes/file/${encodeURIComponent(pdfFileName)}`;
    pdfOriginalName = sanitizeText(input.pdfOriginalName || `${title}.pdf`, 160);
    pdfSizeBytes = buffer.length;
  }

  if (!content && !pdfUrl && !summary) {
    throw new Error("Please add note text/content OR attach a PDF file.");
  }

  const newItem: StudyNoteLibraryItem = {
    id,
    type: itemType,
    classLevel,
    subject,
    chapter,
    title,
    yearLabel: input.yearLabel ? sanitizeText(input.yearLabel, 80) : undefined,
    board: input.board ? sanitizeText(input.board, 80) : "UP Board / CBSE",
    summary:
      summary ||
      (pdfOriginalName
        ? `Uploaded PDF: ${pdfOriginalName}`
        : content.slice(0, 180)),
    content,
    keyPoints: parseKeyPoints(input.keyPoints),
    pdfUrl,
    pdfFileName,
    pdfOriginalName,
    pdfSizeBytes,
    builtIn: false,
    createdAt: new Date().toISOString(),
  };

  const existing = readCustomItems();
  existing.unshift(newItem);
  writeJsonMirror(METADATA_NAME, existing);
  return newItem;
}

export function getStudyNoteLibraryItemById(id: string): StudyNoteLibraryItem | null {
  const cleanId = String(id || "").trim();
  if (!cleanId) return null;
  const custom = readCustomItems().find((i) => i.id === cleanId);
  if (custom) return custom;
  return BUILT_IN_STUDY_NOTES.find((i) => i.id === cleanId) || null;
}

export function addUploadedStudyNoteFile(params: {
  buffer: Buffer;
  originalFileName: string;
  title: string;
  classLevel: string;
  subject: string;
  chapter?: string;
  summary?: string;
  uploadedByUid?: string;
  uploadedByName?: string;
}): StudyNoteLibraryItem {
  if (!Buffer.isBuffer(params.buffer) || params.buffer.length === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (params.buffer.length > MAX_NOTE_UPLOAD_BYTES) {
    throw new Error("File size must be 25 MB or less.");
  }

  const rawName = path.basename(String(params.originalFileName || "note.pdf"));
  const ext = path.extname(rawName).toLowerCase();
  const mimeType = ALLOWED_NOTE_EXTENSIONS[ext];
  if (!mimeType) {
    throw new Error("Allowed file types: PDF, DOC, DOCX, JPG, JPEG, PNG, WEBP.");
  }

  // Basic magic byte checks for PDF and PNG/JPEG
  if (ext === ".pdf" && params.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new Error("Invalid PDF file header.");
  }
  if (ext === ".docx" && (params.buffer[0] !== 0x50 || params.buffer[1] !== 0x4b)) {
    throw new Error("Invalid DOCX document.");
  }

  const title = sanitizeText(params.title, 180);
  if (!title) throw new Error("Please enter a title for your Study Notes.");

  const classLevel = sanitizeText(params.classLevel || "Class 10", 40);
  const subject = sanitizeText(params.subject || "General", 80);
  const chapter = sanitizeText(params.chapter || title, 180);
  const id = `sn_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const storedName = `${id}${ext}`;

  ensureDirs();
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const dest = assertWithinDir(dir, path.join(dir, storedName));
      const tmp = `${dest}.tmp`;
      fs.writeFileSync(tmp, params.buffer, { mode: 0o600 });
      fs.renameSync(tmp, dest);
    } catch {
      // best-effort mirror
    }
  }

  const fileUrl = `/api/study-notes/upload-file/${encodeURIComponent(storedName)}`;
  const newItem: StudyNoteLibraryItem = {
    id,
    type: "note",
    classLevel,
    subject,
    chapter,
    title,
    board: "Student Upload",
    summary: sanitizeText(params.summary || `Study Notes (${ext.replace(".", "").toUpperCase()}) · ${rawName}`, 1000),
    content: "",
    keyPoints: [],
    fileUrl,
    fileName: storedName,
    originalFileName: sanitizeText(rawName, 180),
    fileSizeBytes: params.buffer.length,
    mimeType,
    fileExt: ext.replace(".", ""),
    ...(ext === ".pdf"
      ? {
          pdfUrl: fileUrl,
          pdfFileName: storedName,
          pdfOriginalName: sanitizeText(rawName, 180),
          pdfSizeBytes: params.buffer.length,
        }
      : {}),
    uploadedByUid: sanitizeText(params.uploadedByUid || "", 120) || undefined,
    uploadedByName: sanitizeText(params.uploadedByName || "", 120) || undefined,
    builtIn: false,
    createdAt: new Date().toISOString(),
  };

  const existing = readCustomItems();
  existing.unshift(newItem);
  writeJsonMirror(METADATA_NAME, existing);
  return newItem;
}

export function deleteStudyNoteLibraryItem(id: string): { deleted: boolean; reason?: string } {
  const cleanId = String(id || "").trim();
  if (BUILT_IN_STUDY_NOTES.some((i) => i.id === cleanId)) {
    const hidden = readHiddenBuiltInIds();
    if (hidden.has(cleanId)) {
      return { deleted: false, reason: "Item is already hidden." };
    }
    hidden.add(cleanId);
    writeJsonMirror(HIDDEN_BUILTINS_NAME, Array.from(hidden));
    return { deleted: true };
  }

  const existing = readCustomItems();
  const target = existing.find((i) => i.id === cleanId);
  if (!target) {
    return { deleted: false, reason: "Study note not found." };
  }
  const remaining = existing.filter((i) => i.id !== cleanId);
  writeJsonMirror(METADATA_NAME, remaining);

  const filesToDelete = new Set<string>();
  if (target.pdfFileName) filesToDelete.add(path.basename(target.pdfFileName));
  if (target.fileName) filesToDelete.add(path.basename(target.fileName));

  for (const fname of filesToDelete) {
    if (SAFE_PDF_FILENAME_RE.test(fname) || SAFE_UPLOAD_FILENAME_RE.test(fname)) {
      for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
        try {
          const full = assertWithinDir(dir, path.join(dir, fname));
          if (fs.existsSync(full)) fs.unlinkSync(full);
        } catch {
          // ignore cleanup error
        }
      }
    }
  }
  return { deleted: true };
}

export function readStudyNotePdfFile(
  fileName: string
): { buffer: Buffer; mimeType: string } | null {
  const clean = path.basename(String(fileName || "").trim());
  if (!SAFE_PDF_FILENAME_RE.test(clean) && !SAFE_UPLOAD_FILENAME_RE.test(clean)) return null;
  const ext = path.extname(clean).toLowerCase();
  const mimeType = ALLOWED_NOTE_EXTENSIONS[ext] || "application/pdf";
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const full = assertWithinDir(dir, path.join(dir, clean));
      if (fs.existsSync(full)) {
        return { buffer: fs.readFileSync(full), mimeType };
      }
    } catch {
      // continue to mirror
    }
  }
  return null;
}

export function readStudyNoteUploadedFile(
  fileName: string
): { buffer: Buffer; mimeType: string; ext: string } | null {
  const clean = path.basename(String(fileName || "").trim());
  if (!SAFE_UPLOAD_FILENAME_RE.test(clean)) return null;
  const ext = path.extname(clean).toLowerCase();
  const mimeType = ALLOWED_NOTE_EXTENSIONS[ext] || "application/octet-stream";
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const full = assertWithinDir(dir, path.join(dir, clean));
      if (fs.existsSync(full)) {
        return { buffer: fs.readFileSync(full), mimeType, ext };
      }
    } catch {
      // continue to mirror
    }
  }
  return null;
}
