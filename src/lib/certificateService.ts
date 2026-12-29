import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db } from '../firebase';
import { MembershipPlanId } from './membershipConfig';
import { STUDY_BADGE_LEVELS } from './studyBadges';
import {
  APP_OFFICIAL_NAME,
  CertificateRecord,
  CertificateSettings,
  CertificateUsageRecord,
  DEFAULT_CERTIFICATE_SETTINGS,
  formatIssueDateLong,
  generateUniqueCertificateId,
  getCertificateQuotaForPlan,
  getCertificateTheme,
} from './certificateConfig';

export interface GenerateCertificatePayload {
  user: User;
  activePlan: MembershipPlanId;
  studyXp: number;
  levelNumber: number;
  studentName: string;
  classRole: string;
  country: string;
  state: string;
  district: string;
}

export interface LevelQuotaStatus {
  levelNumber: number;
  used: number;
  limit: number;
  remaining: number;
  canGenerate: boolean;
}

function toIsoSafe(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val?.toDate === 'function') {
    try {
      return val.toDate().toISOString();
    } catch {
      return '';
    }
  }
  return '';
}

function mapDocToCertificate(id: string, d: Record<string, any>): CertificateRecord {
  const levelNumber = Math.max(1, Math.min(10, Number(d.levelNumber) || 1));
  const theme = getCertificateTheme(levelNumber);
  return {
    certificateId: String(d.certificateId || id),
    userId: String(d.userId || ''),
    studentName: String(d.studentName || ''),
    classRole: String(d.classRole || ''),
    levelNumber,
    levelTitle: String(d.levelTitle || theme.levelTitle),
    badgeName: String(d.badgeName || theme.badgeName),
    editionName: String(d.editionName || theme.editionName),
    totalXp: Math.max(0, Number(d.totalXp) || 0),
    country: String(d.country || 'India'),
    state: String(d.state || ''),
    district: String(d.district || ''),
    issueDate: String(d.issueDate || ''),
    issueDateFormatted: String(d.issueDateFormatted || d.issueDate || ''),
    membershipPlan:
      d.membershipPlan === 'plus' || d.membershipPlan === 'pro' ? d.membershipPlan : 'free',
    appName: String(d.appName || APP_OFFICIAL_NAME),
    status: d.status === 'revoked' ? 'revoked' : 'valid',
    revokedReason: typeof d.revokedReason === 'string' ? d.revokedReason : undefined,
    createdAt: toIsoSafe(d.createdAt),
    updatedAt: toIsoSafe(d.updatedAt),
  };
}

export function getUsageDocId(userId: string, levelNumber: number): string {
  return `${userId}_L${levelNumber}`;
}

export async function fetchUserLevelUsageMap(
  userId: string
): Promise<Record<number, CertificateUsageRecord>> {
  const map: Record<number, CertificateUsageRecord> = {};
  if (!userId) return map;

  try {
    const q = query(
      collection(db, 'certificateUsage'),
      where('userId', '==', userId),
      limit(20)
    );
    const snap = await getDocs(q);
    snap.docs.forEach((docSnap) => {
      const d = docSnap.data();
      const lvl = Number(d.levelNumber);
      if (lvl >= 1 && lvl <= 10) {
        map[lvl] = {
          id: docSnap.id,
          userId: String(d.userId || userId),
          levelNumber: lvl,
          generatedCount: Math.max(0, Number(d.generatedCount) || 0),
          lastCertificateId: typeof d.lastCertificateId === 'string' ? d.lastCertificateId : undefined,
          updatedAt: toIsoSafe(d.updatedAt),
        };
      }
    });
  } catch (err) {
    console.warn('Could not load certificate usage map:', err);
  }
  return map;
}

export async function fetchSingleLevelQuota(
  userId: string,
  levelNumber: number,
  activePlan: MembershipPlanId
): Promise<LevelQuotaStatus> {
  const limitCount = getCertificateQuotaForPlan(activePlan);
  if (!userId || limitCount <= 0) {
    return {
      levelNumber,
      used: 0,
      limit: limitCount,
      remaining: 0,
      canGenerate: false,
    };
  }

  try {
    const usageRef = doc(db, 'certificateUsage', getUsageDocId(userId, levelNumber));
    const snap = await getDoc(usageRef);
    const used = snap.exists() ? Math.max(0, Number(snap.data()?.generatedCount) || 0) : 0;
    const remaining = Math.max(0, limitCount - used);
    return {
      levelNumber,
      used,
      limit: limitCount,
      remaining,
      canGenerate: remaining > 0,
    };
  } catch {
    return {
      levelNumber,
      used: 0,
      limit: limitCount,
      remaining: limitCount,
      canGenerate: limitCount > 0,
    };
  }
}

export async function fetchUserCertificates(userId: string): Promise<CertificateRecord[]> {
  if (!userId) return [];
  try {
    const q = query(
      collection(db, 'certificates'),
      where('userId', '==', userId),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToCertificate(d.id, d.data()))
      .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
  } catch (err) {
    console.warn('Failed to fetch user certificates:', err);
    return [];
  }
}

/**
 * Generates and persists a unique certificate atomically in Firestore alongside
 * incrementing the tamper-proof per-level usage counter (`/certificateUsage/{uid}_L{level}`).
 */
export async function generateAndSaveCertificate(
  payload: GenerateCertificatePayload
): Promise<{
  certificate: CertificateRecord;
  usage: LevelQuotaStatus;
}> {
  const { user, activePlan, studyXp, levelNumber } = payload;

  if (!user?.uid) {
    throw new Error('Please sign in with Google to generate official certificates.');
  }

  const levelBadge = STUDY_BADGE_LEVELS.find((b) => b.level === levelNumber);
  if (!levelBadge) {
    throw new Error('Invalid level selected.');
  }

  if (studyXp < levelBadge.minXp) {
    throw new Error(
      `Level ${levelNumber} (${levelBadge.title}) unlocks at ${levelBadge.minXp.toLocaleString()} Study XP.`
    );
  }

  const quotaLimit = getCertificateQuotaForPlan(activePlan);
  if (quotaLimit <= 0) {
    throw new Error('Certificate generation requires a Free (Google Login), Plus, or Pro account.');
  }

  const studentName = payload.studentName.trim().slice(0, 80);
  const classRole = payload.classRole.trim().slice(0, 64);
  const country = (payload.country || 'India').trim().slice(0, 50);
  const state = payload.state.trim().slice(0, 70);
  const district = payload.district.trim().slice(0, 70);

  if (studentName.length < 2) {
    throw new Error('Please enter your Full Name (at least 2 characters).');
  }
  if (classRole.length < 2) {
    throw new Error('Please enter your Class or Role.');
  }
  if (!state) {
    throw new Error('Please select your State or Union Territory.');
  }
  if (!district) {
    throw new Error('Please select or enter your District.');
  }

  // Check current usage counter from Firestore
  const usageId = getUsageDocId(user.uid, levelNumber);
  const usageRef = doc(db, 'certificateUsage', usageId);
  const usageSnap = await getDoc(usageRef);
  const currentUsed = usageSnap.exists()
    ? Math.max(0, Number(usageSnap.data()?.generatedCount) || 0)
    : 0;

  if (currentUsed >= quotaLimit) {
    throw new Error(
      `QUOTA_EXHAUSTED:${currentUsed}:${quotaLimit}`
    );
  }

  // Generate guaranteed unique NSSAI... Certificate ID (with Firestore collision check)
  let certificateId = generateUniqueCertificateId();
  for (let attempt = 0; attempt < 5; attempt++) {
    const existingSnap = await getDoc(doc(db, 'certificates', certificateId));
    if (!existingSnap.exists()) break;
    certificateId = generateUniqueCertificateId();
  }

  const theme = getCertificateTheme(levelNumber);
  const { isoDate, formatted } = formatIssueDateLong(new Date());
  const nextUsed = currentUsed + 1;

  const certRef = doc(db, 'certificates', certificateId);
  const batch = writeBatch(db);

  // Note: ZERO private PII (no email, phone, photoURL) stored in /certificates for safe public QR verification
  batch.set(certRef, {
    certificateId,
    userId: user.uid,
    studentName,
    classRole,
    levelNumber,
    levelTitle: levelBadge.title,
    badgeName: levelBadge.badgeName,
    editionName: theme.editionName,
    totalXp: Math.max(0, Math.floor(studyXp)),
    country,
    state,
    district,
    issueDate: isoDate,
    issueDateFormatted: formatted,
    membershipPlan: activePlan === 'plus' || activePlan === 'pro' ? activePlan : 'free',
    appName: APP_OFFICIAL_NAME,
    status: 'valid',
    createdAt: serverTimestamp(),
  });

  if (usageSnap.exists()) {
    batch.update(usageRef, {
      generatedCount: nextUsed,
      lastCertificateId: certificateId,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(usageRef, {
      userId: user.uid,
      levelNumber,
      generatedCount: 1,
      lastCertificateId: certificateId,
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();

  const certificate: CertificateRecord = {
    certificateId,
    userId: user.uid,
    studentName,
    classRole,
    levelNumber,
    levelTitle: levelBadge.title,
    badgeName: levelBadge.badgeName,
    editionName: theme.editionName,
    totalXp: Math.max(0, Math.floor(studyXp)),
    country,
    state,
    district,
    issueDate: isoDate,
    issueDateFormatted: formatted,
    membershipPlan: activePlan === 'plus' || activePlan === 'pro' ? activePlan : 'free',
    appName: APP_OFFICIAL_NAME,
    status: 'valid',
    createdAt: new Date().toISOString(),
  };

  return {
    certificate,
    usage: {
      levelNumber,
      used: nextUsed,
      limit: quotaLimit,
      remaining: Math.max(0, quotaLimit - nextUsed),
      canGenerate: nextUsed < quotaLimit,
    },
  };
}

/**
 * Public verification lookup by exact Certificate ID.
 * Works completely without login!
 */
export async function verifyCertificateById(
  rawId: string
): Promise<{
  state: 'valid' | 'revoked' | 'not_found';
  certificate: CertificateRecord | null;
}> {
  const cleanId = rawId.trim().toUpperCase();
  if (!/^NSSAI[0-9]{8,16}$/.test(cleanId)) {
    return { state: 'not_found', certificate: null };
  }

  try {
    const snap = await getDoc(doc(db, 'certificates', cleanId));
    if (!snap.exists()) {
      return { state: 'not_found', certificate: null };
    }
    const cert = mapDocToCertificate(snap.id, snap.data());
    return {
      state: cert.status === 'revoked' ? 'revoked' : 'valid',
      certificate: cert,
    };
  } catch (err) {
    console.warn('Certificate verification lookup error:', err);
    return { state: 'not_found', certificate: null };
  }
}

const FOUNDER_SIGNATURE_CACHE_KEY = 'niraj_founder_signature_cache_v1';
const MAX_FIRESTORE_SIG_DATA_URL_LEN = 260_000; // ~190 KB image max — well under 1 MB Firestore limit

function readCachedSignature(): string | null {
  try {
    const val = localStorage.getItem(FOUNDER_SIGNATURE_CACHE_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function writeCachedSignature(value: string | null): void {
  try {
    if (!value) {
      localStorage.removeItem(FOUNDER_SIGNATURE_CACHE_KEY);
    } else {
      localStorage.setItem(FOUNDER_SIGNATURE_CACHE_KEY, value);
    }
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Compresses/resizes a signature image cleanly on an offscreen canvas so it stays crisp
 * for certificates while fitting comfortably inside Firestore (never wiped on server rebuilds).
 */
async function compactSignatureDataUrl(dataUrl: string): Promise<string> {
  if (typeof document === 'undefined') return dataUrl;
  if (dataUrl.length <= MAX_FIRESTORE_SIG_DATA_URL_LEN) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxW = 720;
        const maxH = 360;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        // Try transparent PNG first if small enough
        ctx.drawImage(img, 0, 0, w, h);
        const png = canvas.toDataURL('image/png');
        if (png.length <= MAX_FIRESTORE_SIG_DATA_URL_LEN) {
          resolve(png);
          return;
        }
        // Otherwise render on crisp white background as high-quality JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const jpg = canvas.toDataURL('image/jpeg', 0.88);
        resolve(jpg.length <= MAX_FIRESTORE_SIG_DATA_URL_LEN ? jpg : canvas.toDataURL('image/jpeg', 0.72));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function fetchCertificateSettings(): Promise<CertificateSettings> {
  const cachedSig = readCachedSignature();
  try {
    const snap = await getDoc(doc(db, 'certificateSettings', 'official'));
    if (!snap.exists()) {
      return {
        ...DEFAULT_CERTIFICATE_SETTINGS,
        founderSignatureImg: cachedSig || DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImg,
      };
    }
    const d = snap.data();
    const rawSig =
      typeof d.founderSignatureImg === 'string' && d.founderSignatureImg.trim()
        ? d.founderSignatureImg.trim()
        : '';
    const resolvedSig =
      rawSig || cachedSig || DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImg;
    if (resolvedSig.startsWith('data:image/')) {
      writeCachedSignature(resolvedSig);
    }
    return {
      founderSignatureImg: resolvedSig,
      founderName:
        typeof d.founderName === 'string' && d.founderName.trim()
          ? d.founderName.trim()
          : DEFAULT_CERTIFICATE_SETTINGS.founderName,
      founderRole:
        typeof d.founderRole === 'string' && d.founderRole.trim()
          ? d.founderRole.trim()
          : DEFAULT_CERTIFICATE_SETTINGS.founderRole,
      appName: APP_OFFICIAL_NAME,
      congratulationsLine:
        typeof d.congratulationsLine === 'string' && d.congratulationsLine.trim()
          ? d.congratulationsLine.trim()
          : DEFAULT_CERTIFICATE_SETTINGS.congratulationsLine,
      closingMotto:
        typeof d.closingMotto === 'string' && d.closingMotto.trim()
          ? d.closingMotto.trim()
          : DEFAULT_CERTIFICATE_SETTINGS.closingMotto,
      public: true,
      updatedAt: toIsoSafe(d.updatedAt),
    };
  } catch {
    return {
      ...DEFAULT_CERTIFICATE_SETTINGS,
      founderSignatureImg: cachedSig || DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImg,
    };
  }
}

export async function saveCertificateSettingsAdmin(
  updates: Partial<CertificateSettings>
): Promise<void> {
  const ref = doc(db, 'certificateSettings', 'official');
  const existing = await fetchCertificateSettings();
  const nextSig = updates.founderSignatureImg ?? existing.founderSignatureImg;
  if (nextSig === DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImg) {
    writeCachedSignature(null);
  } else if (nextSig && nextSig.startsWith('data:image/')) {
    writeCachedSignature(nextSig);
  }
  await setDoc(
    ref,
    {
      founderSignatureImg: nextSig,
      founderName: (updates.founderName ?? existing.founderName).trim() || DEFAULT_CERTIFICATE_SETTINGS.founderName,
      founderRole: (updates.founderRole ?? existing.founderRole).trim() || DEFAULT_CERTIFICATE_SETTINGS.founderRole,
      appName: APP_OFFICIAL_NAME,
      congratulationsLine:
        (updates.congratulationsLine ?? existing.congratulationsLine).trim() ||
        DEFAULT_CERTIFICATE_SETTINGS.congratulationsLine,
      closingMotto:
        (updates.closingMotto ?? existing.closingMotto).trim() ||
        DEFAULT_CERTIFICATE_SETTINGS.closingMotto,
      public: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function uploadFounderSignatureAdmin(
  user: User,
  dataUrl: string
): Promise<string> {
  // 1. Compact cleanly so signature fits permanently inside Firestore AND loads razor-fast
  const compactDataUrl = await compactSignatureDataUrl(dataUrl);

  // 2. Also persist on server disk (mirrored in data/certificates & .data/certificates)
  const idToken = await user.getIdToken();
  let serverUrl = '';
  try {
    const resp = await fetch('/api/certificates/upload-signature', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ imageData: compactDataUrl }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.ok && data?.url) {
      serverUrl = String(data.url);
    } else if (!resp.ok) {
      console.warn('Signature disk upload warning:', data?.error || resp.status);
    }
  } catch (err) {
    console.warn('Signature disk upload warning:', err);
  }

  // 3. Persist the durable image directly in Firestore so server restarts / container rebuilds NEVER wipe it!
  const durableSignature =
    compactDataUrl.length <= MAX_FIRESTORE_SIG_DATA_URL_LEN
      ? compactDataUrl
      : serverUrl || DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImg;

  writeCachedSignature(durableSignature);
  await saveCertificateSettingsAdmin({ founderSignatureImg: durableSignature });
  return durableSignature;
}

// --- Admin Management Functions ---

export async function fetchAllCertificatesAdmin(): Promise<CertificateRecord[]> {
  const q = query(collection(db, 'certificates'), limit(500));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => mapDocToCertificate(d.id, d.data()))
    .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
}

export async function setCertificateStatusAdmin(
  certificateId: string,
  status: 'valid' | 'revoked',
  revokedReason?: string
): Promise<void> {
  const ref = doc(db, 'certificates', certificateId);
  await updateDoc(ref, {
    status,
    revokedReason: status === 'revoked' ? (revokedReason || 'Revoked by administrator').slice(0, 200) : '',
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCertificateAdmin(certificateId: string): Promise<void> {
  await deleteDoc(doc(db, 'certificates', certificateId));
}
