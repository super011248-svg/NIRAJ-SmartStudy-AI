import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Ban,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  APP_OFFICIAL_NAME,
  CERTIFICATE_LEVEL_THEMES,
  CertificateRecord,
  CertificateSettings,
  DEFAULT_CERTIFICATE_SETTINGS,
  DEFAULT_FOUNDER_SIGNATURE_IMG,
} from '../lib/certificateConfig';
import { downloadCertificatePng } from '../lib/certificateRenderer';
import {
  deleteCertificateAdmin,
  fetchAllCertificatesAdmin,
  fetchCertificateSettings,
  saveCertificateSettingsAdmin,
  setCertificateStatusAdmin,
  uploadFounderSignatureAdmin,
} from '../lib/certificateService';
import { fileToValidatedDataUrl } from '../lib/manualPaymentService';

interface AdminCertificatesPanelProps {
  isFirestoreAdmin: boolean;
  adminEmail: string;
}

export const AdminCertificatesPanel: React.FC<AdminCertificatesPanelProps> = ({
  isFirestoreAdmin,
}) => {
  const [subTab, setSubTab] = useState<'list' | 'settings'>('list');
  const [loading, setLoading] = useState(true);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [settings, setSettings] = useState<CertificateSettings>(DEFAULT_CERTIFICATE_SETTINGS);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'valid' | 'revoked'>('all');

  // Action busy state
  const [busyId, setBusyId] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<CertificateRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  // Settings / signature upload
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingSig, setUploadingSig] = useState(false);
  const sigInputRef = useRef<HTMLInputElement | null>(null);

  const flashNotice = useCallback((type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  const loadAll = useCallback(async () => {
    if (!isFirestoreAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [list, cfg] = await Promise.all([
        fetchAllCertificatesAdmin(),
        fetchCertificateSettings(),
      ]);
      setCertificates(list);
      setSettings(cfg);
    } catch (err: any) {
      flashNotice('err', err?.message || 'Failed to load certificates.');
    } finally {
      setLoading(false);
    }
  }, [isFirestoreAdmin, flashNotice]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const uniqueStates = useMemo(() => {
    const s = new Set<string>();
    certificates.forEach((c) => {
      if (c.state) s.add(c.state);
    });
    return Array.from(s).sort();
  }, [certificates]);

  const uniqueDistricts = useMemo(() => {
    const d = new Set<string>();
    certificates.forEach((c) => {
      if (stateFilter === 'all' || c.state === stateFilter) {
        if (c.district) d.add(c.district);
      }
    });
    return Array.from(d).sort();
  }, [certificates, stateFilter]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return certificates.filter((c) => {
      if (levelFilter !== 'all' && String(c.levelNumber) !== levelFilter) return false;
      if (stateFilter !== 'all' && c.state !== stateFilter) return false;
      if (districtFilter !== 'all' && c.district !== districtFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.studentName.toLowerCase().includes(q) ||
        c.certificateId.toLowerCase().includes(q) ||
        c.classRole.toLowerCase().includes(q) ||
        c.district.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q)
      );
    });
  }, [certificates, searchQuery, levelFilter, stateFilter, districtFilter, statusFilter]);

  const stats = useMemo(() => {
    const valid = certificates.filter((c) => c.status === 'valid').length;
    const revoked = certificates.filter((c) => c.status === 'revoked').length;
    const statesCovered = new Set(certificates.map((c) => c.state).filter(Boolean)).size;
    return { total: certificates.length, valid, revoked, statesCovered };
  }, [certificates]);

  const handleToggleStatus = async (cert: CertificateRecord, nextStatus: 'valid' | 'revoked', reason?: string) => {
    setBusyId(cert.certificateId);
    try {
      await setCertificateStatusAdmin(cert.certificateId, nextStatus, reason);
      flashNotice(
        'ok',
        nextStatus === 'revoked'
          ? `Certificate ${cert.certificateId} revoked.`
          : `Certificate ${cert.certificateId} verified & reinstated.`
      );
      setRevokeTarget(null);
      setRevokeReason('');
      await loadAll();
    } catch (err: any) {
      flashNotice('err', err?.message || 'Could not update certificate status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (cert: CertificateRecord) => {
    setBusyId(cert.certificateId);
    try {
      await deleteCertificateAdmin(cert.certificateId);
      flashNotice('ok', `Certificate ${cert.certificateId} deleted permanently.`);
      await loadAll();
    } catch (err: any) {
      flashNotice('err', err?.message || 'Could not delete certificate.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadAdminPng = async (cert: CertificateRecord) => {
    setBusyId(`dl_${cert.certificateId}`);
    try {
      await downloadCertificatePng({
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
    } finally {
      setBusyId(null);
    }
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!auth.currentUser) {
      flashNotice('err', 'Please sign in with your verified Google Admin account to save the signature permanently.');
      if (sigInputRef.current) sigInputRef.current.value = '';
      return;
    }
    const allowedSigTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
    if (!allowedSigTypes.has(file.type.toLowerCase())) {
      flashNotice('err', 'Only PNG, JPG, JPEG, or WebP signature images are accepted.');
      if (sigInputRef.current) sigInputRef.current.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      flashNotice('err', 'Signature image size must be 2 MB or less.');
      if (sigInputRef.current) sigInputRef.current.value = '';
      return;
    }
    setUploadingSig(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === 'string'
            ? resolve(reader.result)
            : reject(new Error('Failed to read signature file.'));
        reader.onerror = () => reject(new Error('Failed to read signature file.'));
        reader.readAsDataURL(file);
      });
      const url = await uploadFounderSignatureAdmin(auth.currentUser, dataUrl);
      setSettings((prev) => ({ ...prev, founderSignatureImg: url }));
      flashNotice('ok', 'Founder signature permanently saved across all devices, restarts & certificates!');
    } catch (err: any) {
      flashNotice('err', err?.message || 'Signature upload failed.');
    } finally {
      setUploadingSig(false);
      if (sigInputRef.current) sigInputRef.current.value = '';
    }
  };

  const handleResetSignature = async () => {
    setSavingSettings(true);
    try {
      await saveCertificateSettingsAdmin({ founderSignatureImg: DEFAULT_FOUNDER_SIGNATURE_IMG });
      setSettings((prev) => ({ ...prev, founderSignatureImg: DEFAULT_FOUNDER_SIGNATURE_IMG }));
      flashNotice('ok', 'Restored default official handwritten signature.');
    } catch (err: any) {
      flashNotice('err', err?.message || 'Failed to reset signature.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveCertificateSettingsAdmin(settings);
      flashNotice('ok', 'Certificate template settings saved live!');
    } catch (err: any) {
      flashNotice('err', err?.message || 'Failed to save certificate settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!isFirestoreAdmin) {
    return (
      <div className="bg-white dark:bg-[#161922] border border-amber-200 dark:border-amber-800/70 rounded-2xl p-8 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Admin Google Sign-In Required for Certificate Management
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
          Connect your verified Admin Google account above to inspect issued certificates, revoke/verify credentials, and update the official Founder signature.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Total Certificates</p>
          <p className="mt-1.5 text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-white dark:bg-[#161922] border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Valid Official</p>
          <p className="mt-1.5 text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            {stats.valid}
          </p>
        </div>
        <div className="bg-white dark:bg-[#161922] border border-rose-200 dark:border-rose-900/60 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">Revoked</p>
          <p className="mt-1.5 text-2xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
            {stats.revoked}
          </p>
        </div>
        <div className="bg-white dark:bg-[#161922] border border-indigo-200 dark:border-indigo-900/60 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">States Reached</p>
          <p className="mt-1.5 text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
            {stats.statesCovered}
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('list')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              subTab === 'list'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Award size={14} />
            Issued Certificates ({certificates.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('settings')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              subTab === 'settings'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Settings2 size={14} />
            Founder Signature &amp; Template
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161922] text-xs font-semibold"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Sync Registry
        </button>
      </div>

      {/* SUB-TAB 1: ISSUED CERTIFICATES REGISTRY */}
      {subTab === 'list' && (
        <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student name, Certificate ID, class..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
              />
            </div>

            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
            >
              <option value="all">All Levels (1–10)</option>
              {CERTIFICATE_LEVEL_THEMES.map((t) => (
                <option key={t.level} value={String(t.level)}>
                  Level {t.level} ({t.editionName})
                </option>
              ))}
            </select>

            <select
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setDistrictFilter('all');
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
            >
              <option value="all">All States</option>
              {uniqueStates.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="flex-1 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
              >
                <option value="all">All Districts</option>
                {uniqueDistricts.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'valid' | 'revoked')}
                className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-semibold"
              >
                <option value="all">All</option>
                <option value="valid">Valid</option>
                <option value="revoked">Revoked</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading issued certificates...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500">
              No certificates match the current filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((cert, idx) => (
                <div
                  key={`${cert.certificateId || 'cert'}-${idx}`}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-xs text-indigo-600 dark:text-indigo-400">
                        {cert.certificateId}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-900 dark:bg-slate-700 text-white text-[10px] font-bold">
                        Level {cert.levelNumber} · {cert.editionName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          cert.status === 'valid'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {cert.status}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 uppercase">
                        Plan: {cert.membershipPlan}
                      </span>
                    </div>

                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      <span data-no-translate="true" translate="no" className="notranslate">
                        {cert.studentName}
                      </span>{' '}
                      <span className="text-xs font-normal text-slate-500">({cert.classRole})</span>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>{cert.district}, {cert.state}, {cert.country}</span>
                      <span>Issued: {cert.issueDateFormatted}</span>
                      <span>{cert.totalXp.toLocaleString()} XP</span>
                    </div>
                    {cert.revokedReason && cert.status === 'revoked' && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 italic">
                        Revoke reason: {cert.revokedReason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      to={`/verify-certificate/${encodeURIComponent(cert.certificateId)}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ExternalLink size={12} /> Verify
                    </Link>

                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleDownloadAdminPng(cert)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {busyId === `dl_${cert.certificateId}` ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Download size={12} />
                      )}
                      PNG
                    </button>

                    {cert.status === 'valid' ? (
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => {
                          setRevokeTarget(cert);
                          setRevokeReason('');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-50"
                      >
                        <Ban size={12} /> Revoke
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => void handleToggleStatus(cert, 'valid')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                      >
                        <ShieldCheck size={12} /> Reinstate
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleDelete(cert)}
                      className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Delete certificate permanently"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: FOUNDER SIGNATURE & CERTIFICATE TEMPLATE SETTINGS */}
      {subTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Official Founder Signature &amp; Certificate Template ({APP_OFFICIAL_NAME})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload or replace the handwritten founder signature image (auto-cleaned to transparent ink on all 10 light &amp; dark certificate editions).
            </p>
          </div>

          {/* Signature Preview & Upload */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#101319] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-36 h-20 rounded-xl bg-white border border-slate-200 p-2 flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src={settings.founderSignatureImg || DEFAULT_FOUNDER_SIGNATURE_IMG}
                  alt="Official Founder Signature"
                  onError={(ev) => {
                    const img = ev.currentTarget;
                    if (!img.src.endsWith(DEFAULT_FOUNDER_SIGNATURE_IMG)) {
                      img.src = DEFAULT_FOUNDER_SIGNATURE_IMG;
                    }
                  }}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Active Official Signature Image
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md">
                  Upload any clear PNG/JPG/WebP photo of your signature on plain paper (max 2 MB). It is saved permanently in cloud &amp; server storage so you never need to re-upload it.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={sigInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                onChange={handleSignatureUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingSig}
                onClick={() => sigInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {uploadingSig ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                {uploadingSig ? 'Uploading...' : 'Upload New Signature'}
              </button>
              <button
                type="button"
                disabled={savingSettings}
                onClick={() => void handleResetSignature()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw size={13} />
                Reset Default
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Founder Name
              </label>
              <input
                type="text"
                value={settings.founderName}
                onChange={(e) => setSettings((p) => ({ ...p, founderName: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm font-semibold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Founder Role
              </label>
              <input
                type="text"
                value={settings.founderRole}
                onChange={(e) => setSettings((p) => ({ ...p, founderRole: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Congratulations Ribbon Heading
              </label>
              <input
                type="text"
                value={settings.congratulationsLine}
                onChange={(e) => setSettings((p) => ({ ...p, congratulationsLine: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Closing Appreciation Motto
            </label>
            <textarea
              rows={2}
              value={settings.closingMotto}
              onChange={(e) => setSettings((p) => ({ ...p, closingMotto: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs sm:text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold disabled:opacity-50"
            >
              {savingSettings ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Certificate Template
            </button>
          </div>
        </form>
      )}

      {/* Revoke Reason Modal */}
      {revokeTarget && (
        <div className="fixed inset-0 z-[96] flex items-center justify-center p-4">
          <div onClick={() => setRevokeTarget(null)} className="fixed inset-0 bg-black/70" />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Revoke Certificate {revokeTarget.certificateId}?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Anyone scanning this certificate&apos;s QR code will immediately see <strong>REVOKED</strong>.
            </p>
            <textarea
              rows={2}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Reason for revoking (e.g., Incorrect student details / duplicate issue)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() =>
                  void handleToggleStatus(
                    revokeTarget,
                    'revoked',
                    revokeReason.trim() || 'Revoked by administrator'
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                <CheckCircle2 size={13} /> Confirm Revoke
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
