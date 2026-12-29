import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe2,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../lib/LanguageContext';
import { useVoiceStudio } from '../lib/VoiceStudioContext';
import { fetchDailyAudioBrief, type DailyAudioBriefResult } from '../lib/studyFeaturesApi';

const SESSION_CACHE_KEY = 'niraj_daily_brief_ephemeral_v1';

function getTodayIstKey(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export const DailyAudioBriefCard: React.FC = () => {
  const { aiLanguage } = useLanguage();
  const { speakText, stopSpeaking, updatePreferences, preferences } = useVoiceStudio();

  const [brief, setBrief] = useState<DailyAudioBriefResult | null>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as DailyAudioBriefResult;
      // Only reuse same-day ephemeral session cache (never offline long-term memory)
      if (parsed.dateKey === getTodayIstKey()) return parsed;
      sessionStorage.removeItem(SESSION_CACHE_KEY);
      return null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const [speed, setSpeed] = useState<number>(() => preferences.speechSpeed || 1.0);
  const [mcqAnswers, setMcqAnswers] = useState<Record<number, number>>({});
  const chainRef = useRef(false);

  useEffect(() => {
    return () => {
      chainRef.current = false;
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const loadBrief = async (forceRefresh = false) => {
    if (loading) return;
    if (!forceRefresh && brief && brief.dateKey === getTodayIstKey()) return;
    chainRef.current = false;
    stopSpeaking();
    setPlayingIdx(null);
    setLoading(true);
    setError(null);
    setMcqAnswers({});
    try {
      const data = await fetchDailyAudioBrief({ language: aiLanguage || 'Hindi' });
      setBrief(data);
      try {
        sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(data));
      } catch {
        // ignore session quota
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load today’s audio brief right now.');
    } finally {
      setLoading(false);
    }
  };

  const playSegment = async (idx: number, chain = false) => {
    if (!brief || !brief.segments[idx]) return;
    stopSpeaking();
    setPlayingIdx(idx);
    chainRef.current = chain;
    await updatePreferences({ speechSpeed: speed });
    await speakText(brief.segments[idx].spokenScript, {
      language: brief.language,
      onEnd: () => {
        if (chainRef.current && idx + 1 < brief.segments.length) {
          void playSegment(idx + 1, true);
        } else {
          chainRef.current = false;
          setPlayingIdx(null);
        }
      },
    });
  };

  const handleTogglePlay = () => {
    if (!brief) {
      void loadBrief(true);
      return;
    }
    if (playingIdx !== null) {
      chainRef.current = false;
      stopSpeaking();
      setPlayingIdx(null);
      return;
    }
    void playSegment(0, true);
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 uppercase tracking-wider">
              <Globe2 size={13} />
              Daily Audio Brief · 2 Min
            </span>
            {brief?.isLiveGrounded ? (
              <span className="text-emerald-700 dark:text-emerald-300">● Live Google Search</span>
            ) : brief?.quotaFallback ? (
              <span className="text-amber-700 dark:text-amber-300">▲ Revision Fallback</span>
            ) : null}
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
            {brief?.headline || 'Today’s Current Affairs Spoken Digest'}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {brief?.dateDisplay || 'Live News'} · Not saved to offline memory or flashcards
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadBrief(true)}
            aria-label="Refresh Daily Brief"
            className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>{brief ? 'Refresh' : 'Fetch Today'}</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleTogglePlay}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 size={14} className="animate-spin" />
            ) : playingIdx !== null ? (
              <Pause size={14} />
            ) : (
              <Play size={14} />
            )}
            <span>{playingIdx !== null ? 'Pause' : 'Play 2-Min Brief'}</span>
          </button>
        </div>
      </div>

      {brief?.fallbackNotice && (
        <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
          <ShieldAlert size={15} className="shrink-0 mt-0.5" />
          <span>{brief.fallbackNotice}</span>
        </div>
      )}

      {error && (
        <div className="px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900 text-xs font-semibold text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {brief && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="tabular-nums font-medium">
              {brief.segments.length} stories · {brief.language}
            </span>
            <label className="inline-flex items-center gap-2 font-semibold">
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
          </div>

          <div data-no-translate="true" translate="no" className="notranslate grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {brief.segments.map((seg, i) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => void playSegment(i, false)}
                className={`text-left rounded-xl border p-3 transition-colors space-y-1 ${
                  playingIdx === i
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/35'
                    : 'border-slate-200 dark:border-slate-800 hover:border-sky-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  <span>{seg.category}</span>
                  <Volume2 size={12} />
                </div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">{seg.title}</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {seg.bulletSummary}
                </p>
              </button>
            ))}
          </div>

          {brief.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Sources:</span>
              {brief.sources.map((s) => (
                <a
                  key={s.url}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:underline"
                >
                  <span className="truncate max-w-[160px]">{s.title}</span>
                  <ExternalLink size={11} className="shrink-0" />
                </a>
              ))}
            </div>
          )}

          {brief.mcqs.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                3 Exam-Style MCQs from Today’s Brief
              </h4>
              <div className="space-y-3">
                {brief.mcqs.map((q, qi) => {
                  const chosen = mcqAnswers[qi];
                  const answered = chosen !== undefined;
                  return (
                    <div key={qi} className="space-y-2 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 p-3">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {qi + 1}. {q.question}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt, oi) => {
                          const isPick = chosen === oi;
                          const isRight = q.correctIndex === oi;
                          let cls = 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900';
                          if (answered && isRight) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40';
                          else if (answered && isPick) cls = 'border-red-500 bg-red-50 dark:bg-red-950/40';
                          return (
                            <button
                              key={oi}
                              type="button"
                              disabled={answered}
                              onClick={() => setMcqAnswers((p) => ({ ...p, [qi]: oi }))}
                              className={`min-h-[38px] text-left px-3 py-1.5 rounded-lg border text-[11px] font-medium flex items-center justify-between gap-2 ${cls}`}
                            >
                              <span>{opt}</span>
                              {answered && isRight && <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />}
                              {answered && isPick && !isRight && <XCircle size={13} className="text-red-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                      {answered && q.explanation && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">{q.explanation}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
