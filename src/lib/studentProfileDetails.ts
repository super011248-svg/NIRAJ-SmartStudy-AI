export interface StudentProfileDetails {
  accountId: string;
  accountType: 'google' | 'guest';
  fullName: string;
  classLevel: string;
  dateOfBirth: string;
  country: string;
  state: string;
  district: string;
  bio: string;
  achievements: string;
  updatedAt: string;
}

export const INDIAN_STATES_AND_UTS: string[] = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi (NCT)',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export const CLASS_LEVEL_OPTIONS: string[] = [
  'Class 1–5 (Primary)',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10 (Board)',
  'Class 11',
  'Class 12 (Board)',
  'JEE Aspirant',
  'NEET Aspirant',
  'UPSC / State PCS',
  'SSC / Railway / Banking',
  'College / Graduate',
  'Teacher / Educator',
  'Other',
];

function getLocalKey(accountId: string): string {
  return `niraj_student_profile_details_v1_${accountId}`;
}

export function loadLocalProfileDetails(accountId: string): StudentProfileDetails | null {
  if (!accountId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getLocalKey(accountId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudentProfileDetails;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLocalProfileDetails(details: StudentProfileDetails): void {
  if (!details.accountId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getLocalKey(details.accountId), JSON.stringify(details));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchStudentProfileDetails(
  accountId: string
): Promise<StudentProfileDetails | null> {
  const local = loadLocalProfileDetails(accountId);
  if (!accountId) return local;
  try {
    const res = await fetch(`/api/profile/details?accountId=${encodeURIComponent(accountId)}`);
    if (!res.ok) return local;
    const data = (await res.json()) as { details?: StudentProfileDetails | null };
    if (data?.details) {
      saveLocalProfileDetails(data.details);
      return data.details;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveStudentProfileDetails(
  payload: Omit<StudentProfileDetails, 'updatedAt'>
): Promise<{ ok: boolean; details: StudentProfileDetails; synced: boolean }> {
  const localDraft: StudentProfileDetails = {
    ...payload,
    updatedAt: new Date().toISOString(),
  };
  saveLocalProfileDetails(localDraft);

  try {
    const res = await fetch('/api/profile/details', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as { details?: StudentProfileDetails };
      if (data?.details) {
        saveLocalProfileDetails(data.details);
        return { ok: true, details: data.details, synced: true };
      }
    }
    return { ok: true, details: localDraft, synced: false };
  } catch {
    return { ok: true, details: localDraft, synced: false };
  }
}
