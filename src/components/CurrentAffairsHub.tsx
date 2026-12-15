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
import { fetchLiveCurrentAffairs, type LiveCurrentAffairItem } from '../lib/gemini';
import { saveStudyBridge } from '../lib/studyBridge';
import { useLanguage } from '../lib/LanguageContext';
import { useMembership } from '../lib/MembershipContext';
import { useAuth } from '../lib/AuthContext';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { getTodayDateKey } from '../lib/levelLimits';
import { LanguageSelectorModal } from './LanguageSelectorModal';

type HubTab = 'daily' | 'topics' | 'leaders';
type DailyMode = 'daily_ca' | 'daily_gk' | 'weekly' | 'monthly' | 'facts' | 'exam_special';

interface DailyArchiveEntry {
  dateKey: string;
  mode: DailyMode;
  updatedAt: string;
  items: LiveCurrentAffairItem[];
  sources: Array<{ title: string; url: string }>;
}

const ARCHIVE_STORAGE_KEY = 'niraj_ca_daily_archive_v1';

function readArchive(): Record<string, DailyArchiveEntry> {
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeArchiveEntry(key: string, entry: DailyArchiveEntry): void {
  try {
    const all = readArchive();
    all[key] = entry;
    // Retain up to 45 date/mode archives so old daily content is preserved offline
    const keys = Object.keys(all).sort().slice(-45);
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
  const [dailyMode, setDailyMode] = useState<DailyMode>('daily_ca');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(getTodayDateKey());
  const [archive, setArchive] = useState<Record<string, DailyArchiveEntry>>(() => readArchive());
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveError, setLiveError] = useState('');
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [showLangPicker, setShowLangPicker] = useState(false);

  // Topics tab state
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [liveCategoryItems, setLiveCategoryItems] = useState<LiveCurrentAffairItem[]>([]);
  const [loadingCategoryLive, setLoadingCategoryLive] = useState(false);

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

  const archiveKey = `${selectedDateKey}__${dailyMode}`;
  const currentEntry = archive[archiveKey];

  const availableDates = useMemo(() => {
    const set = new Set<string>([getTodayDateKey()]);
    Object.values(archive).forEach((e) => {
      if (e.dateKey) set.add(e.dateKey);
    });
    return Array.from(set).sort().reverse().slice(0, 14);
  }, [archive]);

  const handleFetchLiveDaily = async (mode: DailyMode = dailyMode) => {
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
      const count = activePlanId === 'guest' ? 5 : activePlanId === 'free' ? 8 : 15;
      const res = await fetchLiveCurrentAffairs({
        mode,
        language: aiLanguage || 'Bilingual',
        count,
      });
      const todayKey = getTodayDateKey();
      const entry: DailyArchiveEntry = {
        dateKey: todayKey,
        mode,
        updatedAt: res.updatedAt,
        items: res.items,
        sources: res.sources,
      };
      const key = `${todayKey}__${mode}`;
      writeArchiveEntry(key, entry);
      setArchive((prev) => ({ ...prev, [key]: entry }));
      setSelectedDateKey(todayKey);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Unable to fetch live Current Affairs right now.');
    } finally {
      setLoadingLive(false);
    }
  };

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
        language: aiLanguage || 'Bilingual',
        count: activePlanId === 'guest' ? 5 : 10,
      });
      setLiveCategoryItems(res.items);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Unable to generate category questions.');
    } finally {
      setLoadingCategoryLive(false);
    }
  };

  const filteredStaticQuestions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return VERIFIED_GK_QUESTIONS.filter((item: VerifiedGkQuestion) => {
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) return false;
      if (difficultyFilter !== 'all' && item.difficulty !== difficultyFilter) return false;
      if (q) {
        const hay = `${item.question} ${item.explanation} ${item.subject} ${item.examUtility} ${item.relatedFacts.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedCategory, difficultyFilter, searchTerm]);

  const activeStateRecord = useMemo(
    () =>
      STATES_LEADERS_DATABASE.find((s) => s.state === selectedStateCode) ||
      STATES_LEADERS_DATABASE[0],
    [selectedStateCode]
  );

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

        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
          {item.question}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
          <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60 p-3.5 text-xs sm:text-sm space-y-2">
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
              <span>{aiLanguage || 'Hindi'}</span>
            </button>
            {isOffline && (
              <div className="inline-flex items-center gap-2 bg-amber-500/20 border border-amber-400/40 text-amber-200 px-3.5 py-2 rounded-2xl text-xs font-semibold">
                <WifiOff className="w-4 h-4" />
                Offline Mode · Cached GK &amp; Archive Active
              </div>
            )}
          </div>
        </div>

        {/* Main 3 Tabs */}
        <div className="flex flex-wrap gap-2 mt-5">
          {[
            { id: 'daily', label: 'Daily & Live Current Affairs', icon: Sparkles },
            { id: 'topics', label: '21 GK & CA Topics Explorer', icon: BookOpen },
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

              <div className="flex items-center gap-2">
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
                  onClick={() => handleFetchLiveDaily(dailyMode)}
                  disabled={loadingLive}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold"
                >
                  {loadingLive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  {loadingLive ? 'Fetching Live...' : 'Fetch Live Verified'}
                </button>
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
              {currentEntry.items.map((item, idx) => renderQuestionCard(item, `daily-${item.id || 'q'}-${idx}`))}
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
                {VERIFIED_GK_QUESTIONS.slice(0, 8).map((item, idx) => renderQuestionCard(item, `fallback-${item.id || 'q'}-${idx}`))}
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
                All 21 Topics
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
                  {cat.hindiTitle}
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {liveCategoryItems.map((item, idx) => renderQuestionCard(item, `live-cat-${item.id || 'q'}-${idx}`))}
            {filteredStaticQuestions.map((item, idx) => renderQuestionCard(item, `static-cat-${item.id || 'q'}-${idx}`))}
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
        onClose={() => setShowLangPicker(false)}
        title="Current Affairs & GK Language"
      />
    </div>
  );
}
