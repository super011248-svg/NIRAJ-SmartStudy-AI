import { ensureNirajIdbStores, NIRAJ_IDB_NAME, NIRAJ_IDB_VERSION } from './memoryStore';

export interface TelemetryRecord {
  id?: number;
  timestamp: number;
  source: string;
  latencyMs: number;
  confidence: number;
  fallbackReason?: string;
  querySnippet: string;
}

export interface TelemetrySummary {
  totalTurns: number;
  fallbackCount: number;
  avgLatencyMs: number;
  bySource: Record<string, number>;
  recentLogs: TelemetryRecord[];
  storageEstimate?: StorageEstimate;
}

const STORE_NAME = 'telemetry_logs';

function openTelemetryIdb(): Promise<IDBDatabase | null> {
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

export async function logTelemetry(record: Omit<TelemetryRecord, 'timestamp'>): Promise<void> {
  const db = await openTelemetryIdb();
  if (!db) return;
  const fullRecord: TelemetryRecord = {
    source: String(record.source || 'UNKNOWN').slice(0, 40),
    latencyMs: Number.isFinite(record.latencyMs) ? Math.max(0, Math.round(record.latencyMs)) : 0,
    confidence: Number.isFinite(record.confidence) ? Math.min(1, Math.max(0, record.confidence)) : 0,
    fallbackReason: record.fallbackReason ? String(record.fallbackReason).slice(0, 200) : undefined,
    querySnippet: String(record.querySnippet || '').slice(0, 140),
    timestamp: Date.now(),
  };
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).add(fullRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getTelemetrySummary(): Promise<TelemetrySummary> {
  const db = await openTelemetryIdb();
  let recentLogs: TelemetryRecord[] = [];
  let totalTurns = 0;
  let fallbackCount = 0;
  let latencySum = 0;
  const bySource: Record<string, number> = {};

  if (db) {
    recentLogs = await new Promise<TelemetryRecord[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const list = Array.isArray(req.result) ? (req.result as TelemetryRecord[]) : [];
          list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
          totalTurns = list.length;
          for (const item of list) {
            const key = item.source || 'UNKNOWN';
            bySource[key] = (bySource[key] || 0) + 1;
            if (item.fallbackReason) fallbackCount += 1;
            latencySum += Number.isFinite(item.latencyMs) ? item.latencyMs : 0;
          }
          resolve(list.slice(0, 20));
        };
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  let storageEstimate: StorageEstimate | undefined;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
      storageEstimate = await navigator.storage.estimate();
    }
  } catch {
    // Storage estimate unavailable in some contexts
  }

  return {
    totalTurns,
    fallbackCount,
    avgLatencyMs: totalTurns > 0 ? Math.round(latencySum / totalTurns) : 0,
    bySource,
    recentLogs,
    storageEstimate,
  };
}

export async function pruneTelemetry(maxEntries = 100): Promise<number> {
  const keep = Math.max(0, Math.floor(maxEntries));
  const db = await openTelemetryIdb();
  if (!db) return 0;
  return new Promise((resolve) => {
    let removed = 0;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? (req.result as TelemetryRecord[]) : [];
        list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        const toDelete = list.slice(keep);
        for (const item of toDelete) {
          if (typeof item.id === 'number') {
            store.delete(item.id);
            removed += 1;
          }
        }
      };
      tx.oncomplete = () => resolve(removed);
      tx.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}
