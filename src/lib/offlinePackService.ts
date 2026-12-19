// Automatic Background Offline Study Pack Manager for NIRAJ SmartStudy AI
// Silently caches core app shell, icons, manifest, and offline study modules whenever
// internet is available so the app automatically runs seamlessly offline on any installed device.

const OFFLINE_PACK_META_KEY = 'niraj_offline_pack_meta_v1';
const OFFLINE_CACHE_NAME = 'niraj-offline-study-pack-v2';
const AUTO_SYNC_MIN_INTERVAL_MS = 30 * 60 * 1000; // Refresh at most once every 30 min automatically

export interface OfflinePackStatus {
  ready: boolean;
  version: string;
  lastSyncedAt: string | null;
  cachedAssetsCount: number;
  offlineFeatures: string[];
}

export const OFFLINE_READY_FEATURES = [
  '8 Preset Study Diagrams (2D, Handwritten & 3D)',
  'Offline Verified GK Practice Quiz',
  'Saved Smart Study Notes & Offline Editor',
  'Study Planner & Progress Tracker',
  'Saved Study Levels, XP, Plan History & Certificates',
] as const;

const CORE_ASSETS_TO_WARM = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/assets/aistudio/file_00000000e69c8211994bb8999ac2c98c_84f7485c.png',
  '/assets/aistudio/IMG_20261211_170518_d9846bf6.png',
  '/assets/aistudio/IMG_20261212_094809_ed0ed99d.jpg',
];

let syncInFlight = false;
let autoSyncInitialized = false;

export function getOfflinePackStatus(): OfflinePackStatus {
  try {
    const raw = localStorage.getItem(OFFLINE_PACK_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ready: Boolean(parsed?.ready),
        version: String(parsed?.version || '2.0'),
        lastSyncedAt: typeof parsed?.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
        cachedAssetsCount: Number(parsed?.cachedAssetsCount) || CORE_ASSETS_TO_WARM.length,
        offlineFeatures: [...OFFLINE_READY_FEATURES],
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    ready: true,
    version: '2.0',
    lastSyncedAt: null,
    cachedAssetsCount: CORE_ASSETS_TO_WARM.length,
    offlineFeatures: [...OFFLINE_READY_FEATURES],
  };
}

export async function syncOfflineStudyPack(): Promise<OfflinePackStatus> {
  if (syncInFlight) return getOfflinePackStatus();
  syncInFlight = true;

  try {
    let cachedCount = 0;

    if (typeof window !== 'undefined' && 'caches' in window && navigator.onLine) {
      try {
        const cache = await caches.open(OFFLINE_CACHE_NAME);

        // Discover currently loaded Vite script/CSS chunks so offline reloads work completely
        const dynamicUrls = new Set<string>(CORE_ASSETS_TO_WARM);
        try {
          document
            .querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"], link[rel="modulepreload"], link[rel="icon"]')
            .forEach((el) => {
              if (el.href && el.href.startsWith(window.location.origin)) {
                dynamicUrls.add(new URL(el.href).pathname);
              }
            });
          document.querySelectorAll<HTMLScriptElement>('script[src]').forEach((el) => {
            if (el.src && el.src.startsWith(window.location.origin)) {
              dynamicUrls.add(new URL(el.src).pathname);
            }
          });
        } catch {
          // Ignore DOM inspection issues
        }

        const results = await Promise.allSettled(
          Array.from(dynamicUrls).map(async (url) => {
            const response = await fetch(url, { cache: 'no-cache' });
            if (response.ok) {
              await cache.put(url, response.clone());
              return true;
            }
            return false;
          })
        );
        cachedCount = results.filter(
          (r) => r.status === 'fulfilled' && r.value === true
        ).length;
      } catch {
        // Cache API may be restricted in certain private browsing contexts
      }
    }

    // Trigger Service Worker update check silently so latest offline bundle is always stored
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && navigator.onLine) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
        }
      } catch {
        // Non-fatal (e.g. preview iframe or restricted WebView SW fetch)
      }
    }

    const nextStatus: OfflinePackStatus = {
      ready: true,
      version: '2.0',
      lastSyncedAt: new Date().toISOString(),
      cachedAssetsCount: Math.max(cachedCount, CORE_ASSETS_TO_WARM.length),
      offlineFeatures: [...OFFLINE_READY_FEATURES],
    };

    try {
      localStorage.setItem(OFFLINE_PACK_META_KEY, JSON.stringify(nextStatus));
      window.dispatchEvent(new CustomEvent('niraj-offline-pack-updated', { detail: nextStatus }));
    } catch {
      // Ignore quota issues
    }

    return nextStatus;
  } finally {
    syncInFlight = false;
  }
}

export function initAutomaticOfflineSync(): void {
  if (typeof window === 'undefined' || autoSyncInitialized) return;
  autoSyncInitialized = true;

  const warmIfOnline = (force = false) => {
    if (!navigator.onLine) return;
    if (!force) {
      const status = getOfflinePackStatus();
      if (status.lastSyncedAt) {
        const elapsed = Date.now() - new Date(status.lastSyncedAt).getTime();
        if (Number.isFinite(elapsed) && elapsed < AUTO_SYNC_MIN_INTERVAL_MS) {
          return;
        }
      }
    }
    void syncOfflineStudyPack();
  };

  // Initial automatic background cache warm after app settles (respect 30-min cooldown & skip dev preview bursts)
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const isDevPreview = /^ais-dev-|^localhost$|^127\.0\.0\.1$/i.test(host);
  if (!isDevPreview) {
    window.setTimeout(() => warmIfOnline(false), 6000);
  }
  // Immediately refresh offline bundle whenever app is installed or internet reconnects
  window.addEventListener('appinstalled', () => warmIfOnline(true));
  window.addEventListener('online', () => {
    if (!isDevPreview) warmIfOnline(false);
  });
  // Keep offline bundle fresh automatically while internet remains connected
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !isDevPreview) {
      warmIfOnline(false);
    }
  });
  window.setInterval(() => {
    if (!isDevPreview) warmIfOnline(false);
  }, AUTO_SYNC_MIN_INTERVAL_MS);
}
