import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db, clampString } from '../firebase';
import { getOrCreateGuestIdentity } from './guestIdentity';

export interface AppRatingRecord {
  id: string;
  userId: string;
  accountType: 'google' | 'guest';
  userName: string;
  userEmail?: string | null;
  rating: number;
  review: string;
  createdAtMs: number;
}

export interface RatingsStats {
  total: number;
  average: number;
  averagePercent: number;
  breakdown: { star: number; count: number; percent: number }[];
}

export const RATING_LABELS: Record<number, string> = {
  1: 'सुधार की ज़रूरत है (Needs Improvement)',
  2: 'ठीक-ठाक (Fair)',
  3: 'अच्छा है (Good)',
  4: 'बहुत बढ़िया (Very Good)',
  5: 'शानदार! बहुत पसंद आया (Excellent)',
};

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const LAST_RATING_STORAGE_KEY = 'niraj_last_app_rating_v1';

export function getLastLocalRating(): { rating: number; review: string; savedAt: number } | null {
  try {
    const raw = localStorage.getItem(LAST_RATING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.rating === 'number' &&
      parsed.rating >= 1 &&
      parsed.rating <= 5
    ) {
      return {
        rating: Math.round(parsed.rating),
        review: typeof parsed.review === 'string' ? parsed.review : '',
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function submitAppRating(input: {
  rating: number;
  review: string;
}): Promise<{ id: string }> {
  const safeRating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 0)));
  if (safeRating < 1 || safeRating > 5) {
    throw new Error('कृपया 1 से 5 स्टार चुनें।');
  }

  const fbUser = auth.currentUser;
  const isGoogle = Boolean(fbUser?.uid && fbUser.emailVerified);
  const guest = !isGoogle ? getOrCreateGuestIdentity() : null;

  const userId = isGoogle ? fbUser!.uid : guest!.id;
  const accountType: 'google' | 'guest' = isGoogle ? 'google' : 'guest';
  const userName = clampString(
    (isGoogle ? fbUser!.displayName || fbUser!.email || 'Student' : guest!.username).trim() ||
      'Student',
    100
  );
  const safeReview = clampString((input.review || '').trim(), 2000);

  const payload: Record<string, unknown> = {
    userId,
    accountType,
    userName,
    rating: safeRating,
    createdAt: serverTimestamp(),
  };

  if (isGoogle && fbUser?.email && EMAIL_REGEX.test(fbUser.email)) {
    payload.userEmail = fbUser.email;
  }
  if (safeReview.length > 0) {
    payload.review = safeReview;
  }

  const ref = await addDoc(collection(db, 'appRatings'), payload);

  try {
    localStorage.setItem(
      LAST_RATING_STORAGE_KEY,
      JSON.stringify({
        rating: safeRating,
        review: safeReview,
        savedAt: Date.now(),
      })
    );
  } catch {
    // Non-fatal
  }

  return { id: ref.id };
}

export function computeRatingsStats(ratings: AppRatingRecord[]): RatingsStats {
  const total = ratings.length;
  const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;

  for (const r of ratings) {
    const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
    counts[star] = (counts[star] || 0) + 1;
    sum += star;
  }

  const avgRaw = total > 0 ? sum / total : 0;
  const average = total > 0 ? Number(avgRaw.toFixed(1)) : 0;
  const averagePercent = total > 0 ? Math.round((avgRaw / 5) * 100) : 0;

  const breakdown = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: counts[star] || 0,
    percent: total > 0 ? Math.round(((counts[star] || 0) / total) * 100) : 0,
  }));

  return { total, average, averagePercent, breakdown };
}
