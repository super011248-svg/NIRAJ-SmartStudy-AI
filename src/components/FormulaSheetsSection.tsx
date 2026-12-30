import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Eye,
  Sparkles,
  Printer,
  X,
  BookOpen,
  Star,
  HelpCircle,
  CheckCircle2,
  Atom,
  FlaskConical,
  Sigma,
} from 'lucide-react';
import {
  CLASS_11_12_FORMULA_SHEETS,
  type FormulaRevisionSheet,
  type FormulaSheetSubject,
} from '../data/class11_12FormulaSheets';

interface FormulaSheetsSectionProps {
  isHi: boolean;
  onAskAi?: (sheet: FormulaRevisionSheet) => void;
}

const SUBJECT_META: Record<
  FormulaSheetSubject,
  {
    labelHi: string;
    badge: string;
    borderAccent: string;
    headerBg: string;
    icon: React.ComponentType<{ size?: number | string; className?: string }>;
  }
> = {
  Physics: {
    labelHi: 'भौतिक विज्ञान',
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 border-sky-200 dark:border-sky-800/60',
    borderAccent: 'border-l-sky-500',
    headerBg: 'bg-sky-50/80 dark:bg-sky-950/30',
    icon: Atom,
  },
  Chemistry: {
    labelHi: 'रसायन विज्ञान',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
    borderAccent: 'border-l-emerald-500',
    headerBg: 'bg-emerald-50/80 dark:bg-emerald-950/30',
    icon: FlaskConical,
  },
  Mathematics: {
    labelHi: 'गणित',
    badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60',
    borderAccent: 'border-l-indigo-500',
    headerBg: 'bg-indigo-50/80 dark:bg-indigo-950/30',
    icon: Sigma,
  },
};

function countFormulas(sheet: FormulaRevisionSheet): number {
  return sheet.sections.reduce((acc, s) => acc + (s.formulas?.length || 0), 0);
}

export const FormulaSheetsSection: React.FC<FormulaSheetsSectionProps> = ({ isHi, onAskAi }) => {
  const [subjectFilter, setSubjectFilter] = useState<'All' | FormulaSheetSubject>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewSheet, setPreviewSheet] = useState<FormulaRevisionSheet | null>(null);

  useEffect(() => {
    if (!previewSheet) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewSheet(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewSheet]);

  const counts = useMemo(() => {
    const map = { All: CLASS_11_12_FORMULA_SHEETS.length, Physics: 0, Chemistry: 0, Mathematics: 0 };
    for (const s of CLASS_11_12_FORMULA_SHEETS) map[s.subject] += 1;
    return map;
  }, []);

  const filteredSheets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CLASS_11_12_FORMULA_SHEETS.filter((sheet) => {
      if (subjectFilter !== 'All' && sheet.subject !== subjectFilter) return false;
      if (!q) return true;
      const haystack = [
        sheet.title,
        sheet.titleHi,
        sheet.classLabel,
        sheet.chapterLabel,
        sheet.subject,
        sheet.subjectHi,
        sheet.coreIdeaHi,
        ...sheet.keyTerms,
        ...sheet.sections.map((sec) => sec.heading),
        ...sheet.sections.flatMap((sec) => (sec.formulas || []).map((f) => `${f.name} ${f.formula}`)),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [subjectFilter, searchQuery]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <section className="space-y-5">
      {/* Header & Controls */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen size={18} className="text-sky-600 dark:text-sky-400 shrink-0" />
              {isHi
                ? `क्लास 11–12 सूत्र व 1-पेज रिवीज़न शीट (${CLASS_11_12_FORMULA_SHEETS.length})`
                : `Class 11–12 Formula & 1-Page Revision Sheets (${CLASS_11_12_FORMULA_SHEETS.length})`}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {isHi
                ? 'आपके द्वारा सेव की गई Physics, Chemistry और Maths की verified फॉर्मूला शीट्स — तुरंत पढ़ें, प्रिंट करें या AI से समझें।'
                : 'Your saved, textbook-verified Physics, Chemistry & Mathematics revision sheets — preview, print as A4, or ask AI.'}
            </p>
          </div>
          <div className="relative w-full sm:w-64 shrink-0">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isHi ? 'सूत्र या अध्याय खोजें...' : 'Search chapter or formula...'}
              className="w-full pl-8 pr-8 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Subject Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {(['All', 'Physics', 'Chemistry', 'Mathematics'] as const).map((subj) => {
            const active = subjectFilter === subj;
            const label =
              subj === 'All'
                ? isHi
                  ? `सभी (${counts.All})`
                  : `All (${counts.All})`
                : isHi
                  ? `${SUBJECT_META[subj].labelHi} (${counts[subj]})`
                  : `${subj} (${counts[subj]})`;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => setSubjectFilter(subj)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cards Grid */}
      {filteredSheets.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
            {isHi ? 'इस खोज के लिए कोई रिवीज़न शीट नहीं मिली।' : 'No formula sheets match your search.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSheets.map((sheet) => {
            const meta = SUBJECT_META[sheet.subject];
            const Icon = meta.icon;
            const formulaCount = countFormulas(sheet);
            return (
              <article
                key={sheet.id}
                className={`bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 border-l-4 ${meta.borderAccent} rounded-xl p-4 flex flex-col justify-between gap-3 hover:shadow-md transition-shadow`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${meta.badge}`}>
                      <Icon size={12} />
                      {isHi ? meta.labelHi : sheet.subject}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {sheet.classLabel} · {sheet.chapterLabel}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                      {isHi ? sheet.titleHi : sheet.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {isHi ? sheet.title : sheet.titleHi}
                    </p>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                    {sheet.coreIdeaHi}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span>{sheet.sections.length} {isHi ? 'खंड' : 'sections'}</span>
                    {formulaCount > 0 && (
                      <span>{formulaCount} {isHi ? 'सूत्र' : 'formulas'}</span>
                    )}
                    <span>{sheet.importantFacts.length} {isHi ? 'मुख्य बिंदु' : 'key facts'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setPreviewSheet(sheet)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
                  >
                    <Eye size={13} />
                    {isHi ? 'शीट पढ़ें / A4 प्रिंट' : 'Read Sheet / Print A4'}
                  </button>
                  {onAskAi && (
                    <button
                      type="button"
                      onClick={() => onAskAi(sheet)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                    >
                      <Sparkles size={13} className="text-amber-500" />
                      {isHi ? 'AI से समझें' : 'Ask AI'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* A4 Revision Sheet Preview & Print Modal */}
      {previewSheet && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 print:static print:bg-white print:p-0 print:block"
          role="dialog"
          aria-modal="true"
          aria-label={previewSheet.title}
        >
          <div className="bg-white dark:bg-[#0f172a] w-full max-w-4xl max-h-[92vh] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden print:max-w-none print:max-h-none print:rounded-none print:shadow-none print:border-0">
            {/* Modal Toolbar (hidden when printing) */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 print:hidden">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {previewSheet.classLabel} · {previewSheet.chapterLabel} · {previewSheet.subject}
                </p>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {previewSheet.title} ({previewSheet.titleHi})
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onAskAi && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewSheet;
                      setPreviewSheet(null);
                      onAskAi(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                  >
                    <Sparkles size={13} className="text-amber-500" />
                    {isHi ? 'AI से पूछें' : 'Ask AI'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                >
                  <Printer size={13} />
                  {isHi ? 'A4 प्रिंट / PDF सेव' : 'Print / Save PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSheet(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  aria-label="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Scrollable A4 Content */}
            <div className="overflow-y-auto p-4 sm:p-6 space-y-5 bg-white dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 print:overflow-visible print:p-4">
              {/* Sheet Title Banner */}
              <div className={`rounded-xl border border-slate-200 dark:border-slate-700 p-4 ${SUBJECT_META[previewSheet.subject].headerBg}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    {previewSheet.classLabel} · {previewSheet.chapterLabel} · {previewSheet.subjectHi}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    NIRAJ SmartStudy AI · Verified Revision Sheet
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  {previewSheet.title} — {previewSheet.titleHi}
                </h2>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-2 leading-relaxed">
                  {previewSheet.coreIdeaHi}
                </p>
              </div>

              {/* Key Terms */}
              {previewSheet.keyTerms.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    {isHi ? 'मुख्य शब्दावली एवं स्थिरांक (Key Terms)' : 'Key Terms & Constants'}
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {previewSheet.keyTerms.map((term, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        {term}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Sections with Bullet Points & Formula Tables */}
              <div className="space-y-4">
                {previewSheet.sections.map((sec, sIdx) => (
                  <div
                    key={sIdx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden break-inside-avoid"
                  >
                    <div className="px-3.5 py-2 bg-slate-100/90 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        {sec.heading}
                      </h4>
                    </div>
                    <div className="p-3.5 space-y-3">
                      {sec.points && sec.points.length > 0 && (
                        <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                          {sec.points.map((pt, pIdx) => (
                            <li key={pIdx} className="leading-relaxed">
                              {pt}
                            </li>
                          ))}
                        </ul>
                      )}
                      {sec.formulas && sec.formulas.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs sm:text-sm">
                            <thead>
                              <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                <th className="py-1.5 pr-3 font-semibold">{isHi ? 'नाम' : 'Concept'}</th>
                                <th className="py-1.5 px-3 font-semibold">{isHi ? 'सूत्र' : 'Formula'}</th>
                                <th className="py-1.5 pl-3 font-semibold">{isHi ? 'नोट' : 'Note'}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {sec.formulas.map((row, rIdx) => (
                                <tr key={rIdx}>
                                  <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-200 align-top">
                                    {row.name}
                                  </td>
                                  <td className="py-2 px-3 font-mono text-xs sm:text-[13px] font-semibold text-sky-700 dark:text-sky-300 align-top whitespace-nowrap">
                                    {row.formula}
                                  </td>
                                  <td className="py-2 pl-3 text-xs text-slate-600 dark:text-slate-400 align-top">
                                    {row.note || '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Important Facts & Most Asked Questions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 break-inside-avoid">
                {previewSheet.importantFacts.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 space-y-2">
                    <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 size={14} />
                      {isHi ? 'महत्वपूर्ण तथ्य (Important Facts)' : 'Important Facts'}
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {previewSheet.importantFacts.map((fact, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {fact}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {previewSheet.mostAskedQuestions.length > 0 && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 space-y-2">
                    <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <HelpCircle size={14} />
                      {isHi ? 'परीक्षा में सबसे ज़्यादा पूछे जाने वाले प्रश्न' : 'Most Asked Exam Questions'}
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {previewSheet.mostAskedQuestions.map((q, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {q}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Golden Line */}
              <div className="rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 p-3.5 flex items-start gap-2.5 break-inside-avoid">
                <Star size={16} className="text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                    {isHi ? 'गोल्डन लाइन (Quick Memory Line)' : 'Golden Memory Line'}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white mt-0.5 leading-relaxed">
                    {previewSheet.goldenLineHi}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
