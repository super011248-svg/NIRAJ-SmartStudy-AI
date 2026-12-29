import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Check, Gamepad2, Layers, Pencil, X } from 'lucide-react';
import { FLASHCARD_CLASSES, type FlashcardClassLevel } from '../data/flashcardDecks';
import {
  FLASHCARDS_UPDATED_EVENT,
  getFlashcardStats,
  setDailyFlashcardGoal,
  setExamCountdown,
  setSelectedFlashcardClass,
  type FlashcardStats,
} from '../lib/flashcardsStore';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { getExamTargetShortLabel, useExamMode } from '../lib/ExamModeContext';

const GOAL_OPTIONS = [5, 10, 20, 30];

export const DailyGoalWidget: React.FC = () => {
  const [stats, setStats] = useState<FlashcardStats>(() => getFlashcardStats());
  const [editingCountdown, setEditingCountdown] = useState(false);
  const [draftName, setDraftName] = useState(stats.examName);
  const [draftDate, setDraftDate] = useState(stats.targetDate);

  const { currentBadge, badgeProgressPercent, quizzesCompleted, avgQuizAccuracy } = useUsageLimits();
  const { examModeEnabled, targetExam } = useExamMode();

  useEffect(() => {
    const refresh = () => setStats(getFlashcardStats());
    window.addEventListener(FLASHCARDS_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(FLASHCARDS_UPDATED_EVENT, refresh);
  }, []);

  const ringRadius = 30;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (Math.min(100, stats.goalPercent) / 100) * ringCircumference;

  const handleSaveCountdown = (e: React.FormEvent) => {
    e.preventDefault();
    const next = setExamCountdown({ examName: draftName, targetDate: draftDate });
    setStats(getFlashcardStats(next));
    setEditingCountdown(false);
  };

  const handleSelectGoal = (goal: number) => {
    const next = setDailyFlashcardGoal(goal);
    setStats(getFlashcardStats(next));
  };

  const handleSelectClass = (cls: FlashcardClassLevel) => {
    const next = setSelectedFlashcardClass(cls);
    setStats(getFlashcardStats(next, cls));
  };

  const activeClassMeta =
    FLASHCARD_CLASSES.find((c) => c.id === stats.selectedClass) || FLASHCARD_CLASSES[0];
  const examLabel = examModeEnabled
    ? getExamTargetShortLabel(targetExam)
    : stats.examName;

  const masteryPct =
    stats.classTotalCards > 0
      ? Math.round((stats.masteredCount / stats.classTotalCards) * 100)
      : 0;

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f172a] via-[#132142] to-[#0a1020] text-white border border-slate-700/70 dark:border-slate-800 shadow-lg shadow-slate-900/15 dark:shadow-black/35">
      {/* Subtle architectural diagonal grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.85) 1px, transparent 0)',
          backgroundSize: '20px 20px',
        }}
      />
      {/* Restrained sapphire & gold ambient light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full blur-3xl opacity-35"
        style={{ background: 'radial-gradient(circle, rgba(56,189,248,0.55) 0%, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 w-60 h-60 rounded-full blur-3xl opacity-20"
        style={{ background: 'radial-gradient(circle, rgba(251,191,36,0.55) 0%, transparent 70%)' }}
      />

      <div className="relative z-10 p-5 sm:p-6 space-y-4 sm:space-y-5">
        {/* Top Row: Class Switcher + Compact Countdown */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl bg-white/10 backdrop-blur-xs border border-white/10">
            {FLASHCARD_CLASSES.map((cls) => {
              const active = stats.selectedClass === cls.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => handleSelectClass(cls.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {cls.id === 'competitive' ? 'GK & Exams' : cls.label}
                </button>
              );
            })}
          </div>

          {!editingCountdown ? (
            <button
              type="button"
              onClick={() => {
                setDraftName(stats.examName);
                setDraftDate(stats.targetDate);
                setEditingCountdown(true);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap"
            >
              <Calendar size={13} className="text-amber-400 shrink-0" />
              <span className="truncate max-w-[110px]">{examLabel}</span>
              <span aria-hidden="true" className="text-white/30">·</span>
              <span className="font-bold text-white tabular-nums">
                {stats.daysUntilExam !== null ? `${stats.daysUntilExam}d left` : 'Set date'}
              </span>
              <Pencil size={11} className="opacity-60 shrink-0" />
            </button>
          ) : (
            <form onSubmit={handleSaveCountdown} className="flex items-center gap-1.5 flex-wrap">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Exam"
                maxLength={40}
                className="w-24 sm:w-28 px-2 py-1 rounded-lg bg-white/10 border border-white/20 text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <input
                type="date"
                value={draftDate}
                onChange={(e) => setDraftDate(e.target.value)}
                className="px-2 py-1 rounded-lg bg-white/10 border border-white/20 text-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <button
                type="submit"
                aria-label="Save exam countdown"
                className="p-1.5 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 transition-colors"
              >
                <Check size={13} />
              </button>
              <button
                type="button"
                aria-label="Cancel editing countdown"
                onClick={() => setEditingCountdown(false)}
                className="p-1.5 rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 transition-colors"
              >
                <X size={13} />
              </button>
            </form>
          )}
        </div>

        {/* Middle Hero Split: Copy Left + Ring Right */}
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300">
              <Layers size={14} className="shrink-0" />
              <span>Smart Flashcards · {activeClassMeta.labelHi}</span>
            </div>
            <h3 className="text-2xl sm:text-[30px] font-bold tracking-tight leading-tight text-white text-balance">
              {stats.goalPercent >= 100
                ? 'Daily goal complete!'
                : `${stats.dueTodayCount} cards to review`}
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 tabular-nums">
              {stats.masteredCount}/{stats.classTotalCards} mastered ({masteryPct}%) · Lvl{' '}
              {currentBadge.level} ({badgeProgressPercent}%)
              {quizzesCompleted > 0 ? ` · ${Math.round(avgQuizAccuracy)}% avg` : ''}
            </p>
          </div>

          {/* Crisp Progress Ring Right */}
          <div className="relative w-[78px] h-[78px] sm:w-[92px] sm:h-[92px] shrink-0">
            <svg viewBox="0 0 76 76" className="w-full h-full -rotate-90" aria-hidden="true">
              <defs>
                <linearGradient id="flashHeroRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={stats.goalPercent >= 100 ? '#34d399' : '#38bdf8'} />
                  <stop offset="100%" stopColor={stats.goalPercent >= 100 ? '#10b981' : '#fbbf24'} />
                </linearGradient>
              </defs>
              <circle
                cx="38"
                cy="38"
                r={ringRadius}
                fill="none"
                strokeWidth="6"
                stroke="rgba(255,255,255,0.12)"
              />
              <circle
                cx="38"
                cy="38"
                r={ringRadius}
                fill="none"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                stroke="url(#flashHeroRingGrad)"
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
              <span className="text-base sm:text-lg font-extrabold text-white leading-none">
                {stats.goalPercent}%
              </span>
              <span className="text-[10px] text-slate-300 mt-1">
                {stats.reviewedTodayCount}/{stats.dailyGoal}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Actions + Subtle Inline Goal Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2.5">
            <Link
              to="/flashcards"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 rounded-xl bg-white text-slate-900 hover:bg-sky-50 text-xs sm:text-sm font-bold shadow-sm transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <span>Open {activeClassMeta.label} Cards</span>
              <ArrowRight size={15} />
            </Link>
            <Link
              to="/play-learn"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs sm:text-sm font-semibold transition-colors active:scale-[0.98] whitespace-nowrap"
            >
              <Gamepad2 size={15} className="text-emerald-300" />
              <span>Play</span>
            </Link>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-1.5 text-xs">
            <span className="text-slate-400 mr-0.5">Goal:</span>
            <div className="inline-flex items-center gap-1">
              {GOAL_OPTIONS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleSelectGoal(g)}
                  className={`min-w-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold tabular-nums transition-colors ${
                    stats.dailyGoal === g
                      ? 'bg-sky-400/25 text-sky-200 border border-sky-400/40'
                      : 'text-slate-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
