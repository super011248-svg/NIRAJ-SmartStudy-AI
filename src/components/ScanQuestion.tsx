import React, { useState } from 'react';
import {
  Camera,
  X,
  Sparkles,
  RefreshCw,
  Brain,
  ArrowLeft,
  Save,
  Check,
  MessageSquare,
  FileText,
  Coins,
  Globe2,
} from 'lucide-react';
import { solveFromImage } from '../lib/gemini';
import { motion } from 'motion/react';
import Markdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useMembership } from '../lib/MembershipContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { saveStudyNote, recordDailyActivity, getCurrentLocalStreak } from '../lib/studyUtils';
import { getFlashcardStats } from '../lib/flashcardsStore';
import { recordScanForGamification } from '../lib/gamificationStore';
import { saveStudyBridge } from '../lib/studyBridge';
import { ImagePicker } from './ImagePicker';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { SnapToStudyPanel } from './SnapToStudyPanel';

const SUBJECT_MODES = [
  { id: 'auto', label: 'Auto Detect' },
  { id: 'math', label: 'Math Engine' },
  { id: 'science', label: 'Science' },
  { id: 'gk', label: 'GK / Current Affairs' },
] as const;

export const ScanQuestion: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { credits, activePlanConfig } = useMembership();
  const { awardQuestionScan, awardGamificationBonus, quizzesCompleted, currentBadge } = useUsageLimits();

  const [scanMode, setScanMode] = useState<'quick' | 'snap'>(() =>
    searchParams.get('mode') === 'snap' ? 'snap' : 'quick'
  );
  const switchScanMode = (next: 'quick' | 'snap') => {
    setScanMode(next);
    const params = new URLSearchParams(searchParams);
    if (next === 'snap') params.set('mode', 'snap');
    else params.delete('mode');
    setSearchParams(params, { replace: true });
  };

  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [langMode, setLangMode] = useState<'app' | 'hindi' | 'english' | 'hinglish'>('app');
  const [scanLang, setScanLang] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('niraj_scan_lang');
      if (saved && saved.trim()) return saved.trim();
    } catch {}
    return aiLanguage || 'Hindi';
  });
  const [subjectMode, setSubjectMode] = useState<'auto' | 'math' | 'science' | 'gk'>('auto');
  const [showLangModal, setShowLangModal] = useState(false);

  const effectiveLang =
    langMode === 'app'
      ? scanLang || aiLanguage || 'Hindi'
      : langMode === 'hindi'
        ? 'Hindi'
        : langMode === 'english'
          ? 'English'
          : 'Hinglish';

  const handleImageUpload = (base64: string) => {
    setImage(base64);
    setResult('');
    setError(null);
  };

  const scansRemaining = Math.max(0, credits.dailyScanLimit - credits.dailyScanUsed);

  const handleSolve = async () => {
    if (!image || loading) return;
    if (!navigator.onLine) {
      setError('You are offline. AI solving requires an internet connection.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const base64 = image.split(',')[1];
      const res = await solveFromImage(base64, effectiveLang, subjectMode);
      setResult(res);
      recordDailyActivity(user).catch(() => {});
      void (async () => {
        try {
          await awardQuestionScan(subjectMode === 'auto' ? 'Auto Detect' : subjectMode.toUpperCase());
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
      console.error(err);
      setError(err.message || 'AI Teacher is currently busy. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToNotes = async () => {
    if (!result || saving) return;
    setSaving(true);
    setSaveSuccess(false);
    setError(null);
    try {
      await saveStudyNote({
        user,
        title: `Scanned Question (${subjectMode.toUpperCase()}): ${new Date().toLocaleDateString()}`,
        content: result,
        subject: subjectMode === 'auto' ? 'Scanned Question' : subjectMode.toUpperCase(),
        imageUrl: image || undefined,
        tags: ['Scan', 'AI', subjectMode],
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to save note. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
          >
            <ArrowLeft size={22} />
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-black">Smart Scan + 7-Part Auto Explain</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 italic">
              "Scan karo, seekho, test do – sab ek app me"
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowLangModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-300"
          >
            <Globe2 size={14} />
            {effectiveLang}
          </button>
          <button
            onClick={() => navigate('/plans')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-700 dark:text-amber-300"
          >
            <Coins size={14} />
            Scans: {credits.dailyScanUsed}/{credits.dailyScanLimit} • {activePlanConfig.name}
          </button>
        </div>
      </div>

      {/* Quick Solve vs Snap-to-Study Camera Solver Switcher */}
      <div className="inline-flex rounded-xl bg-gray-100 dark:bg-[#1a1d27] p-1 border border-gray-200 dark:border-gray-800">
        <button
          type="button"
          onClick={() => switchScanMode('quick')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
            scanMode === 'quick'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Camera size={14} />
          Quick Solve
        </button>
        <button
          type="button"
          onClick={() => switchScanMode('snap')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
            scanMode === 'snap'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Sparkles size={14} />
          Snap-to-Study
        </button>
      </div>

      {scanMode === 'snap' ? (
        <SnapToStudyPanel />
      ) : (
        <>
      {/* Subject Engine Selector */}
      <div className="flex flex-wrap gap-2">
        {SUBJECT_MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setSubjectMode(m.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              subjectMode === m.id
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                : 'bg-white dark:bg-[#1e1e1e] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:border-blue-400'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {!image ? (
        <div className="bg-white dark:bg-[#1e1e1e] rounded-3xl p-8 sm:p-10 border-2 border-dashed border-gray-200 dark:border-gray-800 flex flex-col items-center justify-center space-y-6">
          <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-full flex items-center justify-center">
            <Camera size={40} />
          </div>
          <div className="text-center max-w-md">
            <p className="font-bold text-lg">Question ki saaf photo kheecho ya upload karo</p>
            <p className="text-sm text-gray-400 mt-1">
              Math, Science, GK, English — OCR + Step-by-Step Solution + Formula + Exam Tip
            </p>
          </div>
          <div className="w-full max-w-xs">
            <ImagePicker onImageSelect={handleImageUpload} />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="relative rounded-3xl overflow-hidden border border-gray-200 dark:border-gray-800 shadow-lg bg-black/5">
            <img
              src={image}
              alt="Question"
              referrerPolicy="no-referrer"
              className="w-full max-h-72 object-contain"
            />
            <button
              onClick={() => {
                setImage(null);
                setResult('');
                setError(null);
              }}
              className="absolute top-4 right-4 p-2 bg-black/60 text-white rounded-full backdrop-blur-md hover:bg-black/80 transition-all"
            >
              <X size={20} />
            </button>
          </div>

          {!result ? (
            <div className="space-y-4">
              <div className="grid grid-cols-4 bg-gray-100 dark:bg-gray-800 rounded-2xl p-1.5 gap-1">
                {(
                  [
                    { id: 'app', label: aiLanguage || 'Auto' },
                    { id: 'hindi', label: 'Hindi' },
                    { id: 'english', label: 'English' },
                    { id: 'hinglish', label: 'Hinglish' },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setLangMode(l.id)}
                    className={`py-2 text-[11px] font-black rounded-xl transition-all truncate px-2 ${
                      langMode === l.id
                        ? 'bg-white dark:bg-gray-700 shadow-md text-blue-600'
                        : 'text-gray-400 hover:text-gray-600'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <button
                onClick={handleSolve}
                disabled={loading}
                className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? <RefreshCw className="animate-spin" /> : <Sparkles />}
                {loading ? 'AI is analyzing & solving...' : 'Solve with AI (7-Part Explanation)'}
              </button>

              {error && (
                <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-2xl text-center space-y-2">
                  <p className="text-xs text-red-600 dark:text-red-400 font-bold">{error}</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      onClick={handleSolve}
                      className="text-[10px] font-black uppercase tracking-widest text-blue-600 dark:text-blue-400 underline"
                    >
                      Try Again Now
                    </button>
                    {(error.toLowerCase().includes('limit') ||
                      error.toLowerCase().includes('credit') ||
                      error.toLowerCase().includes('plan')) && (
                      <button
                        onClick={() => navigate('/plans')}
                        className="text-[10px] font-black uppercase tracking-widest text-amber-600 underline"
                      >
                        Upgrade Plan
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-[#1e1e1e] rounded-3xl p-6 border border-gray-200 dark:border-gray-800 shadow-xl space-y-6"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-blue-600 font-black uppercase tracking-widest text-xs">
                  <Brain size={16} />
                  AI Teacher 7-Part Solution
                </div>
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600">
                  {effectiveLang} • {subjectMode.toUpperCase()}
                </span>
              </div>
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <Markdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                  {result}
                </Markdown>
              </div>
              <div className="pt-4 border-t border-gray-100 dark:border-gray-800 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  onClick={() => {
                    setImage(null);
                    setResult('');
                  }}
                  className="py-2.5 px-3 border border-gray-200 dark:border-gray-800 rounded-xl font-bold text-xs text-gray-600 dark:text-gray-300"
                >
                  Scan Another
                </button>
                <button
                  onClick={handleSaveToNotes}
                  disabled={saving || saveSuccess}
                  className={`py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 ${
                    saveSuccess
                      ? 'bg-green-100 text-green-600 dark:bg-green-900/20'
                      : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600'
                  }`}
                >
                  {saving ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : saveSuccess ? (
                    <Check size={14} className="text-green-500" />
                  ) : (
                    <Save size={14} />
                  )}
                  {saving ? 'Saving...' : saveSuccess ? 'Saved!' : 'Save Note'}
                </button>
                <button
                  onClick={() => {
                    saveStudyBridge({
                      target: 'doubt',
                      prompt: `Please explain this scanned solution even more simply:\n${result.slice(0, 800)}`,
                    });
                    navigate('/doubt');
                  }}
                  className="py-2.5 px-3 rounded-xl font-bold text-xs bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 flex items-center justify-center gap-1.5"
                >
                  <MessageSquare size={14} />
                  Ask Doubt
                </button>
                <button
                  onClick={() => {
                    saveStudyBridge({
                      target: 'quiz',
                      topic: result.replace(/[#*`_]/g, '').slice(0, 90),
                      quizType: 'subject',
                    });
                    navigate('/quiz');
                  }}
                  className="py-2.5 px-3 rounded-xl font-bold text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1.5"
                >
                  <FileText size={14} />
                  Practice Quiz
                </button>
              </div>
            </motion.div>
          )}
        </div>
      )}
        </>
      )}

      <LanguageSelectorModal
        isOpen={showLangModal}
        mode="tool"
        title="Scan Question Reply Language"
        value={effectiveLang}
        onSelect={(langName) => {
          setScanLang(langName);
          setLangMode('app');
          try {
            localStorage.setItem('niraj_scan_lang', langName);
          } catch {}
        }}
        onClose={() => {
          setShowLangModal(false);
        }}
      />
    </div>
  );
};
