import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Volume2,
  Copy,
  Check,
  ArrowLeft,
  ArrowLeftRight,
  X,
  Search,
  ChevronDown,
  Pin,
  Camera,
  Image as ImageIcon,
  Type,
  History,
  Maximize2,
  ClipboardPaste,
  Trash2,
  RotateCw,
  Globe,
  FileText,
  Sparkles,
  Lock,
  Crown,
} from 'lucide-react';
import {
  translateTextAdvanced,
  translatePhoto,
  type TranslationTone,
  type TranslationExampleItem,
} from '../lib/gemini';
import { SmartMic } from './SmartMic';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import {
  resolveEffectivePlanTier,
  isPlusOrHigher,
  isProPlan,
  type RequiredPlanTier,
} from '../lib/planTierAccess';
import { recordDailyActivity } from '../lib/studyUtils';
import {
  PINNED_LANGUAGES,
  ALPHABETICAL_LANGUAGES,
  getLanguageMeta,
  type TranslationLanguage,
} from '../lib/translationLanguages';
import { useVoiceStudio } from '../lib/VoiceStudioContext';

type PickerTarget = 'source' | 'target' | null;
type InputMode = 'text' | 'photo';
type RegionFilter = 'all' | 'Indian' | 'Global';
type PhotoResultView = 'translated' | 'compare';

interface TranslationHistoryItem {
  id: string;
  mode: InputMode;
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  transliteration?: string;
  timestamp: number;
}

const RECENT_LANGS_KEY = 'niraj_translator_recent_langs_v2';
const HISTORY_STORAGE_KEY = 'niraj_translator_history_v2';
const DEFAULT_RECENT_LANGS = ['Hindi', 'English', 'Hinglish', 'Bengali', 'Tamil', 'Spanish'];
const MAX_TEXT_LENGTH = 5000;

const RTL_PREFIXES = [
  'arabic',
  'urdu',
  'persian',
  'hebrew',
  'pashto',
  'sindhi',
  'kashmiri',
  'uyghur',
  'yiddish',
  'dhivehi',
  'balochi',
  'dari',
  'deccani',
  'kurdish (sorani)',
  'malay (jawi)',
  'saraiki',
];

function isRtlLanguage(langName: string): boolean {
  const lower = (langName || '').trim().toLowerCase();
  return RTL_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota limits
  }
}

/**
 * Compresses large mobile camera photos cleanly to <= 1600px JPEG for fast, accurate OCR translation.
 */
async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.onload = () => {
      const originalDataUrl = String(reader.result || '');
      if (!originalDataUrl.startsWith('data:image/')) {
        reject(new Error('Please select a valid image file.'));
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(originalDataUrl);
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width <= maxDim && height <= maxDim && file.size <= 1_400_000) {
          resolve(originalDataUrl);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(width, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(originalDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

const TONE_OPTIONS: { id: TranslationTone; label: string; requiredTier: RequiredPlanTier }[] = [
  { id: 'natural', label: 'Natural', requiredTier: 'free' },
  { id: 'simple', label: 'Simple', requiredTier: 'plus' },
  { id: 'formal', label: 'Formal', requiredTier: 'plus' },
  { id: 'academic', label: 'Academic', requiredTier: 'pro' },
];

function getToneExamplesMeta(tone: TranslationTone): {
  title: string;
  subtitle: string;
  badgeClass: string;
} {
  if (tone === 'academic') {
    return {
      title: 'College & Academic Examples (शैक्षणिक उदाहरण)',
      subtitle: 'Scholarly, classroom & exam-ready usage',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    };
  }
  if (tone === 'formal') {
    return {
      title: 'Formal Examples (औपचारिक उदाहरण)',
      subtitle: 'Polite, official, office & letter usage',
      badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    };
  }
  return {
    title: 'Simple Examples (सरल उदाहरण)',
    subtitle: 'Easy everyday spoken usage',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  };
}

export const Translator: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activePlan } = useMembership();
  const effectivePlan = resolveEffectivePlanTier(activePlan, user);
  const canUsePlusTranslator = isPlusOrHigher(effectivePlan);
  const canUseProTranslator = isProPlan(effectivePlan);
  const canUsePhotoTranslation = canUsePlusTranslator;

  const isToneAllowed = useCallback(
    (toneId: TranslationTone): boolean => {
      if (toneId === 'natural') return true;
      if (toneId === 'simple' || toneId === 'formal') return canUsePlusTranslator;
      if (toneId === 'academic') return canUseProTranslator;
      return false;
    },
    [canUsePlusTranslator, canUseProTranslator]
  );

  const { speakText } = useVoiceStudio();

  // Mode & Languages
  const [mode, setMode] = useState<InputMode>('text');
  const [sourceLang, setSourceLang] = useState('Auto Detect');
  const [targetLang, setTargetLang] = useState('Hindi');
  const [detectedLang, setDetectedLang] = useState<string | null>(null);
  const [tone, setTone] = useState<TranslationTone>('natural');
  const [upgradeNotice, setUpgradeNotice] = useState<{
    tier: 'plus' | 'pro';
    message: string;
  } | null>(null);

  // Text Mode State
  const [text, setText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [transliteration, setTransliteration] = useState('');
  const [examples, setExamples] = useState<TranslationExampleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isToneAllowed(tone)) {
      setTone('natural');
      setExamples([]);
      setPhotoExamples([]);
    }
  }, [isToneAllowed, tone]);

  useEffect(() => {
    if (mode === 'photo' && !canUsePhotoTranslation) {
      setMode('text');
    }
  }, [canUsePhotoTranslation, mode]);

  // Photo Mode State
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoExtractedText, setPhotoExtractedText] = useState('');
  const [photoTranslatedText, setPhotoTranslatedText] = useState('');
  const [photoTransliteration, setPhotoTransliteration] = useState('');
  const [photoExamples, setPhotoExamples] = useState<TranslationExampleItem[]>([]);
  const [photoDetectedLang, setPhotoDetectedLang] = useState<string | null>(null);
  const [photoView, setPhotoView] = useState<PhotoResultView>('translated');
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);

  // UI Helpers
  const [copiedTarget, setCopiedTarget] = useState(false);
  const [copiedOriginal, setCopiedOriginal] = useState(false);
  const [openPicker, setOpenPicker] = useState<PickerTarget>(null);
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [fullscreenText, setFullscreenText] = useState<{
    text: string;
    lang: string;
    transliteration?: string;
  } | null>(null);

  const [recentLangs, setRecentLangs] = useState<string[]>(() =>
    readLocalJson<string[]>(RECENT_LANGS_KEY, DEFAULT_RECENT_LANGS)
  );
  const [history, setHistory] = useState<TranslationHistoryItem[]>(() =>
    readLocalJson<TranslationHistoryItem[]>(HISTORY_STORAGE_KEY, [])
  );

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const pushRecentLang = useCallback((langName: string) => {
    if (!langName || langName === 'Auto Detect') return;
    setRecentLangs((prev) => {
      const next = [langName, ...prev.filter((item) => item !== langName)].slice(0, 6);
      writeLocalJson(RECENT_LANGS_KEY, next);
      return next;
    });
  }, []);

  const pushHistory = useCallback((item: Omit<TranslationHistoryItem, 'id' | 'timestamp'>) => {
    setHistory((prev) => {
      const next: TranslationHistoryItem[] = [
        {
          ...item,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: Date.now(),
        },
        ...prev.filter(
          (h) =>
            !(
              h.sourceText === item.sourceText &&
              h.targetLang === item.targetLang &&
              h.mode === item.mode
            )
        ),
      ].slice(0, 20);
      writeLocalJson(HISTORY_STORAGE_KEY, next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (openPicker) {
      setSearchQuery('');
      setRegionFilter('all');
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [openPicker]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesQuery = useCallback(
    (lang: TranslationLanguage, q: string) => {
      if (regionFilter !== 'all' && lang.region !== regionFilter) return false;
      if (!q) return true;
      return (
        lang.name.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.region.toLowerCase().includes(q)
      );
    },
    [regionFilter]
  );

  const filteredPinned = useMemo(
    () => PINNED_LANGUAGES.filter((lang) => matchesQuery(lang, normalizedQuery)),
    [matchesQuery, normalizedQuery]
  );

  const filteredAlphabetical = useMemo(
    () => ALPHABETICAL_LANGUAGES.filter((lang) => matchesQuery(lang, normalizedQuery)),
    [matchesQuery, normalizedQuery]
  );

  const filteredRecent = useMemo(() => {
    if (normalizedQuery || regionFilter !== 'all') return [];
    const pinnedSet = new Set(PINNED_LANGUAGES.map((p) => p.name));
    return recentLangs
      .filter((name) => !pinnedSet.has(name))
      .map((name) => getLanguageMeta(name));
  }, [recentLangs, normalizedQuery, regionFilter]);

  const showAutoDetectOption =
    openPicker === 'source' &&
    regionFilter === 'all' &&
    (!normalizedQuery || 'auto detect'.includes(normalizedQuery));

  const totalMatches =
    (showAutoDetectOption ? 1 : 0) + filteredPinned.length + filteredAlphabetical.length;

  const runTextTranslation = useCallback(
    async (
      inputText: string,
      nextTargetLang: string,
      nextSourceLang: string,
      nextTone: TranslationTone
    ) => {
      if (!inputText.trim()) return;
      setLoading(true);
      setError(null);
      try {
        const res = await translateTextAdvanced(
          inputText,
          nextTargetLang,
          nextSourceLang,
          nextTone
        );
        if (!res.text) {
          setTranslatedText('');
          setTransliteration('');
          setExamples([]);
          setError('Could not translate this text right now. Please try again.');
          return;
        }
        setTranslatedText(res.text);
        setTransliteration(res.transliteration || '');
        setExamples(
          canUsePlusTranslator && nextTone !== 'natural' && Array.isArray(res.examples)
            ? res.examples
            : []
        );
        const resolvedSource =
          nextSourceLang === 'Auto Detect' ? res.detectedLanguage || 'Detected' : nextSourceLang;
        setDetectedLang(nextSourceLang === 'Auto Detect' ? res.detectedLanguage || null : null);
        pushRecentLang(nextTargetLang);
        pushHistory({
          mode: 'text',
          sourceLang: resolvedSource,
          targetLang: nextTargetLang,
          sourceText: inputText.trim(),
          translatedText: res.text,
          transliteration: res.transliteration,
        });
        recordDailyActivity(user).catch(() => {});
      } catch (err: any) {
        console.warn('Translation failed:', err?.message || err);
        setError(err?.message || 'Translation failed. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [canUsePlusTranslator, pushHistory, pushRecentLang, user]
  );

  const runPhotoTranslation = useCallback(
    async (
      imageData: string,
      nextTargetLang: string,
      nextSourceLang: string,
      nextTone: TranslationTone
    ) => {
      if (!imageData) return;
      setLoading(true);
      setError(null);
      try {
        const res = await translatePhoto(imageData, nextTargetLang, nextSourceLang, nextTone);
        if (!res.translatedText && !res.extractedText) {
          setPhotoExtractedText('');
          setPhotoTranslatedText('');
          setPhotoTransliteration('');
          setPhotoExamples([]);
          setPhotoDetectedLang(null);
          setError(
            'No readable text was found in this photo. Try a clearer photo with better lighting.'
          );
          return;
        }
        setPhotoExtractedText(res.extractedText);
        setPhotoTranslatedText(res.translatedText);
        setPhotoTransliteration(res.transliteration || '');
        setPhotoExamples(
          canUsePlusTranslator && nextTone !== 'natural' && Array.isArray(res.examples)
            ? res.examples
            : []
        );
        const resolvedDetected =
          nextSourceLang === 'Auto Detect' ? res.detectedLanguage || null : null;
        setPhotoDetectedLang(resolvedDetected);
        pushRecentLang(nextTargetLang);
        pushHistory({
          mode: 'photo',
          sourceLang: resolvedDetected || nextSourceLang,
          targetLang: nextTargetLang,
          sourceText: res.extractedText || 'Photo text',
          translatedText: res.translatedText,
          transliteration: res.transliteration,
        });
        recordDailyActivity(user).catch(() => {});
      } catch (err: any) {
        console.warn('Photo translation failed:', err?.message || err);
        setError(err?.message || 'Could not translate this photo. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [canUsePlusTranslator, pushHistory, pushRecentLang, user]
  );

  const promptPhotoUpgrade = useCallback(() => {
    setUpgradeNotice({
      tier: 'plus',
      message:
        'Photo & Camera Translation is available for Plus (₹49) and Pro (₹99) members. Upgrade to translate photos, notes, and books instantly!',
    });
  }, []);

  const handlePhotoFile = useCallback(
    async (file: File | null | undefined) => {
      if (!file) return;
      if (!canUsePhotoTranslation) {
        promptPhotoUpgrade();
        return;
      }
      if (!file.type.startsWith('image/')) {
        setError('Please choose a valid photo (JPG, PNG, or WebP).');
        return;
      }
      setError(null);
      setUpgradeNotice(null);
      setMode('photo');
      try {
        const compressed = await compressImageFile(file);
        setPhotoDataUrl(compressed);
        setPhotoExtractedText('');
        setPhotoTranslatedText('');
        setPhotoTransliteration('');
        setPhotoDetectedLang(null);
        await runPhotoTranslation(compressed, targetLang, sourceLang, tone);
      } catch (err: any) {
        setError(err?.message || 'Unable to load the selected photo.');
      }
    },
    [canUsePhotoTranslation, promptPhotoUpgrade, runPhotoTranslation, sourceLang, targetLang, tone]
  );

  // Support pasting an image directly in Photo mode (like Google Translate web)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handlePhotoFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handlePhotoFile]);

  const handleSelectLanguage = (langName: string) => {
    const currentPicker = openPicker;
    setOpenPicker(null);

    if (currentPicker === 'source') {
      setSourceLang(langName);
      setDetectedLang(null);
      setPhotoDetectedLang(null);
      if (langName !== 'Auto Detect') pushRecentLang(langName);
      if (mode === 'text' && text.trim() && translatedText) {
        void runTextTranslation(text, targetLang, langName, tone);
      } else if (mode === 'photo' && photoDataUrl) {
        void runPhotoTranslation(photoDataUrl, targetLang, langName, tone);
      }
    } else if (currentPicker === 'target') {
      setTargetLang(langName);
      pushRecentLang(langName);
      if (mode === 'text' && text.trim()) {
        void runTextTranslation(text, langName, sourceLang, tone);
      } else if (mode === 'photo' && photoDataUrl) {
        void runPhotoTranslation(photoDataUrl, langName, sourceLang, tone);
      }
    }
  };

  const handleQuickTargetSelect = (langName: string) => {
    if (langName === targetLang) return;
    setTargetLang(langName);
    pushRecentLang(langName);
    if (mode === 'text' && text.trim()) {
      void runTextTranslation(text, langName, sourceLang, tone);
    } else if (mode === 'photo' && photoDataUrl) {
      void runPhotoTranslation(photoDataUrl, langName, sourceLang, tone);
    }
  };

  const handleToneChange = (nextTone: TranslationTone) => {
    if (!isToneAllowed(nextTone)) {
      if (nextTone === 'academic') {
        setUpgradeNotice({
          tier: 'pro',
          message:
            'Academic (शैक्षणिक) translation style is exclusive to Pro (₹99) members. Upgrade to Pro to unlock all translation styles!',
        });
      } else {
        setUpgradeNotice({
          tier: 'plus',
          message:
            'Simple (सरल) and Formal (औपचारिक) translation styles unlock with Plus (₹49) or Pro (₹99). Free users can use Natural (प्राकृतिक).',
        });
      }
      return;
    }
    setUpgradeNotice(null);
    setTone(nextTone);
    if (nextTone === 'natural') {
      setExamples([]);
      setPhotoExamples([]);
    }
    if (mode === 'text' && text.trim()) {
      void runTextTranslation(text, targetLang, sourceLang, nextTone);
    } else if (mode === 'photo' && photoDataUrl) {
      void runPhotoTranslation(photoDataUrl, targetLang, sourceLang, nextTone);
    }
  };

  const activeDetected = mode === 'photo' ? photoDetectedLang : detectedLang;
  const canSwap = sourceLang !== 'Auto Detect' || Boolean(activeDetected && activeDetected !== 'None');

  const swapLanguages = () => {
    if (!canSwap) return;
    const effectiveSource =
      sourceLang === 'Auto Detect' ? activeDetected || 'English' : sourceLang;
    const nextSource = targetLang;
    const nextTarget = effectiveSource;

    setSourceLang(nextSource);
    setTargetLang(nextTarget);
    setDetectedLang(null);
    setPhotoDetectedLang(null);

    if (mode === 'text') {
      const prevTranslated = translatedText;
      setText(prevTranslated);
      setTranslatedText(text);
      setTransliteration('');
      setExamples([]);
      if (prevTranslated.trim()) {
        void runTextTranslation(prevTranslated, nextTarget, nextSource, tone);
      }
    } else if (mode === 'photo' && photoDataUrl) {
      void runPhotoTranslation(photoDataUrl, nextTarget, nextSource, tone);
    }
  };

  const handleSpeak = (spokenText: string, lang: string) => {
    if (!spokenText.trim()) return;
    const effectiveLang =
      lang === 'Auto Detect' ? activeDetected || 'English' : lang;
    void speakText(spokenText, { language: effectiveLang });
  };

  const handleCopy = async (copyText: string, kind: 'target' | 'original' = 'target') => {
    if (!copyText) return;
    try {
      await navigator.clipboard.writeText(copyText);
      if (kind === 'target') {
        setCopiedTarget(true);
        window.setTimeout(() => setCopiedTarget(false), 1800);
      } else {
        setCopiedOriginal(true);
        window.setTimeout(() => setCopiedOriginal(false), 1800);
      }
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        setText(clip.slice(0, MAX_TEXT_LENGTH));
      }
    } catch {
      // ignore clipboard permission denied
    }
  };

  const handleClearPhoto = () => {
    setPhotoDataUrl(null);
    setPhotoExtractedText('');
    setPhotoTranslatedText('');
    setPhotoTransliteration('');
    setPhotoExamples([]);
    setPhotoDetectedLang(null);
    setError(null);
  };

  const handleMovePhotoTextToEditor = () => {
    if (!photoExtractedText.trim()) return;
    setText(photoExtractedText);
    setTranslatedText(photoTranslatedText);
    setTransliteration(photoTransliteration);
    setExamples(photoExamples);
    setDetectedLang(photoDetectedLang);
    setMode('text');
  };

  const handleRestoreHistory = (item: TranslationHistoryItem) => {
    setMode('text');
    setSourceLang(item.sourceLang === 'Detected' ? 'Auto Detect' : item.sourceLang);
    setTargetLang(item.targetLang);
    setText(item.sourceText);
    setTranslatedText(item.translatedText);
    setTransliteration(item.transliteration || '');
    setExamples([]);
    setDetectedLang(null);
    setShowHistory(false);
  };

  const handleClearHistory = () => {
    setHistory([]);
    writeLocalJson(HISTORY_STORAGE_KEY, []);
  };

  const activeSelectedValue = openPicker === 'source' ? sourceLang : targetLang;
  const targetMeta = getLanguageMeta(targetLang);
  const sourceMeta = sourceLang === 'Auto Detect' ? null : getLanguageMeta(sourceLang);
  const targetRtl = isRtlLanguage(targetLang);
  const sourceRtl = isRtlLanguage(
    sourceLang === 'Auto Detect' ? activeDetected || '' : sourceLang
  );

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-10">
      {/* Hidden File Inputs for Camera & Gallery */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          void handlePhotoFile(f);
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          void handlePhotoFile(f);
        }}
      />

      {/* Top Editorial Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Go back"
            className="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171717] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
              Smart Translator
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Text · Photo · Voice · Instant Auto-Detect
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowHistory((prev) => !prev)}
          aria-label="Translation history"
          className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors shrink-0 cursor-pointer ${
            showHistory
              ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171717] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <History size={16} />
          <span className="hidden sm:inline">History</span>
        </button>
      </div>

      {/* Mode Switcher + Tone Bar (Google Translate Clean Toolbar) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Input Mode Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Translation input mode"
          className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#171717] border border-slate-200/80 dark:border-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'text'}
            onClick={() => {
              setMode('text');
              setError(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              mode === 'text'
                ? 'bg-white dark:bg-[#252525] text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Type size={16} />
            <span>Text</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'photo'}
            onClick={() => {
              if (!canUsePhotoTranslation) {
                promptPhotoUpgrade();
                return;
              }
              setUpgradeNotice(null);
              setMode('photo');
              setError(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              mode === 'photo'
                ? 'bg-white dark:bg-[#252525] text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Camera size={16} />
            <span>Photo &amp; Camera</span>
            {!canUsePhotoTranslation && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-bold">
                <Lock size={10} />
                Plus
              </span>
            )}
          </button>
        </div>

        {/* Translation Style / Tone Selector (Natural: Free, Simple & Formal: Plus, Academic: Pro) */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#171717] border border-slate-200/80 dark:border-slate-800 overflow-x-auto max-w-full">
          {TONE_OPTIONS.map((opt) => {
            const allowed = isToneAllowed(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleToneChange(opt.id)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  tone === opt.id
                    ? 'bg-white dark:bg-[#252525] text-slate-900 dark:text-white shadow-sm'
                    : allowed
                      ? 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
              >
                <span>{opt.label}</span>
                {!allowed && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-bold ${
                      opt.requiredTier === 'pro'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                    }`}
                  >
                    {opt.requiredTier === 'pro' ? <Crown size={9} /> : <Lock size={9} />}
                    {opt.requiredTier === 'pro' ? 'Pro' : 'Plus'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Membership Upgrade Banner for Locked Tones / Photo Translation */}
      <AnimatePresence>
        {upgradeNotice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
              upgradeNotice.tier === 'pro'
                ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-100'
                : 'bg-sky-50 dark:bg-sky-950/35 border-sky-200 dark:border-sky-800/70 text-sky-900 dark:text-sky-100'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <Crown
                size={18}
                className={
                  upgradeNotice.tier === 'pro'
                    ? 'text-amber-500 shrink-0'
                    : 'text-sky-500 shrink-0'
                }
              />
              <p className="text-xs sm:text-sm font-medium leading-snug">{upgradeNotice.message}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/plans')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold text-white transition cursor-pointer ${
                  upgradeNotice.tier === 'pro'
                    ? 'bg-amber-500 hover:bg-amber-600'
                    : 'bg-sky-600 hover:bg-sky-700'
                }`}
              >
                {upgradeNotice.tier === 'pro' ? 'Upgrade to Pro' : 'Upgrade to Plus'}
              </button>
              <button
                type="button"
                onClick={() => setUpgradeNotice(null)}
                aria-label="Dismiss upgrade message"
                className="p-1 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Translator Studio Surface */}
      <div className="bg-white dark:bg-[#16181f] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {/* Dual Language Selector Header Bar */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111319]">
          {/* Source Language Button */}
          <button
            type="button"
            onClick={() => setOpenPicker('source')}
            className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-white dark:hover:bg-slate-800/80 transition-colors text-left cursor-pointer"
          >
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-slate-400">
                {sourceLang === 'Auto Detect' && activeDetected && activeDetected !== 'None'
                  ? `Detected · ${activeDetected}`
                  : 'Source Language'}
              </span>
              <span className="block text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {sourceLang}
                {sourceMeta && sourceMeta.nativeName !== sourceMeta.name ? (
                  <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                    {sourceMeta.nativeName}
                  </span>
                ) : null}
              </span>
            </div>
            <ChevronDown size={17} className="text-slate-400 shrink-0" />
          </button>

          {/* Swap Button */}
          <button
            type="button"
            onClick={swapLanguages}
            disabled={!canSwap || loading}
            title={
              canSwap
                ? 'Swap source and target languages'
                : 'Translate or pick a source language to swap'
            }
            className="w-10 h-10 flex items-center justify-center rounded-xl bg-white dark:bg-[#1e212b] border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 transition-all active:scale-95 disabled:opacity-40 shrink-0 cursor-pointer"
          >
            <ArrowLeftRight size={17} />
          </button>

          {/* Target Language Button */}
          <button
            type="button"
            onClick={() => setOpenPicker('target')}
            className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-white dark:hover:bg-slate-800/80 transition-colors text-right cursor-pointer"
          >
            <ChevronDown size={17} className="text-slate-400 shrink-0" />
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-slate-400">
                Translate To
              </span>
              <span className="block text-sm sm:text-base font-bold text-blue-600 dark:text-blue-400 truncate">
                {targetLang}
                {targetMeta.nativeName !== targetMeta.name ? (
                  <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                    {targetMeta.nativeName}
                  </span>
                ) : null}
              </span>
            </div>
          </button>
        </div>

        {/* Quick Target Language Switcher Strip */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-slate-100 dark:border-slate-800/80 overflow-x-auto no-scrollbar bg-white dark:bg-[#16181f]">
          <span className="text-[11px] font-medium text-slate-400 shrink-0 mr-1">Quick:</span>
          {recentLangs.map((langName) => {
            const isSelected = targetLang === langName;
            return (
              <button
                key={`quick-${langName}`}
                type="button"
                onClick={() => handleQuickTargetSelect(langName)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {langName}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setOpenPicker('target')}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap transition-colors cursor-pointer"
          >
            More languages...
          </button>
        </div>

        {/* WORKSPACE BODY: TEXT MODE vs PHOTO MODE */}
        {mode === 'text' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            {/* LEFT PANEL: Source Text Input */}
            <div className="flex flex-col p-4 sm:p-5 min-h-[250px] sm:min-h-[300px]">
              <div className="flex-1 relative">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value.slice(0, MAX_TEXT_LENGTH))}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && text.trim() && !loading) {
                      e.preventDefault();
                      void runTextTranslation(text, targetLang, sourceLang, tone);
                    }
                  }}
                  dir={sourceRtl ? 'rtl' : 'ltr'}
                  placeholder="Enter or paste text to translate..."
                  className="w-full h-44 sm:h-52 bg-transparent text-base sm:text-lg font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-none leading-relaxed pr-8"
                />
                {text && (
                  <button
                    type="button"
                    onClick={() => {
                      setText('');
                      setTranslatedText('');
                      setTransliteration('');
                      setExamples([]);
                      setDetectedLang(null);
                      setError(null);
                    }}
                    aria-label="Clear text"
                    className="absolute top-0 right-0 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>

              {/* Source Bottom Action Bar */}
              <div className="pt-3 mt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <SmartMic
                    onResult={(spoken) =>
                      setText((prev) => `${prev ? `${prev} ` : ''}${spoken}`.slice(0, MAX_TEXT_LENGTH))
                    }
                  />
                  <button
                    type="button"
                    onClick={() => handleSpeak(text, sourceLang)}
                    disabled={!text.trim()}
                    title="Listen to source text"
                    className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Volume2 size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePasteFromClipboard()}
                    title="Paste from clipboard"
                    className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <ClipboardPaste size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!canUsePhotoTranslation) {
                        promptPhotoUpgrade();
                        return;
                      }
                      setUpgradeNotice(null);
                      setMode('photo');
                    }}
                    title={
                      canUsePhotoTranslation
                        ? 'Translate from photo or camera'
                        : 'Photo translation requires Plus or Pro plan'
                    }
                    className="relative p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Camera size={18} />
                    {!canUsePhotoTranslation && (
                      <Lock
                        size={10}
                        className="absolute -top-0.5 -right-0.5 text-sky-500 bg-white dark:bg-[#16181f] rounded-full"
                      />
                    )}
                  </button>
                  <span className="text-[11px] text-slate-400 tabular-nums ml-1">
                    {text.length}/{MAX_TEXT_LENGTH}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void runTextTranslation(text, targetLang, sourceLang, tone)}
                  disabled={!text.trim() || loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition-all active:scale-[0.98] disabled:opacity-45 cursor-pointer"
                >
                  {loading ? (
                    <RotateCw size={16} className="animate-spin" />
                  ) : (
                    <Sparkles size={16} />
                  )}
                  <span>{loading ? 'Translating...' : 'Translate'}</span>
                </button>
              </div>
            </div>

            {/* RIGHT PANEL: Translated Output (Strictly protected from UI auto-translation!) */}
            <div className="flex flex-col p-4 sm:p-5 min-h-[250px] sm:min-h-[300px] bg-slate-50/50 dark:bg-[#12141b]">
              <div className="flex-1">
                {loading && !translatedText ? (
                  <div className="space-y-3 py-2 animate-pulse">
                    <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                    <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
                    <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
                  </div>
                ) : translatedText ? (
                  <div data-no-translate="true" translate="no" className="notranslate space-y-3">
                    <p
                      data-no-translate="true"
                      translate="no"
                      dir={targetRtl ? 'rtl' : 'ltr'}
                      className="notranslate text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap"
                    >
                      {translatedText}
                    </p>
                    {transliteration && (
                      <p
                        data-no-translate="true"
                        translate="no"
                        className="notranslate text-xs sm:text-sm text-slate-500 dark:text-slate-400 italic leading-relaxed border-t border-slate-200/70 dark:border-slate-800 pt-2.5"
                      >
                        {transliteration}
                      </p>
                    )}

                    {/* Style-Matched Spoken Examples (Plus & Pro ONLY · Simple / Formal / Academic) */}
                    {canUsePlusTranslator && tone !== 'natural' && examples.length > 0 && (() => {
                      const meta = getToneExamplesMeta(tone);
                      return (
                        <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div>
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.badgeClass}`}
                              >
                                <Sparkles size={11} />
                                {meta.title}
                              </span>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {meta.subtitle}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleSpeak(
                                  examples.map((item) => item.sentence).join('. '),
                                  targetLang
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600/10 hover:bg-blue-600/20 text-blue-700 dark:text-blue-300 text-[11px] font-bold transition-colors cursor-pointer"
                              title="Listen to all examples"
                            >
                              <Volume2 size={13} />
                              <span>Listen All</span>
                            </button>
                          </div>

                          <div className="space-y-2">
                            {examples.map((ex, idx) => (
                              <div
                                key={`text-ex-${idx}`}
                                className="flex items-start justify-between gap-2.5 p-2.5 rounded-xl bg-white dark:bg-[#191c26] border border-slate-200/80 dark:border-slate-800"
                              >
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  {ex.contextLabel && (
                                    <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                                      {ex.contextLabel}
                                    </span>
                                  )}
                                  <p
                                    data-no-translate="true"
                                    translate="no"
                                    dir={targetRtl ? 'rtl' : 'ltr'}
                                    className="notranslate text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed"
                                  >
                                    {ex.sentence}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleSpeak(ex.sentence, targetLang)}
                                  title="Listen to example"
                                  aria-label={`Listen to example ${idx + 1}`}
                                  className="shrink-0 p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                                >
                                  <Volume2 size={15} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="h-full flex flex-col justify-center text-slate-400 dark:text-slate-500 py-8">
                    <p className="text-base font-medium">Translation</p>
                    <p className="text-xs mt-1">
                      Select any source &amp; target language or switch to Photo mode to translate images.
                    </p>
                  </div>
                )}
              </div>

              {/* Target Bottom Action Bar */}
              <div className="pt-3 mt-2 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2">
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {translatedText
                    ? `${detectedLang ? `${detectedLang} → ` : ''}${targetLang}`
                    : targetLang}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSpeak(translatedText, targetLang)}
                    disabled={!translatedText}
                    title="Listen"
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Volume2 size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(translatedText, 'target')}
                    disabled={!translatedText}
                    title={copiedTarget ? 'Copied' : 'Copy translation'}
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    {copiedTarget ? (
                      <Check size={18} className="text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy size={18} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      translatedText &&
                      setFullscreenText({
                        text: translatedText,
                        lang: targetLang,
                        transliteration,
                      })
                    }
                    disabled={!translatedText}
                    title="Full screen"
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Maximize2 size={17} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* PHOTO & CAMERA TRANSLATION WORKSPACE (Google Translate Lens-Style) */
          <div className="p-4 sm:p-6 space-y-5">
            {!photoDataUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(true);
                }}
                onDragLeave={() => setIsDraggingPhoto(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(false);
                  const file = e.dataTransfer.files?.[0];
                  void handlePhotoFile(file);
                }}
                className={`rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-colors ${
                  isDraggingPhoto
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-[#12141b]'
                }`}
              >
                <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-600/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
                  <Camera size={28} />
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Translate Text From Any Photo
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  Capture a book page, handwritten note, signboard, menu, or screenshot — automatically detects the language and translates straight into <span className="font-semibold text-slate-800 dark:text-slate-200">{targetLang}</span>.
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <Camera size={18} />
                    <span>Take Photo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white dark:bg-[#1e212b] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-bold transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <ImageIcon size={18} />
                    <span>Choose Photo</span>
                  </button>
                </div>

                <p className="mt-4 text-[11px] text-slate-400">
                  Drag &amp; drop an image here or paste a screenshot (Ctrl+V)
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Photo Preview Card */}
                <div className="lg:col-span-5 space-y-3">
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 aspect-[4/3] flex items-center justify-center">
                    <img
                      src={photoDataUrl}
                      alt="Selected photo for translation"
                      className="w-full h-full object-contain"
                    />
                    {/* Animated optical scan beam while translating */}
                    {loading && (
                      <div className="absolute inset-0 bg-slate-950/45 flex flex-col items-center justify-center gap-2">
                        <motion.div
                          initial={{ top: '8%' }}
                          animate={{ top: ['8%', '88%', '8%'] }}
                          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute inset-x-4 h-0.5 bg-gradient-to-r from-transparent via-sky-400 to-transparent shadow-[0_0_14px_rgba(56,189,248,0.95)]"
                        />
                        <span className="px-3.5 py-1.5 rounded-lg bg-slate-900/90 text-xs font-semibold text-white">
                          Reading &amp; translating photo...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Photo Actions Row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1d2029] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Camera size={14} />
                      <span>Retake</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1d2029] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <ImageIcon size={14} />
                      <span>New Photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runPhotoTranslation(photoDataUrl, targetLang, sourceLang, tone)
                      }
                      disabled={loading}
                      title="Re-translate photo"
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1d2029] text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      <RotateCw size={15} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button
                      type="button"
                      onClick={handleClearPhoto}
                      title="Remove photo"
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1d2029] text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Photo Translation Output Card */}
                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#12141b] p-4 sm:p-5 space-y-4">
                  {/* View Switcher & Metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {photoDetectedLang && photoDetectedLang !== 'None'
                        ? `${photoDetectedLang} → ${targetLang}`
                        : `Photo → ${targetLang}`}
                    </div>

                    <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setPhotoView('translated')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          photoView === 'translated'
                            ? 'bg-white dark:bg-[#1f2330] text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Translated
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoView('compare')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          photoView === 'compare'
                            ? 'bg-white dark:bg-[#1f2330] text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Original + Translated
                      </button>
                    </div>
                  </div>

                  {/* Output Content */}
                  {loading ? (
                    <div className="space-y-3 py-4 animate-pulse">
                      <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
                      <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                      <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
                    </div>
                  ) : photoTranslatedText ? (
                    <div className="space-y-4">
                      {photoView === 'compare' && photoExtractedText && (
                        <div className="p-3.5 rounded-xl bg-white dark:bg-[#181b24] border border-slate-200/80 dark:border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                              Original Text {photoDetectedLang ? `(${photoDetectedLang})` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopy(photoExtractedText, 'original')}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                            >
                              {copiedOriginal ? <Check size={13} /> : <Copy size={13} />}
                              <span>{copiedOriginal ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                          <p
                            data-no-translate="true"
                            translate="no"
                            dir={sourceRtl ? 'rtl' : 'ltr'}
                            className="notranslate text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap"
                          >
                            {photoExtractedText}
                          </p>
                        </div>
                      )}

                      <div data-no-translate="true" translate="no" className="notranslate space-y-2.5">
                        <p
                          data-no-translate="true"
                          translate="no"
                          dir={targetRtl ? 'rtl' : 'ltr'}
                          className="notranslate text-base sm:text-lg font-semibold text-slate-900 dark:text-white leading-relaxed whitespace-pre-wrap"
                        >
                          {photoTranslatedText}
                        </p>
                        {photoTransliteration && (
                          <p
                            data-no-translate="true"
                            translate="no"
                            className="notranslate text-xs sm:text-sm text-slate-500 dark:text-slate-400 italic leading-relaxed border-t border-slate-200/70 dark:border-slate-800 pt-2"
                          >
                            {photoTransliteration}
                          </p>
                        )}

                        {canUsePlusTranslator && tone !== 'natural' && photoExamples.length > 0 && (() => {
                          const meta = getToneExamplesMeta(tone);
                          return (
                            <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.badgeClass}`}
                                  >
                                    <Sparkles size={11} />
                                    {meta.title}
                                  </span>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                    {meta.subtitle}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSpeak(
                                      photoExamples.map((item) => item.sentence).join('. '),
                                      targetLang
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600/10 hover:bg-blue-600/20 text-blue-700 dark:text-blue-300 text-[11px] font-bold transition-colors cursor-pointer"
                                  title="Listen to all examples"
                                >
                                  <Volume2 size={13} />
                                  <span>Listen All</span>
                                </button>
                              </div>

                              <div className="space-y-2">
                                {photoExamples.map((ex, idx) => (
                                  <div
                                    key={`photo-ex-${idx}`}
                                    className="flex items-start justify-between gap-2.5 p-2.5 rounded-xl bg-white dark:bg-[#191c26] border border-slate-200/80 dark:border-slate-800"
                                  >
                                    <div className="min-w-0 flex-1 space-y-0.5">
                                      {ex.contextLabel && (
                                        <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                                          {ex.contextLabel}
                                        </span>
                                      )}
                                      <p
                                        data-no-translate="true"
                                        translate="no"
                                        dir={targetRtl ? 'rtl' : 'ltr'}
                                        className="notranslate text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed"
                                      >
                                        {ex.sentence}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleSpeak(ex.sentence, targetLang)}
                                      title="Listen to example"
                                      aria-label={`Listen to photo example ${idx + 1}`}
                                      className="shrink-0 p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                                    >
                                      <Volume2 size={15} />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {/* Photo Result Action Toolbar */}
                      <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSpeak(photoTranslatedText, targetLang)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <Volume2 size={15} />
                            <span>Listen</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopy(photoTranslatedText, 'target')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            {copiedTarget ? (
                              <Check size={15} className="text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy size={15} />
                            )}
                            <span>{copiedTarget ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFullscreenText({
                                text: photoTranslatedText,
                                lang: targetLang,
                                transliteration: photoTransliteration,
                              })
                            }
                            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Full screen"
                          >
                            <Maximize2 size={15} />
                          </button>
                        </div>

                        {photoExtractedText && (
                          <button
                            type="button"
                            onClick={handleMovePhotoTextToEditor}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                          >
                            <FileText size={14} />
                            <span>Open in Text</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                      Tap the re-translate icon above or choose another photo to translate.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Inline Error Banner */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 flex items-center justify-between gap-3"
            >
              <p className="text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300">
                {error}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (mode === 'text' && text.trim()) {
                    void runTextTranslation(text, targetLang, sourceLang, tone);
                  } else if (mode === 'photo' && photoDataUrl) {
                    void runPhotoTranslation(photoDataUrl, targetLang, sourceLang, tone);
                  }
                }}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Collapsible Recent Translation History */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="bg-white dark:bg-[#16181f] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <History size={16} className="text-blue-600 dark:text-blue-400" />
                <span>Recent Translations</span>
              </h2>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                Your recent text and photo translations will appear here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-72 overflow-y-auto">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleRestoreHistory(item)}
                    className="w-full py-3 px-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg text-left transition-colors flex flex-col gap-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>
                        {item.sourceLang} → {item.targetLang}
                        {item.mode === 'photo' ? ' · Photo' : ''}
                      </span>
                      <span>
                        {new Date(item.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p
                      data-no-translate="true"
                      translate="no"
                      className="notranslate text-xs text-slate-600 dark:text-slate-400 line-clamp-1"
                    >
                      {item.sourceText}
                    </p>
                    <p
                      data-no-translate="true"
                      translate="no"
                      className="notranslate text-sm font-semibold text-slate-900 dark:text-white line-clamp-1"
                    >
                      {item.translatedText}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Translation Display Modal (Google Translate Style) */}
      <AnimatePresence>
        {fullscreenText && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-6 bg-slate-950/95 text-white">
            <button
              type="button"
              onClick={() => setFullscreenText(null)}
              aria-label="Close full screen view"
              className="absolute top-5 right-5 w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={22} />
            </button>
            <div className="max-w-3xl w-full text-center space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">
                {fullscreenText.lang}
              </p>
              <p
                data-no-translate="true"
                translate="no"
                dir={isRtlLanguage(fullscreenText.lang) ? 'rtl' : 'ltr'}
                className="notranslate text-2xl sm:text-4xl md:text-5xl font-bold leading-snug whitespace-pre-wrap break-words"
              >
                {fullscreenText.text}
              </p>
              {fullscreenText.transliteration && (
                <p
                  data-no-translate="true"
                  translate="no"
                  className="notranslate text-base sm:text-lg text-slate-300 italic"
                >
                  {fullscreenText.transliteration}
                </p>
              )}
              <div className="pt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => handleSpeak(fullscreenText.text, fullscreenText.lang)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-bold cursor-pointer"
                >
                  <Volume2 size={18} />
                  <span>Listen</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy(fullscreenText.text, 'target')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-bold cursor-pointer"
                >
                  {copiedTarget ? <Check size={18} /> : <Copy size={18} />}
                  <span>{copiedTarget ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Searchable Language Picker Modal (Supports All Indian & Global Languages — No Numeric Count Mentioned) */}
      <AnimatePresence>
        {openPicker && (
          <div
            key={`translator-picker-${openPicker}`}
            className="fixed inset-0 z-[75] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpenPicker(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative z-10 w-full max-w-md bg-white dark:bg-[#181a22] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[84vh]"
            >
              {/* Picker Header */}
              <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {openPicker === 'source' ? 'Translate From' : 'Translate To'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Indian &amp; global languages
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenPicker(null)}
                  aria-label="Close language selector"
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Search & Region Filter */}
              <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-[#13151c] space-y-2.5">
                <div className="relative flex items-center">
                  <Search
                    size={16}
                    className="absolute left-3.5 text-slate-400 pointer-events-none"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search any language or native script..."
                    className="w-full pl-10 pr-9 py-2.5 bg-white dark:bg-[#1b1e28] border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Region Segmented Filter (Clean — No Numeric Counts) */}
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#1b1e28]">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'Indian', label: 'Indian' },
                      { id: 'Global', label: 'Global' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRegionFilter(tab.id)}
                      className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        regionFilter === tab.id
                          ? 'bg-white dark:bg-[#2a2e3d] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrollable Language List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {showAutoDetectOption && (
                  <div>
                    <button
                      type="button"
                      onClick={() => handleSelectLanguage('Auto Detect')}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                        activeSelectedValue === 'Auto Detect'
                          ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-bold'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Globe size={16} className="text-blue-600 dark:text-blue-400" />
                        <div>
                          <span className="block text-sm font-bold">Auto Detect</span>
                          <span className="block text-[11px] text-slate-400">
                            Automatically recognize text or photo language
                          </span>
                        </div>
                      </div>
                      {activeSelectedValue === 'Auto Detect' && (
                        <Check size={16} className="text-blue-600 shrink-0" />
                      )}
                    </button>
                  </div>
                )}

                {filteredRecent.length > 0 && (
                  <div className="space-y-1">
                    <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Recent
                    </p>
                    {filteredRecent.map((lang) => {
                      const selected = activeSelectedValue === lang.name;
                      return (
                        <button
                          key={`recent-${lang.name}`}
                          type="button"
                          onClick={() => handleSelectLanguage(lang.name)}
                          className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                            selected
                              ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-semibold">{lang.name}</span>
                            {lang.nativeName !== lang.name && (
                              <span className="text-xs text-slate-400 truncate">
                                {lang.nativeName}
                              </span>
                            )}
                          </div>
                          {selected && <Check size={16} className="text-blue-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {filteredPinned.length > 0 && (
                  <div className="space-y-1">
                    <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Pin size={11} />
                      <span>Popular</span>
                    </p>
                    {filteredPinned.map((lang, idx) => {
                      const selected = activeSelectedValue === lang.name;
                      return (
                        <button
                          key={`pinned-${lang.name}-${idx}`}
                          type="button"
                          onClick={() => handleSelectLanguage(lang.name)}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                            selected
                              ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-bold">{lang.name}</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {lang.nativeName}
                            </span>
                          </div>
                          {selected && <Check size={16} className="text-blue-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {filteredAlphabetical.length > 0 && (
                  <div className="space-y-1">
                    <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      All Languages (A–Z)
                    </p>
                    {filteredAlphabetical.map((lang, idx) => {
                      const selected = activeSelectedValue === lang.name;
                      return (
                        <button
                          key={`alpha-${lang.name}-${idx}`}
                          type="button"
                          onClick={() => handleSelectLanguage(lang.name)}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                            selected
                              ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold">{lang.name}</span>
                              {lang.region === 'Indian' && (
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                                  India
                                </span>
                              )}
                            </div>
                            {lang.nativeName !== lang.name && (
                              <span className="block text-[11px] text-slate-400 truncate">
                                {lang.nativeName}
                              </span>
                            )}
                          </div>
                          {selected && <Check size={16} className="text-blue-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {totalMatches === 0 && (
                  <div className="py-10 text-center space-y-2">
                    <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                      No languages found for &ldquo;{searchQuery}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setRegionFilter('all');
                      }}
                      className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Reset filters
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
