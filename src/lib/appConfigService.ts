import React, { createContext, useContext, useEffect, useState } from 'react';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { OFFICIAL_WEBSITE_URL, WHATSAPP_CHANNEL_URL } from '../constants';

export interface EditableFeatureMeta {
  id: string;
  label: string;
  route: string;
  description: string;
}

export const EDITABLE_APP_FEATURES: EditableFeatureMeta[] = [
  { id: 'current_affairs', label: 'Current Affairs & GK', route: '/current-affairs', description: 'Live 2026 GK, CMs & Competitive Exams' },
  { id: 'voice_assistant', label: 'Live AI Assistant', route: '/voice-assistant', description: 'Real-time voice & chat teacher with memory' },
  { id: 'doubt', label: 'Ask Doubt (AI Teacher)', route: '/doubt', description: 'Interactive teacher chat & photo doubts' },
  { id: 'study_diagram', label: 'NIRAJ Study Diagram & 3D', route: '/diagrams', description: 'Textbook 2D, Handwritten & Realistic 3D Models' },
  { id: 'smart_quiz', label: 'Smart Quiz & Mock Tests', route: '/quiz', description: '15 quiz modes up to 100 questions' },
  { id: 'scan', label: 'Scan & Solve', route: '/scan', description: 'Camera & photo 7-part solver' },
  { id: 'summarizer', label: 'Smart Notes Summarizer', route: '/summarize', description: '9 study summary modes + PDF export' },
  { id: 'translator', label: 'Language Translator', route: '/translator', description: 'Indian & global language translator' },
  { id: 'voice_explain', label: 'Voice Explain', route: '/voice-learning', description: 'Topic audio explanations in any language' },
  { id: 'certificates', label: 'Certificates of Achievement', route: '/certificates', description: '10-level QR-verified certificates' },
  { id: 'leaderboard', label: 'Top 100 Leaderboard', route: '/leaderboard', description: 'Live Study XP rankings' },
];

export interface AppGlobalConfig {
  announcementEnabled: boolean;
  announcementText: string;
  announcementType: 'info' | 'promo' | 'warning';
  announcementRoute: string;
  maintenanceEnabled: boolean;
  maintenanceMessage: string;
  welcomeSubtitle: string;
  heroTitle: string;
  heroDescription: string;
  officialWebsiteUrl: string;
  whatsappChannelUrl: string;
  supportEmail: string;
  disabledFeatures: string[];
  public: true;
  updatedBy?: string;
}

export const DEFAULT_APP_CONFIG: AppGlobalConfig = {
  announcementEnabled: false,
  announcementText: '',
  announcementType: 'promo',
  announcementRoute: '/plans',
  maintenanceEnabled: false,
  maintenanceMessage: 'Scheduled maintenance is in progress. Some features may briefly pause.',
  welcomeSubtitle: '',
  heroTitle: 'NIRAJ SmartStudy AI',
  heroDescription: '',
  officialWebsiteUrl: OFFICIAL_WEBSITE_URL,
  whatsappChannelUrl: WHATSAPP_CHANNEL_URL,
  supportEmail: 'nirajsmartstudy.ai@gmail.com',
  disabledFeatures: [],
  public: true,
};

function mergeAppConfig(raw: Record<string, any> | null | undefined): AppGlobalConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_APP_CONFIG };
  const validTypes = new Set(['info', 'promo', 'warning']);
  return {
    announcementEnabled: Boolean(raw.announcementEnabled),
    announcementText: typeof raw.announcementText === 'string' ? raw.announcementText.slice(0, 260) : '',
    announcementType: validTypes.has(raw.announcementType) ? raw.announcementType : 'promo',
    announcementRoute: typeof raw.announcementRoute === 'string' ? raw.announcementRoute.slice(0, 64) : '',
    maintenanceEnabled: Boolean(raw.maintenanceEnabled),
    maintenanceMessage:
      typeof raw.maintenanceMessage === 'string' && raw.maintenanceMessage.trim()
        ? raw.maintenanceMessage.slice(0, 300)
        : DEFAULT_APP_CONFIG.maintenanceMessage,
    welcomeSubtitle: typeof raw.welcomeSubtitle === 'string' ? raw.welcomeSubtitle.slice(0, 180) : '',
    heroTitle:
      typeof raw.heroTitle === 'string' && raw.heroTitle.trim()
        ? raw.heroTitle.slice(0, 120)
        : DEFAULT_APP_CONFIG.heroTitle,
    heroDescription: typeof raw.heroDescription === 'string' ? raw.heroDescription.slice(0, 300) : '',
    officialWebsiteUrl:
      typeof raw.officialWebsiteUrl === 'string' && raw.officialWebsiteUrl.trim()
        ? raw.officialWebsiteUrl.slice(0, 240)
        : DEFAULT_APP_CONFIG.officialWebsiteUrl,
    whatsappChannelUrl:
      typeof raw.whatsappChannelUrl === 'string' && raw.whatsappChannelUrl.trim()
        ? raw.whatsappChannelUrl.slice(0, 240)
        : DEFAULT_APP_CONFIG.whatsappChannelUrl,
    supportEmail:
      typeof raw.supportEmail === 'string' && raw.supportEmail.trim()
        ? raw.supportEmail.slice(0, 160)
        : DEFAULT_APP_CONFIG.supportEmail,
    disabledFeatures: Array.isArray(raw.disabledFeatures)
      ? raw.disabledFeatures.filter((v): v is string => typeof v === 'string').slice(0, 20)
      : [],
    public: true,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
  };
}

export async function fetchAppConfig(): Promise<AppGlobalConfig> {
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'global'));
    if (snap.exists()) {
      return mergeAppConfig(snap.data());
    }
  } catch {
    // Fall back gracefully to defaults
  }
  return { ...DEFAULT_APP_CONFIG };
}

export async function saveAppConfigAdmin(
  config: AppGlobalConfig,
  adminEmail: string
): Promise<AppGlobalConfig> {
  const sanitized = mergeAppConfig(config);
  await setDoc(doc(db, 'appConfig', 'global'), {
    announcementEnabled: sanitized.announcementEnabled,
    announcementText: sanitized.announcementText.trim(),
    announcementType: sanitized.announcementType,
    announcementRoute: sanitized.announcementRoute.trim(),
    maintenanceEnabled: sanitized.maintenanceEnabled,
    maintenanceMessage: sanitized.maintenanceMessage.trim(),
    welcomeSubtitle: sanitized.welcomeSubtitle.trim(),
    heroTitle: sanitized.heroTitle.trim() || 'NIRAJ SmartStudy AI',
    heroDescription: sanitized.heroDescription.trim(),
    officialWebsiteUrl: sanitized.officialWebsiteUrl.trim() || OFFICIAL_WEBSITE_URL,
    whatsappChannelUrl: sanitized.whatsappChannelUrl.trim() || WHATSAPP_CHANNEL_URL,
    supportEmail: sanitized.supportEmail.trim() || DEFAULT_APP_CONFIG.supportEmail,
    disabledFeatures: sanitized.disabledFeatures.slice(0, 20),
    public: true,
    updatedBy: String(adminEmail || 'admin').slice(0, 160),
    updatedAt: serverTimestamp(),
  });
  return sanitized;
}

interface AppConfigContextValue {
  config: AppGlobalConfig;
  isFeatureEnabled: (featureId?: string) => boolean;
}

const AppConfigContext = createContext<AppConfigContextValue>({
  config: DEFAULT_APP_CONFIG,
  isFeatureEnabled: () => true,
});

const APP_CONFIG_CACHE_KEY = 'niraj_app_config_cache_v1';

export const AppConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<AppGlobalConfig>(() => {
    try {
      const raw = localStorage.getItem(APP_CONFIG_CACHE_KEY);
      if (raw) return mergeAppConfig(JSON.parse(raw));
    } catch {
      // Ignore storage read errors
    }
    return DEFAULT_APP_CONFIG;
  });

  useEffect(() => {
    const ref = doc(db, 'appConfig', 'global');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        const next = snap.exists() ? mergeAppConfig(snap.data()) : { ...DEFAULT_APP_CONFIG };
        setConfig(next);
        try {
          localStorage.setItem(APP_CONFIG_CACHE_KEY, JSON.stringify(next));
        } catch {
          // Ignore quota errors
        }
      },
      () => {
        // Ignore transient offline or permission errors; keep cached config
      }
    );
    return () => unsub();
  }, []);

  const isFeatureEnabled = (featureId?: string): boolean => {
    if (!featureId) return true;
    return !config.disabledFeatures.includes(featureId);
  };

  return React.createElement(
    AppConfigContext.Provider,
    { value: { config, isFeatureEnabled } },
    children
  );
};

export function useAppConfig(): AppConfigContextValue {
  return useContext(AppConfigContext);
}
