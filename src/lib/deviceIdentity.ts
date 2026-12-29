export const DEVICE_ID_STORAGE_KEY = 'niraj_device_id_v1';
export const DEVICE_GEO_STORAGE_KEY = 'niraj_device_geo_v1';
export const DEVICE_GUEST_ID_STORAGE_KEY = 'niraj_device_guest_id_v1';

const IDB_NAME = 'niraj_smartstudy_identity_db';
const IDB_STORE = 'kv';
const IDB_KEY_DEVICE = 'device_id';
const IDB_KEY_GUEST = 'canonical_guest_id';
const COOKIE_DEVICE_KEY = 'niraj_did_v1';
const COOKIE_GUEST_KEY = 'niraj_gid_v1';
const COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 365 * 2; // 2 years

export interface DeviceGeoInfo {
  region: string;
  city: string;
  country: string;
  timezone: string;
  fetchedAt: number;
}

export interface DeviceInfoSnapshot {
  deviceId: string;
  deviceKey: string;
  deviceLabel: string;
  os: string;
  browser: string;
  timezone: string;
  region: string;
  city: string;
  country: string;
}

function readCookie(name: string): string | null {
  try {
    if (typeof document === 'undefined' || !document.cookie) return null;
    const prefix = `${encodeURIComponent(name)}=`;
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        const value = decodeURIComponent(trimmed.slice(prefix.length)).trim();
        return value || null;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function writeCookie(name: string, value: string): void {
  try {
    if (typeof document === 'undefined') return;
    const isHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:';
    const secureFlag = isHttps ? '; Secure' : '';
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Max-Age=${COOKIE_MAX_AGE_SEC}; Path=/; SameSite=Lax${secureFlag}`;
  } catch {
    // ignore
  }
}

export function readStoredGuestIdCookie(): string | null {
  const val = readCookie(COOKIE_GUEST_KEY);
  return val && /^guest_[a-zA-Z0-9_-]{6,64}$/.test(val) ? val : null;
}

function openIdentityDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbGetString(key: string): Promise<string | null> {
  const db = await openIdentityDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const val = req.result;
        resolve(typeof val === 'string' && val.trim() ? val.trim() : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbSetString(key: string, value: string): Promise<void> {
  const db = await openIdentityDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function generateHardwareFingerprintSeed(): string {
  try {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const scr = typeof screen !== 'undefined' ? screen : null;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const dpr = typeof window !== 'undefined' ? String(Math.round((window.devicePixelRatio || 1) * 100) / 100) : '';
    const maxTouch = String((nav as (Navigator & { maxTouchPoints?: number }) | null)?.maxTouchPoints || 0);
    const parts = [
      nav?.userAgent || '',
      nav?.language || '',
      nav?.platform || '',
      String(nav?.hardwareConcurrency || ''),
      String((nav as (Navigator & { deviceMemory?: number }) | null)?.deviceMemory || ''),
      maxTouch,
      dpr,
      String(scr?.width || ''),
      String(scr?.height || ''),
      String(scr?.colorDepth || ''),
      tz,
    ].join('|');
    let hash = 2166136261;
    for (let i = 0; i < parts.length; i++) {
      hash ^= parts.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  } catch {
    return '00000000';
  }
}

/**
 * Deterministic hardware/browser key (no randomness) used to detect duplicate
 * guest accounts created on the exact same phone even after clearing localStorage.
 */
export function getDeterministicDeviceKey(): string {
  return `DK-${generateHardwareFingerprintSeed()}`;
}

function formatDeviceIdFromSeed(seedHex: string, randHex?: string): string {
  const cleanSeed = seedHex.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4).padEnd(4, 'X');
  const cleanRand = (randHex || seedHex.slice(4) || '0000')
    .replace(/[^A-Z0-9]/gi, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, '0');
  return `DEV-${cleanSeed}-${cleanRand}`;
}

export function isValidDeviceId(val: unknown): val is string {
  return typeof val === 'string' && /^DEV-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(val.trim());
}

/**
 * Synchronously returns a stable Device ID stored on this device.
 * Checks localStorage and long-lived cookie first; if empty, generates a
 * DETERMINISTIC ID from hardware fingerprint (no random suffix!) so the same
 * phone/browser always maps to the same single Guest account.
 */
export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (isValidDeviceId(existing)) {
      const clean = existing.trim();
      writeCookie(COOKIE_DEVICE_KEY, clean);
      return clean;
    }
  } catch {
    // Ignore storage read error
  }

  const cookieDev = readCookie(COOKIE_DEVICE_KEY);
  if (isValidDeviceId(cookieDev)) {
    const clean = cookieDev.trim();
    try {
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, clean);
    } catch {
      // ignore
    }
    void idbSetString(IDB_KEY_DEVICE, clean);
    return clean;
  }

  const seed = generateHardwareFingerprintSeed();
  const deviceId = formatDeviceIdFromSeed(seed, seed.slice(4, 8));
  try {
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, deviceId);
  } catch {
    // Ignore storage error
  }
  writeCookie(COOKIE_DEVICE_KEY, deviceId);
  void idbSetString(IDB_KEY_DEVICE, deviceId);
  return deviceId;
}

/**
 * Locks the device ID and canonical Guest ID across localStorage, IndexedDB,
 * and long-lived Cookie so clearing simple storage doesn't spawn duplicate
 * guest IDs on the same phone/PC.
 */
export async function hydratePersistentDeviceIdentity(): Promise<{
  deviceId: string;
  canonicalGuestId: string | null;
}> {
  let storedDev: string | null = null;
  try {
    const lsDev = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (isValidDeviceId(lsDev)) storedDev = lsDev.trim();
  } catch {
    // ignore
  }
  const cookieDev = readCookie(COOKIE_DEVICE_KEY);
  const idbDev = await idbGetString(IDB_KEY_DEVICE);
  const deviceId = isValidDeviceId(idbDev)
    ? idbDev.trim()
    : isValidDeviceId(cookieDev)
      ? cookieDev.trim()
      : storedDev || getOrCreateDeviceId();

  try {
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, deviceId);
  } catch {
    // ignore
  }
  writeCookie(COOKIE_DEVICE_KEY, deviceId);
  if (idbDev !== deviceId) {
    void idbSetString(IDB_KEY_DEVICE, deviceId);
  }

  let storedGuest: string | null = null;
  try {
    const lsGuest = localStorage.getItem(DEVICE_GUEST_ID_STORAGE_KEY);
    if (lsGuest && /^guest_[a-zA-Z0-9_-]{6,64}$/.test(lsGuest)) storedGuest = lsGuest;
  } catch {
    // ignore
  }
  const cookieGuest = readStoredGuestIdCookie();
  const idbGuest = await idbGetString(IDB_KEY_GUEST);
  const canonicalGuestId =
    idbGuest && /^guest_[a-zA-Z0-9_-]{6,64}$/.test(idbGuest)
      ? idbGuest
      : cookieGuest || storedGuest;

  if (canonicalGuestId) {
    try {
      localStorage.setItem(DEVICE_GUEST_ID_STORAGE_KEY, canonicalGuestId);
    } catch {
      // ignore
    }
    writeCookie(COOKIE_GUEST_KEY, canonicalGuestId);
    if (idbGuest !== canonicalGuestId) {
      void idbSetString(IDB_KEY_GUEST, canonicalGuestId);
    }
  }

  return { deviceId, canonicalGuestId };
}

export function rememberCanonicalGuestId(guestId: string): void {
  if (!/^guest_[a-zA-Z0-9_-]{6,64}$/.test(guestId)) return;
  try {
    localStorage.setItem(DEVICE_GUEST_ID_STORAGE_KEY, guestId);
  } catch {
    // ignore
  }
  writeCookie(COOKIE_GUEST_KEY, guestId);
  void idbSetString(IDB_KEY_GUEST, guestId);
}

export function detectDeviceDetails(): { deviceLabel: string; os: string; browser: string; timezone: string } {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const timezone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
    } catch {
      return 'Asia/Kolkata';
    }
  })();

  let os = 'Unknown OS';
  if (/Android/i.test(ua)) {
    const m = ua.match(/Android\s+([\d.]+)/i);
    os = m ? `Android ${m[1]}` : 'Android';
  } else if (/iPhone|iPad|iPod/i.test(ua)) {
    const m = ua.match(/OS\s+([\d_]+)/i);
    os = m ? `iOS ${m[1].replace(/_/g, '.')}` : 'iOS';
  } else if (/Windows NT 10/i.test(ua)) {
    os = 'Windows 10/11';
  } else if (/Windows/i.test(ua)) {
    os = 'Windows';
  } else if (/Mac OS X/i.test(ua)) {
    os = 'macOS';
  } else if (/CrOS/i.test(ua)) {
    os = 'ChromeOS';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\//i.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';

  let deviceLabel = 'Desktop';
  if (/iPhone/i.test(ua)) {
    deviceLabel = 'iPhone';
  } else if (/iPad/i.test(ua)) {
    deviceLabel = 'iPad';
  } else if (/Android/i.test(ua)) {
    // Try extracting model token like "Redmi Note 12", "SM-A525F", etc.
    const modelMatch = ua.match(/Android\s+[\d.]+;\s*([^;)]+?)(?:\s+Build\/|[)])/i);
    const model = modelMatch?.[1]?.trim();
    const isTablet = !/Mobile/i.test(ua);
    if (model && model.length >= 2 && model.length <= 36 && !/^K$/i.test(model)) {
      deviceLabel = `${model}${isTablet ? ' (Tablet)' : ''}`;
    } else {
      deviceLabel = isTablet ? 'Android Tablet' : 'Android Phone';
    }
  } else if (/Macintosh/i.test(ua)) {
    deviceLabel = 'Mac Computer';
  } else if (/Windows/i.test(ua)) {
    deviceLabel = 'Windows PC';
  } else if (/Linux/i.test(ua)) {
    deviceLabel = 'Linux PC';
  }

  return { deviceLabel: deviceLabel.slice(0, 60), os: os.slice(0, 40), browser: browser.slice(0, 32), timezone: timezone.slice(0, 64) };
}

function readCachedGeo(): DeviceGeoInfo | null {
  try {
    const raw = localStorage.getItem(DEVICE_GEO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeviceGeoInfo;
    if (
      parsed &&
      typeof parsed.fetchedAt === 'number' &&
      Date.now() - parsed.fetchedAt < 12 * 60 * 60 * 1000
    ) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function fetchAndCacheDeviceGeo(): Promise<DeviceGeoInfo | null> {
  const cached = readCachedGeo();
  if (cached && (cached.region || cached.city || cached.country)) return cached;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return cached;

  try {
    const res = await fetch('/api/device/info', { method: 'GET' });
    if (!res.ok) return cached;
    const data = await res.json();
    const geo: DeviceGeoInfo = {
      region: typeof data?.region === 'string' ? data.region.trim().slice(0, 64) : '',
      city: typeof data?.city === 'string' ? data.city.trim().slice(0, 64) : '',
      country: typeof data?.country === 'string' ? data.country.trim().slice(0, 64) : '',
      timezone: typeof data?.timezone === 'string' ? data.timezone.trim().slice(0, 64) : '',
      fetchedAt: Date.now(),
    };
    try {
      localStorage.setItem(DEVICE_GEO_STORAGE_KEY, JSON.stringify(geo));
    } catch {
      // ignore
    }
    return geo;
  } catch {
    return cached;
  }
}

export function getDeviceInfoSnapshot(): DeviceInfoSnapshot {
  const deviceId = getOrCreateDeviceId();
  const deviceKey = getDeterministicDeviceKey();
  const { deviceLabel, os, browser, timezone } = detectDeviceDetails();
  const geo = readCachedGeo();
  return {
    deviceId,
    deviceKey,
    deviceLabel,
    os,
    browser,
    timezone: geo?.timezone || timezone,
    region: geo?.region || '',
    city: geo?.city || '',
    country: geo?.country || '',
  };
}
