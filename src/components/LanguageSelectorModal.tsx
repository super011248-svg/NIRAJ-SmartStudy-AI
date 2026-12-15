import React, { useMemo, useState } from 'react';
import { Globe, Search, Check, X, Sparkles } from 'lucide-react';
import {
  ALL_TRANSLATION_LANGUAGES,
  TOTAL_LANGUAGE_COUNT,
  TranslationLanguage,
} from '../lib/translationLanguages';
import { useLanguage } from '../lib/LanguageContext';

interface LanguageSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional override when used locally (e.g., Voice Explain, Translator, Quiz, Diagrams) */
  value?: string;
  onSelect?: (languageName: string) => void;
  title?: string;
  /**
   * 'app_ui'   -> Changes App UI language (ALL Indian & Global languages supported).
   * 'ai_reply' -> Changes default AI reply language without touching App UI.
   * 'tool'     -> Changes ONLY the current tool's reply/voice language without touching App UI.
   */
  mode?: 'app_ui' | 'ai_reply' | 'tool';
}

type FilterTab = 'all' | 'indian' | 'global';

export function LanguageSelectorModal({
  isOpen,
  onClose,
  value,
  onSelect,
  title,
  mode,
}: LanguageSelectorModalProps) {
  const { aiLanguage, language: uiLanguage, setLanguage, selectAnyLanguage } = useLanguage();
  const effectiveMode: 'app_ui' | 'ai_reply' | 'tool' =
    mode || (onSelect ? 'tool' : 'ai_reply');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');

  const activeLang =
    value ?? (effectiveMode === 'app_ui' ? uiLanguage : aiLanguage);

  const resolvedTitle =
    title ||
    (effectiveMode === 'app_ui'
      ? 'App UI Language (Indian & Global)'
      : effectiveMode === 'ai_reply'
        ? 'Default AI Reply Language'
        : 'Feature Reply Language');

  const indianCount = useMemo(
    () => ALL_TRANSLATION_LANGUAGES.filter((l) => l.region === 'Indian').length,
    []
  );
  const globalCount = useMemo(
    () => ALL_TRANSLATION_LANGUAGES.filter((l) => l.region === 'Global').length,
    []
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_TRANSLATION_LANGUAGES.filter((lang) => {
      if (filter === 'indian' && lang.region !== 'Indian') return false;
      if (filter === 'global' && lang.region !== 'Global') return false;
      if (!q) return true;
      return (
        lang.name.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.region.toLowerCase().includes(q)
      );
    });
  }, [search, filter]);

  if (!isOpen) return null;

  const handlePick = (lang: TranslationLanguage) => {
    if (effectiveMode === 'app_ui') {
      setLanguage(lang.name);
      if (onSelect) onSelect(lang.name);
    } else if (onSelect) {
      onSelect(lang.name);
    } else {
      selectAnyLanguage(lang.name, { updateAppUi: false });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-2xl max-h-[86vh] flex flex-col border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white truncate">
                {resolvedTitle}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {effectiveMode === 'app_ui'
                  ? `${TOTAL_LANGUAGE_COUNT} Indian & Global UI Languages · Active: ${uiLanguage}`
                  : `${TOTAL_LANGUAGE_COUNT} Indian & Global Languages · Active: ${activeLang}`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close language selector"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clear Mode Scope Notice */}
        <div className="px-6 py-2.5 bg-blue-50/70 dark:bg-blue-950/30 border-b border-blue-100 dark:border-blue-900/40 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2">
          <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
          <span>
            {effectiveMode === 'app_ui' ? (
              <>
                Choose any of <strong>{indianCount} Indian</strong> &amp; <strong>{globalCount} Global</strong> languages for your <strong>App UI</strong>. Menus, direction &amp; study screens adapt automatically.
              </>
            ) : (
              <>
                Select any <strong>Indian or Global language</strong> for this feature&apos;s written &amp; voice response. Your <strong>App UI language ({uiLanguage})</strong> will remain unchanged.
              </>
            )}
          </span>
        </div>

        {/* Search + Region Filter */}
        <div className="px-6 py-3 space-y-3 border-b border-gray-100 dark:border-gray-800">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search any Indian or Global language (Hindi, Bhojpuri, Tamil, Spanish, Arabic...)"
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', label: `All (${TOTAL_LANGUAGE_COUNT})` },
                { id: 'indian', label: `Indian Languages (${indianCount})` },
                { id: 'global', label: `Global Languages (${globalCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  filter === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Language Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400 text-sm">
              No language matched &ldquo;{search}&rdquo;. Try searching in English or native script.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filtered.map((lang, idx) => {
                const isSelected = activeLang.toLowerCase() === lang.name.toLowerCase();
                return (
                  <button
                    key={`${lang.name}-${idx}`}
                    onClick={() => handlePick(lang)}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-500 dark:border-blue-500'
                        : 'bg-white dark:bg-gray-800/50 border-gray-200 dark:border-gray-700/70 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                          {lang.name}
                        </span>
                        <span className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                          {lang.nativeName}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                        {effectiveMode === 'app_ui'
                          ? `${lang.region} · App Interface Language`
                          : `${lang.region} · Reply & Voice Language`}
                      </p>
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
