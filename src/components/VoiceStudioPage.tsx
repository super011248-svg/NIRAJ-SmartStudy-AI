import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  AudioLines,
  Crown,
  Search,
  Play,
  Pause,
  Square,
  Check,
  Sparkles,
  Globe,
  Radio,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Volume2,
  Languages,
} from 'lucide-react';
import { useVoiceStudio } from '../lib/VoiceStudioContext';
import { useAuth } from '../lib/AuthContext';
import { translateText } from '../lib/gemini';
import {
  VOICE_STUDIO_LANGUAGES,
  getVoiceLanguageOption,
} from '../lib/voiceLanguages';
import {
  VOICE_CATEGORIES,
  FOUNDER_VOICE_ID,
  isVoiceSelectable,
  type VoiceCategory,
  type VoiceProfile,
} from '../lib/voiceCatalog';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';
import { useMembership } from '../lib/MembershipContext';
import {
  resolveEffectivePlanTier,
  getVoicePlanAccess,
  type RequiredPlanTier,
} from '../lib/planTierAccess';
import { VoiceAvatarCircle } from './VoiceAvatarCircle';

export const VoiceStudioPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activePlan, hasFeature } = useMembership();
  const effectivePlan = resolveEffectivePlanTier(activePlan, user);
  const {
    voices,
    selectedVoice,
    previewState,
    selectVoice,
    previewVoice,
    pausePreview,
    resumePreview,
    stopPreview,
    speakText,
    preferences,
    updatePreferences,
  } = useVoiceStudio();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<VoiceCategory | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<'all' | RequiredPlanTier>('all');
  const [previewLang, setPreviewLang] = useState<string>(preferences.preferredLanguage || 'Hindi');
  const [customText, setCustomText] = useState('');
  const [translateBusy, setTranslateBusy] = useState(false);
  const [translatedPreview, setTranslatedPreview] = useState<string | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  const selectedLangOption = useMemo(
    () => getVoiceLanguageOption(previewLang),
    [previewLang]
  );

  const indiaLanguages = useMemo(
    () => VOICE_STUDIO_LANGUAGES.filter((l) => l.group === 'india'),
    []
  );
  const internationalLanguages = useMemo(
    () => VOICE_STUDIO_LANGUAGES.filter((l) => l.group === 'international'),
    []
  );

  const handleVoiceLanguageChange = (nextLangId: string) => {
    setPreviewLang(nextLangId);
    setTranslatedPreview(null);
    void updatePreferences({ preferredLanguage: nextLangId });
    const opt = getVoiceLanguageOption(nextLangId);
    showToast(
      'info',
      `Voice Studio language set to ${opt.label} (${opt.nativeLabel}) — App UI language stays separate.`
    );
  };

  const handleTranslateAndSpeak = async () => {
    const raw = customText.trim();
    if (!raw) {
      void previewVoice(selectedVoice.id, previewLang);
      return;
    }
    setTranslateBusy(true);
    try {
      let textToSpeak = raw;
      try {
        const res = await translateText(raw, selectedLangOption.label);
        if (res && res.trim()) {
          textToSpeak = res.trim();
          setTranslatedPreview(textToSpeak);
        }
      } catch {
        // If translation API is temporarily busy/429, still speak user's original text cleanly in selected voice!
        setTranslatedPreview(raw);
        showToast(
          'info',
          'Live translator is busy right now — speaking your original text in the selected voice.'
        );
      }
      await speakText(textToSpeak, {
        language: selectedLangOption.id,
        voiceOverrideId: selectedVoice.id,
      });
    } finally {
      setTranslateBusy(false);
    }
  };

  const isDeveloperOwner = isVerifiedOwnerUser(user);

  const showToast = (type: 'success' | 'info' | 'error', text: string) => {
    setFeedbackToast({ type, text });
    window.setTimeout(() => {
      setFeedbackToast((curr) => (curr?.text === text ? null : curr));
    }, 4000);
  };

  // Only expose ready-to-use AI studio voices
  const studioVoices = useMemo(
    () =>
      voices.filter(
        (v) => !v.isFamousPersonality && v.availabilityStatus !== 'authorization_required'
      ),
    [voices]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: studioVoices.length };
    for (const v of studioVoices) {
      counts[v.category] = (counts[v.category] || 0) + 1;
    }
    return counts;
  }, [studioVoices]);

  const tierCounts = useMemo(() => {
    const counts = { all: studioVoices.length, free: 0, plus: 0, pro: 0 };
    for (const v of studioVoices) {
      const access = getVoicePlanAccess(v, effectivePlan, hasFeature);
      counts[access.requiredPlan] += 1;
    }
    return counts;
  }, [studioVoices, effectivePlan, hasFeature]);

  const filteredVoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studioVoices.filter((v) => {
      if (activeCategory !== 'all' && v.category !== activeCategory) return false;
      if (tierFilter !== 'all') {
        const access = getVoicePlanAccess(v, effectivePlan, hasFeature);
        if (access.requiredPlan !== tierFilter) return false;
      }
      if (q) {
        const haystack =
          `${v.personalityName} ${v.voiceTitle} ${v.description} ${v.language} ${v.accent} ${v.gender} ${v.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [studioVoices, searchQuery, activeCategory, tierFilter, effectivePlan, hasFeature]);

  const previewingVoice = useMemo(
    () =>
      previewState.voiceId
        ? studioVoices.find((v) => v.id === previewState.voiceId) || null
        : null,
    [previewState.voiceId, studioVoices]
  );

  const handleSelectVoice = async (voice: VoiceProfile) => {
    const planCheck = getVoicePlanAccess(voice, effectivePlan, hasFeature);
    if (!planCheck.allowed) {
      showToast('info', planCheck.upgradeMessage);
      return;
    }
    const result = await selectVoice(voice.id);
    if (result.ok) {
      showToast('success', `${voice.personalityName} selected across NIRAJ SmartStudy AI.`);
    } else {
      showToast('error', result.reason || 'Voice cannot be selected right now.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24">
      {/* Compact Header Bar — Clean Category Voice Selector (No Settings Panel Here) */}
      <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-sky-950 text-white border-b border-sky-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0 flex items-start gap-3">
              <button
                type="button"
                onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
                className="mt-0.5 p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white shrink-0 transition-colors cursor-pointer"
                aria-label="Go back"
                title="Back"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
              <div className="flex items-center gap-2 text-sky-300 text-[11px] font-semibold uppercase tracking-widest mb-1">
                <AudioLines className="w-3.5 h-3.5" />
                <span>NIRAJ SmartStudy AI · Voice Studio</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                AI Voice Studio
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-sky-100/80">
                Category wise apni pasand ki AI voice select karein — Free, Plus aur Pro voices ke saath.
              </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 flex items-center gap-2.5">
                <VoiceAvatarCircle
                  name={selectedVoice.personalityName}
                  avatarUrl={selectedVoice.avatarUrl}
                  avatarZoom={selectedVoice.avatarZoom}
                  gender={selectedVoice.gender}
                  category={selectedVoice.category}
                  isFounder={selectedVoice.id === FOUNDER_VOICE_ID}
                  isKid={selectedVoice.isKid}
                  isCartoon={selectedVoice.isCartoon}
                  size="sm"
                  priority
                />
                <div className="min-w-0">
                  <div className="text-[10px] text-sky-200/75 uppercase tracking-wider">Active Voice</div>
                  <div className="text-xs font-bold text-white flex items-center gap-1 truncate max-w-[150px]">
                    <span data-no-translate="true" translate="no" className="notranslate truncate">
                      {selectedVoice.personalityName}
                    </span>
                    {selectedVoice.id === FOUNDER_VOICE_ID && (
                      <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void previewVoice(selectedVoice.id, previewLang)}
                  className="px-2.5 py-1.5 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/35 text-sky-100 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  Test
                </button>
              </div>

              <Link
                to="/voice-assistant"
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition"
              >
                <Radio className="w-4 h-4" />
                <span>Live Voice</span>
              </Link>

              {isDeveloperOwner && (
                <Link
                  to="/admin?tab=voice_studio"
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/30 text-amber-200 font-semibold text-xs flex items-center gap-1.5 transition"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>Admin Panel</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 space-y-5">
        {/* Feedback Toast */}
        {feedbackToast && (
          <div
            className={`rounded-xl px-4 py-3 border text-sm font-medium flex items-center gap-2.5 ${
              feedbackToast.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : feedbackToast.type === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  : 'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200'
            }`}
          >
            {feedbackToast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedbackToast.text}</span>
          </div>
        )}

        {/* Active Preview Audio Player Bar */}
        {previewState.status !== 'idle' && previewingVoice && (
          <div className="sticky top-2 z-20 rounded-xl bg-slate-900 dark:bg-blue-950 text-white border border-sky-500/40 px-4 py-3 shadow-lg flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <VoiceAvatarCircle
                  name={previewingVoice.personalityName}
                  avatarUrl={previewingVoice.avatarUrl}
                  avatarZoom={previewingVoice.avatarZoom}
                  gender={previewingVoice.gender}
                  category={previewingVoice.category}
                  isFounder={previewingVoice.id === FOUNDER_VOICE_ID}
                  isKid={previewingVoice.isKid}
                  isCartoon={previewingVoice.isCartoon}
                  size="sm"
                  priority
                />
                {previewState.status === 'loading' && (
                  <div className="absolute inset-0 rounded-full bg-slate-950/65 flex items-center justify-center">
                    <Loader2 className="w-4 h-4 text-sky-300 animate-spin" />
                  </div>
                )}
              </div>
              <div>
                <div className="text-sm font-semibold">
                  <span data-no-translate="true" translate="no" className="notranslate">
                    {previewingVoice.personalityName}
                  </span>{' '}
                  <span className="text-xs text-sky-300 font-normal">
                    ({previewingVoice.voiceTitle})
                  </span>
                </div>
                <div className="text-xs text-slate-300">
                  {previewState.status === 'loading'
                    ? 'Preparing clear studio audio preview...'
                    : previewState.status === 'paused'
                      ? 'Preview paused'
                      : previewState.message || 'Playing studio sample'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {previewState.status === 'playing' && (
                <button
                  type="button"
                  onClick={pausePreview}
                  className="min-h-[38px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </button>
              )}
              {previewState.status === 'paused' && (
                <button
                  type="button"
                  onClick={resumePreview}
                  className="min-h-[38px] px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Resume
                </button>
              )}
              <button
                type="button"
                onClick={stopPreview}
                className="min-h-[38px] px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                Stop
              </button>
            </div>
          </div>
        )}

        {/* Clean Category-Wise Selector + Plan Filter + Search */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3.5">
          {/* Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {VOICE_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              const count = categoryCounts[cat.id] || 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer border ${
                    isActive
                      ? 'bg-sky-600 border-sky-600 text-white shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-400'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`tabular-nums text-[11px] px-1.5 py-0.5 rounded-md ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Plan Tier Filter + Search + Preview Language */}
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto shrink-0">
              {(
                [
                  { id: 'all' as const, label: 'All Voices', count: tierCounts.all, activeCls: 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white' },
                  { id: 'free' as const, label: 'Free', count: tierCounts.free, activeCls: 'bg-emerald-600 text-white border-emerald-600' },
                  { id: 'plus' as const, label: 'Plus', count: tierCounts.plus, activeCls: 'bg-sky-600 text-white border-sky-600' },
                  { id: 'pro' as const, label: 'Pro', count: tierCounts.pro, activeCls: 'bg-amber-500 text-white border-amber-500' },
                ]
              ).map((tier) => {
                const active = tierFilter === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setTierFilter(tier.id)}
                    className={`shrink-0 min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? tier.activeCls
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    <span>{tier.label}</span>
                    <span
                      className={`tabular-nums text-[10px] px-1.5 py-0.5 rounded ${
                        active
                          ? 'bg-white/20'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {tier.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search voice name, teacher, girl, kid, cartoon..."
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Languages className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <select
                  aria-label="Voice Studio Language"
                  value={selectedLangOption.id}
                  onChange={(e) => handleVoiceLanguageChange(e.target.value)}
                  className="min-h-[40px] px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
                >
                  <optgroup label="Indian Languages (भारत)">
                    {indiaLanguages.map((lang) => (
                      <option key={lang.id} value={lang.id}>
                        {lang.label} — {lang.nativeLabel}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="International Languages">
                    {internationalLanguages.map((lang) => (
                      <option key={lang.id} value={lang.id}>
                        {lang.label} ({lang.nativeLabel})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>
          </div>

          {/* Independent Voice Studio Translate & Speak Studio */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-sky-500" />
                Translate &amp; Speak with{' '}
                <span data-no-translate="true" translate="no" className="notranslate text-sky-600 dark:text-sky-400">
                  {selectedVoice.personalityName}
                </span>{' '}
                in {selectedLangOption.label} ({selectedLangOption.nativeLabel})
              </span>
              <span className="text-[10px]">
                Voice Studio language is independent from App UI language
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder={`Type in Hindi/English to hear it spoken in ${selectedLangOption.label} (${selectedLangOption.nativeLabel})...`}
                className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="button"
                disabled={translateBusy}
                onClick={() => void handleTranslateAndSpeak()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                {translateBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{translateBusy ? 'Preparing...' : `Speak in ${selectedLangOption.label}`}</span>
              </button>
            </div>
            {translatedPreview && (
              <p className="text-xs text-slate-600 dark:text-slate-300 bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900/50 rounded-xl px-3 py-2">
                <span className="font-bold text-sky-700 dark:text-sky-300 mr-1.5">
                  {selectedLangOption.nativeLabel}:
                </span>
                {translatedPreview}
              </p>
            )}
          </div>
        </div>

        {/* Voice Grid */}
        {filteredVoices.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
            <Globe className="w-10 h-10 text-slate-400 mx-auto" />
            <div className="text-base font-semibold">No voices match your filter</div>
            <p className="text-sm text-slate-500">
              Try clearing search text or switching back to All Voices.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
                setTierFilter('all');
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold cursor-pointer"
            >
              Show All Voices
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredVoices.map((voice) => {
              const selectable = isVoiceSelectable(voice);
              const isSelected = selectedVoice.id === voice.id;
              const isPreviewingThis =
                previewState.voiceId === voice.id &&
                (previewState.status === 'loading' || previewState.status === 'playing');
              const planCheck = getVoicePlanAccess(voice, effectivePlan, hasFeature);

              return (
                <div
                  key={voice.id}
                  className={`rounded-2xl p-4 sm:p-5 border transition flex flex-col justify-between gap-4 ${
                    isSelected
                      ? 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-500 shadow-md ring-1 ring-sky-500/40'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700'
                  }`}
                >
                  <div className="space-y-2.5">
                    {/* Top Row: Profile Avatar + Name + Plan Tier Badge */}
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <VoiceAvatarCircle
                          name={voice.personalityName}
                          avatarUrl={voice.avatarUrl}
                          avatarZoom={voice.avatarZoom}
                          gender={voice.gender}
                          category={voice.category}
                          isFounder={Boolean(voice.isFounderDefault)}
                          isKid={voice.isKid}
                          isCartoon={voice.isCartoon}
                          size="lg"
                        />
                        <div className="min-w-0">
                          <h3
                            data-no-translate="true"
                            translate="no"
                            className="notranslate text-base font-bold text-slate-900 dark:text-white truncate"
                          >
                            {voice.personalityName}
                          </h3>
                          <div className="text-xs font-medium text-sky-700 dark:text-sky-400 truncate">
                            {voice.voiceTitle}
                          </div>
                        </div>
                      </div>

                      {voice.isFounderDefault ? (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
                          <Crown className="w-3 h-3 text-amber-500" />
                          Developer · Free
                        </span>
                      ) : (
                        <span
                          className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            planCheck.requiredPlan === 'free'
                              ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                              : planCheck.requiredPlan === 'plus'
                                ? 'bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-300'
                                : 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {planCheck.requiredPlan === 'pro' ? (
                            <Crown className="w-3 h-3" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          {planCheck.tierLabel}
                        </span>
                      )}
                    </div>

                    {/* Structured Attributes */}
                    <div className="grid grid-cols-3 gap-1.5 text-[11px] bg-slate-50 dark:bg-slate-800/70 rounded-lg p-2 border border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-slate-400 block">Gender</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {voice.gender}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Language</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200 truncate block">
                          {voice.language}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Accent</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200 truncate block">
                          {voice.accent}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {voice.description}
                    </p>

                    {!voice.enabled && (
                      <div className="text-[11px] font-semibold text-slate-500">
                        Temporarily disabled by Admin
                      </div>
                    )}
                  </div>

                  {/* Card Actions */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!selectable}
                      onClick={() =>
                        isPreviewingThis
                          ? stopPreview()
                          : void previewVoice(voice.id, previewLang)
                      }
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-50"
                    >
                      {previewState.voiceId === voice.id && previewState.status === 'loading' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" />
                      ) : isPreviewingThis ? (
                        <Square className="w-3.5 h-3.5 text-rose-500" />
                      ) : (
                        <Play className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      )}
                      <span>{isPreviewingThis ? 'Stop' : 'Preview'}</span>
                    </button>

                    {planCheck.allowed ? (
                      <button
                        type="button"
                        onClick={() => void handleSelectVoice(voice)}
                        disabled={!selectable || isSelected}
                        className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60 ${
                          isSelected
                            ? 'bg-emerald-600 text-white cursor-default'
                            : 'bg-sky-600 hover:bg-sky-500 text-white'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isSelected ? 'Selected' : 'Select Voice'}</span>
                      </button>
                    ) : (
                      <Link
                        to="/plans"
                        className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                          planCheck.requiredPlan === 'plus'
                            ? 'bg-sky-600 hover:bg-sky-500'
                            : 'bg-amber-500 hover:bg-amber-600'
                        }`}
                      >
                        <Crown className="w-3.5 h-3.5" />
                        <span>Unlock {planCheck.tierLabel}</span>
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default VoiceStudioPage;
