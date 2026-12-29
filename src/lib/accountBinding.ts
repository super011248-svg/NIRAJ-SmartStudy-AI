import type { User } from 'firebase/auth';
import { signIn } from '../firebase';
import { getOrCreateGuestIdentity } from './guestIdentity';

export const BOUND_GUEST_META_KEY = 'niraj_bound_guest_meta_v1';

export interface BindAccountResult {
  ok: boolean;
  email?: string;
  uid?: string;
  guestId?: string;
  transferredPlan?: 'plus' | 'pro';
  transferredRequestsCount?: number;
  migratedKeys?: string[];
  error?: string;
}

/**
 * Safely copies & merges Guest local study data into the verified Google UID scope
 * without deleting anything unless a higher value already exists on Google.
 */
function migrateGuestLocalDataToUid(guestId: string, uid: string): string[] {
  const migrated: string[] = [];
  if (typeof window === 'undefined') return migrated;

  try {
    // 1. Study XP Vault merge (take max lifetime XP, keep streak, badges, quizzes)
    const guestUsageRaw = localStorage.getItem('niraj_guest_usage_v1');
    const userVaultKey = `niraj_user_xp_vault_v1_${uid}`;
    if (guestUsageRaw) {
      const g = JSON.parse(guestUsageRaw);
      const uRaw = localStorage.getItem(userVaultKey);
      const u = uRaw ? JSON.parse(uRaw) : {};
      const guestXp = Number(g?.studyXp || g?.xp || 0);
      const userXp = Number(u?.studyXp || u?.xp || 0);
      const guestStreak = Number(g?.streak || 0);
      const userStreak = Number(u?.streak || 0);
      if (guestXp > userXp || guestStreak > userStreak || !uRaw) {
        localStorage.setItem(
          userVaultKey,
          JSON.stringify({
            ...u,
            ...g,
            studyXp: Math.max(userXp, guestXp),
            xp: Math.max(userXp, guestXp),
            streak: Math.max(userStreak, guestStreak),
            boundFromGuestId: guestId,
            boundAt: new Date().toISOString(),
          })
        );
        migrated.push('xp_streak');
      }
    }

    // 2. XP History merge
    const guestXpHistKey = `niraj_xp_history_v1_${guestId}`;
    const userXpHistKey = `niraj_xp_history_v1_${uid}`;
    const gHistRaw = localStorage.getItem(guestXpHistKey);
    if (gHistRaw) {
      const gHist = JSON.parse(gHistRaw);
      const uHistRaw = localStorage.getItem(userXpHistKey);
      const uHist = uHistRaw ? JSON.parse(uHistRaw) : [];
      if (Array.isArray(gHist) && gHist.length > 0) {
        const seen = new Set((Array.isArray(uHist) ? uHist : []).map((x: any) => JSON.stringify(x)));
        const merged = [...(Array.isArray(uHist) ? uHist : [])];
        for (const item of gHist) {
          const k = JSON.stringify(item);
          if (!seen.has(k)) {
            seen.add(k);
            merged.push(item);
          }
        }
        localStorage.setItem(userXpHistKey, JSON.stringify(merged.slice(-120)));
        migrated.push('xp_history');
      }
    }

    // 3. Saved plan history merge
    const guestPlanHist = localStorage.getItem('niraj_saved_plan_history_v1_guest');
    const userPlanHistKey = `niraj_saved_plan_history_v1_${uid}`;
    if (guestPlanHist && !localStorage.getItem(userPlanHistKey)) {
      localStorage.setItem(userPlanHistKey, guestPlanHist);
      migrated.push('plan_history');
    }

    // 4. Flashcards store copy if user has fewer custom cards
    const copyIfKey = (fromKey: string, toKey: string, label: string) => {
      const fromVal = localStorage.getItem(fromKey);
      if (!fromVal) return;
      const toVal = localStorage.getItem(toKey);
      if (!toVal) {
        localStorage.setItem(toKey, fromVal);
        migrated.push(label);
      } else if (fromVal.length > toVal.length + 20) {
        try {
          const a = JSON.parse(fromVal);
          const b = JSON.parse(toVal);
          if (Array.isArray(a) && Array.isArray(b)) {
            const seen = new Set(b.map((item: any) => item?.id || item?.topic || JSON.stringify(item)));
            const merged = [...b];
            for (const item of a) {
              const id = item?.id || item?.topic || JSON.stringify(item);
              if (!seen.has(id)) {
                seen.add(id);
                merged.push(item);
              }
            }
            localStorage.setItem(toKey, JSON.stringify(merged));
            migrated.push(label);
          }
        } catch {
          // keep existing user data safely
        }
      }
    };

    copyIfKey(`niraj_weak_topics_v1_${guestId}`, `niraj_weak_topics_v1_${uid}`, 'weak_topics');
    copyIfKey(`niraj_viva_sessions_v1_${guestId}`, `niraj_viva_sessions_v1_${uid}`, 'viva_sessions');
    copyIfKey(`niraj_flashcards_store_v2_${guestId}`, `niraj_flashcards_store_v2_${uid}`, 'flashcards');

    const gGamRaw = localStorage.getItem(`niraj_gamification_v1_${guestId}`);
    if (gGamRaw) {
      const uGamKey = `niraj_gamification_v1_${uid}`;
      const uGamRaw = localStorage.getItem(uGamKey);
      try {
        const gGam = JSON.parse(gGamRaw);
        const uGam = uGamRaw ? JSON.parse(uGamRaw) : {};
        localStorage.setItem(
          uGamKey,
          JSON.stringify({
            ...gGam,
            ...uGam,
            scansCompleted: Math.max(Number(uGam?.scansCompleted) || 0, Number(gGam?.scansCompleted) || 0),
            dailyGoalDaysCompleted: Math.max(
              Number(uGam?.dailyGoalDaysCompleted) || 0,
              Number(gGam?.dailyGoalDaysCompleted) || 0
            ),
            perfectQuizzes: Math.max(Number(uGam?.perfectQuizzes) || 0, Number(gGam?.perfectQuizzes) || 0),
            highAccuracyQuizzes: Math.max(
              Number(uGam?.highAccuracyQuizzes) || 0,
              Number(gGam?.highAccuracyQuizzes) || 0
            ),
            unlockedBadges: { ...(gGam?.unlockedBadges || {}), ...(uGam?.unlockedBadges || {}) },
          })
        );
        migrated.push('gamification_badges');
      } catch {
        if (!uGamRaw) localStorage.setItem(uGamKey, gGamRaw);
      }
    }
  } catch {
    // Non-fatal local migration fallback
  }

  return migrated;
}

/**
 * Converts a Guest account into a verified Google/Gmail account while keeping
 * Study XP, streak, Plus/Pro membership, pending payments, and study progress intact.
 */
export async function bindGuestAccountWithGoogle(existingUser?: User | null): Promise<BindAccountResult> {
  const guest = getOrCreateGuestIdentity();
  try {
    let signedInUser: User | null | undefined = existingUser;
    if (!signedInUser) {
      const cred = await signIn();
      signedInUser = cred?.user;
    }
    if (!signedInUser || !signedInUser.uid || !signedInUser.email) {
      return {
        ok: false,
        error: 'Google sign-in cancel ho gaya. Kripya apna Gmail select karke dobara try karein.',
      };
    }

    const idToken = await signedInUser.getIdToken(true);
    const res = await fetch('/api/account/bind-guest', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        guestId: guest.id,
        displayName: signedInUser.displayName || guest.username,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.error || 'Account bind karne mein dikkat aayi. Kripya dobara try karein.',
      };
    }

    const migratedKeys = migrateGuestLocalDataToUid(guest.id, signedInUser.uid);

    try {
      localStorage.setItem(
        BOUND_GUEST_META_KEY,
        JSON.stringify({
          guestId: guest.id,
          uid: signedInUser.uid,
          email: signedInUser.email,
          transferredPlan: data.binding?.transferredPlan || undefined,
          boundAt: new Date().toISOString(),
        })
      );
    } catch {}

    window.dispatchEvent(new CustomEvent('niraj-subscription-updated'));
    window.dispatchEvent(new CustomEvent('niraj-account-bound', { detail: { guestId: guest.id, uid: signedInUser.uid, email: signedInUser.email } }));

    return {
      ok: true,
      email: signedInUser.email,
      uid: signedInUser.uid,
      guestId: guest.id,
      transferredPlan: data.binding?.transferredPlan,
      transferredRequestsCount: Number(data.binding?.transferredRequestsCount || 0),
      migratedKeys,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Could not link Guest ID to Google account right now.',
    };
  }
}

export async function submitGuestPaymentProof(params: {
  guestId: string;
  userName: string;
  contactEmail?: string;
  planId: 'plus' | 'pro';
  billingCycle: 'weekly' | 'monthly' | 'yearly';
  durationDays: number;
  amountInr: number;
  couponCode?: string;
  utrNumber?: string;
  paymentDate?: string;
  screenshotFile?: File | null;
}): Promise<{ ok: boolean; submissionId: string; request: any }> {
  let screenshotDataUrl = '';
  if (params.screenshotFile) {
    screenshotDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read payment screenshot.'));
      reader.readAsDataURL(params.screenshotFile!);
    });
  }

  const res = await fetch('/api/payments/guest-submit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Guest-Id': params.guestId,
    },
    body: JSON.stringify({
      guestId: params.guestId,
      userName: params.userName,
      contactEmail: params.contactEmail || '',
      planId: params.planId,
      billingCycle: params.billingCycle,
      durationDays: params.durationDays,
      amountInr: params.amountInr,
      couponCode: params.couponCode || '',
      utrNumber: params.utrNumber || '',
      paymentDate: params.paymentDate || '',
      screenshotDataUrl,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Guest payment submission failed. Please try again.');
  }
  return { ok: true, submissionId: data.submissionId, request: data.request };
}

export async function fetchGuestPaymentRequests(guestId: string): Promise<any[]> {
  if (!guestId) return [];
  try {
    const res = await fetch(`/api/payments/guest-requests`, {
      headers: { 'X-Guest-Id': guestId },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.requests) ? data.requests : [];
  } catch {
    return [];
  }
}

export function getBoundGuestMeta(): {
  guestId: string;
  uid: string;
  email: string;
  transferredPlan?: 'plus' | 'pro';
  boundAt: string;
} | null {
  try {
    const raw = localStorage.getItem(BOUND_GUEST_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.guestId && parsed?.uid ? parsed : null;
  } catch {
    return null;
  }
}
