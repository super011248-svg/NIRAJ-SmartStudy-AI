import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  CheckCircle2,
  Timer,
  Coffee,
  Flame,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

type PomodoroMode = 'focus' | 'shortBreak' | 'longBreak';

interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
  autoStartNext: boolean;
  soundEnabled: boolean;
}

interface PomodoroDailyStats {
  dateKey: string;
  completedFocusSessions: number;
  focusedMinutes: number;
}

interface PersistedPomodoroState {
  settings: PomodoroSettings;
  mode: PomodoroMode;
  remainingSeconds: number;
  isRunning: boolean;
  targetEndMs: number | null;
  cycleCount: number;
  studyGoal: string;
  dailyStats: PomodoroDailyStats;
}

const STORAGE_KEY = 'niraj_pomodoro_timer_v1';

const DEFAULT_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
  autoStartNext: false,
  soundEnabled: true,
};

const QUICK_PRESETS: Array<{
  id: string;
  label: string;
  focus: number;
  shortBreak: number;
  longBreak: number;
}> = [
  { id: 'classic', label: '25 / 5', focus: 25, shortBreak: 5, longBreak: 15 },
  { id: 'deep', label: '50 / 10', focus: 50, shortBreak: 10, longBreak: 20 },
  { id: 'exam', label: '45 / 15', focus: 45, shortBreak: 15, longBreak: 25 },
  { id: 'sprint', label: '15 / 3', focus: 15, shortBreak: 3, longBreak: 10 },
];

function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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

function playPomodoroChime(kind: 'focusDone' | 'breakDone'): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime + 0.02;
    const notes =
      kind === 'focusDone'
        ? [
            { freq: 523.25, t: 0, dur: 0.36, gain: 0.16 }, // C5
            { freq: 659.25, t: 0.14, dur: 0.4, gain: 0.18 }, // E5
            { freq: 783.99, t: 0.28, dur: 0.68, gain: 0.2 }, // G5
          ]
        : [
            { freq: 587.33, t: 0, dur: 0.3, gain: 0.15 }, // D5
            { freq: 880.0, t: 0.15, dur: 0.55, gain: 0.18 }, // A5
          ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.t);
      g.gain.setValueAtTime(0.0001, now + n.t);
      g.gain.linearRampToValueAtTime(n.gain, now + n.t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.dur + 0.05);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1400);
  } catch {
    // Audio playback unavailable or blocked
  }
}

function loadInitialState(): PersistedPomodoroState {
  const today = getTodayDateKey();
  const fallback: PersistedPomodoroState = {
    settings: { ...DEFAULT_SETTINGS },
    mode: 'focus',
    remainingSeconds: DEFAULT_SETTINGS.focusMinutes * 60,
    isRunning: false,
    targetEndMs: null,
    cycleCount: 0,
    studyGoal: '',
    dailyStats: {
      dateKey: today,
      completedFocusSessions: 0,
      focusedMinutes: 0,
    },
  };

  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedPomodoroState>;
    const rawSettings = parsed.settings || ({} as Partial<PomodoroSettings>);
    const settings: PomodoroSettings = {
      focusMinutes: clampDuration(
        Number(rawSettings.focusMinutes ?? DEFAULT_SETTINGS.focusMinutes),
        1,
        120
      ),
      shortBreakMinutes: clampDuration(
        Number(rawSettings.shortBreakMinutes ?? DEFAULT_SETTINGS.shortBreakMinutes),
        1,
        45
      ),
      longBreakMinutes: clampDuration(
        Number(rawSettings.longBreakMinutes ?? DEFAULT_SETTINGS.longBreakMinutes),
        5,
        60
      ),
      sessionsBeforeLongBreak: clampDuration(
        Number(rawSettings.sessionsBeforeLongBreak ?? DEFAULT_SETTINGS.sessionsBeforeLongBreak),
        2,
        6
      ),
      autoStartNext: Boolean(rawSettings.autoStartNext),
      soundEnabled: rawSettings.soundEnabled !== false,
    };

    const mode: PomodoroMode =
      parsed.mode === 'shortBreak' || parsed.mode === 'longBreak' ? parsed.mode : 'focus';

    const dailyStats: PomodoroDailyStats =
      parsed.dailyStats && parsed.dailyStats.dateKey === today
        ? {
            dateKey: today,
            completedFocusSessions: Math.max(0, Number(parsed.dailyStats.completedFocusSessions) || 0),
            focusedMinutes: Math.max(0, Number(parsed.dailyStats.focusedMinutes) || 0),
          }
        : {
            dateKey: today,
            completedFocusSessions: 0,
            focusedMinutes: 0,
          };

    let isRunning = Boolean(parsed.isRunning);
    let targetEndMs = typeof parsed.targetEndMs === 'number' ? parsed.targetEndMs : null;
    let remainingSeconds =
      typeof parsed.remainingSeconds === 'number' && parsed.remainingSeconds >= 0
        ? Math.floor(parsed.remainingSeconds)
        : getDurationSeconds(mode, settings);

    if (isRunning && targetEndMs) {
      const diffSec = Math.ceil((targetEndMs - Date.now()) / 1000);
      if (diffSec > 0) {
        remainingSeconds = diffSec;
      } else {
        // Timer elapsed while away; reset cleanly to paused at full duration of current mode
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
      studyGoal: typeof parsed.studyGoal === 'string' ? parsed.studyGoal.slice(0, 80) : '',
      dailyStats,
    };
  } catch {
    return fallback;
  }
}

export const PomodoroTimerWidget: React.FC = () => {
  const initial = useMemo(() => loadInitialState(), []);

  const [settings, setSettings] = useState<PomodoroSettings>(initial.settings);
  const [mode, setMode] = useState<PomodoroMode>(initial.mode);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(initial.remainingSeconds);
  const [isRunning, setIsRunning] = useState<boolean>(initial.isRunning);
  const [cycleCount, setCycleCount] = useState<number>(initial.cycleCount);
  const [studyGoal, setStudyGoal] = useState<string>(initial.studyGoal);
  const [dailyStats, setDailyStats] = useState<PomodoroDailyStats>(initial.dailyStats);
  const [showCustomize, setShowCustomize] = useState<boolean>(false);
  const [completionNotice, setCompletionNotice] = useState<string | null>(null);

  const targetEndMsRef = useRef<number | null>(initial.targetEndMs);
  const originalTitleRef = useRef<string | null>(null);

  const totalDurationSeconds = useMemo(
    () => Math.max(60, getDurationSeconds(mode, settings)),
    [mode, settings]
  );

  // Persist timer & preferences to localStorage so state survives route switches
  useEffect(() => {
    try {
      const payload: PersistedPomodoroState = {
        settings,
        mode,
        remainingSeconds,
        isRunning,
        targetEndMs: isRunning ? targetEndMsRef.current : null,
        cycleCount,
        studyGoal,
        dailyStats,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [settings, mode, remainingSeconds, isRunning, cycleCount, studyGoal, dailyStats]);

  // Reflect active countdown in document title while running
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (originalTitleRef.current === null) {
      originalTitleRef.current = document.title;
    }
    if (isRunning) {
      const label =
        mode === 'focus' ? 'Focus' : mode === 'shortBreak' ? 'Short Break' : 'Long Break';
      document.title = `${formatClock(remainingSeconds)} · ${label} — NIRAJ SmartStudy AI`;
    } else if (originalTitleRef.current) {
      document.title = originalTitleRef.current;
    }
    return () => {
      if (originalTitleRef.current) {
        document.title = originalTitleRef.current;
      }
    };
  }, [isRunning, mode, remainingSeconds]);

  const handlePhaseComplete = useCallback(
    (completedMode: PomodoroMode, fromNaturalFinish: boolean) => {
      const today = getTodayDateKey();
      let nextMode: PomodoroMode = 'focus';
      let nextCycle = cycleCount;

      if (completedMode === 'focus') {
        nextCycle = cycleCount + 1;
        setCycleCount(nextCycle);

        if (fromNaturalFinish) {
          setDailyStats((prev) => {
            const base =
              prev.dateKey === today
                ? prev
                : { dateKey: today, completedFocusSessions: 0, focusedMinutes: 0 };
            return {
              dateKey: today,
              completedFocusSessions: base.completedFocusSessions + 1,
              focusedMinutes: base.focusedMinutes + settings.focusMinutes,
            };
          });
        }

        const isLongBreakTurn = nextCycle % settings.sessionsBeforeLongBreak === 0;
        nextMode = isLongBreakTurn ? 'longBreak' : 'shortBreak';

        if (fromNaturalFinish) {
          if (settings.soundEnabled) playPomodoroChime('focusDone');
          setCompletionNotice(
            isLongBreakTurn
              ? `Great focus block! Time for a ${settings.longBreakMinutes}-min long break.`
              : `Focus complete! Enjoy a ${settings.shortBreakMinutes}-min short break.`
          );
        }
      } else {
        nextMode = 'focus';
        if (fromNaturalFinish) {
          if (settings.soundEnabled) playPomodoroChime('breakDone');
          setCompletionNotice('Break complete — ready for your next focus session.');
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
    [cycleCount, settings]
  );

  // Drift-free 250ms ticker using wall-clock timestamp
  const remainingSecondsRef = useRef<number>(remainingSeconds);
  remainingSecondsRef.current = remainingSeconds;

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
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [isRunning, mode, handlePhaseComplete]);

  const handleToggleRun = () => {
    setCompletionNotice(null);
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
    targetEndMsRef.current = null;
    setIsRunning(false);
    setCompletionNotice(null);
    setRemainingSeconds(getDurationSeconds(mode, settings));
  };

  const handleSwitchMode = (nextMode: PomodoroMode) => {
    targetEndMsRef.current = null;
    setIsRunning(false);
    setCompletionNotice(null);
    setMode(nextMode);
    setRemainingSeconds(getDurationSeconds(nextMode, settings));
  };

  const handleSkip = () => {
    setCompletionNotice(null);
    handlePhaseComplete(mode, false);
  };

  const handleExtendFiveMinutes = () => {
    const added = 5 * 60;
    setRemainingSeconds((prev) => {
      const next = prev + added;
      if (isRunning) {
        targetEndMsRef.current = Date.now() + next * 1000;
      }
      return next;
    });
  };

  const updateDurationSetting = (
    field: 'focusMinutes' | 'shortBreakMinutes' | 'longBreakMinutes' | 'sessionsBeforeLongBreak',
    rawValue: number
  ) => {
    const limits: Record<typeof field, [number, number]> = {
      focusMinutes: [1, 120],
      shortBreakMinutes: [1, 45],
      longBreakMinutes: [5, 60],
      sessionsBeforeLongBreak: [2, 6],
    };
    const [min, max] = limits[field];
    const nextVal = clampDuration(rawValue, min, max);

    setSettings((prev) => {
      const updated = { ...prev, [field]: nextVal };
      if (!isRunning) {
        if (
          (field === 'focusMinutes' && mode === 'focus') ||
          (field === 'shortBreakMinutes' && mode === 'shortBreak') ||
          (field === 'longBreakMinutes' && mode === 'longBreak')
        ) {
          setRemainingSeconds(nextVal * 60);
        }
      }
      return updated;
    });
  };

  const applyPreset = (preset: (typeof QUICK_PRESETS)[number]) => {
    const updated: PomodoroSettings = {
      ...settings,
      focusMinutes: preset.focus,
      shortBreakMinutes: preset.shortBreak,
      longBreakMinutes: preset.longBreak,
    };
    setSettings(updated);
    targetEndMsRef.current = null;
    setIsRunning(false);
    setCompletionNotice(null);
    setRemainingSeconds(getDurationSeconds(mode, updated));
  };

  const handleResetDefaults = () => {
    setSettings({ ...DEFAULT_SETTINGS });
    targetEndMsRef.current = null;
    setIsRunning(false);
    setCompletionNotice(null);
    setRemainingSeconds(getDurationSeconds(mode, DEFAULT_SETTINGS));
  };

  // Visual progress calculation for SVG circular ring
  const progressRatio = Math.max(
    0,
    Math.min(1, 1 - remainingSeconds / Math.max(1, totalDurationSeconds))
  );
  const ringRadius = 74;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

  const activeTheme =
    mode === 'focus'
      ? {
          ringStroke: '#2563EB',
          ringTrack: 'stroke-slate-200 dark:stroke-slate-800',
          primaryBtn:
            'bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20',
          accentText: 'text-blue-600 dark:text-blue-400',
          modeLabel: 'Focus Session',
          Icon: Flame,
        }
      : mode === 'shortBreak'
        ? {
            ringStroke: '#059669',
            ringTrack: 'stroke-slate-200 dark:stroke-slate-800',
            primaryBtn:
              'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20',
            accentText: 'text-emerald-600 dark:text-emerald-400',
            modeLabel: 'Short Break',
            Icon: Coffee,
          }
        : {
            ringStroke: '#D97706',
            ringTrack: 'stroke-slate-200 dark:stroke-slate-800',
            primaryBtn:
              'bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/20',
            accentText: 'text-amber-600 dark:text-amber-400',
            modeLabel: 'Long Break',
            Icon: Coffee,
          };

  const activePresetId = QUICK_PRESETS.find(
    (p) =>
      p.focus === settings.focusMinutes &&
      p.shortBreak === settings.shortBreakMinutes &&
      p.longBreak === settings.longBreakMinutes
  )?.id;

  const currentRoundInSet = (cycleCount % settings.sessionsBeforeLongBreak) + 1;

  return (
    <section
      aria-label="Pomodoro Study Timer"
      className="rounded-3xl bg-white dark:bg-[#141824] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-sm"
    >
      {/* Top Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800/80">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Timer size={18} className={activeTheme.accentText} />
            <h3 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Pomodoro Study Timer
            </h3>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{dailyStats.completedFocusSessions} sessions today</span>
            <span aria-hidden="true">·</span>
            <span>{dailyStats.focusedMinutes} min focused</span>
            <span aria-hidden="true">·</span>
            <span>
              Round {currentRoundInSet}/{settings.sessionsBeforeLongBreak}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
            }
            aria-label={settings.soundEnabled ? 'Mute timer chime' : 'Enable timer chime'}
            title={settings.soundEnabled ? 'Bell Sound On' : 'Bell Sound Off'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer"
          >
            {settings.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          <button
            type="button"
            onClick={() => setShowCustomize((v) => !v)}
            aria-expanded={showCustomize}
            className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showCustomize
                ? 'border-blue-500/60 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <SlidersHorizontal size={14} />
            <span>Customize</span>
            {showCustomize ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {/* Main Balanced Two-Column Timer Layout */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Precision Circular Dial + Primary Controls */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center">
            <svg
              viewBox="0 0 180 180"
              className="w-full h-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="90"
                cy="90"
                r={ringRadius}
                fill="none"
                strokeWidth="8"
                className={activeTheme.ringTrack}
              />
              <circle
                cx="90"
                cy="90"
                r={ringRadius}
                fill="none"
                stroke={activeTheme.ringStroke}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <span className={`text-xs font-semibold ${activeTheme.accentText}`}>
                {activeTheme.modeLabel}
              </span>
              <span
                data-no-translate="true"
                translate="no"
                className="mt-1 font-mono text-4xl sm:text-[2.6rem] font-bold tracking-tight text-slate-900 dark:text-white tabular-nums leading-none notranslate"
              >
                {formatClock(remainingSeconds)}
              </span>
              <span className="mt-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isRunning ? 'In progress' : 'Paused'}
              </span>
            </div>
          </div>

          {/* Primary Playback Controls */}
          <div className="mt-4 flex items-center justify-center gap-2.5 w-full">
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset timer"
              title="Reset current timer"
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600 transition-colors shrink-0 cursor-pointer"
            >
              <RotateCcw size={16} />
            </button>

            <button
              type="button"
              onClick={handleToggleRun}
              className={`inline-flex items-center justify-center gap-2 min-w-[136px] h-11 px-5 rounded-xl font-bold text-sm transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer ${activeTheme.primaryBtn}`}
            >
              {isRunning ? (
                <>
                  <Pause size={16} />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play size={16} />
                  <span>Start</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleSkip}
              aria-label="Skip to next phase"
              title="Skip to next phase"
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600 transition-colors shrink-0 cursor-pointer"
            >
              <SkipForward size={16} />
            </button>
          </div>
        </div>

        {/* Right: Mode Switcher, Task Focus, Presets & Cycle Progress */}
        <div className="lg:col-span-7 space-y-4">
          {/* Interactive Segmented Mode Tabs */}
          <div
            role="tablist"
            aria-label="Timer Mode"
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800"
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
                  className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap truncate cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#1e2436] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}{' '}
                  <span className="opacity-70 tabular-nums">({tab.mins}m)</span>
                </button>
              );
            })}
          </div>

          {/* Current Focus Topic Input */}
          <div>
            <label
              htmlFor="pomodoro-study-goal"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Current study target
            </label>
            <input
              id="pomodoro-study-goal"
              type="text"
              value={studyGoal}
              onChange={(e) => setStudyGoal(e.target.value.slice(0, 80))}
              placeholder="e.g., Physics Ch. 4 numericals or Indian Polity notes"
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0f131f] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Quick Duration Presets + +5m Boost */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium">Quick Focus / Break Presets</span>
              <button
                type="button"
                onClick={handleExtendFiveMinutes}
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                +5 min
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUICK_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`h-10 px-3 rounded-xl border text-xs font-semibold tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f131f] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {preset.label} min
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cycle Progress Segments (Clean Horizontal Bar Indicators) */}
          <div className="pt-1 flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Long break cycle
            </span>
            <div className="flex items-center gap-1.5 flex-1 max-w-[200px]">
              {Array.from({ length: settings.sessionsBeforeLongBreak }).map((_, idx) => {
                const completedInCycle = cycleCount % settings.sessionsBeforeLongBreak;
                const isDone = idx < completedInCycle;
                const isCurrent = idx === completedInCycle && mode === 'focus';
                return (
                  <span
                    key={idx}
                    aria-hidden="true"
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      isDone
                        ? 'bg-emerald-500'
                        : isCurrent
                          ? 'bg-blue-600 dark:bg-blue-400'
                          : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                );
              })}
            </div>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
              {cycleCount % settings.sessionsBeforeLongBreak}/{settings.sessionsBeforeLongBreak}
            </span>
          </div>

          {completionNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-medium text-emerald-700 dark:text-emerald-300"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 size={15} className="shrink-0" />
                <span className="truncate">{completionNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setCompletionNotice(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-semibold shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Expandable Custom Durations Panel */}
      {showCustomize && (
        <div className="mt-5 pt-5 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Custom Focus &amp; Break Durations
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adjust session lengths to match your subject or exam timetable.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset defaults
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {(
              [
                {
                  field: 'focusMinutes',
                  label: 'Focus (min)',
                  value: settings.focusMinutes,
                  min: 1,
                  max: 120,
                  step: 5,
                },
                {
                  field: 'shortBreakMinutes',
                  label: 'Short Break (min)',
                  value: settings.shortBreakMinutes,
                  min: 1,
                  max: 45,
                  step: 1,
                },
                {
                  field: 'longBreakMinutes',
                  label: 'Long Break (min)',
                  value: settings.longBreakMinutes,
                  min: 5,
                  max: 60,
                  step: 5,
                },
                {
                  field: 'sessionsBeforeLongBreak',
                  label: 'Rounds / Long Break',
                  value: settings.sessionsBeforeLongBreak,
                  min: 2,
                  max: 6,
                  step: 1,
                },
              ] as const
            ).map((ctrl) => (
              <div key={ctrl.field} className="space-y-1.5">
                <label
                  htmlFor={`pomodoro-${ctrl.field}`}
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  {ctrl.label}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Decrease ${ctrl.label}`}
                    onClick={() => updateDurationSetting(ctrl.field, ctrl.value - ctrl.step)}
                    className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f131f] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 shrink-0 cursor-pointer"
                  >
                    <Minus size={14} />
                  </button>
                  <input
                    id={`pomodoro-${ctrl.field}`}
                    type="number"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={ctrl.value}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      if (Number.isFinite(parsed)) {
                        updateDurationSetting(ctrl.field, parsed);
                      }
                    }}
                    className="w-full h-10 px-2 text-center font-mono text-sm font-bold tabular-nums rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f131f] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                  />
                  <button
                    type="button"
                    aria-label={`Increase ${ctrl.label}`}
                    onClick={() => updateDurationSetting(ctrl.field, ctrl.value + ctrl.step)}
                    className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f131f] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 shrink-0 cursor-pointer"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={settings.autoStartNext}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, autoStartNext: e.target.checked }))
                }
                className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
              />
              <span>Auto-start next break &amp; focus session</span>
            </label>

            <button
              type="button"
              onClick={() => setShowCustomize(false)}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
