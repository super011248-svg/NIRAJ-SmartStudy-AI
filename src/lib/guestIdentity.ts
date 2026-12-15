import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export const GUEST_IDENTITY_STORAGE_KEY = 'niraj_guest_identity_v1';
export const GUEST_IDENTITY_EVENT = 'niraj-guest-identity-updated';

const SAFE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface GuestIdentity {
  id: string;
  username: string;
  joinedAt: string;
  photoURL?: string;
  photoFallbackDataUrl?: string;
}

export interface GuestUsernameCheckResult {
  ok: boolean;
  available: boolean;
  normalizedKey?: string;
  displayName?: string;
  reason?: 'invalid' | 'taken' | 'error';
  message?: string;
  suggestions?: string[];
}

export function sanitizeGuestDisplayName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .slice(0, 32);
}

export function normalizeGuestUsernameKey(raw: string): string | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (cleaned.length < 3 || cleaned.length > 32) {
    return null;
  }
  if (!/^[a-z0-9_]{3,32}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function randomCode(len: number): string {
  let out = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(len);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < len; i++) {
      out += SAFE_CHARS[bytes[i] % SAFE_CHARS.length];
    }
    return out;
  }
  for (let i = 0; i < len; i++) {
    out += SAFE_CHARS[Math.floor(Math.random() * SAFE_CHARS.length)];
  }
  return out;
}

export function generateRandomGuestUsername(baseHint?: string): string {
  if (baseHint) {
    const cleanBase = sanitizeGuestDisplayName(baseHint)
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9_]/g, '')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 20);
    if (cleanBase.length >= 2) {
      return `${cleanBase}_${randomCode(4)}`.slice(0, 32);
    }
  }
  return `Guest_${randomCode(5)}`;
}

export function buildUsernameSuggestions(baseName?: string, count = 3): string[] {
  const set = new Set<string>();
  let guard = 0;
  while (set.size < count && guard < 12) {
    guard += 1;
    set.add(generateRandomGuestUsername(baseName));
  }
  return Array.from(set);
}

export function persistGuestIdentity(identity: GuestIdentity): void {
  try {
    localStorage.setItem(GUEST_IDENTITY_STORAGE_KEY, JSON.stringify(identity));
  } catch {
    // Ignore storage quota errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(GUEST_IDENTITY_EVENT, { detail: identity }));
  }
}

export function getOrCreateGuestIdentity(): GuestIdentity {
  try {
    const raw = localStorage.getItem(GUEST_IDENTITY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const validId =
        typeof parsed?.id === 'string' && /^guest_[a-zA-Z0-9_-]{6,64}$/.test(parsed.id)
          ? parsed.id
          : null;
      const validJoined =
        typeof parsed?.joinedAt === 'string' && Number.isFinite(Date.parse(parsed.joinedAt))
          ? parsed.joinedAt
          : null;
      const existingUsername =
        typeof parsed?.username === 'string'
          ? sanitizeGuestDisplayName(parsed.username)
          : '';
      const hasValidCustomUsername =
        existingUsername.length >= 3 &&
        existingUsername.toLowerCase() !== 'guest student' &&
        Boolean(normalizeGuestUsernameKey(existingUsername));

      const validPhotoURL =
        typeof parsed?.photoURL === 'string' && parsed.photoURL.trim().length > 0 && parsed.photoURL.length <= 1000
          ? parsed.photoURL.trim()
          : undefined;
      const validFallbackData =
        typeof parsed?.photoFallbackDataUrl === 'string' &&
        parsed.photoFallbackDataUrl.startsWith('data:image/') &&
        parsed.photoFallbackDataUrl.length <= 120_000
          ? parsed.photoFallbackDataUrl
          : undefined;

      if (validId && validJoined) {
        if (hasValidCustomUsername) {
          return {
            id: validId,
            username: existingUsername,
            joinedAt: validJoined,
            ...(validPhotoURL ? { photoURL: validPhotoURL } : {}),
            ...(validFallbackData ? { photoFallbackDataUrl: validFallbackData } : {}),
          };
        }
        // Upgrade older guest identity that did not yet have a unique username
        const upgraded: GuestIdentity = {
          id: validId,
          username: generateRandomGuestUsername(),
          joinedAt: validJoined,
          ...(validPhotoURL ? { photoURL: validPhotoURL } : {}),
          ...(validFallbackData ? { photoFallbackDataUrl: validFallbackData } : {}),
        };
        persistGuestIdentity(upgraded);
        return upgraded;
      }
    }
  } catch {
    // Fall through to create a brand-new guest identity
  }

  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

  const created: GuestIdentity = {
    id: `guest_${randomPart}`,
    username: generateRandomGuestUsername(),
    joinedAt: new Date().toISOString(),
  };
  persistGuestIdentity(created);
  return created;
}

export async function checkGuestUsernameAvailability(
  rawUsername: string,
  myGuestId: string
): Promise<GuestUsernameCheckResult> {
  const displayName = sanitizeGuestDisplayName(rawUsername);
  const normalizedKey = normalizeGuestUsernameKey(displayName);

  if (displayName.length < 3 || !normalizedKey) {
    return {
      ok: false,
      available: false,
      reason: 'invalid',
      message: 'Username must be 3–32 characters (letters, numbers, spaces, or _).',
    };
  }

  try {
    const claimRef = doc(db, 'guestUsernames', normalizedKey);
    const snap = await getDoc(claimRef);
    if (snap.exists()) {
      const ownerGuestId = snap.data()?.guestId;
      if (ownerGuestId !== myGuestId) {
        return {
          ok: false,
          available: false,
          normalizedKey,
          displayName,
          reason: 'taken',
          message:
            'यह यूज़रनेम पहले से मौजूद है (Already taken) — कृपया दूसरा नाम चुनें या नया जनरेट करें।',
          suggestions: buildUsernameSuggestions(displayName, 3),
        };
      }
    }
    return {
      ok: true,
      available: true,
      normalizedKey,
      displayName,
    };
  } catch {
    return {
      ok: false,
      available: false,
      normalizedKey,
      displayName,
      reason: 'error',
      message: 'Could not verify username availability. Please check your internet and try again.',
    };
  }
}

export async function claimAndSaveGuestUsername(
  rawUsername: string,
  currentIdentity: GuestIdentity
): Promise<{
  ok: boolean;
  identity?: GuestIdentity;
  reason?: 'invalid' | 'taken' | 'error';
  message?: string;
  suggestions?: string[];
}> {
  const check = await checkGuestUsernameAvailability(rawUsername, currentIdentity.id);
  if (!check.ok || !check.available || !check.normalizedKey || !check.displayName) {
    return {
      ok: false,
      reason: check.reason || 'taken',
      message: check.message || 'This username is already taken.',
      suggestions: check.suggestions,
    };
  }

  const claimRef = doc(db, 'guestUsernames', check.normalizedKey);
  try {
    const existingSnap = await getDoc(claimRef);
    if (!existingSnap.exists()) {
      await setDoc(claimRef, {
        usernameKey: check.normalizedKey,
        displayName: check.displayName,
        guestId: currentIdentity.id,
        claimedAt: serverTimestamp(),
      });
    } else if (existingSnap.data()?.guestId !== currentIdentity.id) {
      return {
        ok: false,
        reason: 'taken',
        message:
          'यह यूज़रनेम पहले से मौजूद है (Already taken) — कृपया दूसरा नाम चुनें या नया जनरेट करें।',
        suggestions: buildUsernameSuggestions(check.displayName, 3),
      };
    }

    const updated: GuestIdentity = {
      ...currentIdentity,
      username: check.displayName,
    };
    persistGuestIdentity(updated);
    return { ok: true, identity: updated };
  } catch (err: any) {
    const code = String(err?.code || '');
    if (code === 'permission-denied' || code === 'already-exists') {
      return {
        ok: false,
        reason: 'taken',
        message:
          'यह यूज़रनेम पहले से मौजूद है (Already taken) — कृपया दूसरा नाम चुनें या नया जनरेट करें।',
        suggestions: buildUsernameSuggestions(check.displayName, 3),
      };
    }
    return {
      ok: false,
      reason: 'error',
      message: 'Could not save username right now. Please try again.',
    };
  }
}

export async function generateAvailableGuestUsername(
  myGuestId: string,
  baseHint?: string
): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateRandomGuestUsername(baseHint);
    const check = await checkGuestUsernameAvailability(candidate, myGuestId);
    if (check.ok && check.available && check.displayName) {
      return check.displayName;
    }
  }
  return generateRandomGuestUsername();
}

export async function ensureGuestUsernameClaimed(
  identity: GuestIdentity
): Promise<GuestIdentity> {
  const result = await claimAndSaveGuestUsername(identity.username, identity);
  if (result.ok && result.identity) {
    return result.identity;
  }
  if (result.reason === 'taken') {
    const fresh = await generateAvailableGuestUsername(identity.id);
    const retry = await claimAndSaveGuestUsername(fresh, identity);
    if (retry.ok && retry.identity) {
      return retry.identity;
    }
  }
  return identity;
}

/**
 * Center-crops and compresses a user-selected image file to a crisp 256x256 JPEG data URL (~18-40 KB).
 */
export function compressGuestAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid JPG, PNG, or WEBP photo.'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Image is too large (max 10 MB before resize).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected photo.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is not available on this device.'));
          return;
        }
        const minDim = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.floor((img.width - minDim) / 2));
        const sy = Math.max(0, Math.floor((img.height - minDim) / 2));
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadAndSaveGuestPhoto(
  file: File,
  currentIdentity: GuestIdentity,
  lifetimeXp = 0
): Promise<{ ok: boolean; identity?: GuestIdentity; photoURL?: string; error?: string }> {
  try {
    const compressedDataUrl = await compressGuestAvatarFile(file);
    let serverUrl: string | undefined;

    if (typeof fetch !== 'undefined' && navigator.onLine) {
      try {
        const res = await fetch('/api/profile/guest-avatar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            guestId: currentIdentity.id,
            dataUrl: compressedDataUrl,
            displayName: currentIdentity.username,
            lifetimeXp,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data?.photoURL === 'string' && data.photoURL.trim()) {
            serverUrl = data.photoURL.trim();
          }
        }
      } catch {
        // Offline or transient network issue — keep local compressed avatar seamlessly
      }
    }

    const updated: GuestIdentity = {
      ...currentIdentity,
      photoURL: serverUrl || currentIdentity.photoURL,
      photoFallbackDataUrl: compressedDataUrl,
    };
    persistGuestIdentity(updated);
    return {
      ok: true,
      identity: updated,
      photoURL: updated.photoURL || updated.photoFallbackDataUrl,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Could not update profile photo. Please try again.',
    };
  }
}

export async function removeGuestAvatarPhoto(
  currentIdentity: GuestIdentity
): Promise<GuestIdentity> {
  if (typeof fetch !== 'undefined' && navigator.onLine) {
    fetch(`/api/profile/guest-avatar/${encodeURIComponent(currentIdentity.id)}`, {
      method: 'DELETE',
    }).catch(() => {});
  }
  const updated: GuestIdentity = {
    id: currentIdentity.id,
    username: currentIdentity.username,
    joinedAt: currentIdentity.joinedAt,
  };
  persistGuestIdentity(updated);
  return updated;
}

