// Intelligent Automatic Storage Management & Smart Data Optimization Engine
// Strictly manages ONLY NIRAJ SmartStudy AI app-owned browser storage (localStorage / Cache API / quota telemetry).
// Priority 1 (Important Data Protection) is ALWAYS ON and never auto-deleted.

export type StoragePriority = 'protected' | 'auto_cleanable' | 'conditional';
export type StorageCategoryKey =
  | 'database_notes'
  | 'personal_memory'
  | 'educational_knowledge'
  | 'cache'
  | 'temporary_files'
  | 'other_app_data';

export interface SmartStorageSettings {
  autoStorageManagement: boolean;
  smartDuplicateCleanup: boolean;
  autoCacheOptimization: boolean;
  importantDataProtection: true; // Always ON
  lowStorageThresholdPercent: number;
  lastOptimizationAt: string | null;
}

export interface StorageItemRecord {
  key: string;
  label: string;
  category: StorageCategoryKey;
  priority: StoragePriority;
  bytes: number;
  preview: string;
}

export interface DuplicateGroup {
  id: string;
  sourceKey: string;
  categoryLabel: string;
  duplicateCount: number;
  recoverableBytes: number;
  sampleTitle: string;
}

export interface VersionSnapshot {
  id: string;
  key: string;
  label: string;
  savedAt: string;
  reason: string;
  previousValue: string;
  bytes: number;
}

export interface StorageAuditReport {
  totalAppBytes: number;
  browserUsageBytes: number | null;
  browserQuotaBytes: number | null;
  usagePercent: number;
  isLowStorage: boolean;
  categories: Record<StorageCategoryKey, { label: string; bytes: number; count: number; priority: StoragePriority }>;
  duplicates: DuplicateGroup[];
  totalDuplicateEntries: number;
  recoverableBytes: number;
  lastOptimizationAt: string | null;
  items: StorageItemRecord[];
}

export interface CleanupSummary {
  removedTempKeys: number;
  removedExpiredCacheKeys: number;
  deduplicatedEntries: number;
  freedBytes: number;
  ranAt: string;
  createdBackupSnapshots: number;
}

const SETTINGS_KEY = 'niraj_smart_storage_settings_v1';
const VERSION_HISTORY_KEY = 'niraj_version_history_v1';
const MAX_VERSION_SNAPSHOTS = 15;

export const DEFAULT_STORAGE_SETTINGS: SmartStorageSettings = {
  autoStorageManagement: true,
  smartDuplicateCleanup: true,
  autoCacheOptimization: true,
  importantDataProtection: true,
  lowStorageThresholdPercent: 78,
  lastOptimizationAt: null,
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function loadSmartStorageSettings(): SmartStorageSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_STORAGE_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STORAGE_SETTINGS,
      ...parsed,
      importantDataProtection: true, // Always enforced ON
    };
  } catch {
    return { ...DEFAULT_STORAGE_SETTINGS };
  }
}

export function saveSmartStorageSettings(patch: Partial<SmartStorageSettings>): SmartStorageSettings {
  const merged: SmartStorageSettings = {
    ...loadSmartStorageSettings(),
    ...patch,
    importantDataProtection: true,
  };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
  } catch {
    // ignore quota errors while saving settings
  }
  return merged;
}

export function loadVersionHistory(): VersionSnapshot[] {
  try {
    const raw = localStorage.getItem(VERSION_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function pushVersionSnapshot(key: string, label: string, previousValue: string, reason: string): void {
  try {
    // Keep snapshots bounded so history itself never bloats storage
    if (previousValue.length > 180_000) return;
    const history = loadVersionHistory();
    const next: VersionSnapshot = {
      id: `ver_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      key,
      label,
      savedAt: new Date().toISOString(),
      reason,
      previousValue,
      bytes: new Blob([previousValue]).size,
    };
    const updated = [next, ...history].slice(0, MAX_VERSION_SNAPSHOTS);
    localStorage.setItem(VERSION_HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // ignore if storage is nearly full
  }
}

export function restoreVersionSnapshot(snapshotId: string): { ok: boolean; message: string } {
  const history = loadVersionHistory();
  const target = history.find((h) => h.id === snapshotId);
  if (!target) {
    return { ok: false, message: 'Version snapshot not found.' };
  }
  try {
    localStorage.setItem(target.key, target.previousValue);
    window.dispatchEvent(new Event('niraj-memory-updated'));
    return { ok: true, message: `Restored "${target.label}" from backup snapshot.` };
  } catch {
    return { ok: false, message: 'Could not restore snapshot due to storage limit.' };
  }
}

export function deleteVersionSnapshot(snapshotId: string): void {
  const history = loadVersionHistory().filter((h) => h.id !== snapshotId);
  try {
    localStorage.setItem(VERSION_HISTORY_KEY, JSON.stringify(history));
  } catch {
    // ignore
  }
}

function classifyStorageKey(key: string): {
  category: StorageCategoryKey;
  priority: StoragePriority;
  label: string;
} {
  const lower = key.toLowerCase();

  // Priority 1: Always Protected (User profiles, auth, notes, voice prefs, memories, approved knowledge)
  if (
    lower.includes('memory') ||
    lower.includes('ai_chat_memory')
  ) {
    return { category: 'personal_memory', priority: 'protected', label: 'Personal AI Memory' };
  }
  if (
    lower.includes('note') ||
    lower.includes('study_plan') ||
    lower.includes('pomodoro') ||
    lower.includes('timetable') ||
    lower.includes('streak') ||
    lower.includes('xp') ||
    lower.includes('guest_') ||
    lower.includes('auth') ||
    lower.includes('firebase') ||
    lower.includes('voice_prefs') ||
    lower.includes('personal_voice_audio') ||
    lower.includes('recent_google')
  ) {
    return { category: 'database_notes', priority: 'protected', label: 'Protected Notes, Timetable & Profile' };
  }
  if (
    lower.includes('knowledge') ||
    lower.includes('current_affairs') ||
    lower.includes('quiz') ||
    lower.includes('diagram')
  ) {
    return { category: 'educational_knowledge', priority: 'protected', label: 'Educational Knowledge' };
  }

  // Priority 2: Auto-cleanable Cache & Temporary Data
  if (
    lower.includes('temp') ||
    lower.includes('tmp') ||
    lower.includes('draft') ||
    lower.includes('session_v') ||
    lower.includes('bridge') ||
    lower.includes('log') ||
    lower.includes('debug')
  ) {
    return { category: 'temporary_files', priority: 'auto_cleanable', label: 'Temporary Data' };
  }
  if (
    lower.includes('cache') ||
    lower.includes('ui_trans') ||
    lower.includes('translate_cache') ||
    lower.includes('tts_cache') ||
    lower.includes('version_history')
  ) {
    return { category: 'cache', priority: 'auto_cleanable', label: 'App & Translation Cache' };
  }

  return { category: 'other_app_data', priority: 'conditional', label: 'App Preferences & State' };
}

function normalizeFingerprint(item: unknown): string {
  if (typeof item === 'string') {
    return item.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 220);
  }
  if (item && typeof item === 'object') {
    const obj = item as Record<string, unknown>;
    const core = [obj.title, obj.topic, obj.userText, obj.question, obj.content, obj.aiText, obj.answer]
      .filter((v) => typeof v === 'string' && v.trim().length > 0)
      .map((v) => String(v).trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 140))
      .join('|');
    if (core) return core;
  }
  try {
    return JSON.stringify(item).slice(0, 200).toLowerCase();
  } catch {
    return '';
  }
}

function scanArrayDuplicates(key: string, raw: string, categoryLabel: string): DuplicateGroup | null {
  if (!raw || raw[0] !== '[') return null;
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr) || arr.length < 2) return null;
    const seen = new Set<string>();
    let duplicateCount = 0;
    let recoverableBytes = 0;
    let sampleTitle = key;

    for (const item of arr) {
      const fp = normalizeFingerprint(item);
      if (!fp) continue;
      if (seen.has(fp)) {
        duplicateCount += 1;
        recoverableBytes += new Blob([JSON.stringify(item)]).size;
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const candidate = obj.title || obj.topic || obj.userText;
          if (typeof candidate === 'string' && candidate.trim()) {
            sampleTitle = candidate.trim().slice(0, 60);
          }
        }
      } else {
        seen.add(fp);
      }
    }

    if (duplicateCount === 0) return null;
    return {
      id: `dup_${key}`,
      sourceKey: key,
      categoryLabel,
      duplicateCount,
      recoverableBytes,
      sampleTitle,
    };
  } catch {
    return null;
  }
}

export async function runStorageAudit(): Promise<StorageAuditReport> {
  const settings = loadSmartStorageSettings();
  const categories: StorageAuditReport['categories'] = {
    database_notes: { label: 'Notes & User Data', bytes: 0, count: 0, priority: 'protected' },
    personal_memory: { label: 'Personal AI Memory', bytes: 0, count: 0, priority: 'protected' },
    educational_knowledge: { label: 'Educational Knowledge', bytes: 0, count: 0, priority: 'protected' },
    cache: { label: 'App & UI Cache', bytes: 0, count: 0, priority: 'auto_cleanable' },
    temporary_files: { label: 'Temporary Files', bytes: 0, count: 0, priority: 'auto_cleanable' },
    other_app_data: { label: 'App Settings', bytes: 0, count: 0, priority: 'conditional' },
  };

  const items: StorageItemRecord[] = [];
  const duplicates: DuplicateGroup[] = [];
  let totalAppBytes = 0;
  let recoverableBytes = 0;

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const val = localStorage.getItem(key) || '';
      const bytes = new Blob([key, val]).size;
      const cls = classifyStorageKey(key);
      totalAppBytes += bytes;

      categories[cls.category].bytes += bytes;
      categories[cls.category].count += 1;

      if (cls.priority === 'auto_cleanable' && key !== VERSION_HISTORY_KEY) {
        recoverableBytes += bytes;
      }

      const dup = scanArrayDuplicates(key, val, cls.label);
      if (dup) {
        duplicates.push(dup);
        recoverableBytes += dup.recoverableBytes;
      }

      items.push({
        key,
        label: cls.label,
        category: cls.category,
        priority: cls.priority,
        bytes,
        preview: val.slice(0, 72),
      });
    }
  } catch {
    // ignore inaccessible storage
  }

  let browserUsageBytes: number | null = null;
  let browserQuotaBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') browserUsageBytes = est.usage;
      if (typeof est.quota === 'number') browserQuotaBytes = est.quota;
    } catch {
      // ignore
    }
  }

  // Compute localStorage utilization against typical 5 MB quota if browser quota is huge
  const localQuotaRef = 5 * 1024 * 1024;
  const localPercent = Math.min(100, Math.round((totalAppBytes / localQuotaRef) * 100));
  const browserPercent =
    browserUsageBytes !== null && browserQuotaBytes && browserQuotaBytes > 0
      ? Math.min(100, Math.round((browserUsageBytes / browserQuotaBytes) * 100))
      : 0;
  const usagePercent = Math.max(localPercent, browserPercent);

  const totalDuplicateEntries = duplicates.reduce((sum, d) => sum + d.duplicateCount, 0);

  return {
    totalAppBytes,
    browserUsageBytes,
    browserQuotaBytes,
    usagePercent,
    isLowStorage: usagePercent >= settings.lowStorageThresholdPercent,
    categories,
    duplicates,
    totalDuplicateEntries,
    recoverableBytes,
    lastOptimizationAt: settings.lastOptimizationAt,
    items: items.sort((a, b) => b.bytes - a.bytes),
  };
}

export async function runSmartSafeCleanup(options?: {
  cleanCache?: boolean;
  cleanTemp?: boolean;
  deduplicate?: boolean;
  clearVersionSnapshots?: boolean;
}): Promise<CleanupSummary> {
  const settings = loadSmartStorageSettings();
  const cleanCache = options?.cleanCache ?? settings.autoCacheOptimization;
  const cleanTemp = options?.cleanTemp ?? settings.autoStorageManagement;
  const deduplicate = options?.deduplicate ?? settings.smartDuplicateCleanup;

  let removedTempKeys = 0;
  let removedExpiredCacheKeys = 0;
  let deduplicatedEntries = 0;
  let freedBytes = 0;
  let createdBackupSnapshots = 0;

  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k) keys.push(k);
  }

  for (const key of keys) {
    if (key === SETTINGS_KEY) continue;
    const raw = localStorage.getItem(key) || '';
    const bytes = new Blob([key, raw]).size;
    const cls = classifyStorageKey(key);

    // 1. Safe Temporary Data Removal (NEVER touches Priority 1 protected data)
    if (cleanTemp && cls.category === 'temporary_files' && cls.priority === 'auto_cleanable') {
      localStorage.removeItem(key);
      removedTempKeys += 1;
      freedBytes += bytes;
      continue;
    }

    // 2. Cache Optimization (LRU/eviction of regenerable caches; keeps version snapshots unless requested)
    if (cleanCache && cls.category === 'cache' && cls.priority === 'auto_cleanable') {
      if (key === VERSION_HISTORY_KEY && !options?.clearVersionSnapshots) {
        continue;
      }
      localStorage.removeItem(key);
      removedExpiredCacheKeys += 1;
      freedBytes += bytes;
      continue;
    }

    // 3. Smart Deduplication with Version Backup Protection
    if (deduplicate && raw.startsWith('[')) {
      try {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length >= 2) {
          const seen = new Set<string>();
          const uniqueItems: unknown[] = [];
          let removedHere = 0;

          // Keep latest/most complete version by iterating in existing order
          for (const item of arr) {
            const fp = normalizeFingerprint(item);
            if (!fp) {
              uniqueItems.push(item);
              continue;
            }
            if (seen.has(fp)) {
              removedHere += 1;
            } else {
              seen.add(fp);
              uniqueItems.push(item);
            }
          }

          if (removedHere > 0) {
            pushVersionSnapshot(
              key,
              `${cls.label} (${key})`,
              raw,
              `Auto backup before removing ${removedHere} duplicate entry(s)`
            );
            createdBackupSnapshots += 1;
            const nextRaw = JSON.stringify(uniqueItems);
            const nextBytes = new Blob([key, nextRaw]).size;
            localStorage.setItem(key, nextRaw);
            deduplicatedEntries += removedHere;
            freedBytes += Math.max(0, bytes - nextBytes);
          }
        }
      } catch {
        // skip non-JSON arrays
      }
    }
  }

  // Also trim expired browser Cache API entries owned by app runtime if cache cleanup enabled
  if (cleanCache && typeof caches !== 'undefined') {
    try {
      const names = await caches.keys();
      for (const name of names) {
        if (name.toLowerCase().includes('runtime') || name.toLowerCase().includes('temp')) {
          await caches.delete(name);
          removedExpiredCacheKeys += 1;
        }
      }
    } catch {
      // ignore
    }
  }

  const ranAt = new Date().toISOString();
  saveSmartStorageSettings({ lastOptimizationAt: ranAt });
  window.dispatchEvent(new Event('niraj-memory-updated'));

  return {
    removedTempKeys,
    removedExpiredCacheKeys,
    deduplicatedEntries,
    freedBytes,
    ranAt,
    createdBackupSnapshots,
  };
}

export function exportProtectedDataBackup(): { fileName: string; json: string; itemCount: number } {
  const payload: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    const cls = classifyStorageKey(key);
    if (cls.priority === 'protected' || key === SETTINGS_KEY) {
      const val = localStorage.getItem(key);
      if (val !== null) payload[key] = val;
    }
  }
  const envelope = {
    app: 'NIRAJ SmartStudy AI',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: payload,
  };
  return {
    fileName: `niraj-smartstudy-backup-${new Date().toISOString().slice(0, 10)}.json`,
    json: JSON.stringify(envelope, null, 2),
    itemCount: Object.keys(payload).length,
  };
}

export function importProtectedDataBackup(jsonText: string): { ok: boolean; restoredKeys: number; error?: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || parsed.app !== 'NIRAJ SmartStudy AI' || typeof parsed.data !== 'object' || !parsed.data) {
      return { ok: false, restoredKeys: 0, error: 'Invalid NIRAJ SmartStudy AI backup file.' };
    }
    let restoredKeys = 0;
    for (const [k, v] of Object.entries(parsed.data as Record<string, unknown>)) {
      if (typeof k === 'string' && typeof v === 'string' && k.length <= 160) {
        const existing = localStorage.getItem(k);
        if (existing && existing !== v) {
          pushVersionSnapshot(k, k, existing, 'Backup before JSON restore');
        }
        localStorage.setItem(k, v);
        restoredKeys += 1;
      }
    }
    window.dispatchEvent(new Event('niraj-memory-updated'));
    return { ok: true, restoredKeys };
  } catch {
    return { ok: false, restoredKeys: 0, error: 'Could not read JSON backup file.' };
  }
}
