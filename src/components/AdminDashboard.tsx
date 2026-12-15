import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
  Users,
  X,
  Star,
  Copy,
  Check,
  Trash2,
  ExternalLink,
  CreditCard,
  BookOpen,
  Download,
  Award,
  BarChart3,
  Sliders,
  LayoutDashboard,
  MoreHorizontal,
  ArrowUpRight,
  Home,
  Trophy,
  Bell,
  AudioLines,
  HardDrive,
} from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, limit, query } from 'firebase/firestore';
import { db, signIn } from '../firebase';
import { useAuth } from '../lib/AuthContext';
import {
  AdminDashboardResponse,
  AdminUserRecord,
  useAdminAuth,
} from '../lib/AdminAuthContext';
import { StudyBadgeEmblem } from './StudyBadgeEmblem';
import { formatDurationCompact } from '../lib/activityTracker';
import { AppRatingRecord, RATING_LABELS, computeRatingsStats } from '../lib/ratings';
import { isVerifiedOwnerUser } from '../lib/ownerConfig';
import { fetchAllPaymentRequestsAdmin } from '../lib/manualPaymentService';
import { backfillAllUsersToLeaderboardAdmin } from '../lib/leaderboardService';
import { AdminSubscriptionsPanel, SubscriptionsSubTab } from './AdminSubscriptionsPanel';
import { AdminKnowledgePanel } from './AdminKnowledgePanel';
import { AdminCertificatesPanel } from './AdminCertificatesPanel';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { AdminAppEditorPanel } from './AdminAppEditorPanel';
import { AdminLeaderboardRewardsPanel } from './AdminLeaderboardRewardsPanel';
import { AdminNotificationsPanel } from './AdminNotificationsPanel';
import { AdminVoiceManagementPanel } from './AdminVoiceManagementPanel';
import { SmartStorageDashboard } from './SmartStorageDashboard';

type FilterTab = 'all' | 'google' | 'guest' | 'upgraded' | 'blocked';
type AdminSectionTab =
  | 'overview'
  | 'voice_studio'
  | 'smart_storage'
  | 'leaderboard_rewards'
  | 'subscriptions'
  | 'notifications'
  | 'app_editor'
  | 'users'
  | 'analytics'
  | 'certificates'
  | 'knowledge'
  | 'ratings';
type StarFilter = 'all' | 5 | 4 | 3 | 2 | 1;

const SECTION_META: Record<AdminSectionTab, { label: string; shortLabel: string; subtitle: string }> = {
  overview: {
    label: 'Dashboard Home',
    shortLabel: 'Home',
    subtitle: 'Quick summary of students, pending payments, and all app controls in one place',
  },
  voice_studio: {
    label: 'AI Voice & Screen Share',
    shortLabel: 'Voices',
    subtitle: 'Change NIRAJ VOICE, manage studio voices, and control Live Screen Sharing',
  },
  smart_storage: {
    label: 'Smart Storage Manager',
    shortLabel: 'Storage',
    subtitle: 'Developer-only storage audit, cache cleanup, duplicate removal & protected backup',
  },
  leaderboard_rewards: {
    label: 'Leaderboard & Rewards',
    shortLabel: 'Rewards',
    subtitle: 'Weekly & monthly top student winners, reward plans, and Hall of Fame',
  },
  subscriptions: {
    label: 'Payments & Plans',
    shortLabel: 'Payments',
    subtitle: 'Check UPI payment proofs, activate Plus/Pro plans, and manage promo codes',
  },
  notifications: {
    label: 'Send Notifications',
    shortLabel: 'Alerts',
    subtitle: 'Send important updates with links to users and manage your own Admin Phone Alerts',
  },
  app_editor: {
    label: 'App Design & Modules',
    shortLabel: 'App Editor',
    subtitle: 'Edit home banner text, announcements, and turn study tools ON or OFF live',
  },
  users: {
    label: 'All Students',
    shortLabel: 'Students',
    subtitle: 'View Google & Guest student accounts, XP levels, and block/unblock controls',
  },
  analytics: {
    label: 'Usage & Quiz Reports',
    shortLabel: 'Reports',
    subtitle: 'See daily active students, study time, and quiz scores',
  },
  certificates: {
    label: 'Certificates',
    shortLabel: 'Certificates',
    subtitle: 'View issued student certificates and QR verification records',
  },
  knowledge: {
    label: 'Teach NIRAJ AI',
    shortLabel: 'AI Facts',
    subtitle: 'Save permanent verified facts that NIRAJ AI always remembers',
  },
  ratings: {
    label: 'Student Reviews',
    shortLabel: 'Reviews',
    subtitle: 'Read 5-star student ratings and manage feedback',
  },
};

const VERIFIED_FIRESTORE_ADMIN_EMAILS = new Set([
  'mahaveerprasad9125425127@gmail.com',
  'nirajsmartstudy.ai@gmail.com',
  'nirajsmartstudi.ai@gmail.com',
  'nirajkannaujiya920@gmail.com',
]);

function formatShortDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatRelativeActive(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  const diffMin = Math.floor((Date.now() - ms) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export const AdminGateView: React.FC<{ title?: string }> = ({
  title = 'Admin Studio Sign In',
}) => {
  const { loginAdmin } = useAdminAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both admin email and password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const result = await loginAdmin(email, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error || 'Invalid admin email or password.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0f1117] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">{title}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                NIRAJ SmartStudy AI · Administrator Verification
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            Back to App
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="gate-admin-email"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Admin Email
            </label>
            <div className="relative">
              <Mail
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                id="gate-admin-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter admin email"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="gate-admin-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                id="gate-admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {submitting ? 'Verifying...' : 'Open Admin Studio'}
          </button>
        </form>
      </div>
    </div>
  );
};

export const AdminDashboard: React.FC = () => {
  const {
    session,
    isAdminAuthenticated,
    logoutAdmin,
    fetchAdminJson,
    updateCredentials,
  } = useAdminAuth();
  const { user: firebaseUser } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [activeSection, setActiveSection] = useState<AdminSectionTab>(() => {
    const rawTab = typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('tab')
      : null;
    if (rawTab && rawTab in SECTION_META) return rawTab as AdminSectionTab;
    return 'overview';
  });
  const [subscriptionsSubTab, setSubscriptionsSubTab] = useState<SubscriptionsSubTab>('queue');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && tabParam in SECTION_META) {
      setActiveSection(tabParam as AdminSectionTab);
    }
  }, [searchParams]);

  // App Ratings & Reviews state
  const [ratings, setRatings] = useState<AppRatingRecord[]>([]);
  const [ratingStarFilter, setRatingStarFilter] = useState<StarFilter>('all');
  const [ratingSearch, setRatingSearch] = useState('');
  const [selectedRating, setSelectedRating] = useState<AppRatingRecord | null>(null);
  const [copiedRatingId, setCopiedRatingId] = useState<string | null>(null);
  const [deletingRatingId, setDeletingRatingId] = useState<string | null>(null);

  // Credentials update modal
  const [showCredsModal, setShowCredsModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newEmail, setNewEmail] = useState(session?.email || '');
  const [newPassword, setNewPassword] = useState('');
  const [credsBusy, setCredsBusy] = useState(false);
  const [credsMsg, setCredsMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [cloudConnecting, setCloudConnecting] = useState(false);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);

  const fbEmail = firebaseUser?.email?.toLowerCase() || '';
  const isFirestoreAdmin = Boolean(
    firebaseUser?.emailVerified && VERIFIED_FIRESTORE_ADMIN_EMAILS.has(fbEmail)
  );
  const isOwnerVerified = isVerifiedOwnerUser(firebaseUser);

  useEffect(() => {
    if (!isAdminAuthenticated || !isFirestoreAdmin) return;
    fetchAllPaymentRequestsAdmin()
      .then((reqs) => {
        const cnt = reqs.filter((r) => r.status === 'pending' || r.status === 'under_review').length;
        setPendingPaymentsCount(cnt);
      })
      .catch(() => {});
    // Keep public All-Users XP Leaderboard synced with all registered & guest accounts
    void backfillAllUsersToLeaderboardAdmin();
  }, [isAdminAuthenticated, isFirestoreAdmin]);

  const loadDashboard = useCallback(
    async (isManual = false) => {
      if (!isAdminAuthenticated) return;
      if (isManual) setRefreshing(true);
      else setLoading((prev) => (data ? prev : true));
      setError(null);

      try {
        // When signed in as a verified Firestore admin, fetch ALL Google users & Guest sessions across every device
        if (isFirestoreAdmin) {
          try {
            const toIso = (val: any): string | undefined => {
              if (typeof val === 'string' && Number.isFinite(Date.parse(val))) {
                return new Date(val).toISOString();
              }
              if (val && typeof val.toDate === 'function') {
                return val.toDate().toISOString();
              }
              return undefined;
            };

            const [usersResult, guestsResult, blockedResult, ratingsResult] =
              await Promise.allSettled([
                getDocs(query(collection(db, 'users'), limit(250))),
                getDocs(query(collection(db, 'guestSessions'), limit(250))),
                getDocs(query(collection(db, 'blockedUsers'), limit(250))),
                getDocs(query(collection(db, 'appRatings'), limit(250))),
              ]);

            if (ratingsResult.status === 'fulfilled') {
              const loadedRatings: AppRatingRecord[] = ratingsResult.value.docs.map((d) => {
                const r = d.data();
                const createdMs =
                  typeof r.createdAt?.toDate === 'function'
                    ? r.createdAt.toDate().getTime()
                    : typeof r.createdAt?.seconds === 'number'
                      ? r.createdAt.seconds * 1000
                      : typeof r.createdAt === 'string' && Number.isFinite(Date.parse(r.createdAt))
                        ? Date.parse(r.createdAt)
                        : 0;
                return {
                  id: d.id,
                  userId: String(r.userId || ''),
                  accountType: r.accountType === 'guest' ? 'guest' : 'google',
                  userName: String(r.userName || 'Student'),
                  userEmail: typeof r.userEmail === 'string' ? r.userEmail : null,
                  rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
                  review: typeof r.review === 'string' ? r.review : '',
                  createdAtMs: createdMs,
                };
              });
              loadedRatings.sort((a, b) => b.createdAtMs - a.createdAtMs);
              setRatings(loadedRatings);
            }

            const blockedMap = new Map<string, { blocked: boolean; reason: string }>();
            if (blockedResult.status === 'fulfilled') {
              blockedResult.value.docs.forEach((d) => {
                const b = d.data();
                blockedMap.set(String(b.userId || d.id), {
                  blocked: Boolean(b.blocked),
                  reason: typeof b.reason === 'string' ? b.reason : '',
                });
              });
            }

            const cloudRecords: Record<string, unknown>[] = [];

            if (usersResult.status === 'fulfilled') {
              usersResult.value.docs.forEach((d) => {
                const u = d.data();
                const id = String(u.uid || d.id);
                const blockInfo = blockedMap.get(id);
                const quizzesCompleted = Number(u.quizzesCompleted) || 0;
                const accuracySum = Number(u.quizAccuracySum) || 0;
                cloudRecords.push({
                  id,
                  accountType: 'google',
                  displayName: u.displayName || 'Student',
                  email: u.email || null,
                  photoURL: u.photoURL || null,
                  joinedAt: toIso(u.joinedAt) || toIso(u.lastActive) || new Date().toISOString(),
                  lastActiveAt: toIso(u.lastActive) || new Date().toISOString(),
                  studyXp: Number(u.totalPoints) || 0,
                  dailyUsed: Number(u.dailyUsageCount) || 0,
                  dailyUsageDate: typeof u.dailyUsageDate === 'string' ? u.dailyUsageDate : undefined,
                  dailyTimeDate: typeof u.dailyTimeDate === 'string' ? u.dailyTimeDate : undefined,
                  dailyTimeSec: Number(u.dailyTimeSec) || 0,
                  weeklyTimeSec: Number(u.weeklyTimeSec) || 0,
                  monthlyTimeSec: Number(u.monthlyTimeSec) || 0,
                  blocked: Boolean(blockInfo?.blocked),
                  blockedReason: blockInfo?.reason || '',
                  quizzesCompleted,
                  avgQuizAccuracy:
                    quizzesCompleted > 0 ? Math.round(accuracySum / quizzesCompleted) : 0,
                  streak: Number(u.streak) || 1,
                });
              });
            }

            if (guestsResult.status === 'fulfilled') {
              guestsResult.value.docs.forEach((d) => {
                const g = d.data();
                const id = String(g.guestId || d.id);
                const blockInfo = blockedMap.get(id);
                cloudRecords.push({
                  id,
                  accountType: 'guest',
                  displayName: g.displayName || 'Guest Student',
                  email: null,
                  photoURL: null,
                  joinedAt: toIso(g.joinedAt) || toIso(g.lastActive) || new Date().toISOString(),
                  lastActiveAt: toIso(g.lastActive) || new Date().toISOString(),
                  studyXp: Number(g.studyXp) || 0,
                  dailyUsed: Number(g.dailyUsageCount) || 0,
                  dailyUsageDate: typeof g.dailyUsageDate === 'string' ? g.dailyUsageDate : undefined,
                  dailyTimeDate: typeof g.dailyTimeDate === 'string' ? g.dailyTimeDate : undefined,
                  dailyTimeSec: Number(g.dailyTimeSec) || 0,
                  weeklyTimeSec: Number(g.weeklyTimeSec) || 0,
                  monthlyTimeSec: Number(g.monthlyTimeSec) || 0,
                  blocked: Boolean(blockInfo?.blocked),
                  blockedReason: blockInfo?.reason || '',
                  quizzesCompleted: Number(g.quizzesCompleted) || 0,
                  avgQuizAccuracy: Number(g.avgQuizAccuracy) || 0,
                  streak: Number(g.streak) || 1,
                  notesCount: Number(g.notesCount) || 0,
                });
              });
            }

            if (cloudRecords.length > 0) {
              const merged = await fetchAdminJson<AdminDashboardResponse>(
                '/api/admin/sync-firestore',
                {
                  method: 'POST',
                  body: JSON.stringify({ users: cloudRecords }),
                }
              );
              setData(merged);
              return;
            }
          } catch {
            // Fall through to standard admin server directory
          }
        }

        const resp = await fetchAdminJson<AdminDashboardResponse>('/api/admin/users');
        setData(resp);
      } catch (err: any) {
        setError(err?.message || 'Failed to load admin analytics.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAdminAuthenticated, isFirestoreAdmin, fetchAdminJson]
  );

  const handleConnectAdminGoogle = async () => {
    setCloudConnecting(true);
    setError(null);
    try {
      await signIn();
    } catch (err: any) {
      setError(err?.message || 'Could not sign in with Google.');
    } finally {
      setCloudConnecting(false);
    }
  };

  useEffect(() => {
    if (!isAdminAuthenticated) return;
    loadDashboard(false);
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        loadDashboard(true);
      }
    };
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [isAdminAuthenticated, loadDashboard]);

  const blockedCount = useMemo(
    () => (data?.users || []).filter((u) => Boolean(u.blocked)).length,
    [data?.users]
  );

  const ratingsStats = useMemo(() => computeRatingsStats(ratings), [ratings]);

  const filteredRatings = useMemo(() => {
    const q = ratingSearch.trim().toLowerCase();
    return ratings.filter((r) => {
      if (ratingStarFilter !== 'all' && r.rating !== ratingStarFilter) return false;
      if (!q) return true;
      return (
        r.userName.toLowerCase().includes(q) ||
        (r.userEmail || '').toLowerCase().includes(q) ||
        r.userId.toLowerCase().includes(q) ||
        r.review.toLowerCase().includes(q)
      );
    });
  }, [ratings, ratingStarFilter, ratingSearch]);

  const handleCopyRating = async (r: AppRatingRecord) => {
    const text = [
      `Rating: ${r.rating}/5 Stars (${Math.round((r.rating / 5) * 100)}%)`,
      `User: ${r.userName} (${r.accountType === 'google' ? r.userEmail || 'Google' : `Guest · ${r.userId}`})`,
      `Review: ${r.review || 'No written review'}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRatingId(r.id);
      window.setTimeout(() => {
        setCopiedRatingId((prev) => (prev === r.id ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDeleteRating = async (ratingId: string) => {
    if (!isFirestoreAdmin) return;
    setDeletingRatingId(ratingId);
    try {
      await deleteDoc(doc(db, 'appRatings', ratingId));
      setRatings((prev) => prev.filter((item) => item.id !== ratingId));
      setSelectedRating((prev) => (prev?.id === ratingId ? null : prev));
    } catch {
      setError('Could not delete rating. Please try again.');
    } finally {
      setDeletingRatingId(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const list = data?.users || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((u) => {
      if (filterTab === 'google' && u.accountType !== 'google') return false;
      if (filterTab === 'guest' && u.accountType !== 'guest') return false;
      if (filterTab === 'upgraded' && !u.isUpgraded) return false;
      if (filterTab === 'blocked' && !u.blocked) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        u.badgeTitle.toLowerCase().includes(q) ||
        u.planLabel.toLowerCase().includes(q)
      );
    });
  }, [data?.users, filterTab, searchQuery]);

  const handleExportUsersCsv = () => {
    const rows = [
      ['User ID', 'Account Type', 'Name', 'Email', 'Level', 'XP', 'Plan', 'Daily Calls', 'Blocked', 'Joined At'],
      ...filteredUsers.map((u) => [
        u.id,
        u.accountType,
        u.displayName,
        u.email || '',
        `Level ${u.badgeLevel} (${u.badgeTitle})`,
        String(u.studyXp),
        u.planLabel,
        `${u.dailyUsed}/${u.dailyLimit}`,
        u.blocked ? 'Yes' : 'No',
        u.joinedAt,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NIRAJ-SmartStudy-AI-Users-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!isAdminAuthenticated) {
    return <AdminGateView />;
  }

  const stats = data?.stats || {
    totalUsers: 0,
    googleUsers: 0,
    guestUsers: 0,
    activeToday: 0,
    freeUsers: 0,
    plusUsers: 0,
    proUsers: 0,
    upgradedUsers: 0,
    totalXp: 0,
  };

  const googlePct =
    stats.totalUsers > 0 ? Math.round((stats.googleUsers / stats.totalUsers) * 100) : 0;

  const handleCredsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredsBusy(true);
    setCredsMsg(null);
    const res = await updateCredentials(currentPassword, newEmail, newPassword);
    setCredsBusy(false);
    if (!res.ok) {
      setCredsMsg({ type: 'err', text: res.error || 'Could not update credentials.' });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setCredsMsg({ type: 'ok', text: 'Admin credentials updated securely.' });
  };

  const openSection = (section: AdminSectionTab, sub?: SubscriptionsSubTab) => {
    if (sub) setSubscriptionsSubTab(sub);
    setActiveSection(section);
    setMobileMoreOpen(false);
  };

  const openCredentialsModal = () => {
    setNewEmail(session?.email || '');
    setCurrentPassword('');
    setNewPassword('');
    setCredsMsg(null);
    setMobileMoreOpen(false);
    setShowCredsModal(true);
  };

  const sidebarNavGroups: Array<{
    group: string;
    items: Array<{
      id: AdminSectionTab;
      label: string;
      icon: React.FC<{ size?: number; className?: string }>;
      count?: number;
      highlight?: boolean;
    }>;
  }> = [
    {
      group: 'Control Center',
      items: [
        { id: 'overview', label: 'Dashboard Home', icon: LayoutDashboard },
        { id: 'voice_studio', label: 'AI Voice & Screen Share', icon: AudioLines },
        { id: 'smart_storage', label: 'Smart Storage', icon: HardDrive },
        {
          id: 'subscriptions',
          label: 'Payments & Plans',
          icon: CreditCard,
          count: pendingPaymentsCount > 0 ? pendingPaymentsCount : undefined,
          highlight: pendingPaymentsCount > 0,
        },
        { id: 'notifications', label: 'Send Notifications', icon: Bell },
        { id: 'leaderboard_rewards', label: 'Leaderboard & Rewards', icon: Trophy },
        { id: 'app_editor', label: 'App Design & Modules', icon: Sliders },
      ],
    },
    {
      group: 'Students & Data',
      items: [
        { id: 'users', label: 'All Students', icon: Users, count: stats.totalUsers || undefined },
        { id: 'analytics', label: 'Usage & Quiz Reports', icon: BarChart3 },
        { id: 'certificates', label: 'Certificates', icon: Award },
        { id: 'knowledge', label: 'Teach NIRAJ AI', icon: BookOpen },
        { id: 'ratings', label: 'Student Reviews', icon: Star, count: ratingsStats.total || undefined },
      ],
    },
  ];

  const currentMeta = SECTION_META[activeSection];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0d1017] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Fixed Sidebar Shell (Epic App-Like Admin Studio) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30 bg-white dark:bg-[#131620] border-r border-slate-200 dark:border-slate-800">
        {/* Brand Header */}
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck size={19} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
              NIRAJ Admin Studio
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              SmartStudy AI Control
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {sidebarNavGroups.map((grp) => (
            <div key={grp.group} className="space-y-1">
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {grp.group}
              </p>
              {grp.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openSection(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon size={16} className="shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span
                        className={`text-[11px] font-bold tabular-nums shrink-0 ${
                          active
                            ? 'text-white/90'
                            : item.highlight
                              ? 'px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px]'
                              : 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Utility Actions */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
          >
            <Home size={15} />
            <span>Back to Study App</span>
          </button>
          <button
            type="button"
            onClick={openCredentialsModal}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
          >
            <KeyRound size={15} />
            <span>Admin Credentials</span>
          </button>
          <button
            type="button"
            onClick={() => {
              logoutAdmin();
              navigate('/');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
          >
            <LogOut size={15} />
            <span>Exit Admin Studio</span>
          </button>
        </div>
      </aside>

      {/* Main App Workspace */}
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col min-h-screen">
        {/* Sticky Workspace Header */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#131620]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/settings')}
                aria-label="Return to app"
                className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <ArrowLeft size={18} />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                  <span className="font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                    Admin Studio
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">/</span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400 truncate">
                    {currentMeta.label}
                  </span>
                </div>
                <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {currentMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => loadDashboard(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b1f2a] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              {activeSection !== 'subscriptions' ? (
                <button
                  type="button"
                  onClick={() => openSection('subscriptions', 'queue')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <ShieldCheck size={14} />
                  <span className="hidden sm:inline">Verify Payments</span>
                  <span className="sm:hidden">Verify</span>
                  {pendingPaymentsCount > 0 && (
                    <span className="ml-0.5 tabular-nums font-black">({pendingPaymentsCount})</span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openSection('app_editor')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <Sliders size={14} />
                  <span>App Editor</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-24 lg:pb-10 space-y-5">
          {/* Cloud Sync Notice when viewing Admin while signed into a non-admin Google/Guest account */}
          {!isFirestoreAdmin && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200">
              <div className="text-xs sm:text-sm">
                <p className="font-semibold">
                  Cross-device Cloud Database Sync requires your Admin Google account
                </p>
                <p className="text-amber-700 dark:text-amber-300/80 mt-0.5">
                  Sign in with <span className="font-medium">mahaveerprasad9125425127@gmail.com</span> or{' '}
                  <span className="font-medium">nirajkannaujiya920@gmail.com</span> to unlock live Payment Verification, App Editor publishing, and multi-device sync.
                </p>
              </div>
              <button
                type="button"
                onClick={handleConnectAdminGoogle}
                disabled={cloudConnecting}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {cloudConnecting ? 'Connecting...' : 'Connect Admin Google'}
              </button>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => loadDashboard(true)}
                className="text-xs font-semibold underline whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* SECTION 0: EXECUTIVE OVERVIEW HOME */}
          {activeSection === 'overview' && (
            <div className="space-y-5">
              {/* Overview Heading */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    NIRAJ SmartStudy AI · Control Center
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Signed in as {session?.email} · Live multi-device platform workspace
                  </p>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Active today:{' '}
                  <span className="font-bold text-slate-900 dark:text-white">{stats.activeToday}</span>
                  {' · '}
                  Combined XP:{' '}
                  <span className="font-bold text-slate-900 dark:text-white">
                    {stats.totalXp.toLocaleString()}
                  </span>
                </p>
              </div>

              {/* 4 Primary Executive KPI Cards */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <button
                  type="button"
                  onClick={() => openSection('users')}
                  className="text-left bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 hover:border-indigo-400 rounded-2xl p-4 sm:p-5 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Platform Users
                  </p>
                  <p className="mt-2 text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-slate-900 dark:text-white">
                    {loading ? '—' : stats.totalUsers.toLocaleString()}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {stats.googleUsers} Google ({googlePct}%) · {stats.guestUsers} Guest
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => openSection('subscriptions', 'queue')}
                  className={`text-left bg-white dark:bg-[#161922] border rounded-2xl p-4 sm:p-5 transition-colors ${
                    pendingPaymentsCount > 0
                      ? 'border-amber-300 dark:border-amber-800/80 hover:border-amber-500'
                      : 'border-slate-200 dark:border-slate-800 hover:border-emerald-400'
                  }`}
                >
                  <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                    Payment Verification Queue
                  </p>
                  <p className="mt-2 text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-slate-900 dark:text-white">
                    {pendingPaymentsCount}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {pendingPaymentsCount > 0 ? 'Tap to verify UPI proofs' : 'All submissions reviewed'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => openSection('subscriptions', 'grant')}
                  className="text-left bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 hover:border-emerald-400 rounded-2xl p-4 sm:p-5 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Upgraded Plus &amp; Pro
                  </p>
                  <p className="mt-2 text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400">
                    {loading ? '—' : stats.upgradedUsers.toLocaleString()}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {stats.plusUsers} Plus · {stats.proUsers} Pro · {stats.freeUsers} Free
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => openSection('ratings')}
                  className="text-left bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 hover:border-amber-400 rounded-2xl p-4 sm:p-5 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Student App Rating
                  </p>
                  <p className="mt-2 text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-amber-500">
                    {ratingsStats.total > 0 ? `${ratingsStats.average.toFixed(1)}/5` : '—'}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {ratingsStats.averagePercent}% satisfaction · {ratingsStats.total} reviews
                  </p>
                </button>
              </section>

              {/* App Studio Quick Module Launcher */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Admin Studio Modules
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Tap any studio workspace to open
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {[
                    {
                      title: 'XP Leaderboard & Rewards Center',
                      desc: 'Weekly Top 3, Monthly Top 10, Overall Dual PRO+PLUS rewards, IST scheduler, Hall of Fame, CMS, RBAC & Audit Log.',
                      icon: Trophy,
                      accent: 'bg-amber-500',
                      meta: 'Luxury Control Center · IST',
                      action: () => openSection('leaderboard_rewards'),
                    },
                    {
                      title: 'Payment Verification',
                      desc: 'Audit UPI screenshots, detect duplicate UTRs, approve/reject, configure QR, promo codes & pricing.',
                      icon: ShieldCheck,
                      accent: 'bg-emerald-600',
                      meta: pendingPaymentsCount > 0 ? `${pendingPaymentsCount} pending review` : 'Queue up to date',
                      action: () => openSection('subscriptions', 'queue'),
                    },
                    {
                      title: 'App Creator & Live Editor',
                      desc: 'Edit app branding, home hero text, live announcements, toggle study modules ON/OFF with mobile preview.',
                      icon: Sliders,
                      accent: 'bg-violet-600',
                      meta: 'Live Firestore sync',
                      action: () => openSection('app_editor'),
                    },
                    {
                      title: 'Users Directory & Profiles',
                      desc: 'Inspect Google & Guest students, study XP, daily limits, block/unblock controls, and CSV export.',
                      icon: Users,
                      accent: 'bg-blue-600',
                      meta: `${stats.totalUsers} total accounts`,
                      action: () => openSection('users'),
                    },
                    {
                      title: 'Analytics & Quiz Monitor',
                      desc: 'Track active study duration, quiz completion accuracy, and platform engagement metrics.',
                      icon: BarChart3,
                      accent: 'bg-sky-600',
                      meta: `${stats.activeToday} active today`,
                      action: () => openSection('analytics'),
                    },
                    {
                      title: 'Certificates & Verification',
                      desc: 'Inspect issued QR-verified student certificates, verify IDs, and manage official credentials.',
                      icon: Award,
                      accent: 'bg-amber-600',
                      meta: 'Official QR registry',
                      action: () => openSection('certificates'),
                    },
                    {
                      title: 'AI Knowledge & Ratings',
                      desc: 'Teach permanent custom facts to NIRAJ AI or moderate 5-star student ratings and reviews.',
                      icon: BookOpen,
                      accent: 'bg-indigo-600',
                      meta: `${ratingsStats.total} student reviews`,
                      action: () => openSection('knowledge'),
                    },
                    {
                      title: 'AI Voice Studio & Screen Share',
                      desc: 'Change NIRAJ VOICE Founder sample or studio tone, manage voices, and control Live Screen Sharing.',
                      icon: AudioLines,
                      accent: 'bg-sky-600',
                      meta: 'Founder Voice + 24 Studio Voices',
                      action: () => openSection('voice_studio'),
                    },
                    {
                      title: 'Smart Storage Manager',
                      desc: 'Developer-only storage audit, automatic cache optimization, duplicate cleanup & JSON backup.',
                      icon: HardDrive,
                      accent: 'bg-slate-700',
                      meta: 'Developer Admin Only',
                      action: () => openSection('smart_storage'),
                    },
                    {
                      title: 'App Notifications & Links',
                      desc: 'Broadcast live app notifications with links to all users’ Bell icon & control Developer Phone alerts.',
                      icon: Bell,
                      accent: 'bg-rose-600',
                      meta: 'Live push & bell control',
                      action: () => openSection('notifications'),
                    },
                  ].map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.title}
                        type="button"
                        onClick={card.action}
                        className="group text-left bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 hover:border-indigo-400 rounded-2xl p-5 transition-colors flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className={`w-10 h-10 rounded-xl ${card.accent} text-white flex items-center justify-center shrink-0`}>
                            <Icon size={19} />
                          </div>
                          <ArrowUpRight
                            size={16}
                            className="text-slate-400 group-hover:text-indigo-500 transition-colors shrink-0"
                          />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {card.title}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {card.desc}
                          </p>
                        </div>
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                          {card.meta}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* SECTION 0A: AI VOICE STUDIO, FOUNDER VOICE & SCREEN SHARING CONTROLS */}
          {activeSection === 'voice_studio' && <AdminVoiceManagementPanel />}

          {/* SECTION 0A-2: DEVELOPER-ONLY SMART STORAGE MANAGEMENT */}
          {activeSection === 'smart_storage' && <SmartStorageDashboard />}

          {/* SECTION 0B: ULTIMATE LUXURY XP LEADERBOARD & MEMBERSHIP REWARDS CONTROL CENTER */}
          {activeSection === 'leaderboard_rewards' && (
            <AdminLeaderboardRewardsPanel
              knownUsers={data?.users || []}
              isFirestoreAdmin={isFirestoreAdmin}
            />
          )}

          {/* SECTION 0C: APP NOTIFICATIONS BROADCAST & DEVELOPER PHONE ALERTS */}
          {activeSection === 'notifications' && (
            <AdminNotificationsPanel
              isFirestoreAdmin={isFirestoreAdmin}
              adminEmail={firebaseUser?.email || session?.email || 'Admin'}
            />
          )}

          {/* SECTION 1: LIVE USAGE ANALYTICS & QUIZ ACTIVITY MONITOR */}
          {activeSection === 'analytics' && (
            <AdminAnalyticsPanel
              users={data?.users || []}
              isFirestoreAdmin={isFirestoreAdmin}
            />
          )}

          {/* SECTION 2: PAYMENT VERIFICATION, PLANS, CREDITS, COUPONS & AUDIT */}
          {activeSection === 'subscriptions' && (
            <AdminSubscriptionsPanel
              isFirestoreAdmin={isFirestoreAdmin}
              adminEmail={firebaseUser?.email || session?.email || 'admin'}
              onPendingCountChange={setPendingPaymentsCount}
              initialSubTab={subscriptionsSubTab}
            />
          )}

          {/* SECTION 3: LIVE APP CREATOR & EDITOR STUDIO */}
          {activeSection === 'app_editor' && (
            <AdminAppEditorPanel
              isFirestoreAdmin={isFirestoreAdmin}
              adminEmail={firebaseUser?.email || session?.email || 'admin'}
              onJumpToPlansEditor={() => openSection('subscriptions', 'plans')}
              onJumpToCoupons={() => openSection('subscriptions', 'coupons')}
              onJumpToCertificates={() => openSection('certificates')}
              onJumpToKnowledge={() => openSection('knowledge')}
            />
          )}

          {/* SECTION 4: CERTIFICATES & VERIFICATION AUDIT */}
          {activeSection === 'certificates' && (
            <AdminCertificatesPanel
              isFirestoreAdmin={isFirestoreAdmin}
              adminEmail={firebaseUser?.email || session?.email || 'admin'}
            />
          )}

          {/* SECTION 5: PERMANENT OWNER-TAUGHT AI KNOWLEDGE BASE */}
          {activeSection === 'knowledge' && (
            <AdminKnowledgePanel isOwnerVerified={isOwnerVerified} />
          )}

          {/* SECTION 6: RATINGS & REVIEWS ANALYTICS */}
          {activeSection === 'ratings' && (
            <section className="space-y-4">
              {/* Average Rating & Star Percentage Breakdown */}
              <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-4 text-center md:text-left space-y-2 md:border-r md:border-slate-100 dark:md:border-slate-800 md:pr-6">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Average App Rating
                  </p>
                  <div className="flex items-baseline justify-center md:justify-start gap-2">
                    <span className="text-4xl font-black tracking-tight tabular-nums text-slate-900 dark:text-white">
                      {ratingsStats.total > 0 ? ratingsStats.average.toFixed(1) : '0.0'}
                    </span>
                    <span className="text-sm font-semibold text-slate-400">/ 5.0</span>
                  </div>
                  <div className="flex items-center justify-center md:justify-start gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={18}
                        className={
                          star <= Math.round(ratingsStats.average)
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-200 dark:text-slate-700'
                        }
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1 text-xs tabular-nums">
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      {ratingsStats.averagePercent}% Average Rating
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {ratingsStats.total} {ratingsStats.total === 1 ? 'Review' : 'Reviews'}
                    </span>
                  </div>
                </div>

                <div className="md:col-span-8 space-y-2">
                  {ratingsStats.breakdown.map((row) => (
                    <div key={row.star} className="flex items-center gap-3 text-xs tabular-nums">
                      <button
                        type="button"
                        onClick={() =>
                          setRatingStarFilter((prev) =>
                            prev === row.star ? 'all' : (row.star as StarFilter)
                          )
                        }
                        className="inline-flex items-center gap-1 w-12 font-bold text-slate-700 dark:text-slate-200 hover:text-amber-600 shrink-0"
                      >
                        <span>{row.star}</span>
                        <Star size={12} className="text-amber-400 fill-amber-400" />
                      </button>
                      <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-400 transition-all duration-300"
                          style={{ width: `${row.percent}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-semibold text-slate-700 dark:text-slate-200">
                        {row.percent}%
                      </span>
                      <span className="w-8 text-right text-slate-400">({row.count})</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Ratings List Container */}
              <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#101319] rounded-xl overflow-x-auto">
                    {(['all', 5, 4, 3, 2, 1] as const).map((starVal) => (
                      <button
                        key={String(starVal)}
                        type="button"
                        onClick={() => setRatingStarFilter(starVal)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          ratingStarFilter === starVal
                            ? 'bg-white dark:bg-[#1d2230] text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {starVal === 'all' ? `All (${ratingsStats.total})` : `${starVal} ★`}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full md:w-72">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      type="search"
                      value={ratingSearch}
                      onChange={(e) => setRatingSearch(e.target.value)}
                      placeholder="Search reviewer name or review..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {filteredRatings.length === 0 ? (
                  <div className="py-14 px-6 text-center space-y-2">
                    <Star size={28} className="mx-auto text-amber-400" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {ratings.length === 0 ? 'No user ratings submitted yet' : 'No matching ratings found'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                      {!isFirestoreAdmin
                        ? 'Connect your Admin Google account above to load all user ratings and reviews from the cloud.'
                        : 'When users submit 5-star ratings and reviews from Rate Us (Support Developer), they will appear here automatically.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredRatings.map((r, idx) => {
                      const pct = Math.round((r.rating / 5) * 100);
                      return (
                        <button
                          key={`${r.id || 'rating'}-${idx}`}
                          type="button"
                          onClick={() => setSelectedRating(r)}
                          className="w-full text-left px-4 sm:px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                data-no-translate="true"
                                translate="no"
                                className="text-sm font-bold text-slate-900 dark:text-white truncate notranslate"
                              >
                                {r.userName}
                              </span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  r.accountType === 'google'
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {r.accountType === 'google' ? 'Google' : 'Guest'}
                              </span>
                              <span className="text-slate-300 dark:text-slate-600">·</span>
                              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                {r.createdAtMs
                                  ? new Date(r.createdAtMs).toLocaleDateString('en-IN', {
                                      day: 'numeric',
                                      month: 'short',
                                      year: 'numeric',
                                    })
                                  : 'Recent'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                              {r.review ? r.review : 'Star rating submitted (no written message).'}
                            </p>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  size={14}
                                  className={
                                    star <= r.rating
                                      ? 'text-amber-400 fill-amber-400'
                                      : 'text-slate-200 dark:text-slate-700'
                                  }
                                />
                              ))}
                              <span className="ml-1.5 text-xs font-bold tabular-nums text-slate-800 dark:text-slate-200">
                                {r.rating}/5 ({pct}%)
                              </span>
                            </div>
                            <ChevronRight size={16} className="text-slate-400 shrink-0" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* SECTION 7: USER MANAGEMENT DIRECTORY */}
          {activeSection === 'users' && (
            <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              {/* Directory Toolbar */}
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#101319] rounded-xl overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: `All (${stats.totalUsers})` },
                      { id: 'google', label: `Google (${stats.googleUsers})` },
                      { id: 'guest', label: `Guest (${stats.guestUsers})` },
                      { id: 'upgraded', label: `Plus / Pro (${stats.upgradedUsers})` },
                      { id: 'blocked', label: `Blocked (${blockedCount})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterTab(tab.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        filterTab === tab.id
                          ? 'bg-white dark:bg-[#1d2230] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                  <div className="relative flex-1 md:w-64">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search name, email, level, plan..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleExportUsersCsv}
                    disabled={filteredUsers.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b1f2a] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 disabled:opacity-50"
                    title="Export visible users as CSV"
                  >
                    <Download size={13} />
                    <span className="hidden sm:inline">CSV</span>
                  </button>
                </div>
              </div>

              {/* Table Header (Desktop) */}
              <div className="hidden md:grid md:grid-cols-12 gap-4 px-5 py-3 border-b border-slate-100 dark:border-slate-800/80 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-[#12151d]">
                <div className="col-span-4">User</div>
                <div className="col-span-2">Account Type</div>
                <div className="col-span-2">Current Level</div>
                <div className="col-span-1 text-right">XP</div>
                <div className="col-span-2">Plan Status</div>
                <div className="col-span-1 text-right">Joined</div>
              </div>

              {/* Rows */}
              {loading ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800" />
                        <div className="space-y-2">
                          <div className="h-3.5 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                          <div className="h-3 w-48 bg-slate-100 dark:bg-slate-800/70 rounded" />
                        </div>
                      </div>
                      <div className="h-3.5 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
                    </div>
                  ))}
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="py-14 px-6 text-center space-y-2">
                  <Users size={28} className="mx-auto text-slate-400" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    No matching users found
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    {searchQuery
                      ? 'Try clearing the search query or switching account filter tabs.'
                      : 'Users will appear here automatically as Google and Guest accounts use the app.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredUsers.map((u: AdminUserRecord, idx) => (
                    <Link
                      key={`${u.id || 'user'}-${idx}`}
                      to={`/admin/users/${encodeURIComponent(u.id)}`}
                      className="block px-4 sm:px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center">
                        {/* User Identity */}
                        <div className="md:col-span-4 flex items-center gap-3 min-w-0">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt={u.displayName}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                              <User size={18} />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p
                                data-no-translate="true"
                                translate="no"
                                className="text-sm font-semibold text-slate-900 dark:text-white truncate notranslate"
                              >
                                {u.displayName}
                              </p>
                              {u.blocked && (
                                <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400 shrink-0">
                                  · Blocked
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {u.email || `Guest ID: ${u.id}`}
                            </p>
                          </div>
                          <ChevronRight size={16} className="text-slate-400 md:hidden shrink-0" />
                        </div>

                        {/* Account Type */}
                        <div className="hidden md:block md:col-span-2 text-xs">
                          <span
                            className={`font-semibold ${
                              u.accountType === 'google'
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {u.accountType === 'google' ? 'Google Login' : 'Guest Account'}
                          </span>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Active {formatRelativeActive(u.lastActiveAt)}
                          </p>
                        </div>

                        {/* Level */}
                        <div className="hidden md:flex md:col-span-2 items-center gap-2 min-w-0">
                          <StudyBadgeEmblem level={u.badgeLevel} size={24} />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              Level {u.badgeLevel}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {u.badgeTitle}
                            </p>
                          </div>
                        </div>

                        {/* XP */}
                        <div className="hidden md:block md:col-span-1 text-right text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                          {u.studyXp.toLocaleString()} XP
                        </div>

                        {/* Plan */}
                        <div className="hidden md:block md:col-span-2 text-xs">
                          <span
                            className={`font-semibold ${
                              u.tier === 'pro'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : u.tier === 'plus'
                                  ? 'text-blue-600 dark:text-blue-400'
                                  : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {u.planLabel} Plan
                          </span>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                            {u.dailyUsed}/{u.dailyLimit} calls · {formatDurationCompact(u.dailyTimeSec || 0)}
                          </p>
                        </div>

                        {/* Joined */}
                        <div className="hidden md:flex md:col-span-1 items-center justify-end gap-1.5 text-right">
                          <div>
                            <p className="text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">
                              {u.daysUsingApp}d
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {formatShortDate(u.joinedAt)}
                            </p>
                          </div>
                          <ChevronRight size={15} className="text-slate-400 shrink-0" />
                        </div>

                        {/* Mobile Compact Metadata Line */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 md:hidden tabular-nums">
                          <span
                            className={
                              u.accountType === 'google'
                                ? 'font-semibold text-blue-600 dark:text-blue-400'
                                : 'font-semibold text-amber-600 dark:text-amber-400'
                            }
                          >
                            {u.accountType === 'google' ? 'Google' : 'Guest'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Lv {u.badgeLevel} {u.badgeTitle}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {u.studyXp.toLocaleString()} XP
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{u.planLabel} Plan</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDurationCompact(u.dailyTimeSec || 0)} today</span>
                          <span aria-hidden="true">·</span>
                          <span>{u.daysUsingApp}d</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Mobile Native App Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#131620]/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-1 py-1.5 grid grid-cols-5 gap-1">
        {(
          [
            { id: 'overview' as const, label: 'Overview', icon: LayoutDashboard },
            { id: 'subscriptions' as const, label: 'Payments', icon: CreditCard, badge: pendingPaymentsCount },
            { id: 'app_editor' as const, label: 'Editor', icon: Sliders },
            { id: 'users' as const, label: 'Users', icon: Users },
          ]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => openSection(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
                active
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon size={18} />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="absolute top-1 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
            ['notifications', 'leaderboard_rewards', 'analytics', 'certificates', 'knowledge', 'ratings'].includes(activeSection)
              ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <MoreHorizontal size={18} />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More Modules" Slide-up Drawer */}
      {mobileMoreOpen && (
        <div className="lg:hidden fixed inset-0 z-[85] flex items-end justify-center">
          <div
            onClick={() => setMobileMoreOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-lg bg-white dark:bg-[#161922] border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                More Admin Modules
              </h3>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'notifications' as const, label: 'Notifications', icon: Bell },
                  { id: 'leaderboard_rewards' as const, label: 'XP Rewards', icon: Trophy },
                  { id: 'analytics' as const, label: 'Analytics & Quizzes', icon: BarChart3 },
                  { id: 'certificates' as const, label: 'Certificates', icon: Award },
                  { id: 'knowledge' as const, label: 'AI Knowledge', icon: BookOpen },
                  { id: 'ratings' as const, label: `Ratings (${ratingsStats.total})`, icon: Star },
                ]
              ).map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openSection(item.id)}
                    className={`flex items-center gap-2.5 px-3.5 py-3 rounded-xl border text-xs font-bold transition-colors ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#101319] text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Icon size={16} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <Home size={14} />
                <span>Study App</span>
              </button>
              <button
                type="button"
                onClick={openCredentialsModal}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <KeyRound size={14} />
                <span>Password</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  logoutAdmin();
                  navigate('/');
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
              >
                <LogOut size={14} />
                <span>Exit</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rating & Review Detail Modal */}
      {selectedRating && (
        <div className="fixed inset-0 z-[92] flex items-center justify-center p-4">
          <div
            onClick={() => setSelectedRating(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Star size={16} className="text-amber-500 fill-amber-500" />
                <span>User Rating &amp; Review</span>
              </h3>
              <button
                type="button"
                onClick={() => setSelectedRating(null)}
                aria-label="Close rating detail"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Star Score Display */}
              <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/60 text-center space-y-1.5">
                <div className="flex items-center justify-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={24}
                      className={
                        star <= selectedRating.rating
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-200 dark:text-slate-700'
                      }
                    />
                  ))}
                </div>
                <p className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                  {selectedRating.rating} / 5 Stars · {Math.round((selectedRating.rating / 5) * 100)}%
                </p>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  {RATING_LABELS[selectedRating.rating] || ''}
                </p>
              </div>

              {/* Reviewer Info */}
              <div className="space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Reviewer</span>
                  <span
                    data-no-translate="true"
                    translate="no"
                    className="font-bold text-slate-900 dark:text-white notranslate"
                  >
                    {selectedRating.userName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Account</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[230px]">
                    {selectedRating.accountType === 'google'
                      ? selectedRating.userEmail || 'Google Account'
                      : `Guest · ${selectedRating.userId}`}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Submitted</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                    {selectedRating.createdAtMs
                      ? new Date(selectedRating.createdAtMs).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Recent'}
                  </span>
                </div>
              </div>

              {/* Review Text */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#11141c] border border-slate-200 dark:border-slate-800 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  User Review &amp; Suggestions
                </p>
                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                  {selectedRating.review || 'यूज़र ने केवल स्टार रेटिंग दी है (कोई लिखित टिप्पणी नहीं)।'}
                </p>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyRating(selectedRating)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    {copiedRatingId === selectedRating.id ? (
                      <>
                        <Check size={13} className="text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  {selectedRating.userId && (
                    <Link
                      to={`/admin/users/${encodeURIComponent(selectedRating.userId)}`}
                      onClick={() => setSelectedRating(null)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                    >
                      <ExternalLink size={13} />
                      <span>View Profile</span>
                    </Link>
                  )}
                </div>

                <button
                  type="button"
                  disabled={deletingRatingId === selectedRating.id}
                  onClick={() => handleDeleteRating(selectedRating.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  <Trash2 size={13} />
                  <span>{deletingRatingId === selectedRating.id ? 'Deleting...' : 'Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Update Admin Credentials Modal */}
      {showCredsModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div
            onClick={() => setShowCredsModal(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Admin Credentials Settings
              </h3>
              <button
                type="button"
                onClick={() => setShowCredsModal(false)}
                aria-label="Close credentials modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCredsSubmit} className="p-5 space-y-4">
              {session?.envManaged ? (
                <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 p-3 rounded-xl">
                  Admin credentials are currently overridden via Settings &gt; Secrets (ADMIN_EMAIL / ADMIN_PASSWORD). Update those environment variables to change them.
                </p>
              ) : (
                <>
                  {credsMsg && (
                    <div
                      className={`px-3 py-2 rounded-xl text-xs font-medium ${
                        credsMsg.type === 'ok'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60'
                          : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60'
                      }`}
                    >
                      {credsMsg.text}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Admin Email
                    </label>
                    <input
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Current Password (Required)
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current admin password"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      New Password (Optional, min 8 chars)
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Leave blank to keep existing password"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCredsModal(false)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={credsBusy}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white disabled:opacity-60"
                    >
                      {credsBusy ? 'Saving...' : 'Save Credentials'}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
