import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FileDown,
  Loader2,
  LogIn,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { signIn } from '../firebase';
import { useAuth } from '../lib/AuthContext';
import { useMembership } from '../lib/MembershipContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import {
  APP_OFFICIAL_NAME,
  buildCertificateVerificationPath,
  buildCertificateVerificationUrl,
  CertificateRecord,
  CertificateSettings,
  DEFAULT_CERTIFICATE_SETTINGS,
  formatIssueDateLong,
  getCertificateQuotaForPlan,
  getCertificateTheme,
  isPrivatePreviewOrigin,
} from '../lib/certificateConfig';
import {
  downloadCertificatePdf,
  downloadCertificatePng,
  generateCertificateQrDataUrl,
  renderCertificateToDataUrl,
  shareCertificate,
} from '../lib/certificateRenderer';
import {
  fetchCertificateSettings,
  fetchSingleLevelQuota,
  generateAndSaveCertificate,
  LevelQuotaStatus,
} from '../lib/certificateService';
import {
  COMMON_CLASS_ROLES,
  getDistrictsForState,
  INDIA_STATES_AND_UTS,
} from '../data/indiaStatesDistricts';
import { SearchableComboBox } from './SearchableComboBox';

interface CertificateModalProps {
  open: boolean;
  levelNumber: number;
  existingCertificate?: CertificateRecord | null;
  onClose: () => void;
  onCertificateGenerated?: (cert: CertificateRecord) => void;
}

const PREFILL_STORAGE_KEY = 'niraj_cert_student_prefill_v1';

export const CertificateModal: React.FC<CertificateModalProps> = ({
  open,
  levelNumber,
  existingCertificate = null,
  onClose,
  onCertificateGenerated,
}) => {
  const { user } = useAuth();
  const { activePlan, activePlanConfig } = useMembership();
  const { studyXp } = useUsageLimits();

  const theme = useMemo(() => getCertificateTheme(levelNumber), [levelNumber]);
  const quotaLimit = getCertificateQuotaForPlan(activePlan);

  const [settings, setSettings] = useState<CertificateSettings>(DEFAULT_CERTIFICATE_SETTINGS);
  const [quota, setQuota] = useState<LevelQuotaStatus>({
    levelNumber,
    used: 0,
    limit: quotaLimit,
    remaining: quotaLimit,
    canGenerate: quotaLimit > 0,
  });
  const [loadingQuota, setLoadingQuota] = useState(true);

  // Student info form state
  const [studentName, setStudentName] = useState('');
  const [classRole, setClassRole] = useState('Class 10 Student');
  const [country, setCountry] = useState('India');
  const [stateName, setStateName] = useState('');
  const [districtName, setDistrictName] = useState('');

  // Generation & preview state
  const [issuedCert, setIssuedCert] = useState<CertificateRecord | null>(existingCertificate);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [standaloneQrUrl, setStandaloneQrUrl] = useState<string>('');
  const [renderingPreview, setRenderingPreview] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [downloadingType, setDownloadingType] = useState<'png' | 'pdf' | 'share' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [copiedQrLink, setCopiedQrLink] = useState(false);

  const stateOptions = useMemo(
    () =>
      INDIA_STATES_AND_UTS.map((s) => ({
        value: s.name,
        label: s.name,
        meta: s.type === 'Union Territory' ? 'UT' : s.code,
      })),
    []
  );

  const districtOptions = useMemo(() => {
    const list = getDistrictsForState(stateName);
    return list.map((d) => ({ value: d, label: d }));
  }, [stateName]);

  // Hydrate saved student preferences + settings + quota whenever modal opens
  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setToastMsg('');
    setIssuedCert(existingCertificate || null);

    // Prefill saved details for smoother repeat usage
    try {
      const saved = JSON.parse(localStorage.getItem(PREFILL_STORAGE_KEY) || '{}');
      setStudentName(
        existingCertificate?.studentName ||
          saved.studentName ||
          user?.displayName ||
          ''
      );
      setClassRole(existingCertificate?.classRole || saved.classRole || 'Class 10 Student');
      setCountry(existingCertificate?.country || saved.country || 'India');
      setStateName(existingCertificate?.state || saved.state || '');
      setDistrictName(existingCertificate?.district || saved.district || '');
    } catch {
      setStudentName(existingCertificate?.studentName || user?.displayName || '');
    }

    let cancelled = false;
    setLoadingQuota(true);

    Promise.all([
      fetchCertificateSettings(),
      user?.uid
        ? fetchSingleLevelQuota(user.uid, levelNumber, activePlan)
        : Promise.resolve<LevelQuotaStatus>({
            levelNumber,
            used: 0,
            limit: 0,
            remaining: 0,
            canGenerate: false,
          }),
    ])
      .then(([cfg, q]) => {
        if (cancelled) return;
        setSettings(cfg);
        setQuota(q);
      })
      .finally(() => {
        if (!cancelled) setLoadingQuota(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, levelNumber, existingCertificate, user?.uid, user?.displayName, activePlan]);

  // Render live crisp A4 preview whenever issuedCert or form values change
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setRenderingPreview(true);
      try {
        const target = issuedCert
          ? {
              certificateId: issuedCert.certificateId,
              studentName: issuedCert.studentName,
              classRole: issuedCert.classRole,
              levelNumber: issuedCert.levelNumber,
              levelTitle: issuedCert.levelTitle,
              badgeName: issuedCert.badgeName,
              totalXp: issuedCert.totalXp,
              country: issuedCert.country,
              state: issuedCert.state,
              district: issuedCert.district,
              issueDateFormatted: issuedCert.issueDateFormatted,
              settings,
            }
          : {
              certificateId: 'NSSAI000000000000',
              studentName: studentName.trim() || user?.displayName || 'Your Full Name',
              classRole: classRole.trim() || 'Student',
              levelNumber,
              levelTitle: theme.levelTitle,
              badgeName: theme.badgeName,
              totalXp: studyXp,
              country: country.trim() || 'India',
              state: stateName.trim() || 'State',
              district: districtName.trim() || 'District',
              issueDateFormatted: formatIssueDateLong(new Date()).formatted,
              settings,
            };

        const dataUrl = await renderCertificateToDataUrl(target);
        if (!cancelled) setPreviewDataUrl(dataUrl);
      } catch {
        // Ignore transient canvas render error
      } finally {
        if (!cancelled) setRenderingPreview(false);
      }
    }, issuedCert ? 30 : 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    open,
    issuedCert,
    studentName,
    classRole,
    country,
    stateName,
    districtName,
    levelNumber,
    theme,
    studyXp,
    settings,
    user?.displayName,
  ]);

  // Generate crisp standalone scannable QR image for issued certificates
  useEffect(() => {
    if (!open || !issuedCert) {
      setStandaloneQrUrl('');
      return;
    }
    let cancelled = false;
    generateCertificateQrDataUrl({
      certificateId: issuedCert.certificateId,
      studentName: issuedCert.studentName,
      classRole: issuedCert.classRole,
      levelNumber: issuedCert.levelNumber,
      levelTitle: issuedCert.levelTitle,
      badgeName: issuedCert.badgeName,
      totalXp: issuedCert.totalXp,
      country: issuedCert.country,
      state: issuedCert.state,
      district: issuedCert.district,
      issueDateFormatted: issuedCert.issueDateFormatted,
    })
      .then((url) => {
        if (!cancelled) setStandaloneQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setStandaloneQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, issuedCert]);

  if (!open) return null;

  const isGuest = !user;
  const isUnlocked = studyXp >= theme.minXp || Boolean(existingCertificate);
  const isQuotaExhausted = !isGuest && !issuedCert && !loadingQuota && !quota.canGenerate;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!user) return;

    if (studentName.trim().length < 2) {
      setErrorMsg('Please enter your Full Name (at least 2 characters).');
      return;
    }
    if (classRole.trim().length < 2) {
      setErrorMsg('Please enter your Class or Role.');
      return;
    }
    if (!stateName.trim()) {
      setErrorMsg('Please select or enter your State / Union Territory.');
      return;
    }
    if (!districtName.trim()) {
      setErrorMsg('Please select or enter your District.');
      return;
    }

    setGenerating(true);
    try {
      const { certificate, usage } = await generateAndSaveCertificate({
        user,
        activePlan,
        studyXp,
        levelNumber,
        studentName: studentName.trim(),
        classRole: classRole.trim(),
        country: country.trim() || 'India',
        state: stateName.trim(),
        district: districtName.trim(),
      });

      // Remember form fields for next time
      try {
        localStorage.setItem(
          PREFILL_STORAGE_KEY,
          JSON.stringify({
            studentName: certificate.studentName,
            classRole: certificate.classRole,
            country: certificate.country,
            state: certificate.state,
            district: certificate.district,
          })
        );
      } catch {}

      setIssuedCert(certificate);
      setQuota(usage);
      setToastMsg(`Official Certificate ${certificate.certificateId} generated & verified!`);
      onCertificateGenerated?.(certificate);
    } catch (err: any) {
      const msg = String(err?.message || 'Failed to generate certificate.');
      if (msg.startsWith('QUOTA_EXHAUSTED:')) {
        const [, uStr, lStr] = msg.split(':');
        setQuota({
          levelNumber,
          used: Number(uStr) || quota.limit,
          limit: Number(lStr) || quota.limit,
          remaining: 0,
          canGenerate: false,
        });
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setGenerating(false);
    }
  };

  const buildActiveRenderInput = () => {
    if (!issuedCert) return null;
    return {
      certificateId: issuedCert.certificateId,
      studentName: issuedCert.studentName,
      classRole: issuedCert.classRole,
      levelNumber: issuedCert.levelNumber,
      levelTitle: issuedCert.levelTitle,
      badgeName: issuedCert.badgeName,
      totalXp: issuedCert.totalXp,
      country: issuedCert.country,
      state: issuedCert.state,
      district: issuedCert.district,
      issueDateFormatted: issuedCert.issueDateFormatted,
      settings,
    };
  };

  const handleDownloadPng = async () => {
    const input = buildActiveRenderInput();
    if (!input) return;
    setDownloadingType('png');
    try {
      await downloadCertificatePng(input);
      setToastMsg('High-resolution PNG certificate downloaded!');
    } finally {
      setDownloadingType(null);
    }
  };

  const handleDownloadPdf = async () => {
    const input = buildActiveRenderInput();
    if (!input) return;
    setDownloadingType('pdf');
    try {
      await downloadCertificatePdf(input);
      setToastMsg('Print-ready A4 Landscape PDF downloaded!');
    } finally {
      setDownloadingType(null);
    }
  };

  const handleShare = async () => {
    const input = buildActiveRenderInput();
    if (!input) return;
    setDownloadingType('share');
    try {
      const res = await shareCertificate(input);
      setToastMsg(res.message);
    } finally {
      setDownloadingType(null);
    }
  };

  const handleCopyId = async () => {
    if (!issuedCert) return;
    try {
      await navigator.clipboard.writeText(issuedCert.certificateId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {}
  };

  const fullQrVerificationUrl = issuedCert
    ? buildCertificateVerificationUrl(issuedCert.certificateId, issuedCert)
    : '';

  const handleCopyQrLink = async () => {
    if (!fullQrVerificationUrl) return;
    try {
      await navigator.clipboard.writeText(fullQrVerificationUrl);
      setCopiedQrLink(true);
      window.setTimeout(() => setCopiedQrLink(false), 2200);
    } catch {}
  };

  const isPreviewEnv = isPrivatePreviewOrigin();

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-5xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-h-[94vh] overflow-y-auto">
        {/* Sticky Modal Header */}
        <div className="sticky top-0 z-20 bg-white/95 dark:bg-[#141720]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${theme.gradientClass} text-white flex items-center justify-center shrink-0 shadow-sm`}
            >
              <Award size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                  Level {levelNumber} — {theme.editionName}
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                  {theme.levelTitle}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {APP_OFFICIAL_NAME} · Official Dynamic Achievement Certificate
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {toastMsg && (
            <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <CheckCircle2 size={16} />
                {toastMsg}
              </span>
              <button type="button" onClick={() => setToastMsg('')} className="opacity-70 hover:opacity-100">
                <X size={14} />
              </button>
            </div>
          )}

          {/* LOCKED LEVEL GUARD */}
          {!isUnlocked ? (
            <div className="rounded-2xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
              <Award className="w-11 h-11 text-slate-400 mx-auto" />
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Level {levelNumber} ({theme.levelTitle}) is Locked
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                Earn <strong>{Math.max(0, theme.minXp - studyXp).toLocaleString()} more Study XP</strong> through Quizzes, Study Notes &amp; Daily Streaks to unlock Level {levelNumber} and generate your {theme.editionName}.
              </p>
            </div>
          ) : isGuest ? (
            /* GUEST GATE */
            <div className="rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50 dark:from-sky-950/30 dark:to-indigo-950/30 border border-sky-200 dark:border-sky-800 p-7 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-sky-600 text-white mx-auto flex items-center justify-center shadow-md">
                <LogIn size={26} />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Sign in with Google to Generate Official Certificates
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
                  Guest accounts cannot generate verifiable certificates (0/level). Sign in with Google for Free (₹0) to unlock <strong>1 Official Certificate per level</strong>, Plus for <strong>5/level</strong>, or Pro for <strong>10/level</strong>.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void signIn()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow"
                >
                  <LogIn size={16} />
                  Sign in with Google (Free ₹0)
                </button>
                <Link
                  to="/plans"
                  onClick={onClose}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-sm font-bold"
                >
                  <Crown size={15} className="text-amber-500" />
                  Compare Plans
                </Link>
              </div>
            </div>
          ) : isQuotaExhausted ? (
            /* QUOTA EXHAUSTED -> UPGRADE MEMBERSHIP MODAL VIEW */
            <div className="rounded-2xl bg-gradient-to-br from-amber-50 via-white to-violet-50 dark:from-amber-950/20 dark:via-[#141720] dark:to-violet-950/30 border border-amber-300/70 dark:border-amber-800/70 p-6 sm:p-8 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-violet-600 text-white mx-auto flex items-center justify-center shadow-lg">
                <Crown size={28} />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  Level {levelNumber} Certificate Limit Reached
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
                  You have used all <strong>{quota.limit}</strong> certificate generation(s) for Level {levelNumber} on your <strong>{activePlanConfig.name}</strong> plan. Upgrade your membership to generate more official certificates per level!
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto text-xs">
                <div className="rounded-xl bg-white dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-slate-500">Current Plan</div>
                  <div className="font-extrabold uppercase text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {activePlanConfig.name}
                  </div>
                </div>
                <div className="rounded-xl bg-white dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-slate-500">Generated</div>
                  <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {quota.used} / {quota.limit}
                  </div>
                </div>
                <div className="rounded-xl bg-white dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-slate-500">Remaining</div>
                  <div className="font-extrabold text-rose-600 dark:text-rose-400 mt-0.5">0 left</div>
                </div>
                <div className="rounded-xl bg-white dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-slate-500">Selected Level</div>
                  <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                    Level {levelNumber}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                  Free: 1 / level
                </span>
                <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold">
                  Plus: 5 / level
                </span>
                <span className="px-3 py-1 rounded-full bg-violet-100 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 font-bold">
                  Pro: 10 / level
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  to="/plans"
                  onClick={onClose}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 text-white text-sm font-bold shadow-md"
                >
                  <Crown size={16} />
                  Upgrade Membership Plan
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  Close
                </button>
              </div>
            </div>
          ) : issuedCert ? (
            /* GENERATED / ISSUED CERTIFICATE VIEW WITH DOWNLOAD PNG, PDF & SHARE */
            <div className="space-y-5">
              {/* Crisp A4 Landscape Certificate Preview */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0d1017] p-2 sm:p-4 flex items-center justify-center relative overflow-hidden">
                {previewDataUrl ? (
                  <img
                    src={previewDataUrl}
                    alt={`${issuedCert.studentName} Level ${issuedCert.levelNumber} Certificate`}
                    className="w-full h-auto rounded-xl shadow-xl border border-slate-200/80 dark:border-slate-700/80"
                  />
                ) : (
                  <div className="py-24 flex items-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Rendering official print-grade certificate...
                  </div>
                )}
              </div>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                      <ShieldCheck size={12} />
                      Official Verified ID
                    </span>
                    <span className="font-mono font-black text-sm text-slate-900 dark:text-white">
                      {issuedCert.certificateId}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyId}
                      className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold inline-flex items-center gap-1 hover:underline"
                    >
                      {copiedId ? <Check size={13} /> : <Copy size={13} />}
                      {copiedId ? 'Copied' : 'Copy ID'}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Issued on {issuedCert.issueDateFormatted} · Level {issuedCert.levelNumber} quota remaining:{' '}
                    <strong>{quota.remaining} / {quota.limit}</strong> ({activePlanConfig.name})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={downloadingType !== null}
                    onClick={handleDownloadPng}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:opacity-90 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {downloadingType === 'png' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Download size={14} />
                    )}
                    Download PNG
                  </button>

                  <button
                    type="button"
                    disabled={downloadingType !== null}
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {downloadingType === 'pdf' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <FileDown size={14} />
                    )}
                    Download PDF (A4)
                  </button>

                  <button
                    type="button"
                    disabled={downloadingType !== null}
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {downloadingType === 'share' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Share2 size={14} />
                    )}
                    Share
                  </button>

                  <Link
                    to={buildCertificateVerificationPath(issuedCert.certificateId, issuedCert)}
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ExternalLink size={13} />
                    Verify &amp; Download Page
                  </Link>

                  {quota.canGenerate && (
                    <button
                      type="button"
                      onClick={() => {
                        setIssuedCert(null);
                        setToastMsg('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
                    >
                      <RefreshCw size={13} />
                      Generate Another ({quota.remaining} left)
                    </button>
                  )}
                </div>
              </div>

              {/* Dedicated High-Contrast Scannable QR Verification Card */}
              <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-[#0f131d] p-4 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-32 h-32 rounded-2xl bg-white p-2 border border-slate-200 shadow-sm shrink-0 flex items-center justify-center">
                  {standaloneQrUrl ? (
                    <img
                      src={standaloneQrUrl}
                      alt={`QR Code for ${issuedCert.studentName}`}
                      className="w-full h-full object-contain [image-rendering:pixelated]"
                    />
                  ) : (
                    <QrCode className="w-10 h-10 text-slate-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-900 dark:text-white">
                      <QrCode size={14} className="text-indigo-600 dark:text-indigo-400" />
                      Scannable Official QR Code
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isPreviewEnv
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {isPreviewEnv ? 'Preview Mode' : 'Public Online Ready'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Scanning this QR opens the online verification page showing{' '}
                    <strong data-no-translate="true" translate="no" className="notranslate">
                      {issuedCert.studentName}
                    </strong>&apos;s exact certificate details, preview, and HD PNG / A4 PDF download options.
                  </p>

                  {isPreviewEnv && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300/90 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-lg px-2.5 py-1.5">
                      You are currently on a private preview URL. Publish / Share the app so Google Lens &amp; external cameras open this QR publicly without login.
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={handleCopyQrLink}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#161a24] border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {copiedQrLink ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      {copiedQrLink ? 'QR Link Copied!' : 'Copy QR Link'}
                    </button>
                    <Link
                      to={buildCertificateVerificationPath(issuedCert.certificateId, issuedCert)}
                      onClick={onClose}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                    >
                      <ExternalLink size={13} />
                      Open Online QR Page
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* STUDENT DETAILS FORM + LIVE PREVIEW BEFORE ISSUANCE */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Student Information Form */}
              <form onSubmit={handleGenerate} className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70 p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-indigo-900 dark:text-indigo-200">
                      Level {levelNumber} Quota ({activePlanConfig.name})
                    </div>
                    <div className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
                      Check details carefully before issuing your unique Certificate ID.
                    </div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-[#101319] border border-indigo-200 dark:border-indigo-700 font-black text-indigo-700 dark:text-indigo-300">
                    {loadingQuota ? '...' : `${quota.remaining}/${quota.limit} left`}
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Student Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g., Rahul Sharma / राहुल शर्मा"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Class / Role <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={64}
                    list="niraj-cert-class-roles"
                    value={classRole}
                    onChange={(e) => setClassRole(e.target.value)}
                    placeholder="e.g., Class 12 Student / UPSC Aspirant"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <datalist id="niraj-cert-class-roles">
                    {COMMON_CLASS_ROLES.map((r) => (
                      <option key={r} value={r} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Country
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="India"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm text-slate-900 dark:text-white"
                  />
                </div>

                <SearchableComboBox
                  label="State / Union Territory"
                  required
                  value={stateName}
                  onChange={(val) => {
                    setStateName(val);
                    // Clear district if switching to a different Indian state whose districts don't contain it
                    const nextDistricts = getDistrictsForState(val);
                    if (
                      nextDistricts.length > 0 &&
                      districtName &&
                      !nextDistricts.some((d) => d.toLowerCase() === districtName.toLowerCase())
                    ) {
                      setDistrictName('');
                    }
                  }}
                  options={stateOptions}
                  placeholder="Search all 28 States & 8 UTs..."
                  allowCustom={country.trim().toLowerCase() !== 'india'}
                  customHint="Use custom state/region"
                />

                <SearchableComboBox
                  label="District"
                  required
                  value={districtName}
                  onChange={setDistrictName}
                  options={districtOptions}
                  disabled={!stateName.trim()}
                  placeholder={
                    stateName.trim()
                      ? `Search districts of ${stateName}...`
                      : 'Select State / UT first'
                  }
                  allowCustom
                  customHint="Enter district manually"
                  emptyText="District not listed? Type your district name above."
                />

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={generating || loadingQuota}
                  className={`w-full py-3 px-4 rounded-xl bg-gradient-to-r ${theme.gradientClass} hover:opacity-95 text-white font-extrabold text-sm shadow-md disabled:opacity-50 flex items-center justify-center gap-2 transition`}
                >
                  {generating ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Generating Verified Certificate...
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      Generate Official Certificate
                    </>
                  )}
                </button>
              </form>

              {/* Right: Live Preview Panel */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Live Certificate Preview (A4 Landscape)
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {renderingPreview ? 'Updating preview...' : 'Unique ID & QR issued on Generate'}
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0d1017] p-2.5 sm:p-3 relative overflow-hidden">
                  {previewDataUrl ? (
                    <div className="relative">
                      <img
                        src={previewDataUrl}
                        alt="Live certificate preview"
                        className="w-full h-auto rounded-xl shadow-lg"
                      />
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[10px] font-bold uppercase tracking-wider backdrop-blur-xs">
                        Live Preview
                      </span>
                    </div>
                  ) : (
                    <div className="aspect-[1.414/1] flex items-center justify-center text-xs text-slate-400 gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Preparing Level {levelNumber} {theme.editionName}...
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Your official certificate includes a unique <strong>NSSAI</strong> verification ID, scannable verification QR code, Founder signature, and print-ready A4 PDF &amp; high-resolution PNG downloads.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
