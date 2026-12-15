import React, { useEffect, useMemo, useState } from 'react';
import {
  Sliders,
  Megaphone,
  ToggleLeft,
  ToggleRight,
  Globe,
  ShieldAlert,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Smartphone,
  Type,
  CreditCard,
  Tag,
  Award,
  BookOpen,
  Sun,
  Moon,
  ArrowUpRight,
  WifiOff,
} from 'lucide-react';
import {
  AppGlobalConfig,
  DEFAULT_APP_CONFIG,
  EDITABLE_APP_FEATURES,
  fetchAppConfig,
  saveAppConfigAdmin,
} from '../lib/appConfigService';

interface AdminAppEditorPanelProps {
  isFirestoreAdmin: boolean;
  adminEmail: string;
  onJumpToPlansEditor?: () => void;
  onJumpToCoupons?: () => void;
  onJumpToCertificates?: () => void;
  onJumpToKnowledge?: () => void;
}

const CAMPAIGN_TEMPLATES: Array<{
  label: string;
  type: AppGlobalConfig['announcementType'];
  route: string;
  text: string;
}> = [
  {
    label: '50% Festive Offer',
    type: 'promo',
    route: '/plans',
    text: 'Limited Offer: Unlock Plus & Pro membership with 50% OFF using promo code STUDY50!',
  },
  {
    label: 'Offline Diagrams Live',
    type: 'info',
    route: '/diagrams',
    text: 'New: 8 Quick Study Diagrams now work even in Offline Mode after installing the app!',
  },
  {
    label: 'Exam Sprint Alert',
    type: 'warning',
    route: '/quiz',
    text: 'Board & Competitive Exam Sprint: Practice Daily Verified GK & Smart Quizzes today.',
  },
  {
    label: 'Certificate Milestone',
    type: 'promo',
    route: '/certificates',
    text: 'Earn Study XP to unlock official QR-verified Achievement Certificates in NIRAJ SmartStudy AI.',
  },
];

export const AdminAppEditorPanel: React.FC<AdminAppEditorPanelProps> = ({
  isFirestoreAdmin,
  adminEmail,
  onJumpToPlansEditor,
  onJumpToCoupons,
  onJumpToCertificates,
  onJumpToKnowledge,
}) => {
  const [form, setForm] = useState<AppGlobalConfig>({ ...DEFAULT_APP_CONFIG });
  const [savedSnapshot, setSavedSnapshot] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewDark, setPreviewDark] = useState(true);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAppConfig()
      .then((cfg) => {
        if (active) {
          setForm(cfg);
          setSavedSnapshot(JSON.stringify(cfg));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasUnsavedChanges = useMemo(() => {
    if (!savedSnapshot) return false;
    return JSON.stringify(form) !== savedSnapshot;
  }, [form, savedSnapshot]);

  const activeFeatures = useMemo(
    () => EDITABLE_APP_FEATURES.filter((f) => !form.disabledFeatures.includes(f.id)),
    [form.disabledFeatures]
  );

  const toggleFeature = (featureId: string) => {
    setForm((prev) => {
      const exists = prev.disabledFeatures.includes(featureId);
      return {
        ...prev,
        disabledFeatures: exists
          ? prev.disabledFeatures.filter((id) => id !== featureId)
          : [...prev.disabledFeatures, featureId],
      };
    });
  };

  const applyFeaturePreset = (preset: 'all' | 'exam_focus' | 'offline_core') => {
    if (preset === 'all') {
      setForm((prev) => ({ ...prev, disabledFeatures: [] }));
      return;
    }
    if (preset === 'exam_focus') {
      const keep = new Set(['ask_ai', 'notes', 'quiz', 'diagrams', 'planner', 'current_affairs', 'certificates']);
      setForm((prev) => ({
        ...prev,
        disabledFeatures: EDITABLE_APP_FEATURES.filter((f) => !keep.has(f.id)).map((f) => f.id),
      }));
      return;
    }
    const offlineCore = new Set(['notes', 'quiz', 'diagrams', 'planner', 'leaderboard', 'certificates']);
    setForm((prev) => ({
      ...prev,
      disabledFeatures: EDITABLE_APP_FEATURES.filter((f) => !offlineCore.has(f.id)).map((f) => f.id),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirestoreAdmin) {
      setNotice({
        type: 'err',
        text: 'Please connect your Admin Google account at the top first to publish live App Editor changes.',
      });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const saved = await saveAppConfigAdmin(form, adminEmail);
      setForm(saved);
      setSavedSnapshot(JSON.stringify(saved));
      setNotice({
        type: 'ok',
        text: 'Live App Settings published! Changes are now active across NIRAJ SmartStudy AI on all devices.',
      });
    } catch (err: any) {
      setNotice({
        type: 'err',
        text: err?.message || 'Failed to save app configuration. Please retry.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setForm({ ...DEFAULT_APP_CONFIG });
    setNotice({
      type: 'ok',
      text: 'Reset form to default app settings. Click "Publish Live Changes" to apply.',
    });
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center gap-3 text-sm text-slate-500">
        <Loader2 size={18} className="animate-spin text-indigo-600" />
        <span>Loading Live App Creator &amp; Editor Studio...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Studio Command Header */}
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
            <Sliders size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                App Creator &amp; Live Editor Studio
              </h2>
              {hasUnsavedChanges && (
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                  · Unsaved changes
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Customize branding, home hero copy, announcements, module toggles, and official channels with real-time mobile preview.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
          <button
            type="submit"
            disabled={saving || !isFirestoreAdmin}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black shadow-xs transition-colors"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>{saving ? 'Publishing...' : 'Publish Live Changes'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2 border ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {notice.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Quick Content & Business Editor Jump Strip */}
      {(onJumpToPlansEditor || onJumpToCoupons || onJumpToCertificates || onJumpToKnowledge) && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {onJumpToPlansEditor && (
            <button
              type="button"
              onClick={onJumpToPlansEditor}
              className="text-left p-3.5 rounded-2xl bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition-colors flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CreditCard size={16} className="text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">Plans &amp; Pricing</p>
                  <p className="text-[11px] text-slate-500 truncate">Credits, limits &amp; ₹ prices</p>
                </div>
              </div>
              <ArrowUpRight size={14} className="text-slate-400 shrink-0" />
            </button>
          )}
          {onJumpToCoupons && (
            <button
              type="button"
              onClick={onJumpToCoupons}
              className="text-left p-3.5 rounded-2xl bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition-colors flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Tag size={16} className="text-indigo-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">Promo Codes</p>
                  <p className="text-[11px] text-slate-500 truncate">Create 1%–100% offers</p>
                </div>
              </div>
              <ArrowUpRight size={14} className="text-slate-400 shrink-0" />
            </button>
          )}
          {onJumpToCertificates && (
            <button
              type="button"
              onClick={onJumpToCertificates}
              className="text-left p-3.5 rounded-2xl bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition-colors flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Award size={16} className="text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">Certificates</p>
                  <p className="text-[11px] text-slate-500 truncate">Verify &amp; issue records</p>
                </div>
              </div>
              <ArrowUpRight size={14} className="text-slate-400 shrink-0" />
            </button>
          )}
          {onJumpToKnowledge && (
            <button
              type="button"
              onClick={onJumpToKnowledge}
              className="text-left p-3.5 rounded-2xl bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition-colors flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BookOpen size={16} className="text-violet-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">AI Knowledge</p>
                  <p className="text-[11px] text-slate-500 truncate">Teach permanent facts</p>
                </div>
              </div>
              <ArrowUpRight size={14} className="text-slate-400 shrink-0" />
            </button>
          )}
        </div>
      )}

      {/* Main Split Studio Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Structured Editor Controls */}
        <div className="xl:col-span-8 space-y-5">
          {/* 1. Brand Identity & Home Hero Copy */}
          <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <Type size={18} className="text-indigo-500" />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Brand Title &amp; Home Screen Copy
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Updates the app header title, home greeting subtitle, and hero description live across every device.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <label className="font-bold text-slate-500">App Header Brand Title</label>
                  <span className="text-slate-400 tabular-nums">{form.heroTitle.length}/120</span>
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={form.heroTitle}
                  onChange={(e) => setForm((p) => ({ ...p, heroTitle: e.target.value }))}
                  placeholder="NIRAJ SmartStudy AI"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <label className="font-bold text-slate-500">Home Welcome Subtitle</label>
                  <span className="text-slate-400 tabular-nums">{form.welcomeSubtitle.length}/180</span>
                </div>
                <input
                  type="text"
                  maxLength={180}
                  value={form.welcomeSubtitle}
                  onChange={(e) => setForm((p) => ({ ...p, welcomeSubtitle: e.target.value }))}
                  placeholder="Leave blank for default localized tagline"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <label className="font-bold text-slate-500">Home Hero Description (Optional)</label>
                <span className="text-slate-400 tabular-nums">{form.heroDescription.length}/260</span>
              </div>
              <textarea
                rows={2}
                maxLength={260}
                value={form.heroDescription}
                onChange={(e) => setForm((p) => ({ ...p, heroDescription: e.target.value }))}
                placeholder="Optional motivational line or release note displayed under the dashboard subtitle..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs resize-none"
              />
            </div>
          </section>

          {/* 2. Live Global Announcement Banner */}
          <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Megaphone size={18} className="text-amber-500" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Live Announcement &amp; Campaign Bar
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Broadcast live offers, exam reminders, or feature updates at the top of the app.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({ ...prev, announcementEnabled: !prev.announcementEnabled }))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  form.announcementEnabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {form.announcementEnabled ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                <span>{form.announcementEnabled ? 'Banner Active' : 'Banner Off'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                Templates:
              </span>
              {CAMPAIGN_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      announcementEnabled: true,
                      announcementType: tpl.type,
                      announcementRoute: tpl.route,
                      announcementText: tpl.text,
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] hover:border-indigo-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 space-y-1">
                <label className="text-[11px] font-bold text-slate-500">Announcement Message</label>
                <input
                  type="text"
                  maxLength={260}
                  value={form.announcementText}
                  onChange={(e) => setForm((p) => ({ ...p, announcementText: e.target.value }))}
                  placeholder="e.g., Special Offer! Use promo code STUDY50 for 50% OFF Plus & Pro!"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <label className="text-[11px] font-bold text-slate-500">Style</label>
                <select
                  value={form.announcementType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      announcementType: e.target.value as AppGlobalConfig['announcementType'],
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
                >
                  <option value="promo">Promo (Indigo)</option>
                  <option value="info">Info (Blue)</option>
                  <option value="warning">Alert (Amber)</option>
                </select>
              </div>
              <div className="md:col-span-3 space-y-1">
                <label className="text-[11px] font-bold text-slate-500">Click Destination</label>
                <select
                  value={form.announcementRoute}
                  onChange={(e) => setForm((p) => ({ ...p, announcementRoute: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
                >
                  <option value="">No Link</option>
                  <option value="/plans">Upgrade Plans (/plans)</option>
                  <option value="/diagrams">Study Diagrams (/diagrams)</option>
                  <option value="/quiz">Smart Quiz (/quiz)</option>
                  <option value="/certificates">Certificates (/certificates)</option>
                  <option value="/leaderboard">Leaderboard (/leaderboard)</option>
                  <option value="/current-affairs">Current Affairs (/current-affairs)</option>
                </select>
              </div>
            </div>
          </section>

          {/* 3. Live Feature Visibility & Control Matrix */}
          <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sparkles size={18} className="text-indigo-500" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    App Feature Toggles ({activeFeatures.length}/{EDITABLE_APP_FEATURES.length} Active)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Show or hide any study module on the Home Dashboard &amp; Navigation instantly.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyFeaturePreset('all')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  Enable All
                </button>
                <button
                  type="button"
                  onClick={() => applyFeaturePreset('exam_focus')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  Exam Focus
                </button>
                <button
                  type="button"
                  onClick={() => applyFeaturePreset('offline_core')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  Offline Core
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EDITABLE_APP_FEATURES.map((feat) => {
                const enabled = !form.disabledFeatures.includes(feat.id);
                return (
                  <button
                    key={feat.id}
                    type="button"
                    onClick={() => toggleFeature(feat.id)}
                    className={`text-left p-3.5 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                      enabled
                        ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#101319] opacity-70'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {feat.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {feat.description}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-[11px] font-black uppercase ${
                        enabled
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Official Links & Maintenance Banner */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <Globe size={17} className="text-blue-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Official Links &amp; Support
                </h3>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500">Official Website URL</label>
                <input
                  type="url"
                  maxLength={240}
                  value={form.officialWebsiteUrl}
                  onChange={(e) => setForm((p) => ({ ...p, officialWebsiteUrl: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500">WhatsApp Channel URL</label>
                <input
                  type="url"
                  maxLength={240}
                  value={form.whatsappChannelUrl}
                  onChange={(e) => setForm((p) => ({ ...p, whatsappChannelUrl: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500">Official Support Email</label>
                <input
                  type="email"
                  maxLength={160}
                  value={form.supportEmail}
                  onChange={(e) => setForm((p) => ({ ...p, supportEmail: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
                />
              </div>
            </section>

            <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert size={17} className="text-rose-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Maintenance Notice
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, maintenanceEnabled: !prev.maintenanceEnabled }))
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    form.maintenanceEnabled
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {form.maintenanceEnabled ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                  <span>{form.maintenanceEnabled ? 'ON' : 'OFF'}</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Displays a global maintenance strip across student screens while keeping Admin Studio unlocked.
              </p>
              <textarea
                rows={4}
                maxLength={300}
                value={form.maintenanceMessage}
                onChange={(e) => setForm((p) => ({ ...p, maintenanceMessage: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs resize-none"
              />
              {form.updatedBy && (
                <p className="text-[11px] text-slate-400">
                  Last published by <span className="font-semibold text-slate-600 dark:text-slate-300">{form.updatedBy}</span>
                </p>
              )}
            </section>
          </div>
        </div>

        {/* Right: Sticky Live Mobile App Preview */}
        <aside className="xl:col-span-4 xl:sticky xl:top-20 space-y-3">
          <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone size={15} className="text-violet-500" />
                <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                  Live Mobile App Preview
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDark((d) => !d)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {previewDark ? <Sun size={12} /> : <Moon size={12} />}
                <span>{previewDark ? 'Light' : 'Dark'}</span>
              </button>
            </div>

            {/* Simulated App Viewport */}
            <div
              className={`rounded-2xl border overflow-hidden transition-colors ${
                previewDark
                  ? 'bg-[#0c0e14] border-slate-700 text-slate-100'
                  : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            >
              {/* Preview Top App Bar */}
              <div
                className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 ${
                  previewDark ? 'bg-[#12151f] border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                    NS
                  </div>
                  <span className="text-xs font-extrabold truncate">
                    {form.heroTitle.trim() || 'NIRAJ SmartStudy AI'}
                  </span>
                </div>
                <span className="text-[10px] font-bold text-emerald-500 shrink-0">Pro</span>
              </div>

              {/* Maintenance Banner Preview */}
              {form.maintenanceEnabled && (
                <div className="px-3 py-1.5 bg-rose-600 text-white text-[10px] font-semibold leading-snug">
                  {form.maintenanceMessage || 'Scheduled maintenance is in progress.'}
                </div>
              )}

              {/* Announcement Banner Preview */}
              {form.announcementEnabled && form.announcementText.trim() && (
                <div
                  className={`px-3 py-1.5 text-[10px] font-bold text-white leading-snug ${
                    form.announcementType === 'warning'
                      ? 'bg-amber-500'
                      : form.announcementType === 'info'
                        ? 'bg-blue-600'
                        : 'bg-gradient-to-r from-indigo-600 to-violet-600'
                  }`}
                >
                  {form.announcementText}
                </div>
              )}

              {/* Home Hero & Active Features Grid */}
              <div className="p-3.5 space-y-3">
                <div
                  className={`rounded-xl p-3 border space-y-1 ${
                    previewDark
                      ? 'bg-[#161a26] border-slate-800'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <p className="text-xs font-extrabold">
                    Good Morning, Student
                  </p>
                  <p className={`text-[11px] leading-snug ${previewDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {form.welcomeSubtitle.trim() || 'Your personal AI teacher & smart exam partner'}
                  </p>
                  {form.heroDescription.trim() && (
                    <p className={`text-[10px] leading-snug pt-0.5 ${previewDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {form.heroDescription}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span>Visible Study Modules</span>
                    <span className="tabular-nums">{activeFeatures.length} Live</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {activeFeatures.slice(0, 8).map((f) => (
                      <div
                        key={f.id}
                        className={`px-2.5 py-2 rounded-lg border text-[10px] font-semibold truncate ${
                          previewDark
                            ? 'bg-[#161a26] border-slate-800 text-slate-200'
                            : 'bg-white border-slate-200 text-slate-800'
                        }`}
                      >
                        {f.label}
                      </div>
                    ))}
                    {activeFeatures.length > 8 && (
                      <div className="col-span-2 text-center text-[10px] text-slate-400 py-1">
                        +{activeFeatures.length - 8} more active modules
                      </div>
                    )}
                    {activeFeatures.length === 0 && (
                      <div className="col-span-2 text-center text-[10px] text-rose-400 py-3">
                        All modules hidden
                      </div>
                    )}
                  </div>
                </div>

                {/* Offline Pack Indicator */}
                <div
                  className={`rounded-lg px-2.5 py-1.5 border flex items-center gap-2 text-[10px] ${
                    previewDark
                      ? 'bg-emerald-950/25 border-emerald-900/50 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  }`}
                >
                  <WifiOff size={11} className="shrink-0" />
                  <span className="truncate">Offline Study Pack + 8 Preset Diagrams Ready</span>
                </div>
              </div>

              {/* Preview Bottom Nav */}
              <div
                className={`px-3 py-2 border-t grid grid-cols-4 text-center text-[9px] font-bold ${
                  previewDark
                    ? 'bg-[#12151f] border-slate-800 text-slate-400'
                    : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                <span className="text-indigo-500">Home</span>
                <span>Notes</span>
                <span>Ask AI</span>
                <span>Settings</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Changes preview here immediately. Click <strong>Publish Live Changes</strong> to sync to Firestore for all installed devices.
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
};
