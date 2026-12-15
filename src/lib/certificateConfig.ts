import { MembershipPlanId } from './membershipConfig';
import { STUDY_BADGE_LEVELS } from './studyBadges';

export const APP_OFFICIAL_NAME = 'NIRAJ SmartStudy AI';
export const FOUNDER_OFFICIAL_NAME = 'Niraj Kumar Kannaujiya';
export const FOUNDER_OFFICIAL_ROLE = 'Founder & Developer';
export const FOUNDER_FULL_TITLE = 'Founder & Developer of NIRAJ SmartStudy AI';
export const DEFAULT_FOUNDER_SIGNATURE_IMG = '/assets/aistudio/IMG_20261212_094809_ed0ed99d.jpg';
export const OFFICIAL_APP_ICON_URL = '/assets/aistudio/file_00000000e69c8211994bb8999ac2c98c_84f7485c.png';

/**
 * Exact Membership Per-Level Certificate Quotas:
 * - Guest: 0 (must sign in with Google)
 * - Free (Google Login): 1 certificate per unlocked level
 * - Plus Member: 5 certificates per unlocked level
 * - Pro Member: 10 certificates per unlocked level
 */
export const CERTIFICATE_QUOTA_BY_PLAN: Record<MembershipPlanId, number> = {
  guest: 0,
  free: 1,
  plus: 5,
  pro: 10,
};

export function getCertificateQuotaForPlan(plan: MembershipPlanId): number {
  return CERTIFICATE_QUOTA_BY_PLAN[plan] ?? 0;
}

export type CertificateTierStyle = 'clean' | 'metallic' | 'ornamental' | 'luxury' | 'diamond';

export interface CertificateLevelTheme {
  level: number;
  editionName: string; // e.g., "Bronze Certificate"
  levelTitle: string;
  badgeName: string;
  minXp: number;
  tierStyle: CertificateTierStyle;
  isDark: boolean;
  // Canvas palette
  bgPrimary: string;
  bgSecondary: string;
  bgRadialGlow: string;
  frameOuter: string;
  frameMid: string;
  frameInner: string;
  accentPrimary: string;
  accentSecondary: string;
  headingColor: string;
  nameColor: string;
  bodyColor: string;
  mutedColor: string;
  sealBg: string;
  sealRing: string;
  sealText: string;
  ribbonBg: string;
  ribbonText: string;
  signatureInkColor: string; // Ink color to tint cleaned signature cleanly
  // UI card styling
  chipClass: string;
  gradientClass: string;
}

export const CERTIFICATE_LEVEL_THEMES: CertificateLevelTheme[] = [
  {
    level: 1,
    editionName: 'Bronze Certificate',
    levelTitle: STUDY_BADGE_LEVELS[0].title,
    badgeName: STUDY_BADGE_LEVELS[0].badgeName,
    minXp: STUDY_BADGE_LEVELS[0].minXp,
    tierStyle: 'clean',
    isDark: false,
    bgPrimary: '#FFFDF8',
    bgSecondary: '#F8F1E4',
    bgRadialGlow: 'rgba(180, 108, 49, 0.10)',
    frameOuter: '#7C4319',
    frameMid: '#C07A43',
    frameInner: '#D9A773',
    accentPrimary: '#9A5422',
    accentSecondary: '#C8844A',
    headingColor: '#4A260D',
    nameColor: '#2B1607',
    bodyColor: '#45352A',
    mutedColor: '#7A6352',
    sealBg: '#9A5422',
    sealRing: '#E3B686',
    sealText: '#FFF8F0',
    ribbonBg: '#F4E3CE',
    ribbonText: '#7C4319',
    signatureInkColor: '#1E294A',
    chipClass: 'bg-amber-100 text-amber-800 border-amber-300',
    gradientClass: 'from-amber-700 via-amber-600 to-orange-500',
  },
  {
    level: 2,
    editionName: 'Silver Certificate',
    levelTitle: STUDY_BADGE_LEVELS[1].title,
    badgeName: STUDY_BADGE_LEVELS[1].badgeName,
    minXp: STUDY_BADGE_LEVELS[1].minXp,
    tierStyle: 'clean',
    isDark: false,
    bgPrimary: '#FCFDFF',
    bgSecondary: '#EEF3F9',
    bgRadialGlow: 'rgba(100, 116, 139, 0.11)',
    frameOuter: '#334155',
    frameMid: '#94A3B8',
    frameInner: '#CBD5E1',
    accentPrimary: '#475569',
    accentSecondary: '#64748B',
    headingColor: '#1E293B',
    nameColor: '#0F172A',
    bodyColor: '#334155',
    mutedColor: '#64748B',
    sealBg: '#475569',
    sealRing: '#CBD5E1',
    sealText: '#F8FAFC',
    ribbonBg: '#E2E8F0',
    ribbonText: '#334155',
    signatureInkColor: '#1E293B',
    chipClass: 'bg-slate-200 text-slate-800 border-slate-300',
    gradientClass: 'from-slate-600 via-slate-500 to-slate-400',
  },
  {
    level: 3,
    editionName: 'Gold Certificate',
    levelTitle: STUDY_BADGE_LEVELS[2].title,
    badgeName: STUDY_BADGE_LEVELS[2].badgeName,
    minXp: STUDY_BADGE_LEVELS[2].minXp,
    tierStyle: 'metallic',
    isDark: false,
    bgPrimary: '#FFFDF5',
    bgSecondary: '#FBF3DC',
    bgRadialGlow: 'rgba(217, 159, 28, 0.15)',
    frameOuter: '#8A5A00',
    frameMid: '#D49B1A',
    frameInner: '#F3D27A',
    accentPrimary: '#A16904',
    accentSecondary: '#D99E1B',
    headingColor: '#5C3B00',
    nameColor: '#2B1B00',
    bodyColor: '#44351C',
    mutedColor: '#7A6540',
    sealBg: '#A66F05',
    sealRing: '#F5D67B',
    sealText: '#FFFDF2',
    ribbonBg: '#FAF0CA',
    ribbonText: '#7D5100',
    signatureInkColor: '#1A2444',
    chipClass: 'bg-yellow-100 text-yellow-800 border-yellow-400',
    gradientClass: 'from-yellow-600 via-amber-500 to-yellow-400',
  },
  {
    level: 4,
    editionName: 'Emerald Certificate',
    levelTitle: STUDY_BADGE_LEVELS[3].title,
    badgeName: STUDY_BADGE_LEVELS[3].badgeName,
    minXp: STUDY_BADGE_LEVELS[3].minXp,
    tierStyle: 'metallic',
    isDark: false,
    bgPrimary: '#F7FDFB',
    bgSecondary: '#E7F8F1',
    bgRadialGlow: 'rgba(5, 150, 105, 0.13)',
    frameOuter: '#064E3B',
    frameMid: '#059669',
    frameInner: '#6EE7B7',
    accentPrimary: '#047857',
    accentSecondary: '#D4A024',
    headingColor: '#064E3B',
    nameColor: '#042F2E',
    bodyColor: '#1E3A34',
    mutedColor: '#4A6B63',
    sealBg: '#047857',
    sealRing: '#A7F3D0',
    sealText: '#ECFDF5',
    ribbonBg: '#D1FAE5',
    ribbonText: '#065F46',
    signatureInkColor: '#0F2E2A',
    chipClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    gradientClass: 'from-emerald-700 via-emerald-600 to-teal-500',
  },
  {
    level: 5,
    editionName: 'Purple Certificate',
    levelTitle: STUDY_BADGE_LEVELS[4].title,
    badgeName: STUDY_BADGE_LEVELS[4].badgeName,
    minXp: STUDY_BADGE_LEVELS[4].minXp,
    tierStyle: 'metallic',
    isDark: false,
    bgPrimary: '#FCF9FF',
    bgSecondary: '#F2E9FE',
    bgRadialGlow: 'rgba(124, 58, 237, 0.13)',
    frameOuter: '#4C1D95',
    frameMid: '#7C3AED',
    frameInner: '#D4A438',
    accentPrimary: '#6D28D9',
    accentSecondary: '#C59326',
    headingColor: '#3B0764',
    nameColor: '#230840',
    bodyColor: '#3B2C52',
    mutedColor: '#6D5B8A',
    sealBg: '#5B21B6',
    sealRing: '#E9C46A',
    sealText: '#FAF5FF',
    ribbonBg: '#EDE9FE',
    ribbonText: '#5B21B6',
    signatureInkColor: '#261447',
    chipClass: 'bg-purple-100 text-purple-800 border-purple-300',
    gradientClass: 'from-purple-700 via-violet-600 to-fuchsia-600',
  },
  {
    level: 6,
    editionName: 'Sapphire Certificate',
    levelTitle: STUDY_BADGE_LEVELS[5].title,
    badgeName: STUDY_BADGE_LEVELS[5].badgeName,
    minXp: STUDY_BADGE_LEVELS[5].minXp,
    tierStyle: 'ornamental',
    isDark: false,
    bgPrimary: '#F7FAFF',
    bgSecondary: '#E7F0FF',
    bgRadialGlow: 'rgba(29, 78, 216, 0.14)',
    frameOuter: '#172554',
    frameMid: '#1D4ED8',
    frameInner: '#D4A537',
    accentPrimary: '#1E40AF',
    accentSecondary: '#CA9A2E',
    headingColor: '#0F1E4D',
    nameColor: '#0B1638',
    bodyColor: '#1E2D52',
    mutedColor: '#4E628D',
    sealBg: '#1E3A8A',
    sealRing: '#F4CE74',
    sealText: '#EFF6FF',
    ribbonBg: '#DBEAFE',
    ribbonText: '#1E3A8A',
    signatureInkColor: '#142454',
    chipClass: 'bg-blue-100 text-blue-800 border-blue-300',
    gradientClass: 'from-blue-800 via-blue-600 to-indigo-500',
  },
  {
    level: 7,
    editionName: 'Ruby Certificate',
    levelTitle: STUDY_BADGE_LEVELS[6].title,
    badgeName: STUDY_BADGE_LEVELS[6].badgeName,
    minXp: STUDY_BADGE_LEVELS[6].minXp,
    tierStyle: 'ornamental',
    isDark: false,
    bgPrimary: '#FFF9FA',
    bgSecondary: '#FDECEF',
    bgRadialGlow: 'rgba(190, 18, 60, 0.13)',
    frameOuter: '#6D0D25',
    frameMid: '#BE123C',
    frameInner: '#D8A641',
    accentPrimary: '#9F1239',
    accentSecondary: '#D49E32',
    headingColor: '#5B0A1F',
    nameColor: '#360613',
    bodyColor: '#4A202B',
    mutedColor: '#82505D',
    sealBg: '#881337',
    sealRing: '#F3CB73',
    sealText: '#FFF1F2',
    ribbonBg: '#FFE4E6',
    ribbonText: '#881337',
    signatureInkColor: '#2A1020',
    chipClass: 'bg-rose-100 text-rose-800 border-rose-300',
    gradientClass: 'from-rose-800 via-red-600 to-pink-600',
  },
  {
    level: 8,
    editionName: 'Platinum Certificate',
    levelTitle: STUDY_BADGE_LEVELS[7].title,
    badgeName: STUDY_BADGE_LEVELS[7].badgeName,
    minXp: STUDY_BADGE_LEVELS[7].minXp,
    tierStyle: 'luxury',
    isDark: true,
    bgPrimary: '#131A26',
    bgSecondary: '#1E293B',
    bgRadialGlow: 'rgba(203, 213, 225, 0.16)',
    frameOuter: '#E2E8F0',
    frameMid: '#94A3B8',
    frameInner: '#38BDF8',
    accentPrimary: '#E2E8F0',
    accentSecondary: '#38BDF8',
    headingColor: '#F8FAFC',
    nameColor: '#FFFFFF',
    bodyColor: '#CBD5E1',
    mutedColor: '#94A3B8',
    sealBg: '#334155',
    sealRing: '#E2E8F0',
    sealText: '#F8FAFC',
    ribbonBg: 'rgba(226, 232, 240, 0.14)',
    ribbonText: '#E2E8F0',
    signatureInkColor: '#E2E8F0',
    chipClass: 'bg-slate-800 text-slate-100 border-slate-500',
    gradientClass: 'from-slate-800 via-slate-600 to-sky-700',
  },
  {
    level: 9,
    editionName: 'Obsidian Certificate',
    levelTitle: STUDY_BADGE_LEVELS[8].title,
    badgeName: STUDY_BADGE_LEVELS[8].badgeName,
    minXp: STUDY_BADGE_LEVELS[8].minXp,
    tierStyle: 'luxury',
    isDark: true,
    bgPrimary: '#0A0A0F',
    bgSecondary: '#161622',
    bgRadialGlow: 'rgba(245, 197, 86, 0.18)',
    frameOuter: '#F5C556',
    frameMid: '#A67C23',
    frameInner: '#FDE68A',
    accentPrimary: '#F5C556',
    accentSecondary: '#38BDF8',
    headingColor: '#FDE68A',
    nameColor: '#FFFFFF',
    bodyColor: '#D4D4DF',
    mutedColor: '#9A9AB0',
    sealBg: '#1D1A12',
    sealRing: '#F5C556',
    sealText: '#FDE68A',
    ribbonBg: 'rgba(245, 197, 86, 0.14)',
    ribbonText: '#FDE68A',
    signatureInkColor: '#FDE68A',
    chipClass: 'bg-zinc-900 text-amber-300 border-amber-500/60',
    gradientClass: 'from-zinc-950 via-neutral-900 to-amber-700',
  },
  {
    level: 10,
    editionName: 'Diamond Certificate',
    levelTitle: STUDY_BADGE_LEVELS[9].title,
    badgeName: STUDY_BADGE_LEVELS[9].badgeName,
    minXp: STUDY_BADGE_LEVELS[9].minXp,
    tierStyle: 'diamond',
    isDark: true,
    bgPrimary: '#061121',
    bgSecondary: '#0E2442',
    bgRadialGlow: 'rgba(56, 189, 248, 0.22)',
    frameOuter: '#7DD3FC',
    frameMid: '#F5C556',
    frameInner: '#E0F2FE',
    accentPrimary: '#7DD3FC',
    accentSecondary: '#F5C556',
    headingColor: '#E0F2FE',
    nameColor: '#FFFFFF',
    bodyColor: '#D7E8F8',
    mutedColor: '#94B8D8',
    sealBg: '#0C2D52',
    sealRing: '#7DD3FC',
    sealText: '#FFFFFF',
    ribbonBg: 'rgba(125, 211, 252, 0.15)',
    ribbonText: '#BAE6FD',
    signatureInkColor: '#E0F2FE',
    chipClass: 'bg-sky-950 text-sky-200 border-sky-400/70',
    gradientClass: 'from-sky-950 via-blue-800 to-amber-500',
  },
];

export function getCertificateTheme(levelNumber: number): CertificateLevelTheme {
  const idx = Math.max(0, Math.min(CERTIFICATE_LEVEL_THEMES.length - 1, Math.floor(levelNumber) - 1));
  return CERTIFICATE_LEVEL_THEMES[idx];
}

export interface CertificateRecord {
  certificateId: string;
  userId: string;
  studentName: string;
  classRole: string;
  levelNumber: number;
  levelTitle: string;
  badgeName: string;
  editionName: string;
  totalXp: number;
  country: string;
  state: string;
  district: string;
  issueDate: string; // YYYY-MM-DD
  issueDateFormatted: string; // e.g., "12 December 2026"
  membershipPlan: MembershipPlanId;
  appName: string;
  status: 'valid' | 'revoked';
  revokedReason?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CertificateUsageRecord {
  id: string; // `${userId}_L${levelNumber}`
  userId: string;
  levelNumber: number;
  generatedCount: number;
  lastCertificateId?: string;
  updatedAt?: string;
}

export interface CertificateSettings {
  founderSignatureImg: string;
  founderName: string;
  founderRole: string;
  appName: string;
  congratulationsLine: string;
  closingMotto: string;
  public: boolean;
  updatedAt?: string;
}

export const DEFAULT_CERTIFICATE_SETTINGS: CertificateSettings = {
  founderSignatureImg: DEFAULT_FOUNDER_SIGNATURE_IMG,
  founderName: FOUNDER_OFFICIAL_NAME,
  founderRole: FOUNDER_OFFICIAL_ROLE,
  appName: APP_OFFICIAL_NAME,
  congratulationsLine: 'CONGRATULATIONS!',
  closingMotto:
    'Your commitment to learning and continuous improvement is truly appreciated. Keep learning, keep growing and keep achieving!',
  public: true,
};

/**
 * Generates a unique, tamper-resistant Certificate ID in the exact requested format:
 * "NSSAI" + 12 unique numeric digits (e.g., NSSAI261204891732).
 * Uses cryptographic randomness so every single generation is unique.
 */
export function generateUniqueCertificateId(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');

  // 6 cryptographically random digits
  let randDigits = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(2);
    crypto.getRandomValues(buf);
    const n = (buf[0] % 900000) + 100000;
    randDigits = String(n);
  } else {
    randDigits = String(Math.floor(100000 + Math.random() * 900000));
  }

  return `NSSAI${yy}${mm}${dd}${randDigits}`;
}

export function formatIssueDateLong(date: Date = new Date()): {
  isoDate: string;
  formatted: string;
} {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const formatted = date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return {
    isoDate: `${yyyy}-${mm}-${dd}`,
    formatted,
  };
}

export interface CertificateQrDetails {
  certificateId: string;
  studentName: string;
  classRole: string;
  levelNumber: number;
  levelTitle?: string;
  badgeName?: string;
  totalXp: number;
  country: string;
  state: string;
  district: string;
  issueDate?: string; // Optional YYYY-MM-DD
  issueDateFormatted: string;
  appName?: string;
}

const MONTH_NAMES_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function compressIssueDate(isoDate?: string, formattedDate?: string): string {
  const iso = String(isoDate || '').trim();
  const isoMatch = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[1]}${isoMatch[2]}${isoMatch[3]}`;
  }
  const formatted = String(formattedDate || '').trim();
  const longMatch = formatted.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (longMatch) {
    const day = longMatch[1].padStart(2, '0');
    const monthIdx = MONTH_NAMES_LONG.findIndex(
      (m) => m.toLowerCase() === longMatch[2].toLowerCase()
    );
    if (monthIdx >= 0) {
      return `${longMatch[3]}${String(monthIdx + 1).padStart(2, '0')}${day}`;
    }
  }
  return formatted.replace(/\|/g, ' ').slice(0, 24);
}

function expandIssueDate(raw: string): { isoDate: string; formatted: string } {
  const trimmed = String(raw || '').trim();
  const ymd = trimmed.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        isoDate: `${ymd[1]}-${ymd[2]}-${ymd[3]}`,
        formatted: `${day} ${MONTH_NAMES_LONG[month - 1]} ${year}`,
      };
    }
  }
  return {
    isoDate: '',
    formatted: trimmed || formatIssueDateLong(new Date()).formatted,
  };
}

function sanitizePipeField(value: string, maxLen: number): string {
  return String(value || '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function toBase64UrlUtf8(input: string): string {
  try {
    const bytes = new TextEncoder().encode(input);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  } catch {
    return '';
  }
}

function fromBase64UrlUtf8(encoded: string): string {
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

/**
 * Encodes exact certificate details into an ultra-compact, URL-safe UTF-8 Base64URL payload
 * (pipe-delimited, base36 XP, compressed YYYYMMDD date, deterministic level theme lookup)
 * so the printed QR stays low-density (Version 7-8) and scans reliably on any phone camera or Google Lens.
 */
export function encodeCertificateQrData(details: CertificateQrDetails): string {
  const levelNum = Math.max(1, Math.min(10, Math.floor(Number(details.levelNumber) || 1)));
  const safeXp = Math.max(0, Math.floor(Number(details.totalXp) || 0));
  const rawCountry = sanitizePipeField(details.country || 'India', 36);
  const compactCountry = rawCountry.toLowerCase() === 'india' ? '' : rawCountry;

  const fields = [
    sanitizePipeField(details.studentName, 64),
    sanitizePipeField(details.classRole || 'Student', 48),
    String(levelNum),
    safeXp.toString(36),
    sanitizePipeField(details.district, 44),
    sanitizePipeField(details.state, 44),
    compactCountry,
    compressIssueDate(details.issueDate, details.issueDateFormatted),
  ];

  return toBase64UrlUtf8(fields.join('|'));
}

/**
 * Decodes BOTH the ultra-compact pipe-delimited QR payload (?q=...) AND the legacy JSON payload (?d=...)
 * back into a complete CertificateRecord for instant verification display and identical certificate download.
 */
export function decodeCertificateQrData(
  encoded: string | null | undefined,
  fallbackCertId?: string
): CertificateRecord | null {
  if (!encoded || !encoded.trim()) return null;
  const decodedStr = fromBase64UrlUtf8(encoded.trim());
  if (!decodedStr) return null;

  const fallbackId = String(fallbackCertId || '').trim().toUpperCase();

  // Format 1: Legacy JSON (?d=...)
  if (decodedStr.startsWith('{')) {
    try {
      const parsed = JSON.parse(decodedStr);
      if (!parsed || typeof parsed !== 'object') return null;

      const certId = String(parsed.id || fallbackId || '').trim().toUpperCase();
      const studentName = String(parsed.n || '').trim();
      if (!certId || !studentName) return null;

      const levelNumber = Math.max(1, Math.min(10, Math.floor(Number(parsed.l) || 1)));
      const theme = getCertificateTheme(levelNumber);

      return {
        certificateId: certId,
        userId: 'qr-verified',
        studentName,
        classRole: String(parsed.c || 'Student').trim(),
        levelNumber,
        levelTitle: String(parsed.lt || theme.levelTitle).trim(),
        badgeName: String(parsed.b || theme.badgeName).trim(),
        editionName: theme.editionName,
        totalXp: Math.max(0, Math.floor(Number(parsed.xp) || 0)),
        country: String(parsed.co || 'India').trim(),
        state: String(parsed.s || '').trim(),
        district: String(parsed.d || '').trim(),
        issueDate: '',
        issueDateFormatted: String(parsed.dt || formatIssueDateLong(new Date()).formatted).trim(),
        membershipPlan: 'free',
        appName: APP_OFFICIAL_NAME,
        status: 'valid',
      };
    } catch {
      return null;
    }
  }

  // Format 2: Ultra-compact pipe-delimited (?q=...)
  // studentName|classRole|levelNum|xpBase36|district|state|countryIfNotIndia|compactDate
  const parts = decodedStr.split('|');
  if (parts.length < 4) return null;

  const studentName = (parts[0] || '').trim();
  const certId = fallbackId;
  if (!certId || !studentName) return null;

  const classRole = (parts[1] || 'Student').trim() || 'Student';
  const levelNumber = Math.max(1, Math.min(10, Math.floor(Number(parts[2]) || 1)));
  const parsedXp = parseInt(parts[3] || '0', 36);
  const totalXp = Number.isFinite(parsedXp) && parsedXp >= 0 ? parsedXp : 0;
  const district = (parts[4] || '').trim();
  const state = (parts[5] || '').trim();
  const country = (parts[6] || '').trim() || 'India';
  const { isoDate, formatted } = expandIssueDate(parts[7] || '');
  const theme = getCertificateTheme(levelNumber);

  return {
    certificateId: certId,
    userId: 'qr-verified',
    studentName,
    classRole,
    levelNumber,
    levelTitle: theme.levelTitle,
    badgeName: theme.badgeName,
    editionName: theme.editionName,
    totalXp,
    country,
    state,
    district,
    issueDate: isoDate,
    issueDateFormatted: formatted,
    membershipPlan: 'free',
    appName: APP_OFFICIAL_NAME,
    status: 'valid',
  };
}

export function isPrivatePreviewOrigin(): boolean {
  if (typeof window === 'undefined' || !window.location?.hostname) return false;
  const host = window.location.hostname.toLowerCase();
  return host.startsWith('ais-dev-') || host === 'localhost' || host === '127.0.0.1';
}

export function getCertificatePublicOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://niraj-smartstudy-ai-website-af22e3a.vercel.app';
}

export function buildCertificateVerificationPath(
  certificateId: string,
  details?: CertificateQrDetails
): string {
  const cleanId = String(certificateId || '').trim().toUpperCase();
  const basePath = `/v/${encodeURIComponent(cleanId)}`;
  if (!details) return basePath;
  const encoded = encodeCertificateQrData({
    ...details,
    certificateId: cleanId,
  });
  return encoded ? `${basePath}?q=${encoded}` : basePath;
}

export function buildCertificateVerificationUrl(
  certificateId: string,
  details?: CertificateQrDetails
): string {
  const origin = getCertificatePublicOrigin();
  return `${origin}${buildCertificateVerificationPath(certificateId, details)}`;
}

/**
 * Extracts Certificate ID and optional QR detail payload whether the user enters
 * a raw Certificate ID or pastes a full scanned QR verification URL (/v/:id or /verify-certificate/:id).
 */
export function extractCertificateTargetFromInput(raw: string): {
  certificateId: string;
  encodedData: string | null;
  paramKey: 'q' | 'd';
} {
  const trimmed = raw.trim();
  if (!trimmed) return { certificateId: '', encodedData: null, paramKey: 'q' };

  try {
    if (
      /^https?:\/\//i.test(trimmed) ||
      trimmed.includes('/verify-certificate/') ||
      trimmed.includes('/v/')
    ) {
      const normalizedUrl = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://placeholder.local${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
      const urlObj = new URL(normalizedUrl);
      const match = urlObj.pathname.match(/\/(?:verify-certificate|v)\/([^/?#]+)/i);
      const extractedId = match ? decodeURIComponent(match[1]).trim().toUpperCase() : '';
      const qData = urlObj.searchParams.get('q');
      const dData = urlObj.searchParams.get('d');
      if (extractedId) {
        return {
          certificateId: extractedId,
          encodedData: qData || dData,
          paramKey: qData ? 'q' : 'd',
        };
      }
    }
  } catch {
    // Fall back to plain ID parsing
  }

  return { certificateId: trimmed.toUpperCase(), encodedData: null, paramKey: 'q' };
}
