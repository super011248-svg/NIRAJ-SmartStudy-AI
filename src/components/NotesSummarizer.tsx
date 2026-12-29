import React, { useEffect, useState } from 'react';
import {
  FileText,
  Sparkles,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  ArrowLeft,
  X,
  Save,
  Printer,
  Download,
  Brain,
  Globe2,
  Lock,
  Coins,
  Target,
  Network,
  Layers,
  Loader2,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { summarizeNotes, summarizeFromImage } from '../lib/gemini';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useMembership } from '../lib/MembershipContext';
import { getExamTargetShortLabel, useExamMode } from '../lib/ExamModeContext';
import { saveStudyNote, recordDailyActivity } from '../lib/studyUtils';
import { consumeStudyBridge, saveStudyBridge } from '../lib/studyBridge';
import { fetchAutoFlashcards } from '../lib/studyFeaturesApi';
import { addAutoFlashcards } from '../lib/flashcardsStore';
import { SmartMic } from './SmartMic';
import { ImagePicker } from './ImagePicker';
import { LanguageSelectorModal } from './LanguageSelectorModal';

const SUMMARY_MODES = [
  { id: 'bullets', label: 'Key Bullet Points', advanced: false },
  { id: 'short', label: 'Short Summary', advanced: false },
  { id: 'detailed', label: 'Detailed Notes', advanced: true },
  { id: 'exam_notes', label: 'Exam Ready Notes', advanced: true },
  { id: 'qa_notes', label: 'Important Q&A', advanced: true },
  { id: 'revision', label: 'Last-Minute Revision', advanced: true },
  { id: 'chapter_summary', label: 'Chapter Breakdown', advanced: true },
  { id: 'definitions', label: 'Key Definitions', advanced: true },
  { id: 'formulas', label: 'Formulas & Facts', advanced: true },
] as const;

export const NotesSummarizer: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { hasFeature, consumePdfExportQuota, credits, activePlanConfig } = useMembership();
  const { examModeEnabled, targetExam, setExamModeEnabled, examModePayload } = useExamMode();

  const [input, setInput] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [mode, setMode] = useState<string>('bullets');
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLangModal, setShowLangModal] = useState(false);
  const [buildingCards, setBuildingCards] = useState(false);
  const [bridgeToast, setBridgeToast] = useState<string | null>(null);

  const canUseAdvanced = hasFeature('advancedSummary');
  const [summaryLang, setSummaryLang] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('niraj_summary_lang');
      if (saved && saved.trim()) return saved.trim();
    } catch {}
    return aiLanguage || 'Hindi';
  });
  const activeLanguage = summaryLang || aiLanguage || 'Hindi';

  useEffect(() => {
    const bridged = consumeStudyBridge('summarize');
    if (bridged) {
      const incoming = bridged.text || bridged.prompt || bridged.topic || '';
      if (incoming.trim()) setInput(incoming.trim());
    }
  }, []);

  const handleImageSelect = (base64: string) => {
    setImage(base64);
  };

  const handleSummarize = async () => {
    if (!input.trim() && !image) return;
    if (!navigator.onLine) {
      setError('You are offline. AI summarization requires an internet connection.');
      return;
    }
    const chosen = SUMMARY_MODES.find((m) => m.id === mode);
    if (chosen?.advanced && !canUseAdvanced) {
      setError('Advanced summary modes require Plus or Pro plan. Upgrade in Plans & Pricing.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let res: string;
      if (image) {
        const base64 = image.split(',')[1];
        res = await summarizeFromImage(base64, mode, activeLanguage);
      } else {
        res = await summarizeNotes(
          input,
          mode,
          activeLanguage,
          examModeEnabled ? examModePayload : undefined
        );
      }
      setSummary(res || 'Could not generate summary.');
      recordDailyActivity(user).catch(() => {});
    } catch (err: any) {
      setError(err.message || 'Failed to summarize notes. Please check your internet connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToNotes = async () => {
    if (!summary || saving) return;
    setSaving(true);
    setSaveSuccess(false);
    setError(null);
    try {
      await saveStudyNote({
        user,
        title: `Summary (${mode}): ${input.substring(0, 30).trim() || 'Image Summary'}`,
        content: input.trim() || 'Summarized from image',
        summary,
        subject: 'AI Summary',
        tags: ['Summary', 'AI', mode],
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to save note. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadTxt = () => {
    if (!summary) return;
    const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `niraj-study-summary-${mode}-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = async () => {
    if (!summary) return;
    const quota = consumePdfExportQuota();
    if (!quota.allowed) {
      setError(quota.reason || 'Daily PDF Export limit reached. Upgrade to Plus or Pro.');
      return;
    }
    window.print();
  };

  const copyToClipboard = () => {
    if (summary) {
      navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleBuildFlashcards = async () => {
    if (!summary || buildingCards) return;
    if (!navigator.onLine) {
      setError('You are offline. Auto-building flashcards requires an internet connection.');
      return;
    }
    setBuildingCards(true);
    setError(null);
    setBridgeToast(null);
    try {
      const res = await fetchAutoFlashcards({
        sourceText: `${input ? `${input.slice(0, 1200)}\n\n` : ''}${summary}`.slice(0, 4500),
        sourceType: 'summary',
        subject: 'Summary Notes',
      });
      if (res.blockedVolatile) {
        setBridgeToast('Live news content is kept out of offline flashcards.');
        return;
      }
      const { added, blocked } = addAutoFlashcards({
        cards: res.cards,
        sourceType: 'summary',
        user,
      });
      setBridgeToast(
        added > 0
          ? `Added ${added} bilingual flashcard${added === 1 ? '' : 's'} to Flashcards${blocked ? ` (${blocked} volatile skipped)` : ''}.`
          : 'No new flashcards added (already saved or excluded).'
      );
      window.setTimeout(() => setBridgeToast(null), 5000);
    } catch (err: any) {
      setError(err?.message || 'Could not auto-build flashcards right now.');
    } finally {
      setBuildingCards(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
          >
            <ArrowLeft size={22} />
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-black">Smart Notes Summarizer</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              9 Study Modes • Print/PDF Export • Multi-Language Notes
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowLangModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-300"
          >
            <Globe2 size={14} />
            {activeLanguage}
          </button>
          <button
            onClick={() => navigate('/plans')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-700 dark:text-amber-300"
          >
            <Coins size={14} />
            {credits.dailyRemaining}/{credits.dailyLimit} • {activePlanConfig.name}
          </button>
        </div>
      </div>

      {/* Exam Mode High-Yield Filter Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 print:hidden ${
          examModeEnabled
            ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800'
            : 'bg-white dark:bg-[#1e1e1e] border-gray-200 dark:border-gray-800'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-bold text-gray-800 dark:text-gray-100">
          <Target size={15} className={examModeEnabled ? 'text-rose-600 dark:text-rose-400' : 'text-gray-400'} />
          <span>
            {examModeEnabled
              ? `Exam Mode ON (${getExamTargetShortLabel(targetExam)}): High-priority topics & expected Qs only`
              : 'Exam Mode Filter: OFF'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExamModeEnabled(!examModeEnabled)}
          className={`px-3 py-1 rounded-lg text-[11px] font-black transition-colors ${
            examModeEnabled
              ? 'bg-rose-600 text-white hover:bg-rose-700'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
          }`}
        >
          {examModeEnabled ? 'Active' : 'Enable'}
        </button>
      </div>

      {/* 9 Summary Output Modes */}
      <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-4 border border-gray-200 dark:border-gray-800 space-y-2.5 print:hidden">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-wider text-gray-500">
            Select Study Output Mode
          </span>
          {!canUseAdvanced && (
            <button
              onClick={() => navigate('/plans')}
              className="text-[11px] font-bold text-orange-600 hover:underline"
            >
              Unlock all 9 modes with Plus / Pro →
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {SUMMARY_MODES.map((m) => {
            const locked = m.advanced && !canUseAdvanced;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => {
                  if (locked) {
                    setError(`${m.label} is available on Plus & Pro plans. Tap Plans to upgrade.`);
                    return;
                  }
                  setMode(m.id);
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  active
                    ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                    : locked
                      ? 'bg-gray-50 dark:bg-gray-900 text-gray-400 border-gray-200 dark:border-gray-800'
                      : 'bg-gray-50 dark:bg-gray-900/50 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:border-orange-400'
                }`}
              >
                {locked && <Lock size={11} />}
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-6 border border-gray-200 dark:border-gray-800 shadow-sm space-y-4 print:hidden">
        <div className="mb-2">
          <ImagePicker onImageSelect={handleImageSelect} />
        </div>

        <AnimatePresence>
          {image && (
            <motion.div
              key="summarizer-image-preview"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative rounded-xl overflow-hidden border-2 border-orange-500"
            >
              <img src={image} alt="Selected" className="w-full h-48 object-cover" />
              <button
                onClick={() => setImage(null)}
                className="absolute top-2 right-2 p-1 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
              >
                <X size={16} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {!image && (
          <div className="relative space-y-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste your chapter text, long notes, or study material here..."
              className="w-full h-56 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all resize-none"
            />
            <div className="flex items-center justify-between">
              <div className="text-xs text-gray-400">{input.length} characters</div>
              <SmartMic onResult={(text) => setInput((prev) => (prev ? `${prev}\n${text}` : text))} />
            </div>
          </div>
        )}

        <button
          onClick={handleSummarize}
          disabled={(!input.trim() && !image) || loading}
          className="w-full py-4 bg-orange-500 text-white rounded-xl font-bold shadow-lg shadow-orange-500/20 hover:bg-orange-600 disabled:opacity-50 flex items-center justify-center gap-2 transition-all active:scale-95"
        >
          {loading ? <RefreshCw className="animate-spin" /> : <Sparkles size={20} />}
          {loading ? 'Generating Smart Study Notes...' : 'Summarize Now'}
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 rounded-xl flex items-center justify-between gap-3 text-red-600 dark:text-red-400 print:hidden">
          <div className="flex items-center gap-2.5">
            <AlertCircle size={20} className="shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {(error.toLowerCase().includes('plan') ||
              error.toLowerCase().includes('plus') ||
              error.toLowerCase().includes('pdf') ||
              error.toLowerCase().includes('credit')) && (
              <button
                onClick={() => navigate('/plans')}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold shrink-0"
              >
                Upgrade
              </button>
            )}
          </div>
        </div>
      )}

      {summary && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-6 border border-gray-200 dark:border-gray-800 shadow-sm space-y-4 relative print:border-0 print:shadow-none"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400 font-bold">
              <FileText size={20} />
              <h3>
                AI Study Summary ({SUMMARY_MODES.find((m) => m.id === mode)?.label || mode})
              </h3>
            </div>
            <div className="flex items-center gap-1.5 print:hidden">
              <button
                onClick={copyToClipboard}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-500"
                title="Copy"
              >
                {copied ? <Check size={17} className="text-green-500" /> : <Copy size={17} />}
              </button>
              <button
                onClick={handleDownloadTxt}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-500"
                title="Download .txt"
              >
                <Download size={17} />
              </button>
              <button
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-600 text-xs font-bold"
                title="Print or Save as PDF"
              >
                <Printer size={15} />
                PDF ({credits.dailyPdfUsed}/{credits.dailyPdfLimit})
              </button>
            </div>
          </div>
          <div className="prose prose-sm dark:prose-invert max-w-none text-gray-700 dark:text-gray-300">
            <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
              {summary}
            </ReactMarkdown>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 print:hidden">
            <button
              onClick={handleSaveToNotes}
              disabled={saving || saveSuccess}
              className={`py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50 ${
                saveSuccess ? 'bg-green-600 text-white' : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {saving ? (
                <RefreshCw size={18} className="animate-spin" />
              ) : saveSuccess ? (
                <Check size={18} />
              ) : (
                <Save size={18} />
              )}
              {saving ? 'Saving...' : saveSuccess ? 'Saved to Smart Notes!' : 'Save to Smart Notes'}
            </button>
            <button
              onClick={() => {
                saveStudyBridge({
                  target: 'quiz',
                  topic: (input || summary).replace(/[#*`_]/g, '').slice(0, 90),
                  quizType: 'subject',
                });
                navigate('/quiz');
              }}
              className="py-3 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-2 transition-all"
            >
              <Brain size={18} />
              Create Quiz from Summary
            </button>
            <button
              type="button"
              onClick={() => {
                saveStudyBridge({
                  target: 'mindmap',
                  topic: (input || summary).replace(/[#*`_]/g, '').slice(0, 80),
                  text: summary.slice(0, 3500),
                  autoSubmit: true,
                });
                navigate('/diagrams?mode=mindmap');
              }}
              className="min-h-[44px] py-3 rounded-xl font-bold bg-cyan-600 hover:bg-cyan-700 text-white flex items-center justify-center gap-2 transition-all"
            >
              <Network size={18} />
              Explore Mind Map
            </button>
            <button
              type="button"
              onClick={() => void handleBuildFlashcards()}
              disabled={buildingCards}
              className="min-h-[44px] py-3 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {buildingCards ? <Loader2 size={18} className="animate-spin" /> : <Layers size={18} />}
              {buildingCards ? 'Building Cards...' : 'Auto-Build Flashcards'}
            </button>
          </div>
          {bridgeToast && (
            <div className="print:hidden rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
              <span>{bridgeToast}</span>
              <button
                type="button"
                onClick={() => navigate('/flashcards')}
                className="underline whitespace-nowrap shrink-0"
              >
                Open Flashcards →
              </button>
            </div>
          )}
        </motion.div>
      )}

      <LanguageSelectorModal
        isOpen={showLangModal}
        mode="tool"
        title="Summary Output Language"
        value={activeLanguage}
        onSelect={(langName) => {
          setSummaryLang(langName);
          try {
            localStorage.setItem('niraj_summary_lang', langName);
          } catch {}
        }}
        onClose={() => setShowLangModal(false)}
      />
    </div>
  );
};
