import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export interface QuoteEntry {
  id: string;
  text: string;
  author?: string;
  category?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

const DATA_ROOT = path.resolve(process.cwd(), "data", "book-library");
const MIRROR_ROOT = path.resolve(process.cwd(), ".data", "book-library");
const PRIMARY_FILE = path.join(DATA_ROOT, "quotes.json");
const MIRROR_FILE = path.join(MIRROR_ROOT, "quotes.json");

const MAX_QUOTE_TEXT_LENGTH = 2000;
const MAX_AUTHOR_LENGTH = 120;
const MAX_CATEGORY_LENGTH = 60;

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function writeAtomicJson(filePath: string, payload: unknown): void {
  ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), "utf8");
  fs.renameSync(tmpPath, filePath);
}

function readJsonFile(filePath: string): QuoteEntry[] | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QuoteEntry[]) : null;
  } catch (err) {
    console.error(`[quotesLibrary] Failed to read ${filePath}:`, err);
    return null;
  }
}

function readQuotesFromDisk(): QuoteEntry[] {
  const primary = readJsonFile(PRIMARY_FILE);
  const mirror = readJsonFile(MIRROR_FILE);

  if (primary !== null) {
    try {
      const primaryStr = JSON.stringify(primary);
      const mirrorStr = mirror !== null ? JSON.stringify(mirror) : null;
      if (mirrorStr !== primaryStr) {
        writeAtomicJson(MIRROR_FILE, primary);
      }
    } catch (err) {
      console.error("[quotesLibrary] Best-effort mirror sync failed:", err);
    }
    return primary;
  }

  if (mirror !== null) {
    try {
      writeAtomicJson(PRIMARY_FILE, mirror);
    } catch (err) {
      console.error("[quotesLibrary] Failed to restore primary from mirror:", err);
    }
    return mirror;
  }

  return [];
}

function writeQuotesToDisk(entries: QuoteEntry[]): void {
  let primaryErr: unknown = null;
  let mirrorErr: unknown = null;

  try {
    writeAtomicJson(PRIMARY_FILE, entries);
  } catch (err) {
    primaryErr = err;
    console.error("[quotesLibrary] Failed writing primary quotes.json:", err);
  }

  try {
    writeAtomicJson(MIRROR_FILE, entries);
  } catch (err) {
    mirrorErr = err;
    console.error("[quotesLibrary] Failed writing mirror quotes.json:", err);
  }

  if (primaryErr || mirrorErr) {
    throw new Error(
      `Failed to persist quotes safely (${primaryErr ? "primary" : ""}${
        primaryErr && mirrorErr ? " & " : ""
      }${mirrorErr ? "mirror" : ""} write error).`
    );
  }
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}

export function listQuotes(category?: string): QuoteEntry[] {
  const all = readQuotesFromDisk().sort((a, b) =>
    (b.createdAt || "").localeCompare(a.createdAt || "")
  );
  if (!category || category === "all") return all;
  const target = category.trim().toLowerCase();
  return all.filter((q) => (q.category || "").trim().toLowerCase() === target);
}

export function addQuote(
  input: { id?: unknown; text?: unknown; author?: unknown; category?: unknown },
  actor?: string
): QuoteEntry {
  const text = sanitizeText(input.text, MAX_QUOTE_TEXT_LENGTH);
  if (!text) {
    throw new Error("Quote text is required.");
  }
  const requestedId = sanitizeText(input.id, 80);
  const validId = /^[a-zA-Z0-9_-]{3,80}$/.test(requestedId)
    ? requestedId
    : `q_${crypto.randomBytes(6).toString("hex")}`;
  const author = sanitizeText(input.author, MAX_AUTHOR_LENGTH) || undefined;
  const category = sanitizeText(input.category, MAX_CATEGORY_LENGTH).toLowerCase() || "motivation";
  const now = new Date().toISOString();

  const current = readQuotesFromDisk();
  const existingIdx = current.findIndex((q) => q.id === validId);
  if (existingIdx !== -1) {
    const updated: QuoteEntry = {
      ...current[existingIdx],
      text,
      author,
      category,
      updatedAt: now,
    };
    current[existingIdx] = updated;
    writeQuotesToDisk(current);
    return updated;
  }

  const entry: QuoteEntry = {
    id: validId,
    text,
    author,
    category,
    createdAt: now,
    updatedAt: now,
    createdBy: actor || undefined,
  };

  current.unshift(entry);
  writeQuotesToDisk(current);
  return entry;
}

export function updateQuote(
  id: string,
  patch: { text?: unknown; author?: unknown; category?: unknown }
): QuoteEntry | null {
  const cleanId = sanitizeText(id, 80);
  if (!cleanId) return null;

  const current = readQuotesFromDisk();
  const idx = current.findIndex((q) => q.id === cleanId);
  if (idx === -1) return null;

  const existing = current[idx];
  const nextText =
    patch.text !== undefined
      ? sanitizeText(patch.text, MAX_QUOTE_TEXT_LENGTH)
      : existing.text;
  if (!nextText) {
    throw new Error("Quote text cannot be empty.");
  }

  const nextAuthor =
    patch.author !== undefined
      ? sanitizeText(patch.author, MAX_AUTHOR_LENGTH) || undefined
      : existing.author;
  const nextCategory =
    patch.category !== undefined
      ? sanitizeText(patch.category, MAX_CATEGORY_LENGTH) || "Motivation"
      : existing.category;

  const updated: QuoteEntry = {
    ...existing,
    text: nextText,
    author: nextAuthor,
    category: nextCategory,
    updatedAt: new Date().toISOString(),
  };

  current[idx] = updated;
  writeQuotesToDisk(current);
  return updated;
}

export function deleteQuote(id: string): boolean {
  const cleanId = sanitizeText(id, 80);
  if (!cleanId) return false;

  const current = readQuotesFromDisk();
  const filtered = current.filter((q) => q.id !== cleanId);
  if (filtered.length === current.length) return false;

  writeQuotesToDisk(filtered);
  return true;
}
