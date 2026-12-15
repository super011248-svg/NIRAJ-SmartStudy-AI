import React, { createContext, useCallback, useContext, useState } from 'react';

export interface AdminUserRecord {
  id: string;
  accountType: 'google' | 'guest';
  displayName: string;
  email: string | null;
  photoURL: string | null;
  joinedAt: string;
  lastActiveAt: string;
  studyXp: number;
  dailyUsed: number;
  dailyUsageDate: string;
  quizzesCompleted: number;
  avgQuizAccuracy: number;
  streak: number;
  notesCount: number;
  daysUsingApp: number;
  badgeLevel: number;
  badgeTitle: string;
  badgeName: string;
  nextLevel: number | null;
  nextLevelTitle: string | null;
  nextLevelXp: number | null;
  xpToNextLevel: number;
  badgeProgressPercent: number;
  tier: 'guest' | 'free' | 'plus' | 'pro';
  planLabel: string;
  planStatus: string;
  planDetail: string;
  dailyLimit: number;
  isUpgraded: boolean;
  dailyTimeDate?: string;
  dailyTimeSec?: number;
  weeklyTimeSec?: number;
  monthlyTimeSec?: number;
  blocked?: boolean;
  blockedReason?: string;
}

export interface AdminDashboardStats {
  totalUsers: number;
  googleUsers: number;
  guestUsers: number;
  activeToday: number;
  freeUsers: number;
  plusUsers: number;
  proUsers: number;
  upgradedUsers: number;
  totalXp: number;
}

export interface AdminDashboardResponse {
  stats: AdminDashboardStats;
  users: AdminUserRecord[];
}

interface AdminSession {
  token: string;
  email: string;
  expiresAt: number;
  envManaged: boolean;
}

interface AdminAuthContextValue {
  session: AdminSession | null;
  isAdminAuthenticated: boolean;
  loginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  loginAdmin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => void;
  updateCredentials: (
    currentPassword: string,
    newEmail: string,
    newPassword?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  fetchAdminJson: <T>(url: string, init?: RequestInit) => Promise<T>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Held strictly in React memory (never persisted to localStorage/sessionStorage)
  const [session, setSession] = useState<AdminSession | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const isAdminAuthenticated = Boolean(session && Date.now() < session.expiresAt);

  const openLoginModal = useCallback(() => {
    setLoginModalOpen(true);
  }, []);

  const closeLoginModal = useCallback(() => {
    setLoginModalOpen(false);
  }, []);

  const logoutAdmin = useCallback(() => {
    setSession(null);
  }, []);

  const loginAdmin = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token) {
        return {
          ok: false,
          error: typeof data?.error === 'string' ? data.error : 'Invalid admin email or password.',
        };
      }
      setSession({
        token: data.token,
        email: data.email || email.trim().toLowerCase(),
        expiresAt: Number(data.expiresAt) || Date.now() + 8 * 60 * 60 * 1000,
        envManaged: Boolean(data.envManaged),
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach server. Please try again.' };
    }
  }, []);

  const fetchAdminJson = useCallback(
    async <T,>(url: string, init?: RequestInit): Promise<T> => {
      if (!session || Date.now() >= session.expiresAt) {
        setSession(null);
        throw new Error('Admin session expired. Please sign in again.');
      }
      const headers = new Headers(init?.headers || {});
      headers.set('Authorization', `Bearer ${session.token}`);
      if (init?.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setSession(null);
        throw new Error(data?.error || 'Admin session expired. Please sign in again.');
      }
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status}).`);
      }
      return data as T;
    },
    [session]
  );

  const updateCredentials = useCallback(
    async (currentPassword: string, newEmail: string, newPassword?: string) => {
      try {
        const data = await fetchAdminJson<{
          ok: boolean;
          email: string;
          token: string;
          expiresAt: number;
        }>('/api/admin/credentials', {
          method: 'POST',
          body: JSON.stringify({
            currentPassword,
            newEmail: newEmail.trim(),
            newPassword: newPassword || '',
          }),
        });
        setSession((prev) => ({
          token: data.token,
          email: data.email,
          expiresAt: data.expiresAt,
          envManaged: prev?.envManaged ?? false,
        }));
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Could not update credentials.' };
      }
    },
    [fetchAdminJson]
  );

  return (
    <AdminAuthContext.Provider
      value={{
        session,
        isAdminAuthenticated,
        loginModalOpen,
        openLoginModal,
        closeLoginModal,
        loginAdmin,
        logoutAdmin,
        updateCredentials,
        fetchAdminJson,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}
