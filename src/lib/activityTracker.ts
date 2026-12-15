import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db, clampString } from '../firebase';
import { getOrCreateGuestIdentity } from './guestIdentity';
import { getTodayDateKey } from './levelLimits';

export type ActivityCategory =
  | 'doubt_chat'
  | 'voice_talk'
  | 'voice_explain'
  | 'search'
  | 'scan'
  | 'translate'
  | 'summarize'
  | 'quiz'
  | 'note'
  | 'study_diagram';

export const DEFAULT_BLOCKED_MESSAGE_HI =
  'आपको एडमिन द्वारा किसी कारणवश ब्लॉक किया गया है। इसके लिए हम क्षमा चाहते हैं।';

let clientAccountBlocked = false;
let clientBlockedReason = '';

export function setClientAccountBlocked(blocked: boolean, reason = ''): void {
  clientAccountBlocked = Boolean(blocked);
  clientBlockedReason = blocked ? (reason || '').trim() : '';
}

export function isClientAccountBlocked(): boolean {
  return clientAccountBlocked;
}

export function getClientBlockMessage(): string {
  return clientBlockedReason || DEFAULT_BLOCKED_MESSAGE_HI;
}

export interface UsageTimeSummary {
  dailyTimeDate: string;
  dailyTimeSec: number;
  weeklyTimeSec: number;
  monthlyTimeSec: number;
}

const TIME_STORAGE_PREFIX = 'niraj_usage_time_v1_';

function dateKeyOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function readDailyTimeMap(accountKey: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(`${TIME_STORAGE_PREFIX}${accountKey}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        out[k] = Math.min(86400, Math.floor(v));
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeDailyTimeMap(accountKey: string, map: Record<string, number>): void {
  // Prune entries older than 31 days
  const keepKeys = new Set<string>();
  for (let i = 0; i < 31; i++) {
    keepKeys.add(dateKeyOffset(i));
  }
  const pruned: Record<string, number> = {};
  for (const [k, v] of Object.entries(map)) {
    if (keepKeys.has(k) && v > 0) {
      pruned[k] = Math.min(86400, Math.floor(v));
    }
  }
  try {
    localStorage.setItem(`${TIME_STORAGE_PREFIX}${accountKey}`, JSON.stringify(pruned));
  } catch {
    // Ignore storage quota issues
  }
}

export function getUsageTimeSummary(accountKey: string): UsageTimeSummary {
  const today = getTodayDateKey();
  const map = readDailyTimeMap(accountKey);
  const dailyTimeSec = Math.min(86400, map[today] || 0);

  let weeklyTimeSec = 0;
  for (let i = 0; i < 7; i++) {
    weeklyTimeSec += map[dateKeyOffset(i)] || 0;
  }

  let monthlyTimeSec = 0;
  for (let i = 0; i < 30; i++) {
    monthlyTimeSec += map[dateKeyOffset(i)] || 0;
  }

  return {
    dailyTimeDate: today,
    dailyTimeSec: Math.min(86400, weeklyTimeSec >= dailyTimeSec ? dailyTimeSec : dailyTimeSec),
    weeklyTimeSec: Math.min(604800, weeklyTimeSec),
    monthlyTimeSec: Math.min(2678400, monthlyTimeSec),
  };
}

export function recordActiveSeconds(accountKey: string, deltaSec: number): UsageTimeSummary {
  if (!accountKey || !Number.isFinite(deltaSec) || deltaSec <= 0) {
    return getUsageTimeSummary(accountKey);
  }
  const today = getTodayDateKey();
  const map = readDailyTimeMap(accountKey);
  map[today] = Math.min(86400, (map[today] || 0) + Math.floor(deltaSec));
  writeDailyTimeMap(accountKey, map);
  return getUsageTimeSummary(accountKey);
}

export function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (safe < 60) return `${safe}s`;
  const totalMinutes = Math.floor(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export interface LogActivityInput {
  category: ActivityCategory;
  title: string;
  prompt?: string;
  response?: string;
  meta?: string;
}

export async function logUserActivity(input: LogActivityInput): Promise<void> {
  try {
    const fbUser = auth.currentUser;
    const isGoogle = Boolean(fbUser?.uid && fbUser.emailVerified);
    const guest = !isGoogle ? getOrCreateGuestIdentity() : null;

    const userId = isGoogle ? fbUser!.uid : guest!.id;
    const accountType: 'google' | 'guest' = isGoogle ? 'google' : 'guest';
    const userName = clampString(
      isGoogle ? fbUser!.displayName || fbUser!.email || 'Student' : guest!.username,
      100
    );

    const safeTitle = clampString((input.title || input.category).trim() || input.category, 200);
    const payload: Record<string, unknown> = {
      userId,
      accountType,
      userName,
      category: input.category,
      title: safeTitle,
      createdAt: serverTimestamp(),
    };

    if (typeof input.prompt === 'string' && input.prompt.trim().length > 0) {
      payload.prompt = clampString(input.prompt.trim(), 4000);
    }
    if (typeof input.response === 'string' && input.response.trim().length > 0) {
      payload.response = clampString(input.response.trim(), 8000);
    }
    if (typeof input.meta === 'string' && input.meta.trim().length > 0) {
      payload.meta = clampString(input.meta.trim(), 300);
    }

    await addDoc(collection(db, 'userActivity'), payload);
  } catch {
    // Non-blocking telemetry — never interrupt study tools
  }
}
