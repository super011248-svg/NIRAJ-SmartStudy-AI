import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ExamTargetId =
  | 'all'
  | 'board_10'
  | 'board_12'
  | 'board_12_pcm'
  | 'board_12_pcb'
  | 'ssc'
  | 'upsc'
  | 'railway'
  | 'neet'
  | 'jee'
  | 'banking';

export type ExamPriorityFilter = 'all' | 'critical' | 'high';

export interface ExamTargetMeta {
  id: ExamTargetId;
  label: string;
  shortLabel: string;
  description: string;
}

export const EXAM_TARGETS: ExamTargetMeta[] = [
  { id: 'all', label: 'All Major Exams', shortLabel: 'All Exams', description: 'Combined high-yield board & competitive syllabus' },
  { id: 'board_10', label: 'Class 10 Board (CBSE / UP / State)', shortLabel: 'Class 10', description: 'NCERT high-weightage chapters & repeated board Qs' },
  { id: 'board_12_pcm', label: 'Class 12 PCM (Physics · Chemistry · Maths)', shortLabel: '12th PCM', description: 'Derivations, numericals & repeated board PCM questions' },
  { id: 'board_12_pcb', label: 'Class 12 PCB (Physics · Chemistry · Biology)', shortLabel: '12th PCB', description: 'NCERT Biology, Physics & Chemistry board questions' },
  { id: 'board_12', label: 'Class 12 Board (All Science Streams)', shortLabel: 'Class 12', description: 'Combined Class 12 Physics, Chemistry, Maths & Biology' },
  { id: 'ssc', label: 'SSC (CGL / CHSL / GD / MTS)', shortLabel: 'SSC', description: 'Repeated static GK, Polity, History & Science PYQs' },
  { id: 'upsc', label: 'UPSC / State PCS Prelims', shortLabel: 'UPSC/PCS', description: 'Constitutional, conceptual & analytical high-yield Qs' },
  { id: 'railway', label: 'Railway RRB (NTPC / Group D)', shortLabel: 'Railway', description: 'Science, Current Affairs & Static GK PYQs' },
  { id: 'neet', label: 'NEET UG', shortLabel: 'NEET', description: 'NCERT line-by-line Biology, Chemistry & Physics PYQs' },
  { id: 'jee', label: 'JEE Main', shortLabel: 'JEE', description: 'High-scoring Physics, Chemistry & Math concepts' },
  { id: 'banking', label: 'Banking (IBPS / SBI / RBI)', shortLabel: 'Banking', description: 'Economy, RBI, Reasoning & Financial Awareness' },
];

export function getExamTargetLabel(id: ExamTargetId | string): string {
  return EXAM_TARGETS.find((e) => e.id === id)?.label || 'Board & Competitive Exams';
}

export function getExamTargetShortLabel(id: ExamTargetId | string): string {
  return EXAM_TARGETS.find((e) => e.id === id)?.shortLabel || 'All Exams';
}

export interface ExamModePreferences {
  enabled: boolean;
  targetExam: ExamTargetId;
  priorityFilter: ExamPriorityFilter;
}

const STORAGE_KEY = 'niraj_exam_mode_prefs_v1';

const DEFAULT_PREFS: ExamModePreferences = {
  enabled: false,
  targetExam: 'all',
  priorityFilter: 'all',
};

function loadPrefs(): ExamModePreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ExamModePreferences>;
    const validTargets = new Set<string>(EXAM_TARGETS.map((t) => t.id));
    const validFilters = new Set<string>(['all', 'critical', 'high']);
    return {
      enabled: Boolean(parsed.enabled),
      targetExam:
        typeof parsed.targetExam === 'string' && validTargets.has(parsed.targetExam)
          ? (parsed.targetExam as ExamTargetId)
          : 'all',
      priorityFilter:
        typeof parsed.priorityFilter === 'string' && validFilters.has(parsed.priorityFilter)
          ? (parsed.priorityFilter as ExamPriorityFilter)
          : 'all',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface ExamModeContextValue {
  examModeEnabled: boolean;
  targetExam: ExamTargetId;
  priorityFilter: ExamPriorityFilter;
  setExamModeEnabled: (enabled: boolean) => void;
  toggleExamMode: () => void;
  setTargetExam: (exam: ExamTargetId) => void;
  setPriorityFilter: (filter: ExamPriorityFilter) => void;
  examModePayload: { enabled: boolean; targetExam: string; priorityFilter: ExamPriorityFilter };
}

const ExamModeContext = createContext<ExamModeContextValue | null>(null);

export const ExamModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<ExamModePreferences>(() => loadPrefs());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs]);

  const setExamModeEnabled = useCallback((enabled: boolean) => {
    setPrefs((prev) => ({ ...prev, enabled }));
  }, []);

  const toggleExamMode = useCallback(() => {
    setPrefs((prev) => ({ ...prev, enabled: !prev.enabled }));
  }, []);

  const setTargetExam = useCallback((targetExam: ExamTargetId) => {
    setPrefs((prev) => ({ ...prev, targetExam }));
  }, []);

  const setPriorityFilter = useCallback((priorityFilter: ExamPriorityFilter) => {
    setPrefs((prev) => ({ ...prev, priorityFilter }));
  }, []);

  const value = useMemo<ExamModeContextValue>(
    () => ({
      examModeEnabled: prefs.enabled,
      targetExam: prefs.targetExam,
      priorityFilter: prefs.priorityFilter,
      setExamModeEnabled,
      toggleExamMode,
      setTargetExam,
      setPriorityFilter,
      examModePayload: {
        enabled: prefs.enabled,
        targetExam: getExamTargetLabel(prefs.targetExam),
        priorityFilter: prefs.priorityFilter,
      },
    }),
    [prefs, setExamModeEnabled, toggleExamMode, setTargetExam, setPriorityFilter]
  );

  return <ExamModeContext.Provider value={value}>{children}</ExamModeContext.Provider>;
};

export function useExamMode(): ExamModeContextValue {
  const ctx = useContext(ExamModeContext);
  if (!ctx) {
    throw new Error('useExamMode must be used within ExamModeProvider');
  }
  return ctx;
}
