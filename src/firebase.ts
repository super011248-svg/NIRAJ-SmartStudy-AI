import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
let firestoreDb: Firestore;
try {
  firestoreDb = initializeFirestore(
    app,
    {
      experimentalAutoDetectLongPolling: true,
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  try {
    firestoreDb = initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}
export const db = firestoreDb;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export interface RecentGoogleAccount {
  email: string;
  displayName: string;
  photoURL: string;
  lastUsedAt: number;
}

const RECENT_GOOGLE_ACCOUNTS_KEY = 'niraj_recent_google_accounts_v1';

export function getRecentGoogleAccounts(): RecentGoogleAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_GOOGLE_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentGoogleAccount =>
          Boolean(item && typeof item.email === 'string' && item.email.includes('@'))
      )
      .sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0))
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function rememberGoogleAccount(account: {
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
}): void {
  if (typeof window === 'undefined') return;
  const email = (account.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) return;
  try {
    const existing = getRecentGoogleAccounts().filter(
      (item) => item.email.toLowerCase() !== email
    );
    const updated: RecentGoogleAccount[] = [
      {
        email,
        displayName: (account.displayName || email.split('@')[0] || 'Student').trim(),
        photoURL: (account.photoURL || '').trim(),
        lastUsedAt: Date.now(),
      },
      ...existing,
    ].slice(0, 8);
    localStorage.setItem(RECENT_GOOGLE_ACCOUNTS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export function removeRecentGoogleAccount(emailToRemove: string): RecentGoogleAccount[] {
  if (typeof window === 'undefined') return [];
  const normalized = emailToRemove.trim().toLowerCase();
  const filtered = getRecentGoogleAccounts().filter(
    (item) => item.email.toLowerCase() !== normalized
  );
  try {
    localStorage.setItem(RECENT_GOOGLE_ACCOUNTS_KEY, JSON.stringify(filtered));
  } catch {
    // Ignore storage errors
  }
  return filtered;
}

/**
 * Detects whether the app is running inside an embedded Android WebView / wrapped APK
 * (whose cookie storage is isolated from Google Chrome and Android AccountManager).
 */
export function isEmbeddedAndroidWebView(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  if (!isAndroid) return false;
  // Standard Android WebView markers
  if (/;\s*wv\)/i.test(ua) || /\bVersion\/\d+\.\d+\s+Chrome\//i.test(ua)) {
    return true;
  }
  // Custom APK wrappers sometimes expose bridge objects or run standalone without Chrome's navigator.userAgentData brands
  const win = window as unknown as Record<string, unknown>;
  if (
    Boolean(win.Android) ||
    Boolean(win.ReactNativeWebView) ||
    Boolean(win.median) ||
    Boolean(win.gonative) ||
    Boolean(win.Capacitor)
  ) {
    return true;
  }
  return false;
}

export function isStandaloneAppMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
    isEmbeddedAndroidWebView()
  );
}

export const signIn = (options?: { loginHint?: string }) => {
  const provider = new GoogleAuthProvider();
  const params: Record<string, string> = {
    prompt: 'select_account',
  };
  if (options?.loginHint && options.loginHint.trim().includes('@')) {
    params.login_hint = options.loginHint.trim();
  }
  provider.setCustomParameters(params);
  return signInWithPopup(auth, provider);
};
export const logOut = () => signOut(auth);

// Blueprint-synchronized volumetric limits
export const SCHEMA_LIMITS = {
  TITLE_MAX: 200,
  CONTENT_MAX: 50000,
  SUMMARY_MAX: 20000,
  IMAGE_URL_MAX: 800000,
  SUBJECT_MAX: 100,
  QUIZ_SUBJECT_MAX: 120,
  CLASS_MAX: 64,
  TIME_MAX: 64,
  PROMPT_MAX: 1000,
  TAGS_MAX_COUNT: 10,
  TAG_MAX_LEN: 50,
} as const;

export function clampString(value: string, maxLength: number): string {
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

export function sanitizeTags(tags: string[]): string[] {
  return tags
    .filter((tag) => typeof tag === 'string' && tag.trim().length > 0)
    .slice(0, SCHEMA_LIMITS.TAGS_MAX_COUNT)
    .map((tag) => clampString(tag.trim(), SCHEMA_LIMITS.TAG_MAX_LEN));
}

// Validate connection to Firestore on startup (resilient to offline mode & long-polling negotiation)
async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (!msg.includes('the client is offline')) {
        // Reaching Firestore (even with permission-denied) proves connectivity is healthy
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      if (attempt === 0) {
        // Give experimentalAutoDetectLongPolling a moment to switch transports on mobile/proxy networks
        await new Promise((resolve) => setTimeout(resolve, 1800));
        continue;
      }
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

// Structured Firestore error handling
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
