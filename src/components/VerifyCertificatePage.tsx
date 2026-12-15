import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileDown,
  Loader2,
  MapPin,
  QrCode,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  APP_OFFICIAL_NAME,
  buildCertificateVerificationPath,
  CertificateRecord,
  CertificateSettings,
  decodeCertificateQrData,
  DEFAULT_CERTIFICATE_SETTINGS,
  extractCertificateTargetFromInput,
  FOUNDER_FULL_TITLE,
  FOUNDER_OFFICIAL_NAME,
  getCertificateTheme,
  OFFICIAL_APP_ICON_URL,
} from '../lib/certificateConfig';
import {
  CertificateRenderInput,
  downloadCertificatePdf,
  downloadCertificatePng,
  renderCertificateToDataUrl,
  shareCertificate,
} from '../lib/certificateRenderer';
import { fetchCertificateSettings, verifyCertificateById } from '../lib/certificateService';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { CertificateModal } from './CertificateModal';

export default function VerifyCertificatePage() {
  const { certificateId: routeCertId } = useParams<{ certificateId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currentBadge, studyXp } = useUsageLimits();

  const qrDataParam = searchParams.get('q') || searchParams.get('d');
  const qrDecodedCertificate = useMemo(
    () =>
      decodeCertificateQrData(
        qrDataParam,
        routeCertId ? decodeURIComponent(routeCertId) : undefined
      ),
    [qrDataParam, routeCertId]
  );

  const [inputId, setInputId] = useState(routeCertId ? decodeURIComponent(routeCertId) : '');
  const [loading, setLoading] = useState(false);
  const [resultState, setResultState] = useState<'idle' | 'valid' | 'revoked' | 'not_found'>('idle');
  const [verificationSource, setVerificationSource] = useState<'registry' | 'qr' | null>(null);
  const [certificate, setCertificate] = useState<CertificateRecord | null>(null);
  const [showGetCertModal, setShowGetCertModal] = useState(false);

  // Live Certificate Preview & Download state on QR Scan Page
  const [certSettings, setCertSettings] = useState<CertificateSettings>(DEFAULT_CERTIFICATE_SETTINGS);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [renderingPreview, setRenderingPreview] = useState(false);
  const [downloadingType, setDownloadingType] = useState<'png' | 'pdf' | 'share' | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [actionToast, setActionToast] = useState('');

  // Load official Founder Signature & Branding Settings once
  useEffect(() => {
    let cancelled = false;
    fetchCertificateSettings()
      .then((cfg) => {
        if (!cancelled) setCertSettings(cfg);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Verify against Firestore registry AND support instant detail decoding from scanned QR payload (?d=...)
  useEffect(() => {
    let cancelled = false;
    const decodedRouteId = routeCertId ? decodeURIComponent(routeCertId).trim().toUpperCase() : '';
    const effectiveId = decodedRouteId || qrDecodedCertificate?.certificateId || '';

    if (!effectiveId) {
      setResultState('idle');
      setCertificate(null);
      setVerificationSource(null);
      setPreviewDataUrl('');
      return;
    }

    setInputId(effectiveId);

    // Show decoded QR details immediately if available while confirming live status in registry
    if (qrDecodedCertificate) {
      setCertificate(qrDecodedCertificate);
      setResultState('valid');
      setVerificationSource('qr');
      setLoading(false);
    } else {
      setLoading(true);
    }

    verifyCertificateById(effectiveId)
      .then((res) => {
        if (cancelled) return;
        if (res.state === 'revoked' && res.certificate) {
          setResultState('revoked');
          setCertificate(res.certificate);
          setVerificationSource('registry');
        } else if (res.state === 'valid' && res.certificate) {
          setResultState('valid');
          setCertificate(res.certificate);
          setVerificationSource('registry');
        } else if (qrDecodedCertificate) {
          // Offline / preview / cross-environment QR scan: keep QR-verified details cleanly displayed
          setResultState('valid');
          setCertificate(qrDecodedCertificate);
          setVerificationSource('qr');
        } else {
          setResultState('not_found');
          setCertificate(null);
          setVerificationSource(null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        if (qrDecodedCertificate) {
          setResultState('valid');
          setCertificate(qrDecodedCertificate);
          setVerificationSource('qr');
        } else {
          setResultState('not_found');
          setCertificate(null);
          setVerificationSource(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [routeCertId, qrDecodedCertificate]);

  const renderInput: CertificateRenderInput | null = useMemo(() => {
    if (!certificate || resultState !== 'valid') return null;
    return {
      certificateId: certificate.certificateId,
      studentName: certificate.studentName,
      classRole: certificate.classRole,
      levelNumber: certificate.levelNumber,
      levelTitle: certificate.levelTitle,
      badgeName: certificate.badgeName,
      totalXp: certificate.totalXp,
      country: certificate.country || 'India',
      state: certificate.state || '',
      district: certificate.district || '',
      issueDateFormatted: certificate.issueDateFormatted,
      settings: certSettings,
    };
  }, [certificate, resultState, certSettings]);

  // Render crisp A4 Certificate Preview carrying the exact same details and exact same QR code
  useEffect(() => {
    if (!renderInput) {
      setPreviewDataUrl('');
      return;
    }
    let cancelled = false;
    setRenderingPreview(true);
    renderCertificateToDataUrl(renderInput)
      .then((url) => {
        if (!cancelled) setPreviewDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewDataUrl('');
      })
      .finally(() => {
        if (!cancelled) setRenderingPreview(false);
      });

    return () => {
      cancelled = true;
    };
  }, [renderInput]);

  // Update browser tab title dynamically to match the scanned certificate holder
  useEffect(() => {
    if (certificate && resultState === 'valid') {
      document.title = `${certificate.studentName} — Verified Certificate (${certificate.certificateId}) | ${APP_OFFICIAL_NAME}`;
    } else {
      document.title = `Verify Official Certificate | ${APP_OFFICIAL_NAME}`;
    }
  }, [certificate, resultState]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { certificateId: parsedId, encodedData, paramKey } = extractCertificateTargetFromInput(inputId);
    if (!parsedId) return;
    if (encodedData) {
      navigate(`/v/${encodeURIComponent(parsedId)}?${paramKey}=${encodeURIComponent(encodedData)}`);
    } else {
      navigate(`/v/${encodeURIComponent(parsedId)}`);
    }
  };

  const handleDownloadPng = async () => {
    if (!renderInput) return;
    setDownloadingType('png');
    setActionToast('');
    try {
      await downloadCertificatePng(renderInput);
      setActionToast('Certificate PNG downloaded with the exact verified details & QR code!');
    } finally {
      setDownloadingType(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!renderInput) return;
    setDownloadingType('pdf');
    setActionToast('');
    try {
      await downloadCertificatePdf(renderInput);
      setActionToast('Certificate A4 PDF downloaded with the exact verified details & QR code!');
    } finally {
      setDownloadingType(null);
    }
  };

  const handleShare = async () => {
    if (!renderInput) return;
    setDownloadingType('share');
    setActionToast('');
    try {
      const res = await shareCertificate(renderInput);
      setActionToast(res.message);
    } finally {
      setDownloadingType(null);
    }
  };

  const handleCopyId = async () => {
    if (!certificate) return;
    try {
      await navigator.clipboard.writeText(certificate.certificateId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const theme = certificate ? getCertificateTheme(certificate.levelNumber) : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Public Official Verification Top Bar */}
      <header className="bg-white/90 dark:bg-[#141720]/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src={OFFICIAL_APP_ICON_URL}
              alt={APP_OFFICIAL_NAME}
              className="w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 object-cover"
            />
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                {APP_OFFICIAL_NAME}
              </div>
              <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                Official QR Certificate Details &amp; Download Portal
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowGetCertModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs font-black shadow-sm transition cursor-pointer"
            >
              <Award size={14} />
              <span>Get Certificate</span>
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1a1e29] text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <ArrowLeft size={14} />
              <span className="hidden sm:inline">Open App</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        {/* Valid / Revoked Scanned Result Card — Shown FIRST when opened via QR scan! */}
        {!loading && certificate && theme && (resultState === 'valid' || resultState === 'revoked') && (
          <section
            className={`rounded-3xl border-2 overflow-hidden shadow-lg bg-white dark:bg-[#141720] ${
              resultState === 'valid'
                ? 'border-emerald-400/70 dark:border-emerald-700'
                : 'border-rose-400/70 dark:border-rose-700'
            }`}
          >
            {/* Status Banner */}
            <div
              className={`px-6 py-5 flex flex-wrap items-center justify-between gap-4 ${
                resultState === 'valid'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-rose-600 text-white'
              }`}
            >
              <div className="flex items-center gap-3">
                {resultState === 'valid' ? (
                  <CheckCircle2 className="w-8 h-8 shrink-0" />
                ) : (
                  <XCircle className="w-8 h-8 shrink-0" />
                )}
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider opacity-90 flex items-center gap-1.5">
                    <QrCode size={13} />
                    {verificationSource === 'registry'
                      ? 'Official Registry Verified'
                      : 'QR Certificate Details Verified'}
                  </div>
                  <h2 className="text-lg sm:text-xl font-black">
                    {resultState === 'valid'
                      ? 'VALID OFFICIAL CERTIFICATE'
                      : 'CERTIFICATE REVOKED'}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyId}
                className="px-3.5 py-1.5 rounded-xl bg-black/20 hover:bg-black/30 font-mono text-xs sm:text-sm font-black inline-flex items-center gap-1.5 transition cursor-pointer"
                title="Copy Certificate ID"
              >
                <span>{certificate.certificateId}</span>
                {copiedId ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>

            {resultState === 'revoked' && (
              <div className="px-6 py-3 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
                <ShieldAlert size={15} />
                <span>
                  This certificate was revoked by the administrator
                  {certificate.revokedReason ? `: ${certificate.revokedReason}` : '.'}
                </span>
              </div>
            )}

            {/* Official Credential Details */}
            <div className="p-6 sm:p-7 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Awarded To
                  </p>
                  <h3
                    data-no-translate="true"
                    translate="no"
                    className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-0.5 notranslate"
                  >
                    {certificate.studentName}
                  </h3>
                  <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 mt-1">
                    {certificate.classRole}
                  </p>
                </div>

                <div
                  className={`px-4 py-2.5 rounded-2xl bg-gradient-to-r ${theme.gradientClass} text-white text-right shadow-sm`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider opacity-90">
                    Level {certificate.levelNumber} Edition
                  </div>
                  <div className="text-sm font-black">{certificate.editionName}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                <div className="rounded-2xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Level &amp; Title</div>
                  <div className="font-extrabold text-slate-900 dark:text-white mt-1">
                    Level {certificate.levelNumber} — {certificate.levelTitle}
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Badge Earned</div>
                  <div className="font-extrabold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
                    <Award size={15} className="text-amber-500" />
                    {certificate.badgeName}
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Total XP Earned</div>
                  <div className="font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                    {certificate.totalXp.toLocaleString()} Study XP
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Location</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
                    <MapPin size={14} className="text-indigo-500 shrink-0" />
                    {[certificate.district, certificate.state, certificate.country]
                      .filter(Boolean)
                      .join(', ') || 'India'}
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Issue Date</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-1">
                    {certificate.issueDateFormatted}
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Issued By</div>
                  <div className="font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
                    {certificate.appName || APP_OFFICIAL_NAME}
                  </div>
                </div>
              </div>

              {/* Official Certificate Preview & Direct Download Section (Exact Same Details + Exact Same QR) */}
              {resultState === 'valid' && (
                <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-[#0f131d] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <Download size={16} className="text-indigo-600 dark:text-indigo-400" />
                        Download This Official Certificate
                      </h4>
                      <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Re-download anytime directly from this QR page with the exact same verified details &amp; matching QR code.
                      </p>
                    </div>
                  </div>

                  {/* Live A4 Certificate Preview */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b0e14] p-2 sm:p-3 overflow-hidden shadow-inner">
                    {previewDataUrl ? (
                      <img
                        src={previewDataUrl}
                        alt={`Official Certificate for ${certificate.studentName}`}
                        className="w-full h-auto rounded-xl shadow-md"
                      />
                    ) : (
                      <div className="aspect-[1.414/1] flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                        {renderingPreview
                          ? 'Generating official certificate with matching QR code...'
                          : 'Preparing certificate preview...'}
                      </div>
                    )}
                  </div>

                  {actionToast && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 size={15} className="shrink-0" />
                      <span>{actionToast}</span>
                    </div>
                  )}

                  {/* Download PNG / PDF / Share Actions */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={downloadingType !== null || !renderInput}
                      onClick={handleDownloadPng}
                      className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:opacity-90 text-white text-xs sm:text-sm font-black shadow-sm disabled:opacity-50 inline-flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      {downloadingType === 'png' ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Download size={15} />
                      )}
                      Download PNG (HD)
                    </button>

                    <button
                      type="button"
                      disabled={downloadingType !== null || !renderInput}
                      onClick={handleDownloadPdf}
                      className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-black shadow-sm disabled:opacity-50 inline-flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      {downloadingType === 'pdf' ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <FileDown size={15} />
                      )}
                      Download PDF (A4)
                    </button>

                    <button
                      type="button"
                      disabled={downloadingType !== null || !renderInput}
                      onClick={handleShare}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-50 inline-flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      {downloadingType === 'share' ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Share2 size={15} />
                      )}
                      Share
                    </button>

                    <Link
                      to={buildCertificateVerificationPath(certificate.certificateId, certificate)}
                      className="hidden"
                      aria-hidden="true"
                    >
                      Permalink
                    </Link>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Authorized by <strong className="text-slate-800 dark:text-slate-200">{FOUNDER_OFFICIAL_NAME}</strong> ({FOUNDER_FULL_TITLE})
                </span>
                <span>Privacy Protected · Only official credential data is shown</span>
              </div>
            </div>
          </section>
        )}

        {/* Loading State */}
        {loading && (
          <div className="rounded-3xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Verifying certificate record against {APP_OFFICIAL_NAME} registry...
            </p>
          </div>
        )}

        {/* Not Found State */}
        {!loading && resultState === 'not_found' && (
          <div className="rounded-3xl bg-amber-50 dark:bg-amber-950/25 border-2 border-amber-300 dark:border-amber-800 p-7 sm:p-8 text-center space-y-3">
            <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
            <h2 className="text-lg sm:text-xl font-extrabold text-amber-900 dark:text-amber-200">
              Certificate Not Found
            </h2>
            <p className="text-xs sm:text-sm text-amber-800/90 dark:text-amber-300/90 max-w-md mx-auto">
              No official certificate matches ID <strong className="font-mono">{inputId}</strong>. Please scan the certificate QR code or double-check the Certificate ID printed on the document.
            </p>
          </div>
        )}

        {/* Get Certificate Quick Action Banner (Directly Above Verify Certificate Search) */}
        <section className="rounded-3xl bg-gradient-to-br from-amber-50 via-white to-indigo-50/70 dark:from-[#1b1812] dark:via-[#141720] dark:to-[#131829] border border-amber-300/80 dark:border-amber-700/50 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shrink-0">
              <Award size={24} />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                <Sparkles size={12} />
                Official QR-Verified Credential · Level {currentBadge.level} ({studyXp.toLocaleString()} XP)
              </div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5">
                Get Your {APP_OFFICIAL_NAME} Certificate
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Generate &amp; download your official Level {currentBadge.level} ({currentBadge.title}) Certificate in HD PNG/PDF with live detail-embedded QR verification.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowGetCertModal(true)}
              className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs sm:text-sm font-black shadow-md inline-flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
            >
              <Download size={16} />
              Get Certificate
            </button>
            <Link
              to="/certificates"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#1a1e29] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
            >
              <Award size={14} />
              All Levels
            </Link>
          </div>
        </section>

        {/* Search Box */}
        <section className="rounded-3xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-sm space-y-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <ShieldCheck size={15} />
              Public Credential Verification (No Login Required)
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              Verify {APP_OFFICIAL_NAME} Certificate
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Enter the unique Certificate ID (e.g., <span className="font-mono font-bold">NSSAI261212489102</span>), paste a scanned QR link, or scan the certificate QR code to view details &amp; download the certificate.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={inputId}
                onChange={(e) => setInputId(e.target.value)}
                placeholder="Enter Certificate ID or paste QR link..."
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1017] text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !inputId.trim()}
              className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
              Verify Now
            </button>
          </form>
        </section>
      </main>

      {/* Direct Get Certificate Modal */}
      {showGetCertModal && (
        <CertificateModal
          open={showGetCertModal}
          levelNumber={currentBadge.level}
          onClose={() => setShowGetCertModal(false)}
        />
      )}
    </div>
  );
}
