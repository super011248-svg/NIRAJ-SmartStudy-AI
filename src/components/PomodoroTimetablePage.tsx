import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  CheckCircle2,
  Timer,
  Coffee,
  Flame,
  CalendarDays,
  BookOpen,
  Clock,
  Music,
  BellRing,
  Trash2,
  Edit3,
  Crown,
  Lock,
  BarChart3,
  Printer,
  Download,
  X,
  Headphones,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import {
  resolveEffectivePlanTier,
  getPomodoroTimetablePlanAccess,
} from '../lib/planTierAccess';
import {
  ALARM_TUNES,
  AMBIENT_SOUNDS,
  pomodoroAudio,
  type AlarmTuneId,
  type AmbientSoundId,
} from '../lib/pomodoroAudio';

// --- Types ---

type PomodoroMode = 'focus' | 'shortBreak' | 'longBreak';
type WorkspaceTab = 'timer' | 'timetable' | 'stats';
type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
type SlotSessionType = 'study' | 'revision' | 'practice' | 'break';

interface SubjectItem {
  id: string;
  name: string;
  color: string;
  note: string;
  targetHoursPerWeek: number;
}

interface TimeSlotRow {
  id: string;
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  label: string;
}

interface TimetableCellEntry {
  subjectId: string;
  topic: string;
  sessionType: SlotSessionType;
}

interface StudentTimetableData {
  subjects: SubjectItem[];
  slots: TimeSlotRow[];
  // Key format: `${slotId}__${dayKey}`
  cells: Record<string, TimetableCellEntry>;
}

interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
  autoStartNext: boolean;
  soundEnabled: boolean;
  alarmTune: AlarmTuneId;
  alarmVolume: number; // 0.25 - 1.0
  ambientSound: AmbientSoundId;
  dailyGoalMinutes: number;
}

interface DailyFocusStats {
  dateKey: string;
  completedFocusSessions: number;
  focusedMinutes: number;
  bySubjectMinutes: Record<string, number>;
}

interface PersistedTimerState {
  settings: PomodoroSettings;
  mode: PomodoroMode;
  remainingSeconds: number;
  isRunning: boolean;
  targetEndMs: number | null;
  cycleCount: number;
  activeSubjectId: string;
  studyTopic: string;
  dailyStats: DailyFocusStats;
}

// --- Constants ---

const TIMER_STORAGE_KEY = 'niraj_pomodoro_timer_v2';
const TIMETABLE_STORAGE_KEY = 'niraj_student_timetable_v1';

const DAYS: Array<{ key: DayKey; short: string; full: string; jsDay: number }> = [
  { key: 'mon', short: 'Mon', full: 'Monday', jsDay: 1 },
  { key: 'tue', short: 'Tue', full: 'Tuesday', jsDay: 2 },
  { key: 'wed', short: 'Wed', full: 'Wednesday', jsDay: 3 },
  { key: 'thu', short: 'Thu', full: 'Thursday', jsDay: 4 },
  { key: 'fri', short: 'Fri', full: 'Friday', jsDay: 5 },
  { key: 'sat', short: 'Sat', full: 'Saturday', jsDay: 6 },
  { key: 'sun', short: 'Sun', full: 'Sunday', jsDay: 0 },
];

const SUBJECT_COLORS = [
  { id: 'blue', hex: '#2563EB', bg: 'bg-blue-50 dark:bg-blue-950/45', border: 'border-blue-200 dark:border-blue-800/70', text: 'text-blue-700 dark:text-blue-300', dot: 'bg-blue-600' },
  { id: 'emerald', hex: '#059669', bg: 'bg-emerald-50 dark:bg-emerald-950/45', border: 'border-emerald-200 dark:border-emerald-800/70', text: 'text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-600' },
  { id: 'amber', hex: '#D97706', bg: 'bg-amber-50 dark:bg-amber-950/45', border: 'border-amber-200 dark:border-amber-800/70', text: 'text-amber-700 dark:text-amber-300', dot: 'bg-amber-600' },
  { id: 'rose', hex: '#E11D48', bg: 'bg-rose-50 dark:bg-rose-950/45', border: 'border-rose-200 dark:border-rose-800/70', text: 'text-rose-700 dark:text-rose-300', dot: 'bg-rose-600' },
  { id: 'violet', hex: '#7C3AED', bg: 'bg-violet-50 dark:bg-violet-950/45', border: 'border-violet-200 dark:border-violet-800/70', text: 'text-violet-700 dark:text-violet-300', dot: 'bg-violet-600' },
  { id: 'cyan', hex: '#0891B2', bg: 'bg-cyan-50 dark:bg-cyan-950/45', border: 'border-cyan-200 dark:border-cyan-800/70', text: 'text-cyan-700 dark:text-cyan-300', dot: 'bg-cyan-600' },
  { id: 'indigo', hex: '#4F46E5', bg: 'bg-indigo-50 dark:bg-indigo-950/45', border: 'border-indigo-200 dark:border-indigo-800/70', text: 'text-indigo-700 dark:text-indigo-300', dot: 'bg-indigo-600' },
  { id: 'slate', hex: '#475569', bg: 'bg-slate-100 dark:bg-slate-800/65', border: 'border-slate-200 dark:border-slate-700', text: 'text-slate-700 dark:text-slate-200', dot: 'bg-slate-600' },
];

const QUICK_SUBJECT_SUGGESTIONS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English',
  'Hindi',
  'History',
  'Polity & GK',
  'Computer Science',
  'Daily Revision',
];

const QUICK_PRESETS = [
  { id: 'classic', label: '25 / 5', focus: 25, shortBreak: 5, longBreak: 15, tier: 'free' as const },
  { id: 'deep', label: '50 / 10', focus: 50, shortBreak: 10, longBreak: 20, tier: 'plus' as const },
  { id: 'exam', label: '45 / 15', focus: 45, shortBreak: 15, longBreak: 25, tier: 'plus' as const },
  { id: 'sprint', label: '15 / 3', focus: 15, shortBreak: 3, longBreak: 10, tier: 'plus' as const },
];

const DEFAULT_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
  autoStartNext: false,
  soundEnabled: true,
  alarmTune: 'victory_chime',
  alarmVolume: 0.92,
  ambientSound: 'none',
  dailyGoalMinutes: 120,
};

const DEFAULT_TIMETABLE: StudentTimetableData = {
  subjects: [
    { id: 'subj_math', name: 'Mathematics', color: 'blue', note: 'Numericals & Formulas', targetHoursPerWeek: 6 },
    { id: 'subj_science', name: 'Physics & Science', color: 'emerald', note: 'Concepts & Diagrams', targetHoursPerWeek: 5 },
    { id: 'subj_english', name: 'English', color: 'amber', note: 'Grammar & Writing', targetHoursPerWeek: 4 },
    { id: 'subj_gk', name: 'GK & Revision', color: 'violet', note: 'Daily Current Affairs', targetHoursPerWeek: 4 },
  ],
  slots: [
    { id: 'slot_1', startTime: '06:00', endTime: '07:00', label: 'Morning Fresh Mind' },
    { id: 'slot_2', startTime: '07:30', endTime: '08:30', label: 'Core Practice' },
    { id: 'slot_3', startTime: '16:30', endTime: '17:30', label: 'Afternoon Study' },
    { id: 'slot_4', startTime: '19:30', endTime: '20:30', label: 'Evening Revision' },
  ],
  cells: {
    slot_1__mon: { subjectId: 'subj_math', topic: 'Chapter Practice', sessionType: 'study' },
    slot_1__tue: { subjectId: 'subj_science', topic: 'Key Concepts', sessionType: 'study' },
    slot_1__wed: { subjectId: 'subj_math', topic: 'Problem Solving', sessionType: 'practice' },
    slot_1__thu: { subjectId: 'subj_science', topic: 'Numericals', sessionType: 'practice' },
    slot_1__fri: { subjectId: 'subj_math', topic: 'Formula Drill', sessionType: 'study' },
    slot_1__sat: { subjectId: 'subj_gk', topic: 'Weekly Mock Quiz', sessionType: 'practice' },
    slot_3__mon: { subjectId: 'subj_english', topic: 'Reading & Grammar', sessionType: 'study' },
    slot_3__wed: { subjectId: 'subj_english', topic: 'Essay Practice', sessionType: 'study' },
    slot_4__mon: { subjectId: 'subj_gk', topic: 'Daily Notes Recap', sessionType: 'revision' },
    slot_4__tue: { subjectId: 'subj_gk', topic: 'Current Affairs', sessionType: 'revision' },
    slot_4__sun: { subjectId: 'subj_gk', topic: 'Full Week Revision', sessionType: 'revision' },
  },
};

// --- Utility Functions ---

function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getTodayDayKey(): DayKey {
  const jsDay = new Date().getDay();
  return DAYS.find((d) => d.jsDay === jsDay)?.key || 'mon';
}

function clampDuration(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function getDurationSeconds(mode: PomodoroMode, settings: PomodoroSettings): number {
  if (mode === 'focus') return settings.focusMinutes * 60;
  if (mode === 'shortBreak') return settings.shortBreakMinutes * 60;
  return settings.longBreakMinutes * 60;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatTime12h(hhmm: string): string {
  const [hRaw, mRaw] = (hhmm || '06:00').split(':');
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

function calcSlotDurationMinutes(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if (![sh, sm, eh, em].every(Number.isFinite)) return 45;
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff <= 0) diff += 24 * 60;
  return Math.max(10, Math.min(180, diff));
}

function getColorTheme(colorId: string) {
  return SUBJECT_COLORS.find((c) => c.id === colorId) || SUBJECT_COLORS[0];
}

function loadTimetable(): StudentTimetableData {
  if (typeof window === 'undefined') return DEFAULT_TIMETABLE;
  try {
    const raw = localStorage.getItem(TIMETABLE_STORAGE_KEY);
    if (!raw) return DEFAULT_TIMETABLE;
    const parsed = JSON.parse(raw) as Partial<StudentTimetableData>;
    if (!Array.isArray(parsed.subjects) || !Array.isArray(parsed.slots)) {
      return DEFAULT_TIMETABLE;
    }
    return {
      subjects: parsed.subjects.length > 0 ? parsed.subjects : DEFAULT_TIMETABLE.subjects,
      slots: parsed.slots.length > 0 ? parsed.slots : DEFAULT_TIMETABLE.slots,
      cells: parsed.cells && typeof parsed.cells === 'object' ? parsed.cells : {},
    };
  } catch {
    return DEFAULT_TIMETABLE;
  }
}

function loadInitialTimerState(): PersistedTimerState {
  const today = getTodayDateKey();
  const fallback: PersistedTimerState = {
    settings: { ...DEFAULT_SETTINGS },
    mode: 'focus',
    remainingSeconds: DEFAULT_SETTINGS.focusMinutes * 60,
    isRunning: false,
    targetEndMs: null,
    cycleCount: 0,
    activeSubjectId: DEFAULT_TIMETABLE.subjects[0].id,
    studyTopic: '',
    dailyStats: {
      dateKey: today,
      completedFocusSessions: 0,
      focusedMinutes: 0,
      bySubjectMinutes: {},
    },
  };

  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedTimerState>;
    const rawS = parsed.settings || ({} as Partial<PomodoroSettings>);
    const settings: PomodoroSettings = {
      focusMinutes: clampDuration(Number(rawS.focusMinutes ?? 25), 1, 120),
      shortBreakMinutes: clampDuration(Number(rawS.shortBreakMinutes ?? 5), 1, 45),
      longBreakMinutes: clampDuration(Number(rawS.longBreakMinutes ?? 15), 5, 60),
      sessionsBeforeLongBreak: clampDuration(Number(rawS.sessionsBeforeLongBreak ?? 4), 2, 6),
      autoStartNext: Boolean(rawS.autoStartNext),
      soundEnabled: rawS.soundEnabled !== false,
      alarmTune: ALARM_TUNES.some((t) => t.id === rawS.alarmTune)
        ? (rawS.alarmTune as AlarmTuneId)
        : 'victory_chime',
      alarmVolume: Math.max(0.25, Math.min(1, Number(rawS.alarmVolume ?? 0.92))),
      ambientSound: AMBIENT_SOUNDS.some((a) => a.id === rawS.ambientSound)
        ? (rawS.ambientSound as AmbientSoundId)
        : 'none',
      dailyGoalMinutes: clampDuration(Number(rawS.dailyGoalMinutes ?? 120), 30, 600),
    };

    const mode: PomodoroMode =
      parsed.mode === 'shortBreak' || parsed.mode === 'longBreak' ? parsed.mode : 'focus';

    const dailyStats: DailyFocusStats =
      parsed.dailyStats && parsed.dailyStats.dateKey === today
        ? {
            dateKey: today,
            completedFocusSessions: Math.max(0, Number(parsed.dailyStats.completedFocusSessions) || 0),
            focusedMinutes: Math.max(0, Number(parsed.dailyStats.focusedMinutes) || 0),
            bySubjectMinutes:
              parsed.dailyStats.bySubjectMinutes && typeof parsed.dailyStats.bySubjectMinutes === 'object'
                ? parsed.dailyStats.bySubjectMinutes
                : {},
          }
        : { dateKey: today, completedFocusSessions: 0, focusedMinutes: 0, bySubjectMinutes: {} };

    let isRunning = Boolean(parsed.isRunning);
    let targetEndMs = typeof parsed.targetEndMs === 'number' ? parsed.targetEndMs : null;
    let remainingSeconds =
      typeof parsed.remainingSeconds === 'number' && parsed.remainingSeconds >= 0
        ? Math.floor(parsed.remainingSeconds)
        : getDurationSeconds(mode, settings);

    if (isRunning && targetEndMs) {
      const diff = Math.ceil((targetEndMs - Date.now()) / 1000);
      if (diff > 0) {
        remainingSeconds = diff;
      } else {
        isRunning = false;
        targetEndMs = null;
        remainingSeconds = getDurationSeconds(mode, settings);
      }
    } else {
      isRunning = false;
      targetEndMs = null;
    }

    return {
      settings,
      mode,
      remainingSeconds,
      isRunning,
      targetEndMs,
      cycleCount: Math.max(0, Math.floor(Number(parsed.cycleCount) || 0)),
      activeSubjectId: typeof parsed.activeSubjectId === 'string' ? parsed.activeSubjectId : '',
      studyTopic: typeof parsed.studyTopic === 'string' ? parsed.studyTopic.slice(0, 90) : '',
      dailyStats,
    };
  } catch {
    return fallback;
  }
}

// --- Component ---

export const PomodoroTimetablePage: React.FC = () => {
  const { user } = useAuth();
  const { activePlan, hasFeature } = useMembership();
  const effectivePlan = resolveEffectivePlanTier(activePlan, user);
  const planAccess = useMemo(
    () => getPomodoroTimetablePlanAccess(effectivePlan, hasFeature),
    [effectivePlan, hasFeature]
  );

  const initialTimer = useMemo(() => loadInitialTimerState(), []);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('timer');

  // Timer state
  const [settings, setSettings] = useState<PomodoroSettings>(initialTimer.settings);
  const [mode, setMode] = useState<PomodoroMode>(initialTimer.mode);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(initialTimer.remainingSeconds);
  const [isRunning, setIsRunning] = useState<boolean>(initialTimer.isRunning);
  const [cycleCount, setCycleCount] = useState<number>(initialTimer.cycleCount);
  const [activeSubjectId, setActiveSubjectId] = useState<string>(initialTimer.activeSubjectId);
  const [studyTopic, setStudyTopic] = useState<string>(initialTimer.studyTopic);
  const [dailyStats, setDailyStats] = useState<DailyFocusStats>(initialTimer.dailyStats);
  const [isAlarmRinging, setIsAlarmRinging] = useState<boolean>(false);
  const [completionBanner, setCompletionBanner] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ type: 'info' | 'success' | 'upgrade'; text: string } | null>(null);

  // Timetable state
  const [timetable, setTimetable] = useState<StudentTimetableData>(() => loadTimetable());
  const [timetableView, setTimetableView] = useState<'week' | 'day'>('week');
  const [selectedDayView, setSelectedDayView] = useState<DayKey>(() => getTodayDayKey());

  // Add Subject modal/form state
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubColor, setNewSubColor] = useState('blue');
  const [newSubNote, setNewSubNote] = useState('');
  const [newSubTargetHrs, setNewSubTargetHrs] = useState(4);

  // Add / Edit Time Slot modal state
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('10:00');
  const [slotLabel, setSlotLabel] = useState('');

  // Assign Cell Modal state
  const [editingCell, setEditingCell] = useState<{ slotId: string; day: DayKey } | null>(null);
  const [cellSubjectId, setCellSubjectId] = useState('');
  const [cellTopic, setCellTopic] = useState('');
  const [cellType, setCellType] = useState<SlotSessionType>('study');
  const [cellApplyScope, setCellApplyScope] = useState<'single' | 'weekdays' | 'all'>('single');

  const targetEndMsRef = useRef<number | null>(initialTimer.targetEndMs);
  const remainingSecondsRef = useRef<number>(remainingSeconds);
  remainingSecondsRef.current = remainingSeconds;
  const originalTitleRef = useRef<string | null>(null);
  const todayDayKey = useMemo(() => getTodayDayKey(), []);

  const showToast = useCallback((type: 'info' | 'success' | 'upgrade', text: string) => {
    setToastMsg({ type, text });
    window.setTimeout(() => {
      setToastMsg((prev) => (prev?.text === text ? null : prev));
    }, 4200);
  }, []);

  // Persist Timer
  useEffect(() => {
    try {
      const payload: PersistedTimerState = {
        settings,
        mode,
        remainingSeconds,
        isRunning,
        targetEndMs: isRunning ? targetEndMsRef.current : null,
        cycleCount,
        activeSubjectId,
        studyTopic,
        dailyStats,
      };
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota error
    }
  }, [settings, mode, remainingSeconds, isRunning, cycleCount, activeSubjectId, studyTopic, dailyStats]);

  // Persist Timetable
  useEffect(() => {
    try {
      localStorage.setItem(TIMETABLE_STORAGE_KEY, JSON.stringify(timetable));
    } catch {
      // ignore quota error
    }
  }, [timetable]);

  // Stop audio cleanly on unmount
  useEffect(() => {
    return () => {
      pomodoroAudio.stopAlarm();
      pomodoroAudio.stopAmbient();
    };
  }, []);

  // Manage Pro Ambient Study Soundscape while timer runs in Focus mode
  useEffect(() => {
    if (isRunning && mode === 'focus' && planAccess.canUseAmbientFocusMusic && settings.ambientSound !== 'none') {
      pomodoroAudio.startAmbient(settings.ambientSound, 0.22);
    } else {
      pomodoroAudio.stopAmbient();
    }
  }, [isRunning, mode, planAccess.canUseAmbientFocusMusic, settings.ambientSound]);

  // Reflect countdown in document title
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (originalTitleRef.current === null) {
      originalTitleRef.current = document.title;
    }
    if (isRunning) {
      const lbl = mode === 'focus' ? 'Focus' : mode === 'shortBreak' ? 'Short Break' : 'Long Break';
      document.title = `${formatClock(remainingSeconds)} · ${lbl} — NIRAJ SmartStudy AI`;
    } else if (originalTitleRef.current) {
      document.title = originalTitleRef.current;
    }
    return () => {
      if (originalTitleRef.current) document.title = originalTitleRef.current;
    };
  }, [isRunning, mode, remainingSeconds]);

  const activeSubject = useMemo(
    () => timetable.subjects.find((s) => s.id === activeSubjectId) || timetable.subjects[0] || null,
    [timetable.subjects, activeSubjectId]
  );

  const totalDurationSeconds = useMemo(
    () => Math.max(60, getDurationSeconds(mode, settings)),
    [mode, settings]
  );

  const handleStopAlarm = useCallback(() => {
    pomodoroAudio.stopAlarm();
    setIsAlarmRinging(false);
  }, []);

  const handlePhaseComplete = useCallback(
    (completedMode: PomodoroMode, fromNaturalFinish: boolean) => {
      const today = getTodayDateKey();
      let nextMode: PomodoroMode = 'focus';
      let nextCycle = cycleCount;

      if (completedMode === 'focus') {
        nextCycle = cycleCount + 1;
        setCycleCount(nextCycle);

        if (fromNaturalFinish) {
          const subjectKey = activeSubject?.name || 'General Study';
          setDailyStats((prev) => {
            const base =
              prev.dateKey === today
                ? prev
                : { dateKey: today, completedFocusSessions: 0, focusedMinutes: 0, bySubjectMinutes: {} };
            return {
              dateKey: today,
              completedFocusSessions: base.completedFocusSessions + 1,
              focusedMinutes: base.focusedMinutes + settings.focusMinutes,
              bySubjectMinutes: {
                ...base.bySubjectMinutes,
                [subjectKey]: (base.bySubjectMinutes[subjectKey] || 0) + settings.focusMinutes,
              },
            };
          });
        }

        const isLongBreakTurn = nextCycle % settings.sessionsBeforeLongBreak === 0;
        nextMode = isLongBreakTurn ? 'longBreak' : 'shortBreak';

        if (fromNaturalFinish) {
          if (settings.soundEnabled) {
            setIsAlarmRinging(true);
            pomodoroAudio.playAlarm(settings.alarmTune, {
              volume: settings.alarmVolume,
              repeatCount: 3,
              onEnded: () => setIsAlarmRinging(false),
            });
          }
          setCompletionBanner(
            isLongBreakTurn
              ? `Focus Complete (${settings.focusMinutes} min)! Take a ${settings.longBreakMinutes}-min Long Break.`
              : `Great Focus Session (${settings.focusMinutes} min)! Enjoy a ${settings.shortBreakMinutes}-min Short Break.`
          );
        }
      } else {
        nextMode = 'focus';
        if (fromNaturalFinish) {
          if (settings.soundEnabled) {
            setIsAlarmRinging(true);
            pomodoroAudio.playAlarm(settings.alarmTune, {
              volume: settings.alarmVolume,
              repeatCount: 2,
              onEnded: () => setIsAlarmRinging(false),
            });
          }
          setCompletionBanner('Break Finished! Ready to start your next Focus Session.');
        }
      }

      const nextSeconds = getDurationSeconds(nextMode, settings);
      setMode(nextMode);
      setRemainingSeconds(nextSeconds);

      if (fromNaturalFinish && settings.autoStartNext) {
        targetEndMsRef.current = Date.now() + nextSeconds * 1000;
        setIsRunning(true);
      } else {
        targetEndMsRef.current = null;
        setIsRunning(false);
      }
    },
    [cycleCount, settings, activeSubject]
  );

  // Drift-free 250ms ticker
  useEffect(() => {
    if (!isRunning) return;
    if (!targetEndMsRef.current) {
      targetEndMsRef.current = Date.now() + remainingSecondsRef.current * 1000;
    }
    const tick = () => {
      const target = targetEndMsRef.current;
      if (!target) return;
      const left = Math.ceil((target - Date.now()) / 1000);
      if (left <= 0) {
        targetEndMsRef.current = null;
        setRemainingSeconds(0);
        handlePhaseComplete(mode, true);
      } else {
        setRemainingSeconds((prev) => (prev === left ? prev : left));
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [isRunning, mode, handlePhaseComplete]);

  // --- Timer Actions ---

  const handleToggleRun = () => {
    handleStopAlarm();
    setCompletionBanner(null);
    if (isRunning) {
      targetEndMsRef.current = null;
      setIsRunning(false);
    } else {
      const secs = remainingSeconds > 0 ? remainingSeconds : totalDurationSeconds;
      setRemainingSeconds(secs);
      targetEndMsRef.current = Date.now() + secs * 1000;
      setIsRunning(true);
    }
  };

  const handleReset = () => {
    handleStopAlarm();
    targetEndMsRef.current = null;
    setIsRunning(false);
    setCompletionBanner(null);
    setRemainingSeconds(getDurationSeconds(mode, settings));
  };

  const handleSwitchMode = (nextMode: PomodoroMode) => {
    handleStopAlarm();
    targetEndMsRef.current = null;
    setIsRunning(false);
    setCompletionBanner(null);
    setMode(nextMode);
    setRemainingSeconds(getDurationSeconds(nextMode, settings));
  };

  const handleSkip = () => {
    handleStopAlarm();
    setCompletionBanner(null);
    handlePhaseComplete(mode, false);
  };

  const handleAddFiveMin = () => {
    setRemainingSeconds((prev) => {
      const next = prev + 300;
      if (isRunning) targetEndMsRef.current = Date.now() + next * 1000;
      return next;
    });
  };

  const updateDuration = (
    field: 'focusMinutes' | 'shortBreakMinutes' | 'longBreakMinutes' | 'sessionsBeforeLongBreak',
    val: number
  ) => {
    if (!planAccess.canCustomizeDurations) {
      showToast('upgrade', 'Custom focus & break durations unlock on Plus (₹49) and Pro (₹99) plans.');
      return;
    }
    const bounds: Record<typeof field, [number, number]> = {
      focusMinutes: [1, 120],
      shortBreakMinutes: [1, 45],
      longBreakMinutes: [5, 60],
      sessionsBeforeLongBreak: [2, 6],
    };
    const [min, max] = bounds[field];
    const safeVal = clampDuration(val, min, max);
    setSettings((prev) => {
      const updated = { ...prev, [field]: safeVal };
      if (!isRunning) {
        if (
          (field === 'focusMinutes' && mode === 'focus') ||
          (field === 'shortBreakMinutes' && mode === 'shortBreak') ||
          (field === 'longBreakMinutes' && mode === 'longBreak')
        ) {
          setRemainingSeconds(safeVal * 60);
        }
      }
      return updated;
    });
  };

  const applyPreset = (preset: (typeof QUICK_PRESETS)[number]) => {
    if (preset.tier === 'plus' && !planAccess.canCustomizeDurations) {
      showToast('upgrade', `${preset.label} min preset unlocks with Plus (₹49) or Pro (₹99).`);
      return;
    }
    const updated: PomodoroSettings = {
      ...settings,
      focusMinutes: preset.focus,
      shortBreakMinutes: preset.shortBreak,
      longBreakMinutes: preset.longBreak,
    };
    setSettings(updated);
    targetEndMsRef.current = null;
    setIsRunning(false);
    setCompletionBanner(null);
    setRemainingSeconds(getDurationSeconds(mode, updated));
  };

  const handleSelectTune = (tune: (typeof ALARM_TUNES)[number], index: number) => {
    if (index >= planAccess.maxAlarmTunes) {
      showToast('upgrade', `"${tune.name}" unlocks with Plus (₹49) or Pro (₹99) Plan.`);
      return;
    }
    setSettings((prev) => ({ ...prev, alarmTune: tune.id }));
    pomodoroAudio.previewTune(tune.id, settings.alarmVolume);
  };

  const handleTestAlarm = () => {
    if (isAlarmRinging) {
      handleStopAlarm();
      return;
    }
    setIsAlarmRinging(true);
    pomodoroAudio.playAlarm(settings.alarmTune, {
      volume: settings.alarmVolume,
      repeatCount: 1,
      onEnded: () => setIsAlarmRinging(false),
    });
  };

  const handleSelectAmbient = (ambientId: AmbientSoundId) => {
    if (ambientId !== 'none' && !planAccess.canUseAmbientFocusMusic) {
      showToast('upgrade', 'Ambient Focus Soundscapes unlock exclusively on the Pro Plan (₹99).');
      return;
    }
    setSettings((prev) => ({ ...prev, ambientSound: ambientId }));
    if (ambientId !== 'none') {
      pomodoroAudio.startAmbient(ambientId, 0.22);
      if (!isRunning) {
        window.setTimeout(() => {
          if (!isRunning) pomodoroAudio.stopAmbient();
        }, 3000);
      }
    } else {
      pomodoroAudio.stopAmbient();
    }
  };

  // --- Timetable Actions ---

  const sortedSlots = useMemo(
    () => [...timetable.slots].sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [timetable.slots]
  );

  const todayScheduleItems = useMemo(() => {
    return sortedSlots
      .map((slot) => {
        const cell = timetable.cells[`${slot.id}__${todayDayKey}`];
        if (!cell) return null;
        const subject = timetable.subjects.find((s) => s.id === cell.subjectId);
        if (!subject) return null;
        return { slot, cell, subject };
      })
      .filter(Boolean) as Array<{ slot: TimeSlotRow; cell: TimetableCellEntry; subject: SubjectItem }>;
  }, [sortedSlots, timetable.cells, timetable.subjects, todayDayKey]);

  const handleAddSubject = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = newSubName.trim();
    if (!cleanName) return;
    if (timetable.subjects.length >= planAccess.maxSubjects) {
      showToast(
        'upgrade',
        `Plan supports up to ${planAccess.maxSubjects} subjects. Upgrade to Plus (₹49) or Pro (₹99) for unlimited subjects.`
      );
      return;
    }
    const created: SubjectItem = {
      id: `subj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName.slice(0, 40),
      color: newSubColor,
      note: newSubNote.trim().slice(0, 60),
      targetHoursPerWeek: clampDuration(newSubTargetHrs, 1, 40),
    };
    setTimetable((prev) => ({ ...prev, subjects: [...prev.subjects, created] }));
    setNewSubName('');
    setNewSubNote('');
    setNewSubTargetHrs(4);
    setShowAddSubject(false);
    showToast('success', `Subject "${created.name}" added to your study planner.`);
  };

  const handleQuickAddSuggestion = async (name: string) => {
    if (timetable.subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      showToast('info', `"${name}" is already in your subjects list.`);
      return;
    }
    if (timetable.subjects.length >= planAccess.maxSubjects) {
      showToast(
        'upgrade',
        `Plan supports up to ${planAccess.maxSubjects} subjects. Upgrade to Plus (₹49) for unlimited subjects.`
      );
      return;
    }
    const colorIdx = timetable.subjects.length % SUBJECT_COLORS.length;
    const created: SubjectItem = {
      id: `subj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      color: SUBJECT_COLORS[colorIdx].id,
      note: '',
      targetHoursPerWeek: 4,
    };
    setTimetable((prev) => ({ ...prev, subjects: [...prev.subjects, created] }));
    showToast('success', `Added "${name}".`);
  };

  const handleDeleteSubject = (subjectId: string) => {
    if (timetable.subjects.length <= 1) {
      showToast('info', 'Keep at least one subject in your timetable.');
      return;
    }
    setTimetable((prev) => {
      const nextCells: Record<string, TimetableCellEntry> = {};
      for (const [k, v] of Object.entries(prev.cells)) {
        if (v.subjectId !== subjectId) nextCells[k] = v;
      }
      return {
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== subjectId),
        cells: nextCells,
      };
    });
  };

  const openAddSlotModal = () => {
    if (timetable.slots.length >= planAccess.maxTimeSlots) {
      showToast(
        'upgrade',
        `Free plan supports up to ${planAccess.maxTimeSlots} time slots. Upgrade to Plus (₹49) for unlimited daily rows.`
      );
      return;
    }
    setEditingSlotId(null);
    setSlotStart('09:00');
    setSlotEnd('10:00');
    setSlotLabel('');
    setShowSlotModal(true);
  };

  const openEditSlotModal = (slot: TimeSlotRow) => {
    setEditingSlotId(slot.id);
    setSlotStart(slot.startTime);
    setSlotEnd(slot.endTime);
    setSlotLabel(slot.label);
    setShowSlotModal(true);
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotStart || !slotEnd) return;
    if (editingSlotId) {
      setTimetable((prev) => ({
        ...prev,
        slots: prev.slots.map((s) =>
          s.id === editingSlotId
            ? { ...s, startTime: slotStart, endTime: slotEnd, label: slotLabel.trim().slice(0, 40) }
            : s
        ),
      }));
      showToast('success', 'Time slot updated.');
    } else {
      const created: TimeSlotRow = {
        id: `slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        startTime: slotStart,
        endTime: slotEnd,
        label: slotLabel.trim().slice(0, 40) || 'Study Slot',
      };
      setTimetable((prev) => ({ ...prev, slots: [...prev.slots, created] }));
      showToast('success', 'New time slot row added to timetable.');
    }
    setShowSlotModal(false);
  };

  const handleDeleteSlot = (slotId: string) => {
    if (timetable.slots.length <= 1) {
      showToast('info', 'Keep at least one time slot row.');
      return;
    }
    setTimetable((prev) => {
      const nextCells: Record<string, TimetableCellEntry> = {};
      for (const [k, v] of Object.entries(prev.cells)) {
        if (!k.startsWith(`${slotId}__`)) nextCells[k] = v;
      }
      return {
        ...prev,
        slots: prev.slots.filter((s) => s.id !== slotId),
        cells: nextCells,
      };
    });
  };

  const openCellEditor = (slotId: string, day: DayKey) => {
    const existing = timetable.cells[`${slotId}__${day}`];
    setEditingCell({ slotId, day });
    setCellSubjectId(existing?.subjectId || timetable.subjects[0]?.id || '');
    setCellTopic(existing?.topic || '');
    setCellType(existing?.sessionType || 'study');
    setCellApplyScope('single');
  };

  const handleSaveCell = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell || !cellSubjectId) return;
    const targetDays: DayKey[] =
      cellApplyScope === 'all'
        ? ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
        : cellApplyScope === 'weekdays'
          ? ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']
          : [editingCell.day];

    setTimetable((prev) => {
      const nextCells = { ...prev.cells };
      for (const d of targetDays) {
        nextCells[`${editingCell.slotId}__${d}`] = {
          subjectId: cellSubjectId,
          topic: cellTopic.trim().slice(0, 60),
          sessionType: cellType,
        };
      }
      return { ...prev, cells: nextCells };
    });
    setEditingCell(null);
    showToast('success', 'Timetable slot saved.');
  };

  const handleClearCell = () => {
    if (!editingCell) return;
    setTimetable((prev) => {
      const nextCells = { ...prev.cells };
      delete nextCells[`${editingCell.slotId}__${editingCell.day}`];
      return { ...prev, cells: nextCells };
    });
    setEditingCell(null);
  };

  const handleLaunchSlotInTimer = (slot: TimeSlotRow, cell: TimetableCellEntry, subject: SubjectItem) => {
    handleStopAlarm();
    const slotMins = calcSlotDurationMinutes(slot.startTime, slot.endTime);
    const focusMins = planAccess.canCustomizeDurations ? clampDuration(slotMins, 5, 120) : settings.focusMinutes;
    setActiveSubjectId(subject.id);
    setStudyTopic(cell.topic || `${subject.name} (${slot.label || formatTime12h(slot.startTime)})`);
    setMode('focus');
    if (planAccess.canCustomizeDurations) {
      setSettings((prev) => ({ ...prev, focusMinutes: focusMins }));
    }
    const secs = focusMins * 60;
    setRemainingSeconds(secs);
    targetEndMsRef.current = Date.now() + secs * 1000;
    setIsRunning(true);
    setActiveTab('timer');
    showToast('success', `Started ${focusMins}-min Focus Timer for ${subject.name}!`);
  };

  const handlePrintTimetable = () => {
    if (!planAccess.canPrintTimetable) {
      showToast('upgrade', 'Print Timetable unlocks with Plus (₹49) or Pro (₹99) Plan.');
      return;
    }
    window.print();
  };

  const handleExportTimetableCsv = () => {
    if (!planAccess.canExportTimetable) {
      showToast('upgrade', 'Export Timetable (CSV) is a Pro Plan (₹99) benefit.');
      return;
    }
    const header = ['Time Slot', 'Label', ...DAYS.map((d) => d.full)];
    const rows = sortedSlots.map((slot) => {
      const timeRange = `${formatTime12h(slot.startTime)} - ${formatTime12h(slot.endTime)}`;
      const dayVals = DAYS.map((d) => {
        const entry = timetable.cells[`${slot.id}__${d.key}`];
        if (!entry) return '';
        const subj = timetable.subjects.find((s) => s.id === entry.subjectId);
        return subj ? `${subj.name}${entry.topic ? ` (${entry.topic})` : ''}` : '';
      });
      return [timeRange, slot.label, ...dayVals];
    });
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `niraj-study-timetable-${getTodayDateKey()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Weekly timetable exported as CSV.');
  };

  // --- Ring Progress & Theme ---

  const progressRatio = Math.max(0, Math.min(1, 1 - remainingSeconds / Math.max(1, totalDurationSeconds)));
  const ringRadius = 96;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

  const activeTheme =
    mode === 'focus'
      ? {
          ringStroke: '#2563EB',
          primaryBtn: 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20',
          accentText: 'text-blue-600 dark:text-blue-400',
          modeLabel: 'Deep Focus Session',
          Icon: Flame,
        }
      : mode === 'shortBreak'
        ? {
            ringStroke: '#059669',
            primaryBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20',
            accentText: 'text-emerald-600 dark:text-emerald-400',
            modeLabel: 'Short Break',
            Icon: Coffee,
          }
        : {
            ringStroke: '#D97706',
            primaryBtn: 'bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/20',
            accentText: 'text-amber-600 dark:text-amber-400',
            modeLabel: 'Long Break',
            Icon: Coffee,
          };

  const dailyGoalPct = Math.min(
    100,
    Math.round((dailyStats.focusedMinutes / Math.max(30, settings.dailyGoalMinutes)) * 100)
  );

  // Weekly planned minutes per subject from Timetable
  const weeklyPlannedBySubject = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const slot of timetable.slots) {
      const mins = calcSlotDurationMinutes(slot.startTime, slot.endTime);
      for (const day of DAYS) {
        const entry = timetable.cells[`${slot.id}__${day.key}`];
        if (entry && entry.sessionType !== 'break') {
          totals[entry.subjectId] = (totals[entry.subjectId] || 0) + mins;
        }
      }
    }
    return totals;
  }, [timetable]);

  const totalWeeklyPlannedMinutes = useMemo(
    () => Object.values(weeklyPlannedBySubject).reduce((sum, m) => sum + m, 0),
    [weeklyPlannedBySubject]
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header + Segmented Mode Switcher */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Student Focus Studio</span>
            <span aria-hidden="true">·</span>
            <span className="text-blue-600 dark:text-blue-400 font-semibold">{planAccess.tierName}</span>
            {effectivePlan !== 'pro' && (
              <>
                <span aria-hidden="true">·</span>
                <Link
                  to="/plans"
                  className="text-amber-600 dark:text-amber-400 font-semibold hover:underline inline-flex items-center gap-1"
                >
                  <span>Upgrade Plan</span>
                  <ArrowRight size={11} />
                </Link>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white text-balance">
            Pomodoro Study Timer &amp; Weekly Timetable
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Stay laser-focused with loud student completion music, subject-wise study blocks, and a structured row-and-column weekly timetable.
          </p>
        </div>

        {/* Interactive Segmented View Switcher */}
        <div
          role="tablist"
          aria-label="Study Planner Views"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#141824] border border-slate-200 dark:border-slate-800 self-start md:self-auto"
        >
          {(
            [
              { id: 'timer', label: 'Focus Timer', icon: Timer },
              { id: 'timetable', label: 'Weekly Timetable', icon: CalendarDays },
              { id: 'stats', label: 'Focus Stats', icon: BarChart3 },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#1f2638] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Toast Feedback Banner */}
      {toastMsg && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs sm:text-sm font-medium ${
            toastMsg.type === 'upgrade'
              ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
              : toastMsg.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'
                : 'bg-blue-50 dark:bg-blue-950/35 border-blue-200 dark:border-blue-800/70 text-blue-900 dark:text-blue-200'
          }`}
        >
          <span>{toastMsg.text}</span>
          <div className="flex items-center gap-2 shrink-0">
            {toastMsg.type === 'upgrade' && (
              <Link
                to="/plans"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold whitespace-nowrap"
              >
                <Crown size={12} />
                <span>View Plans</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              aria-label="Dismiss message"
              className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Loud Alarm Ringing Alert Banner */}
      {(isAlarmRinging || completionBanner) && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-emerald-600 text-white shadow-lg"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <BellRing size={20} className={isAlarmRinging ? 'animate-bounce' : ''} />
            </div>
            <div>
              <p className="text-sm sm:text-base font-extrabold">
                {isAlarmRinging ? 'Time Up! Student Celebration Alarm Playing' : 'Session Complete'}
              </p>
              <p className="text-xs sm:text-sm text-emerald-50 mt-0.5">
                {completionBanner || 'Great work staying focused!'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isAlarmRinging && (
              <button
                type="button"
                onClick={handleStopAlarm}
                className="px-4 py-2.5 rounded-xl bg-white text-emerald-700 font-bold text-xs sm:text-sm hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Stop Music
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                handleStopAlarm();
                setCompletionBanner(null);
                handleToggleRun();
              }}
              className="px-4 py-2.5 rounded-xl bg-emerald-900/40 hover:bg-emerald-900/60 border border-white/25 text-white font-bold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start {mode === 'focus' ? 'Focus' : 'Break'}
            </button>
          </div>
        </div>
      )}

      {/* ==================== TAB 1: ADVANCED POMODORO FOCUS TIMER ==================== */}
      {activeTab === 'timer' && (
        <div className="space-y-6">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Today&apos;s Focus</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {dailyStats.focusedMinutes} <span className="text-xs font-semibold text-slate-500">min</span>
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all"
                  style={{ width: `${dailyGoalPct}%` }}
                />
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Sessions Completed</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {dailyStats.completedFocusSessions}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Round {(cycleCount % settings.sessionsBeforeLongBreak) + 1} of {settings.sessionsBeforeLongBreak}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Today&apos;s Timetable</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {todayScheduleItems.length} <span className="text-xs font-semibold text-slate-500">slots</span>
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('timetable')}
                className="mt-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Open Schedule
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Alarm Music Volume</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {settings.soundEnabled ? `${Math.round(settings.alarmVolume * 100)}%` : 'Muted'}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                {ALARM_TUNES.find((t) => t.id === settings.alarmTune)?.name}
              </p>
            </div>
          </div>

          {/* Balanced Two-Column Timer Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Stage: Proportional Circular Dial + Primary Controls */}
            <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 flex flex-col items-center justify-between">
              {/* Mode Segmented Tabs */}
              <div
                role="tablist"
                aria-label="Pomodoro Phase"
                className="w-full grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800"
              >
                {(
                  [
                    { id: 'focus', label: 'Focus', mins: settings.focusMinutes },
                    { id: 'shortBreak', label: 'Short Break', mins: settings.shortBreakMinutes },
                    { id: 'longBreak', label: 'Long Break', mins: settings.longBreakMinutes },
                  ] as const
                ).map((tab) => {
                  const active = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleSwitchMode(tab.id)}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap truncate cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#1e2436] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.label} <span className="opacity-70 tabular-nums">({tab.mins}m)</span>
                    </button>
                  );
                })}
              </div>

              {/* Large Proportional Circular Dial */}
              <div className="my-7 relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
                <svg viewBox="0 0 220 220" className="w-full h-full -rotate-90" aria-hidden="true">
                  <circle
                    cx="110"
                    cy="110"
                    r={ringRadius}
                    fill="none"
                    strokeWidth="10"
                    className="stroke-slate-200 dark:stroke-slate-800"
                  />
                  <circle
                    cx="110"
                    cy="110"
                    r={ringRadius}
                    fill="none"
                    stroke={activeTheme.ringStroke}
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={strokeDashoffset}
                    style={{ transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                  <span className={`text-xs font-semibold ${activeTheme.accentText}`}>
                    {activeTheme.modeLabel}
                  </span>
                  <span
                    data-no-translate="true"
                    translate="no"
                    className="mt-1.5 font-mono text-5xl sm:text-[3.35rem] font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums leading-none notranslate"
                  >
                    {formatClock(remainingSeconds)}
                  </span>
                  <span className="mt-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 truncate max-w-[165px]">
                    {activeSubject ? activeSubject.name : 'General Study'}
                  </span>
                </div>
              </div>

              {/* Primary Playback Controls */}
              <div className="w-full space-y-3">
                <div className="flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label="Reset timer"
                    title="Reset timer"
                    className="inline-flex items-center justify-center w-12 h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                  >
                    <RotateCcw size={18} />
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleRun}
                    className={`flex-1 max-w-[200px] inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl font-bold text-sm transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer ${activeTheme.primaryBtn}`}
                  >
                    {isRunning ? (
                      <>
                        <Pause size={18} />
                        <span>Pause Session</span>
                      </>
                    ) : (
                      <>
                        <Play size={18} />
                        <span>Start Focus</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSkip}
                    aria-label="Skip to next phase"
                    title="Skip to next phase"
                    className="inline-flex items-center justify-center w-12 h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                  >
                    <SkipForward size={18} />
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
                  <button
                    type="button"
                    onClick={handleAddFiveMin}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    +5 Minutes
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
                    className="inline-flex items-center gap-1.5 font-semibold hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    {settings.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                    <span>{settings.soundEnabled ? 'Alarm On' : 'Alarm Muted'}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Right Deck: Subject Focus, Loud Student Alarm Music, Ambient Sound & Durations */}
            <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-6 space-y-6">
              {/* Subject & Study Goal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="active-subject-select"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
                  >
                    Study Subject (Synced with Timetable)
                  </label>
                  <select
                    id="active-subject-select"
                    value={activeSubject?.id || ''}
                    onChange={(e) => setActiveSubjectId(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  >
                    {timetable.subjects.map((subj) => (
                      <option key={subj.id} value={subj.id}>
                        {subj.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="study-topic-input"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
                  >
                    Chapter / Target Topic
                  </label>
                  <input
                    id="study-topic-input"
                    type="text"
                    value={studyTopic}
                    onChange={(e) => setStudyTopic(e.target.value.slice(0, 90))}
                    placeholder="e.g., Physics Ch. 4 Numericals"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
              </div>

              {/* Loud Student Completion Alarm Music Selector */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Music size={15} className="text-blue-600 dark:text-blue-400" />
                      <span>Completion Alarm Music (Loud &amp; Uplifting)</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Plays clearly when your study or break timer completes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleTestAlarm}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BellRing size={13} />
                    <span>{isAlarmRinging ? 'Stop Preview' : 'Test Loud Music'}</span>
                  </button>
                </div>

                {/* Volume Slider */}
                <div className="flex items-center gap-3">
                  <Volume2 size={15} className="text-slate-500 shrink-0" />
                  <label htmlFor="alarm-volume-range" className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    Alarm Volume: <span className="font-bold text-slate-900 dark:text-white tabular-nums">{Math.round(settings.alarmVolume * 100)}%</span>
                  </label>
                  <input
                    id="alarm-volume-range"
                    type="range"
                    min={25}
                    max={100}
                    step={5}
                    value={Math.round(settings.alarmVolume * 100)}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, alarmVolume: Number(e.target.value) / 100 }))
                    }
                    className="flex-1 accent-blue-600 cursor-pointer"
                  />
                </div>

                {/* 5 Student Alarm Tunes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ALARM_TUNES.map((tune, idx) => {
                    const locked = idx >= planAccess.maxAlarmTunes;
                    const selected = settings.alarmTune === tune.id;
                    return (
                      <button
                        key={tune.id}
                        type="button"
                        onClick={() => handleSelectTune(tune, idx)}
                        className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/35'
                            : locked
                              ? 'border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0f131f]/50 opacity-80'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0f131f] hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {tune.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {tune.subtitle}
                          </p>
                        </div>
                        {locked ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                            <Lock size={12} />
                            <span>Plus</span>
                          </span>
                        ) : selected ? (
                          <CheckCircle2 size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
                        ) : (
                          <Play size={13} className="text-slate-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pro Ambient Focus Soundscape */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Headphones size={14} className="text-indigo-500" />
                    <span>Background Study Focus Music</span>
                  </h3>
                  {!planAccess.canUseAmbientFocusMusic && (
                    <Link
                      to="/plans"
                      className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Crown size={11} />
                      <span>Pro Exclusive</span>
                    </Link>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {AMBIENT_SOUNDS.map((amb) => {
                    const locked = amb.id !== 'none' && !planAccess.canUseAmbientFocusMusic;
                    const active = settings.ambientSound === amb.id;
                    return (
                      <button
                        key={amb.id}
                        type="button"
                        onClick={() => handleSelectAmbient(amb.id)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all text-left cursor-pointer ${
                          active
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f131f] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate">{amb.name}</span>
                          {locked && <Lock size={11} className="text-amber-500 shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Presets & Custom Focus/Break Durations */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Focus &amp; Break Durations
                  </h3>
                  {!planAccess.canCustomizeDurations && (
                    <Link
                      to="/plans"
                      className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Lock size={11} />
                      <span>Custom Durations on Plus &amp; Pro</span>
                    </Link>
                  )}
                </div>

                {/* Quick Presets */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {QUICK_PRESETS.map((preset) => {
                    const locked = preset.tier === 'plus' && !planAccess.canCustomizeDurations;
                    const active =
                      settings.focusMinutes === preset.focus &&
                      settings.shortBreakMinutes === preset.shortBreak;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`h-10 px-3 rounded-xl border text-xs font-semibold tabular-nums transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f131f] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span>{preset.label} min</span>
                        {locked && <Lock size={11} className="text-amber-500" />}
                      </button>
                    );
                  })}
                </div>

                {/* Fine-grained Custom Duration Steppers */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(
                    [
                      { field: 'focusMinutes', label: 'Focus (m)', value: settings.focusMinutes, step: 5 },
                      { field: 'shortBreakMinutes', label: 'Short (m)', value: settings.shortBreakMinutes, step: 1 },
                      { field: 'longBreakMinutes', label: 'Long (m)', value: settings.longBreakMinutes, step: 5 },
                      { field: 'sessionsBeforeLongBreak', label: 'Rounds', value: settings.sessionsBeforeLongBreak, step: 1 },
                    ] as const
                  ).map((ctrl) => (
                    <div key={ctrl.field} className="space-y-1">
                      <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {ctrl.label}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateDuration(ctrl.field, ctrl.value - ctrl.step)}
                          aria-label={`Decrease ${ctrl.label}`}
                          className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f131f] flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer"
                        >
                          <Minus size={13} />
                        </button>
                        <div className="flex-1 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f131f] flex items-center justify-center font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                          {ctrl.value}
                        </div>
                        <button
                          type="button"
                          onClick={() => updateDuration(ctrl.field, ctrl.value + ctrl.step)}
                          aria-label={`Increase ${ctrl.label}`}
                          className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f131f] flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Today's Timetable Quick Strip below Timer */}
          {todayScheduleItems.length > 0 && (
            <section className="rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Today&apos;s Study Timetable ({DAYS.find((d) => d.key === todayDayKey)?.full})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click any scheduled subject to start its Pomodoro Focus Session immediately.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('timetable')}
                  className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Edit Full Timetable
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {todayScheduleItems.map(({ slot, cell, subject }) => {
                  const theme = getColorTheme(subject.color);
                  return (
                    <div
                      key={`${slot.id}__${todayDayKey}`}
                      className={`p-3.5 rounded-2xl border ${theme.bg} ${theme.border} flex flex-col justify-between gap-3`}
                    >
                      <div>
                        <p className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                          {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                        </p>
                        <p className={`mt-1 text-sm font-bold ${theme.text}`}>{subject.name}</p>
                        {cell.topic && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                            {cell.topic}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLaunchSlotInTimer(slot, cell, subject)}
                        className="w-full py-2 px-3 rounded-xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white hover:border-blue-500 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play size={12} />
                        <span>Start Focus</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ==================== TAB 2: PROPORTIONAL WEEKLY TIMETABLE (ROWS × COLUMNS) ==================== */}
      {activeTab === 'timetable' && (
        <div className="space-y-6">
          {/* Subjects Management Bar */}
          <section className="rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen size={17} className="text-blue-600 dark:text-blue-400" />
                  <span>My Subjects</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  {timetable.subjects.length} / {planAccess.maxSubjects} subjects ·{' '}
                  {(totalWeeklyPlannedMinutes / 60).toFixed(1)} hrs scheduled this week
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSubject((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Subject</span>
              </button>
            </div>

            {/* Active Subjects Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {timetable.subjects.map((subj) => {
                const theme = getColorTheme(subj.color);
                const plannedMins = weeklyPlannedBySubject[subj.id] || 0;
                return (
                  <div
                    key={subj.id}
                    className={`p-3.5 rounded-2xl border ${theme.bg} ${theme.border} flex items-start justify-between gap-2`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${theme.dot}`} />
                        <p className={`text-sm font-bold truncate ${theme.text}`}>{subj.name}</p>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 truncate">
                        {subj.note || `Target: ${subj.targetHoursPerWeek}h/week`}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                        Scheduled: {(plannedMins / 60).toFixed(1)} hrs / wk
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubject(subj.id)}
                      aria-label={`Remove ${subj.name}`}
                      title="Remove subject"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Add Custom Subject Inline Form */}
            {showAddSubject && (
              <form
                onSubmit={(e) => void handleAddSubject(e)}
                className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Subject Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newSubName}
                      onChange={(e) => setNewSubName(e.target.value.slice(0, 40))}
                      placeholder="e.g., Organic Chemistry"
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Note / Teacher (Optional)
                    </label>
                    <input
                      type="text"
                      value={newSubNote}
                      onChange={(e) => setNewSubNote(e.target.value.slice(0, 60))}
                      placeholder="e.g., NCERT + PYQs"
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Weekly Goal (Hours)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={newSubTargetHrs}
                      onChange={(e) => setNewSubTargetHrs(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Color Swatch Picker */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Color Tag:
                    </span>
                    {SUBJECT_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setNewSubColor(c.id)}
                        aria-label={`Select ${c.id} color`}
                        className={`w-6 h-6 rounded-full ${c.dot} transition-transform cursor-pointer ${
                          newSubColor === c.id ? 'ring-2 ring-offset-2 ring-blue-500 scale-110' : 'opacity-75 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddSubject(false)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Save Subject
                    </button>
                  </div>
                </div>

                {/* 1-Click Quick Student Subject Suggestions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Quick Add:
                  </span>
                  {QUICK_SUBJECT_SUGGESTIONS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => void handleQuickAddSuggestion(name)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      + {name}
                    </button>
                  ))}
                </div>
              </form>
            )}
          </section>

          {/* Timetable Grid Toolbar + Proportional Row & Column Matrix */}
          <section className="rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarDays size={17} className="text-blue-600 dark:text-blue-400" />
                  <span>Weekly Study Schedule (Timing Rows × Day Columns)</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {sortedSlots.length} / {planAccess.maxTimeSlots} timing rows · Tap any cell to assign a subject or click Play to start focus
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Week Grid / Single Day Mobile View Switch */}
                <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setTimetableView('week')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      timetableView === 'week'
                        ? 'bg-white dark:bg-[#1f2638] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Week Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimetableView('day')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      timetableView === 'day'
                        ? 'bg-white dark:bg-[#1f2638] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Day View
                  </button>
                </div>

                <button
                  type="button"
                  onClick={openAddSlotModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Clock size={13} />
                  <span>+ Add Time Slot</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintTimetable}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print</span>
                  {!planAccess.canPrintTimetable && <Lock size={11} className="text-amber-500" />}
                </button>

                <button
                  type="button"
                  onClick={handleExportTimetableCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download size={13} />
                  <span>CSV</span>
                  {!planAccess.canExportTimetable && <Lock size={11} className="text-amber-500" />}
                </button>
              </div>
            </div>

            {/* WEEK GRID VIEW (Rows = Time Slots, Columns = Mon–Sun) */}
            {timetableView === 'week' ? (
              <div className="overflow-x-auto -mx-2 px-2 pb-2">
                <table className="w-full min-w-[820px] border-separate border-spacing-1.5">
                  <thead>
                    <tr>
                      <th className="w-40 text-left px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-[#0f131f] text-xs font-bold text-slate-700 dark:text-slate-300 sticky left-0 z-10">
                        Timing / Slot
                      </th>
                      {DAYS.map((day) => {
                        const isToday = day.key === todayDayKey;
                        return (
                          <th
                            key={day.key}
                            className={`px-3 py-2.5 rounded-xl text-center text-xs font-bold ${
                              isToday
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-[#0f131f] text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <div>{day.short}</div>
                            {isToday && (
                              <div className="text-[10px] font-medium text-blue-100">Today</div>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedSlots.map((slot) => {
                      const mins = calcSlotDurationMinutes(slot.startTime, slot.endTime);
                      return (
                        <tr key={slot.id}>
                          {/* Row Header: Time Slot */}
                          <td className="align-top p-3 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200/80 dark:border-slate-800 sticky left-0 z-10">
                            <div className="font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                              {formatTime12h(slot.startTime)}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              to {formatTime12h(slot.endTime)}
                            </div>
                            <div className="mt-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate max-w-[130px]">
                              {slot.label || `${mins} min`}
                            </div>
                            <div className="mt-2 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditSlotModal(slot)}
                                aria-label="Edit time slot"
                                className="p-1 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                              >
                                <Edit3 size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSlot(slot.id)}
                                aria-label="Delete time slot"
                                className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>

                          {/* Day Columns */}
                          {DAYS.map((day) => {
                            const entry = timetable.cells[`${slot.id}__${day.key}`];
                            const subject = entry
                              ? timetable.subjects.find((s) => s.id === entry.subjectId)
                              : null;
                            const theme = subject ? getColorTheme(subject.color) : null;

                            return (
                              <td key={day.key} className="align-top p-0">
                                {entry && subject && theme ? (
                                  <div
                                    onClick={() => openCellEditor(slot.id, day.key)}
                                    className={`group min-h-[86px] p-2.5 rounded-xl border ${theme.bg} ${theme.border} flex flex-col justify-between gap-2 cursor-pointer transition-all hover:shadow-xs`}
                                  >
                                    <div>
                                      <p className={`text-xs font-bold leading-snug ${theme.text}`}>
                                        {subject.name}
                                      </p>
                                      {entry.topic && (
                                        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                                          {entry.topic}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex items-center justify-between gap-1 pt-1">
                                      <span className="text-[10px] font-semibold capitalize text-slate-500 dark:text-slate-400">
                                        {entry.sessionType}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleLaunchSlotInTimer(slot, entry, subject);
                                        }}
                                        title={`Start ${subject.name} Focus Timer`}
                                        aria-label={`Start ${subject.name} Focus Timer`}
                                        className="w-6 h-6 rounded-lg bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-700 flex items-center justify-center text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
                                      >
                                        <Play size={11} />
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openCellEditor(slot.id, day.key)}
                                    className="w-full min-h-[86px] rounded-xl border border-dashed border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                                  >
                                    <Plus size={14} />
                                    <span className="text-[10px] font-medium">Assign</span>
                                  </button>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              /* SINGLE DAY MOBILE-FRIENDLY VIEW */
              <div className="space-y-4">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {DAYS.map((day) => {
                    const active = selectedDayView === day.key;
                    return (
                      <button
                        key={day.key}
                        type="button"
                        onClick={() => setSelectedDayView(day.key)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {day.short}
                        {day.key === todayDayKey ? ' (Today)' : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  {sortedSlots.map((slot) => {
                    const entry = timetable.cells[`${slot.id}__${selectedDayView}`];
                    const subject = entry
                      ? timetable.subjects.find((s) => s.id === entry.subjectId)
                      : null;
                    const theme = subject ? getColorTheme(subject.color) : null;
                    return (
                      <div
                        key={slot.id}
                        className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          theme
                            ? `${theme.bg} ${theme.border}`
                            : 'bg-slate-50/70 dark:bg-[#0f131f] border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums shrink-0 pt-0.5">
                            <div>{formatTime12h(slot.startTime)}</div>
                            <div className="text-[11px] font-normal text-slate-500">
                              {formatTime12h(slot.endTime)}
                            </div>
                          </div>
                          <div>
                            {entry && subject && theme ? (
                              <>
                                <p className={`text-sm font-bold ${theme.text}`}>{subject.name}</p>
                                <p className="text-xs text-slate-600 dark:text-slate-400">
                                  {entry.topic || slot.label || 'Scheduled Study Block'} ·{' '}
                                  <span className="capitalize">{entry.sessionType}</span>
                                </p>
                              </>
                            ) : (
                              <>
                                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                                  Open Slot
                                </p>
                                <p className="text-xs text-slate-400">{slot.label}</p>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => openCellEditor(slot.id, selectedDayView)}
                            className="px-3 py-2 rounded-xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            {entry ? 'Edit' : 'Assign Subject'}
                          </button>
                          {entry && subject && (
                            <button
                              type="button"
                              onClick={() => handleLaunchSlotInTimer(slot, entry, subject)}
                              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Play size={12} />
                              <span>Start</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 3: FOCUS ANALYTICS & PLAN TIER COMPARISON ==================== */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Subject Focus Breakdown */}
            <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Subject-Wise Focus &amp; Weekly Plan
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Compare today&apos;s completed Pomodoro minutes against your weekly timetable targets.
                  </p>
                </div>
                {!planAccess.canViewDetailedAnalytics && (
                  <Link
                    to="/plans"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-bold whitespace-nowrap"
                  >
                    <Crown size={12} />
                    <span>Pro Analytics</span>
                  </Link>
                )}
              </div>

              <div className="space-y-4">
                {timetable.subjects.map((subj) => {
                  const theme = getColorTheme(subj.color);
                  const todayMins = dailyStats.bySubjectMinutes[subj.name] || 0;
                  const weeklyMins = weeklyPlannedBySubject[subj.id] || 0;
                  const targetMins = subj.targetHoursPerWeek * 60;
                  const pct = Math.min(100, Math.round((weeklyMins / Math.max(60, targetMins)) * 100));
                  return (
                    <div key={subj.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${theme.dot}`} />
                          {subj.name}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          Today: <strong className="text-slate-900 dark:text-white">{todayMins}m</strong> · Plan:{' '}
                          {(weeklyMins / 60).toFixed(1)}h / {subj.targetHoursPerWeek}h
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${theme.dot} transition-all`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Free / Plus / Pro Feature Comparison for Focus & Timetable */}
            <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles size={16} className="text-amber-500" />
                  <span>Plan Benefits</span>
                </h2>
                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  Active: {effectivePlan.toUpperCase()}
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200/80 dark:border-slate-800">
                  <p className="font-bold text-slate-900 dark:text-white">Free Plan</p>
                  <p className="text-slate-600 dark:text-slate-400 mt-1">
                    25/5 Pomodoro Timer · 2 Loud Student Alarm Tunes · Starter Timetable (4 Subjects &amp; 4 Time Slots)
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-800/60">
                  <p className="font-bold text-blue-900 dark:text-blue-200">Plus Plan (₹49/mo)</p>
                  <p className="text-blue-800/80 dark:text-blue-300/80 mt-1">
                    Custom Focus/Break Durations · All 5 Loud Student Alarm Melodies · Unlimited 7-Day Subjects &amp; Time Slots · Print Timetable
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/60">
                  <p className="font-bold text-amber-900 dark:text-amber-200">Pro Plan (₹99/mo)</p>
                  <p className="text-amber-800/85 dark:text-amber-300/85 mt-1">
                    Everything in Plus + Background Study Focus Music (Lo-Fi, Rain, Alpha) · Detailed Subject Analytics · CSV Timetable Export
                  </p>
                </div>
              </div>

              {effectivePlan !== 'pro' && (
                <Link
                  to="/plans"
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all"
                >
                  <Crown size={15} />
                  <span>Upgrade Membership Plan</span>
                </Link>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ADD / EDIT TIME SLOT ROW ==================== */}
      {showSlotModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingSlotId ? 'Edit Time Slot Row' : 'Add Time Slot Row'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSlotModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveSlot} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    required
                    value={slotStart}
                    onChange={(e) => setSlotStart(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    required
                    value={slotEnd}
                    onChange={(e) => setSlotEnd(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Slot Label (Optional)
                </label>
                <input
                  type="text"
                  value={slotLabel}
                  onChange={(e) => setSlotLabel(e.target.value.slice(0, 40))}
                  placeholder="e.g., Morning Revision / Night Practice"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSlotModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  {editingSlotId ? 'Update Slot' : 'Add Slot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ASSIGN SUBJECT TO TIMETABLE CELL ==================== */}
      {editingCell && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Assign Study Subject
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {DAYS.find((d) => d.key === editingCell.day)?.full} ·{' '}
                  {(() => {
                    const sl = timetable.slots.find((s) => s.id === editingCell.slotId);
                    return sl ? `${formatTime12h(sl.startTime)} – ${formatTime12h(sl.endTime)}` : '';
                  })()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCell} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Select Subject
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                  {timetable.subjects.map((subj) => {
                    const theme = getColorTheme(subj.color);
                    const selected = cellSubjectId === subj.id;
                    return (
                      <button
                        key={subj.id}
                        type="button"
                        onClick={() => setCellSubjectId(subj.id)}
                        className={`p-2.5 rounded-xl border text-left text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                          selected
                            ? `${theme.bg} ${theme.border} ${theme.text} ring-2 ring-blue-500/40`
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f131f] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${theme.dot}`} />
                        <span className="truncate">{subj.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Chapter / Topic (Optional)
                </label>
                <input
                  type="text"
                  value={cellTopic}
                  onChange={(e) => setCellTopic(e.target.value.slice(0, 60))}
                  placeholder="e.g., Chapter 3 Exercise + Notes"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Session Type
                  </label>
                  <select
                    value={cellType}
                    onChange={(e) => setCellType(e.target.value as SlotSessionType)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="study">Deep Study</option>
                    <option value="revision">Revision</option>
                    <option value="practice">Practice / Mock</option>
                    <option value="break">Rest / Break</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Apply To Days
                  </label>
                  <select
                    value={cellApplyScope}
                    onChange={(e) => setCellApplyScope(e.target.value as 'single' | 'weekdays' | 'all')}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="single">Only {DAYS.find((d) => d.key === editingCell.day)?.short}</option>
                    <option value="weekdays">Mon – Sat</option>
                    <option value="all">All 7 Days</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                {timetable.cells[`${editingCell.slotId}__${editingCell.day}`] ? (
                  <button
                    type="button"
                    onClick={handleClearCell}
                    className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                  >
                    Clear Cell
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCell(null)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Save Slot
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
