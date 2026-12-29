import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookmarkPlus,
  Camera,
  CheckCircle2,
  GitBranch,
  Languages,
  Loader2,
  Upload,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useVoiceStudio } from '../lib/VoiceStudioContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { fetchSnapToStudy, type SnapToStudyResult } from '../lib/studyFeaturesApi';
import { addAutoFlashcards, getFlashcardStats } from '../lib/flashcardsStore';
import { recordScanForGamification } from '../lib/gamificationStore';
import { recordDailyActivity, getCurrentLocalStreak } from '../lib/studyUtils';
import { saveStudyBridge } from '../lib/studyBridge';

export const SnapToStudyPanel: React.FC = () => {
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { speakText } = useVoiceStudio();
  const { awardQuestionScan, awardGamificationBonus, quizzesCompleted, currentBadge } = useUsageLimits();
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [targetLang, setTargetLang] = useState<string>(aiLanguage || 'Hindi');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SnapToStudyResult | null>(null);
  const [activeTab, setActiveTab] = useState<'summary' | 'terms' | 'quiz'>('summary');
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [toast, setToast] = useState<string | null>(null);

  const handleFile = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPEG, PNG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(String(reader.result));
      setResult(null);
      setError(null);
      setQuizAnswers({});
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!imagePreview) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setQuizAnswers({});
    try {
      const data = await fetchSnapToStudy({
        imageDataUrl: imagePreview,
        language: targetLang,
        targetLanguage: targetLang,
      });
      setResult(data);
      setActiveTab('summary');
      recordDailyActivity(user).catch(() => {});
      void (async () => {
        try {
          await awardQuestionScan(data.subject || 'Snap-to-Study');
          const flashStats = getFlashcardStats();
          await recordScanForGamification({
            uid: user?.uid,
            streak: getCurrentLocalStreak(user?.uid || 'guest'),
            quizzesCompleted,
            currentLevel: currentBadge.level,
            flashcardsReviewedToday: flashStats.reviewedTodayCount,
            awardBonus: awardGamificationBonus,
          });
        } catch {
          // Non-fatal reward sync
        }
      })();
    } catch (err: any) {
      setError(err?.message || 'Could not analyze this page. Please try a clearer photo.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTerms = () => {
    if (!result) return;
    const { added } = addAutoFlashcards({
      sourceType: 'snap_scan',
      user,
      cards: result.translatedTerms.map((t) => ({
        subject: result.subject,
        front: t.term,
        frontHi: t.translated,
        back: t.meaning,
        backHi: t.translated,
        definition: t.meaning,
      })),
    });
    setToast(added > 0 ? `Saved ${added} bilingual flashcards from this page!` : 'These terms are already saved.');
    window.setTimeout(() => setToast(null), 3200);
  };

  const handleOpenMindMap = () => {
    if (!result) return;
    saveStudyBridge({
      target: 'mindmap',
      topic: result.title,
      subject: result.subject,
      text: `${result.summary}\n${result.keyPoints.join('\n')}`,
      autoSubmit: true,
    });
    navigate('/diagrams');
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 size={15} />
          <span>{toast}</span>
        </div>
      )}

      {/* Capture Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Snap-to-Study Camera Solver
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Photograph notes or a textbook page → Instant summary, simplified diagram, translated key terms &amp; quick check quiz
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Languages size={14} />
            <select
              data-no-translate="true"
              translate="no"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="notranslate rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="Hindi">Hindi (हिन्दी)</option>
              <option value="English">English</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Bengali">Bengali (বাংলা)</option>
              <option value="Marathi">Marathi (मराठी)</option>
              <option value="Tamil">Tamil (தமிழ்)</option>
              <option value="Telugu">Telugu (తెలుగు)</option>
              <option value="Gujarati">Gujarati (ગુજરાતી)</option>
              <option value="Punjabi">Punjabi (ਪੰਜਾਬੀ)</option>
            </select>
          </label>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold transition-colors"
          >
            <Camera size={16} />
            <span>Take Photo</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold transition-colors"
          >
            <Upload size={16} />
            <span>Upload Notes</span>
          </button>
        </div>

        {imagePreview && (
          <div className="space-y-3">
            <img
              src={imagePreview}
              alt="Captured study page"
              className="w-full max-h-64 object-contain rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleAnalyze()}
              className="min-h-[46px] w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-60 transition-colors"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              <span>{loading ? 'Analyzing Page...' : 'Analyze with Snap-to-Study'}</span>
            </button>
          </div>
        )}

        {error && (
          <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 rounded-xl">
            {error}
          </p>
        )}
      </div>

      {/* Two-Zone Sandbox Output */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Interactive Simplified Diagram Stage (7 cols) */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  {result.subject} · Simplified Diagram
                </p>
                <h4 data-no-translate="true" translate="no" className="notranslate text-base font-bold text-slate-900 dark:text-white">{result.diagramTitle}</h4>
              </div>
              <button
                type="button"
                onClick={handleOpenMindMap}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-bold"
              >
                <GitBranch size={13} />
                <span>Open as Mind Map</span>
              </button>
            </div>

            <div data-no-translate="true" translate="no" className="notranslate space-y-2.5 pt-1">
              {result.diagramNodes.map((node, i) => (
                <div
                  key={node.id}
                  className={`rounded-xl border p-3 ${
                    node.level === 0
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40'
                      : node.level === 1
                        ? 'ml-4 border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50'
                        : 'ml-9 border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-bold text-sky-600 dark:text-sky-400">
                      {node.level === 0 ? 'CORE' : node.level === 1 ? `→ ${i}` : '↳'}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">{node.label}</span>
                  </div>
                  {node.note && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 pl-6">{node.note}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Study Deck (5 cols) */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {(
                [
                  ['summary', 'Summary'],
                  ['terms', `Terms (${result.translatedTerms.length})`],
                  ['quiz', `Quiz (${result.quickQuiz.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex-1 min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                    activeTab === id
                      ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'summary' && (
              <div data-no-translate="true" translate="no" className="notranslate space-y-3">
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {result.summary}
                </p>
                <ul className="space-y-2">
                  {result.keyPoints.map((pt, idx) => (
                    <li key={idx} className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                      <span className="text-sky-500 font-bold">•</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeTab === 'terms' && (
              <div className="space-y-2.5">
                {result.translatedTerms.map((t, idx) => (
                  <div
                    key={idx}
                    data-no-translate="true"
                    translate="no"
                    className="notranslate rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {t.term} <span className="text-sky-600 dark:text-sky-400">→ {t.translated}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.meaning}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Pronounce ${t.term}`}
                      onClick={() => void speakText(`${t.term}. ${t.translated}. ${t.meaning}`, { language: result.targetLanguage })}
                      className="p-2 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 shrink-0"
                    >
                      <Volume2 size={15} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleSaveTerms}
                  className="min-h-[42px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <BookmarkPlus size={14} />
                  <span>Save Key Terms to Flashcards</span>
                </button>
              </div>
            )}

            {activeTab === 'quiz' && (
              <div data-no-translate="true" translate="no" className="notranslate space-y-3.5">
                {result.quickQuiz.map((q, qi) => {
                  const chosen = quizAnswers[qi];
                  const answered = chosen !== undefined;
                  return (
                    <div key={qi} className="space-y-2 pb-3 border-b last:border-0 border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {qi + 1}. {q.question}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {q.options.map((opt, oi) => {
                          const isPick = chosen === oi;
                          const isRight = q.correctIndex === oi;
                          let cls = 'border-slate-200 dark:border-slate-700';
                          if (answered && isRight) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40';
                          else if (answered && isPick) cls = 'border-red-500 bg-red-50 dark:bg-red-950/40';
                          return (
                            <button
                              key={oi}
                              type="button"
                              disabled={answered}
                              onClick={() => setQuizAnswers((p) => ({ ...p, [qi]: oi }))}
                              className={`min-h-[40px] text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${cls}`}
                            >
                              <span>{opt}</span>
                              {answered && isRight && <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />}
                              {answered && isPick && !isRight && <XCircle size={14} className="text-red-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                      {answered && q.explanation && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{q.explanation}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
