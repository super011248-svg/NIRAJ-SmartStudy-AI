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
  pageCount: number;
  mcqs: BookPdfMcq[];
  aiIndexed: boolean;
  aiSummary?: string;
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
}

const DATA_ROOT = path.resolve(process.cwd(), "data", "book-library");
const MIRROR_ROOT = path.resolve(process.cwd(), ".data", "book-library");
const METADATA_NAME = "books.json";
export const MAX_BOOK_PDF_BYTES = 50 * 1024 * 1024; // 50 MB max per real textbook PDF
const SAFE_PDF_FILENAME_RE = /^bk_[a-zA-Z0-9_-]{6,64}\.pdf$/;
const VALID_CLASS_IDS = new Set(["6", "7", "8", "9", "10", "11", "12"]);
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
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const fullPath = path.resolve(dir, fileName);
      if (fs.existsSync(fullPath)) {
        return JSON.parse(fs.readFileSync(fullPath, "utf8")) as T;
      }
    } catch {
      // try mirror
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

function writePdfBinaryMirror(fileName: string, buffer: Buffer): void {
  ensureDirs();
  for (const dir of [DATA_ROOT, MIRROR_ROOT]) {
    try {
      const target = assertWithinDir(dir, path.join(dir, fileName));
      const tmp = `${target}.tmp`;
      fs.writeFileSync(tmp, buffer, { mode: 0o600 });
      fs.renameSync(tmp, target);
    } catch {
      // best-effort mirror
    }
  }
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

function sanitizeDownloadFilename(name: string): string {
  const cleaned = path
    .basename(name || "book.pdf")
    .replace(/[^a-zA-Z0-9._\-\s]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 96);
  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned || "book"}.pdf`;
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
}): BookPdfEntry[] {
  const all = loadEntries();
  const classId = filters?.classId ? String(filters.classId).trim() : "";
  const medium = filters?.medium ? String(filters.medium).trim().toLowerCase() : "";
  const subjectKey = filters?.subjectKey ? sanitizeSubjectKey(filters.subjectKey) : "";
  const category = filters?.category ? String(filters.category).trim().toLowerCase() : "";

  return all
    .filter((entry) => {
      if (classId && entry.classId !== classId) return false;
      if (subjectKey && entry.subjectKey !== subjectKey) return false;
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
  uploadedBy: string;
}): BookPdfEntry {
  validateRealPdfBuffer(params.buffer);

  const classId = sanitizeText(params.classId, 4);
  if (!VALID_CLASS_IDS.has(classId)) {
    throw new Error("Class must be between 6 and 12.");
  }

  const subjectKey = sanitizeSubjectKey(params.subjectKey);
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
    pageCount:
      Number.isFinite(Number(params.pageCount)) && Number(params.pageCount) > 0
        ? Math.round(Number(params.pageCount))
        : 0,
    mcqs: [],
    aiIndexed: false,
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
    >
  >
): BookPdfEntry | null {
  const entries = loadEntries();
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) return null;

  const current = entries[idx];
  const next: BookPdfEntry = {
    ...current,
    bookNumber: patch.bookNumber !== undefined ? sanitizeText(patch.bookNumber, 40) || current.bookNumber : current.bookNumber,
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
  entries[idx] = {
    ...entries[idx],
    aiIndexed: true,
    aiSummary: sanitizeText(summary, 1500),
    updatedAt: new Date().toISOString(),
  };
  saveEntries(entries);
  return entries[idx];
}

export function listBookPdfMcqs(filters?: {
  classId?: string;
  medium?: string;
  subjectKey?: string;
}): BookPdfMcq[] {
  const books = listBookPdfEntries(filters);
  const out: BookPdfMcq[] = [];
  for (const book of books) {
    if (Array.isArray(book.mcqs) && book.mcqs.length > 0) {
      out.push(...book.mcqs);
    }
  }
  return out;
}
