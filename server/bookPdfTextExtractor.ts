import fs from "fs";
import type {
  BookPdfDiagram,
  BookPdfEntry,
  BookPdfMcq,
  BookPdfMindMap,
} from "./bookPdfLibrary.ts";
import { CLASS_9_STUDY_PACKS } from "./class9StudyPacks.ts";
import { CLASS_10_STUDY_PACKS } from "./class10StudyPacks.ts";
import { CLASS_11_STUDY_PACKS } from "./class11StudyPacks.ts";
import { CLASS_12_STUDY_PACKS } from "./class12StudyPacks.ts";
import {
  buildConceptDiagram,
  buildMindMap,
  hydrateMcqsFromPack,
  type CuratedChapterPack,
} from "./studyPackTypes.ts";

export interface ExtractedPdfInfo {
  pageCount: number;
  text: string;
  isKrutidev: boolean;
}

export interface HeuristicChapterMatch {
  chapterNumber?: number;
  part?: number;
  title?: string;
  titleHi?: string;
  topic?: string;
  topicHi?: string;
  subBook?: string;
  pack?: CuratedChapterPack;
  source: "curated_text" | "curated_filename" | "filename_pattern";
}

const ALL_CURATED_PACKS: CuratedChapterPack[] = [
  ...CLASS_9_STUDY_PACKS,
  ...CLASS_10_STUDY_PACKS,
  ...CLASS_11_STUDY_PACKS,
  ...CLASS_12_STUDY_PACKS,
];

const SUBJECT_NAMES_HI: Record<string, string> = {
  mathematics: "गणित",
  maths: "गणित",
  science: "विज्ञान",
  physics: "भौतिक विज्ञान",
  chemistry: "रसायन विज्ञान",
  biology: "जीव विज्ञान",
  hindi: "हिंदी",
  english: "अंग्रेजी",
  social_science: "सामाजिक विज्ञान",
  history: "इतिहास",
  geography: "भूगोल",
  political_science: "राजनीति विज्ञान",
  economics: "अर्थशास्त्र",
  accountancy: "लेखाशास्त्र",
  business_studies: "व्यवसाय अध्ययन",
  sanskrit: "संस्कृत",
  computer_science: "कंप्यूटर विज्ञान",
};

export function isKrutidevGarbledText(text: string): boolean {
  const sample = String(text || "").slice(0, 3500);
  if (sample.length < 25) return false;
  // High concentration of Latin-1 / Krutidev glyphs combined with minimal Unicode Devanagari
  const devanagariCount = (sample.match(/[\u0900-\u097F]/g) || []).length;
  if (devanagariCount >= 25) return false;
  const krutidevTokenRe =
    /(?:v\/;k;|Hkkx|inkFkZ|ijek\.kq|oS\|qr|xq#Rok|dk;Z|mQtkZ|izdk'k|pqEcd|jklk;fud|vEy|dkcZu|tSo|fu;a=\.k|ek=d|ekiu|ljy js\[kk|lery|xfr|nksyu|rjaxsa|xkml|la\/kkfj=|izR;korhZ|ukfHkd|v\/kZpkyd)/i;
  if (krutidevTokenRe.test(sample)) return true;
  const mojibakePunctCount = (
    sample.match(/[¡¢£¤¥¦§¨©ª«¬®¯°±²³´µ¶·¸¹º»¼½¾¿]/g) || []
  ).length;
  return mojibakePunctCount >= 12;
}

export function isRawUnreadableTitle(title?: string | null): boolean {
  const t = String(title || "").trim();
  if (!t || t.length < 4) return true;
  // Random alphanumeric uploaded filenames e.g. MFGFhrMQ8TyM7NzhB2HW or _12345
  if (/^[A-Za-z0-9_-]{10,}$/.test(t) && !/^(chapter|part|lesson)/i.test(t)) {
    return true;
  }
  if (/^[-_\s.]+$/.test(t) || /\.pdf$/i.test(t)) return true;
  if (
    /डाउनलोड|एनसीईआरटी|part\s*[12][\s_-]*$|^(book|chapter|ch|doc|document|scan|untitled|file|ncert|pdf|download|img|camscanner)/i.test(
      t
    )
  ) {
    return true;
  }
  // Underscore junk like NCERT-Maths-book-_______-1
  if (/_{3,}/.test(t)) return true;
  return false;
}

let cachedPdfjs: any = null;

function ensureNodePdfPolyfills() {
  const g = globalThis as Record<string, unknown>;
  if (typeof g.DOMMatrix === "undefined") {
    class MinimalDOMMatrix {
      a = 1;
      b = 0;
      c = 0;
      d = 1;
      e = 0;
      f = 0;
      is2D = true;
      isIdentity = true;
      constructor(init?: number[] | string) {
        if (Array.isArray(init) && init.length >= 6) {
          [this.a, this.b, this.c, this.d, this.e, this.f] = init;
          this.isIdentity = false;
        }
      }
      multiplySelf() { return this; }
      preMultiplySelf() { return this; }
      translateSelf() { return this; }
      scaleSelf() { return this; }
      rotateSelf() { return this; }
      invertSelf() { return this; }
      translate() { return new MinimalDOMMatrix([this.a, this.b, this.c, this.d, this.e, this.f]); }
      scale() { return new MinimalDOMMatrix([this.a, this.b, this.c, this.d, this.e, this.f]); }
      multiply() { return new MinimalDOMMatrix([this.a, this.b, this.c, this.d, this.e, this.f]); }
      inverse() { return new MinimalDOMMatrix(); }
      transformPoint(p?: { x?: number; y?: number }) {
        return { x: Number(p?.x || 0), y: Number(p?.y || 0), z: 0, w: 1 };
      }
      toFloat64Array() {
        return new Float64Array([this.a, this.b, 0, 0, this.c, this.d, 0, 0, 0, 0, 1, 0, this.e, this.f, 0, 1]);
      }
    }
    g.DOMMatrix = MinimalDOMMatrix;
  }
  if (typeof g.Path2D === "undefined") {
    class MinimalPath2D {
      addPath() {}
      closePath() {}
      moveTo() {}
      lineTo() {}
      bezierCurveTo() {}
      quadraticCurveTo() {}
      arc() {}
      arcTo() {}
      ellipse() {}
      rect() {}
    }
    g.Path2D = MinimalPath2D;
  }
}

async function getPdfJs() {
  if (!cachedPdfjs) {
    ensureNodePdfPolyfills();
    cachedPdfjs = await import("pdfjs-dist/legacy/build/pdf.js");
  }
  return cachedPdfjs;
}

export async function extractRealPdfInfo(
  filePath: string,
  maxPagesToRead = 6
): Promise<ExtractedPdfInfo> {
  if (!filePath || !fs.existsSync(filePath)) {
    return { pageCount: 0, text: "", isKrutidev: false };
  }
  try {
    const rawBuffer = fs.readFileSync(filePath);
    const data = new Uint8Array(
      rawBuffer.buffer,
      rawBuffer.byteOffset,
      rawBuffer.byteLength
    );
    const pdfjs = await getPdfJs();
    const loadingTask = pdfjs.getDocument({
      data,
      verbosity: 0,
      useWorkerFetch: false,
      disableFontFace: true,
      isEvalSupported: false,
    });
    const pdf = await loadingTask.promise;
    const pageCount = Number(pdf.numPages || 0);
    const limit = Math.min(pageCount, Math.max(1, maxPagesToRead));
    const chunks: string[] = [];
    for (let p = 1; p <= limit; p++) {
      try {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const line = (content.items || [])
          .map((item) => ("str" in item ? String(item.str || "") : ""))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        if (line) chunks.push(line);
      } catch {
        // Ignore single page decode error
      }
    }
    try {
      const maybeDestroy = (pdf as unknown as { destroy?: () => Promise<void> }).destroy;
      if (typeof maybeDestroy === "function") {
        await maybeDestroy.call(pdf);
      }
    } catch {
      // Ignore cleanup warning
    }
    const text = chunks.join("\n").slice(0, 24000);
    return {
      pageCount,
      text,
      isKrutidev: isKrutidevGarbledText(text),
    };
  } catch (err) {
    console.warn("[bookPdfTextExtractor] PDF extraction warning:", err);
    return { pageCount: 0, text: "", isKrutidev: false };
  }
}

export function findCuratedChapterPack(entry: {
  classId: string;
  subjectKey: string;
  part?: number;
  chapterNumber?: number;
  title?: string;
  titleHi?: string;
}): CuratedChapterPack | null {
  const cls = String(entry.classId || "").trim();
  const subj = String(entry.subjectKey || "").trim().toLowerCase();
  const normalizedSubj = subj === "maths" ? "mathematics" : subj;
  const part = entry.part ? Number(entry.part) : undefined;
  const ch = entry.chapterNumber ? Number(entry.chapterNumber) : undefined;

  const candidates = ALL_CURATED_PACKS.filter(
    (p) => p.classId === cls && p.subjectKey === normalizedSubj
  );
  if (candidates.length === 0) return null;

  if (ch && ch > 0) {
    const exactWithPart = candidates.find(
      (p) => p.chapterNumber === ch && (!part || !p.part || p.part === part)
    );
    if (exactWithPart) return exactWithPart;
    const exactCh = candidates.find((p) => p.chapterNumber === ch);
    if (exactCh) return exactCh;
  }

  const hay = `${entry.title || ""} ${entry.titleHi || ""}`.toLowerCase();
  if (hay.trim().length > 2) {
    for (const p of candidates) {
      for (const kw of p.keywords) {
        if (hay.includes(kw.toLowerCase())) {
          return p;
        }
      }
    }
  }
  return null;
}

function detectNcertOfficialCode(
  fileName: string,
  classId: string,
  subjectKey: string
): { chapterNumber?: number; part?: number } | null {
  const lower = String(fileName || "").toLowerCase();
  // Match codes like ihsc101, jesc105, keph102, keph203, leph104, leph202, kech101, kech201, etc.
  const m = lower.match(
    /(?:ihsc|iesc|ihmh|iemh|jhsc|jesc|jhmh|jemh|khph|keph|khch|kech|lhph|leph|lhch|lech|khmh|kemh|lhmh|lemh)([12])(\d{2}|an|ps|pr)/
  );
  if (!m) return null;
  const bookPart = Number(m[1]);
  const suffix = m[2];
  if (suffix === "an") {
    return { part: bookPart, chapterNumber: 999 };
  }
  if (suffix === "ps" || suffix === "pr") {
    return { part: bookPart, chapterNumber: 901 };
  }
  const num = Number(suffix);
  if (!Number.isFinite(num) || num <= 0) return null;

  // Map NCERT Part 2 numbering offsets to textbook chapter numbers
  if (bookPart === 2) {
    if (classId === "11" && subjectKey === "physics") {
      return { part: 2, chapterNumber: num + 7 }; // Part 2 PDF 01..07 = Ch 8..14
    }
    if (classId === "11" && subjectKey === "chemistry") {
      return { part: 2, chapterNumber: num + 6 }; // Part 2 PDF 01..03 = Ch 7..9
    }
    if (classId === "12" && subjectKey === "physics") {
      return { part: 2, chapterNumber: num + 8 }; // Part 2 PDF 01..06 = Ch 9..14
    }
  }
  return { part: bookPart, chapterNumber: num };
}

export function classifyPdfChapterHeuristic(
  entry: BookPdfEntry,
  pdfText: string,
  pageCount: number
): HeuristicChapterMatch | null {
  const cls = String(entry.classId || "").trim();
  const subj =
    entry.subjectKey === "maths"
      ? "mathematics"
      : String(entry.subjectKey || "").trim().toLowerCase();
  const combinedHay = `${pdfText || ""}\n${entry.pdfOriginalName || ""}\n${entry.title || ""}\n${entry.titleHi || ""}`;
  const lowerHay = combinedHay.toLowerCase();

  // 1. Check Krutidev fingerprints + Unicode keywords across curated packs for this class/subject
  const classSubjPacks = ALL_CURATED_PACKS.filter(
    (p) => p.classId === cls && p.subjectKey === subj
  );
  let bestPack: CuratedChapterPack | null = null;
  let bestScore = 0;

  for (const pack of classSubjPacks) {
    let score = 0;
    for (const kw of pack.keywords) {
      if (lowerHay.includes(kw.toLowerCase())) {
        score += kw.length >= 8 ? 5 : 3;
      }
    }
    for (const hint of pack.krutidevHints || []) {
      if (combinedHay.includes(hint) || lowerHay.includes(hint.toLowerCase())) {
        score += 4;
      }
    }
    if (
      entry.part &&
      pack.part &&
      Number(entry.part) === pack.part &&
      score > 0
    ) {
      score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestPack = pack;
    }
  }

  if (bestPack && bestScore >= 4) {
    return {
      chapterNumber: bestPack.chapterNumber,
      part: bestPack.part ?? entry.part,
      title: bestPack.title,
      titleHi: bestPack.titleHi,
      topic: bestPack.topic,
      topicHi: bestPack.topicHi,
      subBook: bestPack.subBook || entry.subBook,
      pack: bestPack,
      source: "curated_text",
    };
  }

  // 2. Check NCERT official codes or filename numbers
  const ncertCode = detectNcertOfficialCode(
    entry.pdfOriginalName || "",
    cls,
    subj
  );
  if (ncertCode?.chapterNumber) {
    const pack = findCuratedChapterPack({
      classId: cls,
      subjectKey: subj,
      part: ncertCode.part ?? entry.part,
      chapterNumber: ncertCode.chapterNumber,
    });
    if (pack) {
      return {
        chapterNumber: pack.chapterNumber,
        part: pack.part ?? ncertCode.part,
        title: pack.title,
        titleHi: pack.titleHi,
        topic: pack.topic,
        topicHi: pack.topicHi,
        subBook: pack.subBook || entry.subBook,
        pack,
        source: "curated_filename",
      };
    }
  }

  // 3. Check existing chapterNumber / filename patterns
  const orig = String(entry.pdfOriginalName || "");
  let detectedPart = entry.part;
  const partMatch = `${orig} ${entry.title || ""}`.match(
    /(?:part|bhag|भाग|खण्ड|खंड|p)[_\s-]*([12])/i
  );
  if (!detectedPart && partMatch) {
    detectedPart = Number(partMatch[1]);
  }

  let detectedChapter = entry.chapterNumber;
  if (!detectedChapter) {
    const isAns = /ans|answer|uttar|उत्तरमाला/i.test(`${orig} ${pdfText.slice(0, 600)}`);
    if (isAns) {
      detectedChapter = 999;
    } else {
      const chMatch = orig.match(
        /(?:chapter|ch|अध्याय|पाठ)[_\s.-]*(\d{1,2})/i
      );
      if (chMatch) {
        detectedChapter = Number(chMatch[1]);
      } else {
        const tailNum = orig.replace(/\.pdf$/i, "").match(/[-_\s](\d{1,2})$/);
        if (tailNum) {
          detectedChapter = Number(tailNum[1]);
        }
      }
    }
  }

  if (detectedChapter) {
    const pack = findCuratedChapterPack({
      classId: cls,
      subjectKey: subj,
      part: detectedPart,
      chapterNumber: detectedChapter,
    });
    if (pack) {
      return {
        chapterNumber: pack.chapterNumber,
        part: pack.part ?? detectedPart,
        title: pack.title,
        titleHi: pack.titleHi,
        topic: pack.topic,
        topicHi: pack.topicHi,
        subBook: pack.subBook || entry.subBook,
        pack,
        source: "curated_filename",
      };
    }

    const subjHi = SUBJECT_NAMES_HI[subj] || subj;
    if (detectedChapter === 999) {
      return {
        chapterNumber: 999,
        part: detectedPart,
        title: detectedPart
          ? `भाग ${detectedPart} — उत्तरमाला (Answer Key)`
          : "उत्तरमाला (Answer Key)",
        titleHi: detectedPart
          ? `भाग ${detectedPart} — उत्तरमाला (Answer Key)`
          : "उत्तरमाला (Answer Key)",
        topic: `${subjHi} — अभ्यास प्रश्न उत्तरमाला`,
        topicHi: `${subjHi} — अभ्यास प्रश्न उत्तरमाला`,
        source: "filename_pattern",
      };
    }
    return {
      chapterNumber: detectedChapter,
      part: detectedPart,
      title: detectedPart
        ? `भाग ${detectedPart} — अध्याय ${detectedChapter}`
        : `अध्याय ${detectedChapter}`,
      titleHi: detectedPart
        ? `भाग ${detectedPart} — अध्याय ${detectedChapter}`
        : `अध्याय ${detectedChapter}`,
      topic:
        pageCount > 0
          ? `कक्षा ${cls} ${subjHi} · ${pageCount} पृष्ठ`
          : `कक्षा ${cls} ${subjHi}`,
      source: "filename_pattern",
    };
  }

  // 4. Direct Devanagari chapter title heading in Unicode PDF text
  const devHeading = pdfText.match(
    /(?:अध्याय|पाठ)\s*[-–:\d]*\s*([\u0900-\u097F\s,–-]{4,60})/
  );
  if (devHeading && devHeading[1]) {
    const cleanHeading = devHeading[1].replace(/\s+/g, " ").trim();
    if (cleanHeading.length >= 4 && !/एनसीईआरटी|डाउनलोड/.test(cleanHeading)) {
      const chNumMatch = pdfText.match(/(?:अध्याय|पाठ)\s*[-–:]*\s*(\d{1,2})/);
      const num = chNumMatch ? Number(chNumMatch[1]) : undefined;
      const prefix = detectedPart
        ? num
          ? `भाग ${detectedPart} — अध्याय ${num}: `
          : `भाग ${detectedPart} — `
        : num
          ? `अध्याय ${num}: `
          : "";
      const fullTitle = `${prefix}${cleanHeading}`.slice(0, 140);
      return {
        chapterNumber: num,
        part: detectedPart,
        title: fullTitle,
        titleHi: fullTitle,
        source: "filename_pattern",
      };
    }
  }

  return null;
}

function buildReadableTextSummaryAndBranches(
  entry: BookPdfEntry,
  pdfText: string,
  isKrutidev: boolean
): {
  aiSummary: string;
  mindMap: BookPdfMindMap;
  diagrams: BookPdfDiagram[];
  mcqs: BookPdfMcq[];
} {
  const subj = entry.subjectKey === "maths" ? "mathematics" : entry.subjectKey;
  const subjHi = SUBJECT_NAMES_HI[subj] || entry.subjectKey;
  const displayTitle =
    entry.titleHi || entry.title || `कक्षा ${entry.classId} ${subjHi}`;

  const cleanText = !isKrutidev
    ? pdfText
        .replace(/not to be republished|© ncert|ncert/gi, " ")
        .replace(/\s+/g, " ")
        .trim()
    : "";

  const sentences = cleanText
    ? cleanText
        .split(/(?<=[।.?!])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 28 && s.length <= 240)
        .slice(0, 12)
    : [];

  const aiSummary =
    sentences.length >= 2
      ? sentences.slice(0, 4).join(" ").slice(0, 900)
      : `यह अध्ययन सामग्री कक्षा ${entry.classId} ${subjHi} (${displayTitle}) पर आधारित है। इसमें अध्याय की मुख्य अवधारणाएँ, परिभाषाएँ, महत्वपूर्ण सूत्र और परीक्षा-उपयोगी बिंदु संकलित किए गए हैं ताकि छात्र ऑनलाइन व ऑफलाइन दोनों माध्यमों से त्वरित पुनरावृत्ति कर सकें।`;

  const pts1 =
    sentences.slice(0, 3).map((s) => s.slice(0, 90)) ||
    [];
  const pts2 =
    sentences.slice(3, 6).map((s) => s.slice(0, 90)) ||
    [];

  const mindMap = buildMindMap(
    displayTitle.slice(0, 80),
    `कक्षा ${entry.classId} · ${subjHi}`,
    [
      {
        title: "मुख्य अवधारणाएँ",
        color: "#2563eb",
        points:
          pts1.length > 0
            ? pts1
            : [
                `${displayTitle} का मूल परिचय`,
                "प्रमुख परिभाषाएँ एवं शब्दावली",
                `कक्षा ${entry.classId} ${subjHi} आधारभूत सिद्धांत`,
              ],
      },
      {
        title: "महत्वपूर्ण बिंदु व तथ्य",
        color: "#059669",
        points:
          pts2.length > 0
            ? pts2
            : [
                "महत्वपूर्ण नियम एवं सूत्र",
                "मुख्य उदाहरण व अनुप्रयोग",
                "अभ्यास प्रश्नों से अवधारणा पुष्टि",
              ],
      },
      {
        title: "परीक्षा एवं पुनरावृत्ति",
        color: "#d97706",
        points: [
          entry.pageCount > 0
            ? `कुल ${entry.pageCount} पृष्ठों का संपूर्ण सार`
            : "संक्षिप्त अध्याय नोट्स",
          "SI मात्रक, चिह्न व चित्र का अभ्यास",
          "अभ्यास प्रश्नावली का नियमित समाधान",
        ],
      },
      {
        title: "त्वरित स्व-मूल्यांकन",
        color: "#7c3aed",
        points: [
          "मुख्य अवधारणाओं से MCQ अभ्यास",
          "कठिन बिंदुओं को अलग नोट करें",
          "ऑफ़लाइन मोड में पुनः दोहराएँ",
        ],
      },
    ]
  );

  const diagrams = [
    buildConceptDiagram(
      `${displayTitle.slice(0, 48)} — अवधारणा मानचित्र`,
      `कक्षा ${entry.classId} ${subjHi} के मुख्य अध्ययन स्तंभों का दृश्य आरेख।`,
      displayTitle.slice(0, 32),
      [
        "मूल परिभाषा व परिचय",
        "मुख्य नियम व सिद्धांत",
        "उदाहरण व अनुप्रयोग",
        "परीक्षा एवं MCQ अभ्यास",
      ]
    ),
  ];

  const existingMcqs = Array.isArray(entry.mcqs) && entry.mcqs.length > 0 ? entry.mcqs : [];
  const fallbackMcqs: BookPdfMcq[] =
    existingMcqs.length > 0
      ? existingMcqs
      : [
          {
            id: `bkq_${entry.id}_1`,
            question: `"${displayTitle}" कक्षा ${entry.classId} के किस विषय का महत्वपूर्ण अध्याय है?`,
            options: [
              subjHi,
              "सामान्य ज्ञान",
              "कंप्यूटर प्रोग्रामिंग",
              "चित्रकला",
            ],
            correctIndex: 0,
            explanation: `यह PDF पुस्तक कक्षा ${entry.classId} के ${subjHi} विषय के अंतर्गत संकलित है।`,
            topic: displayTitle,
            subject: entry.subjectKey,
            chapter: displayTitle,
            classId: entry.classId,
          },
          {
            id: `bkq_${entry.id}_2`,
            question: "किसी अध्याय के त्वरित पुनरावृत्ति (Revision) के लिए सबसे प्रभावी तरीका क्या है?",
            options: [
              "माइंड मैप, मुख्य सूत्र व अभ्यास प्रश्नों को दोहराना",
              "बिना समझे केवल पृष्ठ पलटना",
              "अभ्यास प्रश्न छोड़ देना",
              "केवल शीर्षक पढ़ना",
            ],
            correctIndex: 0,
            explanation:
              "माइंड मैप और प्रमुख अवधारणाओं के साथ MCQ हल करने से अध्याय लंबे समय तक याद रहता है।",
            topic: displayTitle,
            subject: entry.subjectKey,
            chapter: displayTitle,
            classId: entry.classId,
          },
          {
            id: `bkq_${entry.id}_3`,
            question: `${subjHi} के संख्यात्मक या सैद्धांतिक प्रश्नों को हल करते समय किसे प्राथमिकता देनी चाहिए?`,
            options: [
              "सही अवधारणा, सूत्र और स्पष्ट तर्क या मात्रक",
              "केवल अनुमान लगाना",
              "चरणों को छोड़ देना",
              "केवल अंतिम शब्द लिखना",
            ],
            correctIndex: 0,
            explanation:
              "बोर्ड एवं प्रतियोगी परीक्षाओं में सही अवधारणा, सूत्र व मात्रक लिखना अत्यंत आवश्यक है।",
            topic: displayTitle,
            subject: entry.subjectKey,
            chapter: displayTitle,
            classId: entry.classId,
          },
        ];

  return {
    aiSummary,
    mindMap,
    diagrams,
    mcqs: fallbackMcqs,
  };
}

export function buildRealPdfGroundedStudyAssets(
  entry: BookPdfEntry,
  extracted?: ExtractedPdfInfo
): {
  aiSummary: string;
  mindMap: BookPdfMindMap;
  diagrams: BookPdfDiagram[];
  mcqs: BookPdfMcq[];
} {
  const curated = findCuratedChapterPack(entry);
  if (curated) {
    const chTitle = entry.titleHi || entry.title || curated.titleHi;
    return {
      aiSummary: curated.aiSummary,
      mindMap: curated.mindMap,
      diagrams: curated.diagrams,
      mcqs:
        Array.isArray(entry.mcqs) && entry.mcqs.length > 0
          ? entry.mcqs
          : hydrateMcqsFromPack(
              entry.id,
              entry.subjectKey,
              entry.classId,
              chTitle,
              curated.mcqs
            ),
    };
  }

  // Try heuristic match from extracted text / filename if title wasn't classified yet
  if (extracted) {
    const match = classifyPdfChapterHeuristic(
      entry,
      extracted.text,
      extracted.pageCount
    );
    if (match?.pack) {
      const chTitle = match.pack.titleHi || entry.title;
      return {
        aiSummary: match.pack.aiSummary,
        mindMap: match.pack.mindMap,
        diagrams: match.pack.diagrams,
        mcqs:
          Array.isArray(entry.mcqs) && entry.mcqs.length > 0
            ? entry.mcqs
            : hydrateMcqsFromPack(
                entry.id,
                entry.subjectKey,
                entry.classId,
                chTitle,
                match.pack.mcqs
              ),
      };
    }
  }

  return buildReadableTextSummaryAndBranches(
    entry,
    extracted?.text || "",
    Boolean(extracted?.isKrutidev)
  );
}

export function listCuratedStudyPackMcqs(filters?: {
  classId?: string;
  medium?: string;
  subjectKey?: string;
}): BookPdfMcq[] {
  const med = String(filters?.medium || "").trim().toLowerCase();
  // Curated study packs (CLASS_9..12_STUDY_PACKS) are written in Hindi; omit them when strictly English medium is chosen
  if (med === "english") {
    return [];
  }
  const classId = filters?.classId ? String(filters.classId).trim() : "";
  const rawSub = filters?.subjectKey ? String(filters.subjectKey).trim().toLowerCase() : "";
  const normalizeSub = (s: string): string => {
    if (!s || s === "all") return "all";
    if (/math|गणित/.test(s)) return "mathematics";
    if (/phy|भौतिक/.test(s)) return "physics";
    if (/chem|रसायन/.test(s)) return "chemistry";
    if (/bio|जीव/.test(s)) return "biology";
    if (/social|sst|सामाजिक/.test(s)) return "social_science";
    if (/polity|pol_science|political|राजनीति/.test(s)) return "political_science";
    if (/hist|इतिहास/.test(s)) return "history";
    if (/geo|भूगोल/.test(s)) return "geography";
    if (/econ|अर्थशास्त्र/.test(s)) return "economics";
    if (/comp|कंप्यूटर/.test(s)) return "computer";
    if (/sci|विज्ञान/.test(s)) return "science";
    if (/hindi|हिंदी/.test(s)) return "hindi";
    if (/eng|अंग्रेज/.test(s)) return "english";
    return s;
  };
  const targetSub = normalizeSub(rawSub);

  const out: BookPdfMcq[] = [];
  for (const pack of ALL_CURATED_PACKS) {
    if (classId && pack.classId !== classId) continue;
    const packSub = normalizeSub(pack.subjectKey);
    if (targetSub !== "all") {
      const isSenior = pack.classId === "11" || pack.classId === "12";
      const match =
        packSub === targetSub ||
        (!isSenior && targetSub === "science" && ["science", "physics", "chemistry", "biology"].includes(packSub)) ||
        (!isSenior && targetSub === "social_science" && ["social_science", "history", "geography", "political_science", "economics"].includes(packSub));
      if (!match) continue;
    }
    const chTitle = pack.titleHi || pack.title;
    const packId = `cpack_${pack.classId}_${pack.subjectKey}_${pack.part || 0}_ch${pack.chapterNumber}`;
    out.push(
      ...hydrateMcqsFromPack(packId, pack.subjectKey, pack.classId, chTitle, pack.mcqs)
    );
  }
  return out;
}
