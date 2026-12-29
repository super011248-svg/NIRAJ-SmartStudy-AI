export interface StudyBridgePayload {
  target: 'doubt' | 'quiz' | 'summarize' | 'scan' | 'mindmap' | 'flashcards';
  prompt?: string;
  topic?: string;
  subject?: string;
  text?: string;
  quizType?: string;
  sourceType?: 'quiz_miss' | 'summary' | 'snap_scan' | 'mind_map' | 'manual';
  autoSubmit?: boolean;
  createdAt: number;
}

const BRIDGE_KEY = 'niraj_study_bridge_v1';

export function saveStudyBridge(payload: Omit<StudyBridgePayload, 'createdAt'>): void {
  try {
    const full: StudyBridgePayload = {
      ...payload,
      createdAt: Date.now(),
    };
    sessionStorage.setItem(BRIDGE_KEY, JSON.stringify(full));
  } catch {
    // ignore storage errors
  }
}

export function consumeStudyBridge(expectedTarget: StudyBridgePayload['target']): StudyBridgePayload | null {
  try {
    const raw = sessionStorage.getItem(BRIDGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudyBridgePayload;
    if (parsed.target !== expectedTarget) return null;
    // Expire stale payloads after 2 minutes
    if (Date.now() - (parsed.createdAt || 0) > 120_000) {
      sessionStorage.removeItem(BRIDGE_KEY);
      return null;
    }
    sessionStorage.removeItem(BRIDGE_KEY);
    return parsed;
  } catch {
    return null;
  }
}
