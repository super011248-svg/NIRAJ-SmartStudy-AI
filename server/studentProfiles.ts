import fs from "fs";
import path from "path";

export interface StudentProfileDetails {
  accountId: string;
  accountType: "google" | "guest";
  fullName: string;
  classLevel: string;
  dateOfBirth: string;
  country: string;
  state: string;
  district: string;
  bio: string;
  achievements: string;
  updatedAt: string;
}

const PRIMARY_DIR = path.resolve(process.cwd(), "data", "student-profiles");
const MIRROR_DIR = path.resolve(process.cwd(), ".data", "student-profiles");
const FILE_NAME = "profiles.json";

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function sanitizeField(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

export function sanitizeAccountId(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._:@-]/g, "");
  return cleaned.slice(0, 128);
}

function loadStore(): Record<string, StudentProfileDetails> {
  const candidates = [path.join(PRIMARY_DIR, FILE_NAME), path.join(MIRROR_DIR, FILE_NAME)];
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) {
        const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as Record<string, StudentProfileDetails>;
        }
      }
    } catch {
      // try next mirror
    }
  }
  return {};
}

function persistStore(store: Record<string, StudentProfileDetails>) {
  const json = JSON.stringify(store, null, 2);
  for (const dir of [PRIMARY_DIR, MIRROR_DIR]) {
    try {
      ensureDir(dir);
      fs.writeFileSync(path.join(dir, FILE_NAME), json, "utf8");
    } catch {
      // ignore individual mirror write error
    }
  }
}

export function getStudentProfileDetails(accountId: string): StudentProfileDetails | null {
  const id = sanitizeAccountId(accountId);
  if (!id) return null;
  const store = loadStore();
  return store[id] || null;
}

export function upsertStudentProfileDetails(input: {
  accountId: unknown;
  accountType?: unknown;
  fullName?: unknown;
  classLevel?: unknown;
  dateOfBirth?: unknown;
  country?: unknown;
  state?: unknown;
  district?: unknown;
  bio?: unknown;
  achievements?: unknown;
}): StudentProfileDetails | null {
  const id = sanitizeAccountId(input.accountId);
  if (!id) return null;
  const store = loadStore();
  const prev = store[id];
  const record: StudentProfileDetails = {
    accountId: id,
    accountType: input.accountType === "google" ? "google" : prev?.accountType || "guest",
    fullName: sanitizeField(input.fullName, 100),
    classLevel: sanitizeField(input.classLevel, 60),
    dateOfBirth: sanitizeField(input.dateOfBirth, 20),
    country: sanitizeField(input.country, 60) || "India",
    state: sanitizeField(input.state, 80),
    district: sanitizeField(input.district, 80),
    bio: sanitizeField(input.bio, 400),
    achievements: sanitizeField(input.achievements, 400),
    updatedAt: new Date().toISOString(),
  };
  store[id] = record;
  persistStore(store);
  return record;
}

export function deleteStudentProfileDetails(accountId: string): boolean {
  const id = sanitizeAccountId(accountId);
  if (!id) return false;
  const store = loadStore();
  if (!store[id]) return false;
  delete store[id];
  persistStore(store);
  return true;
}

export function listAllStudentProfileDetails(): Record<string, StudentProfileDetails> {
  return loadStore();
}
