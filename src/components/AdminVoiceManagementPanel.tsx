import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import {
  Crown,
  Mic,
  Square,
  Upload,
  Play,
  Trash2,
  ShieldCheck,
  Search,
  RefreshCw,
  MonitorUp,
  Save,
  Plus,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Database,
  Lock,
  Video,
  Wand2,
  Sparkles,
  Loader2,
  StopCircle,
} from 'lucide-react';
import { auth } from '../firebase';
import { useAdminAuth } from '../lib/AdminAuthContext';
import {
  useVoiceStudio,
  type AdminVoiceStudioConfig,
  type VoiceAdminOverride,
} from '../lib/VoiceStudioContext';
import {
  FOUNDER_VOICE_ID,
  FALLBACK_VOICE_ID,
  isVoiceSelectable,
  type VoiceAvailabilityStatus,
  type GeminiVoiceName,
  type VoiceCategory,
  type VoiceProfile,
} from '../lib/voiceCatalog';
import {
  extractAndEnhanceFounderVoice,
  type EnhancedVoiceResult,
  type VoiceEnhancePreset,
} from '../lib/voiceEnhancer';

interface TelemetrySnapshot {
  totalRequests: number;
  cacheHits: number;
  geminiSuccess: number;
  browserFallbacks: number;
  errors: number;
  cacheEntries: number;
  cacheBytes: number;
  recentErrors: Array<{ at: string; message: string }>;
  providers: {
    geminiTtsConfigured: boolean;
    elevenLabsConfigured: boolean;
    browserSpeechFallback: boolean;
  };
  founderSample: {
    exists: boolean;
    fileName: string | null;
    mimeType: string | null;
    sizeBytes: number;
    updatedAt: string | null;
  };
}

export const AdminVoiceManagementPanel: React.FC = () => {
  const { session } = useAdminAuth();
  const adminToken = session?.token || null;
  const {
    voices,
    adminConfig,
    saveAdminVoiceConfig,
    refreshAdminVoiceConfig,
    previewVoice,
    stopPreview,
    previewState,
  } = useVoiceStudio();

  const [draftConfig, setDraftConfig] = useState<AdminVoiceStudioConfig>(adminConfig);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingSample, setUploadingSample] = useState(false);
  const [processingMedia, setProcessingMedia] = useState(false);
  const [enhancePreset, setEnhancePreset] = useState<VoiceEnhancePreset>('confident');
  const [pendingSourceMedia, setPendingSourceMedia] = useState<File | Blob | null>(null);
  const [pendingEnhanced, setPendingEnhanced] = useState<EnhancedVoiceResult | null>(null);
  const [playingSampleMode, setPlayingSampleMode] = useState<'enhanced' | 'original' | null>(null);
  const [founderConsentChecked, setFounderConsentChecked] = useState(true);
  const [isRecordingFounder, setIsRecordingFounder] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceSearch, setVoiceSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | VoiceCategory>('all');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Custom Original AI Voice form
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [newVoiceName, setNewVoiceName] = useState('');
  const [newVoiceTitle, setNewVoiceTitle] = useState('Custom AI Educator Voice');
  const [newVoiceGender, setNewVoiceGender] = useState<'Male' | 'Female'>('Male');
  const [newVoiceLang, setNewVoiceLang] = useState('Hindi / English');
  const [newVoiceAccent, setNewVoiceAccent] = useState('Indian');
  const [newVoiceGemini, setNewVoiceGemini] = useState<GeminiVoiceName>('Charon');
  const [newVoiceDesc, setNewVoiceDesc] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const samplePreviewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setDraftConfig(adminConfig);
  }, [adminConfig]);

  useEffect(() => {
    return () => {
      if (samplePreviewAudioRef.current) {
        samplePreviewAudioRef.current.pause();
        samplePreviewAudioRef.current = null;
      }
      if (pendingEnhanced) {
        URL.revokeObjectURL(pendingEnhanced.enhancedBlobUrl);
        URL.revokeObjectURL(pendingEnhanced.originalBlobUrl);
      }
    };
  }, [pendingEnhanced]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken) {
      headers['x-admin-token'] = adminToken;
      headers.Authorization = `Bearer ${adminToken}`;
    } else if (auth.currentUser) {
      try {
        const idToken = await auth.currentUser.getIdToken();
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
      } catch {
        // ignore
      }
    }
    return headers;
  }, [adminToken]);

  const loadTelemetry = useCallback(async () => {
    try {
      const res = await fetch('/api/voice/provider-status');
      if (res.ok) {
        const data = (await res.json()) as TelemetrySnapshot;
        setTelemetry(data);
      }
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    void loadTelemetry();
  }, [loadTelemetry]);

  const stopSamplePreviewAudio = useCallback(() => {
    if (samplePreviewAudioRef.current) {
      samplePreviewAudioRef.current.pause();
      samplePreviewAudioRef.current = null;
    }
    setPlayingSampleMode(null);
  }, []);

  const playPendingSample = (mode: 'enhanced' | 'original') => {
    if (!pendingEnhanced) return;
    if (playingSampleMode === mode) {
      stopSamplePreviewAudio();
      return;
    }
    stopPreview();
    stopSamplePreviewAudio();
    const url = mode === 'enhanced' ? pendingEnhanced.enhancedBlobUrl : pendingEnhanced.originalBlobUrl;
    const audio = new Audio(url);
    samplePreviewAudioRef.current = audio;
    setPlayingSampleMode(mode);
    audio.onended = () => setPlayingSampleMode(null);
    audio.onerror = () => setPlayingSampleMode(null);
    void audio.play().catch(() => setPlayingSampleMode(null));
  };

  const processFounderMediaWithEnhancer = async (
    media: File | Blob,
    preset: VoiceEnhancePreset
  ) => {
    stopSamplePreviewAudio();
    setProcessingMedia(true);
    try {
      const result = await extractAndEnhanceFounderVoice(media, preset);
      setPendingSourceMedia(media);
      setPendingEnhanced((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev.enhancedBlobUrl);
          URL.revokeObjectURL(prev.originalBlobUrl);
        }
        return result;
      });
      showNotice(
        'success',
        result.wasVideo
          ? `Video se awaaz nikalkar Confident Orator (वक्ता) studio voice bana di gayi (${result.durationSec.toFixed(1)}s)! Sun kar "Save & Activate" dabayein.`
          : `Developer awaaz ko bold, commanding Confident Orator (वक्ता) studio quality mein enhance kar diya gaya (${result.durationSec.toFixed(1)}s)!`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not extract audio from this file. Please try MP4, WebM, MP3, WAV, or M4A.';
      showNotice('error', msg);
    } finally {
      setProcessingMedia(false);
    }
  };

  const uploadFounderSampleDataUrl = async (dataUrl: string) => {
    if (!founderConsentChecked) {
      showNotice('error', 'Please confirm explicit Founder voice authorization consent first.');
      return;
    }
    setUploadingSample(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/voice/founder-sample', {
        method: 'POST',
        headers,
        body: JSON.stringify({ dataUrl, consentConfirmed: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice('error', json?.error || 'Could not upload Founder voice sample.');
        return;
      }
      const nextCfg: AdminVoiceStudioConfig = {
        ...draftConfig,
        founderSampleConfigured: true,
        founderSampleLabel: 'Confident Orator Founder Voice Active',
        founderSampleUpdatedAt: json?.founderSample?.updatedAt || new Date().toISOString(),
      };
      setDraftConfig(nextCfg);
      try {
        await saveAdminVoiceConfig(nextCfg);
      } catch {
        // server file is already saved
      }
      await loadTelemetry();
      await refreshAdminVoiceConfig();
      stopSamplePreviewAudio();
      setPendingEnhanced(null);
      setPendingSourceMedia(null);
      showNotice('success', 'Confident Orator NIRAJ VOICE Founder sample uploaded & activated!');
    } catch {
      showNotice('error', 'Network error while uploading Founder voice sample.');
    } finally {
      setUploadingSample(false);
    }
  };

  const handleStartFounderRecord = async () => {
    if (!founderConsentChecked) {
      showNotice('error', 'Please tick the Founder consent checkbox before recording.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsRecordingFounder(false);
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        void processFounderMediaWithEnhancer(blob, enhancePreset);
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecordSeconds(0);
      setIsRecordingFounder(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          if (s >= 19) {
            rec.stop();
            return 20;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      showNotice('error', 'Microphone permission is required to record the Founder voice.');
    }
  };

  const handleStopFounderRecord = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleFounderFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      showNotice('error', 'Audio or video file must be under 50 MB.');
      return;
    }
    void processFounderMediaWithEnhancer(file, enhancePreset);
  };

  const handleDeleteFounderSample = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/voice/founder-sample', { method: 'DELETE', headers });
      if (!res.ok) {
        showNotice('error', 'Could not delete Founder sample.');
        return;
      }
      const nextCfg: AdminVoiceStudioConfig = {
        ...draftConfig,
        founderSampleConfigured: false,
        founderSampleLabel: 'Official Founder Voice Profile (Standard AI Fallback Active)',
        founderSampleUpdatedAt: null,
      };
      setDraftConfig(nextCfg);
      try {
        await saveAdminVoiceConfig(nextCfg);
      } catch {
        // non-fatal
      }
      await loadTelemetry();
      await refreshAdminVoiceConfig();
      showNotice('success', 'Founder voice sample removed. Standard fallback voice is now active.');
    } catch {
      showNotice('error', 'Failed to remove Founder sample.');
    }
  };

  const handleClearServerCache = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/voice/cache/clear', { method: 'POST', headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        await loadTelemetry();
        showNotice('success', `Cleared ${data.cleared ?? 0} cached server TTS audio item(s).`);
      } else {
        showNotice('error', data?.error || 'Could not clear server TTS cache.');
      }
    } catch {
      showNotice('error', 'Failed to reach server TTS cache endpoint.');
    }
  };

  const updateVoiceOverride = (voiceId: string, patch: Partial<VoiceAdminOverride>) => {
    setDraftConfig((prev) => ({
      ...prev,
      voiceOverrides: {
        ...prev.voiceOverrides,
        [voiceId]: {
          ...(prev.voiceOverrides?.[voiceId] || {}),
          ...patch,
        },
      },
    }));
  };

  const handleAddCustomVoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVoiceName.trim()) return;
    const isFemale = newVoiceGender === 'Female';
    const id = `custom_ai_${Date.now()}`;
    const created: VoiceProfile = {
      id,
      personalityName: newVoiceName.trim(),
      voiceTitle: newVoiceTitle.trim() || (isFemale ? 'Sweet Female AI Voice' : 'Deep Male AI Voice'),
      category: isFemale ? 'girls_women' : 'men_purush',
      gender: newVoiceGender,
      language: newVoiceLang.trim() || 'Hindi / English',
      supportedLanguages: ['Hindi', 'English', 'Hinglish'],
      accent: newVoiceAccent.trim() || 'Indian',
      description:
        newVoiceDesc.trim() || 'Custom original AI voice added by Administrator for NIRAJ SmartStudy AI.',
      availabilityStatus: 'available',
      geminiVoiceName: newVoiceGemini,
      ttsStyle: isFemale
        ? 'Sweet, melodious Indian female (mahila) voice, graceful, soft and unmistakably feminine'
        : 'Deep, confident Indian male (purush) voice, warm resonant baritone and unmistakably masculine',
      defaultRate: 1.0,
      defaultPitch: isFemale ? 1.2 : 0.86,
      characterPitchShift: isFemale ? 85 : -75,
      sampleTextHi: isFemale
        ? 'नमस्ते! मैं नीरज स्मार्टस्टडी एआई की मधुर महिला एआई आवाज़ हूँ। चलिए साथ मिलकर पढ़ाई करते हैं!'
        : 'नमस्ते! मैं नीरज स्मार्टस्टडी एआई की दमदार पुरुष एआई आवाज़ हूँ। चलिए साथ मिलकर पढ़ाई करते हैं!',
      sampleTextEn: 'Hello! I am a newly added original AI voice in NIRAJ SmartStudy AI.',
      enabled: true,
    };
    setDraftConfig((prev) => ({
      ...prev,
      customVoices: [...(prev.customVoices || []), created],
    }));
    setNewVoiceName('');
    setNewVoiceDesc('');
    setShowAddCustom(false);
    showNotice('success', 'Custom AI voice added to draft. Click "Save All Voice Settings" to publish.');
  };

  const handleSaveAllConfig = async () => {
    setSaving(true);
    try {
      await saveAdminVoiceConfig(draftConfig);
      showNotice('success', 'Voice Studio & Live Screen Sharing settings published for all users!');
    } catch {
      showNotice(
        'error',
        'Saved locally on this device. Connect your Admin Google account above to publish to all devices.'
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    return voices.filter((v) => {
      if (v.isFamousPersonality) return false;
      if (categoryFilter !== 'all' && v.category !== categoryFilter) return false;
      if (!q) return true;
      return `${v.personalityName} ${v.voiceTitle} ${v.gender} ${v.accent} ${v.category}`
        .toLowerCase()
        .includes(q);
    });
  }, [voices, voiceSearch, categoryFilter]);

  const fallbackOptions = useMemo(
    () => voices.filter((v) => v.id !== FOUNDER_VOICE_ID && isVoiceSelectable(v)),
    [voices]
  );

  return (
    <div className="space-y-6">
      {/* Top Save Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            AI Voice Studio, Founder Voice &amp; Screen Sharing Controls
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Simple controls to manage NIRAJ VOICE (Founder Default), approve authorized voices, control Live Screen Sharing, and monitor TTS health.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSaveAllConfig()}
          disabled={saving}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Publishing...' : 'Save All Voice Settings'}</span>
        </button>
      </div>

      {banner && (
        <div
          className={`rounded-xl px-4 py-3 border text-xs font-semibold flex items-center gap-2 ${
            banner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {banner.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{banner.text}</span>
        </div>
      )}

      {/* 1. Founder Voice Studio (NIRAJ VOICE) */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white border border-sky-500/30 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Founder Voice Studio — NIRAJ VOICE (Confident Orator / वक्ता Enhancer)</h3>
              <p className="text-xs text-sky-200/80">
                Record ya koi bhi Audio/Video (MP4, MOV, MP3, WAV) upload karein — app normal awaaz ko bold, clear aur commanding Confident Orator (वक्ता) studio voice mein badal dega!
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-lg text-xs font-bold ${
              telemetry?.founderSample.exists
                ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                : 'bg-amber-500/20 border border-amber-400/40 text-amber-200'
            }`}
          >
            {telemetry?.founderSample.exists ? 'Confident Orator Voice Active' : 'Studio Orator AI Active'}
          </span>
        </div>

        {/* Enhancement Preset Selector */}
        <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5" />
              Confident Orator (वक्ता) &amp; Broadcast Voice Enhancer
            </span>
            <span className="text-[10px] text-sky-200/75">
              Lifts soft endings, trims hesitations, builds bold commanding stage-speaker authority
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                {
                  id: 'confident' as const,
                  title: 'Confident Orator / वक्ता (Recommended)',
                  desc: 'Bold public-speaker command, lifts soft endings, trims hesitations, zero crackle',
                },
                {
                  id: 'royal' as const,
                  title: 'Stage Keynote Baritone (मंच वक्ता)',
                  desc: 'Deep commanding auditorium resonance + executive authority',
                },
                {
                  id: 'crystal' as const,
                  title: 'Broadcast Studio Anchor (स्पष्ट प्रसारण)',
                  desc: 'Sharp newsroom diction, crisp clarity & room-noise cut',
                },
              ]
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setEnhancePreset(p.id);
                  if (pendingSourceMedia) {
                    void processFounderMediaWithEnhancer(pendingSourceMedia, p.id);
                  }
                }}
                disabled={processingMedia}
                className={`text-left px-3 py-2 rounded-xl border transition-all cursor-pointer ${
                  enhancePreset === p.id
                    ? 'bg-sky-500/25 border-sky-400 text-white'
                    : 'bg-slate-900/50 border-white/10 text-sky-100/80 hover:bg-white/10'
                }`}
              >
                <div className="text-xs font-bold">{p.title}</div>
                <div className="text-[10px] opacity-80">{p.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-sky-100/90 bg-white/5 border border-white/10 rounded-xl p-3 cursor-pointer">
          <input
            type="checkbox"
            checked={founderConsentChecked}
            onChange={(e) => setFounderConsentChecked(e.target.checked)}
            className="mt-0.5 accent-sky-400"
          />
          <span>
            I confirm explicit authorization from Founder Niraj Kumar Kannaujiya to upload and use this official voice recording for NIRAJ VOICE inside NIRAJ SmartStudy AI.
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isRecordingFounder ? (
            <button
              type="button"
              onClick={() => void handleStartFounderRecord()}
              disabled={uploadingSample || processingMedia}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Mic className="w-4 h-4" />
              <span>Record Founder Voice (5–20s)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopFounderRecord}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-4 h-4" />
              <span className="tabular-nums">Stop &amp; Enhance ({recordSeconds}s)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingSample || processingMedia}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {processingMedia ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Video className="w-4 h-4" />
            )}
            <span>
              {processingMedia
                ? 'Extracting & Enhancing...'
                : 'Upload Audio / Video (MP4, MOV, MP3, WAV)'}
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,video/*,.mp4,.mov,.webm,.mkv,.m4v,.mp3,.wav,.m4a,.ogg,.aac,.flac"
            onChange={handleFounderFileUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => void previewVoice(FOUNDER_VOICE_ID, 'hi')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-4 h-4 text-sky-300" />
            <span>Preview Active NIRAJ VOICE</span>
          </button>

          {telemetry?.founderSample.exists && (
            <button
              type="button"
              onClick={() => void handleDeleteFounderSample()}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Sample</span>
            </button>
          )}
        </div>

        {/* Enhanced Audio/Video Preview & Activation Card */}
        {pendingEnhanced && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-300" />
                <div>
                  <div className="text-xs font-bold text-emerald-100">
                    {pendingEnhanced.wasVideo
                      ? 'Video Audio Extracted & Enhanced (Confident Orator / वक्ता)'
                      : 'Voice Enhanced to Confident Orator Broadcast Quality (वक्ता)'}
                  </div>
                  <div className="text-[11px] text-emerald-200/80">
                    Duration: {pendingEnhanced.durationSec.toFixed(1)}s · Clean 24kHz WAV ({Math.round(pendingEnhanced.sizeBytes / 1024)} KB)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopSamplePreviewAudio();
                  setPendingEnhanced(null);
                  setPendingSourceMedia(null);
                }}
                className="text-[11px] text-emerald-200/80 hover:text-white underline cursor-pointer"
              >
                Discard
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => playPendingSample('enhanced')}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {playingSampleMode === 'enhanced' ? (
                  <StopCircle className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                <span>
                  {playingSampleMode === 'enhanced'
                    ? 'Stop Enhanced'
                    : 'Play Enhanced (Confident Orator)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => playPendingSample('original')}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {playingSampleMode === 'original' ? (
                  <StopCircle className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 text-amber-300" />
                )}
                <span>
                  {playingSampleMode === 'original' ? 'Stop Original' : 'Play Original (Before)'}
                </span>
              </button>

              <button
                type="button"
                disabled={uploadingSample}
                onClick={() => void uploadFounderSampleDataUrl(pendingEnhanced.enhancedDataUrl)}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ml-auto"
              >
                <Upload className="w-4 h-4" />
                <span>
                  {uploadingSample ? 'Saving...' : 'Save & Activate Enhanced Founder Voice'}
                </span>
              </button>
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-sky-200/80 font-semibold mb-1">
              Change NIRAJ VOICE Studio Engine Tone
            </label>
            <div className="flex items-center gap-2">
              <select
                value={draftConfig.voiceOverrides?.[FOUNDER_VOICE_ID]?.geminiVoiceName || 'Puck'}
                onChange={(e) =>
                  updateVoiceOverride(FOUNDER_VOICE_ID, {
                    geminiVoiceName: e.target.value as GeminiVoiceName,
                  })
                }
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-900 border border-white/20 text-xs text-white"
              >
                <option value="Puck">Puck — Warm Indian Male (Default)</option>
                <option value="Charon">Charon — Deep Resonant Male (Purush)</option>
                <option value="Fenrir">Fenrir — Bold Powerful Male</option>
                <option value="Kore">Kore — Sweet Madhur Female (Mahila)</option>
                <option value="Zephyr">Zephyr — Bright Cheerful Girl / Female</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const tone = (draftConfig.voiceOverrides?.[FOUNDER_VOICE_ID]?.geminiVoiceName ||
                    'Puck') as GeminiVoiceName;
                  const isFem = tone === 'Kore' || tone === 'Zephyr';
                  void previewVoice(FOUNDER_VOICE_ID, 'hi', {
                    geminiVoiceName: tone,
                    gender: isFem ? 'Female' : 'Male',
                    defaultPitch: isFem ? 1.2 : tone === 'Charon' ? 0.84 : 0.92,
                    characterPitchShift: isFem ? 85 : tone === 'Charon' ? -90 : -45,
                  });
                }}
                className="min-h-[40px] px-3 rounded-xl bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/40 text-sky-100 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Test</span>
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-sky-200/80 font-semibold mb-1">
              Automatic Fallback Voice (if Founder sample is unavailable)
            </label>
            <select
              value={draftConfig.founderFallbackVoiceId || FALLBACK_VOICE_ID}
              onChange={(e) =>
                setDraftConfig((prev) => ({ ...prev, founderFallbackVoiceId: e.target.value }))
              }
              className="w-full min-h-[40px] px-3 rounded-xl bg-slate-900 border border-white/20 text-xs text-white"
            >
              {fallbackOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.personalityName} ({v.gender} · {v.voiceTitle})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2 text-xs text-sky-200/80">
            {telemetry?.founderSample.exists
              ? `Stored File: ${telemetry.founderSample.fileName} (${Math.round(telemetry.founderSample.sizeBytes / 1024)} KB) — Remember to click "Save All Voice Settings" after editing.`
              : 'Upload any Audio or Video (MP4/MOV/MP3/WAV) to auto-extract & enhance into a sweet, crackle-free Founder Voice, or pick a tone above.'}
          </div>
        </div>
      </div>

      {/* 2. Live Screen Sharing Controls + TTS API Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Live Screen Sharing Admin Settings */}
        <div className="rounded-2xl bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MonitorUp className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <div>
                <h3 className="text-sm font-bold">Live Screen Sharing Controls</h3>
                <p className="text-[11px] text-slate-500">Manage real-time AI screen vision inside Live Voice Studio</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draftConfig.screenShareConfig.enabled}
              onClick={() =>
                setDraftConfig((prev) => ({
                  ...prev,
                  screenShareConfig: {
                    ...prev.screenShareConfig,
                    enabled: !prev.screenShareConfig.enabled,
                  },
                }))
              }
              className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                draftConfig.screenShareConfig.enabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  draftConfig.screenShareConfig.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Frame Capture Interval (ms)
              </label>
              <select
                value={draftConfig.screenShareConfig.frameIntervalMs}
                onChange={(e) =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    screenShareConfig: {
                      ...prev.screenShareConfig,
                      frameIntervalMs: parseInt(e.target.value, 10),
                    },
                  }))
                }
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <option value={1000}>1000 ms (Fastest · High detail)</option>
                <option value={1600}>1600 ms (Recommended Balanced)</option>
                <option value={2500}>2500 ms (Data Saver)</option>
                <option value={3500}>3500 ms (Low Bandwidth)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Explicit Consent Popup
              </label>
              <button
                type="button"
                onClick={() =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    screenShareConfig: {
                      ...prev.screenShareConfig,
                      requireExplicitConsent: !prev.screenShareConfig.requireExplicitConsent,
                    },
                  }))
                }
                className={`w-full min-h-[40px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                  draftConfig.screenShareConfig.requireExplicitConsent
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600'
                }`}
              >
                {draftConfig.screenShareConfig.requireExplicitConsent
                  ? 'Privacy Consent ON (Recommended)'
                  : 'Consent Prompt OFF'}
              </button>
            </div>
          </div>
        </div>

        {/* TTS API Health & Cache Telemetry */}
        <div className="rounded-2xl bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <h3 className="text-sm font-bold">TTS Provider Health &amp; Audio Cache</h3>
                <p className="text-[11px] text-slate-500">Live server-side voice synthesis statistics</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void loadTelemetry()}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Refresh TTS stats"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleClearServerCache()}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                Clear Cache
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-[11px] text-slate-500">Requests</div>
              <div className="text-base font-bold tabular-nums">{telemetry?.totalRequests ?? 0}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-[11px] text-slate-500">Cache Hits</div>
              <div className="text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {telemetry?.cacheHits ?? 0}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-[11px] text-slate-500">Errors</div>
              <div className="text-base font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {telemetry?.errors ?? 0}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`px-2.5 py-1 rounded-md font-semibold ${
                telemetry?.providers.geminiTtsConfigured
                  ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-100 text-rose-700'
              }`}
            >
              Gemini AI TTS: {telemetry?.providers.geminiTtsConfigured ? 'Connected' : 'Not Configured'}
            </span>
            <span className="px-2.5 py-1 rounded-md font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              ElevenLabs (Optional): {telemetry?.providers.elevenLabsConfigured ? 'Connected' : 'Standby'}
            </span>
            <span className="px-2.5 py-1 rounded-md font-semibold bg-sky-100 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
              Cache Items: {telemetry?.cacheEntries ?? 0}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Voice Library Manager */}
      <div className="rounded-2xl bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <Volume2 className="w-5 h-5 text-sky-600" />
              <span>Voice Library &amp; Authorization Manager ({voices.length} Profiles)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Enable/disable voices, add original AI voices, or mark a personality Authorized ONLY after verified licensing &amp; consent.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddCustom((s) => !s)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 self-start cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Original AI Voice</span>
          </button>
        </div>

        {showAddCustom && (
          <form
            onSubmit={handleAddCustomVoice}
            className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <input
              type="text"
              required
              value={newVoiceName}
              onChange={(e) => setNewVoiceName(e.target.value)}
              placeholder="Voice Name (e.g. Hindi Science Guide)"
              className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
            />
            <input
              type="text"
              value={newVoiceTitle}
              onChange={(e) => setNewVoiceTitle(e.target.value)}
              placeholder="Voice Title"
              className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
            />
            <select
              value={newVoiceGender}
              onChange={(e) => {
                const g = e.target.value as 'Male' | 'Female';
                setNewVoiceGender(g);
                setNewVoiceGemini(g === 'Female' ? 'Kore' : 'Charon');
              }}
              className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
            >
              <option value="Male">Male (Purush)</option>
              <option value="Female">Female (Mahila / Girl)</option>
            </select>
            <input
              type="text"
              value={newVoiceLang}
              onChange={(e) => setNewVoiceLang(e.target.value)}
              placeholder="Language (e.g. Hindi / English)"
              className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
            />
            <input
              type="text"
              value={newVoiceAccent}
              onChange={(e) => setNewVoiceAccent(e.target.value)}
              placeholder="Accent (e.g. Indian)"
              className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
            />
            <select
              value={newVoiceGemini}
              onChange={(e) => setNewVoiceGemini(e.target.value as GeminiVoiceName)}
              className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
            >
              <option value="Charon">Base Engine: Charon (Deep Male)</option>
              <option value="Puck">Base Engine: Puck (Warm Male)</option>
              <option value="Fenrir">Base Engine: Fenrir (Bold Male)</option>
              <option value="Kore">Base Engine: Kore (Sweet Female)</option>
              <option value="Zephyr">Base Engine: Zephyr (Bright Girl/Female)</option>
            </select>
            <input
              type="text"
              value={newVoiceDesc}
              onChange={(e) => setNewVoiceDesc(e.target.value)}
              placeholder="Short description..."
              className="sm:col-span-2 min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              Add to Draft
            </button>
          </form>
        )}

        {/* Filter Row */}
        <div className="flex flex-col gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={voiceSearch}
              onChange={(e) => setVoiceSearch(e.target.value)}
              placeholder="Search Male, Female, Girls, Mahila, Kids, Cartoon voices..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all' as const, label: 'All Voices' },
                { id: 'men_purush' as const, label: 'Purush / Male' },
                { id: 'girls_women' as const, label: 'Girls & Mahila' },
                { id: 'kids_cartoon' as const, label: 'Kids & Cartoon' },
                { id: 'indian_teachers' as const, label: 'Indian Teachers' },
                { id: 'original_ai' as const, label: 'Original AI' },
                { id: 'global_voices' as const, label: 'Global AI' },
              ]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                  categoryFilter === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Voice Table */}
        <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
          {filteredVoices.map((v) => {
            const ov = draftConfig.voiceOverrides?.[v.id] || {};
            const effectiveEnabled = ov.enabled ?? v.enabled;
            const effectiveStatus: VoiceAvailabilityStatus =
              ov.availabilityStatus || v.availabilityStatus;
            const isTestingThis =
              previewState.voiceId === v.id &&
              (previewState.status === 'playing' || previewState.status === 'loading');

            return (
              <div
                key={v.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#171a21]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      data-no-translate="true"
                      translate="no"
                      className="notranslate text-xs font-bold text-slate-900 dark:text-white"
                    >
                      {v.personalityName}
                    </span>
                    <span className="text-[11px] text-slate-500">· {v.voiceTitle}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                        v.gender === 'Female'
                          ? 'bg-pink-100 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300'
                          : 'bg-sky-100 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {v.gender}
                    </span>
                    {v.isFamousPersonality && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 font-semibold inline-flex items-center gap-1">
                        {effectiveStatus === 'authorized' ? <ShieldCheck className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        {effectiveStatus === 'authorized' ? 'Authorized' : 'Auth Required'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Engine: {ov.geminiVoiceName || v.geminiVoiceName} · {v.language} · {v.accent}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={effectiveStatus}
                    onChange={(e) =>
                      updateVoiceOverride(v.id, {
                        availabilityStatus: e.target.value as VoiceAvailabilityStatus,
                      })
                    }
                    className="min-h-[34px] px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                  >
                    {v.id === FOUNDER_VOICE_ID && <option value="founder_default">Founder Default</option>}
                    {!v.isFamousPersonality && <option value="available">Available</option>}
                    <option value="authorization_required">Not Available – Auth Required</option>
                    <option value="authorized">Authorized Voice (Licensed)</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => updateVoiceOverride(v.id, { enabled: !effectiveEnabled })}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                      effectiveEnabled
                        ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {effectiveEnabled ? 'Enabled' : 'Disabled'}
                  </button>

                  {isVoiceSelectable({ ...v, enabled: effectiveEnabled, availabilityStatus: effectiveStatus }) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isTestingThis) {
                          stopPreview();
                        } else {
                          void previewVoice(v.id, 'hi');
                        }
                      }}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                        isTestingThis
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-600 dark:text-rose-300'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isTestingThis ? (
                        <>
                          <StopCircle className="w-3.5 h-3.5" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 text-sky-600" />
                          Test
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AdminVoiceManagementPanel;
