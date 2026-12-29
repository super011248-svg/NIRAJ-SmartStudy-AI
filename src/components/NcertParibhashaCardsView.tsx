import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  Sparkles,
  Lightbulb,
  MessageSquare,
  CheckCircle2,
  Bookmark,
  Globe2,
  Loader2,
  Crown,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  NCERT_CLASS_1_12_BANK,
  NCERT_CLASS_BANDS,
  type NcertClassBand,
} from '../data/ncertClass1to12Bank';
import { getTotalOfflineBankCount, MEGA_BANK_CAPACITY_PER_CLASS } from '../data/megaOfflineQuestionEngine';
import { saveStudyBridge } from '../lib/studyBridge';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { useMembership } from '../lib/MembershipContext';
import { isBaseBilingualLang, smartTranslateStudyItems } from '../lib/smartTranslator';

interface NcertParibhashaCardsViewProps {
  language?: string;
}

export const NcertParibhashaCardsView: React.FC<NcertParibhashaCardsViewProps> = ({
  language = 'Hindi',
}) => {
  const navigate = useNavigate();
  const { hasFeature } = useMembership();
  const hasAllLangs = hasFeature('advancedTranslation260');
  const hasFullBank = hasFeature('advancedQuiz');

  const [selectedBand, setSelectedBand] = useState<'all' | NcertClassBand>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [toolLang, setToolLang] = useState<string>(language || 'Hindi');
  const [showLangModal, setShowLangModal] = useState(false);
  const [viewLang, setViewLang] = useState<'both' | 'hi' | 'en'>(() =>
    /english|en/i.test(language) && !/hindi|hi|hinglish/i.test(language) ? 'en' : 'both'
  );
  const [showAnswerMap, setShowAnswerMap] = useState<Record<string, boolean>>({});
  const [translatedMap, setTranslatedMap] = useState<Record<string, {
    question: string;
    options: string[];
    explanation: string;
    subject: string;
    chapter: string;
    paribhasha: string;
    keyPoints: string[];
    example: string;
    examTip: string;
  }>>({});
  const [translating, setTranslating] = useState(false);
  const [langNotice, setLangNotice] = useState('');

  useEffect(() => {
    if (language && language !== toolLang) {
      setToolLang(language);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  const subjects = useMemo(() => {
    const base =
      selectedBand === 'all'
        ? NCERT_CLASS_1_12_BANK
        : NCERT_CLASS_1_12_BANK.filter((i) => i.classBand === selectedBand);
    return Array.from(new Set(base.map((i) => i.subject))).sort();
  }, [selectedBand]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return NCERT_CLASS_1_12_BANK.filter((item) => {
      if (selectedBand !== 'all' && item.classBand !== selectedBand) return false;
      if (selectedSubject !== 'all' && item.subject !== selectedSubject) return false;
      if (q) {
        const hay = `${item.subject} ${item.subjectHi} ${item.chapter} ${item.chapterHi} ${item.question} ${item.questionHi} ${item.paribhasha} ${item.paribhashaHi} ${item.keyPoints.join(' ')} ${item.keyPointsHi.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedBand, selectedSubject, searchTerm]);

  // Smart translate visible A-to-Z Paribhasha cards into ANY of the 324+ selected tool languages!
  useEffect(() => {
    if (isBaseBilingualLang(toolLang)) {
      setTranslatedMap({});
      setLangNotice('');
      if (/english/i.test(toolLang)) setViewLang('en');
      else if (/hindi/i.test(toolLang)) setViewLang('hi');
      else setViewLang('both');
      return;
    }
    if (!navigator.onLine || filteredItems.length === 0) return;

    const batch = filteredItems.slice(0, 16);
    setTranslating(true);
    setLangNotice('');
    void smartTranslateStudyItems({
      targetLanguage: toolLang,
      hasProOrPlusTranslation: hasAllLangs,
      items: batch.map((it) => ({
        id: it.id,
        question: it.question,
        options: it.options,
        correctIndex: it.correctIndex,
        explanation: it.explanation,
        subject: it.subject,
        chapter: it.chapter,
        paribhasha: it.paribhasha,
        keyPoints: it.keyPoints,
        example: it.example,
        examTip: it.examTip,
      })),
    })
      .then((res) => {
        if (res.limitReached) {
          setLangNotice('Aaj ke Free 324-language previews poore ho gaye. Plus/Pro se unlimited Indian & Global language translation unlock karein.');
          return;
        }
        const nextMap: typeof translatedMap = {};
        res.items.forEach((tr) => {
          if (tr.id) {
            nextMap[tr.id] = {
              question: tr.question,
              options: tr.options,
              explanation: tr.explanation,
              subject: tr.subject || '',
              chapter: tr.chapter || '',
              paribhasha: tr.paribhasha || '',
              keyPoints: tr.keyPoints || [],
              example: tr.example || '',
              examTip: tr.examTip || '',
            };
          }
        });
        setTranslatedMap(nextMap);
      })
      .catch(() => {
        setLangNotice(`Unable to translate into ${toolLang} right now. Showing bilingual cards offline.`);
      })
      .finally(() => {
        setTranslating(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolLang, selectedBand, selectedSubject, hasAllLangs]);

  const toggleAnswer = (id: string) => {
    setShowAnswerMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const totalOffline = getTotalOfflineBankCount();

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-900 via-slate-900 to-blue-950 text-white p-5 sm:p-6 border border-indigo-500/20 shadow-lg space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-400/30 px-3 py-1 rounded-full">
              <BookOpen className="w-3.5 h-3.5" />
              NCERT Class 1–12 · {totalOffline.toLocaleString()}+ Smart Offline Qs
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold">
              परिभाषा, मुख्य बिंदु, सूत्र एवं उदाहरण
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              हर कक्षा में <strong>1,250+ स्मार्ट ऑफ़लाइन प्रश्न</strong> व 324+ भारतीय/ग्लोबल भाषाओं में Smart Translation।
              {!hasFullBank && ' (Free: Starter Preview · Plus/Pro: Full Mega Bank!)'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowLangModal(true)}
              data-no-translate="true"
              translate="no"
              className="notranslate inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white"
            >
              <Globe2 className="w-3.5 h-3.5 text-emerald-300" />
              <span>{toolLang} (324+)</span>
            </button>
            {isBaseBilingualLang(toolLang) && (
              <div
                data-no-translate="true"
                translate="no"
                className="notranslate inline-flex rounded-xl bg-white/10 p-1 border border-white/15 shrink-0"
              >
                {(
                  [
                    { id: 'both', label: 'HI + EN' },
                    { id: 'hi', label: 'हिंदी' },
                    { id: 'en', label: 'English' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setViewLang(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                      viewLang === opt.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Class Band Chips */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedBand('all');
              setSelectedSubject('all');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
              selectedBand === 'all'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            All Classes ({totalOffline.toLocaleString()}+ Qs)
          </button>
          {NCERT_CLASS_BANDS.map((band) => {
            const megaCount = MEGA_BANK_CAPACITY_PER_CLASS[band.id];
            return (
              <button
                key={band.id}
                type="button"
                onClick={() => {
                  setSelectedBand(band.id);
                  setSelectedSubject('all');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  selectedBand === band.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {viewLang === 'en' ? band.label : band.labelHi} ({megaCount}+)
              </button>
            );
          })}
        </div>

        {/* Subject + Search */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search chapter, formula, definition (e.g., Ohm, संज्ञा, DNA, 1857)..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs sm:text-sm text-white placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white"
          >
            <option value="all" className="text-slate-900">All Subjects</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub} className="text-slate-900">
                {sub}
              </option>
            ))}
          </select>
        </div>
      </div>

      {translating && (
        <div
          data-no-translate="true"
          translate="no"
          className="notranslate rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-indigo-700 dark:text-indigo-200 flex items-center gap-2"
        >
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          Smart translating A-to-Z Paribhasha cards into {toolLang} (caching offline)...
        </div>
      )}

      {langNotice && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-4 py-3 text-xs sm:text-sm text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>{langNotice}</span>
          {!hasAllLangs && (
            <button
              type="button"
              onClick={() => navigate('/plans')}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-600 text-white font-bold text-xs"
            >
              <Crown className="w-3.5 h-3.5" /> Upgrade Plus / Pro
            </button>
          )}
        </div>
      )}

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
          No Paribhasha cards matched your search. Try another class or keyword.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const tr = !isBaseBilingualLang(toolLang) ? translatedMap[item.id] : undefined;
            const ansVisible = Boolean(showAnswerMap[item.id]);
            const showHi = !tr && (viewLang === 'hi' || viewLang === 'both');
            const showEn = !tr && (viewLang === 'en' || viewLang === 'both');
            const correctText = tr
              ? tr.options[item.correctIndex] || item.options[item.correctIndex]
              : showHi && !showEn
                ? item.optionsHi[item.correctIndex] || item.options[item.correctIndex]
                : item.options[item.correctIndex];

            return (
              <article
                key={item.id}
                data-no-translate="true"
                translate="no"
                className="notranslate rounded-3xl bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col gap-3.5"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                    {item.classLabel}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    {tr ? tr.subject || item.subject : showHi && !showEn ? item.subjectHi : showEn && !showHi ? item.subject : `${item.subjectHi} · ${item.subject}`}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {tr ? tr.chapter || item.chapter : showHi && !showEn ? item.chapterHi : item.chapter}
                  </span>
                </div>

                <div className="space-y-1">
                  {tr ? (
                    <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                      {tr.question}
                    </h4>
                  ) : (
                    <>
                      {showHi && (
                        <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                          {item.questionHi}
                        </h4>
                      )}
                      {showEn && (!showHi || item.question !== item.questionHi) && (
                        <p className={`${showHi ? 'text-xs text-slate-500 dark:text-slate-400' : 'text-sm sm:text-base font-extrabold text-slate-900 dark:text-white'} leading-snug`}>
                          {item.question}
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    <Bookmark className="w-3.5 h-3.5" />
                    {tr ? `Definition (${toolLang})` : viewLang === 'en' ? 'Definition (Paribhasha)' : 'परिभाषा (Definition)'}
                  </div>
                  {tr ? (
                    <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                      {tr.paribhasha || item.paribhasha}
                    </p>
                  ) : (
                    <>
                      {showHi && (
                        <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                          {item.paribhashaHi}
                        </p>
                      )}
                      {showEn && (
                        <p className={`${showHi ? 'text-xs text-slate-600 dark:text-slate-300' : 'text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100'} leading-relaxed`}>
                          {item.paribhasha}
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-800/60 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    {tr ? 'Key Points' : viewLang === 'en' ? 'Key Points' : 'मुख्य बिंदु (Key Points)'}
                  </div>
                  <ul className="space-y-1 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200">
                    {(tr && tr.keyPoints.length > 0 ? tr.keyPoints : showHi ? item.keyPointsHi : item.keyPoints).map((pt, pIdx) => (
                      <li key={pIdx} className="flex items-start gap-2">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                        <span className="leading-snug">{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {item.formulaOrRule && (
                  <div className="rounded-xl bg-slate-900 text-emerald-300 px-3.5 py-2 font-mono text-xs font-semibold border border-slate-700">
                    सूत्र / Formula: {item.formulaOrRule}
                  </div>
                )}

                <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  <p className="leading-relaxed">
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      {tr || viewLang === 'en' ? 'Example: ' : 'उदाहरण: '}
                    </strong>
                    {tr ? tr.example || item.example : showHi ? item.exampleHi : item.example}
                  </p>
                  <p className="flex items-start gap-1.5 text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/30 rounded-xl px-3 py-2 border border-indigo-200/70 dark:border-indigo-800/50">
                    <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      <strong>{tr || viewLang === 'en' ? 'Exam Tip: ' : 'परीक्षा टिप: '}</strong>
                      {tr ? tr.examTip || item.examTip : showHi ? item.examTipHi : item.examTip}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 mt-auto">
                  <button
                    type="button"
                    onClick={() => toggleAnswer(item.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {ansVisible
                      ? `Ans: ${correctText}`
                      : viewLang === 'en' || tr
                        ? 'Show Correct Answer'
                        : 'सही उत्तर देखें'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      saveStudyBridge({
                        target: 'doubt',
                        prompt: `Explain "${item.chapterHi} (${item.chapter})" for ${item.classLabel} strictly in ${toolLang} with complete A-to-Z definition, key points, formula/rule, examples, and 2 practice questions.`,
                        autoSubmit: true,
                      });
                      navigate('/doubt');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    AI Teacher ({toolLang})
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <LanguageSelectorModal
        isOpen={showLangModal}
        mode="tool"
        title="Paribhasha Language (324+ Languages)"
        value={toolLang}
        onSelect={(langName) => setToolLang(langName)}
        onClose={() => setShowLangModal(false)}
      />
    </div>
  );
};
