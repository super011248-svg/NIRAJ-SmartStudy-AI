import React, { createContext, useContext, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from './AuthContext';
import { generateSpeechResult } from './gemini';
import {
  DEFAULT_VOICE_CATALOG,
  FOUNDER_VOICE_ID,
  FALLBACK_VOICE_ID,
  isVoiceSelectable,
  type VoiceProfile,
  type VoiceAvailabilityStatus,
  type GeminiVoiceName,
} from './voiceCatalog';
import { buildVoicePreviewText } from './voiceLanguages';

export interface PersonalVoiceProfile {
  enabled: boolean;
  consentGranted: boolean;
  consentGrantedAt: string | null;
  displayName: string;
  sampleDataUrl: string | null;
  preferredGeminiVoice: GeminiVoiceName;
  speechSpeed: number;
  pitch: number;
  updatedAt: string | null;
}

export interface UserVoicePreferences {
  selectedVoiceId: string;
  hasManualSelection: boolean;
  speechSpeed: number;
  pitch: number;
  preferredLanguage: string;
  genderPreference: 'Any' | 'Male' | 'Female';
  usePersonalVoiceWhenActive: boolean;
  personalVoice: PersonalVoiceProfile;
  updatedAt?: string;
}

export interface VoiceAdminOverride {
  enabled?: boolean;
  availabilityStatus?: VoiceAvailabilityStatus;
  providerId?: string;
  geminiVoiceName?: GeminiVoiceName;
  ttsStyle?: string;
  authorizedBy?: string;
  authorizedAt?: string;
}

export interface ScreenShareAdminConfig {
  enabled: boolean;
  frameIntervalMs: number;
  maxSessionMinutes: number;
  requireExplicitConsent: boolean;
}

export interface AdminVoiceStudioConfig {
  public: boolean;
  founderSampleConfigured: boolean;
  founderSampleLabel: string;
  founderSampleUpdatedAt: string | null;
  founderFallbackVoiceId: string;
  voiceOverrides: Record<string, VoiceAdminOverride>;
  customVoices: VoiceProfile[];
  screenShareConfig: ScreenShareAdminConfig;
  updatedAt?: string;
}

export interface VoicePreviewState {
  voiceId: string | null;
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'error';
  language: string;
  message: string | null;
}

export interface SpeakOptions {
  language?: string;
  voiceOverrideId?: string;
  onEnd?: () => void;
  onStart?: () => void;
}

interface VoiceStudioContextValue {
  voices: VoiceProfile[];
  selectableVoices: VoiceProfile[];
  preferences: UserVoicePreferences;
  adminConfig: AdminVoiceStudioConfig;
  selectedVoice: VoiceProfile;
  effectivePlaybackVoice: VoiceProfile;
  isFounderFallbackActive: boolean;
  previewState: VoicePreviewState;
  isSpeakingGlobal: boolean;
  activeAnalyserNode: AnalyserNode | null;
  selectVoice: (voiceId: string) => Promise<{ ok: boolean; reason?: string }>;
  updatePreferences: (patch: Partial<UserVoicePreferences>) => Promise<void>;
  resetToNirajVoice: () => Promise<void>;
  savePersonalVoiceProfile: (patch: Partial<PersonalVoiceProfile>) => Promise<void>;
  deletePersonalVoiceProfile: () => Promise<void>;
  activatePersonalVoiceByCommand: () => { ok: boolean; message: string };
  previewVoice: (voiceId: string, lang?: string, overridePatch?: Partial<VoiceProfile>) => Promise<void>;
  pausePreview: () => void;
  resumePreview: () => void;
  stopPreview: () => void;
  speakText: (text: string, options?: SpeakOptions) => Promise<void>;
  stopSpeaking: () => void;
  saveAdminVoiceConfig: (next: AdminVoiceStudioConfig) => Promise<void>;
  refreshAdminVoiceConfig: () => Promise<void>;
}

const DEFAULT_PERSONAL_VOICE: PersonalVoiceProfile = {
  enabled: false,
  consentGranted: false,
  consentGrantedAt: null,
  displayName: 'My Personal Voice',
  sampleDataUrl: null,
  preferredGeminiVoice: 'Zephyr',
  speechSpeed: 1.0,
  pitch: 1.0,
  updatedAt: null,
};

const DEFAULT_PREFERENCES: UserVoicePreferences = {
  selectedVoiceId: FOUNDER_VOICE_ID,
  hasManualSelection: false,
  speechSpeed: 1.0,
  pitch: 1.0,
  preferredLanguage: 'Hindi',
  genderPreference: 'Any',
  usePersonalVoiceWhenActive: false,
  personalVoice: DEFAULT_PERSONAL_VOICE,
};

export const DEFAULT_ADMIN_VOICE_CONFIG: AdminVoiceStudioConfig = {
  public: true,
  founderSampleConfigured: true,
  founderSampleLabel: 'Official Real Founder Voice Master (Studio Enhanced & Verified)',
  founderSampleUpdatedAt: null,
  founderFallbackVoiceId: FALLBACK_VOICE_ID,
  voiceOverrides: {},
  customVoices: [],
  screenShareConfig: {
    enabled: true,
    frameIntervalMs: 1600,
    maxSessionMinutes: 30,
    requireExplicitConsent: true,
  },
};

const ADMIN_CONFIG_STORAGE_KEY = 'niraj_voice_studio_admin_config_v1';

function getUserPrefsKey(uid?: string | null): string {
  return `niraj_voice_prefs_v1_${uid || 'guest'}`;
}

function getPersonalAudioKey(uid?: string | null): string {
  return `niraj_personal_voice_audio_v1_${uid || 'guest'}`;
}

function clamp(val: number, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Number(num.toFixed(2))));
}

function cleanSpeechText(raw: string): string {
  let cleaned = raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}]/gu, ' ')
    .replace(/[\uFE0E\uFE0F\u200D\u20E3\u2600-\u27BF\u2B00-\u2BFF\u2300-\u23FF]/g, ' ')
    .replace(/[*#_`~>|[\]()]/g, ' ')
    .replace(/[&<>]/g, ' ')
    .replace(/\r?\n+/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  cleaned = cleaned.replace(/निरा[जज़]/g, 'नीरज').replace(/नीरा[जज़]/g, 'नीरज');
  const isHindi =
    /[\u0900-\u097F]/.test(cleaned) ||
    /\b(namaste|dost|doston|hoon|hun|hain|hai|aapka|aapki|padhai|madad)\b/i.test(cleaned);

  if (isHindi) {
    cleaned = cleaned
      .replace(/\bNIRAJ\s+Smart\s*Study\s+AI\b/gi, 'नीरज स्मार्ट स्टडी ए आई')
      .replace(/\bNIRAJ\s+AI\b/gi, 'नीरज ए आई')
      .replace(/नीरज\s+AI\b/gi, 'नीरज ए आई')
      .replace(/\bNIRAJ\b/gi, 'नीरज');
  } else {
    cleaned = cleaned.replace(/\bNIRAJ\b/gi, 'Neeraj');
  }

  return cleaned.replace(/\.\s*\./g, '.').replace(/\s+/g, ' ').trim();
}

function resolveLangBcp47(lang?: string): string {
  const lower = String(lang || '').toLowerCase();
  if (lower.includes('hindi') || lower === 'hi' || lower.includes('hinglish')) return 'hi-IN';
  if (lower.includes('bengali') || lower === 'bn') return 'bn-IN';
  if (lower.includes('tamil') || lower === 'ta') return 'ta-IN';
  if (lower.includes('telugu') || lower === 'te') return 'te-IN';
  if (lower.includes('marathi') || lower === 'mr') return 'mr-IN';
  if (lower.includes('gujarati') || lower === 'gu') return 'gu-IN';
  if (lower.includes('kannada') || lower === 'kn') return 'kn-IN';
  if (lower.includes('malayalam') || lower === 'ml') return 'ml-IN';
  if (lower.includes('punjabi') || lower === 'pa') return 'pa-IN';
  if (lower.includes('british') || lower.includes('uk')) return 'en-GB';
  if (lower.includes('australian') || lower.includes('au')) return 'en-AU';
  if (lower.includes('american') || lower.includes('us')) return 'en-US';
  if (lower.includes('french')) return 'fr-FR';
  if (lower.includes('spanish')) return 'es-ES';
  return 'en-IN';
}

function pickBestBrowserVoice(
  voices: SpeechSynthesisVoice[],
  bcp47: string,
  gender: 'Male' | 'Female' | 'Neutral'
): { voice: SpeechSynthesisVoice | null; genderMatched: boolean } {
  if (!voices.length) return { voice: null, genderMatched: false };
  const prefix = bcp47.split('-')[0].toLowerCase();
  const exactPool = voices.filter((v) => v.lang.toLowerCase() === bcp47.toLowerCase());
  const prefixPool = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  const pool = exactPool.length > 0 ? exactPool : prefixPool.length > 0 ? prefixPool : voices;

  const femaleHints = [
    'female',
    'woman',
    'girl',
    'heera',
    'swara',
    'neerja',
    'aditi',
    'raveena',
    'priya',
    'kalpana',
    'lekha',
    'samantha',
    'karen',
    'victoria',
    'zira',
    'aria',
    'jenny',
    'natasha',
    'sonia',
    'hie',
    'hi-in-x-hia',
    'hi-in-x-hic',
    'en-in-x-ena',
    'en-in-x-enc',
  ];
  const maleHints = [
    'male',
    'man',
    'ravi',
    'prabhat',
    'hemant',
    'madhur',
    'daniel',
    'alex',
    'david',
    'arthur',
    'rishabh',
    'guy',
    'ryan',
    'hi-in-x-hid',
    'hi-in-x-hie',
    'en-in-x-end',
    'en-in-x-ene',
  ];

  if (gender === 'Female') {
    const match = pool.find((v) => femaleHints.some((h) => v.name.toLowerCase().includes(h)));
    if (match) return { voice: match, genderMatched: true };
  } else if (gender === 'Male') {
    const match = pool.find((v) => maleHints.some((h) => v.name.toLowerCase().includes(h)));
    if (match) return { voice: match, genderMatched: true };
    // Avoid picking an explicitly female voice when Male is requested if another voice exists
    const nonFemale = pool.find((v) => !femaleHints.some((h) => v.name.toLowerCase().includes(h)));
    if (nonFemale) return { voice: nonFemale, genderMatched: false };
  }
  return { voice: pool[0] || null, genderMatched: false };
}

const VoiceStudioContext = createContext<VoiceStudioContextValue | null>(null);

export const VoiceStudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<UserVoicePreferences>(() => {
    try {
      const raw = localStorage.getItem(getUserPrefsKey(null));
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_PREFERENCES,
          ...parsed,
          personalVoice: { ...DEFAULT_PERSONAL_VOICE, ...(parsed?.personalVoice || {}) },
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_PREFERENCES;
  });

  const [adminConfig, setAdminConfig] = useState<AdminVoiceStudioConfig>(() => {
    try {
      const raw = localStorage.getItem(ADMIN_CONFIG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_ADMIN_VOICE_CONFIG,
          ...parsed,
          screenShareConfig: {
            ...DEFAULT_ADMIN_VOICE_CONFIG.screenShareConfig,
            ...(parsed?.screenShareConfig || {}),
          },
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_ADMIN_VOICE_CONFIG;
  });

  const [previewState, setPreviewState] = useState<VoicePreviewState>({
    voiceId: null,
    status: 'idle',
    language: 'hi',
    message: null,
  });
  const [isSpeakingGlobal, setIsSpeakingGlobal] = useState(false);
  const [activeAnalyserNode, setActiveAnalyserNode] = useState<AnalyserNode | null>(null);

  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string | null>(null);
  const activeWebAudioCtxRef = useRef<AudioContext | null>(null);
  const activeWebAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playbackTokenRef = useRef(0);

  const stopAllAudio = useCallback(() => {
    playbackTokenRef.current += 1;
    if (activeWebAudioSourceRef.current) {
      try {
        activeWebAudioSourceRef.current.onended = null;
        activeWebAudioSourceRef.current.stop();
        activeWebAudioSourceRef.current.disconnect();
      } catch {
        // ignore
      }
      activeWebAudioSourceRef.current = null;
    }
    if (activeWebAudioCtxRef.current) {
      try {
        void activeWebAudioCtxRef.current.close();
      } catch {
        // ignore
      }
      activeWebAudioCtxRef.current = null;
    }
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
        activeAudioRef.current.src = '';
      } catch {
        // ignore
      }
      activeAudioRef.current = null;
    }
    if (activeAudioUrlRef.current) {
      try {
        URL.revokeObjectURL(activeAudioUrlRef.current);
      } catch {
        // ignore
      }
      activeAudioUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // ignore
      }
    }
    setActiveAnalyserNode(null);
    setIsSpeakingGlobal(false);
  }, []);

  // Refresh global Admin Voice Studio Config (Firestore + Server Founder Sample check)
  const refreshAdminVoiceConfig = useCallback(async () => {
    let merged: AdminVoiceStudioConfig = { ...DEFAULT_ADMIN_VOICE_CONFIG };
    try {
      const cached = localStorage.getItem(ADMIN_CONFIG_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        merged = {
          ...merged,
          ...parsed,
          screenShareConfig: {
            ...merged.screenShareConfig,
            ...(parsed?.screenShareConfig || {}),
          },
        };
      }
    } catch {
      // ignore
    }

    try {
      const snap = await getDoc(doc(db, 'appSettings', 'voiceStudio'));
      if (snap.exists()) {
        const data = snap.data() as Partial<AdminVoiceStudioConfig>;
        merged = {
          ...merged,
          ...data,
          public: true,
          voiceOverrides: data.voiceOverrides || {},
          customVoices: Array.isArray(data.customVoices) ? data.customVoices : [],
          screenShareConfig: {
            ...DEFAULT_ADMIN_VOICE_CONFIG.screenShareConfig,
            ...(data.screenShareConfig || {}),
          },
        };
      }
    } catch {
      // Firestore optional fallback to local/default
    }

    try {
      const statusRes = await fetch('/api/voice/provider-status');
      if (statusRes.ok) {
        const telemetry = await statusRes.json();
        if (telemetry?.founderSample) {
          merged.founderSampleConfigured = Boolean(telemetry.founderSample.exists);
          merged.founderSampleUpdatedAt = telemetry.founderSample.updatedAt || merged.founderSampleUpdatedAt;
          if (telemetry.founderSample.exists) {
            merged.founderSampleLabel = 'Authorized Founder Sample Verified & Active';
          }
        }
      }
    } catch {
      // non-fatal
    }

    setAdminConfig(merged);
    try {
      localStorage.setItem(ADMIN_CONFIG_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshAdminVoiceConfig();
  }, [refreshAdminVoiceConfig]);

  // Load & sync user voice preferences (NEVER overwrite existing manual preference!)
  useEffect(() => {
    let cancelled = false;
    const uid = user?.uid || null;

    const loadPrefs = async () => {
      let localPrefs: UserVoicePreferences | null = null;
      let localSample: string | null = null;
      try {
        const raw = localStorage.getItem(getUserPrefsKey(uid));
        if (raw) {
          const parsed = JSON.parse(raw);
          localPrefs = {
            ...DEFAULT_PREFERENCES,
            ...parsed,
            personalVoice: { ...DEFAULT_PERSONAL_VOICE, ...(parsed?.personalVoice || {}) },
          };
        }
        localSample = localStorage.getItem(getPersonalAudioKey(uid));
      } catch {
        // ignore
      }

      if (uid) {
        try {
          const ref = doc(db, 'userVoicePreferences', uid);
          const snap = await getDoc(ref);
          if (!cancelled && snap.exists()) {
            const d = snap.data();
            const remotePrefs: UserVoicePreferences = {
              selectedVoiceId:
                typeof d.selectedVoiceId === 'string' && d.selectedVoiceId
                  ? d.selectedVoiceId
                  : FOUNDER_VOICE_ID,
              hasManualSelection: Boolean(d.hasManualSelection),
              speechSpeed: clamp(d.speechSpeed, 0.5, 2.0, 1.0),
              pitch: clamp(d.pitch, 0.7, 1.3, 1.0),
              preferredLanguage: typeof d.preferredLanguage === 'string' ? d.preferredLanguage : 'Hindi',
              genderPreference:
                d.genderPreference === 'Male' || d.genderPreference === 'Female'
                  ? d.genderPreference
                  : 'Any',
              usePersonalVoiceWhenActive: Boolean(d.usePersonalVoiceWhenActive),
              personalVoice: {
                ...DEFAULT_PERSONAL_VOICE,
                enabled: Boolean(d.personalVoiceEnabled),
                consentGranted: Boolean(d.personalVoiceConsentGranted),
                consentGrantedAt:
                  typeof d.personalVoiceConsentGrantedAt === 'string'
                    ? d.personalVoiceConsentGrantedAt
                    : null,
                displayName:
                  typeof d.personalVoiceDisplayName === 'string' && d.personalVoiceDisplayName
                    ? d.personalVoiceDisplayName
                    : 'My Personal Voice',
                preferredGeminiVoice:
                  d.personalVoiceGeminiName === 'Puck' ||
                  d.personalVoiceGeminiName === 'Charon' ||
                  d.personalVoiceGeminiName === 'Kore' ||
                  d.personalVoiceGeminiName === 'Fenrir' ||
                  d.personalVoiceGeminiName === 'Zephyr'
                    ? d.personalVoiceGeminiName
                    : 'Zephyr',
                sampleDataUrl: localSample,
              },
            };
            setPreferences(remotePrefs);
            try {
              const { sampleDataUrl: _omit, ...pvWithoutAudio } = remotePrefs.personalVoice;
              localStorage.setItem(
                getUserPrefsKey(uid),
                JSON.stringify({ ...remotePrefs, personalVoice: pvWithoutAudio })
              );
            } catch {
              // ignore
            }
            return;
          }
        } catch {
          // Offline or permission fallback -> use localPrefs or default
        }
      }

      if (!cancelled) {
        if (localPrefs) {
          setPreferences({
            ...localPrefs,
            personalVoice: {
              ...localPrefs.personalVoice,
              sampleDataUrl: localSample || localPrefs.personalVoice.sampleDataUrl || null,
            },
          });
        } else {
          // Brand new user -> NIRAJ VOICE official default
          setPreferences({
            ...DEFAULT_PREFERENCES,
            personalVoice: { ...DEFAULT_PERSONAL_VOICE, sampleDataUrl: localSample },
          });
        }
      }
    };

    void loadPrefs();
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const persistUserPreferences = useCallback(
    async (next: UserVoicePreferences) => {
      const uid = user?.uid || null;
      const { sampleDataUrl, ...pvMeta } = next.personalVoice;
      try {
        localStorage.setItem(
          getUserPrefsKey(uid),
          JSON.stringify({ ...next, personalVoice: { ...pvMeta, sampleDataUrl: null } })
        );
        if (sampleDataUrl) {
          localStorage.setItem(getPersonalAudioKey(uid), sampleDataUrl);
        } else {
          localStorage.removeItem(getPersonalAudioKey(uid));
        }
      } catch {
        // Storage quota fallback
      }

      if (uid) {
        try {
          await setDoc(
            doc(db, 'userVoicePreferences', uid),
            {
              userId: uid,
              selectedVoiceId: next.selectedVoiceId,
              hasManualSelection: next.hasManualSelection,
              speechSpeed: clamp(next.speechSpeed, 0.5, 2.0, 1.0),
              pitch: clamp(next.pitch, 0.7, 1.3, 1.0),
              preferredLanguage: next.preferredLanguage.slice(0, 40),
              genderPreference: next.genderPreference,
              usePersonalVoiceWhenActive: next.usePersonalVoiceWhenActive,
              personalVoiceEnabled: next.personalVoice.enabled,
              personalVoiceConsentGranted: next.personalVoice.consentGranted,
              personalVoiceConsentGrantedAt: next.personalVoice.consentGrantedAt || '',
              personalVoiceDisplayName: next.personalVoice.displayName.slice(0, 60),
              personalVoiceGeminiName: next.personalVoice.preferredGeminiVoice,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (err) {
          console.warn('Voice preference cloud sync skipped:', err);
        }
      }
    },
    [user?.uid]
  );

  // Merge catalog with Admin overrides and custom voices
  const voices = useMemo<VoiceProfile[]>(() => {
    const base = [...DEFAULT_VOICE_CATALOG, ...(adminConfig.customVoices || [])];
    return base.map((v) => {
      const ov = adminConfig.voiceOverrides?.[v.id];
      if (!ov) return v;
      return {
        ...v,
        enabled: typeof ov.enabled === 'boolean' ? ov.enabled : v.enabled,
        availabilityStatus: ov.availabilityStatus || v.availabilityStatus,
        providerId: ov.providerId !== undefined ? ov.providerId : v.providerId,
        geminiVoiceName: ov.geminiVoiceName || v.geminiVoiceName,
        ttsStyle: ov.ttsStyle || v.ttsStyle,
        avatarUrl: v.avatarUrl,
        avatarZoom: v.avatarZoom,
        isKid: v.isKid,
        isCartoon: v.isCartoon,
      };
    });
  }, [adminConfig]);

  const selectableVoices = useMemo(() => voices.filter((v) => isVoiceSelectable(v)), [voices]);

  const selectedVoice = useMemo<VoiceProfile>(() => {
    const found = voices.find((v) => v.id === preferences.selectedVoiceId);
    if (found && isVoiceSelectable(found)) return found;
    const founder = voices.find((v) => v.id === FOUNDER_VOICE_ID);
    if (founder && isVoiceSelectable(founder)) return founder;
    return selectableVoices[0] || DEFAULT_VOICE_CATALOG[0];
  }, [voices, preferences.selectedVoiceId, selectableVoices]);

  const isFounderFallbackActive =
    selectedVoice.id === FOUNDER_VOICE_ID && !adminConfig.founderSampleConfigured;

  const effectivePlaybackVoice = useMemo<VoiceProfile>(() => {
    if (
      preferences.usePersonalVoiceWhenActive &&
      preferences.personalVoice.enabled &&
      preferences.personalVoice.consentGranted
    ) {
      return {
        ...selectedVoice,
        id: 'user_personal_voice',
        isFounderDefault: false,
        avatarUrl: undefined,
        personalityName: preferences.personalVoice.displayName || 'My Personal Voice',
        voiceTitle: 'Authorized Personal Voice Profile',
        geminiVoiceName: preferences.personalVoice.preferredGeminiVoice || 'Zephyr',
        ttsStyle: 'Natural personalized student voice style, warm, clear, conversational Indian delivery',
        defaultRate: preferences.personalVoice.speechSpeed || preferences.speechSpeed,
        defaultPitch: preferences.personalVoice.pitch || preferences.pitch,
      };
    }

    return selectedVoice;
  }, [selectedVoice, preferences]);

  const selectVoice = useCallback(
    async (voiceId: string): Promise<{ ok: boolean; reason?: string }> => {
      const target = voices.find((v) => v.id === voiceId);
      if (!target) {
        return { ok: false, reason: 'Voice profile not found.' };
      }
      if (!isVoiceSelectable(target)) {
        return {
          ok: false,
          reason:
            target.availabilityStatus === 'authorization_required'
              ? 'Not Available – Authorization Required. Try the matched Original AI Voice instead.'
              : 'This voice is currently disabled by Admin.',
        };
      }
      const next: UserVoicePreferences = {
        ...preferences,
        selectedVoiceId: target.id,
        hasManualSelection: true,
        usePersonalVoiceWhenActive: false,
        updatedAt: new Date().toISOString(),
      };
      setPreferences(next);
      await persistUserPreferences(next);
      return { ok: true };
    },
    [voices, preferences, persistUserPreferences]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserVoicePreferences>) => {
      const next: UserVoicePreferences = {
        ...preferences,
        ...patch,
        speechSpeed: clamp(patch.speechSpeed ?? preferences.speechSpeed, 0.5, 2.0, 1.0),
        pitch: clamp(patch.pitch ?? preferences.pitch, 0.7, 1.3, 1.0),
        updatedAt: new Date().toISOString(),
      };
      setPreferences(next);
      await persistUserPreferences(next);
    },
    [preferences, persistUserPreferences]
  );

  const resetToNirajVoice = useCallback(async () => {
    const next: UserVoicePreferences = {
      ...preferences,
      selectedVoiceId: FOUNDER_VOICE_ID,
      hasManualSelection: false,
      speechSpeed: 1.0,
      pitch: 1.0,
      usePersonalVoiceWhenActive: false,
      updatedAt: new Date().toISOString(),
    };
    setPreferences(next);
    await persistUserPreferences(next);
  }, [preferences, persistUserPreferences]);

  const savePersonalVoiceProfile = useCallback(
    async (patch: Partial<PersonalVoiceProfile>) => {
      const mergedProfile: PersonalVoiceProfile = {
        ...preferences.personalVoice,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      const next: UserVoicePreferences = {
        ...preferences,
        personalVoice: mergedProfile,
        usePersonalVoiceWhenActive:
          mergedProfile.enabled && mergedProfile.consentGranted
            ? preferences.usePersonalVoiceWhenActive
            : false,
        updatedAt: new Date().toISOString(),
      };
      setPreferences(next);
      await persistUserPreferences(next);
    },
    [preferences, persistUserPreferences]
  );

  const deletePersonalVoiceProfile = useCallback(async () => {
    const next: UserVoicePreferences = {
      ...preferences,
      usePersonalVoiceWhenActive: false,
      personalVoice: { ...DEFAULT_PERSONAL_VOICE },
      updatedAt: new Date().toISOString(),
    };
    setPreferences(next);
    await persistUserPreferences(next);
  }, [preferences, persistUserPreferences]);

  const activatePersonalVoiceByCommand = useCallback((): { ok: boolean; message: string } => {
    const pv = preferences.personalVoice;
    if (!pv.consentGranted || !pv.enabled) {
      return {
        ok: false,
        message:
          'आपकी Personal Voice अभी सेट या अधिकृत नहीं है। Voice Studio में जाकर अपनी सहमति से आवाज़ रिकॉर्ड करें और सक्षम करें।',
      };
    }
    const next: UserVoicePreferences = {
      ...preferences,
      usePersonalVoiceWhenActive: true,
      updatedAt: new Date().toISOString(),
    };
    setPreferences(next);
    void persistUserPreferences(next);
    return {
      ok: true,
      message: `आपकी अधिकृत Personal Voice (${pv.displayName}) सक्रिय हो गई है!`,
    };
  }, [preferences, persistUserPreferences]);

  const playBrowserSpeech = useCallback(
    (
      text: string,
      voice: VoiceProfile,
      langHint: string | undefined,
      rate: number,
      pitch: number,
      token: number,
      onDone: () => void
    ) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onDone();
        return;
      }
      try {
        const synth = window.speechSynthesis;
        const utt = new SpeechSynthesisUtterance(text);
        const bcp47 = resolveLangBcp47(langHint || voice.language);
        utt.lang = bcp47;
        utt.rate = clamp(rate, 0.55, 1.85, 1.0);

        const allVoices = synth.getVoices();
        const { voice: picked, genderMatched } = pickBestBrowserVoice(allVoices, bcp47, voice.gender);
        if (picked) utt.voice = picked;

        // Guarantee strong Male vs Female vs Kids/Cartoon separation even when the device only has 1 system voice
        let finalPitch = clamp(pitch, 0.55, 1.95, 1.0);
        if (!genderMatched && voice.category !== 'kids_cartoon') {
          if (voice.gender === 'Male') {
            finalPitch = Math.min(finalPitch, 0.82);
          } else if (voice.gender === 'Female') {
            finalPitch = Math.max(finalPitch, 1.24);
          }
        }
        utt.pitch = finalPitch;

        utt.onend = () => {
          if (playbackTokenRef.current === token) onDone();
        };
        utt.onerror = () => {
          if (playbackTokenRef.current === token) onDone();
        };

        const runSpeak = () => {
          if (playbackTokenRef.current !== token) return;
          synth.speak(utt);
        };
        if (synth.speaking || synth.pending) {
          synth.cancel();
          window.setTimeout(runSpeak, 35);
        } else {
          runSpeak();
        }
      } catch {
        onDone();
      }
    },
    []
  );

  const playAudioBase64 = useCallback(
    async (
      base64Wav: string,
      rate: number,
      token: number,
      onEnded: () => void,
      pitchShiftCents = 0
    ): Promise<boolean> => {
      try {
        const binary = atob(base64Wav);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        if (playbackTokenRef.current !== token) return false;

        // Use Web Audio API with smooth character detune + velvet warmth EQ when pitchShiftCents is configured
        // so Male/Purush, Female/Mahila, Girls, Chhote Bacche (Kids), and Cartoon voices sound unmistakably distinct!
        const AudioCtxCtor =
          typeof window !== 'undefined'
            ? (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ||
              (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
            : null;

        if (AudioCtxCtor) {
          try {
            const ctx = new AudioCtxCtor();
            activeWebAudioCtxRef.current = ctx;
            if (ctx.state === 'suspended') {
              await ctx.resume();
            }
            const decoded = await ctx.decodeAudioData(bytes.buffer.slice(0));
            if (playbackTokenRef.current !== token) {
              void ctx.close();
              return false;
            }
            const src = ctx.createBufferSource();
            src.buffer = decoded;
            const hasPitchShift = Math.abs(pitchShiftCents) >= 25;
            if (hasPitchShift) {
              // Combine speed cleanly with detune (keeps cadence natural while shifting vocal timbre!)
              const clampedDetune = Math.max(-240, Math.min(540, pitchShiftCents));
              src.detune.setValueAtTime(clampedDetune, ctx.currentTime);
              const tempoComp = Math.pow(2, -clampedDetune / 2600);
              src.playbackRate.setValueAtTime(clamp(rate * tempoComp, 0.72, 1.45, 1.0), ctx.currentTime);
            } else {
              src.playbackRate.setValueAtTime(clamp(rate, 0.55, 1.85, 1.0), ctx.currentTime);
            }

            // Clean anti-harsh filter + headroom + peak-protection limiter (avoids double-compressing server WAVs)
            const deHarsh = ctx.createBiquadFilter();
            deHarsh.type = 'lowpass';
            deHarsh.frequency.setValueAtTime(9200, ctx.currentTime);

            const headroom = ctx.createGain();
            headroom.gain.setValueAtTime(0.84, ctx.currentTime);

            const limiter = ctx.createDynamicsCompressor();
            limiter.threshold.setValueAtTime(-3, ctx.currentTime);
            limiter.knee.setValueAtTime(6, ctx.currentTime);
            limiter.ratio.setValueAtTime(4, ctx.currentTime);
            limiter.attack.setValueAtTime(0.004, ctx.currentTime);
            limiter.release.setValueAtTime(0.08, ctx.currentTime);

            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            analyser.smoothingTimeConstant = 0.45;

            src.connect(deHarsh);
            deHarsh.connect(headroom);
            headroom.connect(limiter);
            limiter.connect(analyser);
            analyser.connect(ctx.destination);

            activeWebAudioSourceRef.current = src;
            setActiveAnalyserNode(analyser);
            src.onended = () => {
              if (activeWebAudioSourceRef.current === src) {
                activeWebAudioSourceRef.current = null;
              }
              if (activeWebAudioCtxRef.current === ctx) {
                activeWebAudioCtxRef.current = null;
              }
              setActiveAnalyserNode(null);
              void ctx.close().catch(() => {});
              if (playbackTokenRef.current === token) {
                onEnded();
              }
            };
            src.start(0);
            return true;
          } catch {
            setActiveAnalyserNode(null);
            // Fall back smoothly to standard HTMLAudioElement below
          }
        }

        const blob = new Blob([bytes], { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);
        if (playbackTokenRef.current !== token) {
          URL.revokeObjectURL(url);
          return false;
        }
        activeAudioUrlRef.current = url;
        const audio = new Audio(url);
        audio.playbackRate = clamp(rate, 0.55, 1.85, 1.0);
        activeAudioRef.current = audio;
        audio.onended = () => {
          if (playbackTokenRef.current === token) {
            onEnded();
          }
        };
        audio.onerror = () => {
          if (playbackTokenRef.current === token) {
            onEnded();
          }
        };
        await audio.play();
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const previewVoice = useCallback(
    async (voiceId: string, lang: string = 'Hindi', overridePatch?: Partial<VoiceProfile>) => {
      const baseTarget = voices.find((v) => v.id === voiceId);
      if (!baseTarget) return;
      const target: VoiceProfile = overridePatch ? { ...baseTarget, ...overridePatch } : baseTarget;
      if (!isVoiceSelectable(target)) {
        setPreviewState({
          voiceId,
          status: 'error',
          language: lang,
          message: 'Not Available – Authorization Required',
        });
        return;
      }

      stopAllAudio();
      const token = playbackTokenRef.current;
      setPreviewState({ voiceId, status: 'loading', language: lang, message: null });

      const normLang = String(lang || 'Hindi').trim();
      const isSimpleHi = normLang === 'hi' || normLang.toLowerCase() === 'hindi';
      const isSimpleEn = normLang === 'en' || normLang.toLowerCase() === 'english';
      const resolvedLangLabel = isSimpleHi ? 'Hindi' : isSimpleEn ? 'English' : normLang;

      const sampleText = isSimpleEn
        ? target.sampleTextEn || target.sampleTextHi
        : isSimpleHi
          ? target.sampleTextHi || target.sampleTextEn
          : buildVoicePreviewText({
              languageId: resolvedLangLabel,
              personalityName: target.personalityName,
              isKid: target.isKid,
              isCartoon: target.isCartoon,
              category: target.category,
            });
      const userRate = clamp(preferences.speechSpeed || 1, 0.65, 1.75, 1.0);
      const browserRate = clamp(target.defaultRate * userRate, 0.6, 1.8, 1.0);
      const browserPitch = clamp(target.defaultPitch * (preferences.pitch || 1), 0.55, 1.95, 1.0);
      const userManualPitchShift = Math.round(((preferences.pitch || 1) - 1) * 300);

      const res = await generateSpeechResult(sampleText, target.geminiVoiceName, target.ttsStyle, {
        voiceId: target.id,
        gender: target.gender,
        language: resolvedLangLabel,
      });
      if (playbackTokenRef.current !== token) return;

      if (res.audio) {
        setPreviewState({
          voiceId,
          status: 'playing',
          language: lang,
          message:
            target.id === FOUNDER_VOICE_ID && !adminConfig.founderSampleConfigured
              ? 'Playing NIRAJ VOICE Studio Preview'
              : null,
        });
        setIsSpeakingGlobal(true);
        const started = await playAudioBase64(
          res.audio,
          userRate,
          token,
          () => {
            setIsSpeakingGlobal(false);
            setPreviewState({ voiceId: null, status: 'idle', language: lang, message: null });
          },
          userManualPitchShift
        );
        if (started) return;
      }

      // Clean device-voice fallback with enforced gender & character pitch separation
      setPreviewState({
        voiceId,
        status: 'playing',
        language: lang,
        message: 'Playing via Device Voice Fallback',
      });
      setIsSpeakingGlobal(true);
      playBrowserSpeech(
        sampleText,
        target,
        resolvedLangLabel,
        browserRate,
        browserPitch,
        token,
        () => {
          setIsSpeakingGlobal(false);
          setPreviewState({ voiceId: null, status: 'idle', language: resolvedLangLabel, message: null });
        }
      );
    },
    [voices, adminConfig, preferences.speechSpeed, preferences.pitch, stopAllAudio, playAudioBase64, playBrowserSpeech]
  );

  const pausePreview = useCallback(() => {
    if (activeAudioRef.current && !activeAudioRef.current.paused) {
      activeAudioRef.current.pause();
      setPreviewState((prev) => ({ ...prev, status: 'paused' }));
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      try {
        window.speechSynthesis.pause();
        setPreviewState((prev) => ({ ...prev, status: 'paused' }));
      } catch {
        // ignore
      }
    }
  }, []);

  const resumePreview = useCallback(() => {
    if (activeAudioRef.current && activeAudioRef.current.paused) {
      void activeAudioRef.current.play();
      setPreviewState((prev) => ({ ...prev, status: 'playing' }));
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
      try {
        window.speechSynthesis.resume();
        setPreviewState((prev) => ({ ...prev, status: 'playing' }));
      } catch {
        // ignore
      }
    }
  }, []);

  const stopPreview = useCallback(() => {
    stopAllAudio();
    setPreviewState((prev) => ({ ...prev, voiceId: null, status: 'idle', message: null }));
  }, [stopAllAudio]);

  const speakText = useCallback(
    async (rawText: string, options?: SpeakOptions) => {
      const cleaned = cleanSpeechText(rawText).slice(0, 1200);
      if (!cleaned) {
        options?.onEnd?.();
        return;
      }
      stopAllAudio();
      const token = playbackTokenRef.current;
      const targetVoice = options?.voiceOverrideId
        ? voices.find((v) => v.id === options.voiceOverrideId && isVoiceSelectable(v)) || effectivePlaybackVoice
        : effectivePlaybackVoice;

      const userRate = clamp(preferences.speechSpeed || 1, 0.65, 1.75, 1.0);
      const browserRate = clamp(targetVoice.defaultRate * userRate, 0.6, 1.8, 1.0);
      const browserPitch = clamp(targetVoice.defaultPitch * (preferences.pitch || 1), 0.55, 1.95, 1.0);
      const userManualPitchShift = Math.round(((preferences.pitch || 1) - 1) * 300);

      setIsSpeakingGlobal(true);
      options?.onStart?.();

      const targetLang = options?.language || preferences.preferredLanguage || 'Hindi';
      const res = await generateSpeechResult(
        cleaned,
        targetVoice.geminiVoiceName,
        targetVoice.ttsStyle,
        {
          voiceId: targetVoice.id,
          gender: targetVoice.gender,
          language: targetLang,
        }
      );
      if (playbackTokenRef.current !== token) return;

      if (res.audio) {
        const played = await playAudioBase64(
          res.audio,
          userRate,
          token,
          () => {
            setIsSpeakingGlobal(false);
            options?.onEnd?.();
          },
          userManualPitchShift
        );
        if (played) return;
      }

      playBrowserSpeech(
        cleaned,
        targetVoice,
        options?.language || preferences.preferredLanguage,
        browserRate,
        browserPitch,
        token,
        () => {
          setIsSpeakingGlobal(false);
          options?.onEnd?.();
        }
      );
    },
    [
      voices,
      effectivePlaybackVoice,
      preferences.speechSpeed,
      preferences.pitch,
      preferences.preferredLanguage,
      stopAllAudio,
      playAudioBase64,
      playBrowserSpeech,
    ]
  );

  const stopSpeaking = useCallback(() => {
    stopAllAudio();
    setPreviewState((prev) => ({ ...prev, voiceId: null, status: 'idle', message: null }));
  }, [stopAllAudio]);

  const saveAdminVoiceConfig = useCallback(async (next: AdminVoiceStudioConfig) => {
    const normalized: AdminVoiceStudioConfig = {
      ...next,
      public: true,
      updatedAt: new Date().toISOString(),
    };
    setAdminConfig(normalized);
    try {
      localStorage.setItem(ADMIN_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // ignore
    }
    try {
      await setDoc(
        doc(db, 'appSettings', 'voiceStudio'),
        {
          ...normalized,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('Could not sync Voice Studio admin config to Firestore:', err);
      throw err;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  const value = useMemo<VoiceStudioContextValue>(
    () => ({
      voices,
      selectableVoices,
      preferences,
      adminConfig,
      selectedVoice,
      effectivePlaybackVoice,
      isFounderFallbackActive,
      previewState,
      isSpeakingGlobal,
      activeAnalyserNode,
      selectVoice,
      updatePreferences,
      resetToNirajVoice,
      savePersonalVoiceProfile,
      deletePersonalVoiceProfile,
      activatePersonalVoiceByCommand,
      previewVoice,
      pausePreview,
      resumePreview,
      stopPreview,
      speakText,
      stopSpeaking,
      saveAdminVoiceConfig,
      refreshAdminVoiceConfig,
    }),
    [
      voices,
      selectableVoices,
      preferences,
      adminConfig,
      selectedVoice,
      effectivePlaybackVoice,
      isFounderFallbackActive,
      previewState,
      isSpeakingGlobal,
      activeAnalyserNode,
      selectVoice,
      updatePreferences,
      resetToNirajVoice,
      savePersonalVoiceProfile,
      deletePersonalVoiceProfile,
      activatePersonalVoiceByCommand,
      previewVoice,
      pausePreview,
      resumePreview,
      stopPreview,
      speakText,
      stopSpeaking,
      saveAdminVoiceConfig,
      refreshAdminVoiceConfig,
    ]
  );

  return <VoiceStudioContext.Provider value={value}>{children}</VoiceStudioContext.Provider>;
};

export function useVoiceStudio(): VoiceStudioContextValue {
  const ctx = useContext(VoiceStudioContext);
  if (!ctx) {
    throw new Error('useVoiceStudio must be used within a VoiceStudioProvider');
  }
  return ctx;
}
