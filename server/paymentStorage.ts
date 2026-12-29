import crypto from "crypto";
import fs from "fs";
import path from "path";

const DATA_DIR = path.resolve(process.cwd(), ".data");
const PROOFS_DIR = path.resolve(DATA_DIR, "payment-proofs");
const QR_DIR = path.resolve(DATA_DIR, "upi-qr");

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB strict server limit

export const ADMIN_EMAILS_SET = new Set([
  "mahaveerprasad9125425127@gmail.com",
  "nirajsmartstudy.ai@gmail.com",
  "nirajsmartstudi.ai@gmail.com",
  "nirajkannaujiya920@gmail.com",
]);

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

function assertWithinDir(baseDir: string, targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error("Path traversal blocked.");
  }
  return resolved;
}

/**
 * Validates a base64 Data URL or raw base64 image strictly by header AND magic bytes.
 * Only accepts genuine PNG or JPEG images <= 2 MB.
 */
export function parseAndValidateImageUpload(dataUrl: string): {
  buffer: Buffer;
  ext: "png" | "jpg";
  mimeType: "image/png" | "image/jpeg";
} {
  if (typeof dataUrl !== "string" || !dataUrl.trim()) {
    throw new Error("Image file is required.");
  }
  const match = dataUrl.trim().match(/^data:(image\/(?:png|jpeg|jpg));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new Error("Only JPG, JPEG, or PNG images are allowed.");
  }

  const base64Clean = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Clean, "base64");
  if (buffer.length === 0) {
    throw new Error("Uploaded image is empty.");
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error("Image is too large. Maximum allowed size is 2 MB.");
  }

  // Magic byte verification (never trust MIME header alone)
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

  if (!isPng && !isJpg) {
    throw new Error("Invalid image binary. Please upload a valid JPG, JPEG, or PNG screenshot.");
  }

  return {
    buffer,
    ext: isPng ? "png" : "jpg",
    mimeType: isPng ? "image/png" : "image/jpeg",
  };
}

export function savePaymentProofFile(
  userId: string,
  dataUrl: string
): { filename: string; url: string; sizeBytes: number } {
  const { buffer, ext } = parseAndValidateImageUpload(dataUrl);
  const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 36);
  if (!safeUid) {
    throw new Error("Invalid user identifier.");
  }
  ensureDir(PROOFS_DIR);
  const rand = crypto.randomBytes(6).toString("hex");
  const filename = `proof_${safeUid}_${Date.now()}_${rand}.${ext}`;
  const filePath = assertWithinDir(PROOFS_DIR, path.join(PROOFS_DIR, filename));
  fs.writeFileSync(filePath, buffer, { mode: 0o600 });
  return {
    filename,
    url: `/api/payments/proof/${encodeURIComponent(filename)}`,
    sizeBytes: buffer.length,
  };
}

export function readPaymentProofFile(
  filename: string
): { buffer: Buffer; mimeType: string; ownerUidPrefix: string } | null {
  const clean = path.basename(String(filename || ""));
  const match = clean.match(/^proof_([a-zA-Z0-9_-]{4,36})_\d+_[a-f0-9]{12}\.(png|jpg)$/);
  if (!match) return null;
  const filePath = assertWithinDir(PROOFS_DIR, path.join(PROOFS_DIR, clean));
  if (!fs.existsSync(filePath)) return null;
  const buffer = fs.readFileSync(filePath);
  return {
    buffer,
    mimeType: match[2] === "png" ? "image/png" : "image/jpeg",
    ownerUidPrefix: match[1],
  };
}

export function saveOfficialQrImage(dataUrl: string): { url: string; sizeBytes: number } {
  const { buffer, ext } = parseAndValidateImageUpload(dataUrl);
  ensureDir(QR_DIR);
  // Remove old QR files
  for (const old of ["official_qr.png", "official_qr.jpg"]) {
    const p = assertWithinDir(QR_DIR, path.join(QR_DIR, old));
    if (fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {
        // Ignore cleanup failure
      }
    }
  }
  const filename = `official_qr.${ext}`;
  const filePath = assertWithinDir(QR_DIR, path.join(QR_DIR, filename));
  fs.writeFileSync(filePath, buffer, { mode: 0o644 });
  return {
    url: `/api/payments/qr-image?v=${Date.now()}`,
    sizeBytes: buffer.length,
  };
}

export function readOfficialQrImage(): { buffer: Buffer; mimeType: string } | null {
  for (const [name, mime] of [
    ["official_qr.png", "image/png"],
    ["official_qr.jpg", "image/jpeg"],
  ] as const) {
    const filePath = assertWithinDir(QR_DIR, path.join(QR_DIR, name));
    if (fs.existsSync(filePath)) {
      return { buffer: fs.readFileSync(filePath), mimeType: mime };
    }
  }
  return null;
}

const SIGNATURE_DIR_PRIMARY = path.resolve(process.cwd(), "data", "certificates");
const SIGNATURE_DIR_LEGACY = path.resolve(DATA_DIR, "certificates");

function parseSignatureImageUpload(dataUrl: string): {
  buffer: Buffer;
  ext: "png" | "jpg" | "webp";
  mimeType: "image/png" | "image/jpeg" | "image/webp";
} {
  if (typeof dataUrl !== "string" || !dataUrl.trim()) {
    throw new Error("Signature image file is required.");
  }
  const match = dataUrl
    .trim()
    .match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new Error("Only JPG, JPEG, PNG, or WebP signature images are allowed.");
  }
  const base64Clean = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Clean, "base64");
  if (buffer.length === 0) {
    throw new Error("Uploaded signature image is empty.");
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error("Signature image is too large. Maximum allowed size is 2 MB.");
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
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50;

  if (!isPng && !isJpg && !isWebp) {
    throw new Error("Invalid signature image binary. Please upload a valid PNG, JPG, or WebP file.");
  }
  if (isPng) return { buffer, ext: "png", mimeType: "image/png" };
  if (isWebp) return { buffer, ext: "webp", mimeType: "image/webp" };
  return { buffer, ext: "jpg", mimeType: "image/jpeg" };
}

export function saveFounderSignatureImage(dataUrl: string): { url: string; sizeBytes: number } {
  const { buffer, ext } = parseSignatureImageUpload(dataUrl);
  for (const dir of [SIGNATURE_DIR_PRIMARY, SIGNATURE_DIR_LEGACY]) {
    ensureDir(dir);
    for (const old of ["founder_signature.png", "founder_signature.jpg", "founder_signature.webp"]) {
      const p = assertWithinDir(dir, path.join(dir, old));
      if (fs.existsSync(p)) {
        try {
          fs.unlinkSync(p);
        } catch {
          // Ignore cleanup failure
        }
      }
    }
    const filename = `founder_signature.${ext}`;
    const filePath = assertWithinDir(dir, path.join(dir, filename));
    fs.writeFileSync(filePath, buffer, { mode: 0o644 });
  }
  return {
    url: `/api/certificates/signature?v=${Date.now()}`,
    sizeBytes: buffer.length,
  };
}

export function readFounderSignatureImage(): { buffer: Buffer; mimeType: string } | null {
  for (const dir of [SIGNATURE_DIR_PRIMARY, SIGNATURE_DIR_LEGACY]) {
    for (const [name, mime] of [
      ["founder_signature.png", "image/png"],
      ["founder_signature.jpg", "image/jpeg"],
      ["founder_signature.webp", "image/webp"],
    ] as const) {
      const filePath = assertWithinDir(dir, path.join(dir, name));
      if (fs.existsSync(filePath)) {
        return { buffer: fs.readFileSync(filePath), mimeType: mime };
      }
    }
  }
  // Never 404 — fall back seamlessly to the bundled default signature asset
  const bundledFallback = path.resolve(
    process.cwd(),
    "public",
    "assets",
    "aistudio",
    "IMG_20261212_094809_ed0ed99d.jpg"
  );
  if (fs.existsSync(bundledFallback)) {
    return { buffer: fs.readFileSync(bundledFallback), mimeType: "image/jpeg" };
  }
  return null;
}

const GUEST_AVATARS_DIR = path.resolve(DATA_DIR, "guest-avatars");
const GUEST_AVATARS_MIRROR_DIR = path.resolve(process.cwd(), "data", "guest-avatars");
const MAX_GUEST_AVATAR_BYTES = 512 * 1024; // 512 KB cap for guest avatars
const GUEST_ID_RE = /^guest_[a-zA-Z0-9_-]{6,64}$/;

function parseAvatarExt(dataUrl: string): { buffer: Buffer; ext: "jpg" | "png" | "webp" } {
  const m = String(dataUrl || "")
    .trim()
    .match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) {
    throw new Error("Only JPG, PNG, or WebP images are allowed.");
  }
  const buffer = Buffer.from(m[2].replace(/\s+/g, ""), "base64");
  const isPng = buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isJpg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp = buffer.length >= 12 && buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 && buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50;
  if (!isPng && !isJpg && !isWebp) {
    throw new Error("Invalid image file. Please select a valid JPG, PNG, or WebP photo.");
  }
  return { buffer, ext: isPng ? "png" : isWebp ? "webp" : "jpg" };
}

export function saveGuestAvatarImage(
  guestId: string,
  dataUrl: string
): { url: string; sizeBytes: number } {
  const cleanId = String(guestId || "").trim();
  if (!GUEST_ID_RE.test(cleanId)) {
    throw new Error("Invalid guest identifier.");
  }
  const { buffer, ext } = parseAvatarExt(dataUrl);
  if (buffer.length > MAX_GUEST_AVATAR_BYTES) {
    throw new Error("Profile photo is too large. Please pick an image under 500 KB.");
  }
  for (const dir of [GUEST_AVATARS_DIR, GUEST_AVATARS_MIRROR_DIR]) {
    ensureDir(dir);
    for (const oldExt of ["png", "jpg", "webp"] as const) {
      const oldPath = assertWithinDir(dir, path.join(dir, `${cleanId}.${oldExt}`));
      if (fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch { /* ignore */ }
      }
    }
    const filePath = assertWithinDir(dir, path.join(dir, `${cleanId}.${ext}`));
    fs.writeFileSync(filePath, buffer, { mode: 0o644 });
  }
  return {
    url: `/api/profile/guest-avatar/${encodeURIComponent(cleanId)}?v=${Date.now()}`,
    sizeBytes: buffer.length,
  };
}

export function readGuestAvatarImage(
  guestId: string
): { buffer: Buffer; mimeType: string } | null {
  const cleanId = path.basename(String(guestId || "").trim());
  if (!GUEST_ID_RE.test(cleanId)) return null;
  for (const dir of [GUEST_AVATARS_MIRROR_DIR, GUEST_AVATARS_DIR]) {
    for (const [ext, mime] of [
      ["jpg", "image/jpeg"],
      ["png", "image/png"],
      ["webp", "image/webp"],
    ] as const) {
      const filePath = assertWithinDir(dir, path.join(dir, `${cleanId}.${ext}`));
      if (fs.existsSync(filePath)) {
        return { buffer: fs.readFileSync(filePath), mimeType: mime };
      }
    }
  }
  return null;
}

export function deleteGuestAvatarImage(guestId: string): boolean {
  const cleanId = path.basename(String(guestId || "").trim());
  if (!GUEST_ID_RE.test(cleanId)) return false;
  let removed = false;
  for (const dir of [GUEST_AVATARS_DIR, GUEST_AVATARS_MIRROR_DIR]) {
    for (const ext of ["jpg", "png", "webp"] as const) {
      const filePath = assertWithinDir(dir, path.join(dir, `${cleanId}.${ext}`));
      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); removed = true; } catch { /* ignore */ }
      }
    }
  }
  return removed;
}

const USER_AVATARS_DIR = path.resolve(DATA_DIR, "user-avatars");
const USER_AVATARS_MIRROR_DIR = path.resolve(process.cwd(), "data", "user-avatars");
const MAX_USER_AVATAR_BYTES = 512 * 1024; // 512 KB cap for user avatars
const USER_UID_RE = /^[a-zA-Z0-9_-]{6,128}$/;

export function saveUserAvatarImage(
  uid: string,
  dataUrl: string
): { url: string; sizeBytes: number } {
  const cleanUid = String(uid || "").trim();
  if (!USER_UID_RE.test(cleanUid)) {
    throw new Error("Invalid user identifier.");
  }
  const { buffer, ext } = parseAvatarExt(dataUrl);
  if (buffer.length > MAX_USER_AVATAR_BYTES) {
    throw new Error("Profile photo is too large. Please pick an image under 500 KB.");
  }
  for (const dir of [USER_AVATARS_DIR, USER_AVATARS_MIRROR_DIR]) {
    ensureDir(dir);
    for (const oldExt of ["png", "jpg", "webp"] as const) {
      const oldPath = assertWithinDir(dir, path.join(dir, `${cleanUid}.${oldExt}`));
      if (fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch { /* ignore */ }
      }
    }
    const filePath = assertWithinDir(dir, path.join(dir, `${cleanUid}.${ext}`));
    fs.writeFileSync(filePath, buffer, { mode: 0o644 });
  }
  return {
    url: `/api/profile/user-avatar/${encodeURIComponent(cleanUid)}?v=${Date.now()}`,
    sizeBytes: buffer.length,
  };
}

export function readUserAvatarImage(
  uid: string
): { buffer: Buffer; mimeType: string } | null {
  const cleanUid = path.basename(String(uid || "").trim());
  if (!USER_UID_RE.test(cleanUid)) return null;
  for (const dir of [USER_AVATARS_MIRROR_DIR, USER_AVATARS_DIR]) {
    for (const [ext, mime] of [
      ["jpg", "image/jpeg"],
      ["png", "image/png"],
      ["webp", "image/webp"],
    ] as const) {
      const filePath = assertWithinDir(dir, path.join(dir, `${cleanUid}.${ext}`));
      if (fs.existsSync(filePath)) {
        return { buffer: fs.readFileSync(filePath), mimeType: mime };
      }
    }
  }
  return null;
}

export function deleteUserAvatarImage(uid: string): boolean {
  const cleanUid = path.basename(String(uid || "").trim());
  if (!USER_UID_RE.test(cleanUid)) return false;
  let removed = false;
  for (const dir of [USER_AVATARS_DIR, USER_AVATARS_MIRROR_DIR]) {
    for (const ext of ["jpg", "png", "webp"] as const) {
      const filePath = assertWithinDir(dir, path.join(dir, `${cleanUid}.${ext}`));
      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); removed = true; } catch { /* ignore */ }
      }
    }
  }
  return removed;
}



