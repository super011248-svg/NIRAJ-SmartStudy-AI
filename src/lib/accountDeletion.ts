import {
  deleteUser,
  reauthenticateWithPopup,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, logOut, removeRecentGoogleAccount } from '../firebase';

export interface AccountDeletionOutcome {
  ok: boolean;
  requiresRecentLogin?: boolean;
  deletedCollections: Record<string, number>;
  serverTicketId?: string;
  error?: string;
}

const OWNER_DELETABLE_COLLECTIONS = [
  'studyNotes',
  'quizResults',
  'studyTasks',
  'savedImages',
  'aiMemories',
] as const;

async function deleteOwnedCollectionDocs(collectionName: string, uid: string): Promise<number> {
  let deletedCount = 0;
  try {
    const q = query(collection(db, collectionName), where('userId', '==', uid));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      try {
        await deleteDoc(doc(db, collectionName, d.id));
        deletedCount += 1;
      } catch {
        // Skip individual doc if blocked or already removed
      }
    }
  } catch {
    // Non-fatal: continue deleting remaining user data
  }
  return deletedCount;
}

function clearLocalUserData(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k.startsWith('niraj_') ||
        k.includes('study') ||
        k.includes('quiz') ||
        k.includes('note') ||
        k.includes('guest') ||
        k.includes('voice') ||
        k.includes('memory') ||
        k.includes('timetable') ||
        k.includes('pomodoro') ||
        k.includes('exam_mode')
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
    sessionStorage.clear();
  } catch {
    // Ignore storage errors
  }
}

/**
 * Deletes a signed-in Google/Firebase user's personal Firestore records, server-side
 * profile/avatar files, local device cache, and Firebase Authentication account.
 * Automatically triggers Google re-authentication if Firebase requests a fresh login.
 */
export async function deleteSignedInAccount(reason?: string): Promise<AccountDeletionOutcome> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      ok: false,
      deletedCollections: {},
      error: 'No signed-in Google account found.',
    };
  }

  const uid = currentUser.uid;
  const email = currentUser.email || '';
  const deletedCollections: Record<string, number> = {};
  let serverTicketId: string | undefined;

  // 1. Delete user's Firebase Auth token-authenticated server profile & avatar image
  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/account/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ reason: (reason || '').slice(0, 400) }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (typeof data?.ticketId === 'string') {
        serverTicketId = data.ticketId;
      }
    }
  } catch {
    // Continue with Firestore & Auth deletion even if network hiccups
  }

  // 2. Delete all owner-deletable personal Firestore collections
  for (const colName of OWNER_DELETABLE_COLLECTIONS) {
    deletedCollections[colName] = await deleteOwnedCollectionDocs(colName, uid);
  }

  // Also attempt deleting personal voice preferences doc (if exists)
  try {
    await deleteDoc(doc(db, 'userVoicePreferences', uid));
    deletedCollections.userVoicePreferences = 1;
  } catch {
    // Ignore if absent
  }

  // 3. Delete Firebase Authentication account (re-authenticate smoothly if required)
  try {
    await deleteUser(currentUser);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/requires-recent-login') {
      try {
        await reauthenticateWithPopup(currentUser, googleProvider);
        await deleteUser(currentUser);
      } catch (reauthErr: unknown) {
        const reCode = (reauthErr as { code?: string })?.code || '';
        return {
          ok: false,
          requiresRecentLogin: reCode === 'auth/popup-closed-by-user' || reCode === 'auth/cancelled-popup-request' || true,
          deletedCollections,
          serverTicketId,
          error:
            reCode === 'auth/popup-closed-by-user'
              ? 'Re-verification popup was closed. Please try again and confirm your Google account to finish deleting.'
              : 'Please sign in again with Google to confirm permanent account deletion.',
        };
      }
    } else {
      return {
        ok: false,
        deletedCollections,
        serverTicketId,
        error: err instanceof Error ? err.message : 'Unable to delete authentication account right now.',
      };
    }
  }

  // 4. Clean local account traces & sign out
  if (email) {
    removeRecentGoogleAccount(email);
  }
  clearLocalUserData();
  try {
    await logOut();
  } catch {
    // Account is already deleted
  }

  return {
    ok: true,
    deletedCollections,
    serverTicketId,
  };
}

/**
 * Deletes all local Guest profile, notes, quiz history, and session data on this device.
 */
export function deleteGuestLocalData(): void {
  clearLocalUserData();
}

/**
 * Submits a public web account deletion request (required by Google Play Store policy
 * for users who uninstalled the app or are currently signed out).
 */
export async function submitPublicDeletionRequest(params: {
  email: string;
  reason?: string;
}): Promise<{ ok: boolean; ticketId?: string; error?: string }> {
  const email = params.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  try {
    const res = await fetch('/api/account/deletion-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        reason: (params.reason || '').trim().slice(0, 400),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Could not submit deletion request.' };
    }
    return { ok: true, ticketId: data?.ticketId };
  } catch {
    return { ok: false, error: 'Network error. Please try again.' };
  }
}

/**
 * Submits a child/student safety or AI content report.
 */
export async function submitSafetyReport(params: {
  category: string;
  description: string;
  contactEmail?: string;
}): Promise<{ ok: boolean; ticketId?: string; error?: string }> {
  const description = params.description.trim();
  if (description.length < 6) {
    return { ok: false, error: 'Please describe the issue in at least a few words.' };
  }
  try {
    const res = await fetch('/api/safety/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: params.category.slice(0, 60),
        description: description.slice(0, 1200),
        contactEmail: (params.contactEmail || '').trim().slice(0, 180),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Could not submit report.' };
    }
    return { ok: true, ticketId: data?.ticketId };
  } catch {
    return { ok: false, error: 'Network error. Please try again.' };
  }
}
