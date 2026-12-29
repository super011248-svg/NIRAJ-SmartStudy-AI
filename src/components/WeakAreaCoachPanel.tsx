import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useVoiceStudio } from '../lib/VoiceStudioContext';
import {
  loadWeakTopicsLocal,
  recordRetryOutcome,
  syncWeakTopicsFromCloud,
  WEAK_TOPICS_UPDATED_EVENT,
  type WeakTopicRecord,
} from '../lib/weakAreaStore';
import { fetchWeakAreaCoach, type WeakAreaCoachResult } from '../lib/studyFeaturesApi';
import { addAutoFlashcards } from '../lib/flashcardsStore';

interface WeakAreaCoachPanelProps {
  onStartQuiz?: () => void;
}

export const WeakAreaCoachPanel: React.FC<WeakAreaCoachPanelProps> = ({ onStartQuiz }) => {
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { speakText, stopSpeaking, updatePreferences, preferences } = useVoiceStudio();

  const [topics, setTopics] = useState<WeakTopicRecord[]>(() => loadWeakTopicsLocal(user?.uid));
  const [activeTopic, setActiveTopic] = useState<WeakTopicRecord | null>(null);
  const [lesson, setLesson] = useState<WeakAreaCoachResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [stage, setStage] = useState<'listen' | 'retry'>('listen');
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState<number>(() => preferences.speechSpeed || 1.0);
  const autoPlayQueueRef = useRef(false);

  const [retryIdx, setRetryIdx] = useState(0);
  const [retryAnswers, setRetryAnswers] = useState<Record<number, number>>({});
  const [retryDone, setRetryDone] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    void syncWeakTopicsFromCloud(user).then(setTopics);
    const onUpdate = () => setTopics(loadWeakTopicsLocal(user?.uid));
    window.addEventListener(WEAK_TOPICS_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(WEAK_TOPICS_UPDATED_EVENT, onUpdate);
  }, [user]);

  useEffect(() => {
    return () => {
      autoPlayQueueRef.current = false;
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const handleOpenCoach = async (rec: WeakTopicRecord) => {
    autoPlayQueueRef.current = false;
    stopSpeaking();
    setActiveTopic(rec);
    setLesson(null);
    setStage('listen');
    setPlayingIdx(null);
    setRetryIdx(0);
    setRetryAnswers({});
    setRetryDone(false);
    setError(null);
    setLoading(true);
    try {
      const data = await fetchWeakAreaCoach({
        topic: rec.topic,
        subject: rec.subject,
        missedQuestions: rec.recentMissed,
        language: aiLanguage || 'Hindi',
      });
      setLesson(data);
    } catch (err: any) {
      setError(err?.message || 'Could not generate your coaching lesson right now.');
    } finally {
      setLoading(false);
    }
  };

  const playSegmentAt = async (idx: number, chainNext = false) => {
    if (!lesson || !lesson.segments[idx]) return;
    stopSpeaking();
    setPlayingIdx(idx);
    setIsPaused(false);
    autoPlayQueueRef.current = chainNext;
    await updatePreferences({ speechSpeed: speed });
    await speakText(lesson.segments[idx].spokenScript, {
      language: lesson.language,
      onEnd: () => {
        if (autoPlayQueueRef.current && idx + 1 < lesson.segments.length) {
          void playSegmentAt(idx + 1, true);
        } else {
          autoPlayQueueRef.current = false;
          setPlayingIdx(null);
        }
      },
    });
  };

  const handleTogglePlayAll = () => {
    if (playingIdx !== null && !isPaused) {
      autoPlayQueueRef.current = false;
      stopSpeaking();
      setIsPaused(true);
      setPlayingIdx(null);
      return;
    }
    void playSegmentAt(playingIdx !== null ? playingIdx : 0, true);
  };

  const handleSaveFlashcard = () => {
    if (!lesson || !activeTopic) return;
    const { added } = addAutoFlashcards({
      sourceType: 'quiz_miss',
      user,
      cards: [
        {
          subject: activeTopic.subject,
          front: lesson.flashcardHint.front,
          frontHi: lesson.flashcardHint.frontHi,
          back: lesson.flashcardHint.back || lesson.segments[0]?.bulletSummary || activeTopic.topic,
          backHi: lesson.flashcardHint.backHi || lesson.segments[0]?.bulletSummary || activeTopic.topic,
          example: lesson.flashcardHint.example,
        },
      ],
    });
    showToast(added > 0 ? 'Saved bilingual card to Spaced-Repetition Flashcards!' : 'Card already exists in your deck.');
  };

  const handleFinishRetry = () => {
    if (!lesson || !activeTopic) return;
    const correctCount = lesson.retryQuiz.reduce(
      (sum, q, i) => sum + (retryAnswers[i] === q.correctIndex ? 1 : 0),
      0
    );
    const updatedList = recordRetryOutcome({
      user,
      topicId: activeTopic.id,
      totalQuestions: lesson.retryQuiz.length,
      correctCount,
    });
    setTopics(updatedList);
    setRetryDone(true);
  };

  const statusMeta = (status: WeakTopicRecord['status']) => {
    if (status === 'mastered') {
      return { label: '● Mastered', cls: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60' };
    }
    if (status === 'improving') {
      return { label: '◐ Improving', cls: 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/60' };
    }
    return { label: '▲ Needs Review', cls: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60' };
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 size={15} />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            <Target size={14} />
            <span>Adaptive Weak-Area Coach</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Turn missed quiz questions into 3-minute voice mastery
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Automatically tracks missed topics · Plays a tailored Voice Studio lesson · Launches targeted retry MCQs
          </p>
        </div>
        {activeTopic && (
          <button
            type="button"
            onClick={() => {
              autoPlayQueueRef.current = false;
              stopSpeaking();
              setActiveTopic(null);
              setLesson(null);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            All Weak Topics
          </button>
        )}
      </div>

      {/* Empty State */}
      {!activeTopic && topics.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-8 text-center space-y-3">
          <Sparkles size={28} className="mx-auto text-sky-500" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            No weak topics tracked yet
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Complete a Smart Quiz — any missed questions will automatically appear here with a personalized 3-minute voice explanation and retry drill.
          </p>
          {onStartQuiz && (
            <button
              type="button"
              onClick={onStartQuiz}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors"
            >
              <span>Start a Smart Quiz</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}

      {/* Weak Topics List */}
      {!activeTopic && topics.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {topics.map((rec) => {
            const meta = statusMeta(rec.status);
            return (
              <div
                key={rec.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {rec.subject} · {rec.missCount} missed
                      </p>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {rec.topic}
                      </h4>
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.cls}`}>
                      {meta.label}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>Topic Accuracy</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{rec.accuracyPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          rec.accuracyPct >= 80
                            ? 'bg-emerald-500'
                            : rec.accuracyPct >= 55
                              ? 'bg-sky-500'
                              : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.max(8, rec.accuracyPct)}%` }}
                      />
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleOpenCoach(rec)}
                  className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-bold transition-colors"
                >
                  <Volume2 size={15} />
                  <span>Start 3-Min Voice Coach</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Active Coach Loading / Error */}
      {activeTopic && loading && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
          <Loader2 size={26} className="mx-auto text-sky-500 animate-spin" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Preparing your 3-minute voice coaching lesson for {activeTopic.topic}...
          </p>
        </div>
      )}

      {activeTopic && error && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-300">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleOpenCoach(activeTopic)}
            className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Two-Stage Coach View */}
      {activeTopic && lesson && !loading && (
        <div className="space-y-4">
          {/* Stage Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => setStage('listen')}
                className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  stage === 'listen'
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Stage 1 · 3-Min Voice Lesson
              </button>
              <button
                type="button"
                onClick={() => {
                  autoPlayQueueRef.current = false;
                  stopSpeaking();
                  setPlayingIdx(null);
                  setStage('retry');
                }}
                className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  stage === 'retry'
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Stage 2 · Targeted Retry ({lesson.retryQuiz.length} MCQs)
              </button>
            </div>
            <button
              type="button"
              onClick={handleSaveFlashcard}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
            >
              <BookmarkPlus size={14} />
              <span>Save to Flashcards</span>
            </button>
          </div>

          {stage === 'listen' ? (
            <div data-no-translate="true" translate="no" className="notranslate rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">{lesson.headline}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {lesson.segments.length} steps · ~{Math.round(lesson.totalEstimatedSec / 60)} min audio · {lesson.language}
                  </p>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span className="tabular-nums">Speed: {speed.toFixed(2)}x</span>
                    <input
                      type="range"
                      min={0.75}
                      max={1.5}
                      step={0.05}
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="w-20 accent-sky-600"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleTogglePlayAll}
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors"
                  >
                    {playingIdx !== null && !isPaused ? <Pause size={15} /> : <Play size={15} />}
                    <span>{playingIdx !== null && !isPaused ? 'Pause Coach' : 'Play Full Lesson'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {lesson.segments.map((seg, idx) => {
                  const isActive = playingIdx === idx;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => void playSegmentAt(idx, false)}
                      className={`text-left rounded-xl border p-3.5 transition-all space-y-1.5 ${
                        isActive
                          ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/35 ring-1 ring-sky-500/40'
                          : 'border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                          {seg.stage}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums inline-flex items-center gap-1">
                          <Volume2 size={12} />
                          ~{seg.estimatedSec}s
                        </span>
                      </div>
                      <h5 className="text-sm font-bold text-slate-900 dark:text-white">{seg.title}</h5>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {seg.bulletSummary}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    autoPlayQueueRef.current = false;
                    stopSpeaking();
                    setPlayingIdx(null);
                    setStage('retry');
                  }}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                >
                  <span>Proceed to Targeted Retry</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              {retryDone ? (
                (() => {
                  const correct = lesson.retryQuiz.reduce(
                    (sum, q, i) => sum + (retryAnswers[i] === q.correctIndex ? 1 : 0),
                    0
                  );
                  const pct = Math.round((correct / Math.max(1, lesson.retryQuiz.length)) * 100);
                  return (
                    <div className="text-center py-6 space-y-3">
                      <CheckCircle2 size={36} className="mx-auto text-emerald-500" />
                      <h4 className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                        Retry Complete · {correct}/{lesson.retryQuiz.length} ({pct}%)
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
                        {pct >= 75
                          ? '● Mastered — your Weak-Area profile has been updated automatically.'
                          : '◐ Improving — replay the 3-minute voice trick once more or save this card for spaced review.'}
                      </p>
                      <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRetryAnswers({});
                            setRetryIdx(0);
                            setRetryDone(false);
                          }}
                          className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                        >
                          <RotateCcw size={14} />
                          <span>Retry Again</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveFlashcard}
                          className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                        >
                          <BookmarkPlus size={14} />
                          <span>Save to Flashcards</span>
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                (() => {
                  const q = lesson.retryQuiz[retryIdx];
                  if (!q) return null;
                  const chosen = retryAnswers[retryIdx];
                  const answered = chosen !== undefined;
                  return (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>Question {retryIdx + 1} of {lesson.retryQuiz.length}</span>
                        <span>{activeTopic.topic}</span>
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                        {q.question}
                      </h4>
                      <div className="space-y-2">
                        {q.options.map((opt, oi) => {
                          const isPick = chosen === oi;
                          const isRight = q.correctIndex === oi;
                          let cls = 'border-slate-200 dark:border-slate-700 hover:border-sky-400 bg-slate-50/50 dark:bg-slate-800/40';
                          if (answered) {
                            if (isRight) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                            else if (isPick) cls = 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200';
                          }
                          return (
                            <button
                              key={oi}
                              type="button"
                              disabled={answered}
                              onClick={() => setRetryAnswers((prev) => ({ ...prev, [retryIdx]: oi }))}
                              className={`min-h-[46px] w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 transition-colors ${cls}`}
                            >
                              <span>{opt}</span>
                              {answered && isRight && <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />}
                              {answered && isPick && !isRight && <XCircle size={16} className="text-red-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/35 border border-sky-200 dark:border-sky-800/60 text-xs text-slate-700 dark:text-slate-200">
                          <span className="font-bold">Explanation: </span>
                          {q.explanation}
                        </div>
                      )}
                      {answered && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              if (retryIdx + 1 < lesson.retryQuiz.length) setRetryIdx((i) => i + 1);
                              else handleFinishRetry();
                            }}
                            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                          >
                            <span>{retryIdx + 1 < lesson.retryQuiz.length ? 'Next Question' : 'See Mastery Update'}</span>
                            <ArrowRight size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
