import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  BookmarkPlus,
  Calendar,
  CheckCircle2,
  Crown,
  ExternalLink,
  FileText,
  Globe,
  Globe2,
  HelpCircle,
  Landmark,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import {
  GK_CATEGORIES,
  PRESIDENTS_OF_INDIA,
  PRIME_MINISTERS_OF_INDIA,
  STATES_LEADERS_DATABASE,
  VERIFIED_GK_QUESTIONS,
  type VerifiedGkQuestion,
} from '../data/indianLeadersDb';
import { fetchLiveCurrentAffairs, translateCurrentAffairsItems, type LiveCurrentAffairItem } from '../lib/gemini';
import { saveStudyBridge } from '../lib/studyBridge';
import { useLanguage } from '../lib/LanguageContext';
import { useMembership } from '../lib/MembershipContext';
import { useAuth } from '../lib/AuthContext';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { getTodayDateKey } from '../lib/levelLimits';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { DailyAudioBriefCard } from './DailyAudioBriefCard';
import {
  HISTORICAL_CURRENT_AFFAIRS_BANK,
  HISTORICAL_CA_ERAS,
  type HistoricalCaItem,
} from '../data/historicalCurrentAffairsBank';
import { isBaseBilingualLang, smartTranslateStudyItems } from '../lib/smartTranslator';
import { getAllMegaGkQuestions, getMegaGkCategoryCounts } from '../data/megaGk5000Engine';
import {
  CA_2026_KEY_POINTS,
  getCa2026KeyPointCounts,
  getCa2026KeyPointText,
  getLocalizedCa2026Mcq,
  needsLiveTranslationForCa2026,
  type Ca2026KeyPoint,
} from '../data/ca2026PdfBank';

type HubTab = 'daily' | 'past_ca' | 'topics' | 'key_points' | 'leaders';
type DailyMode = 'daily_ca' | 'daily_gk' | 'weekly' | 'monthly' | 'facts' | 'exam_special';

interface DailyArchiveEntry {
  dateKey: string;
  mode: DailyMode;
  language?: string;
  updatedAt: string;
  items: LiveCurrentAffairItem[];
  sources: Array<{ title: string; url: string }>;
}

function getLangSlug(lang: string): string {
  return (lang || 'hindi').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_') || 'hindi';
}

function isPureEnglishMode(lang: string): boolean {
  return (lang || '').toLowerCase().trim() === 'english';
}

function isPureHindiMode(lang: string): boolean {
  return (lang || '').toLowerCase().trim() === 'hindi';
}

function formatStaticQuestionForLang<T extends { question: string; options: string[]; explanation: string; relatedFacts: string[] }>(
  item: T,
  lang: string
): T {
  const wantEn = isPureEnglishMode(lang);
  const wantHi = isPureHindiMode(lang);
  if (!wantEn && !wantHi) return item;

  let q = item.question;
  if (q.includes(' / ')) {
    const parts = q.split(' / ');
    if (wantEn && parts[1]) q = parts.slice(1).join(' / ').trim();
    else if (wantHi && parts[0]) q = parts[0].trim();
  }

  const options = item.options.map((opt) => {
    const match = opt.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
    if (!match) return opt;
    const before = match[1].trim();
    const inside = match[2].trim();
    const hasDevanagariBefore = /[ऀ-ॿ]/.test(before);
    const hasDevanagariInside = /[ऀ-ॿ]/.test(inside);
    if (wantEn && hasDevanagariBefore && !hasDevanagariInside) return inside;
    if (wantHi && hasDevanagariBefore && !hasDevanagariInside) return before;
    return opt;
  });

  return { ...item, question: q, options };
}

const ARCHIVE_STORAGE_KEY = 'niraj_ca_daily_archive_v1';

function shuffleOptionsDeterministically<T extends { id?: string; question?: string; options: string[]; correctIndex: number }>(item: T): T {
  if (!Array.isArray(item.options) || item.options.length < 2) return item;
  const safeCorrect =
    item.correctIndex >= 0 && item.correctIndex < item.options.length ? item.correctIndex : 0;
  // Deterministic seed from question text so positions stay stable across re-renders while never sticking on A
  const seedStr = `${item.id || ''}|${item.question || ''}`;
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const tagged = item.options.map((text, idx) => ({ text, isCorrect: idx === safeCorrect }));
  let s = seed >>> 0;
  for (let i = tagged.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = tagged[i];
    tagged[i] = tagged[j];
    tagged[j] = tmp;
  }
  return {
    ...item,
    options: tagged.map((o) => o.text),
    correctIndex: Math.max(0, tagged.findIndex((o) => o.isCorrect)),
  };
}

function normalizeArchiveMap(rawObj: Record<string, DailyArchiveEntry>): Record<string, DailyArchiveEntry> {
  const out: Record<string, DailyArchiveEntry> = {};
  for (const [k, entry] of Object.entries(rawObj)) {
    if (!entry || !Array.isArray(entry.items)) continue;
    const allZero = entry.items.length >= 2 && entry.items.every((it) => it.correctIndex === 0);
    out[k] = allZero
      ? { ...entry, items: entry.items.map((it) => shuffleOptionsDeterministically(it)) }
      : entry;
  }
  return out;
}

function readArchive(): Record<string, DailyArchiveEntry> {
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? normalizeArchiveMap(parsed) : {};
  } catch {
    return {};
  }
}

function writeArchiveEntry(key: string, entry: DailyArchiveEntry): void {
  try {
    const all = readArchive();
    all[key] = entry;
    // Retain up to 45 date/mode archives so old daily content is preserved offline
    const keys = Object.keys(all).sort().slice(-90);
    const trimmed: Record<string, DailyArchiveEntry> = {};
    for (const k of keys) trimmed[k] = all[k];
    localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota issues
  }
}

export default function CurrentAffairsHub() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { hasFeature, activePlan: activePlanId } = useMembership();

  const [activeTab, setActiveTab] = useState<HubTab>('daily');
  const [caToolLang, setCaToolLang] = useState<string>(() => {
    try {
      return localStorage.getItem('niraj_ca_tool_lang_v1') || '';
    } catch {
      return '';
    }
  });
  const [pastEra, setPastEra] = useState<string>('all');
  const [pastSearch, setPastSearch] = useState('');
  const [translatedPastMap, setTranslatedPastMap] = useState<Record<string, any>>({});
  const [dailyMode, setDailyMode] = useState<DailyMode>('daily_ca');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(getTodayDateKey());
  const [archive, setArchive] = useState<Record<string, DailyArchiveEntry>>(() => readArchive());
  const [loadingLive, setLoadingLive] = useState(false);
  const [translatingLang, setTranslatingLang] = useState(false);
  const [liveError, setLiveError] = useState('');
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [showLangPicker, setShowLangPicker] = useState(false);

  // Topics tab state
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [visibleStaticCount, setVisibleStaticCount] = useState<number>(30);
  const [searchTerm, setSearchTerm] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [liveCategoryItems, setLiveCategoryItems] = useState<LiveCurrentAffairItem[]>([]);
  const [loadingCategoryLive, setLoadingCategoryLive] = useState(false);
  const [translatedTopicMap, setTranslatedTopicMap] = useState<Record<string, any>>({});

  // Key Points (One-Liners) tab state
  const [kpCategory, setKpCategory] = useState<string>('all');
  const [kpMonthRange, setKpMonthRange] = useState<string>('all');
  const [kpSearch, setKpSearch] = useState<string>('');
  const [visibleKpCount, setVisibleKpCount] = useState<number>(40);
  const [translatedKpMap, setTranslatedKpMap] = useState<Record<string, string>>({});

  // Leaders tab state
  const [leaderSection, setLeaderSection] = useState<'pms' | 'presidents' | 'cms'>('cms');
  const [selectedStateCode, setSelectedStateCode] = useState<string>(
    STATES_LEADERS_DATABASE[0]?.state || 'Uttar Pradesh'
  );
  const [savedNotice, setSavedNotice] = useState<string>('');

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const activeLang = (caToolLang || aiLanguage || 'Hindi').trim();
  const langSlug = getLangSlug(activeLang);
  const archiveKey = `${selectedDateKey}__${dailyMode}__${langSlug}`;
  const currentEntry = archive[archiveKey];
  const autoFetchedKeyRef = React.useRef<string>('');
  const translatingKeyRef = React.useRef<string>('');
  const liveCategoryLangRef = React.useRef<string>(activeLang);

  const findOtherLangEntry = (dateKey: string, mode: DailyMode, targetSlug: string): DailyArchiveEntry | undefined => {
    const legacyKey = `${dateKey}__${mode}`;
    if (archive[legacyKey]?.items?.length) return archive[legacyKey];
    const prefix = `${dateKey}__${mode}__`;
    const foundKey = Object.keys(archive).find(
      (k) => k.startsWith(prefix) && k !== `${prefix}${targetSlug}` && archive[k]?.items?.length > 0
    );
    return foundKey ? archive[foundKey] : undefined;
  };

  // Fallback entry from another language to show immediately while translating (prevents jarring flicker)
  const pendingSourceEntry = !currentEntry
    ? findOtherLangEntry(selectedDateKey, dailyMode, langSlug)
    : undefined;

  const availableDates = useMemo(() => {
    const set = new Set<string>([getTodayDateKey()]);
    Object.values(archive).forEach((e) => {
      if (e.dateKey) set.add(e.dateKey);
    });
    return Array.from(set).sort().reverse().slice(0, 14);
  }, [archive]);

  const handleFetchLiveDaily = async (mode: DailyMode = dailyMode, appendMore = false) => {
    setLiveError('');
    const needsAdvanced = mode === 'weekly' || mode === 'monthly' || mode === 'exam_special';
    if (needsAdvanced && !hasFeature('advancedCurrentAffairs')) {
      setLiveError(
        'Weekly, Monthly & Exam Special Live Sets Plus aur Pro members ke liye available hain. Plans & Upgrade par jaakar unlock karein.'
      );
      return;
    }
    if (isOffline) {
      setLiveError('Aap offline hain. Saved archive questions neeche offline padhe ja sakte hain.');
      return;
    }
    setLoadingLive(true);
    try {
      const count = activePlanId === 'guest' ? 8 : activePlanId === 'free' ? 10 : 12;
      const todayKey = getTodayDateKey();
      const key = `${todayKey}__${mode}__${langSlug}`;
      const existingItems = appendMore ? archive[key]?.items || [] : [];
      const excludeQuestions = existingItems.map((it) => it.question).slice(-35);
      const res = await fetchLiveCurrentAffairs({
        mode,
        language: activeLang,
        count,
        excludeQuestions: excludeQuestions.length > 0 ? excludeQuestions : undefined,
      });
      const incoming =
        Array.isArray(res.items) && res.items.length >= 2 && res.items.every((it) => it.correctIndex === 0)
          ? res.items.map((it) => shuffleOptionsDeterministically(it))
          : res.items;
      const seenQ = new Set(existingItems.map((it) => it.question.trim().toLowerCase()));
      const dedupedNew = incoming.filter((it) => !seenQ.has(it.question.trim().toLowerCase()));
      const mergedItems = appendMore ? [...existingItems, ...dedupedNew].slice(0, 50) : incoming;
      const mergedSources = appendMore
        ? [...(archive[key]?.sources || []), ...res.sources].filter(
            (s, idx, arr) => arr.findIndex((x) => x.url === s.url) === idx
          ).slice(0, 10)
        : res.sources;
      const entry: DailyArchiveEntry = {
        dateKey: todayKey,
        mode,
        language: activeLang,
        updatedAt: res.updatedAt,
        items: mergedItems,
        sources: mergedSources,
      };
      writeArchiveEntry(key, entry);
      setArchive((prev) => ({ ...prev, [key]: entry }));
      setSelectedDateKey(todayKey);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Unable to fetch live Current Affairs right now.');
    } finally {
      setLoadingLive(false);
    }
  };

  // Language-aware sync:
  // 1) If user switches language and this date/mode already has items in another language,
  //    translate those EXACT questions immediately into activeLang and cache under langSlug.
  // 2) If today has no items at all (or live snapshot is >6h old), fetch live in activeLang.
  useEffect(() => {
    if (isOffline || activeTab !== 'daily' || loadingLive || translatingLang) return;
    const targetKey = `${selectedDateKey}__${dailyMode}__${langSlug}`;
    const existingForLang = archive[targetKey];
    const todayKey = getTodayDateKey();
    const staleMs = existingForLang?.updatedAt
      ? Date.now() - new Date(existingForLang.updatedAt).getTime()
      : Infinity;

    if (existingForLang?.items?.length) {
      // Refresh automatically only for today's live modes when older than 6 hours
      if (
        selectedDateKey === todayKey &&
        (dailyMode === 'daily_ca' || dailyMode === 'daily_gk' || dailyMode === 'facts') &&
        staleMs >= 6 * 60 * 60 * 1000 &&
        autoFetchedKeyRef.current !== targetKey
      ) {
        autoFetchedKeyRef.current = targetKey;
        void handleFetchLiveDaily(dailyMode);
      }
      return;
    }

    // Check if another language version exists for this exact date & mode — translate in place!
    const otherEntry = findOtherLangEntry(selectedDateKey, dailyMode, langSlug);
    if (otherEntry?.items?.length && translatingKeyRef.current !== targetKey) {
      translatingKeyRef.current = targetKey;
      setTranslatingLang(true);
      setLiveError('');
      void translateCurrentAffairsItems({
        items: otherEntry.items,
        targetLanguage: activeLang,
      })
        .then((res) => {
          const translatedItems = Array.isArray(res.items) && res.items.length > 0 ? res.items : otherEntry.items;
          const nextEntry: DailyArchiveEntry = {
            dateKey: selectedDateKey,
            mode: dailyMode,
            language: activeLang,
            updatedAt: otherEntry.updatedAt,
            items: translatedItems,
            sources: otherEntry.sources || [],
          };
          writeArchiveEntry(targetKey, nextEntry);
          setArchive((prev) => ({ ...prev, [targetKey]: nextEntry }));
        })
        .catch(() => {
          translatingKeyRef.current = '';
          // Fall back to fresh live fetch in the selected language for today
          if (selectedDateKey === todayKey && autoFetchedKeyRef.current !== targetKey) {
            autoFetchedKeyRef.current = targetKey;
            void handleFetchLiveDaily(dailyMode);
          }
        })
        .finally(() => {
          setTranslatingLang(false);
        });
      return;
    }

    // No cached items in any language yet: auto-fetch live for today's modes
    if (
      selectedDateKey === todayKey &&
      (dailyMode === 'daily_ca' || dailyMode === 'daily_gk' || dailyMode === 'facts') &&
      autoFetchedKeyRef.current !== targetKey
    ) {
      autoFetchedKeyRef.current = targetKey;
      void handleFetchLiveDaily(dailyMode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, dailyMode, selectedDateKey, langSlug, activeLang, isOffline, archive]);

  // Translate live category items in Tab 2 when user changes language
  useEffect(() => {
    if (liveCategoryItems.length === 0) {
      liveCategoryLangRef.current = activeLang;
      return;
    }
    if (isOffline || liveCategoryLangRef.current === activeLang) return;
    liveCategoryLangRef.current = activeLang;
    setTranslatingLang(true);
    void translateCurrentAffairsItems({
      items: liveCategoryItems,
      targetLanguage: activeLang,
    })
      .then((res) => {
        if (Array.isArray(res.items) && res.items.length > 0) {
          setLiveCategoryItems(res.items);
        }
      })
      .catch(() => {
        // Ignore silent failure and keep existing items
      })
      .finally(() => {
        setTranslatingLang(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLang, isOffline]);

  const handleFetchLiveCategory = async (categoryName: string) => {
    if (isOffline) {
      setLiveError('Offline mode mein built-in verified GK questions available hain.');
      return;
    }
    setLoadingCategoryLive(true);
    setLiveError('');
    try {
      const res = await fetchLiveCurrentAffairs({
        mode: 'category',
        category: categoryName,
        language: activeLang,
        count: activePlanId === 'guest' ? 8 : activePlanId === 'free' ? 10 : 12,
      });
      liveCategoryLangRef.current = activeLang;
      setLiveCategoryItems(res.items);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Unable to generate category questions.');
    } finally {
      setLoadingCategoryLive(false);
    }
  };

  const allMegaGkQuestions = useMemo(() => getAllMegaGkQuestions(), []);
  const megaGkCounts = useMemo(() => getMegaGkCategoryCounts(), []);
  const kpCounts = useMemo(() => getCa2026KeyPointCounts(), []);
  const kpMonthRanges = useMemo(() => ['Jun–Nov 2026', 'Apr–Sep 2026', 'Jan–Jun 2026'], []);

  useEffect(() => {
    setVisibleStaticCount(30);
  }, [selectedCategory, difficultyFilter, searchTerm]);

  useEffect(() => {
    setVisibleKpCount(40);
  }, [kpCategory, kpMonthRange, kpSearch]);

  const filteredStaticQuestions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allMegaGkQuestions.filter((item: VerifiedGkQuestion) => {
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) return false;
      if (difficultyFilter !== 'all') {
        const normalizedDiff = difficultyFilter === 'easy' ? 'general' : difficultyFilter;
        if (item.difficulty !== normalizedDiff) return false;
      }
      if (q) {
        const loc = getLocalizedCa2026Mcq(item, activeLang);
        const hay = `${item.question} ${loc.question} ${item.explanation} ${item.subject} ${item.examUtility} ${item.relatedFacts.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allMegaGkQuestions, selectedCategory, difficultyFilter, searchTerm, activeLang]);

  const filteredKeyPoints = useMemo(() => {
    const q = kpSearch.trim().toLowerCase();
    return CA_2026_KEY_POINTS.filter((kp: Ca2026KeyPoint) => {
      if (kpCategory !== 'all' && kp.categoryId !== kpCategory) return false;
      if (kpMonthRange !== 'all' && kp.monthRange !== kpMonthRange) return false;
      if (q) {
        const hay = `${kp.textEn} ${kp.textHi || ''} ${kp.section} ${kp.monthRange}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [kpCategory, kpMonthRange, kpSearch]);

  // Clear translated topic/key-point caches on language switch
  useEffect(() => {
    setTranslatedTopicMap({});
    setTranslatedKpMap({});
  }, [activeLang]);

  // Auto-translate visible Topics tab MCQs into ANY selected language (324+ languages + Hindi for EN-only 2026 MCQs)
  useEffect(() => {
    if (activeTab !== 'topics' || isOffline) return;
    if (isPureEnglishMode(activeLang)) return;
    const isHindi = isPureHindiMode(activeLang);
    const items = filteredStaticQuestions
      .slice(0, 20)
      .filter((it) => {
        if (translatedTopicMap[it.id]) return false;
        if (isHindi) return needsLiveTranslationForCa2026(it, activeLang);
        return !isBaseBilingualLang(activeLang);
      });
    if (items.length === 0) return;

    let cancelled = false;
    setTranslatingLang(true);
    void smartTranslateStudyItems({
      targetLanguage: activeLang,
      hasProOrPlusTranslation: hasFeature('advancedTranslation260'),
      items: items.map((raw) => {
        const it = formatStaticQuestionForLang(getLocalizedCa2026Mcq(raw, activeLang), activeLang);
        return {
          id: it.id,
          question: it.question,
          options: it.options,
          correctIndex: it.correctIndex,
          explanation: it.explanation,
          subject: it.subject,
          relatedFacts: it.relatedFacts,
        };
      }),
    })
      .then((res) => {
        if (cancelled) return;
        if (res.limitReached) {
          setLiveError('Aaj ke Free 324-language previews poore ho gaye. Plus/Pro se unlimited translation unlock karein.');
          return;
        }
        setTranslatedTopicMap((prev) => {
          const next = { ...prev };
          res.items.forEach((tr) => {
            if (tr.id) next[tr.id] = tr;
          });
          return next;
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setTranslatingLang(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activeLang, selectedCategory, difficultyFilter, isOffline]);

  // Auto-translate visible 2026 Key Points / One-Liners into ANY selected language
  useEffect(() => {
    if (activeTab !== 'key_points' || isOffline) return;
    if (isPureEnglishMode(activeLang)) return;
    const isHindi = isPureHindiMode(activeLang);
    const items = filteredKeyPoints
      .slice(0, 20)
      .filter((kp) => {
        if (translatedKpMap[kp.id]) return false;
        if (isHindi) return !kp.textHi;
        return !isBaseBilingualLang(activeLang);
      });
    if (items.length === 0) return;

    let cancelled = false;
    setTranslatingLang(true);
    void smartTranslateStudyItems({
      targetLanguage: activeLang,
      hasProOrPlusTranslation: hasFeature('advancedTranslation260'),
      items: items.map((kp) => ({
        id: kp.id,
        question: getCa2026KeyPointText(kp, activeLang),
        options: [],
        correctIndex: 0,
        explanation: kp.section,
        subject: kp.section,
      })),
    })
      .then((res) => {
        if (cancelled) return;
        if (res.limitReached) {
          setLiveError('Aaj ke Free 324-language previews poore ho gaye. Plus/Pro se unlimited translation unlock karein.');
          return;
        }
        setTranslatedKpMap((prev) => {
          const next = { ...prev };
          res.items.forEach((tr) => {
            if (tr.id && tr.question) next[tr.id] = tr.question;
          });
          return next;
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setTranslatingLang(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activeLang, kpCategory, kpMonthRange, isOffline]);

  const activeStateRecord = useMemo(
    () =>
      STATES_LEADERS_DATABASE.find((s) => s.state === selectedStateCode) ||
      STATES_LEADERS_DATABASE[0],
    [selectedStateCode]
  );

  const filteredPastCa = useMemo(() => {
    const q = pastSearch.trim().toLowerCase();
    return HISTORICAL_CURRENT_AFFAIRS_BANK.filter((it: HistoricalCaItem) => {
      if (pastEra !== 'all' && it.era !== pastEra) return false;
      if (q) {
        const hay = `${it.year} ${it.subject} ${it.subjectHi} ${it.question} ${it.questionHi} ${it.explanation} ${it.explanationHi} ${it.paribhashaHi}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pastEra, pastSearch]);

  useEffect(() => {
    if (activeTab !== 'past_ca' || isOffline) return;
    if (isBaseBilingualLang(activeLang)) {
      setTranslatedPastMap({});
      return;
    }
    const items = filteredPastCa.slice(0, 20);
    if (items.length === 0) return;
    setTranslatingLang(true);
    void smartTranslateStudyItems({
      targetLanguage: activeLang,
      hasProOrPlusTranslation: hasFeature('advancedTranslation260'),
      items: items.map((it) => ({
        id: it.id,
        question: it.question,
        options: it.options,
        correctIndex: it.correctIndex,
        explanation: it.explanation,
        subject: it.subject,
        paribhasha: it.paribhasha,
        keyPoints: it.keyPoints,
      })),
    })
      .then((res) => {
        if (res.limitReached) {
          setLiveError('Aaj ke Free 324-language previews poore ho gaye. Plus/Pro se unlimited translation unlock karein.');
          return;
        }
        const m: Record<string, any> = {};
        res.items.forEach((tr) => {
          if (tr.id) m[tr.id] = tr;
        });
        setTranslatedPastMap(m);
      })
      .catch(() => {})
      .finally(() => setTranslatingLang(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activeLang, pastEra, isOffline]);

  const handleSaveToNotes = async (title: string, content: string, subject = 'Current Affairs & GK') => {
    try {
      const localKey = `niraj_offline_notes_${user?.uid || 'guest'}`;
      const existing = JSON.parse(localStorage.getItem(localKey) || '[]');
      const next = [
        { id: `ca_${Date.now()}`, title, content, subject, createdAt: new Date().toISOString() },
        ...(Array.isArray(existing) ? existing : []),
      ].slice(0, 60);
      localStorage.setItem(localKey, JSON.stringify(next));

      if (user?.uid && !isOffline) {
        await addDoc(collection(db, 'notes'), {
          userId: user.uid,
          title: title.slice(0, 150),
          content: content.slice(0, 15000),
          subject: subject.slice(0, 80),
          tags: ['GK', 'Current Affairs'],
          createdAt: serverTimestamp(),
        });
      }
      setSavedNotice('Notes mein save ho gaya!');
      setTimeout(() => setSavedNotice(''), 2500);
    } catch {
      setSavedNotice('Offline device notes mein save ho gaya!');
      setTimeout(() => setSavedNotice(''), 2500);
    }
  };

  const sendToFeature = (
    target: 'doubt' | 'quiz' | 'summarize',
    title: string,
    text: string
  ) => {
    saveStudyBridge({
      target,
      topic: title,
      prompt: text,
      text,
    });
    if (target === 'doubt') navigate('/doubt');
    else if (target === 'quiz') navigate('/quiz');
    else navigate('/summarize');
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderQuestionCard = (
    item: {
      id: string;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      subject: string;
      examUtility: string;
      relatedFacts: string[];
      date?: string;
      source?: string;
      sourceUrl?: string;
      isLiveVerified?: boolean;
    },
    cardKey: string
  ) => {
    const revealed = Boolean(revealedIds[item.id]);
    const fullNoteBody = `Question: ${item.question}\nCorrect Answer: ${item.options[item.correctIndex]}\nExplanation: ${item.explanation}\nExam Utility: ${item.examUtility}\nRelated Facts:\n- ${item.relatedFacts.join('\n- ')}`;

    return (
      <div
        key={cardKey}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-bold">
              {item.subject}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold">
              {item.examUtility}
            </span>
            {item.isLiveVerified && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Live Verified
              </span>
            )}
          </div>
          {item.date && (
            <span className="text-slate-400 inline-flex items-center gap-1">
              <Calendar className="w-3 h-3" /> {item.date}
            </span>
          )}
        </div>

        <h3 data-no-translate="true" translate="no" className="notranslate text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
          {item.question}
        </h3>

        <div data-no-translate="true" translate="no" className="notranslate grid grid-cols-1 sm:grid-cols-2 gap-2">
          {item.options.map((opt, idx) => {
            const isCorrect = idx === item.correctIndex;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => toggleReveal(item.id)}
                className={`text-left text-xs sm:text-sm px-3 py-2 rounded-xl border transition ${
                  revealed && isCorrect
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200 font-bold'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                }`}
              >
                <span className="font-bold mr-1.5">{String.fromCharCode(65 + idx)}.</span>
                {opt}
              </button>
            );
          })}
        </div>

        {revealed ? (
          <div data-no-translate="true" translate="no" className="notranslate rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60 p-3.5 text-xs sm:text-sm space-y-2">
            <div className="font-bold text-emerald-800 dark:text-emerald-300">
              सही उत्तर (Correct Answer): {item.options[item.correctIndex]}
            </div>
            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{item.explanation}</p>
            {item.relatedFacts.length > 0 && (
              <div className="pt-1">
                <div className="font-bold text-slate-800 dark:text-slate-200 text-xs mb-1">
                  संबंधित महत्वपूर्ण तथ्य (Related Exam Facts):
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {item.relatedFacts.map((fact, i) => (
                    <li key={i}>{fact}</li>
                  ))}
                </ul>
              </div>
            )}
            {item.source && (
              <div className="pt-1 text-[11px] text-slate-500 flex items-center gap-2">
                <span>Source: {item.source}</span>
                {item.sourceUrl && (
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5"
                  >
                    Verify <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => toggleReveal(item.id)}
            className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Show Answer, Explanation &amp; Related Facts
          </button>
        )}

        {/* Cross-Feature Deep Integration Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => sendToFeature('doubt', item.subject, `Is prashn ko detail mein samjhao: ${item.question}`)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100"
          >
            <MessageSquare className="w-3.5 h-3.5" /> Ask AI Teacher
          </button>
          <button
            type="button"
            onClick={() => sendToFeature('quiz', item.subject, item.subject)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
          >
            <HelpCircle className="w-3.5 h-3.5" /> Practice Quiz
          </button>
          <button
            type="button"
            onClick={() => sendToFeature('summarize', item.subject, fullNoteBody)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100"
          >
            <FileText className="w-3.5 h-3.5" /> Summarize
          </button>
          <button
            type="button"
            onClick={() => handleSaveToNotes(item.question.slice(0, 90), fullNoteBody, item.subject)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
          >
            <BookmarkPlus className="w-3.5 h-3.5" /> Save Note
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 pb-24">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-indigo-900 via-slate-900 to-emerald-950 text-white p-6 sm:p-7 shadow-lg border border-indigo-500/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 rounded-full">
              <Globe className="w-3.5 h-3.5" />
              Advanced GK &amp; Live Current Affairs Hub
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              Current Affairs, 21 GK Topics &amp; Indian Leaders DB
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              PIB, RBI, ISRO, ECI, Parliament aur verified sources par aadharit Daily Current Affairs, 21 GK categories, aur Bharat ke sabhi PM, Rashtrapati aur Rajyon ke Purv Mukhyamantriyon ka poora itihaas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowLangPicker(true)}
              className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3.5 py-2 rounded-2xl text-xs font-bold transition-colors"
            >
              <Globe2 className="w-4 h-4 text-emerald-300" />
              <span data-no-translate="true" translate="no" className="notranslate">{activeLang}</span>
            </button>
            {isOffline && (
              <div className="inline-flex items-center gap-2 bg-amber-500/20 border border-amber-400/40 text-amber-200 px-3.5 py-2 rounded-2xl text-xs font-semibold">
                <WifiOff className="w-4 h-4" />
                Offline Mode · Cached GK &amp; Archive Active
              </div>
            )}
          </div>
        </div>

        {/* Main Tabs */}
        <div className="flex flex-wrap gap-2 mt-5">
          {[
            { id: 'daily', label: 'Daily & Live Current Affairs', icon: Sparkles },
            { id: 'past_ca', label: 'Past CA, ISRO & Kaun Kya Tha', icon: Calendar },
            { id: 'topics', label: '21 GK & CA Topics Explorer', icon: BookOpen },
            { id: 'key_points', label: `2026 Key Points (${CA_2026_KEY_POINTS.length.toLocaleString()})`, icon: FileText },
            { id: 'leaders', label: 'Former PMs, Presidents & State CMs', icon: Landmark },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as HubTab)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition ${
                  active
                    ? 'bg-white text-slate-900 shadow'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {savedNotice}
        </div>
      )}

      {translatingLang && (
        <div
          data-no-translate="true"
          translate="no"
          className="notranslate rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-indigo-700 dark:text-indigo-200 flex items-center gap-2"
        >
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          Converting questions to {activeLang}...
        </div>
      )}

      {liveError && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-4 py-3 text-xs sm:text-sm text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>{liveError}</span>
          {liveError.includes('Plans') && (
            <button
              type="button"
              onClick={() => navigate('/plans')}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-600 text-white font-bold text-xs"
            >
              <Crown className="w-3.5 h-3.5" /> Upgrade Plan
            </button>
          )}
        </div>
      )}

      {/* TAB 1: DAILY & LIVE CURRENT AFFAIRS */}
      {activeTab === 'daily' && (
        <div className="space-y-5">
          <DailyAudioBriefCard />
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'daily_ca', label: 'Daily Current Affairs' },
                    { id: 'daily_gk', label: 'Daily GK' },
                    { id: 'facts', label: 'Daily Important Facts' },
                    { id: 'weekly', label: 'Weekly Revision', premium: true },
                    { id: 'monthly', label: 'Monthly Revision', premium: true },
                    { id: 'exam_special', label: 'Exam Special', premium: true },
                  ] as Array<{ id: DailyMode; label: string; premium?: boolean }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDailyMode(m.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 ${
                      dailyMode === m.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {m.label}
                    {m.premium && !hasFeature('advancedCurrentAffairs') && (
                      <Crown className="w-3 h-3 text-amber-400" />
                    )}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <select
                  value={selectedDateKey}
                  onChange={(e) => setSelectedDateKey(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                >
                  {availableDates.map((d) => (
                    <option key={d} value={d}>
                      {d === getTodayDateKey() ? `Today (${d})` : d}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleFetchLiveDaily(dailyMode, false)}
                  disabled={loadingLive || translatingLang}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold"
                >
                  {loadingLive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  {loadingLive ? 'Fetching Live...' : 'Fetch Live Verified'}
                </button>
                {currentEntry && currentEntry.items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleFetchLiveDaily(dailyMode, true)}
                    disabled={loadingLive || translatingLang}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    + More Fresh
                  </button>
                )}
              </div>
            </div>

            {currentEntry && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span>
                  Last Updated: {new Date(currentEntry.updatedAt).toLocaleString('en-IN')} · Stored for offline revision
                </span>
                {currentEntry.sources.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {currentEntry.sources.slice(0, 4).map((s, idx) => (
                      <a
                        key={idx}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5"
                      >
                        {s.title.slice(0, 24)} <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {currentEntry && currentEntry.items.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {currentEntry.items.map((item, idx) => renderQuestionCard(item, `daily-${langSlug}-${item.id || 'q'}-${idx}`))}
            </div>
          ) : pendingSourceEntry && translatingLang ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 opacity-60 pointer-events-none transition-opacity">
              {pendingSourceEntry.items.map((item, idx) => renderQuestionCard(item, `translating-${item.id || 'q'}-${idx}`))}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-800/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-indigo-900 dark:text-indigo-200">
                  <strong>Tap &quot;Fetch Live Verified&quot;</strong> to pull today&apos;s fresh Current Affairs directly from verified sources, or practice our verified built-in exam GK questions below (works 100% offline!).
                </div>
                <button
                  type="button"
                  onClick={() => handleFetchLiveDaily(dailyMode)}
                  disabled={loadingLive}
                  className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                >
                  {loadingLive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Load Today&apos;s Live Set
                </button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {VERIFIED_GK_QUESTIONS.map((item, idx) => renderQuestionCard(shuffleOptionsDeterministically(formatStaticQuestionForLang(item, activeLang)), `fallback-${langSlug}-${item.id || 'q'}-${idx}`))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: 21 GK & CA TOPICS EXPLORER */}
      {activeTab === 'topics' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search GK questions, Articles, ISRO, History, Geography..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <option value="all">All Levels</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
                <option value="competitive">Competitive (UPSC/SSC)</option>
              </select>
            </div>

            {/* 21 Categories Chips */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setLiveCategoryItems([]);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  selectedCategory === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                All 21 Topics ({(megaGkCounts.all || 0).toLocaleString()})
              </button>
              {GK_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setLiveCategoryItems([]);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    selectedCategory === cat.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {isPureEnglishMode(activeLang) ? cat.title : cat.hindiTitle} ({megaGkCounts[cat.id] || 0})
                </button>
              ))}
            </div>

            {selectedCategory !== 'all' && (
              <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500">
                  Want fresh AI-verified exam questions on this topic?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const cat = GK_CATEGORIES.find((c) => c.id === selectedCategory);
                    if (cat) void handleFetchLiveCategory(`${cat.title} (${cat.hindiTitle})`);
                  }}
                  disabled={loadingCategoryLive}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {loadingCategoryLive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Generate Fresh Topic Questions
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 px-1">
            <span>
              Showing <strong className="text-indigo-600 dark:text-indigo-400">{Math.min(visibleStaticCount, filteredStaticQuestions.length)}</strong> of{' '}
              <strong className="text-slate-900 dark:text-white">{filteredStaticQuestions.length.toLocaleString()}</strong> verified GK questions
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              100% Offline • Balanced A/B/C/D Answers
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {liveCategoryItems.map((item, idx) => renderQuestionCard(item, `live-cat-${item.id || 'q'}-${idx}`))}
            {filteredStaticQuestions.slice(0, visibleStaticCount).map((rawItem, idx) => {
              const localized = formatStaticQuestionForLang(getLocalizedCa2026Mcq(rawItem, activeLang), activeLang);
              const tr = translatedTopicMap[rawItem.id];
              const finalItem = tr
                ? {
                    ...localized,
                    question: tr.question || localized.question,
                    options:
                      Array.isArray(tr.options) && tr.options.length === localized.options.length
                        ? tr.options
                        : localized.options,
                    explanation: tr.explanation || localized.explanation,
                    subject: tr.subject || localized.subject,
                  }
                : localized;
              return renderQuestionCard(
                shuffleOptionsDeterministically(finalItem),
                `static-cat-${langSlug}-${rawItem.id || 'q'}-${idx}`
              );
            })}
          </div>
          {filteredStaticQuestions.length > visibleStaticCount && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setVisibleStaticCount((prev) => prev + 40)}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-bold hover:bg-indigo-700 transition shadow-sm"
              >
                Load More Questions (+40) • {filteredStaticQuestions.length - visibleStaticCount} remaining
              </button>
              <button
                type="button"
                onClick={() => setVisibleStaticCount((prev) => prev + 120)}
                className="px-4 py-2.5 rounded-xl border border-indigo-500/40 text-indigo-600 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
              >
                +120 More
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB: 2026 KEY POINTS & ONE-LINERS */}
      {activeTab === 'key_points' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  {isPureEnglishMode(activeLang)
                    ? '2026 Current Affairs Key Points & One-Liners'
                    : '2026 करंट अफेयर्स प्रमुख बिंदु एवं वन-लाइनर्स'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isPureEnglishMode(activeLang)
                    ? 'Structured non-MCQ revision facts across Jan–Nov 2026, auto-grouped into exam topics.'
                    : 'जनवरी–नवंबर 2026 के सभी प्रमुख वन-लाइनर एवं परीक्षा-उपयोगी तथ्य विषयवार।'}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                {filteredKeyPoints.length.toLocaleString()} Facts
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={kpSearch}
                  onChange={(e) => setKpSearch(e.target.value)}
                  placeholder="Search RBI, ISRO, FIFA, BRICS, Ramsar, Padma, Sikkim, Budget..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['all', ...kpMonthRanges].map((mr) => (
                  <button
                    key={mr}
                    type="button"
                    onClick={() => setKpMonthRange(mr)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                      kpMonthRange === mr
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {mr === 'all' ? 'All Months' : mr}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setKpCategory('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  kpCategory === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                All Topics ({kpCounts.all || 0})
              </button>
              {GK_CATEGORIES.filter((cat) => (kpCounts[cat.id] || 0) > 0).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setKpCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    kpCategory === cat.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {isPureEnglishMode(activeLang) ? cat.title : cat.hindiTitle} ({kpCounts[cat.id] || 0})
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredKeyPoints.slice(0, visibleKpCount).map((kp) => {
              const displayText = translatedKpMap[kp.id] || getCa2026KeyPointText(kp, activeLang);
              const cat = GK_CATEGORIES.find((c) => c.id === kp.categoryId);
              const catLabel = cat ? (isPureEnglishMode(activeLang) ? cat.title : cat.hindiTitle) : kp.section;
              return (
                <div
                  key={`${langSlug}-${kp.id}`}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-bold">
                          {catLabel}
                        </span>
                        {kp.isStatic && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold">
                            Static GK
                          </span>
                        )}
                      </div>
                      <span className="text-slate-400 font-medium">{kp.monthRange}</span>
                    </div>
                    <p
                      data-no-translate="true"
                      translate="no"
                      className="notranslate text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed"
                    >
                      {displayText}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => sendToFeature('doubt', catLabel, `Is tathya ko vistaar se samjhao: ${displayText}`)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Ask AI Teacher
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveToNotes(displayText.slice(0, 80), displayText, catLabel)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" /> Save Note
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredKeyPoints.length > visibleKpCount && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setVisibleKpCount((prev) => prev + 40)}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-bold hover:bg-indigo-700 transition shadow-sm"
              >
                Load More Key Points (+40) • {filteredKeyPoints.length - visibleKpCount} remaining
              </button>
              <button
                type="button"
                onClick={() => setVisibleKpCount((prev) => prev + 120)}
                className="px-4 py-2.5 rounded-xl border border-indigo-500/40 text-indigo-600 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
              >
                +120 More
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB: PAST CURRENT AFFAIRS, ISRO SPACE MISSIONS & KAUN KYA THA */}
      {activeTab === 'past_ca' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  पुराने Current Affairs, ISRO अंतरिक्ष यान एवं &ldquo;कौन क्या था&rdquo; (100% Offline)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chandrayaan-1/2/3, Aditya-L1, Mangalyaan, Aryabhata, G20, Olympics, Bharat Ratna, GST, NEP 2020, First Leaders &amp; General Science.
                </p>
              </div>
              {!hasFeature('advancedCurrentAffairs') && (
                <button
                  type="button"
                  onClick={() => navigate('/plans')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold"
                >
                  <Crown className="w-3.5 h-3.5" /> Plus/Pro Full Archive
                </button>
              )}
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pastSearch}
                onChange={(e) => setPastSearch(e.target.value)}
                placeholder="Search Chandrayaan, 2023, Aditya, Bharat Ratna, First PM, G20, UN..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {HISTORICAL_CA_ERAS.map((era) => (
                <button
                  key={era.id}
                  type="button"
                  onClick={() => setPastEra(era.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    pastEra === era.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {isPureEnglishMode(activeLang) ? era.label : era.labelHi}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredPastCa.map((item) => {
              const locked = Boolean(item.premiumOnly) && !hasFeature('advancedCurrentAffairs');
              const tr = !isBaseBilingualLang(activeLang) ? translatedPastMap[item.id] : undefined;
              const useHi = !tr && !isPureEnglishMode(activeLang);
              const qObj = {
                id: item.id,
                question: tr ? tr.question : useHi ? item.questionHi : item.question,
                options: tr ? tr.options : useHi ? item.optionsHi : item.options,
                correctIndex: item.correctIndex,
                explanation: tr ? tr.explanation : useHi ? item.explanationHi : item.explanation,
                subject: tr ? tr.subject : `${useHi ? item.subjectHi : item.subject} · ${item.year}`,
                examUtility: item.examUtility,
                relatedFacts: tr && Array.isArray(tr.keyPoints) ? tr.keyPoints : useHi ? item.keyPointsHi : item.keyPoints,
                source: item.source,
                date: item.year,
                isLiveVerified: true,
              };
              if (locked) {
                return (
                  <div
                    key={item.id}
                    className="rounded-3xl bg-slate-100/80 dark:bg-slate-900/60 border border-amber-300/60 dark:border-amber-800/60 p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                        <Crown className="w-3 h-3" /> Plus / Pro Exclusive · {item.year}
                      </span>
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200 blur-[1.5px] select-none">
                        {useHi ? item.questionHi : item.question}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Unlock complete ISRO Missions, Past Firsts &amp; Historical Current Affairs Archive with Plus or Pro!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/plans')}
                      className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                    >
                      <Crown className="w-3.5 h-3.5" /> Upgrade to Unlock
                    </button>
                  </div>
                );
              }
              return renderQuestionCard(shuffleOptionsDeterministically(qObj), `past-${langSlug}-${item.id}`);
            })}
          </div>
        </div>
      )}

      {/* TAB 3: FORMER PMs, PRESIDENTS & STATE CMs DATABASE */}
      {activeTab === 'leaders' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'cms', label: 'All States Former & Current CMs' },
              { id: 'pms', label: 'Prime Ministers of India (1947–Present)' },
              { id: 'presidents', label: 'Presidents of India (1950–Present)' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setLeaderSection(s.id as any)}
                className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition ${
                  leaderSection === s.id
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {leaderSection === 'cms' && activeStateRecord && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {STATES_LEADERS_DATABASE.map((st) => (
                    <button
                      key={st.state}
                      type="button"
                      onClick={() => setSelectedStateCode(st.state)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        selectedStateCode === st.state
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {st.state}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    sendToFeature(
                      'doubt',
                      `${activeStateRecord.state} CMs`,
                      `${activeStateRecord.state} ke sabhi purv mukhyamantriyon (Former CMs) aur vartaman CM ki puri jankari do.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Ask AI About {activeStateRecord.state}
                </button>
              </div>

              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {activeStateRecord.state} ({activeStateRecord.hindiState}) — Chief Ministers &amp; Governor
                    </h3>
                    <p className="text-xs text-slate-500">
                      Capital: {activeStateRecord.capital} · Current CM:{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {activeStateRecord.currentCm.name} ({activeStateRecord.currentCm.party})
                      </strong>{' '}
                      · {activeStateRecord.governor.title}:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {activeStateRecord.governor.name}
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Chief Minister</th>
                        <th className="py-2.5 px-3">Tenure</th>
                        <th className="py-2.5 px-3">Party</th>
                        <th className="py-2.5 px-3">Historical Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeStateRecord.formerCms.map((cm, idx) => (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                            {cm.name}
                            {cm.hindiName && (
                              <span className="block text-[11px] font-normal text-slate-500">
                                {cm.hindiName}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                            {cm.startDate} – {cm.endDate}
                            {cm.totalTerms && (
                              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                                {cm.totalTerms} {cm.totalTerms === 1 ? 'term' : 'terms'}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{cm.party}</td>
                          <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400">
                            {cm.note || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {leaderSection === 'pms' && (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm overflow-x-auto">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-4">
                भारत के सभी प्रधानमंत्री (Prime Ministers of India: 1947–Present)
              </h3>
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Tenure</th>
                    <th className="py-2.5 px-3">Party</th>
                    <th className="py-2.5 px-3">Key Historical Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {PRIME_MINISTERS_OF_INDIA.map((pm, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                        {pm.name}
                        <span className="block text-[11px] font-normal text-slate-500">{pm.hindiName}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                        {pm.startDate} – {pm.endDate}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{pm.party}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400">{pm.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {leaderSection === 'presidents' && (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm overflow-x-auto">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-4">
                भारत के सभी राष्ट्रपति (Presidents of India: 1950–Present)
              </h3>
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Tenure</th>
                    <th className="py-2.5 px-3">Key Historical Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {PRESIDENTS_OF_INDIA.map((pr, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                        {pr.name}
                        <span className="block text-[11px] font-normal text-slate-500">{pr.hindiName}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                        {pr.startDate} – {pr.endDate}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400">{pr.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <LanguageSelectorModal
        isOpen={showLangPicker}
        mode="tool"
        value={activeLang}
        onSelect={(langName) => {
          setCaToolLang(langName);
          try {
            localStorage.setItem('niraj_ca_tool_lang_v1', langName);
          } catch {}
        }}
        onClose={() => setShowLangPicker(false)}
        title="Current Affairs & GK Language (324+ Languages)"
      />
    </div>
  );
}
