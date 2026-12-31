import crypto from "crypto";
import fs from "fs";
import path from "path";

export type PhotoCategory =
  | "developer"
  | "family_group"
  | "father"
  | "mother"
  | "elder_brother"
  | "friend"
  | "sister"
  | "study_diagram"
  | "other";

export const VALID_PHOTO_CATEGORIES: PhotoCategory[] = [
  "developer",
  "family_group",
  "father",
  "mother",
  "elder_brother",
  "friend",
  "sister",
  "study_diagram",
  "other",
];

export const PHOTO_CATEGORY_LABELS: Record<PhotoCategory, { en: string; hi: string }> = {
  developer: { en: "Developer / Founder (Niraj)", hi: "डेवलपर / फाउंडर (नीरज कुमार कन्नौजिया)" },
  family_group: { en: "Family Photo", hi: "परिवार की तस्वीर" },
  father: { en: "Father (Papa)", hi: "पिताजी (पापा)" },
  mother: { en: "Mother (Mummy)", hi: "माताजी (मम्मी)" },
  elder_brother: { en: "Elder Brother (Bade Bhai)", hi: "बड़े भाई" },
  friend: { en: "Friend (Dost / Mitra)", hi: "दोस्त / मित्र (Friend)" },
  sister: { en: "Sister (Behen)", hi: "बहन" },
  study_diagram: { en: "Study Diagram (Padhai ka Chitra)", hi: "पढ़ाई का चित्र / डायग्राम" },
  other: { en: "Other / Extra Photo (Place, Person, Monument)", hi: "अन्य / अतिरिक्त तस्वीर" },
};

export interface PhotoLibraryItem {
  id: string;
  name: string;
  category: PhotoCategory;
  keywords: string[];
  description: string;
  imageUrl: string;
  fileName?: string;
  builtIn: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface PhotoMatchResult {
  item: PhotoLibraryItem;
  poolSize: number;
  matchedCategory: PhotoCategory;
  matchReason: string;
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const MIRROR_DATA_DIR = path.resolve(process.cwd(), ".data");
const PHOTO_DIR = path.resolve(DATA_DIR, "photo-library");
const MIRROR_PHOTO_DIR = path.resolve(MIRROR_DATA_DIR, "photo-library");
const METADATA_FILE = path.resolve(PHOTO_DIR, "photos.json");
const MIRROR_METADATA_FILE = path.resolve(MIRROR_PHOTO_DIR, "photos.json");
const HIDDEN_BUILTINS_FILE = path.resolve(PHOTO_DIR, "hidden-builtins.json");
const MIRROR_HIDDEN_BUILTINS_FILE = path.resolve(MIRROR_PHOTO_DIR, "hidden-builtins.json");
const PUBLISH_STATE_FILE = path.resolve(PHOTO_DIR, "publish-state.json");
const MIRROR_PUBLISH_STATE_FILE = path.resolve(MIRROR_PHOTO_DIR, "publish-state.json");
const MAX_PHOTO_BYTES = 8 * 1024 * 1024; // 8 MB max per uploaded photo

export interface PhotoLibraryPublishState {
  version: number;
  publishedAt: string | null;
  publishedBy: string | null;
  hiddenBuiltInIds: string[];
  visibleCount: number;
}

const SAFE_FILENAME_RE = /^photo_[a-zA-Z0-9_-]{6,64}\.(jpg|png|webp)$/;

function ensurePhotoDir(): void {
  try {
    fs.mkdirSync(PHOTO_DIR, { recursive: true });
  } catch (err) {
    console.warn("Failed to create primary photo-library dir:", err);
  }
  try {
    fs.mkdirSync(MIRROR_PHOTO_DIR, { recursive: true });
  } catch (err) {
    console.warn("Failed to create mirror photo-library dir:", err);
  }
}

function assertWithinDir(baseDir: string, targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error("Path traversal blocked.");
  }
  return resolved;
}

/**
 * 9 real, authentic photos of Founder & Developer Niraj Kumar Kannaujiya.
 * Served directly from public/assets/aistudio/ so they survive rebuilds & restarts permanently.
 */
const FOUNDER_DEFAULT_DESC =
  "नीरज कुमार कन्नौजिया (Niraj Kumar Kannaujiya) — NIRAJ SmartStudy AI के Founder & Developer, जन्म 26 जून 2008 (रामपुर ढबही, मिर्ज़ापुर; निवास वाराणसी), PM Shri Government Queen's Inter College के छात्र, Karate Black Belt एवं Open National Gold Medalist।";

export const BUILT_IN_FOUNDER_PHOTOS: PhotoLibraryItem[] = [
  {
    id: "founder_builtin_1",
    name: "Niraj Kumar Kannaujiya — Founder Portrait",
    category: "developer",
    keywords: ["niraj", "founder", "developer", "portrait", "selfie", "नीरज", "फाउंडर", "डेवलपर"],
    description: FOUNDER_DEFAULT_DESC,
    imageUrl: "/assets/aistudio/IMG_20261028_183003_b0be6cca.jpg",
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "founder_builtin_2",
    name: "Niraj Kumar Kannaujiya — Studio Seat",
    category: "developer",
    keywords: ["niraj", "founder", "developer", "studio", "नीरज", "फाउंडर", "डेवलपर"],
    description: FOUNDER_DEFAULT_DESC,
    imageUrl: "/assets/aistudio/IMG_20261028_183045_2aa68644.jpg",
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "founder_builtin_3",
    name: "Niraj Kumar Kannaujiya — Classic Vintage Car",
    category: "developer",
    keywords: ["niraj", "founder", "developer", "car", "vintage", "white shirt", "नीरज", "कार"],
    description: FOUNDER_DEFAULT_DESC,
    imageUrl: "/assets/aistudio/IMG_20260202_065040_2_974315b3.jpg",
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "founder_builtin_4",
    name: "Niraj Kumar Kannaujiya — Formal Seated",
    category: "developer",
    keywords: ["niraj", "founder", "developer", "portrait", "नीरज", "फाउंडर"],
    description: FOUNDER_DEFAULT_DESC,
    imageUrl: "/assets/aistudio/IMG_20261028_182545_e7c2d3e7.jpg",
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "founder_builtin_5",
    name: "Niraj Kumar Kannaujiya — Sankalp Bharat Event",
    category: "developer",
    keywords: ["niraj", "founder", "developer", "sankalp", "event", "badge", "नीरज", "संकल्प"],
    description: FOUNDER_DEFAULT_DESC,
    imageUrl: "/assets/aistudio/IMG_20261028_085857_3feebe79.jpg",
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "founder_builtin_6",
    name: "Niraj Kumar Kannaujiya — Horse Riding",
    category: "developer",
    keywords: ["niraj", "founder", "developer", "horse", "ghoda", "riding", "नीरज", "घोड़ा"],
    description: FOUNDER_DEFAULT_DESC,
    imageUrl: "/assets/aistudio/IMG_20261124_130902_2f07fb61.jpg",
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "founder_builtin_7",
    name: "Niraj Kumar Kannaujiya — Horseback View",
    category: "developer",
    keywords: ["niraj", "founder", "developer", "horse", "river", "riding", "नीरज", "घोड़ा"],
    description: FOUNDER_DEFAULT_DESC,
    imageUrl: "/assets/aistudio/IMG_20261124_130857_e03970d5.jpg",
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "founder_builtin_8",
    name: "Niraj Kumar Kannaujiya — Traditional Kurta",
    category: "developer",
    keywords: ["niraj", "founder", "developer", "kurta", "birthday", "orange", "नीरज", "कुर्ता"],
    description: FOUNDER_DEFAULT_DESC,
    imageUrl: "/assets/aistudio/IMG_20260627_151619_0a9aa304.jpg",
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "founder_builtin_9",
    name: "Niraj Kumar Kannaujiya — With Friends",
    category: "developer",
    keywords: ["niraj", "founder", "developer", "friends", "group", "mirror", "नीरज", "दोस्त"],
    description: FOUNDER_DEFAULT_DESC,
    imageUrl: "/assets/aistudio/IMG_20261028_183205_fc4c9968.jpg",
    builtIn: true,
    createdAt: "2026-12-19T00:00:00.000Z",
  },
];

function sanitizeCategory(val: unknown): PhotoCategory {
  const s = String(val || "").trim().toLowerCase();
  if (s === "younger_brother") return "friend";
  return VALID_PHOTO_CATEGORIES.includes(s as PhotoCategory) ? (s as PhotoCategory) : "other";
}

function parseKeywords(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .map((x) => String(x || "").trim().toLowerCase())
          .filter((x) => x.length >= 2)
          .slice(0, 24)
      )
    );
  }
  if (typeof raw === "string") {
    return Array.from(
      new Set(
        raw
          .split(/[,;\n|]+/)
          .map((x) => x.trim().toLowerCase())
          .filter((x) => x.length >= 2)
          .slice(0, 24)
      )
    );
  }
  return [];
}

function parseCustomPhotoArray(parsed: unknown): PhotoLibraryItem[] {
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((x) => x && typeof x.id === "string" && typeof x.imageUrl === "string")
    .map((x) => ({
      id: String(x.id).slice(0, 80),
      name: String(x.name || "Untitled Photo").trim().slice(0, 120),
      category: sanitizeCategory(x.category),
      keywords: parseKeywords(x.keywords),
      description: String(x.description || "").trim().slice(0, 1000),
      imageUrl: String(x.imageUrl).trim().slice(0, 260),
      fileName: typeof x.fileName === "string" ? path.basename(x.fileName) : undefined,
      builtIn: false,
      createdAt: typeof x.createdAt === "string" ? x.createdAt : new Date().toISOString(),
      updatedAt: typeof x.updatedAt === "string" ? x.updatedAt : undefined,
    }));
}

function readJsonArrayFile<T>(filePath: string): T[] | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

function writeAtomicJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpFile = `${filePath}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmpFile, filePath);
}

function readCustomPhotosFromDisk(): PhotoLibraryItem[] {
  try {
    const primaryRaw = readJsonArrayFile<unknown>(METADATA_FILE);
    const mirrorRaw = readJsonArrayFile<unknown>(MIRROR_METADATA_FILE);
    const primary = primaryRaw ? parseCustomPhotoArray(primaryRaw) : null;
    const mirror = mirrorRaw ? parseCustomPhotoArray(mirrorRaw) : null;

    if (primary !== null) {
      if (!mirror || JSON.stringify(mirror) !== JSON.stringify(primary)) {
        try {
          writeAtomicJson(MIRROR_METADATA_FILE, primary);
        } catch (err) {
          console.warn("photoLibrary mirror sync error:", err);
        }
      }
      return primary;
    }

    if (mirror !== null) {
      try {
        writeAtomicJson(METADATA_FILE, mirror);
      } catch (err) {
        console.warn("photoLibrary primary self-heal error:", err);
      }
      return mirror;
    }

    return [];
  } catch (err) {
    console.warn("photoLibrary readCustomPhotosFromDisk error:", err);
    return [];
  }
}

function writeCustomPhotosToDisk(items: PhotoLibraryItem[]): void {
  ensurePhotoDir();
  const customOnly = items.filter((i) => !i.builtIn);
  let primaryErr: unknown = null;
  let mirrorErr: unknown = null;
  try {
    writeAtomicJson(METADATA_FILE, customOnly);
  } catch (err) {
    primaryErr = err;
    console.error("photoLibrary primary writeCustomPhotosToDisk error:", err);
  }
  try {
    writeAtomicJson(MIRROR_METADATA_FILE, customOnly);
  } catch (err) {
    mirrorErr = err;
    console.error("photoLibrary mirror writeCustomPhotosToDisk error:", err);
  }
  if (primaryErr || mirrorErr) {
    throw primaryErr || mirrorErr;
  }
}

/**
 * Validates a base64 Data URL image strictly by header AND magic bytes (JPEG, PNG, WebP).
 */
export function validatePhotoDataUrl(dataUrl: string): {
  buffer: Buffer;
  ext: "jpg" | "png" | "webp";
  mimeType: "image/jpeg" | "image/png" | "image/webp";
} {
  if (typeof dataUrl !== "string" || !dataUrl.trim()) {
    throw new Error("Image file is required.");
  }
  const match = dataUrl
    .trim()
    .match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new Error("Only JPG, JPEG, PNG, or WebP images are allowed.");
  }
  const base64Clean = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Clean, "base64");
  if (buffer.length === 0) {
    throw new Error("Uploaded image is empty.");
  }
  if (buffer.length > MAX_PHOTO_BYTES) {
    throw new Error("Image is too large. Maximum allowed size is 8 MB.");
  }

  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const isWebp =
    buffer.length >= 12 &&
    buffer[0] === 0x52 && // R
    buffer[1] === 0x49 && // I
    buffer[2] === 0x46 && // F
    buffer[3] === 0x46 && // F
    buffer[8] === 0x57 && // W
    buffer[9] === 0x45 && // E
    buffer[10] === 0x42 && // B
    buffer[11] === 0x50; // P

  if (!isPng && !isJpg && !isWebp) {
    throw new Error("Invalid image file. Please upload a valid JPG, PNG, or WebP photo.");
  }

  if (isPng) return { buffer, ext: "png", mimeType: "image/png" };
  if (isWebp) return { buffer, ext: "webp", mimeType: "image/webp" };
  return { buffer, ext: "jpg", mimeType: "image/jpeg" };
}

function readHiddenBuiltInIds(): Set<string> {
  const validIds = new Set(BUILT_IN_FOUNDER_PHOTOS.map((p) => p.id));
  const primary = readJsonArrayFile(HIDDEN_BUILTINS_FILE);
  const mirror = readJsonArrayFile(MIRROR_HIDDEN_BUILTINS_FILE);
  if (primary !== null) {
    const ids = primary.filter(
      (x): x is string => typeof x === "string" && validIds.has(x)
    );
    const mirrorIds = mirror
      ? mirror.filter((x): x is string => typeof x === "string" && validIds.has(x))
      : null;
    if (!mirrorIds || JSON.stringify(mirrorIds) !== JSON.stringify(ids)) {
      try {
        ensurePhotoDir();
        writeAtomicJson(MIRROR_HIDDEN_BUILTINS_FILE, ids);
      } catch (err) {
        console.warn("photoLibrary mirror hidden builtins sync error:", err);
      }
    }
    return new Set(ids);
  }
  if (mirror !== null) {
    const ids = mirror.filter(
      (x): x is string => typeof x === "string" && validIds.has(x)
    );
    try {
      ensurePhotoDir();
      writeAtomicJson(HIDDEN_BUILTINS_FILE, ids);
    } catch (err) {
      console.warn("photoLibrary primary hidden builtins self-heal error:", err);
    }
    return new Set(ids);
  }
  return new Set();
}

function writeHiddenBuiltInIds(ids: Set<string>): void {
  ensurePhotoDir();
  const payload = Array.from(ids);
  let primaryErr: unknown = null;
  let mirrorErr: unknown = null;
  try {
    writeAtomicJson(HIDDEN_BUILTINS_FILE, payload);
  } catch (err) {
    primaryErr = err;
    console.error("photoLibrary primary writeHiddenBuiltInIds error:", err);
  }
  try {
    writeAtomicJson(MIRROR_HIDDEN_BUILTINS_FILE, payload);
  } catch (err) {
    mirrorErr = err;
    console.error("photoLibrary mirror writeHiddenBuiltInIds error:", err);
  }
  if (primaryErr || mirrorErr) {
    throw primaryErr || mirrorErr;
  }
}

export function getHiddenBuiltInIds(): string[] {
  return Array.from(readHiddenBuiltInIds());
}

export function getHiddenBuiltInCount(): number {
  return readHiddenBuiltInIds().size;
}

function readPublishStateRaw(): PhotoLibraryPublishState | null {
  for (const filePath of [PUBLISH_STATE_FILE, MIRROR_PUBLISH_STATE_FILE]) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (parsed && typeof parsed === "object") {
        return {
          version: Number(parsed.version || 0),
          publishedAt: typeof parsed.publishedAt === "string" ? parsed.publishedAt : null,
          publishedBy: typeof parsed.publishedBy === "string" ? parsed.publishedBy : null,
          hiddenBuiltInIds: Array.isArray(parsed.hiddenBuiltInIds)
            ? parsed.hiddenBuiltInIds.filter((x: unknown): x is string => typeof x === "string")
            : [],
          visibleCount: Number(parsed.visibleCount || 0),
        };
      }
    } catch {
      // ignore corrupted file
    }
  }
  return null;
}

export function getPhotoLibraryPublishState(): PhotoLibraryPublishState {
  const hidden = readHiddenBuiltInIds();
  const visible = listAllPhotos();
  const stored = readPublishStateRaw();
  return {
    version: stored?.version || 1,
    publishedAt: stored?.publishedAt || null,
    publishedBy: stored?.publishedBy || null,
    hiddenBuiltInIds: Array.from(hidden),
    visibleCount: visible.length,
  };
}

export function publishPhotoLibraryChanges(actorEmail = "admin"): PhotoLibraryPublishState {
  ensurePhotoDir();
  const hidden = readHiddenBuiltInIds();
  const custom = readCustomPhotosFromDisk();
  writeHiddenBuiltInIds(hidden);
  writeCustomPhotosToDisk(custom);

  const prev = readPublishStateRaw();
  const nextState: PhotoLibraryPublishState = {
    version: (prev?.version || 0) + 1,
    publishedAt: new Date().toISOString(),
    publishedBy: String(actorEmail || "admin").slice(0, 120),
    hiddenBuiltInIds: Array.from(hidden),
    visibleCount: BUILT_IN_FOUNDER_PHOTOS.filter((p) => !hidden.has(p.id)).length + custom.length,
  };
  writeAtomicJson(PUBLISH_STATE_FILE, nextState);
  writeAtomicJson(MIRROR_PUBLISH_STATE_FILE, nextState);
  return nextState;
}

export function restoreHiddenBuiltInPhotos(): number {
  const hidden = readHiddenBuiltInIds();
  const count = hidden.size;
  if (count > 0) {
    writeHiddenBuiltInIds(new Set());
  }
  return count;
}

export function listAllPhotos(): PhotoLibraryItem[] {
  const hidden = readHiddenBuiltInIds();
  const visibleBuiltIns = BUILT_IN_FOUNDER_PHOTOS.filter((p) => !hidden.has(p.id));
  const custom = readCustomPhotosFromDisk();
  return [...visibleBuiltIns, ...custom];
}

export function addPhotoLibraryItem(input: {
  name: string;
  category: string;
  keywords?: string | string[];
  description?: string;
  imageData: string;
}): PhotoLibraryItem {
  const cleanName = String(input.name || "").trim().slice(0, 120);
  if (!cleanName) {
    throw new Error("Please enter a name or title for this photo.");
  }
  const category = sanitizeCategory(input.category);
  const { buffer, ext } = validatePhotoDataUrl(input.imageData);
  ensurePhotoDir();

  const id = `photo_${Date.now()}_${crypto.randomBytes(5).toString("hex")}`;
  const fileName = `${id}.${ext}`;
  const filePath = assertWithinDir(PHOTO_DIR, path.join(PHOTO_DIR, fileName));
  fs.writeFileSync(filePath, buffer, { mode: 0o644 });
  try {
    const mirrorPath = assertWithinDir(MIRROR_PHOTO_DIR, path.join(MIRROR_PHOTO_DIR, fileName));
    fs.writeFileSync(mirrorPath, buffer, { mode: 0o644 });
  } catch (err) {
    console.warn("photoLibrary mirror write binary error:", err);
  }

  const newItem: PhotoLibraryItem = {
    id,
    name: cleanName,
    category,
    keywords: parseKeywords(input.keywords),
    description: String(input.description || "").trim().slice(0, 1000),
    imageUrl: `/api/photo-library/file/${encodeURIComponent(fileName)}`,
    fileName,
    builtIn: false,
    createdAt: new Date().toISOString(),
  };

  const existing = readCustomPhotosFromDisk();
  existing.unshift(newItem);
  writeCustomPhotosToDisk(existing);
  return newItem;
}

export function updatePhotoLibraryItem(
  id: string,
  updates: { name?: string; category?: string; keywords?: string | string[]; description?: string }
): PhotoLibraryItem | null {
  const cleanId = String(id || "").trim();
  const existing = readCustomPhotosFromDisk();
  const idx = existing.findIndex((i) => i.id === cleanId);
  if (idx === -1) return null;

  const current = existing[idx];
  const updated: PhotoLibraryItem = {
    ...current,
    name:
      typeof updates.name === "string" && updates.name.trim()
        ? updates.name.trim().slice(0, 120)
        : current.name,
    category: updates.category !== undefined ? sanitizeCategory(updates.category) : current.category,
    keywords: updates.keywords !== undefined ? parseKeywords(updates.keywords) : current.keywords,
    description:
      typeof updates.description === "string"
        ? updates.description.trim().slice(0, 1000)
        : current.description,
    updatedAt: new Date().toISOString(),
  };

  existing[idx] = updated;
  writeCustomPhotosToDisk(existing);
  return updated;
}

export function deletePhotoLibraryItem(id: string): { deleted: boolean; reason?: string } {
  const cleanId = String(id || "").trim();
  if (BUILT_IN_FOUNDER_PHOTOS.some((p) => p.id === cleanId)) {
    const hidden = readHiddenBuiltInIds();
    if (hidden.has(cleanId)) {
      return { deleted: false, reason: "Photo was already removed." };
    }
    hidden.add(cleanId);
    writeHiddenBuiltInIds(hidden);
    return { deleted: true };
  }
  const existing = readCustomPhotosFromDisk();
  const target = existing.find((i) => i.id === cleanId);
  if (!target) {
    return { deleted: false, reason: "Photo not found." };
  }
  const remaining = existing.filter((i) => i.id !== cleanId);
  writeCustomPhotosToDisk(remaining);

  if (target.fileName && SAFE_FILENAME_RE.test(path.basename(target.fileName))) {
    const cleanName = path.basename(target.fileName);
    const filePath = assertWithinDir(PHOTO_DIR, path.join(PHOTO_DIR, cleanName));
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // Ignore cleanup failure
      }
    }
    const mirrorPath = assertWithinDir(MIRROR_PHOTO_DIR, path.join(MIRROR_PHOTO_DIR, cleanName));
    if (fs.existsSync(mirrorPath)) {
      try {
        fs.unlinkSync(mirrorPath);
      } catch {
        // Ignore mirror cleanup failure
      }
    }
  }
  return { deleted: true };
}

export function readPhotoLibraryFile(
  fileName: string
): { buffer: Buffer; mimeType: string } | null {
  const clean = path.basename(String(fileName || "").trim());
  const match = clean.match(SAFE_FILENAME_RE);
  if (!match) return null;
  const ext = match[1].toLowerCase();
  const mimeType =
    ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  const filePath = assertWithinDir(PHOTO_DIR, path.join(PHOTO_DIR, clean));
  if (fs.existsSync(filePath)) {
    return { buffer: fs.readFileSync(filePath), mimeType };
  }
  const mirrorPath = assertWithinDir(MIRROR_PHOTO_DIR, path.join(MIRROR_PHOTO_DIR, clean));
  if (fs.existsSync(mirrorPath)) {
    const buffer = fs.readFileSync(mirrorPath);
    try {
      ensurePhotoDir();
      fs.writeFileSync(filePath, buffer, { mode: 0o600 });
    } catch {
      // Best-effort restore to primary directory
    }
    return { buffer, mimeType };
  }
  return null;
}

// --- Rotating Random Matcher ---

const lastReturnedByPoolKey = new Map<string, string>();

function pickRotatingRandom(pool: PhotoLibraryItem[], poolKey: string, avoidLastId?: string): PhotoLibraryItem {
  if (pool.length === 1) {
    lastReturnedByPoolKey.set(poolKey, pool[0].id);
    return pool[0];
  }
  const lastId = avoidLastId || lastReturnedByPoolKey.get(poolKey);
  const candidates = lastId ? pool.filter((p) => p.id !== lastId) : pool;
  const pickFrom = candidates.length > 0 ? candidates : pool;
  const chosen = pickFrom[crypto.randomInt(0, pickFrom.length)];
  lastReturnedByPoolKey.set(poolKey, chosen.id);
  return chosen;
}

function normalizeForMatch(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/[.,!?;:"'()\[\]{}|\\/_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Guard against educational phrases like "father of computer", "father of nation", "mother earth"
const ACADEMIC_TITLE_GUARD_RE =
  /\b(father|mother|bhai|sister)\s+(of\s+)?(the\s+)?(nation|india|computer|biology|chemistry|physics|genetics|modern|science|medicine|geography|economics|constitution|geometry|history|earth|nature|board|cell|atom)\b/i;

const DEVELOPER_QUERY_RE =
  /\b(founder|developer|creator|maker|owner|niraj\s*kumar|kannaujiya|niraj\s*sir|niraj\s*ai\s*(ka\s*)?(founder|developer|creator|malik)|app\s*ka\s*(founder|malik|developer)|tumhara\s*(founder|developer|malik)|tumko\s*kisne\s*banaya|kisne\s*banaya|developer\s*image|founder\s*image|developer\s*photo|founder\s*photo)\b|नीरज\s*कुमार|कन्नौजिया|फाउंडर|डेवलपर|निर्माता|संस्थापक|बनाने\s*वाले|मालिक|नीरज\s*सर/i;

const FAMILY_CATEGORY_PATTERNS: Array<{ category: PhotoCategory; patterns: RegExp[] }> = [
  {
    category: "elder_brother",
    patterns: [
      /\b(elder\s*brother|older\s*brother|big\s*brother|bade\s*bhai(ya)?|bada\s*bhai|bhaiya)\b/i,
      /बड़े\s*भाई|बड़ा\s*भाई|भैया/,
    ],
  },
  {
    category: "friend",
    patterns: [
      /\b(friend|friends|dost|doston|mitra|mitr|buddy|best\s*friend|bestie|yaar|saheli)\b/i,
      /दोस्त|दोस्तों|मित्र|सखा|सहेली|यार/,
    ],
  },
  {
    category: "father",
    patterns: [
      /\b(father|papa|pitaji|pita\s*ji|bapu|dad|daddy|abbu|walid)\b/i,
      /पिताजी|पिता|पापा|बाबूजी|डैड/,
    ],
  },
  {
    category: "mother",
    patterns: [
      /\b(mother|mummy|mataji|mata\s*ji|maa|mom|ammi)\b/i,
      /माताजी|माता|मम्मी|माँ|अम्मी/,
    ],
  },
  {
    category: "sister",
    patterns: [
      /\b(sister|behen|bahan|didi|sis)\b/i,
      /बहन|दीदी/,
    ],
  },
  {
    category: "family_group",
    patterns: [
      /\b(family(\s*photo|\s*image|\s*pic|\s*tasveer)?|parivar|parivaar|gharwale|ghar\s*wale)\b/i,
      /परिवार|फैमिली|घरवाले/,
    ],
  },
];

// Simple check if query looks like a standalone "niraj" request (not "niraj smartstudy ai" boilerplate)
function isStandaloneNirajQuery(norm: string): boolean {
  if (/^niraj(\s*(ka|ki|ke|photo|image|pic|picture|tasveer|diagram))?$/i.test(norm)) return true;
  if (/^नीरज(\s*(का|की|के|फोटो|तस्वीर|इमेज|चित्र))?$/.test(norm)) return true;
  if (/\b(photo|image|pic|picture|tasveer|portrait|diagram|chitra)\b|फोटो|तस्वीर|इमेज|चित्र|दिखाओ/.test(norm)) {
    if (/\bniraj\b|नीरज/.test(norm) && !/smartstudy|smart\s*study/i.test(norm)) {
      return true;
    }
  }
  return false;
}

/**
 * Matches a user/AI query against the persistent Photo Library.
 * Priority:
 *  1) Custom "other" entries matching by name/title, keywords, or description (e.g. Taj Mahal, India Gate, friend)
 *  2) Family categories (elder_brother, younger_brother, father, mother, sister, family_group) — only when matching photos exist!
 *  3) Developer / Founder (Niraj Kumar Kannaujiya) — ALWAYS rotates randomly across all 9+ real photos!
 */
export function matchPhotoLibrary(query: string, avoidLastId?: string): PhotoMatchResult | null {
  const norm = normalizeForMatch(query);
  if (!norm) return null;

  const all = listAllPhotos();

  // 1) Custom entries (category === "other" or "study_diagram") matched by name / keywords
  const customItems = all.filter(
    (item) => !item.builtIn && (item.category === "other" || item.category === "study_diagram")
  );
  if (customItems.length > 0) {
    const scored: Array<{ item: PhotoLibraryItem; score: number }> = [];
    for (const item of customItems) {
      const nameNorm = normalizeForMatch(item.name);
      let score = 0;

      // Exact phrase match on name
      if (nameNorm.length >= 3 && (norm.includes(nameNorm) || nameNorm === norm)) {
        score += 100 + nameNorm.length;
      }

      // Keyword phrase match
      for (const kw of item.keywords) {
        const kwNorm = normalizeForMatch(kw);
        if (kwNorm.length >= 2 && norm.includes(kwNorm)) {
          score += 60 + kwNorm.length;
        }
      }

      // Partial meaningful token overlap with name (ignore tiny generic words)
      if (score === 0) {
        const stopWords = new Set(["ka", "ki", "ke", "ko", "se", "me", "mein", "photo", "image", "pic", "picture", "show", "dikhao", "tasveer", "diagram", "the", "of", "for", "and", "batao", "bnao", "banao", "draw", "फोटो", "तस्वीर", "इमेज", "दिखाओ", "का", "की", "के", "बारे", "में"]);
        const nameTokens = nameNorm.split(" ").filter((t) => t.length >= 3 && !stopWords.has(t));
        const queryTokens = new Set(norm.split(" ").filter((t) => t.length >= 2 && !stopWords.has(t)));
        const matchedTokens = nameTokens.filter((t) => queryTokens.has(t));
        if (nameTokens.length > 0 && matchedTokens.length >= Math.min(2, nameTokens.length)) {
          // Single-word name requires exact token match with len >= 4
          if (matchedTokens.length === 1 && matchedTokens[0].length < 4) {
            // skip weak match
          } else {
            score += matchedTokens.length * 25;
          }
        }
      }

      if (score > 0) {
        scored.push({ item, score });
      }
    }

    if (scored.length > 0) {
      const bestScore = Math.max(...scored.map((s) => s.score));
      const topPool = scored.filter((s) => s.score >= bestScore - 5).map((s) => s.item);
      const key = `other:${normalizeForMatch(topPool[0].name)}`;
      const chosen = pickRotatingRandom(topPool, key, avoidLastId);
      return {
        item: chosen,
        poolSize: topPool.length,
        matchedCategory: chosen.category,
        matchReason: `${chosen.category}:${chosen.name}`,
      };
    }
  }

  // 2) Family Categories (skip academic idioms like "father of nation")
  if (!ACADEMIC_TITLE_GUARD_RE.test(norm)) {
    // Also handle generic "brother / भाई" if only one brother category has photos
    const isGenericBrother =
      (/\b(brother|bhai)\b/i.test(norm) || /भाई/.test(norm)) &&
      !/elder|older|big|bade|bada|younger|little|chhote|chota|बड़े|बड़ा|छोटे|छोटा/i.test(norm);

    for (const rule of FAMILY_CATEGORY_PATTERNS) {
      if (rule.patterns.some((re) => re.test(norm))) {
        const pool = all.filter((i) => i.category === rule.category);
        if (pool.length > 0) {
          const chosen = pickRotatingRandom(pool, `cat:${rule.category}`, avoidLastId);
          return {
            item: chosen,
            poolSize: pool.length,
            matchedCategory: rule.category,
            matchReason: `category:${rule.category}`,
          };
        }
      }
    }

    if (isGenericBrother) {
      const brotherPool = all.filter((i) => i.category === "elder_brother");
      if (brotherPool.length > 0) {
        const chosen = pickRotatingRandom(brotherPool, "cat:brothers", avoidLastId);
        return {
          item: chosen,
          poolSize: brotherPool.length,
          matchedCategory: chosen.category,
          matchReason: "category:brothers",
        };
      }
    }
  }

  // 3) Developer / Founder (Niraj Kumar Kannaujiya) — rotating across all 9+ real photos!
  if (DEVELOPER_QUERY_RE.test(norm) || isStandaloneNirajQuery(norm)) {
    const devPool = all.filter((i) => i.category === "developer");
    if (devPool.length > 0) {
      const chosen = pickRotatingRandom(devPool, "cat:developer", avoidLastId);
      return {
        item: chosen,
        poolSize: devPool.length,
        matchedCategory: "developer",
        matchReason: "category:developer",
      };
    }
  }

  return null;
}
