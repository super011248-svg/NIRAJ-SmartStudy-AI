import crypto from "crypto";
import fs from "fs";
import path from "path";

export type BookLibraryMedium = "hindi" | "english" | "both";
export type BookLibraryStream = "general" | "science_pcm" | "science_pcb" | "commerce" | "arts";
export type BookPdfCategory = "book" | "solution" | "question_bank";

export interface BookPdfMcq {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topic?: string;
  subject?: string;
  chapter?: string;
  classId?: string;
}

export type BookPdfAutoGenStatus = "idle" | "pending" | "ready" | "error";

export interface BookPdfMindMapBranch {
  title: string;
  color?: string;
  points: string[];
}

export interface BookPdfMindMap {
  centerTitle: string;
  subtitle?: string;
  branches: BookPdfMindMapBranch[];
}

export interface BookPdfDiagramShape {
  type: "rect" | "circle" | "ellipse" | "line" | "arrow" | "triangle" | "label" | "path";
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  width?: number;
  height?: number;
  r?: number;
  rx?: number;
  ry?: number;
  fontSize?: number;
  strokeWidth?: number;
  text?: string;
  fill?: string;
  stroke?: string;
  d?: string;
}

export interface BookPdfDiagram {
  title: string;
  caption?: string;
  width: number;
  height: number;
  shapes: BookPdfDiagramShape[];
}

export interface BookPdfEntry {
  id: string;
  bookNumber: string;
  classId: string; // "6".."12"
  medium: BookLibraryMedium;
  stream: BookLibraryStream;
  category?: BookPdfCategory;
  subjectKey: string;
  title: string;
  titleHi: string;
  topic: string;
  topicHi: string;
  description?: string;
  isAllBookPdf: boolean;
  order: number;
  pdfFileName: string;
  pdfOriginalName: string;
  pdfSizeBytes: number;
  cloudPdfUrl?: string;
  cloudStoragePath?: string;
  pageCount: number;
  mcqs: BookPdfMcq[];
  aiIndexed: boolean;
  aiSummary?: string;
  mindMap?: BookPdfMindMap;
  diagrams?: BookPdfDiagram[];
  autoGenStatus?: BookPdfAutoGenStatus;
  autoGenError?: string;
  autoGenUpdatedAt?: string;
  subBook?: string;
  part?: number;
  chapterNumber?: number;
  author?: string;
  section?: "school" | "more_books";
  moreCategory?: string;
  published?: boolean;
  aiIndexedAt?: string;
  uploadedBy?: string;
  createdAt: string;
  updatedAt: string;
}

const DATA_ROOT = path.resolve(process.cwd(), "data", "book-library");
const MIRROR_ROOT = path.resolve(process.cwd(), ".data", "book-library");
const METADATA_NAME = "books.json";
const MORE_CATEGORIES_NAME = "more-categories.json";
export const MAX_BOOK_PDF_BYTES = 50 * 1024 * 1024; // 50 MB max per real textbook PDF
const SAFE_PDF_FILENAME_RE = /^bk_[a-zA-Z0-9_-]{6,64}\.pdf$/;
const VALID_CLASS_IDS = new Set([
  "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12",
]);
const VALID_MEDIUMS = new Set<BookLibraryMedium>(["hindi", "english", "both"]);
const VALID_STREAMS = new Set<BookLibraryStream>([
  "general",
  "science_pcm",
  "science_pcb",
  "commerce",
  "arts",
]);
const VALID_CATEGORIES = new Set<BookPdfCategory>(["book", "solution", "question_bank"]);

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
  const primaryPath = path.resolve(DATA_ROOT, fileName);
  const mirrorPath = path.resolve(MIRROR_ROOT, fileName);
  let primaryParsed: T | null = null;
  let primaryOk = false;

  try {
    if (fs.existsSync(primaryPath)) {
      primaryParsed = JSON.parse(fs.readFileSync(primaryPath, "utf8")) as T;
      primaryOk = true;
    }
  } catch (err) {
    console.warn(`[bookPdfLibrary] Primary JSON read failed for ${fileName}:`, err);
  }

  let mirrorParsed: T | null = null;
  let mirrorOk = false;
  try {
    if (fs.existsSync(mirrorPath)) {
      mirrorParsed = JSON.parse(fs.readFileSync(mirrorPath, "utf8")) as T;
      mirrorOk = true;
    }
  } catch (err) {
    console.warn(`[bookPdfLibrary] Mirror JSON read failed for ${fileName}:`, err);
  }

  if (primaryOk) {
    if (!mirrorOk || JSON.stringify(mirrorParsed) !== JSON.stringify(primaryParsed)) {
      try {
        ensureDirs();
        const tmp = `${mirrorPath}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(primaryParsed, null, 2), { encoding: "utf8", mode: 0o600 });
        fs.renameSync(tmp, mirrorPath);
      } catch (err) {
        console.warn(`[bookPdfLibrary] Mirror sync failed for ${fileName}:`, err);
      }
    }
    return primaryParsed as T;
  }

  if (mirrorOk) {
    try {
      ensureDirs();
      const tmp = `${primaryPath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(mirrorParsed, null, 2), { encoding: "utf8", mode: 0o600 });
      fs.renameSync(tmp, primaryPath);
    } catch (err) {
      console.warn(`[bookPdfLibrary] Primary self-heal failed for ${fileName}:`, err);
    }
    return mirrorParsed as T;
  }

  return fallback;
}

function writeJsonMirror(fileName: string, data: unknown): void {
  ensureDirs();
  const payload = JSON.stringify(data, null, 2);
  let lastErr: unknown = null;
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const target = path.resolve(dir, fileName);
      const tmp = `${target}.tmp`;
      fs.writeFileSync(tmp, payload, { encoding: "utf8", mode: 0o600 });
      fs.renameSync(tmp, target);
    } catch (err) {
      lastErr = err;
      console.error(`[bookPdfLibrary] Failed writing ${fileName} to ${dir}:`, err);
    }
  }
  if (lastErr) throw lastErr;
}

function writePdfBinaryMirror(fileName: string, buffer: Buffer): void {
  ensureDirs();
  let lastErr: unknown = null;
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const target = assertWithinDir(dir, path.join(dir, fileName));
      const tmp = `${target}.tmp`;
      fs.writeFileSync(tmp, buffer, { mode: 0o600 });
      fs.renameSync(tmp, target);
    } catch (err) {
      lastErr = err;
      console.error(`[bookPdfLibrary] Failed writing PDF ${fileName} to ${dir}:`, err);
    }
  }
  if (lastErr) throw lastErr;
}

function deletePdfBinaryMirror(fileName: string): void {
  if (!SAFE_PDF_FILENAME_RE.test(fileName)) return;
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const target = assertWithinDir(dir, path.join(dir, fileName));
      if (fs.existsSync(target)) fs.unlinkSync(target);
    } catch {
      // ignore
    }
  }
}

function sanitizeText(val: unknown, maxLen: number): string {
  return String(val ?? "").trim().slice(0, maxLen);
}

function sanitizeSubjectKey(val: unknown): string {
  return String(val ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 40);
}

const BOOK_SUBJECT_ALIAS_MAP: Record<string, string> = {
  math: "mathematics",
  maths: "mathematics",
  mathematics: "mathematics",
  ganit: "mathematics",
  sst: "social_science",
  socialscience: "social_science",
  social_science: "social_science",
  samajik: "social_science",
  polity: "political_science",
  pol_science: "political_science",
  political: "political_science",
  politicalscience: "political_science",
  political_science: "political_science",
  civics: "political_science",
  business: "business_studies",
  businessstudies: "business_studies",
  business_studies: "business_studies",
  computer_science: "computer",
  computerscience: "computer",
  computer: "computer",
  pe: "physical_education",
  pe_health: "physical_education",
  physicaleducation: "physical_education",
  physical_education: "physical_education",
  econ: "economics",
  economics: "economics",
  geo: "geography",
  geography: "geography",
  bio: "biology",
  biology: "biology",
  chem: "chemistry",
  chemistry: "chemistry",
  phy: "physics",
  physics: "physics",
  hist: "history",
  history: "history",
  acc: "accountancy",
  accountancy: "accountancy",
};

export function canonicalizeBookSubjectKey(raw: unknown): string {
  const cleaned = sanitizeSubjectKey(raw);
  if (!cleaned) return "";
  if (BOOK_SUBJECT_ALIAS_MAP[cleaned]) return BOOK_SUBJECT_ALIAS_MAP[cleaned];
  const rawLower = String(raw ?? "").trim().toLowerCase();
  if (/physics|भौतिक/.test(rawLower)) return "physics";
  if (/chem|रसायन/.test(rawLower)) return "chemistry";
  if (/bio|जीव/.test(rawLower)) return "biology";
  if (/social\s*science|\bsst\b|सामाजिक/.test(rawLower)) return "social_science";
  if (/political|polity|civics|राजनीति|नागरिक/.test(rawLower)) return "political_science";
  if (/history|इतिहास/.test(rawLower)) return "history";
  if (/geo|भूगोल/.test(rawLower)) return "geography";
  if (/econ|अर्थशास्त्र/.test(rawLower)) return "economics";
  if (/account|लेखाशास्त्र/.test(rawLower)) return "accountancy";
  if (/business|व्यवसाय/.test(rawLower)) return "business_studies";
  if (/computer|कंप्यूटर/.test(rawLower)) return "computer";
  if (/sanskrit|संस्कृत/.test(rawLower)) return "sanskrit";
  if (/math|गणित/.test(rawLower)) return "mathematics";
  if (/hindi|हिंदी|हिन्दी/.test(rawLower)) return "hindi";
  if (/english|अंग्रेज/.test(rawLower)) return "english";
  if (/science|विज्ञान/.test(rawLower)) return "science";
  return cleaned;
}

export function doesBookSubjectMatch(
  entryOrMcqSubject: string | undefined,
  filterSubjectKey: string | undefined,
  classId?: string
): boolean {
  const target = canonicalizeBookSubjectKey(filterSubjectKey);
  if (!target || target === "all") return true;
  const actual = canonicalizeBookSubjectKey(entryOrMcqSubject);
  if (!actual || actual === "all") return false;
  if (actual === target) return true;

  const clsNum = Number(classId);
  const isSenior = clsNum === 11 || clsNum === 12;
  if (!isSenior && target === "science") {
    return ["science", "physics", "chemistry", "biology"].includes(actual);
  }
  if (!isSenior && target === "social_science") {
    return ["social_science", "history", "geography", "political_science", "economics"].includes(actual);
  }
  return false;
}

function sanitizeDownloadFilename(name: string): string {
  const cleaned = path
    .basename(name || "book.pdf")
    .replace(/[^a-zA-Z0-9._\-\s]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 96);
  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned || "book"}.pdf`;
}

const SAFE_CLOUD_PATH_RE = /^book-library\/bk_[a-zA-Z0-9_-]{6,64}\.pdf$/;

export function sanitizeCloudPdfUrl(val: unknown): string | undefined {
  const raw = String(val ?? "").trim();
  if (!raw || raw.length > 1500) return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return undefined;
    if (
      parsed.hostname !== "firebasestorage.googleapis.com" &&
      parsed.hostname !== "storage.googleapis.com"
    ) {
      return undefined;
    }
    return raw;
  } catch {
    return undefined;
  }
}

export function sanitizeCloudStoragePath(val: unknown): string | undefined {
  const raw = String(val ?? "").trim();
  return SAFE_CLOUD_PATH_RE.test(raw) ? raw : undefined;
}

export function validateRealPdfBuffer(buffer: Buffer): void {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) {
    throw new Error("PDF file is empty or corrupted.");
  }
  if (buffer.length > MAX_BOOK_PDF_BYTES) {
    throw new Error("PDF size must be 50 MB or less.");
  }
  const header = buffer.subarray(0, 5).toString("ascii");
  if (header !== "%PDF-") {
    throw new Error("Invalid PDF header. Please upload a real PDF document (.pdf).");
  }
}

export function validateRealPdfDataUrl(dataUrl: string): Buffer {
  if (typeof dataUrl !== "string" || !dataUrl.trim()) {
    throw new Error("PDF file data is empty.");
  }
  const match = dataUrl
    .trim()
    .match(/^data:application\/(?:pdf|x-pdf|octet-stream);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new Error("Only valid PDF files (.pdf) are allowed.");
  }
  const buffer = Buffer.from(match[1].replace(/\s+/g, ""), "base64");
  validateRealPdfBuffer(buffer);
  return buffer;
}

function loadEntries(): BookPdfEntry[] {
  const raw = readJsonMirror<BookPdfEntry[]>(METADATA_NAME, []);
  return Array.isArray(raw) ? raw : [];
}

function saveEntries(entries: BookPdfEntry[]): void {
  writeJsonMirror(METADATA_NAME, entries);
}

export function listBookPdfEntries(filters?: {
  classId?: string;
  medium?: string;
  subjectKey?: string;
  category?: string;
  subBook?: string;
  part?: number;
  section?: string;
  moreCategory?: string;
  publishedOnly?: boolean;
}): BookPdfEntry[] {
  const all = loadEntries();
  const classId = filters?.classId ? String(filters.classId).trim() : "";
  const medium = filters?.medium ? String(filters.medium).trim().toLowerCase() : "";
  const subjectKey = filters?.subjectKey ? sanitizeSubjectKey(filters.subjectKey) : "";
  const category = filters?.category ? String(filters.category).trim().toLowerCase() : "";
  const subBook = filters?.subBook ? String(filters.subBook).trim().toLowerCase() : "";
  const partFilter =
    filters?.part !== undefined && Number.isFinite(Number(filters.part))
      ? Math.round(Number(filters.part))
      : undefined;
  const section = filters?.section ? String(filters.section).trim().toLowerCase() : "";
  const moreCategory = filters?.moreCategory
    ? String(filters.moreCategory).trim().toLowerCase()
    : "";
  const publishedOnly = Boolean(filters?.publishedOnly);

  return all
    .filter((entry) => {
      if (publishedOnly && entry.published === false) return false;
      const entrySection = entry.section || "school";
      if (section && section !== "all" && entrySection !== section) return false;
      if (moreCategory && (entry.moreCategory || "").toLowerCase() !== moreCategory) return false;
      if (classId && entry.classId !== classId) return false;
      if (subjectKey && !doesBookSubjectMatch(entry.subjectKey, subjectKey, entry.classId)) return false;
      if (subBook && subBook !== "all") {
        if ((entry.subBook || "").toLowerCase() !== subBook) return false;
      }
      if (partFilter !== undefined && partFilter > 0) {
        if (Math.round(Number(entry.part)) !== partFilter) return false;
      }
      if (category && category !== "all") {
        const entryCat = entry.category || "book";
        if (entryCat !== category) return false;
      }
      if (medium && (medium === "hindi" || medium === "english")) {
        if (entry.medium !== "both" && entry.medium !== medium) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.classId !== b.classId) return Number(a.classId) - Number(b.classId);
      if (a.subjectKey !== b.subjectKey) return a.subjectKey.localeCompare(b.subjectKey);
      const aPart = a.part ?? 99;
      const bPart = b.part ?? 99;
      if (aPart !== bPart) return aPart - bPart;
      const aCh = a.chapterNumber ?? 9999;
      const bCh = b.chapterNumber ?? 9999;
      if (aCh !== bCh) return aCh - bCh;
      if (a.isAllBookPdf !== b.isAllBookPdf) return a.isAllBookPdf ? -1 : 1;
      if (a.order !== b.order) return a.order - b.order;
      return a.createdAt.localeCompare(b.createdAt);
    });
}

export function getBookPdfCounts(medium?: string): Record<
  string,
  Record<string, { count: number; hasAllBook: boolean; mcqCount: number }>
> {
  const items = listBookPdfEntries({ medium });
  const counts: Record<
    string,
    Record<string, { count: number; hasAllBook: boolean; mcqCount: number }>
  > = {};

  for (const item of items) {
    if (!counts[item.classId]) counts[item.classId] = {};
    if (!counts[item.classId][item.subjectKey]) {
      counts[item.classId][item.subjectKey] = { count: 0, hasAllBook: false, mcqCount: 0 };
    }
    const bucket = counts[item.classId][item.subjectKey];
    bucket.count += 1;
    if (item.isAllBookPdf) bucket.hasAllBook = true;
    bucket.mcqCount += Array.isArray(item.mcqs) ? item.mcqs.length : 0;
  }
  return counts;
}

export function getBookPdfById(id: string): BookPdfEntry | null {
  const cleanId = sanitizeText(id, 120);
  if (!cleanId) return null;
  return loadEntries().find((e) => e.id === cleanId) || null;
}

export function getBookPdfByFileName(fileName: string): BookPdfEntry | null {
  const clean = path.basename(String(fileName || ""));
  if (!SAFE_PDF_FILENAME_RE.test(clean)) return null;
  return loadEntries().find((e) => e.pdfFileName === clean) || null;
}

export function getBookPdfFileInfo(
  fileName: string
): { filePath: string; sizeBytes: number } | null {
  const clean = path.basename(String(fileName || ""));
  if (!SAFE_PDF_FILENAME_RE.test(clean)) return null;
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const candidate = assertWithinDir(dir, path.join(dir, clean));
      if (fs.existsSync(candidate)) {
        const stat = fs.statSync(candidate);
        if (stat.isFile() && stat.size > 0) {
          return { filePath: candidate, sizeBytes: stat.size };
        }
      }
    } catch {
      // continue
    }
  }
  return null;
}

export function createBookPdfEntry(params: {
  buffer: Buffer;
  originalName: string;
  classId: string;
  medium?: string;
  stream?: string;
  category?: string;
  subjectKey: string;
  bookNumber?: string;
  title: string;
  titleHi?: string;
  topic?: string;
  topicHi?: string;
  description?: string;
  isAllBookPdf?: boolean;
  order?: number;
  pageCount?: number;
  subBook?: string;
  part?: number;
  chapterNumber?: number;
  author?: string;
  section?: "school" | "more_books";
  moreCategory?: string;
  published?: boolean;
  cloudPdfUrl?: string;
  cloudStoragePath?: string;
  uploadedBy: string;
}): BookPdfEntry {
  validateRealPdfBuffer(params.buffer);

  const section: "school" | "more_books" =
    params.section === "more_books" ? "more_books" : "school";

  const rawClassId = sanitizeText(params.classId, 4);
  const classId =
    section === "more_books" && !VALID_CLASS_IDS.has(rawClassId) ? "12" : rawClassId;
  if (!VALID_CLASS_IDS.has(classId)) {
    throw new Error("Class must be between 1 and 12.");
  }

  const rawSubjectKey = sanitizeSubjectKey(params.subjectKey);
  const subjectKey = section === "more_books" && !rawSubjectKey ? "general" : rawSubjectKey;
  if (!subjectKey) {
    throw new Error("Subject is required.");
  }

  const title = sanitizeText(params.title, 200);
  if (!title) {
    throw new Error("Book / PDF title is required.");
  }

  const rawMedium = sanitizeText(params.medium, 16).toLowerCase() as BookLibraryMedium;
  const medium: BookLibraryMedium = VALID_MEDIUMS.has(rawMedium) ? rawMedium : "both";

  const rawStream = sanitizeText(params.stream, 24).toLowerCase() as BookLibraryStream;
  const stream: BookLibraryStream = VALID_STREAMS.has(rawStream) ? rawStream : "general";

  const rawCategory = sanitizeText(params.category, 24).toLowerCase() as BookPdfCategory;
  const category: BookPdfCategory = VALID_CATEGORIES.has(rawCategory) ? rawCategory : "book";

  const entries = loadEntries();
  const sameShelfCount = entries.filter(
    (e) => e.classId === classId && e.subjectKey === subjectKey
  ).length;

  const uniquePart = crypto.randomBytes(8).toString("hex");
  const pdfFileName = `bk_${classId}_${uniquePart}.pdf`;
  writePdfBinaryMirror(pdfFileName, params.buffer);

  const defaultBookNumber = `${classId}-${subjectKey.slice(0, 3).toUpperCase()}-${String(
    sameShelfCount + 1
  ).padStart(2, "0")}`;
  const now = new Date().toISOString();

  const rawPart = Number(params.part);
  const parsedPart = Number.isFinite(rawPart) && rawPart > 0 ? Math.round(rawPart) : undefined;
  const rawCh = Number(params.chapterNumber);
  const parsedCh = Number.isFinite(rawCh) && rawCh > 0 ? Math.round(rawCh) : undefined;

  const entry: BookPdfEntry = {
    id: `bookpdf_${uniquePart}`,
    bookNumber: sanitizeText(params.bookNumber, 40) || defaultBookNumber,
    classId,
    medium,
    stream,
    category,
    subjectKey,
    title,
    titleHi: sanitizeText(params.titleHi, 200) || title,
    topic: sanitizeText(params.topic, 220) || (params.isAllBookPdf ? "Complete Book PDF" : "Textbook PDF"),
    topicHi:
      sanitizeText(params.topicHi, 220) ||
      sanitizeText(params.topic, 220) ||
      (params.isAllBookPdf ? "संपूर्ण पुस्तक PDF" : "पाठ्यपुस्तक PDF"),
    description: sanitizeText(params.description, 600) || undefined,
    isAllBookPdf: Boolean(params.isAllBookPdf),
    order:
      Number.isFinite(Number(params.order)) && Number(params.order) > 0
        ? Math.round(Number(params.order))
        : sameShelfCount + 1,
    pdfFileName,
    pdfOriginalName: sanitizeDownloadFilename(params.originalName || `${title}.pdf`),
    pdfSizeBytes: params.buffer.length,
    cloudPdfUrl: sanitizeCloudPdfUrl(params.cloudPdfUrl),
    cloudStoragePath: sanitizeCloudStoragePath(params.cloudStoragePath),
    pageCount:
      Number.isFinite(Number(params.pageCount)) && Number(params.pageCount) > 0
        ? Math.round(Number(params.pageCount))
        : 0,
    mcqs: [],
    aiIndexed: false,
    subBook: sanitizeText(params.subBook, 120) || undefined,
    part: parsedPart,
    chapterNumber: parsedCh,
    author: sanitizeText(params.author, 120) || undefined,
    section,
    moreCategory: sanitizeText(params.moreCategory, 80) || undefined,
    published: params.published !== undefined ? Boolean(params.published) : true,
    uploadedBy: sanitizeText(params.uploadedBy, 120) || "admin",
    createdAt: now,
    updatedAt: now,
  };

  entries.push(entry);
  saveEntries(entries);
  return entry;
}

export function updateBookPdfEntry(
  id: string,
  patch: Partial<
    Pick<
      BookPdfEntry,
      | "bookNumber"
      | "classId"
      | "subjectKey"
      | "title"
      | "titleHi"
      | "topic"
      | "topicHi"
      | "description"
      | "isAllBookPdf"
      | "order"
      | "pageCount"
      | "medium"
      | "stream"
      | "category"
      | "subBook"
      | "part"
      | "chapterNumber"
      | "author"
      | "section"
      | "moreCategory"
      | "published"
      | "aiIndexed"
      | "aiIndexedAt"
      | "cloudPdfUrl"
      | "cloudStoragePath"
    >
  >
): BookPdfEntry | null {
  const entries = loadEntries();
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) return null;

  const current = entries[idx];
  const nextClassId =
    patch.classId !== undefined && VALID_CLASS_IDS.has(sanitizeText(patch.classId, 4))
      ? sanitizeText(patch.classId, 4)
      : current.classId;
  const nextSubjectKey =
    patch.subjectKey !== undefined && sanitizeSubjectKey(patch.subjectKey)
      ? sanitizeSubjectKey(patch.subjectKey)
      : current.subjectKey;
  const nextPart =
    patch.part !== undefined
      ? Number.isFinite(Number(patch.part)) && Number(patch.part) > 0
        ? Math.round(Number(patch.part))
        : undefined
      : current.part;
  const nextCh =
    patch.chapterNumber !== undefined
      ? Number.isFinite(Number(patch.chapterNumber)) && Number(patch.chapterNumber) > 0
        ? Math.round(Number(patch.chapterNumber))
        : undefined
      : current.chapterNumber;

  const next: BookPdfEntry = {
    ...current,
    bookNumber: patch.bookNumber !== undefined ? sanitizeText(patch.bookNumber, 40) || current.bookNumber : current.bookNumber,
    classId: nextClassId,
    subjectKey: nextSubjectKey,
    title: patch.title !== undefined ? sanitizeText(patch.title, 200) || current.title : current.title,
    titleHi: patch.titleHi !== undefined ? sanitizeText(patch.titleHi, 200) || current.titleHi : current.titleHi,
    topic: patch.topic !== undefined ? sanitizeText(patch.topic, 220) : current.topic,
    topicHi: patch.topicHi !== undefined ? sanitizeText(patch.topicHi, 220) : current.topicHi,
    description:
      patch.description !== undefined ? sanitizeText(patch.description, 600) || undefined : current.description,
    isAllBookPdf: patch.isAllBookPdf !== undefined ? Boolean(patch.isAllBookPdf) : current.isAllBookPdf,
    order:
      patch.order !== undefined && Number.isFinite(Number(patch.order)) && Number(patch.order) > 0
        ? Math.round(Number(patch.order))
        : current.order,
    pageCount:
      patch.pageCount !== undefined && Number.isFinite(Number(patch.pageCount)) && Number(patch.pageCount) > 0
        ? Math.round(Number(patch.pageCount))
        : current.pageCount,
    medium:
      patch.medium && VALID_MEDIUMS.has(patch.medium) ? patch.medium : current.medium,
    stream:
      patch.stream && VALID_STREAMS.has(patch.stream) ? patch.stream : current.stream,
    category:
      patch.category && VALID_CATEGORIES.has(patch.category)
        ? patch.category
        : current.category || "book",
    subBook: patch.subBook !== undefined ? sanitizeText(patch.subBook, 120) || undefined : current.subBook,
    part: nextPart,
    chapterNumber: nextCh,
    author: patch.author !== undefined ? sanitizeText(patch.author, 120) || undefined : current.author,
    section:
      patch.section === "more_books" || patch.section === "school"
        ? patch.section
        : current.section,
    moreCategory:
      patch.moreCategory !== undefined
        ? sanitizeText(patch.moreCategory, 80) || undefined
        : current.moreCategory,
    published: patch.published !== undefined ? Boolean(patch.published) : current.published,
    aiIndexed: patch.aiIndexed !== undefined ? Boolean(patch.aiIndexed) : current.aiIndexed,
    aiIndexedAt: patch.aiIndexedAt !== undefined ? patch.aiIndexedAt : current.aiIndexedAt,
    cloudPdfUrl:
      patch.cloudPdfUrl !== undefined
        ? sanitizeCloudPdfUrl(patch.cloudPdfUrl)
        : current.cloudPdfUrl,
    cloudStoragePath:
      patch.cloudStoragePath !== undefined
        ? sanitizeCloudStoragePath(patch.cloudStoragePath)
        : current.cloudStoragePath,
    updatedAt: new Date().toISOString(),
  };

  entries[idx] = next;
  saveEntries(entries);
  return next;
}

export function replaceBookPdfBinary(
  id: string,
  buffer: Buffer,
  originalName: string
): BookPdfEntry | null {
  validateRealPdfBuffer(buffer);
  const entries = loadEntries();
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) return null;

  const current = entries[idx];
  const fileName = SAFE_PDF_FILENAME_RE.test(current.pdfFileName)
    ? current.pdfFileName
    : `bk_${current.classId}_${crypto.randomBytes(8).toString("hex")}.pdf`;
  writePdfBinaryMirror(fileName, buffer);

  const next: BookPdfEntry = {
    ...current,
    pdfFileName: fileName,
    pdfOriginalName: sanitizeDownloadFilename(originalName || current.pdfOriginalName || `${current.title}.pdf`),
    pdfSizeBytes: buffer.length,
    pageCount: 0,
    updatedAt: new Date().toISOString(),
  };

  entries[idx] = next;
  saveEntries(entries);
  return next;
}

export function deleteBookPdfEntry(id: string): { deleted: boolean; reason?: string } {
  const entries = loadEntries();
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) return { deleted: false, reason: "Book PDF not found." };
  const [removed] = entries.splice(idx, 1);
  saveEntries(entries);
  deletePdfBinaryMirror(removed.pdfFileName);
  return { deleted: true };
}

export function clearAllBookPdfEntries(): { deletedCount: number; deletedFiles: number } {
  const entries = loadEntries();
  const deletedCount = entries.length;
  let deletedFiles = 0;

  saveEntries([]);
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) {
        if (!name.toLowerCase().endsWith(".pdf") && !name.toLowerCase().endsWith(".pdf.tmp")) {
          continue;
        }
        const target = assertWithinDir(dir, path.join(dir, name));
        if (fs.existsSync(target)) {
          fs.unlinkSync(target);
          deletedFiles += 1;
        }
      }
    } catch (err) {
      console.warn(`[bookPdfLibrary] Failed clearing PDFs in ${dir}:`, err);
    }
  }
  return { deletedCount, deletedFiles };
}

export function saveBookPdfMcqs(id: string, mcqs: BookPdfMcq[]): BookPdfEntry | null {
  const entries = loadEntries();
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) return null;

  const cleanMcqs: BookPdfMcq[] = mcqs
    .filter(
      (m) =>
        m &&
        typeof m.question === "string" &&
        m.question.trim().length > 5 &&
        Array.isArray(m.options) &&
        m.options.length >= 2
    )
    .slice(0, 60)
    .map((m, i) => ({
      id: sanitizeText(m.id, 80) || `bkq_${id}_${i + 1}`,
      question: sanitizeText(m.question, 600),
      options: m.options.slice(0, 4).map((o) => sanitizeText(o, 240)),
      correctIndex:
        Number.isInteger(m.correctIndex) && m.correctIndex >= 0 && m.correctIndex < Math.min(m.options.length, 4)
          ? m.correctIndex
          : 0,
      explanation: sanitizeText(m.explanation, 600) || "Verified from uploaded textbook PDF.",
      topic: sanitizeText(m.topic, 140) || entries[idx].topic,
      subject: sanitizeText(m.subject, 100) || entries[idx].subjectKey,
      chapter: sanitizeText(m.chapter, 160) || entries[idx].title,
      classId: entries[idx].classId,
    }));

  entries[idx] = {
    ...entries[idx],
    mcqs: cleanMcqs,
    updatedAt: new Date().toISOString(),
  };
  saveEntries(entries);
  return entries[idx];
}

export function markBookPdfAiIndexed(id: string, summary: string): BookPdfEntry | null {
  const entries = loadEntries();
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  const now = new Date().toISOString();
  entries[idx] = {
    ...entries[idx],
    aiIndexed: true,
    aiIndexedAt: now,
    aiSummary: sanitizeText(summary, 1500),
    updatedAt: now,
  };
  saveEntries(entries);
  return entries[idx];
}

export function listBookPdfMcqs(filters?: {
  classId?: string;
  medium?: string;
  subjectKey?: string;
}): BookPdfMcq[] {
  const books = listBookPdfEntries({ ...filters, publishedOnly: true });
  const targetSub = filters?.subjectKey ? canonicalizeBookSubjectKey(filters.subjectKey) : "";
  const out: BookPdfMcq[] = [];
  for (const book of books) {
    if (Array.isArray(book.mcqs) && book.mcqs.length > 0) {
      for (const mcq of book.mcqs) {
        const mcqSub = mcq.subject || book.subjectKey;
        if (targetSub && targetSub !== "all" && !doesBookSubjectMatch(mcqSub, targetSub, book.classId)) {
          continue;
        }
        out.push({
          ...mcq,
          subject: mcqSub,
          classId: mcq.classId || book.classId,
          chapter: mcq.chapter || book.titleHi || book.title,
        });
      }
    }
  }
  return out;
}

const SAFE_HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const SAFE_SVG_PATH_RE = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+\-]{1,600}$/;
const VALID_SHAPE_TYPES = new Set<BookPdfDiagramShape["type"]>([
  "rect",
  "circle",
  "ellipse",
  "line",
  "arrow",
  "triangle",
  "label",
  "path",
]);

function clampNum(val: unknown, min: number, max: number): number | undefined {
  const n = Number(val);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
}

function sanitizeColor(val: unknown): string | undefined {
  if (typeof val !== "string") return undefined;
  const trimmed = val.trim();
  if (trimmed === "none") return "none";
  return SAFE_HEX_COLOR_RE.test(trimmed) ? trimmed : undefined;
}

function sanitizeMindMap(raw?: BookPdfMindMap): BookPdfMindMap | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const centerTitle = sanitizeText(raw.centerTitle, 140);
  if (!centerTitle) return undefined;
  const subtitle = sanitizeText(raw.subtitle, 220) || undefined;
  const branches = Array.isArray(raw.branches)
    ? raw.branches
        .slice(0, 8)
        .map((b) => {
          if (!b || typeof b !== "object") return null;
          const title = sanitizeText(b.title, 100);
          if (!title) return null;
          const color = sanitizeColor(b.color);
          const points = Array.isArray(b.points)
            ? b.points
                .slice(0, 6)
                .map((p) => sanitizeText(p, 160))
                .filter(Boolean)
            : [];
          return { title, ...(color ? { color } : {}), points };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : [];
  if (branches.length === 0) return undefined;
  return { centerTitle, ...(subtitle ? { subtitle } : {}), branches };
}

function sanitizeDiagrams(raw?: BookPdfDiagram[]): BookPdfDiagram[] {
  if (!Array.isArray(raw)) return [];
  const out: BookPdfDiagram[] = [];
  for (const item of raw.slice(0, 3)) {
    if (!item || typeof item !== "object") continue;
    const title = sanitizeText(item.title, 140);
    if (!title) continue;
    const caption = sanitizeText(item.caption, 280) || undefined;
    const width = clampNum(item.width, 120, 600) ?? 600;
    const height = clampNum(item.height, 100, 360) ?? 340;
    const shapes: BookPdfDiagramShape[] = [];
    if (Array.isArray(item.shapes)) {
      for (const s of item.shapes.slice(0, 60)) {
        if (!s || typeof s !== "object") continue;
        if (!VALID_SHAPE_TYPES.has(s.type)) continue;
        const clean: BookPdfDiagramShape = { type: s.type };
        const x = clampNum(s.x, 0, 600);
        const y = clampNum(s.y, 0, 360);
        const x1 = clampNum(s.x1, 0, 600);
        const y1 = clampNum(s.y1, 0, 360);
        const x2 = clampNum(s.x2, 0, 600);
        const y2 = clampNum(s.y2, 0, 360);
        const sw = clampNum(s.width, 0, 600);
        const sh = clampNum(s.height, 0, 360);
        const r = clampNum(s.r, 0, 200);
        const rx = clampNum(s.rx, 0, 300);
        const ry = clampNum(s.ry, 0, 200);
        const fontSize = clampNum(s.fontSize, 8, 28);
        const strokeWidth = clampNum(s.strokeWidth, 0.5, 8);
        const fill = sanitizeColor(s.fill);
        const stroke = sanitizeColor(s.stroke);
        const text = sanitizeText(s.text, 120);
        const d = typeof s.d === "string" && SAFE_SVG_PATH_RE.test(s.d.trim()) ? s.d.trim() : undefined;

        if (x !== undefined) clean.x = x;
        if (y !== undefined) clean.y = y;
        if (x1 !== undefined) clean.x1 = x1;
        if (y1 !== undefined) clean.y1 = y1;
        if (x2 !== undefined) clean.x2 = x2;
        if (y2 !== undefined) clean.y2 = y2;
        if (sw !== undefined) clean.width = sw;
        if (sh !== undefined) clean.height = sh;
        if (r !== undefined) clean.r = r;
        if (rx !== undefined) clean.rx = rx;
        if (ry !== undefined) clean.ry = ry;
        if (fontSize !== undefined) clean.fontSize = fontSize;
        if (strokeWidth !== undefined) clean.strokeWidth = strokeWidth;
        if (fill) clean.fill = fill;
        if (stroke) clean.stroke = stroke;
        if (text) clean.text = text;
        if (d) clean.d = d;
        if (s.type === "path" && !clean.d) continue;
        shapes.push(clean);
      }
    }
    if (shapes.length === 0) continue;
    out.push({ title, ...(caption ? { caption } : {}), width, height, shapes });
  }
  return out;
}

export function setBookPdfAutoGenStatus(
  id: string,
  status: BookPdfAutoGenStatus,
  error?: string
): BookPdfEntry | null {
  const entries = loadEntries();
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  const now = new Date().toISOString();
  entries[idx] = {
    ...entries[idx],
    autoGenStatus: status,
    autoGenError: error ? sanitizeText(error, 400) : undefined,
    autoGenUpdatedAt: now,
    updatedAt: now,
  };
  saveEntries(entries);
  return entries[idx];
}

export function saveBookPdfStudyAssets(
  id: string,
  payload: {
    aiSummary?: string;
    mcqs?: BookPdfMcq[];
    mindMap?: BookPdfMindMap;
    diagrams?: BookPdfDiagram[];
    aiIndexed?: boolean;
  }
): BookPdfEntry | null {
  const entries = loadEntries();
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  const existing = entries[idx];
  const now = new Date().toISOString();
  const cleanMindMap = payload.mindMap ? sanitizeMindMap(payload.mindMap) : existing.mindMap;
  const cleanDiagrams = payload.diagrams ? sanitizeDiagrams(payload.diagrams) : existing.diagrams;
  const cleanSummary =
    typeof payload.aiSummary === "string"
      ? sanitizeText(payload.aiSummary, 2500) || existing.aiSummary
      : existing.aiSummary;

  entries[idx] = {
    ...existing,
    ...(cleanSummary ? { aiSummary: cleanSummary } : {}),
    ...(Array.isArray(payload.mcqs) && payload.mcqs.length > 0 ? { mcqs: payload.mcqs } : {}),
    ...(cleanMindMap ? { mindMap: cleanMindMap } : {}),
    ...(Array.isArray(cleanDiagrams) && cleanDiagrams.length > 0 ? { diagrams: cleanDiagrams } : {}),
    ...(payload.aiIndexed !== undefined ? { aiIndexed: payload.aiIndexed } : {}),
    autoGenStatus: "ready",
    autoGenError: undefined,
    autoGenUpdatedAt: now,
    updatedAt: now,
  };
  saveEntries(entries);
  return entries[idx];
}

export function listBookPdfStudyAssets(filters?: {
  classId?: string;
  medium?: string;
  subjectKey?: string;
}) {
  const books = listBookPdfEntries(filters);
  return books
    .filter(
      (b) =>
        (b.mindMap && Array.isArray(b.mindMap.branches) && b.mindMap.branches.length > 0) ||
        (Array.isArray(b.diagrams) && b.diagrams.length > 0) ||
        Boolean(b.aiSummary)
    )
    .map((b) => ({
      id: b.id,
      bookNumber: b.bookNumber,
      classId: b.classId,
      medium: b.medium,
      subjectKey: b.subjectKey,
      title: b.title,
      titleHi: b.titleHi,
      topic: b.topic,
      topicHi: b.topicHi,
      category: b.category,
      aiSummary: b.aiSummary || "",
      mindMap: b.mindMap || null,
      diagrams: Array.isArray(b.diagrams) ? b.diagrams : [],
      mcqCount: Array.isArray(b.mcqs) ? b.mcqs.length : 0,
      autoGenStatus: b.autoGenStatus || "idle",
      autoGenUpdatedAt: b.autoGenUpdatedAt,
    }));
}

export interface MoreBookCategory {
  id: string;
  name: string;
  nameHi: string;
  description?: string;
  icon?: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_MORE_CATEGORIES: MoreBookCategory[] = [
  {
    id: "novels",
    name: "Novels & Literature",
    nameHi: "उपन्यास व साहित्य",
    description: "Classic Hindi & English novels and literary works.",
    icon: "book",
    order: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "self_help",
    name: "Self Help & Motivation",
    nameHi: "स्व-सहायता व प्रेरणा",
    description: "Books for focus, habits, mindset, and growth.",
    icon: "sparkles",
    order: 2,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "biography",
    name: "Biographies",
    nameHi: "जीवनियाँ",
    description: "Inspiring life stories of great thinkers and leaders.",
    icon: "user",
    order: 3,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "competitive",
    name: "Competitive Exams",
    nameHi: "प्रतियोगी परीक्षा",
    description: "UPSC, SSC, JEE, NEET & Banking reference books.",
    icon: "trophy",
    order: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

function sanitizeCategoryId(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
}

export function listMoreCategories(): MoreBookCategory[] {
  const loaded = readJsonMirror<MoreBookCategory[]>(MORE_CATEGORIES_NAME, DEFAULT_MORE_CATEGORIES);
  const items = Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_MORE_CATEGORIES;
  return [...items].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

export function addMoreCategory(params: {
  name: string;
  nameHi?: string;
  description?: string;
  icon?: string;
  order?: number;
}): MoreBookCategory {
  const name = sanitizeText(params.name, 80);
  if (!name) throw new Error("Category name is required.");
  const list = [...listMoreCategories()];
  let id = sanitizeCategoryId(name) || `cat_${crypto.randomBytes(4).toString("hex")}`;
  if (list.some((c) => c.id === id)) {
    id = `${id}_${crypto.randomBytes(2).toString("hex")}`;
  }
  const now = new Date().toISOString();
  const entry: MoreBookCategory = {
    id,
    name,
    nameHi: sanitizeText(params.nameHi, 80) || name,
    description: sanitizeText(params.description, 240) || undefined,
    icon: sanitizeText(params.icon, 32) || "book",
    order:
      Number.isFinite(Number(params.order)) && Number(params.order) > 0
        ? Math.round(Number(params.order))
        : list.length + 1,
    createdAt: now,
    updatedAt: now,
  };
  list.push(entry);
  writeJsonMirror(MORE_CATEGORIES_NAME, list);
  return entry;
}

export function updateMoreCategory(
  id: string,
  patch: Partial<Pick<MoreBookCategory, "name" | "nameHi" | "description" | "icon" | "order">>
): MoreBookCategory | null {
  const list = [...listMoreCategories()];
  const idx = list.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const cur = list[idx];
  const updated: MoreBookCategory = {
    ...cur,
    name: patch.name !== undefined ? sanitizeText(patch.name, 80) || cur.name : cur.name,
    nameHi: patch.nameHi !== undefined ? sanitizeText(patch.nameHi, 80) || cur.nameHi : cur.nameHi,
    description:
      patch.description !== undefined
        ? sanitizeText(patch.description, 240) || undefined
        : cur.description,
    icon: patch.icon !== undefined ? sanitizeText(patch.icon, 32) || cur.icon : cur.icon,
    order:
      patch.order !== undefined && Number.isFinite(Number(patch.order)) && Number(patch.order) > 0
        ? Math.round(Number(patch.order))
        : cur.order,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  writeJsonMirror(MORE_CATEGORIES_NAME, list);
  return updated;
}

export function deleteMoreCategory(id: string): boolean {
  const list = [...listMoreCategories()];
  const idx = list.findIndex((c) => c.id === id);
  if (idx === -1) return false;
  list.splice(idx, 1);
  writeJsonMirror(MORE_CATEGORIES_NAME, list);
  return true;
}
