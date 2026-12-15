import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Crown,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  Loader2,
  Lock,
  LogIn,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { signIn } from '../firebase';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { getStudyBadgeProgress } from '../lib/studyBadges';
import {
  APP_OFFICIAL_NAME,
  buildCertificateVerificationPath,
  CERTIFICATE_LEVEL_THEMES,
  CertificateRecord,
  CertificateSettings,
  CertificateUsageRecord,
  DEFAULT_CERTIFICATE_SETTINGS,
  FOUNDER_FULL_TITLE,
  FOUNDER_OFFICIAL_NAME,
  getCertificateQuotaForPlan,
} from '../lib/certificateConfig';
import {
  downloadCertificatePdf,
  downloadCertificatePng,
  shareCertificate,
} from '../lib/certificateRenderer';
import {
  fetchCertificateSettings,
  fetchUserCertificates,
  fetchUserLevelUsageMap,
} from '../lib/certificateService';
import { CertificateModal } from './CertificateModal';

export default function CertificatesPage() {
  const { user } = useAuth();
  const { activePlan, activePlanConfig } = useMembership();
  const { studyXp } = useUsageLimits();

  const badgeProgress = getStudyBadgeProgress(studyXp);
  const quotaPerLevel = getCertificateQuotaForPlan(activePlan);

  const [usageMap, setUsageMap] = useState<Record<number, CertificateUsageRecord>>({});
  const [myCertificates, setMyCertificates] = useState<CertificateRecord[]>([]);
  const [settings, setSettings] = useState<CertificateSettings>(DEFAULT_CERTIFICATE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [busyCertId, setBusyCertId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Modal state
  const [modalLevel, setModalLevel] = useState<number | null>(null);
  const [modalCert, setModalCert] = useState<CertificateRecord | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await fetchCertificateSettings();
      setSettings(cfg);
      if (user?.uid) {
        const [uMap, certs] = await Promise.all([
          fetchUserLevelUsageMap(user.uid),
          fetchUserCertificates(user.uid),
        ]);
        setUsageMap(uMap);
        setMyCertificates(certs);
      } else {
        setUsageMap({});
        setMyCertificates([]);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openLevelGenerator = (level: number) => {
    setModalCert(null);
    setModalLevel(level);
  };

  const openExistingCertificate = (cert: CertificateRecord) => {
    setModalCert(cert);
    setModalLevel(cert.levelNumber);
  };

  const buildInput = (cert: CertificateRecord) => ({
    certificateId: cert.certificateId,
    studentName: cert.studentName,
    classRole: cert.classRole,
    levelNumber: cert.levelNumber,
    levelTitle: cert.levelTitle,
    badgeName: cert.badgeName,
    totalXp: cert.totalXp,
    country: cert.country,
    state: cert.state,
    district: cert.district,
    issueDateFormatted: cert.issueDateFormatted,
    settings,
  });

  const handleQuickDownload = async (cert: CertificateRecord, format: 'png' | 'pdf' | 'share') => {
    setBusyCertId(`${cert.certificateId}_${format}`);
    try {
      const input = buildInput(cert);
      if (format === 'png') {
        await downloadCertificatePng(input);
        showToast(`Downloaded PNG for ${cert.certificateId}`);
      } else if (format === 'pdf') {
        await downloadCertificatePdf(input);
        showToast(`Downloaded A4 PDF for ${cert.certificateId}`);
      } else {
        const res = await shareCertificate(input);
        showToast(res.message);
      }
    } finally {
      setBusyCertId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 pb-24">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl bg-slate-900 text-white text-xs sm:text-sm font-semibold shadow-2xl border border-slate-700 flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Hero Header */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl border border-indigo-500/25">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-400/30 px-3 py-1 rounded-full">
              <Award size={14} />
              {APP_OFFICIAL_NAME} · Official Credentials
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Certificate of Achievement Hub
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Earn Study XP through Quizzes, Study Notes &amp; Daily Streaks to unlock Levels 1–10. Tap any unlocked Level Card below to generate your unique QR-verified A4 Certificate of Achievement with official signature by{' '}
              <strong className="text-white">{FOUNDER_OFFICIAL_NAME}</strong>.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => openLevelGenerator(badgeProgress.currentBadge.level)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-xs font-black text-white shadow-md transition cursor-pointer"
              >
                <Award size={14} />
                Get Certificate (Level {badgeProgress.currentBadge.level})
              </button>
              <Link
                to="/verify-certificate"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-bold text-white transition"
              >
                <ShieldCheck size={14} className="text-emerald-400" />
                Verify Any Certificate ID
              </Link>
              <Link
                to="/plans"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition"
              >
                <Crown size={14} className="text-amber-300" />
                Upgrade Quota (Plus: 5/lvl · Pro: 10/lvl)
              </Link>
            </div>
          </div>

          {/* Right Status Panel */}
          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 sm:p-5 min-w-[270px] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs uppercase tracking-wider text-slate-300 font-semibold">
                Your Progress
              </span>
              <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950">
                Level {badgeProgress.currentBadge.level} · {badgeProgress.currentBadge.title}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-black/25 p-2.5 border border-white/10">
                <div className="text-slate-400 text-[11px]">Total Study XP</div>
                <div className="font-black text-base text-white tabular-nums">
                  {studyXp.toLocaleString()} XP
                </div>
              </div>
              <div className="rounded-xl bg-black/25 p-2.5 border border-white/10">
                <div className="text-slate-400 text-[11px]">Quota / Level</div>
                <div className="font-black text-base text-emerald-300 tabular-nums">
                  {quotaPerLevel} ({activePlanConfig.name})
                </div>
              </div>
            </div>

            {!user ? (
              <button
                type="button"
                onClick={() => void signIn()}
                className="w-full py-2.5 px-3 rounded-xl bg-white text-slate-900 text-xs font-bold hover:bg-slate-100 flex items-center justify-center gap-2 transition"
              >
                <LogIn size={14} />
                Sign in with Google to Unlock Free (1/Level)
              </button>
            ) : (
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>Issued Certificates: <strong>{myCertificates.length}</strong></span>
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="inline-flex items-center gap-1 text-indigo-300 hover:text-white"
                >
                  <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
                  Refresh
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 10 INTERACTIVE LEVEL CERTIFICATE CARDS */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Level-Wise Official Certificates (Levels 1 – 10)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tap any unlocked Level Card to preview, customize your student details, and generate your official certificate.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            10 Unique Designs: Bronze → Diamond
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {CERTIFICATE_LEVEL_THEMES.map((theme) => {
            const unlocked = studyXp >= theme.minXp;
            const used = usageMap[theme.level]?.generatedCount || 0;
            const remaining = Math.max(0, quotaPerLevel - used);
            const xpNeeded = Math.max(0, theme.minXp - studyXp);

            return (
              <button
                key={theme.level}
                type="button"
                onClick={() => unlocked && openLevelGenerator(theme.level)}
                disabled={!unlocked}
                className={`group text-left rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all relative overflow-hidden ${
                  unlocked
                    ? 'bg-white dark:bg-[#161922] border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-lg cursor-pointer'
                    : 'bg-slate-50 dark:bg-[#101319] border-slate-200/70 dark:border-slate-800/70 opacity-75 cursor-not-allowed'
                }`}
              >
                {/* Top Metallic Accent Strip */}
                <div
                  className={`h-1.5 w-full rounded-full bg-gradient-to-r ${theme.gradientClass} ${
                    !unlocked ? 'opacity-40 grayscale' : ''
                  }`}
                />

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Level {theme.level}
                    </span>
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        <CheckCircle2 size={10} /> Unlocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-bold">
                        <Lock size={10} /> Locked
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                      {theme.editionName}
                    </h3>
                    <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      {theme.levelTitle}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Badge: {theme.badgeName} · {theme.minXp.toLocaleString()} XP
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                  {unlocked ? (
                    <>
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {user ? `${used}/${quotaPerLevel} used` : 'Login needed'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform">
                        <Sparkles size={11} />
                        {user && remaining === 0 ? 'Upgrade' : 'Generate'}
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                      Need {xpNeeded.toLocaleString()} more XP
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* MY GENERATED CERTIFICATES GALLERY */}
      <section className="rounded-3xl bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              My Generated Certificates ({myCertificates.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All certificates you issue are permanently stored and verifiable online via QR code or Certificate ID.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading your certificates...
          </div>
        ) : !user ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Sign in with Google to generate and save your official certificates across all devices.
            </p>
            <button
              type="button"
              onClick={() => void signIn()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
            >
              <LogIn size={14} /> Sign in with Google
            </button>
          </div>
        ) : myCertificates.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Award className="w-10 h-10 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              No certificates generated yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Tap your unlocked <strong>Level 1 Bronze Certificate</strong> (or any unlocked level card above) to generate your first official certificate now!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myCertificates.map((cert, idx) => {
              const theme = CERTIFICATE_LEVEL_THEMES[Math.max(0, Math.min(9, cert.levelNumber - 1))];
              return (
                <div
                  key={`${cert.certificateId}-${idx}`}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#101319] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-white bg-gradient-to-r ${theme.gradientClass}`}
                      >
                        Level {cert.levelNumber} · {cert.editionName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          cert.status === 'revoked'
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                            : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {cert.status === 'revoked' ? 'Revoked' : 'Valid'}
                      </span>
                    </div>

                    <div>
                      <h3
                        data-no-translate="true"
                        translate="no"
                        className="text-sm font-extrabold text-slate-900 dark:text-white notranslate"
                      >
                        {cert.studentName}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {cert.classRole} · {cert.district}, {cert.state}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {cert.certificateId}
                      </span>
                      <span>Issued: {cert.issueDateFormatted}</span>
                      <span>{cert.totalXp.toLocaleString()} XP</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => openExistingCertificate(cert)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                    >
                      <Eye size={12} /> Preview
                    </button>
                    <button
                      type="button"
                      disabled={busyCertId !== null}
                      onClick={() => void handleQuickDownload(cert, 'png')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {busyCertId === `${cert.certificateId}_png` ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Download size={12} />
                      )}
                      PNG
                    </button>
                    <button
                      type="button"
                      disabled={busyCertId !== null}
                      onClick={() => void handleQuickDownload(cert, 'pdf')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#161922] text-slate-800 dark:text-slate-200 text-xs font-semibold disabled:opacity-50"
                    >
                      {busyCertId === `${cert.certificateId}_pdf` ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <FileDown size={12} />
                      )}
                      PDF
                    </button>
                    <button
                      type="button"
                      disabled={busyCertId !== null}
                      onClick={() => void handleQuickDownload(cert, 'share')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold disabled:opacity-50"
                    >
                      <Share2 size={12} /> Share
                    </button>
                    <Link
                      to={buildCertificateVerificationPath(cert.certificateId, cert)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:underline ml-auto"
                    >
                      Verify <ExternalLink size={11} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Official Authority Footer */}
      <div className="rounded-2xl bg-slate-100/80 dark:bg-[#161922] border border-slate-200 dark:border-slate-800 px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
        <div>
          <strong className="text-slate-900 dark:text-white">{FOUNDER_OFFICIAL_NAME}</strong> —{' '}
          {FOUNDER_FULL_TITLE}
        </div>
        <span>Per-Level Quotas: Guest 0 · Free 1 · Plus 5 · Pro 10</span>
      </div>

      {/* Certificate Generation / Preview Modal */}
      {modalLevel !== null && (
        <CertificateModal
          open={modalLevel !== null}
          levelNumber={modalLevel}
          existingCertificate={modalCert}
          onClose={() => {
            setModalLevel(null);
            setModalCert(null);
          }}
          onCertificateGenerated={() => {
            void loadData();
          }}
        />
      )}
    </div>
  );
}
