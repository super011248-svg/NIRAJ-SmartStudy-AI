import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getOrCreateGuestIdentity } from './guestIdentity';
import { toMillis } from './studyUtils';
import { isVolatileStudyContent } from './volatilityGuard';

export type AiMemorySource = 'ask_ai' | 'live_ai';

export interface AiChatMemoryEntry {
  id: string;
  userId: string;
  source: AiMemorySource;
  dateKey: string; // YYYY-MM-DD (local calendar day)
  userText: string;
  aiText: string;
  language?: string;
  createdAtMs: number;
}

const MAX_LOCAL_ENTRIES = 80;
const FIRESTORE_FETCH_LIMIT = 60;

/**
 * Corrects any legacy/stale saved AI chat reply that accidentally stored the wrong
 * surname ("प्रजापति" / "Prajapati") for founder Niraj Kumar Kannaujiya's father.
 */
export function sanitizeCreatorFactText(text: string): string {
  if (!text) return text;
  return text
    .replace(/श्री\s*महावीर\s*प्रसाद\s*प्रजापति/g, 'श्री महावीर प्रसाद कन्नौजिया')
    .replace(/महावीर\s*प्रसाद\s*प्रजापति/g, 'श्री महावीर प्रसाद कन्नौजिया')
    .replace(/\bShri\s+Mahav(?:i|ee)r\s+Prasad\s+Prajapati\b/gi, 'Shri Mahavir Prasad Kannaujiya')
    .replace(/\bMahav(?:i|ee)r\s+Prasad\s+Prajapati\b/gi, 'Shri Mahavir Prasad Kannaujiya');
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

export function formatRelativeDayLabel(dateKey: string): string {
  const todayKey = getLocalDateKey();
  const yesterdayKey = getYesterdayDateKey();

  const [y, m, d] = dateKey.split('-').map((n) => parseInt(n, 10));
  const parsed = y && m && d ? new Date(y, m - 1, d) : null;
  const niceDate = parsed
    ? parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : dateKey;

  if (dateKey === todayKey) return `Today (${niceDate})`;
  if (dateKey === yesterdayKey) return `Yesterday / कल (${niceDate})`;

  if (parsed) {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const diffDays = Math.round((todayStart.getTime() - parsed.getTime()) / 86_400_000);
    if (diffDays > 1 && diffDays <= 14) {
      return `${diffDays} days ago (${niceDate})`;
    }
  }
  return niceDate;
}

function getOwnerId(user: User | null | undefined): string {
  return user?.uid || getOrCreateGuestIdentity().id;
}

function getLocalStorageKey(ownerId: string): string {
  return `niraj_ai_long_memory_v1_${ownerId}`;
}

function notifyMemoryUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('niraj-memory-updated'));
  }
}

export function getLocalAiChatMemories(user: User | null | undefined): AiChatMemoryEntry[] {
  try {
    const raw = localStorage.getItem(getLocalStorageKey(getOwnerId(user)));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let changed = false;
    const cleaned = parsed
      .filter(
        (item) =>
          item &&
          typeof item.userText === 'string' &&
          typeof item.aiText === 'string' &&
          typeof item.dateKey === 'string'
      )
      .map((item) => {
        const fixedAi = sanitizeCreatorFactText(item.aiText);
        if (fixedAi !== item.aiText) changed = true;
        return fixedAi !== item.aiText ? { ...item, aiText: fixedAi } : item;
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
      .slice(0, MAX_LOCAL_ENTRIES);
    if (changed) {
      try {
        localStorage.setItem(getLocalStorageKey(getOwnerId(user)), JSON.stringify(cleaned));
      } catch {
        // Ignore storage write issues
      }
    }
    return cleaned;
  } catch {
    return [];
  }
}

function saveLocalAiChatMemories(ownerId: string, entries: AiChatMemoryEntry[]): void {
  try {
    const trimmed = [...entries]
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
      .slice(0, MAX_LOCAL_ENTRIES);
    localStorage.setItem(getLocalStorageKey(ownerId), JSON.stringify(trimmed));
    notifyMemoryUpdated();
  } catch {
    // ignore quota errors
  }
}

export async function loadAiChatMemories(user: User | null | undefined): Promise<AiChatMemoryEntry[]> {
  const ownerId = getOwnerId(user);
  const local = getLocalAiChatMemories(user);

  if (!user?.uid) {
    return local;
  }

  try {
    const q = query(
      collection(db, 'aiChatMemories'),
      where('userId', '==', user.uid),
      limit(FIRESTORE_FETCH_LIMIT)
    );
    const snap = await getDocs(q);
    const remote: AiChatMemoryEntry[] = snap.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, any>;
      return {
        id: docSnap.id,
        userId: String(data.userId || user.uid),
        source: data.source === 'live_ai' ? 'live_ai' : 'ask_ai',
        dateKey: typeof data.dateKey === 'string' ? data.dateKey : getLocalDateKey(),
        userText: String(data.userText || ''),
        aiText: sanitizeCreatorFactText(String(data.aiText || '')),
        language: typeof data.language === 'string' ? data.language : undefined,
        createdAtMs: toMillis(data.createdAt) || Date.now(),
      };
    });

    // Merge remote + any unsynced local-only items
    const remoteIds = new Set(remote.map((r) => r.id));
    const merged = [
      ...remote,
      ...local.filter((item) => item.id.startsWith('local_') && !remoteIds.has(item.id)),
    ]
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(0, MAX_LOCAL_ENTRIES);

    saveLocalAiChatMemories(ownerId, merged);
    return merged;
  } catch (err) {
    console.warn('AI memory cloud sync unavailable, using local cache:', (err as { message?: string })?.message || err);
    return local;
  }
}

export async function saveAiChatMemoryExchange(params: {
  user: User | null | undefined;
  source: AiMemorySource;
  userText: string;
  aiText: string;
  language?: string;
  volatile?: boolean;
}): Promise<AiChatMemoryEntry | null> {
  if (
    isVolatileStudyContent({
      volatile: params.volatile,
      text: `${params.userText} ${params.aiText}`,
    })
  ) {
    return null;
  }
  const cleanUser = params.userText.trim().slice(0, 1900);
  const cleanAi = sanitizeCreatorFactText(params.aiText.trim()).slice(0, 3800);
  if (!cleanUser || !cleanAi) return null;

  const ownerId = getOwnerId(params.user);
  const dateKey = getLocalDateKey();
  const safeLang = (params.language || '').trim().slice(0, 48) || undefined;
  const nowMs = Date.now();
  const localId = `local_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;

  const entry: AiChatMemoryEntry = {
    id: localId,
    userId: ownerId,
    source: params.source,
    dateKey,
    userText: cleanUser,
    aiText: cleanAi,
    language: safeLang,
    createdAtMs: nowMs,
  };

  // Save immediately to localStorage so memory works offline and instantaneously on next turn
  const existing = getLocalAiChatMemories(params.user);
  saveLocalAiChatMemories(ownerId, [entry, ...existing]);

  if (params.user?.uid) {
    try {
      const payload: Record<string, unknown> = {
        userId: params.user.uid,
        source: params.source,
        dateKey,
        userText: cleanUser,
        aiText: cleanAi,
        createdAt: serverTimestamp(),
      };
      if (safeLang) {
        payload.language = safeLang;
      }
      const docRef = await addDoc(collection(db, 'aiChatMemories'), payload);
      const syncedEntry: AiChatMemoryEntry = { ...entry, id: docRef.id };
      const updated = getLocalAiChatMemories(params.user).map((item) =>
        item.id === localId ? syncedEntry : item
      );
      saveLocalAiChatMemories(ownerId, updated);
      return syncedEntry;
    } catch (err) {
      // Keep local entry even if cloud write fails temporarily
      console.warn('Cloud AI memory sync skipped:', (err as { message?: string })?.message || err);
    }
  }

  return entry;
}

export async function deleteAiChatMemoryEntry(
  user: User | null | undefined,
  entryId: string
): Promise<void> {
  const ownerId = getOwnerId(user);
  const next = getLocalAiChatMemories(user).filter((item) => item.id !== entryId);
  saveLocalAiChatMemories(ownerId, next);

  if (user?.uid && !entryId.startsWith('local_')) {
    try {
      await deleteDoc(doc(db, 'aiChatMemories', entryId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `aiChatMemories/${entryId}`);
    }
  }
}

export async function clearAllAiChatMemories(user: User | null | undefined): Promise<void> {
  const ownerId = getOwnerId(user);
  const current = getLocalAiChatMemories(user);
  saveLocalAiChatMemories(ownerId, []);

  if (user?.uid) {
    const cloudIds = current.filter((item) => !item.id.startsWith('local_')).map((i) => i.id);
    if (cloudIds.length > 0) {
      await Promise.all(
        cloudIds.map((id) =>
          deleteDoc(doc(db, 'aiChatMemories', id)).catch(() => {
            // ignore individual delete errors
          })
        )
      );
    }
  }
}

function extractKeywords(text: string): string[] {
  const stopWords = new Set([
    'what', 'when', 'where', 'which', 'about', 'that', 'this', 'with', 'from', 'have', 'were',
    'kya', 'tha', 'thi', 'the', 'humne', 'maine', 'mene', 'baat', 'kiya', 'ki', 'ka', 'ke',
    'hai', 'hain', 'nahi', 'nahin', 'yaad', 'yad', 'kal', 'aaj', 'tum', 'aap', 'mera', 'meri',
    'batao', 'bata', 'please', 'tell', 'remember', 'earlier', 'yesterday', 'today', 'last',
  ]);
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w))
    .slice(0, 10);
}

/**
 * Builds a compact, human-like long-term memory digest from past ASK AI & Live AI conversations.
 * Automatically surfaces yesterday's/earlier days' chats and keyword-matched past discussions
 * so NIRAJ AI remembers past conversations even after the app was closed and reopened.
 */
export function buildLongTermMemoryContext(
  entries: AiChatMemoryEntry[],
  currentQuery: string,
  maxChars = 3000
): string {
  if (!entries || entries.length === 0) return '';

  const sorted = [...entries].sort((a, b) => b.createdAtMs - a.createdAtMs);
  const todayKey = getLocalDateKey();
  const yesterdayKey = getYesterdayDateKey();
  const lowerQuery = (currentQuery || '').toLowerCase();

  const asksAboutPastOrYesterday =
    /(yesterday|kal\b|कल|pichli\s*baar|पिछली\s*बार|pehle|पहले|purana|पुरानी|purani|remember|yaad|yad|याद|last\s*(time|day|chat|session)|kya\s*baat|क्या\s*बात|mera\s*naam|मेरा\s*नाम|who\s*am\s*i|my\s*name|my\s*class)/i.test(
      lowerQuery
    );

  const keywords = extractKeywords(currentQuery || '');
  const picked: AiChatMemoryEntry[] = [];
  const pickedIds = new Set<string>();

  const addEntry = (e: AiChatMemoryEntry) => {
    if (!pickedIds.has(e.id)) {
      pickedIds.add(e.id);
      picked.push(e);
    }
  };

  // 1. If user asks about yesterday / past talks, prioritize yesterday & previous-day turns
  if (asksAboutPastOrYesterday) {
    sorted.filter((e) => e.dateKey === yesterdayKey).slice(0, 8).forEach(addEntry);
    sorted.filter((e) => e.dateKey !== todayKey && e.dateKey !== yesterdayKey).slice(0, 6).forEach(addEntry);
  }

  // 2. Keyword-matched older memories across the entire saved history
  if (keywords.length > 0) {
    const scored = sorted
      .map((e) => {
        const hay = `${e.userText} ${e.aiText}`.toLowerCase();
        let score = 0;
        for (const kw of keywords) {
          if (hay.includes(kw)) score += 1;
        }
        return { entry: e, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || b.entry.createdAtMs - a.entry.createdAtMs);

    scored.slice(0, 7).forEach((s) => addEntry(s.entry));
  }

  // 3. Always include most recent saved exchanges (from both ASK AI & Live AI)
  sorted.slice(0, 12).forEach(addEntry);

  // Order chronologically (oldest -> newest) so the AI reads conversation progression naturally
  const ordered = picked.sort((a, b) => a.createdAtMs - b.createdAtMs);

  const lines: string[] = [
    `[Today: ${todayKey} | Yesterday / कल: ${yesterdayKey}]`,
  ];
  let totalLen = lines[0].length;

  for (const item of ordered) {
    const dayTag = formatRelativeDayLabel(item.dateKey);
    const modeTag = item.source === 'live_ai' ? 'Live AI' : 'ASK AI';
    const uSnippet = item.userText.replace(/\s+/g, ' ').slice(0, 180);
    const aSnippet = item.aiText.replace(/\s+/g, ' ').slice(0, 220);
    const line = `- [${dayTag} · ${modeTag}] Student: "${uSnippet}" -> NIRAJ AI: "${aSnippet}"`;
    if (totalLen + line.length + 1 > maxChars) break;
    lines.push(line);
    totalLen += line.length + 1;
  }

  return lines.length > 1 ? lines.join('\n') : '';
}
