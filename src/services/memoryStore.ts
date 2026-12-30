export interface MemoryTurn {
  id?: number;
  userId?: string;
  role: 'user' | 'assistant';
  text: string;
  subject?: string;
  timestamp: number;
}

export interface UserCommunicationPrefs {
  userId: string;
  preferredLanguage: 'auto' | 'hindi' | 'english' | 'hinglish' | 'bhojpuri';
  responseStyle: 'short' | 'balanced' | 'detailed' | 'step-by-step';
  classLevel?: string;
  allowPersonalMemory: boolean;
  updatedAt: number;
}

export const NIRAJ_IDB_NAME = 'niraj_smartstudy_db';
export const NIRAJ_IDB_VERSION = 2;

const MEMORY_STORE = 'conversational_memory';
const TELEMETRY_STORE = 'telemetry_logs';
const PREFS_STORE = 'personal_preferences';
const FEEDBACK_STORE = 'approved_feedback';
const MAX_SLIDING_TURNS = 6;
const MAX_USER_TURNS = 120;

const SENSITIVE_PATTERN = /\b(password|passcode|otp|pin\s*code|cvv|card\s*number|api\s*key|secret\s*key|aadhaar|pan\s*number)\b/i;

export function ensureNirajIdbStores(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains(MEMORY_STORE)) {
    const store = db.createObjectStore(MEMORY_STORE, { keyPath: 'id', autoIncrement: true });
    store.createIndex('userId', 'userId', { unique: false });
    store.createIndex('timestamp', 'timestamp', { unique: false });
  }
  if (!db.objectStoreNames.contains(TELEMETRY_STORE)) {
    db.createObjectStore(TELEMETRY_STORE, { keyPath: 'id', autoIncrement: true });
  }
  if (!db.objectStoreNames.contains(PREFS_STORE)) {
    db.createObjectStore(PREFS_STORE, { keyPath: 'userId' });
  }
  if (!db.objectStoreNames.contains(FEEDBACK_STORE)) {
    db.createObjectStore(FEEDBACK_STORE, { keyPath: 'id', autoIncrement: true });
  }
}

export function openMemoryIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(NIRAJ_IDB_NAME, NIRAJ_IDB_VERSION);
      req.onupgradeneeded = () => {
        ensureNirajIdbStores(req.result);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function normalizeUserId(userId?: string): string {
  const cleaned = String(userId || 'default').trim().slice(0, 80);
  return cleaned || 'default';
}

export function isSensitiveMemoryText(text: string): boolean {
  return SENSITIVE_PATTERN.test(String(text || ''));
}

export async function persistMemoryTurn(turn: MemoryTurn): Promise<boolean> {
  const text = String(turn.text || '').trim();
  if (!text || isSensitiveMemoryText(text)) return false;

  const db = await openMemoryIdb();
  if (!db) return false;

  const scopedTurn: MemoryTurn = {
    userId: normalizeUserId(turn.userId),
    role: turn.role,
    text: text.slice(0, 2000),
    subject: turn.subject ? String(turn.subject).trim().slice(0, 60) : undefined,
    timestamp: turn.timestamp || Date.now(),
  };

  const saved = await new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(MEMORY_STORE, 'readwrite');
      tx.objectStore(MEMORY_STORE).add(scopedTurn);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });

  if (saved) {
    void pruneUserMemoryTurns(scopedTurn.userId!, MAX_USER_TURNS);
  }
  return saved;
}

async function pruneUserMemoryTurns(userId: string, maxTurns: number): Promise<void> {
  const db = await openMemoryIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(MEMORY_STORE, 'readwrite');
      const store = tx.objectStore(MEMORY_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = Array.isArray(req.result) ? (req.result as MemoryTurn[]) : [];
        const userRows = all
          .filter((r) => normalizeUserId(r.userId) === userId)
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        const toDelete = userRows.slice(maxTurns);
        for (const row of toDelete) {
          if (typeof row.id === 'number') store.delete(row.id);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getRecentMemoryTurns(
  limit = MAX_SLIDING_TURNS,
  userId?: string
): Promise<MemoryTurn[]> {
  const db = await openMemoryIdb();
  if (!db) return [];
  const targetUser = userId ? normalizeUserId(userId) : null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEMORY_STORE, 'readonly');
      const store = tx.objectStore(MEMORY_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        let list = Array.isArray(req.result) ? (req.result as MemoryTurn[]) : [];
        if (targetUser) {
          list = list.filter((t) => normalizeUserId(t.userId) === targetUser);
        }
        list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        resolve(list.slice(0, limit).reverse());
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function searchMemoryTurns(
  query: string,
  userId?: string,
  limit = 15
): Promise<MemoryTurn[]> {
  const needle = String(query || '').trim().toLowerCase();
  const turns = await getRecentMemoryTurns(MAX_USER_TURNS, userId);
  if (!needle) return turns.slice(-limit).reverse();
  const matched = turns.filter(
    (t) =>
      t.text.toLowerCase().includes(needle) ||
      (t.subject && t.subject.toLowerCase().includes(needle))
  );
  return matched.slice(-limit).reverse();
}

export async function updateMemoryTurn(id: number, newText: string): Promise<boolean> {
  const clean = String(newText || '').trim();
  if (!clean || isSensitiveMemoryText(clean)) return false;
  const db = await openMemoryIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEMORY_STORE, 'readwrite');
      const store = tx.objectStore(MEMORY_STORE);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const existing = getReq.result as MemoryTurn | undefined;
        if (!existing) {
          resolve(false);
          return;
        }
        store.put({
          ...existing,
          text: clean.slice(0, 2000),
          timestamp: Date.now(),
        });
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function deleteMemoryTurn(id: number): Promise<boolean> {
  const db = await openMemoryIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEMORY_STORE, 'readwrite');
      tx.objectStore(MEMORY_STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function clearUserMemory(userId?: string): Promise<number> {
  const db = await openMemoryIdb();
  if (!db) return 0;
  const targetUser = normalizeUserId(userId);
  return new Promise((resolve) => {
    let deleted = 0;
    try {
      const tx = db.transaction(MEMORY_STORE, 'readwrite');
      const store = tx.objectStore(MEMORY_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = Array.isArray(req.result) ? (req.result as MemoryTurn[]) : [];
        for (const row of all) {
          if (normalizeUserId(row.userId) === targetUser && typeof row.id === 'number') {
            store.delete(row.id);
            deleted += 1;
          }
        }
      };
      tx.oncomplete = () => resolve(deleted);
      tx.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

export function buildRollingSummary(turns: MemoryTurn[], maxChars = 420): string {
  if (!turns || turns.length === 0) return '';
  const topics = new Set<string>();
  const studentSnippets: string[] = [];

  for (const t of turns) {
    if (t.subject) topics.add(t.subject);
    if (t.role === 'user') {
      const compact = t.text.replace(/\s+/g, ' ').trim().slice(0, 75);
      if (compact) studentSnippets.push(compact);
    }
  }

  const parts: string[] = [];
  if (topics.size > 0) parts.push(`Topics: ${Array.from(topics).slice(0, 5).join(', ')}`);
  if (studentSnippets.length > 0) {
    parts.push(`Earlier questions: ${studentSnippets.slice(-4).join(' | ')}`);
  }
  return parts.join('. ').slice(0, maxChars);
}

export function buildMemoryContextString(turns: MemoryTurn[], currentQuery: string): string {
  if (!turns || turns.length === 0) return '';
  const queryWords = new Set(currentQuery.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/));

  // Score turns by keyword overlap and recency
  const scored = turns.map((t, idx) => {
    const textLower = t.text.toLowerCase();
    let overlap = 0;
    for (const w of queryWords) {
      if (w.length > 2 && textLower.includes(w)) overlap += 1;
    }
    const recencyBonus = idx / Math.max(1, turns.length);
    return { turn: t, score: overlap * 2 + recencyBonus };
  });

  scored.sort((a, b) => b.score - a.score);
  const relevant = scored.slice(0, 4).map((s) => s.turn);
  relevant.sort((a, b) => a.timestamp - b.timestamp);

  const selectedIds = new Set(relevant.map((t) => `${t.timestamp}:${t.role}`));
  const olderTurns = turns.filter((t) => !selectedIds.has(`${t.timestamp}:${t.role}`));
  const summary = buildRollingSummary(olderTurns);

  const lines = relevant.map((t) => `${t.role === 'user' ? 'Student' : 'Assistant'}: ${t.text}`);
  const sections: string[] = [];
  if (summary) sections.push(`Rolling Summary: ${summary}`);
  sections.push(`Previous Conversation Context:\n${lines.join('\n')}`);
  return sections.join('\n');
}

export async function getUserPreferences(userId?: string): Promise<UserCommunicationPrefs> {
  const uid = normalizeUserId(userId);
  const fallback: UserCommunicationPrefs = {
    userId: uid,
    preferredLanguage: 'auto',
    responseStyle: 'balanced',
    allowPersonalMemory: true,
    updatedAt: 0,
  };
  const db = await openMemoryIdb();
  if (!db) return fallback;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PREFS_STORE, 'readonly');
      const req = tx.objectStore(PREFS_STORE).get(uid);
      req.onsuccess = () => {
        const res = req.result as UserCommunicationPrefs | undefined;
        resolve(res ? { ...fallback, ...res, userId: uid } : fallback);
      };
      req.onerror = () => resolve(fallback);
    } catch {
      resolve(fallback);
    }
  });
}

export async function saveUserPreferences(
  prefs: Partial<UserCommunicationPrefs> & { userId?: string }
): Promise<UserCommunicationPrefs> {
  const current = await getUserPreferences(prefs.userId);
  const next: UserCommunicationPrefs = {
    ...current,
    ...prefs,
    userId: normalizeUserId(prefs.userId || current.userId),
    classLevel:
      typeof prefs.classLevel === 'string'
        ? prefs.classLevel.trim().slice(0, 40)
        : current.classLevel,
    updatedAt: Date.now(),
  };
  const db = await openMemoryIdb();
  if (!db) return next;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(PREFS_STORE, 'readwrite');
      tx.objectStore(PREFS_STORE).put(next);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  return next;
}
