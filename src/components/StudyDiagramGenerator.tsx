import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Sparkles,
  PenTool,
  BookOpen,
  Box,
  Crown,
  Lock,
  Download,
  BookmarkPlus,
  Check,
  Globe2,
  Loader2,
  Maximize2,
  Minimize2,
  AlertCircle,
  RefreshCw,
  HelpCircle,
  Layers,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useMembership } from '../lib/MembershipContext';
import {
  generateStudyDiagram,
  type Study3DPartSpec,
  type StudyDiagramResult,
  type StudyDiagramStyle,
} from '../lib/gemini';
import { saveStudyNote, recordDailyActivity } from '../lib/studyUtils';
import { SmartMic } from './SmartMic';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { StudyDiagram3DViewer } from './StudyDiagram3DViewer';
import { InteractiveMindMap } from './InteractiveMindMap';
import { useOnlineStatus } from '../lib/useOnlineStatus';
import {
  generateOfflinePresetDiagram,
  matchOfflinePresetId,
  OFFLINE_DIAGRAM_PRESETS,
} from '../data/offlineStudyDiagrams';

const SUBJECT_OPTIONS = [
  'Auto',
  'Biology',
  'Physics',
  'Chemistry',
  'Geography',
  'Mathematics',
  'Computer Science',
  'History',
];

const QUICK_TOPICS = OFFLINE_DIAGRAM_PRESETS;

function sanitizeClientSvg(raw: string): string {
  return String(raw || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '');
}

export const StudyDiagramGenerator: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { plans, activePlan, activePlanConfig, credits, hasFeature } = useMembership();
  const isOnline = useOnlineStatus();

  const [viewMode, setViewMode] = useState<'diagram' | 'mindmap'>(() => {
    if (searchParams.get('mode') === 'mindmap') return 'mindmap';
    try {
      const raw = sessionStorage.getItem('niraj_study_bridge_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.target === 'mindmap') return 'mindmap';
      }
    } catch {}
    return 'diagram';
  });

  const switchViewMode = (next: 'diagram' | 'mindmap') => {
    setViewMode(next);
    const params = new URLSearchParams(searchParams);
    if (next === 'mindmap') params.set('mode', 'mindmap');
    else params.delete('mode');
    setSearchParams(params, { replace: true });
  };

  const canUseHandwritten = activePlan === 'plus' || activePlan === 'pro';
  const canUse3d =
    (activePlan === 'plus' || activePlan === 'pro') &&
    hasFeature('diagram3d') &&
    credits.daily3dDiagramLimit > 0;
  const download3dRef = useRef<(() => void) | null>(null);

  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState<StudyDiagramStyle>('standard');
  const [subject, setSubject] = useState('Auto');
  const [language, setLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem('niraj_tool_lang_diagram');
      if (saved && saved.trim()) return saved.trim();
    } catch {}
    return aiLanguage || 'English';
  });
  const [showLangModal, setShowLangModal] = useState(false);

  const [loading, setLoading] = useState(false);
  const [converting3d, setConverting3d] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgradeLockTarget, setUpgradeLockTarget] = useState<'handwritten' | '3d' | null>(null);

  const [result, setResult] = useState<StudyDiagramResult | null>(null);
  const [selectedPart, setSelectedPart] = useState<Study3DPartSpec | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [downloadingPng, setDownloadingPng] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('niraj_tool_lang_diagram', language);
    } catch {}
  }, [language]);

  // Safe Blob URL for rendering sanitized 2D / Handwritten SVG inside <img>
  const svgBlobUrl = useMemo(() => {
    if (!result?.svg) return null;
    const clean = sanitizeClientSvg(result.svg);
    const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
    return URL.createObjectURL(blob);
  }, [result?.svg]);

  useEffect(() => {
    return () => {
      if (svgBlobUrl) URL.revokeObjectURL(svgBlobUrl);
    };
  }, [svgBlobUrl]);

  const normalRemaining = Math.max(0, credits.dailyDiagramLimit - credits.dailyDiagramUsed);
  const remaining3d = Math.max(0, credits.daily3dDiagramLimit - credits.daily3dDiagramUsed);

  const handleSelectStyle = (nextStyle: StudyDiagramStyle) => {
    if (nextStyle === 'handwritten' && !canUseHandwritten) {
      setUpgradeLockTarget('handwritten');
      setError(null);
      return;
    }
    if (nextStyle === '3d' && !canUse3d) {
      setUpgradeLockTarget('3d');
      setError(null);
      return;
    }
    setUpgradeLockTarget(null);
    setStyle(nextStyle);
  };

  const runGeneration = async (
    targetTopic: string,
    targetStyle: StudyDiagramStyle,
    targetSubject: string,
    convertFromTitle?: string
  ) => {
    const trimmed = targetTopic.trim();
    if (!trimmed) {
      setError('Please enter a study topic (e.g., Human Heart, Plant Cell, Solar System, Water Cycle).');
      return;
    }

    if (targetStyle === 'handwritten' && !canUseHandwritten) {
      setUpgradeLockTarget('handwritten');
      return;
    }

    if (targetStyle === '3d' && !canUse3d) {
      setUpgradeLockTarget('3d');
      return;
    }

    setError(null);
    setUpgradeLockTarget(null);
    setSavedSuccess(false);
    setSelectedPart(null);

    const isPresetTopic = Boolean(matchOfflinePresetId(trimmed));

    // Offline Mode: strictly allow ONLY the 8 built-in Quick Study Diagram presets
    if (!navigator.onLine) {
      if (!isPresetTopic) {
        setError(
          'Offline Mode supports only the 8 built-in Quick Study Diagrams listed below. Connect to the internet to generate custom AI diagrams.'
        );
        return;
      }
      const offlineDiagram = generateOfflinePresetDiagram({
        topic: trimmed,
        style: targetStyle,
        language,
      });
      if (offlineDiagram) {
        setResult(offlineDiagram);
        setStyle(targetStyle);
        return;
      }
    }

    if (convertFromTitle) {
      setConverting3d(true);
    } else {
      setLoading(true);
    }

    try {
      const diagram = await generateStudyDiagram({
        topic: trimmed,
        style: targetStyle,
        language,
        subject: targetSubject,
        convertFromTitle,
      });
      setResult(diagram);
      setStyle(targetStyle);
      recordDailyActivity(user).catch(() => {});
    } catch (err: any) {
      // Seamless resilience: if network drops mid-request for a listed preset, use its offline pack diagram
      if (isPresetTopic && (!navigator.onLine || /network|fetch|offline|failed to fetch/i.test(String(err?.message || '')))) {
        const offlineFallback = generateOfflinePresetDiagram({
          topic: trimmed,
          style: targetStyle,
          language,
        });
        if (offlineFallback) {
          setResult(offlineFallback);
          setStyle(targetStyle);
          return;
        }
      }
      const msg = err?.message || 'Unable to generate diagram right now. Please try again.';
      setError(msg);
      if (err?.code === 'DIAGRAM_3D_LOCKED') {
        setUpgradeLockTarget('3d');
      } else if (err?.code === 'DIAGRAM_HANDWRITTEN_LOCKED') {
        setUpgradeLockTarget('handwritten');
      }
    } finally {
      setLoading(false);
      setConverting3d(false);
    }
  };

  const handleVoiceTopic = (spokenText: string) => {
    const clean = spokenText.trim();
    if (!clean) return;
    setTopic(clean);
    const lower = clean.toLowerCase();
    if (/(hand\s*written|handwritten|hath se|haath se|notebook|pen se)/i.test(lower)) {
      if (canUseHandwritten) {
        setStyle('handwritten');
      } else {
        setUpgradeLockTarget('handwritten');
      }
    } else if (/(3d|three\s*d|3-d)/i.test(lower)) {
      if (canUse3d) {
        setStyle('3d');
      } else {
        setUpgradeLockTarget('3d');
      }
    }
  };

  const handleDownload2dPng = async () => {
    if (!result?.imageUrl && !result?.svg) return;
    setDownloadingPng(true);
    try {
      if (result.imageUrl) {
        const ext = /\.jpe?g(?:$|\?)/i.test(result.imageUrl) ? 'jpg' : 'png';
        const a = document.createElement('a');
        a.href = result.imageUrl;
        a.download = `niraj-diagram-${result.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42) || 'study'}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
      const clean = sanitizeClientSvg(result.svg || '');
      const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 1800;
          canvas.height = 1240;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            reject(new Error('Canvas not supported'));
            return;
          }
          ctx.fillStyle = result.style === 'handwritten' ? '#fdfbf3' : '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);

          const pngUrl = canvas.toDataURL('image/png');
          const a = document.createElement('a');
          a.href = pngUrl;
          a.download = `niraj-diagram-${result.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42)}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          resolve();
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('Could not render PNG'));
        };
        img.src = url;
      });
    } catch {
      // Fallback: download crisp SVG directly
      const blob = new Blob([sanitizeClientSvg(result.svg)], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `niraj-diagram-${result.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42)}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingPng(false);
    }
  };

  const handleSaveToNotes = async () => {
    if (!result || savingNote) return;
    setSavingNote(true);
    try {
      const styleLabel =
        result.style === '3d'
          ? 'Realistic 3D Study Model'
          : result.style === 'handwritten'
            ? 'Handwritten Notebook Diagram'
            : 'Textbook Study Diagram';

      const contentLines = [
        `# ${result.title}`,
        `**Type:** ${styleLabel} | **Subject:** ${result.subject} | **Language:** ${result.language}`,
        '',
        result.summary,
        '',
        '## Labeled Parts',
        ...(result.labels || []).map((l, idx) => `${idx + 1}. **${l.name}** — ${l.role}`),
        '',
        '## Exam Key Points',
        ...(result.keyPoints || []).map((kp) => `- ${kp}`),
      ].join('\n');

      await saveStudyNote({
        user,
        title: `${result.title} (${styleLabel})`,
        content: contentLines,
        summary: result.summary,
        subject: result.subject || 'Study Diagram',
        imageUrl: result.imageUrl,
        tags: ['Diagram', result.style === '3d' ? '3D Model' : result.style === 'handwritten' ? 'Handwritten' : 'Textbook'],
      });
      setSavedSuccess(true);
    } catch {
      setError('Could not save note right now. Please try again.');
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft size={22} />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight truncate flex items-center gap-2">
              <Layers size={22} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
              NIRAJ Study Diagram
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Textbook, Handwritten Notebook & Interactive 3D Models • NIRAJ SmartStudy AI
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLangModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-200 hover:border-indigo-400 transition-colors"
          >
            <Globe2 size={14} className="text-indigo-500" />
            <span>{language}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/plans')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-xs font-bold text-indigo-700 dark:text-indigo-300 tabular-nums"
          >
            <span>
              2D: {normalRemaining}/{credits.dailyDiagramLimit}
            </span>
            <span className="opacity-40">|</span>
            <span className="flex items-center gap-1">
              {canUse3d ? (
                <>
                  <Crown size={12} className="text-amber-500" />
                  3D: {remaining3d}/{credits.daily3dDiagramLimit}
                </>
              ) : (
                <>
                  <Lock size={12} className="text-amber-500" />
                  3D: Plus/Pro
                </>
              )}
            </span>
          </button>
        </div>
      </div>

      {/* Mode Switcher: Study Diagrams vs Interactive Mind-Map Explorer */}
      <div className="inline-flex rounded-xl bg-gray-100 dark:bg-[#1a1d27] p-1 border border-gray-200 dark:border-gray-800">
        <button
          type="button"
          onClick={() => switchViewMode('diagram')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
            viewMode === 'diagram'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Layers size={14} />
          Study Diagrams
        </button>
        <button
          type="button"
          onClick={() => switchViewMode('mindmap')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
            viewMode === 'mindmap'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Sparkles size={14} />
          Mind-Map Explorer
        </button>
      </div>

      {viewMode === 'mindmap' ? (
        <InteractiveMindMap />
      ) : (
        <>
      {/* Style Switcher Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => handleSelectStyle('standard')}
          className={`text-left p-4 rounded-2xl border-2 transition-all ${
            style === 'standard'
              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 shadow-sm'
              : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-[#1e1e1e] hover:border-blue-300 dark:hover:border-blue-700'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <BookOpen size={18} />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
              All Plans
            </span>
          </div>
          <h2 className="font-bold text-sm text-gray-900 dark:text-white">Textbook Diagram</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Clean NCERT-style color-coded labeled diagram ready for exams.
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleSelectStyle('handwritten')}
          className={`text-left p-4 rounded-2xl border-2 transition-all ${
            style === 'handwritten'
              ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-sm'
              : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-[#1e1e1e] hover:border-emerald-300 dark:hover:border-emerald-700'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <PenTool size={18} />
            </span>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md flex items-center gap-1 ${
                canUseHandwritten
                  ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              {canUseHandwritten ? <Crown size={11} /> : <Lock size={11} />}
              Plus &amp; Pro
            </span>
          </div>
          <h2 className="font-bold text-sm text-gray-900 dark:text-white">Handwritten Sketch</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Blue &amp; black pen hand-drawn diagram on ruled notebook paper.
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleSelectStyle('3d')}
          className={`text-left p-4 rounded-2xl border-2 transition-all relative ${
            style === '3d'
              ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/40 shadow-sm'
              : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-[#1e1e1e] hover:border-amber-400 dark:hover:border-amber-600'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center">
              <Box size={18} />
            </span>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md flex items-center gap-1 ${
                canUse3d
                  ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                  : 'bg-violet-600 text-white'
              }`}
            >
              {canUse3d ? <Crown size={11} /> : <Lock size={11} />}
              Plus &amp; Pro
            </span>
          </div>
          <h2 className="font-bold text-sm text-gray-900 dark:text-white">Realistic 3D Model</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            360° interactive PBR 3D study model with Exploded View &amp; PNG download.
          </p>
        </button>
      </div>

      {/* Membership Lock Upgrade Callout */}
      {upgradeLockTarget && (
        <div className="rounded-2xl bg-gradient-to-r from-amber-50 to-indigo-50 dark:from-amber-950/30 dark:to-indigo-950/30 border border-amber-300 dark:border-amber-700/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Crown size={20} />
            </div>
            <div>
              <h3 className="font-black text-sm text-gray-900 dark:text-white">
                {upgradeLockTarget === '3d'
                  ? 'Realistic 3D Models & 2D-to-3D Conversion are Plus & Pro Exclusive'
                  : 'Handwritten Notebook Diagrams are Plus & Pro Exclusive'}
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5 leading-relaxed">
                {upgradeLockTarget === '3d' ? (
                  <>
                    Your current <span className="font-bold">{activePlanConfig.name}</span> plan does not include Interactive 3D Models. Upgrade to{' '}
                    <span className="font-bold">Plus ({plans.plus.daily3dDiagramLimit} 3D/day + {plans.plus.dailyDiagramLimit} 2D/day)</span> or{' '}
                    <span className="font-bold">Pro ({plans.pro.daily3dDiagramLimit} 3D/day + {plans.pro.dailyDiagramLimit} 2D/day)</span> to unlock Realistic 3D Models &amp; HD downloads.
                  </>
                ) : (
                  <>
                    Your current <span className="font-bold">{activePlanConfig.name}</span> plan includes{' '}
                    <span className="font-bold">{credits.dailyDiagramLimit} Standard 2D diagrams/day</span>. Upgrade to{' '}
                    <span className="font-bold">Plus ({plans.plus.dailyDiagramLimit} 2D/day + {plans.plus.daily3dDiagramLimit} 3D/day)</span> or{' '}
                    <span className="font-bold">Pro ({plans.pro.dailyDiagramLimit} 2D/day + {plans.pro.daily3dDiagramLimit} 3D/day)</span> for Handwritten &amp; 3D Diagrams.
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/plans')}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black whitespace-nowrap transition-colors shadow-sm"
          >
            Upgrade to Plus / Pro
          </button>
        </div>
      )}

      {/* Input & Controls Card */}
      <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 flex items-center gap-2 bg-gray-50 dark:bg-[#141414] border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !loading && !converting3d) {
                  void runGeneration(topic, style, subject);
                }
              }}
              placeholder="Type or speak any study topic (e.g., Human Heart, Plant Cell, Electric Motor, Water Cycle)..."
              className="flex-1 bg-transparent outline-none text-sm text-gray-900 dark:text-white placeholder:text-gray-400"
            />
            <SmartMic onResult={handleVoiceTopic} />
          </div>

          <button
            type="button"
            disabled={loading || converting3d || !topic.trim()}
            onClick={() => void runGeneration(topic, style, subject)}
            className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-black flex items-center justify-center gap-2 transition-colors shadow-sm whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Sparkles size={17} />
                {style === '3d'
                  ? 'Build 3D Model'
                  : style === 'handwritten'
                    ? 'Draw Handwritten'
                    : 'Generate Diagram'}
              </>
            )}
          </button>
        </div>

        {/* Subject Selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 mr-1">
            Subject:
          </span>
          {SUBJECT_OPTIONS.map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => setSubject(subj)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                subject === subj
                  ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              {subj}
            </button>
          ))}
        </div>

        {/* Quick Topic Examples (Offline Ready Presets) */}
        <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Quick Study Diagrams {!isOnline ? '· Offline Mode Ready' : '· Works Online & Offline'}
            </p>
            {!isOnline && (
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                Tap any of these 8 preset diagrams to generate without internet
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_TOPICS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={loading || converting3d}
                onClick={() => {
                  setTopic(preset.topic);
                  setSubject(preset.subject);
                  void runGeneration(preset.topic, style, preset.subject);
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                  !isOnline
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                    : 'bg-gray-50 dark:bg-gray-800/80 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3.5 flex flex-wrap items-center justify-between gap-2.5 text-red-700 dark:text-red-300 text-sm">
          <div className="flex items-start gap-2.5">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Loading State */}
      {(loading || converting3d) && (
        <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl border border-gray-200 dark:border-gray-800 p-10 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center">
            <Loader2 size={28} className="text-indigo-600 dark:text-indigo-400 animate-spin" />
          </div>
          <h3 className="font-black text-base text-gray-900 dark:text-white">
            {converting3d
              ? 'Converting Diagram into Realistic Interactive 3D Model...'
              : style === '3d'
                ? 'Constructing Interactive 3D Study Model...'
                : style === 'handwritten'
                  ? 'Sketching Handwritten Notebook Diagram...'
                  : 'Illustrating Labeled Textbook Diagram...'}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 max-w-md">
            NIRAJ SmartStudy AI is labeling every component clearly in {language}.
          </p>
        </div>
      )}

      {/* Generated Result Display */}
      {result && !loading && !converting3d && (
        <div className="space-y-5">
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-2xl p-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
                  {result.subject}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 text-[11px] font-bold">
                  {result.style === '3d'
                    ? 'Interactive 3D'
                    : result.style === 'handwritten'
                      ? 'Handwritten Notebook'
                      : 'Textbook 2D'}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white mt-1">
                {result.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {result.style !== '3d' && (
                <button
                  type="button"
                  onClick={() => {
                    if (!canUse3d) {
                      setUpgradeLockTarget('3d');
                      return;
                    }
                    void runGeneration(topic || result.title, '3d', subject, result.title);
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-colors shadow-sm ${
                    canUse3d
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white'
                      : 'bg-violet-600 hover:bg-violet-700 text-white'
                  }`}
                >
                  {canUse3d ? <Box size={15} /> : <Lock size={14} />}
                  <span>{canUse3d ? 'Convert to Realistic 3D' : '3D Model (Plus / Pro)'}</span>
                </button>
              )}

              {result.style === '3d' && (
                <button
                  type="button"
                  onClick={() => {
                    if (!canUseHandwritten) {
                      setUpgradeLockTarget('handwritten');
                      return;
                    }
                    void runGeneration(topic || result.title, 'handwritten', subject);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 transition-colors"
                >
                  <PenTool size={14} />
                  <span>Handwritten 2D</span>
                </button>
              )}

              {/* Universal HD PNG Download for Textbook 2D, Handwritten, AND Interactive 3D Models */}
              <button
                type="button"
                disabled={downloadingPng}
                onClick={() => {
                  if (result.style === '3d') {
                    download3dRef.current?.();
                  } else {
                    void handleDownload2dPng();
                  }
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-colors shadow-sm"
              >
                {downloadingPng ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                <span>{result.style === '3d' ? 'Download 3D PNG' : 'Download PNG'}</span>
              </button>

              <button
                type="button"
                disabled={savingNote || savedSuccess}
                onClick={() => void handleSaveToNotes()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-70 text-white text-xs font-bold transition-colors"
              >
                {savedSuccess ? (
                  <>
                    <Check size={14} />
                    <span>Saved</span>
                  </>
                ) : savingNote ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <>
                    <BookmarkPlus size={14} />
                    <span>Save to Notes</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void runGeneration(topic || result.title, result.style, subject)}
                className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 transition-colors"
                title="Regenerate Diagram"
              >
                <RefreshCw size={15} />
              </button>
            </div>
          </div>

          {/* Main Visual Viewport: 3D PBR Viewer OR 2D Textbook/Handwritten Canvas */}
          {result.style === '3d' && result.scene3d ? (
            <StudyDiagram3DViewer
              title={result.title}
              sceneSpec={result.scene3d}
              selectedPartId={selectedPart?.id ?? null}
              onSelectPart={setSelectedPart}
              onRegisterDownload={(fn) => {
                download3dRef.current = fn;
              }}
            />
          ) : (
            <div className="relative bg-white dark:bg-[#1e1e1e] rounded-2xl border border-gray-200 dark:border-gray-800 p-3 sm:p-4 shadow-sm">
              <div className="flex items-center justify-end gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                >
                  {zoomed ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                  <span>{zoomed ? 'Fit View' : 'Zoom'}</span>
                </button>
              </div>
              <div
                className={`w-full overflow-auto rounded-xl border border-gray-200 dark:border-gray-700 ${
                  result.style === 'handwritten' ? 'bg-[#fdfbf3]' : 'bg-white'
                }`}
              >
                {result.imageUrl ? (
                  <img
                    src={result.imageUrl}
                    alt={result.title}
                    className={`mx-auto block transition-all ${
                      zoomed ? 'w-[140%] max-w-none' : 'w-full h-auto max-h-[620px] object-contain'
                    }`}
                  />
                ) : svgBlobUrl ? (
                  <img
                    src={svgBlobUrl}
                    alt={result.title}
                    className={`mx-auto block transition-all ${
                      zoomed ? 'w-[140%] max-w-none' : 'w-full h-auto max-h-[620px] object-contain'
                    }`}
                  />
                ) : null}
              </div>
            </div>
          )}

          {/* Summary, Parts Inspector & Exam Key Points */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Explanation + Key Points */}
            <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1.5">
                  Teacher Summary
                </h3>
                <p className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed">
                  {result.summary}
                </p>
              </div>

              {result.keyPoints && result.keyPoints.length > 0 && (
                <div className="pt-3 border-t border-gray-100 dark:border-gray-800">
                  <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                    Exam Key Points
                  </h4>
                  <ul className="space-y-2">
                    {result.keyPoints.map((pt, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300"
                      >
                        <span className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/quiz')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-xs font-bold text-gray-800 dark:text-gray-200 transition-colors"
                >
                  <HelpCircle size={14} className="text-green-600" />
                  Practice Smart Quiz on this Topic
                </button>
              </div>
            </div>

            {/* Labeled Parts List (interactive with 3D model when in 3D mode) */}
            <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
              <h3 className="text-sm font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-3">
                Labeled Parts ({result.style === '3d' && result.scene3d ? result.scene3d.parts.length : result.labels.length})
              </h3>

              {result.style === '3d' && result.scene3d ? (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {result.scene3d.parts.map((part, idx) => {
                    const isSelected = selectedPart?.id === part.id;
                    return (
                      <button
                        key={`${part.id}-${idx}`}
                        type="button"
                        onClick={() => setSelectedPart(isSelected ? null : part)}
                        className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-2.5 ${
                          isSelected
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40'
                            : 'border-gray-100 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 bg-gray-50/70 dark:bg-[#161616]'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5"
                          style={{ backgroundColor: part.color }}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
                            {part.name}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                            {part.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {result.labels.length > 0 ? (
                    result.labels.map((lbl, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-[#161616]"
                      >
                        <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
                          {idx + 1}. {lbl.name}
                        </p>
                        {lbl.role && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                            {lbl.role}
                          </p>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      All labels are shown directly inside the generated diagram above.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {/* Language Picker Modal */}
      <LanguageSelectorModal
        isOpen={showLangModal}
        onClose={() => setShowLangModal(false)}
        value={language}
        mode="tool"
        onSelect={(lang) => {
          setLanguage(lang);
        }}
        title="Select Diagram Label Language"
      />
    </div>
  );
};
