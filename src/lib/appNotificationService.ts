import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';

export type AppNotificationCategory =
  | 'announcement'
  | 'update'
  | 'offer'
  | 'exam_alert'
  | 'important';

export type AppNotificationAudience = 'all' | 'google' | 'paid' | 'free';

export interface AppBroadcastNotificationRecord {
  id: string;
  title: string;
  message: string;
  category: AppNotificationCategory;
  targetAudience: AppNotificationAudience;
  linkUrl: string;
  linkLabel: string;
  createdBy: string;
  createdAtMs: number;
}

export const CATEGORY_LABELS: Record<
  AppNotificationCategory,
  { label: string; colorClass: string }
> = {
  announcement: {
    label: 'Announcement',
    colorClass: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
  update: {
    label: 'App Update',
    colorClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  offer: {
    label: 'Special Offer',
    colorClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  exam_alert: {
    label: 'Exam Alert',
    colorClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  important: {
    label: 'Important',
    colorClass: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

export function sanitizeNotificationLink(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    return trimmed.slice(0, 400);
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.slice(0, 400);
  }
  // If admin typed "www.example.com" or "youtube.com/..." add https:// safely
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(trimmed)) {
    return `https://${trimmed}`.slice(0, 400);
  }
  return '';
}

function parseTimestampMs(raw: unknown): number {
  if (raw && typeof (raw as { toDate?: () => Date }).toDate === 'function') {
    return (raw as { toDate: () => Date }).toDate().getTime();
  }
  if (raw && typeof (raw as { seconds?: number }).seconds === 'number') {
    return (raw as { seconds: number }).seconds * 1000;
  }
  if (typeof raw === 'string' && Number.isFinite(Date.parse(raw))) {
    return Date.parse(raw);
  }
  return Date.now();
}

export function subscribeToAppBroadcastNotifications(
  onUpdate: (items: AppBroadcastNotificationRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'appNotifications'),
    where('public', '==', true),
    limit(40)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: AppBroadcastNotificationRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const catRaw = String(d.category || 'announcement');
        const category: AppNotificationCategory =
          catRaw === 'update' ||
          catRaw === 'offer' ||
          catRaw === 'exam_alert' ||
          catRaw === 'important'
            ? catRaw
            : 'announcement';
        const audRaw = String(d.targetAudience || 'all');
        const targetAudience: AppNotificationAudience =
          audRaw === 'google' || audRaw === 'paid' || audRaw === 'free' ? audRaw : 'all';

        return {
          id: docSnap.id,
          title: String(d.title || 'NIRAJ SmartStudy AI'),
          message: String(d.message || ''),
          category,
          targetAudience,
          linkUrl: typeof d.linkUrl === 'string' ? d.linkUrl : '',
          linkLabel: typeof d.linkLabel === 'string' ? d.linkLabel : '',
          createdBy: typeof d.createdBy === 'string' ? d.createdBy : 'Admin',
          createdAtMs: parseTimestampMs(d.createdAt),
        };
      });

      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function publishAppBroadcastNotificationAdmin(input: {
  title: string;
  message: string;
  category: AppNotificationCategory;
  targetAudience: AppNotificationAudience;
  linkUrl?: string;
  linkLabel?: string;
  adminEmail: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const title = input.title.trim().slice(0, 120);
  const message = input.message.trim().slice(0, 800);
  if (!title) return { ok: false, error: 'Please enter a notification title.' };
  if (!message) return { ok: false, error: 'Please enter a notification message.' };

  const rawLink = (input.linkUrl || '').trim();
  const safeLink = rawLink ? sanitizeNotificationLink(rawLink) : '';
  if (rawLink && !safeLink) {
    return {
      ok: false,
      error: 'Link URL must start with https://, http://, or an app route like /plans',
    };
  }

  const linkLabel = (input.linkLabel || '').trim().slice(0, 48);
  const docId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  try {
    const payload: Record<string, unknown> = {
      title,
      message,
      category: input.category,
      targetAudience: input.targetAudience,
      createdBy: (input.adminEmail || 'Admin').trim().slice(0, 200),
      public: true,
      createdAt: serverTimestamp(),
    };
    if (safeLink) {
      payload.linkUrl = safeLink;
      if (linkLabel) payload.linkLabel = linkLabel;
    }

    await setDoc(doc(db, 'appNotifications', docId), payload);
    return { ok: true, id: docId };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Could not publish notification. Ensure your Admin Google account is signed in.',
    };
  }
}

export async function deleteAppBroadcastNotificationAdmin(
  notifId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await deleteDoc(doc(db, 'appNotifications', notifId));
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Could not delete notification.' };
  }
}
