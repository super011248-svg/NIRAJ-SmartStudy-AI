import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, updateProfile, User } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db, rememberGoogleAccount } from '../firebase';
import { compressGuestAvatarFile } from './guestIdentity';

const DISPLAY_NAME_CACHE_PREFIX = 'niraj_google_display_name_v1_';
const PHOTO_URL_CACHE_PREFIX = 'niraj_google_photo_url_v1_';

function readCachedDisplayName(uid: string): string | null {
  try {
    const val = localStorage.getItem(`${DISPLAY_NAME_CACHE_PREFIX}${uid}`);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function writeCachedDisplayName(uid: string, name: string): void {
  try {
    localStorage.setItem(`${DISPLAY_NAME_CACHE_PREFIX}${uid}`, name);
  } catch {
    // Ignore storage quota issues
  }
}

function readCachedPhotoUrl(uid: string): string | null {
  try {
    const val = localStorage.getItem(`${PHOTO_URL_CACHE_PREFIX}${uid}`);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function writeCachedPhotoUrl(uid: string, url: string | null): void {
  try {
    if (!url) {
      localStorage.removeItem(`${PHOTO_URL_CACHE_PREFIX}${uid}`);
    } else {
      localStorage.setItem(`${PHOTO_URL_CACHE_PREFIX}${uid}`, url);
    }
  } catch {
    // Ignore storage quota issues
  }
}

export interface UpdateDisplayNameResult {
  ok: boolean;
  displayName?: string;
  error?: string;
}

export interface UpdateAccountPhotoResult {
  ok: boolean;
  photoURL?: string;
  error?: string;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  /** Latest synced display name for the signed-in Google account (reflects inline edits immediately). */
  displayName: string;
  /** Latest synced profile photo URL for the signed-in Google account (reflects custom uploads immediately). */
  photoURL: string;
  /** True when the signed-in user has set a custom uploaded avatar instead of default Google photo. */
  hasCustomPhoto: boolean;
  /** Increments whenever the signed-in user's profile fields (like displayName or photoURL) are edited. */
  profileRevision: number;
  /** Updates the signed-in Google account's display name in Firebase Auth, Firestore, and local cache. */
  updateAccountDisplayName: (newName: string) => Promise<UpdateDisplayNameResult>;
  /** Uploads & saves a custom profile photo for the signed-in Google account across Auth, Firestore, and Leaderboard. */
  updateAccountPhoto: (file: File) => Promise<UpdateAccountPhotoResult>;
  /** Resets the signed-in Google account's profile photo back to the original Google account photo. */
  resetAccountPhoto: () => Promise<UpdateAccountPhotoResult>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authReady: false,
  displayName: '',
  photoURL: '',
  hasCustomPhoto: false,
  profileRevision: 0,
  updateAccountDisplayName: async () => ({ ok: false, error: 'Not signed in.' }),
  updateAccountPhoto: async () => ({ ok: false, error: 'Not signed in.' }),
  resetAccountPhoto: async () => ({ ok: false, error: 'Not signed in.' }),
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(() => Boolean(auth.currentUser));
  const [displayName, setDisplayName] = useState<string>(() => {
    if (auth.currentUser) {
      return (
        auth.currentUser.displayName ||
        readCachedDisplayName(auth.currentUser.uid) ||
        auth.currentUser.email?.split('@')[0] ||
        'Student'
      ).trim();
    }
    return '';
  });
  const [photoURL, setPhotoURL] = useState<string>(() => {
    if (auth.currentUser) {
      return readCachedPhotoUrl(auth.currentUser.uid) || auth.currentUser.photoURL || '';
    }
    return '';
  });
  const [profileRevision, setProfileRevision] = useState<number>(0);

  useEffect(() => {
    let settled = Boolean(auth.currentUser);
    const offlineFallbackTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setAuthReady(true);
      }
    }, 800);

    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        settled = true;
        window.clearTimeout(offlineFallbackTimer);
        setUser(currentUser);
        if (currentUser) {
          const cachedName = readCachedDisplayName(currentUser.uid);
          const resolvedName = (
            currentUser.displayName ||
            cachedName ||
            currentUser.email?.split('@')[0] ||
            'Student'
          ).trim();
          setDisplayName(resolvedName);
          if (currentUser.displayName && currentUser.displayName.trim()) {
            writeCachedDisplayName(currentUser.uid, currentUser.displayName.trim());
          }

          const cachedPhoto = readCachedPhotoUrl(currentUser.uid);
          const resolvedPhoto = (
            (currentUser.photoURL && currentUser.photoURL.startsWith('/api/profile/user-avatar/')
              ? currentUser.photoURL
              : cachedPhoto && cachedPhoto.startsWith('/api/profile/user-avatar/')
                ? cachedPhoto
                : currentUser.photoURL || cachedPhoto || '')
          ).trim();
          setPhotoURL(resolvedPhoto);
          if (resolvedPhoto) {
            writeCachedPhotoUrl(currentUser.uid, resolvedPhoto);
          }
          if (currentUser.email) {
            rememberGoogleAccount({
              email: currentUser.email,
              displayName: resolvedName,
              photoURL: resolvedPhoto,
            });
          }
        } else {
          setDisplayName('');
          setPhotoURL('');
        }
        setAuthReady(true);
      },
      () => {
        settled = true;
        window.clearTimeout(offlineFallbackTimer);
        setAuthReady(true);
      }
    );
    return () => {
      window.clearTimeout(offlineFallbackTimer);
      unsubscribe();
    };
  }, []);

  const updateAccountDisplayName = useCallback(
    async (rawName: string): Promise<UpdateDisplayNameResult> => {
      const current = auth.currentUser;
      if (!current) {
        return { ok: false, error: 'Please sign in with Google first.' };
      }

      const cleaned = rawName.replace(/\s+/g, ' ').trim();
      if (cleaned.length < 2) {
        return { ok: false, error: 'Name must be at least 2 characters.' };
      }
      if (cleaned.length > 50) {
        return { ok: false, error: 'Name must be 50 characters or fewer.' };
      }

      try {
        await updateProfile(current, { displayName: cleaned });
        writeCachedDisplayName(current.uid, cleaned);
        setDisplayName(cleaned);
        setProfileRevision((v) => v + 1);
        if (current.email) {
          rememberGoogleAccount({
            email: current.email,
            displayName: cleaned,
            photoURL: readCachedPhotoUrl(current.uid) || current.photoURL || '',
          });
        }

        if (current.email) {
          setDoc(
            doc(db, 'users', current.uid),
            {
              uid: current.uid,
              email: current.email,
              displayName: cleaned,
            },
            { merge: true }
          ).catch(() => {
            // Non-fatal if offline or email unverified
          });
        }

        if (typeof fetch !== 'undefined' && navigator.onLine) {
          fetch('/api/leaderboard/xp-sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: current.uid,
              displayName: cleaned,
              email: current.email || undefined,
              photoURL: readCachedPhotoUrl(current.uid) || current.photoURL || undefined,
            }),
          }).catch(() => {});
        }

        return { ok: true, displayName: cleaned };
      } catch (err: any) {
        return {
          ok: false,
          error: err?.message || 'Could not update your name right now. Please try again.',
        };
      }
    },
    []
  );

  const updateAccountPhoto = useCallback(
    async (file: File): Promise<UpdateAccountPhotoResult> => {
      const current = auth.currentUser;
      if (!current) {
        return { ok: false, error: 'Please sign in with Google first.' };
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return { ok: false, error: 'Internet connection is required to upload your profile photo.' };
      }

      try {
        const compressedDataUrl = await compressGuestAvatarFile(file);
        const idToken = await current.getIdToken();
        const res = await fetch('/api/profile/user-avatar', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            dataUrl: compressedDataUrl,
            displayName: current.displayName || readCachedDisplayName(current.uid) || 'Student',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || typeof data?.photoURL !== 'string' || !data.photoURL.trim()) {
          return {
            ok: false,
            error: data?.error || 'Could not upload your profile photo. Please try again.',
          };
        }

        const newPhotoUrl = data.photoURL.trim();

        // 1. Update Firebase Auth profile (best-effort; relative URLs may be rejected by some Auth clients so also cache locally & in Firestore)
        const absoluteUrl =
          typeof window !== 'undefined' && newPhotoUrl.startsWith('/')
            ? `${window.location.origin}${newPhotoUrl}`
            : newPhotoUrl;
        updateProfile(current, { photoURL: absoluteUrl }).catch(() => {});

        writeCachedPhotoUrl(current.uid, newPhotoUrl);
        setPhotoURL(newPhotoUrl);
        setProfileRevision((v) => v + 1);
        if (current.email) {
          rememberGoogleAccount({
            email: current.email,
            displayName: readCachedDisplayName(current.uid) || current.displayName || '',
            photoURL: newPhotoUrl,
          });
        }

        // 2. Sync to Firestore user profile (matches firestore.rules photoURL <= 1000)
        if (current.email) {
          setDoc(
            doc(db, 'users', current.uid),
            {
              uid: current.uid,
              email: current.email,
              photoURL: newPhotoUrl,
            },
            { merge: true }
          ).catch(() => {});
        }

        return { ok: true, photoURL: newPhotoUrl };
      } catch (err: any) {
        return {
          ok: false,
          error: err?.message || 'Could not update your profile photo right now.',
        };
      }
    },
    []
  );

  const resetAccountPhoto = useCallback(async (): Promise<UpdateAccountPhotoResult> => {
    const current = auth.currentUser;
    if (!current) {
      return { ok: false, error: 'Please sign in with Google first.' };
    }
    try {
      const originalGooglePhoto =
        current.providerData.find((p) => p?.photoURL && p.photoURL.startsWith('https://'))
          ?.photoURL || '';
      const idToken = await current.getIdToken();
      await fetch('/api/profile/user-avatar', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ fallbackPhotoURL: originalGooglePhoto }),
      }).catch(() => {});

      updateProfile(current, { photoURL: originalGooglePhoto || null }).catch(() => {});
      writeCachedPhotoUrl(current.uid, originalGooglePhoto || null);
      setPhotoURL(originalGooglePhoto);
      setProfileRevision((v) => v + 1);

      if (current.email && originalGooglePhoto) {
        setDoc(
          doc(db, 'users', current.uid),
          {
            uid: current.uid,
            email: current.email,
            photoURL: originalGooglePhoto,
          },
          { merge: true }
        ).catch(() => {});
      }

      return { ok: true, photoURL: originalGooglePhoto };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Could not reset profile photo right now.',
      };
    }
  }, []);

  const hasCustomPhoto =
    photoURL.startsWith('/api/profile/user-avatar/') || photoURL.includes('/api/profile/user-avatar/');

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        displayName,
        photoURL,
        hasCustomPhoto,
        profileRevision,
        updateAccountDisplayName,
        updateAccountPhoto,
        resetAccountPhoto,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

