import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Award,
  Layers,
  LogOut,
  RefreshCw,
  ShieldCheck,
  User,
  MoreVertical,
  Ban,
  CheckCircle2,
  MessageSquare,
  FileText,
  Clock,
  Copy,
  Check,
  Trash2,
  Search,
  AlertTriangle,
  X,
  Activity,
  Download,
  Eye,
  Crown,
  Smartphone,
  MapPin,
} from 'lucide-react';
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
  where,
} from 'firebase/firestore';
import { db, signIn } from '../firebase';
import { useAuth } from '../lib/AuthContext';
import { AdminDashboardResponse, AdminUserRecord, useAdminAuth } from '../lib/AdminAuthContext';
import {
  ActivityCategory,
  DEFAULT_BLOCKED_MESSAGE_HI,
  formatDurationCompact,
} from '../lib/activityTracker';
import { fetchUserSubscription } from '../lib/membershipService';
import { BillingCycle, UserSubscriptionRecord, isSubscriptionActive } from '../lib/membershipConfig';
import { adminDirectGrantMembership } from '../lib/manualPaymentService';
import { AdminGateView } from './AdminDashboard';
import { StudyBadgeEmblem } from './StudyBadgeEmblem';
import {
  fetchStudentProfileDetails,
  type StudentProfileDetails,
} from '../lib/studentProfileDetails';

const VERIFIED_FIRESTORE_ADMIN_EMAILS = new Set([
  'mahaveerprasad9125425127@gmail.com',
  'nirajsmartstudy.ai@gmail.com',
  'nirajsmartstudi.ai@gmail.com',
  'nirajkannaujiya920@gmail.com',
]);

interface AdminActivityItem {
  id: string;
  userId: string;
  accountType: 'google' | 'guest';
  userName?: string;
  category: ActivityCategory;
  title: string;
  prompt?: string;
  response?: string;
  meta?: string;
  createdAtMs: number;
}

interface AdminSavedNoteItem {
  id: string;
  source: 'notes' | 'userActivity';
  title: string;
  subject: string;
  content: string;
  summary?: string;
  createdAtMs: number;
}

type ProfileSectionTab = 'history' | 'notes' | 'details';
type HistoryFilter = 'all' | 'chat_talk' | 'tools' | 'quizzes' | 'notes';

function toMillisSafe(val: any): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof val?.toDate === 'function') {
    const d = val.toDate();
    return d instanceof Date && Number.isFinite(d.getTime()) ? d.getTime() : 0;
  }
  if (typeof val?.seconds === 'number') {
    return val.seconds * 1000;
  }
  return 0;
}

function toIsoSafe(val: any): string | undefined {
  const ms = toMillisSafe(val);
  return ms > 0 ? new Date(ms).toISOString() : undefined;
}

function formatFullDateTime(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  return new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateOnly(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getCategoryLabel(category: ActivityCategory): string {
  switch (category) {
    case 'doubt_chat':
      return 'Ask Doubt / Chat';
    case 'voice_talk':
      return 'Live Talk / Voice';
    case 'voice_explain':
      return 'Voice Explain';
    case 'translate':
      return 'Translator';
    case 'scan':
      return 'Question Scan';
    case 'summarize':
      return 'Notes Summary';
    case 'quiz':
      return 'Smart Quiz';
    case 'note':
      return 'Saved Note';
    case 'search':
      return 'Search';
    default:
      return category;
  }
}

export const AdminUserProfile: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const { isAdminAuthenticated, logoutAdmin, fetchAdminJson } = useAdminAuth();
  const { user: firebaseUser } = useAuth();
  const navigate = useNavigate();

  const [record, setRecord] = useState<AdminUserRecord | null>(null);
  const [studentDetails, setStudentDetails] = useState<StudentProfileDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const targetId = userId ? decodeURIComponent(userId) : '';
    if (!targetId) return;
    let active = true;
    void fetchStudentProfileDetails(targetId).then((details) => {
      if (active) setStudentDetails(details);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  // Live block status & usage time hydrated directly from Firestore
  const [isUserBlocked, setIsUserBlocked] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [blockBusy, setBlockBusy] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [pendingBlockReason, setPendingBlockReason] = useState('');

  // Cloud activity history & saved notes
  const [activities, setActivities] = useState<AdminActivityItem[]>([]);
  const [savedNotes, setSavedNotes] = useState<AdminSavedNoteItem[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudConnecting, setCloudConnecting] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Navigation / tabs / filters
  const [activeTab, setActiveTab] = useState<ProfileSectionTab>('history');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [historySearch, setHistorySearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [inspectActivity, setInspectActivity] = useState<AdminActivityItem | null>(null);
  const [verifiedSub, setVerifiedSub] = useState<UserSubscriptionRecord | null>(null);
  const [grantPlan, setGrantPlan] = useState<'plus' | 'pro' | 'free'>('plus');
  const [grantDays, setGrantDays] = useState<number>(30);
  const [grantNote, setGrantNote] = useState('');
  const [grantBusy, setGrantBusy] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);

  // Three-dot menu
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  const fbEmail = firebaseUser?.email?.toLowerCase() || '';
  const isFirestoreAdmin = Boolean(
    firebaseUser?.emailVerified && VERIFIED_FIRESTORE_ADMIN_EMAILS.has(fbEmail)
  );

  // Close three-dot menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    setAvatarBroken(false);
  }, [record?.photoURL]);

  const showNotice = useCallback((type: 'ok' | 'err', text: string) => {
    setActionNotice({ type, text });
    window.setTimeout(() => {
      setActionNotice((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  }, []);

  const copyText = useCallback(
    async (text: string, id: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedId(id);
        window.setTimeout(() => {
          setCopiedId((prev) => (prev === id ? null : prev));
        }, 2000);
      } catch {
        showNotice('err', 'Could not copy to clipboard.');
      }
    },
    [showNotice]
  );

  const loadCloudData = useCallback(
    async (targetUserId: string, accountTypeHint?: 'google' | 'guest') => {
      if (!isFirestoreAdmin || !targetUserId) return;
      setCloudLoading(true);
      try {
        const isGuestId =
          accountTypeHint === 'guest' || targetUserId.startsWith('guest_');

        const [blockSnapRes, activitySnapRes, notesSnapRes, subSnapRes] = await Promise.allSettled([
          getDoc(doc(db, 'blockedUsers', targetUserId)),
          getDocs(
            query(
              collection(db, 'userActivity'),
              where('userId', '==', targetUserId),
              limit(150)
            )
          ),
          !isGuestId
            ? getDocs(
                query(
                  collection(db, 'notes'),
                  where('userId', '==', targetUserId),
                  limit(150)
                )
              )
            : Promise.resolve(null),
          !isGuestId ? fetchUserSubscription(targetUserId) : Promise.resolve(null),
        ]);

        if (subSnapRes.status === 'fulfilled') {
          setVerifiedSub(subSnapRes.value);
        } else {
          setVerifiedSub(null);
        }

        if (blockSnapRes.status === 'fulfilled') {
          const snap = blockSnapRes.value;
          if (snap.exists()) {
            const b = snap.data();
            setIsUserBlocked(Boolean(b?.blocked));
            setBlockReason(typeof b?.reason === 'string' ? b.reason : '');
          } else {
            setIsUserBlocked(false);
            setBlockReason('');
          }
        }

        const loadedActivities: AdminActivityItem[] = [];
        if (activitySnapRes.status === 'fulfilled') {
          activitySnapRes.value.docs.forEach((d) => {
            const a = d.data();
            loadedActivities.push({
              id: d.id,
              userId: String(a.userId || targetUserId),
              accountType: a.accountType === 'guest' ? 'guest' : 'google',
              userName: typeof a.userName === 'string' ? a.userName : undefined,
              category: (a.category || 'search') as ActivityCategory,
              title: String(a.title || a.category || 'Activity'),
              prompt: typeof a.prompt === 'string' ? a.prompt : undefined,
              response: typeof a.response === 'string' ? a.response : undefined,
              meta: typeof a.meta === 'string' ? a.meta : undefined,
              createdAtMs: toMillisSafe(a.createdAt),
            });
          });
          loadedActivities.sort((x, y) => y.createdAtMs - x.createdAtMs);
          setActivities(loadedActivities);
        }

        const loadedNotes: AdminSavedNoteItem[] = [];
        const cloudNoteIds = new Set<string>();

        if (notesSnapRes.status === 'fulfilled' && notesSnapRes.value) {
          notesSnapRes.value.docs.forEach((d) => {
            const n = d.data();
            cloudNoteIds.add(d.id);
            loadedNotes.push({
              id: d.id,
              source: 'notes',
              title: String(n.title || 'Untitled Note'),
              subject: String(n.subject || 'General'),
              content: String(n.content || ''),
              summary: typeof n.summary === 'string' ? n.summary : undefined,
              createdAtMs: toMillisSafe(n.createdAt),
            });
          });
        }

        // Also include notes logged via userActivity (covers all Guest notes & any unindexed saves)
        loadedActivities
          .filter((a) => a.category === 'note')
          .forEach((a) => {
            const linkedCloudId = a.meta?.startsWith('cloud:') ? a.meta.slice(6) : '';
            if (linkedCloudId && cloudNoteIds.has(linkedCloudId)) {
              return;
            }
            loadedNotes.push({
              id: a.id,
              source: 'userActivity',
              title: a.title || 'Saved Note',
              subject: a.prompt || 'General',
              content: a.response || '',
              createdAtMs: a.createdAtMs,
            });
          });

        loadedNotes.sort((x, y) => y.createdAtMs - x.createdAtMs);
        setSavedNotes(loadedNotes);
      } catch {
        // Non-fatal — keep existing state
      } finally {
        setCloudLoading(false);
      }
    },
    [isFirestoreAdmin]
  );

  const loadUser = useCallback(
    async (isManual = false) => {
      if (!isAdminAuthenticated || !userId) return;
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        let fetchedRecord: AdminUserRecord | null = null;

        // If signed in as Firestore Admin, hydrate the freshest cross-device profile + time + block status first
        if (isFirestoreAdmin) {
          try {
            const isGuestId = userId.startsWith('guest_');
            const [profileSnap, blockSnap] = await Promise.all([
              getDoc(doc(db, isGuestId ? 'guestSessions' : 'users', userId)),
              getDoc(doc(db, 'blockedUsers', userId)),
            ]);
            const blockedData = blockSnap.exists() ? blockSnap.data() : null;
            const blockedFlag = Boolean(blockedData?.blocked);
            const blockedReasonStr =
              typeof blockedData?.reason === 'string' ? blockedData.reason : '';

            setIsUserBlocked(blockedFlag);
            setBlockReason(blockedReasonStr);

            if (profileSnap.exists()) {
              const d = profileSnap.data();
              const payload = isGuestId
                ? {
                    id: d.guestId || profileSnap.id,
                    accountType: 'guest',
                    displayName: d.displayName || 'Guest Student',
                    email: null,
                    photoURL: null,
                    joinedAt: toIsoSafe(d.joinedAt) || toIsoSafe(d.lastActive) || new Date().toISOString(),
                    lastActiveAt: toIsoSafe(d.lastActive) || new Date().toISOString(),
                    studyXp: Number(d.studyXp) || 0,
                    dailyUsed: Number(d.dailyUsageCount) || 0,
                    dailyUsageDate: typeof d.dailyUsageDate === 'string' ? d.dailyUsageDate : undefined,
                    dailyTimeDate: typeof d.dailyTimeDate === 'string' ? d.dailyTimeDate : undefined,
                    dailyTimeSec: Number(d.dailyTimeSec) || 0,
                    weeklyTimeSec: Number(d.weeklyTimeSec) || 0,
                    monthlyTimeSec: Number(d.monthlyTimeSec) || 0,
                    blocked: blockedFlag,
                    blockedReason: blockedReasonStr,
                    quizzesCompleted: Number(d.quizzesCompleted) || 0,
                    avgQuizAccuracy: Number(d.avgQuizAccuracy) || 0,
                    streak: Number(d.streak) || 1,
                    notesCount: Number(d.notesCount) || 0,
                  }
                : {
                    id: d.uid || profileSnap.id,
                    accountType: 'google',
                    displayName: d.displayName || 'Student',
                    email: d.email || null,
                    photoURL: d.photoURL || null,
                    joinedAt: toIsoSafe(d.joinedAt) || toIsoSafe(d.lastActive) || new Date().toISOString(),
                    lastActiveAt: toIsoSafe(d.lastActive) || new Date().toISOString(),
                    studyXp: Number(d.totalPoints) || 0,
                    dailyUsed: Number(d.dailyUsageCount) || 0,
                    dailyUsageDate: typeof d.dailyUsageDate === 'string' ? d.dailyUsageDate : undefined,
                    dailyTimeDate: typeof d.dailyTimeDate === 'string' ? d.dailyTimeDate : undefined,
                    dailyTimeSec: Number(d.dailyTimeSec) || 0,
                    weeklyTimeSec: Number(d.weeklyTimeSec) || 0,
                    monthlyTimeSec: Number(d.monthlyTimeSec) || 0,
                    blocked: blockedFlag,
                    blockedReason: blockedReasonStr,
                    quizzesCompleted: Number(d.quizzesCompleted) || 0,
                    avgQuizAccuracy:
                      Number(d.quizzesCompleted) > 0
                        ? Math.round((Number(d.quizAccuracySum) || 0) / Number(d.quizzesCompleted))
                        : 0,
                    streak: Number(d.streak) || 1,
                  };

              const synced = await fetchAdminJson<AdminDashboardResponse>(
                '/api/admin/sync-firestore',
                {
                  method: 'POST',
                  body: JSON.stringify({ users: [payload] }),
                }
              );
              fetchedRecord = synced.users.find((u) => u.id === userId) || null;
            }
          } catch {
            // Fall through to standard server fetch
          }
        }

        if (!fetchedRecord) {
          const res = await fetchAdminJson<{ user: AdminUserRecord }>(
            `/api/admin/users/${encodeURIComponent(userId)}`
          );
          fetchedRecord = res.user;
          setIsUserBlocked(Boolean(res.user.blocked));
          setBlockReason(res.user.blockedReason || '');
        }

        setRecord(fetchedRecord);
        if (isFirestoreAdmin && fetchedRecord) {
          void loadCloudData(fetchedRecord.id, fetchedRecord.accountType);
        }
      } catch (err: any) {
        setError(err?.message || 'Could not load user profile.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAdminAuthenticated, userId, isFirestoreAdmin, fetchAdminJson, loadCloudData]
  );

  useEffect(() => {
    if (!isAdminAuthenticated) return;
    loadUser(false);
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        loadUser(true);
      }
    };
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [isAdminAuthenticated, loadUser]);

  const handleConnectAdminGoogle = async () => {
    setCloudConnecting(true);
    try {
      await signIn();
    } catch (err: any) {
      showNotice('err', err?.message || 'Could not connect Admin Google account.');
    } finally {
      setCloudConnecting(false);
    }
  };

  const applyBlockStatus = async (shouldBlock: boolean, reasonText: string) => {
    if (!record) return;
    if (!isFirestoreAdmin) {
      showNotice('err', 'Please connect your Admin Google account first to block or unblock users.');
      return;
    }

    setBlockBusy(true);
    try {
      const cleanedReason = shouldBlock
        ? reasonText.trim().slice(0, 300) || DEFAULT_BLOCKED_MESSAGE_HI
        : '';

      await setDoc(doc(db, 'blockedUsers', record.id), {
        userId: record.id,
        accountType: record.accountType,
        blocked: shouldBlock,
        reason: cleanedReason,
        updatedAt: serverTimestamp(),
      });

      setIsUserBlocked(shouldBlock);
      setBlockReason(cleanedReason);
      setShowBlockModal(false);
      setPendingBlockReason('');

      // Sync to Admin server cache so Admin Dashboard list updates immediately
      try {
        await fetchAdminJson<AdminDashboardResponse>('/api/admin/sync-firestore', {
          method: 'POST',
          body: JSON.stringify({
            users: [
              {
                id: record.id,
                accountType: record.accountType,
                displayName: record.displayName,
                email: record.email,
                photoURL: record.photoURL,
                joinedAt: record.joinedAt,
                lastActiveAt: record.lastActiveAt,
                studyXp: record.studyXp,
                dailyUsed: record.dailyUsed,
                dailyTimeSec: record.dailyTimeSec,
                weeklyTimeSec: record.weeklyTimeSec,
                monthlyTimeSec: record.monthlyTimeSec,
                blocked: shouldBlock,
                blockedReason: cleanedReason,
              },
            ],
          }),
        });
      } catch {
        // Firestore already updated; local state reflects it
      }

      setRecord((prev) =>
        prev
          ? {
              ...prev,
              blocked: shouldBlock,
              blockedReason: cleanedReason,
            }
          : prev
      );

      showNotice(
        'ok',
        shouldBlock
          ? `${record.displayName} has been blocked immediately across devices.`
          : `${record.displayName} has been unblocked.`
      );
    } catch (err: any) {
      showNotice('err', err?.message || 'Failed to update account block status.');
    } finally {
      setBlockBusy(false);
    }
  };

  const handleDeleteActivity = async (activityId: string) => {
    if (!isFirestoreAdmin) {
      showNotice('err', 'Connect Admin Google account to delete cloud records.');
      return;
    }
    setDeletingId(activityId);
    try {
      await deleteDoc(doc(db, 'userActivity', activityId));
      setActivities((prev) => prev.filter((item) => item.id !== activityId));
      setSavedNotes((prev) =>
        prev.filter((n) => !(n.source === 'userActivity' && n.id === activityId))
      );
      showNotice('ok', 'History item deleted.');
    } catch (err: any) {
      showNotice('err', err?.message || 'Failed to delete history item.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteNote = async (note: AdminSavedNoteItem) => {
    if (!isFirestoreAdmin) {
      showNotice('err', 'Connect Admin Google account to delete saved notes.');
      return;
    }
    setDeletingId(note.id);
    try {
      await deleteDoc(doc(db, note.source, note.id));
      setSavedNotes((prev) => prev.filter((n) => n.id !== note.id));
      if (note.source === 'userActivity') {
        setActivities((prev) => prev.filter((a) => a.id !== note.id));
      }
      showNotice('ok', 'Saved note deleted.');
    } catch (err: any) {
      showNotice('err', err?.message || 'Failed to delete saved note.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearAllActivity = async () => {
    if (!isFirestoreAdmin || !record) return;
    setClearingAll(true);
    try {
      await Promise.allSettled(
        activities.map((a) => deleteDoc(doc(db, 'userActivity', a.id)))
      );
      setActivities([]);
      setSavedNotes((prev) => prev.filter((n) => n.source === 'notes'));
      setShowClearConfirm(false);
      showNotice('ok', 'All cloud activity history cleared for this user.');
    } catch (err: any) {
      showNotice('err', err?.message || 'Could not clear history.');
    } finally {
      setClearingAll(false);
    }
  };

  const buildFullReportText = (): string => {
    if (!record) return '';
    const subLabel =
      record.accountType === 'guest'
        ? 'Guest (₹0)'
        : verifiedSub && isSubscriptionActive(verifiedSub)
          ? `${verifiedSub.plan.toUpperCase()} (${verifiedSub.billingCycle}) — Expires ${
              verifiedSub.expiresAt ? formatDateOnly(verifiedSub.expiresAt) : 'Active'
            }`
          : 'Free Google Account (₹0)';
    const lines: string[] = [
      `NIRAJ SmartStudy AI — User Activity & Profile Report`,
      `Generated: ${new Date().toLocaleString('en-IN')}`,
      `Name: ${record.displayName}`,
      `Type: ${record.accountType === 'google' ? 'Google Account' : 'Guest Account'}`,
      `ID: ${record.id}`,
      `Email: ${record.email || 'None (Permanent Guest ID)'}`,
      `Verified Membership: ${subLabel}`,
      `Status: ${isUserBlocked ? `BLOCKED (${blockReason || 'Admin action'})` : 'Active'}`,
      `Joined: ${formatFullDateTime(record.joinedAt)} (${record.daysUsingApp} days)`,
      `Level: Level ${record.badgeLevel} (${record.badgeTitle}) · ${record.studyXp} XP`,
      `Usage Time: Today ${formatDurationCompact(record.dailyTimeSec)} | 7d ${formatDurationCompact(record.weeklyTimeSec)} | 30d ${formatDurationCompact(record.monthlyTimeSec)}`,
      `Daily AI Calls: ${record.dailyUsed}/${record.dailyLimit}`,
      ``,
      `--- Saved Notes (${savedNotes.length}) ---`,
      ...savedNotes.map(
        (n, idx) =>
          `${idx + 1}. [${n.subject}] ${n.title} (${formatFullDateTime(n.createdAtMs)})\n${n.content}`
      ),
      ``,
      `--- Chat, Talk & Activity History (${activities.length}) ---`,
      ...activities.map(
        (a, idx) =>
          `${idx + 1}. [${getCategoryLabel(a.category)}] ${a.title} (${formatFullDateTime(a.createdAtMs)})${
            a.prompt ? `\nAsked:\n${a.prompt}` : ''
          }${a.response ? `\nReply:\n${a.response}` : ''}`
      ),
    ];
    return lines.join('\n\n');
  };

  const handleCopyFullReport = () => {
    const text = buildFullReportText();
    if (!text) return;
    void copyText(text, 'full-report');
    showNotice('ok', 'Full user data copied to clipboard.');
  };

  const handleDownloadTxtReport = () => {
    if (!record) return;
    const text = buildFullReportText();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `UserReport-${record.displayName.replace(/[^a-z0-9]/gi, '_')}-${record.id.slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice('ok', 'Downloaded .txt activity report.');
  };

  const jumpToSection = (tab: ProfileSectionTab) => {
    setActiveTab(tab);
    setMenuOpen(false);
    window.setTimeout(() => {
      workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const filteredActivities = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return activities.filter((a) => {
      if (historyFilter === 'chat_talk') {
        if (!['doubt_chat', 'voice_talk', 'voice_explain'].includes(a.category)) return false;
      } else if (historyFilter === 'tools') {
        if (!['search', 'scan', 'translate', 'summarize'].includes(a.category)) return false;
      } else if (historyFilter === 'quizzes') {
        if (a.category !== 'quiz') return false;
      } else if (historyFilter === 'notes') {
        if (a.category !== 'note') return false;
      }

      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        (a.prompt || '').toLowerCase().includes(q) ||
        (a.response || '').toLowerCase().includes(q) ||
        getCategoryLabel(a.category).toLowerCase().includes(q)
      );
    });
  }, [activities, historyFilter, historySearch]);

  if (!isAdminAuthenticated) {
    return <AdminGateView title="Admin Sign In Required" />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0f1117] text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white dark:bg-[#151821] border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/admin')}
              aria-label="Back to users list"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="font-bold text-slate-900 dark:text-white hover:underline whitespace-nowrap shrink-0"
              >
                Admin Console
              </button>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <span
                data-no-translate={record?.displayName ? 'true' : undefined}
                translate={record?.displayName ? 'no' : undefined}
                className={`text-slate-500 dark:text-slate-400 truncate ${record?.displayName ? 'notranslate' : ''}`}
              >
                {record?.displayName || 'User Profile'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadUser(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b1f2a] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                logoutAdmin();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-red-600 hover:bg-slate-800 dark:hover:bg-red-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut size={14} />
              <span>Exit Admin</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Cloud Admin Connection Prompt if needed */}
        {!isFirestoreAdmin && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200">
            <div className="text-xs sm:text-sm">
              <p className="font-semibold">
                Connect Admin Google Account for Block/Unblock, Chat History &amp; Saved Notes
              </p>
              <p className="text-amber-700 dark:text-amber-300/80 mt-0.5">
                Sign in with <span className="font-medium">nirajkannaujiya920@gmail.com</span> or{' '}
                <span className="font-medium">nirajsmartstudy.ai@gmail.com</span> to unlock live controls.
              </p>
            </div>
            <button
              type="button"
              onClick={handleConnectAdminGoogle}
              disabled={cloudConnecting}
              className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {cloudConnecting ? 'Connecting...' : 'Connect Admin Google'}
            </button>
          </div>
        )}

        {/* Toast feedback */}
        {actionNotice && (
          <div
            role="status"
            className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
              actionNotice.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300'
            }`}
          >
            <span>{actionNotice.text}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="p-1 opacity-70 hover:opacity-100"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {loading ? (
          <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 animate-pulse">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-2">
                <div className="h-5 w-44 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3.5 w-60 bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
              ))}
            </div>
          </div>
        ) : error || !record ? (
          <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-red-600 dark:text-red-400">
              {error || 'User profile not found.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
            >
              Back to User List
            </button>
          </div>
        ) : (
          <>
            {/* Blocked Status Alert Banner */}
            {isUserBlocked && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 rounded-2xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/70">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Ban size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-red-800 dark:text-red-200">
                      This Account Is Currently Blocked
                    </p>
                    <p className="text-xs text-red-700 dark:text-red-300/90 mt-0.5">
                      {blockReason || 'Access has been paused by the administrator.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={blockBusy || !isFirestoreAdmin}
                  onClick={() => applyBlockStatus(false, '')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 size={14} />
                  <span>{blockBusy ? 'Updating...' : 'Unblock Account'}</span>
                </button>
              </div>
            )}

            {/* User Identity Header with Three-Dot Menu (⋮) */}
            <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4 min-w-0">
                {record.photoURL && !avatarBroken ? (
                  <img
                    src={record.photoURL}
                    alt={record.displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarBroken(true)}
                    className={`w-16 h-16 rounded-full object-cover border-2 shrink-0 ${
                      isUserBlocked ? 'border-red-500 grayscale' : 'border-blue-500/70'
                    }`}
                  />
                ) : (
                  <div
                    className={`w-16 h-16 rounded-full flex items-center justify-center shrink-0 font-extrabold text-lg select-none border-2 ${
                      isUserBlocked
                        ? 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 border-red-500'
                        : 'bg-gradient-to-br from-indigo-600 to-blue-600 text-white border-indigo-400/60'
                    }`}
                  >
                    {(record.displayName || 'S')
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() || '')
                      .join('') || <User size={28} />}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span
                      className={
                        record.accountType === 'google'
                          ? 'font-semibold text-blue-600 dark:text-blue-400'
                          : 'font-semibold text-amber-600 dark:text-amber-400'
                      }
                    >
                      {record.accountType === 'google' ? 'Google Account' : 'Guest Account'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px] truncate max-w-[180px] sm:max-w-none">
                      {record.id}
                    </span>
                    {isUserBlocked && (
                      <span className="px-2 py-0.5 rounded-md bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 font-bold text-[10px] uppercase tracking-wider">
                        Blocked
                      </span>
                    )}
                  </div>
                  <h1
                    data-no-translate="true"
                    translate="no"
                    className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white truncate mt-0.5 notranslate"
                  >
                    {record.displayName}
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                    {record.email || `Permanent Guest ID: ${record.id}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800 shrink-0">
                <div className="flex items-center gap-3">
                  <StudyBadgeEmblem level={record.badgeLevel} size={42} />
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Level {record.badgeLevel} · {record.badgeTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {record.badgeName}
                    </p>
                  </div>
                </div>

                {/* Three-Dot Action Menu (⋮) */}
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    aria-label="User controls menu"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((prev) => !prev)}
                    className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1b1f2a] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    title="Block / Unblock, Chat History, Notes & Data Controls"
                  >
                    <MoreVertical size={18} />
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-[#171b24] border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 z-40">
                      <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          User Controls
                        </p>
                      </div>

                      {isUserBlocked ? (
                        <button
                          type="button"
                          disabled={blockBusy}
                          onClick={() => {
                            setMenuOpen(false);
                            void applyBlockStatus(false, '');
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 flex items-center gap-2.5 transition-colors"
                        >
                          <CheckCircle2 size={15} />
                          <span>Unblock This Account</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setPendingBlockReason('');
                            setShowBlockModal(true);
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5 transition-colors"
                        >
                          <Ban size={15} />
                          <span>Block This Account</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => jumpToSection('history')}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-center justify-between transition-colors"
                      >
                        <span className="flex items-center gap-2.5">
                          <MessageSquare size={15} className="text-blue-500" />
                          <span>Chat &amp; Talk History</span>
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {activities.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => jumpToSection('notes')}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-center justify-between transition-colors"
                      >
                        <span className="flex items-center gap-2.5">
                          <FileText size={15} className="text-amber-500" />
                          <span>Saved Notes</span>
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {savedNotes.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          handleCopyFullReport();
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-center gap-2.5 transition-colors"
                      >
                        <Copy size={15} className="text-slate-500" />
                        <span>Copy All User Data</span>
                      </button>

                      {activities.length > 0 && (
                        <div className="mt-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              setShowClearConfirm(true);
                            }}
                            className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5 transition-colors"
                          >
                            <Trash2 size={15} />
                            <span>Clear Activity History</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Primary 4 Auto-Updated Progression Metrics */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-xs font-medium">Joining Date &amp; Tenure</span>
                  <Calendar size={15} />
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {record.daysUsingApp} {record.daysUsingApp === 1 ? 'Day' : 'Days'}
                </p>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Joined {formatDateOnly(record.joinedAt)}
                </p>
              </div>

              <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-xs font-medium">Total Earned XP</span>
                  <Award size={15} />
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
                  {record.studyXp.toLocaleString()} XP
                </p>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {record.nextLevel
                    ? `${record.xpToNextLevel.toLocaleString()} XP to Level ${record.nextLevel}`
                    : 'Maximum Level 10 Reached'}
                </p>
              </div>

              <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-xs font-medium">Current Level</span>
                  <Layers size={15} />
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  Level {record.badgeLevel} / 10
                </p>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                  {record.badgeTitle}
                </p>
              </div>

              <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-xs font-medium">Verified Membership</span>
                  <Crown size={15} />
                </div>
                {(() => {
                  const hasPaidSub = verifiedSub && isSubscriptionActive(verifiedSub);
                  const activePlan =
                    record.accountType === 'guest'
                      ? 'Guest'
                      : hasPaidSub
                        ? verifiedSub.plan.toUpperCase()
                        : 'Free';
                  return (
                    <>
                      <p
                        className={`mt-2 text-2xl font-bold ${
                          hasPaidSub && verifiedSub.plan === 'pro'
                            ? 'text-violet-600 dark:text-violet-400'
                            : hasPaidSub && verifiedSub.plan === 'plus'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {activePlan} Plan
                      </p>
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {hasPaidSub
                          ? `${verifiedSub.billingCycle} · Exp ${
                              verifiedSub.expiresAt ? formatDateOnly(verifiedSub.expiresAt) : 'Active'
                            }`
                          : record.accountType === 'guest'
                            ? 'Always Free (Guest)'
                            : 'Free Google Account'}
                      </p>
                    </>
                  );
                })()}
              </div>
            </section>

            {/* Usage Time Breakdown: Daily / Weekly / Monthly + Daily AI Limit */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-xs font-medium">Daily Time</span>
                  <Clock size={14} />
                </div>
                <p className="mt-2 text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatDurationCompact(record.dailyTimeSec || 0)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Active time today
                </p>
              </div>

              <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-xs font-medium">Weekly Time</span>
                  <Clock size={14} />
                </div>
                <p className="mt-2 text-xl sm:text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
                  {formatDurationCompact(record.weeklyTimeSec || 0)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Last 7 days total
                </p>
              </div>

              <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-xs font-medium">Monthly Time</span>
                  <Clock size={14} />
                </div>
                <p className="mt-2 text-xl sm:text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatDurationCompact(record.monthlyTimeSec || 0)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Last 30 days total
                </p>
              </div>

              <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-xs font-medium">Daily AI Limit</span>
                  <Activity size={14} />
                </div>
                <p className="mt-2 text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {record.dailyUsed} / {record.dailyLimit}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  AI calls used today
                </p>
              </div>
            </section>

            {/* Device Identity & Approximate Location Card */}
            <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Smartphone size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Device &amp; Browser
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {record.deviceLabel || 'Not captured yet'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {[record.os, record.browser].filter(Boolean).join(' · ') || 'Updates automatically on next visit'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <MapPin size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Approximate Location
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {[record.city, record.region, record.country].filter(Boolean).join(', ') || 'Location pending'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {record.timezone || 'Asia/Kolkata'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    (record.duplicateGuestCountOnDevice || 0) > 1
                      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <ShieldCheck size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Locked Device ID
                  </p>
                  <p className="text-sm font-mono font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {record.deviceId || 'DEV-PENDING'}
                  </p>
                  <p
                    className={`text-xs truncate ${
                      (record.duplicateGuestCountOnDevice || 0) > 1
                        ? 'font-semibold text-amber-600 dark:text-amber-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {(record.duplicateGuestCountOnDevice || 0) > 1
                      ? `${record.duplicateGuestCountOnDevice} guest IDs detected on this device`
                      : '1 unique device · Protected'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 min-w-0 sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Traffic Source (How this account arrived)
                  </p>
                  <p className="text-sm font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                    {record.trafficSource || 'Legacy / Unknown (joined before tracking was enabled)'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                    {[
                      record.referrerHost ? `Referrer: ${record.referrerHost}` : null,
                      record.utmSource ? `UTM: ${record.utmSource}` : null,
                      record.utmMedium ? `Medium: ${record.utmMedium}` : null,
                      record.utmCampaign ? `Campaign: ${record.utmCampaign}` : null,
                      record.entryPath ? `Landing Page: ${record.entryPath}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'No referrer URL captured'}
                  </p>
                </div>
              </div>
            </section>

            {/* Direct Free Membership Activation Card (₹0 — No Payment Needed) */}
            {record.accountType === 'google' && isFirestoreAdmin && (
              <section className="bg-white dark:bg-[#161922] border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Crown size={16} className="text-emerald-600 dark:text-emerald-400" />
                      Grant / Manage Free Membership (₹0 — No Payment Required)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Instantly activate Plus or Pro membership for free on this user&apos;s account, or reset back to Free.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-3 space-y-1">
                    <label className="text-[11px] font-bold text-slate-500">Select Plan</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['plus', 'pro', 'free'] as const).map((pid) => (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setGrantPlan(pid)}
                          className={`py-2 rounded-xl text-xs font-black uppercase border transition-colors ${
                            grantPlan === pid
                              ? pid === 'pro'
                                ? 'bg-violet-600 text-white border-violet-600'
                                : pid === 'plus'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-slate-800 text-white border-slate-800'
                              : 'bg-slate-50 dark:bg-[#101319] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {pid}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-4 space-y-1">
                    <label className="text-[11px] font-bold text-slate-500">Duration (Days)</label>
                    <div className="flex items-center gap-1.5">
                      {[7, 30, 90, 365].map((d) => (
                        <button
                          key={d}
                          type="button"
                          disabled={grantPlan === 'free'}
                          onClick={() => setGrantDays(d)}
                          className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-colors disabled:opacity-40 ${
                            grantDays === d && grantPlan !== 'free'
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 dark:bg-[#101319] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={3650}
                        disabled={grantPlan === 'free'}
                        value={grantDays}
                        onChange={(e) => setGrantDays(Math.max(1, Math.min(3650, Number(e.target.value) || 7)))}
                        className="w-16 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs font-bold text-center disabled:opacity-40"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-3 space-y-1">
                    <label className="text-[11px] font-bold text-slate-500">Admin Note (Optional)</label>
                    <input
                      type="text"
                      value={grantNote}
                      onChange={(e) => setGrantNote(e.target.value)}
                      placeholder="e.g. Free scholarship gift"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <button
                      type="button"
                      disabled={grantBusy}
                      onClick={async () => {
                        setGrantBusy(true);
                        try {
                          const cycle: BillingCycle =
                            grantDays <= 10 ? 'weekly' : grantDays >= 300 ? 'yearly' : 'monthly';
                          await adminDirectGrantMembership({
                            userId: record.id,
                            userEmail: record.email || '',
                            plan: grantPlan,
                            billingCycle: grantPlan === 'free' ? 'none' : cycle,
                            durationDays: grantPlan === 'free' ? 0 : grantDays,
                            adminEmail: firebaseUser?.email || 'admin',
                            note: grantNote.trim() || 'Free membership granted from Admin User Profile',
                          });
                          showNotice(
                            'ok',
                            grantPlan === 'free'
                              ? `${record.displayName} reset to Free plan.`
                              : `${grantPlan.toUpperCase()} membership activated FREE for ${grantDays} days on ${record.displayName}!`
                          );
                          setGrantNote('');
                          const updatedSub = await fetchUserSubscription(record.id).catch(() => null);
                          if (updatedSub) setVerifiedSub(updatedSub);
                        } catch (err: any) {
                          showNotice('err', err?.message || 'Failed to activate free membership.');
                        } finally {
                          setGrantBusy(false);
                        }
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      {grantBusy
                        ? 'Saving...'
                        : grantPlan === 'free'
                          ? 'Set Free'
                          : `Activate ${grantPlan.toUpperCase()}`}
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Tabbed Inspection Workspace: Chat/Talk History | Saved Notes | Account Details */}
            <section
              ref={workspaceRef}
              className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
            >
              <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#101319] rounded-xl overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      activeTab === 'history'
                        ? 'bg-white dark:bg-[#1d2230] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <MessageSquare size={14} />
                    <span>Chat, Talk &amp; History ({activities.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('notes')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      activeTab === 'notes'
                        ? 'bg-white dark:bg-[#1d2230] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <FileText size={14} />
                    <span>Saved Notes ({savedNotes.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('details')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === 'details'
                        ? 'bg-white dark:bg-[#1d2230] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ShieldCheck size={14} />
                    <span>Account Details</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyFullReport}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedId === 'full-report' ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                    <span>{copiedId === 'full-report' ? 'Copied' : 'Copy All'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxtReport}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download size={13} />
                    <span>.TXT Report</span>
                  </button>
                </div>
              </div>

              {/* TAB 1: Chat, Talk, Search & Tool Activity History */}
              {activeTab === 'history' && (
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'chat_talk', label: 'Chat & Talk' },
                          { id: 'tools', label: 'Search & Tools' },
                          { id: 'quizzes', label: 'Quizzes' },
                          { id: 'notes', label: 'Notes Log' },
                        ] as const
                      ).map((chip) => (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => setHistoryFilter(chip.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            historyFilter === chip.id
                              ? 'bg-slate-900 dark:bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-[#101319] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full md:w-64">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                      <input
                        type="search"
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                        placeholder="Search chats, questions, replies..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {cloudLoading ? (
                    <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      Loading user chat, talk &amp; activity history...
                    </div>
                  ) : filteredActivities.length === 0 ? (
                    <div className="py-12 px-4 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      <MessageSquare size={24} className="mx-auto text-slate-400" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        No activity history found yet
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        {isFirestoreAdmin
                          ? 'When this user chats, talks with AI, translates, scans questions, takes quizzes, or saves notes, every entry will appear here automatically.'
                          : 'Connect your Admin Google account above to view this user’s cloud chat and activity history.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredActivities.map((item, idx) => {
                        const isExpanded = Boolean(expandedIds[item.id]);
                        const responseText = item.response || '';
                        const needsToggle = responseText.length > 260;
                        const copyPayload = [
                          `[${getCategoryLabel(item.category)}] ${item.title}`,
                          `Time: ${formatFullDateTime(item.createdAtMs)}`,
                          item.prompt ? `Asked / Input:\n${item.prompt}` : '',
                          item.response ? `AI Reply / Saved:\n${item.response}` : '',
                        ]
                          .filter(Boolean)
                          .join('\n\n');

                        return (
                          <div
                            key={`${item.id || 'activity'}-${idx}`}
                            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#11141c] space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                  <span className="font-bold text-blue-600 dark:text-blue-400">
                                    {getCategoryLabel(item.category)}
                                  </span>
                                  {item.meta && (
                                    <>
                                      <span className="text-slate-300 dark:text-slate-600">·</span>
                                      <span className="text-slate-500 dark:text-slate-400">
                                        {item.meta}
                                      </span>
                                    </>
                                  )}
                                  <span className="text-slate-300 dark:text-slate-600">·</span>
                                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                                    {formatFullDateTime(item.createdAtMs)}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setInspectActivity(item)}
                                  className="text-left text-sm font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 break-words transition-colors"
                                >
                                  {item.title}
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setInspectActivity(item)}
                                  title="Inspect full Q&A"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50 dark:bg-indigo-950/40 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
                                >
                                  <Eye size={12} />
                                  <span>Inspect</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => copyText(copyPayload, item.id)}
                                  title="Copy entry"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#181c26] text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
                                >
                                  {copiedId === item.id ? (
                                    <>
                                      <Check size={12} className="text-emerald-500" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy size={12} />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === item.id}
                                  onClick={() => handleDeleteActivity(item.id)}
                                  title="Delete entry"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#181c26] text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors disabled:opacity-50"
                                >
                                  <Trash2 size={12} />
                                  <span>{deletingId === item.id ? '...' : 'Delete'}</span>
                                </button>
                              </div>
                            </div>

                            {item.prompt && (
                              <div className="p-3 rounded-lg bg-white dark:bg-[#171b24] border border-slate-200/80 dark:border-slate-800 text-xs">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                  User Query / Input
                                </p>
                                <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                                  {item.prompt}
                                </p>
                              </div>
                            )}

                            {responseText && (
                              <div className="p-3 rounded-lg bg-white dark:bg-[#171b24] border border-slate-200/80 dark:border-slate-800 text-xs">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                  AI Response / Content
                                </p>
                                <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                                  {isExpanded || !needsToggle
                                    ? responseText
                                    : `${responseText.slice(0, 260)}...`}
                                </p>
                                {needsToggle && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedIds((prev) => ({
                                        ...prev,
                                        [item.id]: !prev[item.id],
                                      }))
                                    }
                                    className="mt-1.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    {isExpanded ? 'Show less' : 'Read full reply'}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Saved Notes (Google Cloud Notes + Guest Cloud-Logged Notes) */}
              {activeTab === 'notes' && (
                <div className="p-4 sm:p-6 space-y-4">
                  {cloudLoading ? (
                    <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      Loading saved notes...
                    </div>
                  ) : savedNotes.length === 0 ? (
                    <div className="py-12 px-4 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      <FileText size={24} className="mx-auto text-slate-400" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        No saved notes for this user yet
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        {isFirestoreAdmin
                          ? 'Notes saved by this user (Google or Guest) will appear here with copy and delete controls.'
                          : 'Connect your Admin Google account above to view and manage saved notes.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {savedNotes.map((note, idx) => {
                        const isExpanded = Boolean(expandedIds[`note-${note.id}`]);
                        const needsToggle = note.content.length > 320;
                        const copyPayload = `${note.title} (${note.subject})\n\n${note.content}`;
                        return (
                          <div
                            key={`${note.source}-${note.id || 'note'}-${idx}`}
                            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#11141c] space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                  <span className="font-bold text-amber-600 dark:text-amber-400">
                                    {note.subject}
                                  </span>
                                  <span>·</span>
                                  <span className="tabular-nums">
                                    {formatFullDateTime(note.createdAtMs)}
                                  </span>
                                </div>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 break-words">
                                  {note.title}
                                </h3>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => copyText(copyPayload, `note-${note.id}`)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#181c26] text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
                                >
                                  {copiedId === `note-${note.id}` ? (
                                    <>
                                      <Check size={12} className="text-emerald-500" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy size={12} />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === note.id}
                                  onClick={() => handleDeleteNote(note)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#181c26] text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors disabled:opacity-50"
                                >
                                  <Trash2 size={12} />
                                  <span>{deletingId === note.id ? '...' : 'Delete'}</span>
                                </button>
                              </div>
                            </div>

                            <div className="p-3 rounded-lg bg-white dark:bg-[#171b24] border border-slate-200/80 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                              {isExpanded || !needsToggle
                                ? note.content
                                : `${note.content.slice(0, 320)}...`}
                              {needsToggle && (
                                <div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedIds((prev) => ({
                                        ...prev,
                                        [`note-${note.id}`]: !prev[`note-${note.id}`],
                                      }))
                                    }
                                    className="mt-1.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    {isExpanded ? 'Show less' : 'Read full note'}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Account & Progression Details */}
              {activeTab === 'details' && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  <div className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Account Access Status</span>
                    <span
                      className={`font-semibold ${
                        isUserBlocked
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isUserBlocked ? `Blocked (${blockReason || 'Paused by Admin'})` : 'Active'}
                    </span>
                  </div>

                  <div className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Joining Date &amp; Time</span>
                    <span className="font-medium tabular-nums">
                      {formatFullDateTime(record.joinedAt)} ({record.daysUsingApp}{' '}
                      {record.daysUsingApp === 1 ? 'day' : 'days'} on platform)
                    </span>
                  </div>

                  <div className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Last Active</span>
                    <span className="font-medium tabular-nums">
                      {formatFullDateTime(record.lastActiveAt)}
                    </span>
                  </div>

                  <div className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Level Progress</span>
                    <div className="w-full sm:w-64 space-y-1">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span className="font-semibold">
                          Level {record.badgeLevel} ({record.badgeProgressPercent}%)
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {record.nextLevelXp
                            ? `${record.studyXp.toLocaleString()} / ${record.nextLevelXp.toLocaleString()} XP`
                            : `${record.studyXp.toLocaleString()} XP`}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all"
                          style={{ width: `${record.badgeProgressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Plan &amp; Upgrade Status</span>
                    <span className="font-medium text-right">{record.planDetail}</span>
                  </div>

                  <div className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Quizzes &amp; Study Streak</span>
                    <span className="font-medium tabular-nums">
                      {record.quizzesCompleted} Quizzes · {record.avgQuizAccuracy}% Avg Accuracy · {record.streak} Day Streak
                    </span>
                  </div>

                  {/* Optional Student Profile Info submitted by user */}
                  <div className="px-6 py-4 bg-slate-50/70 dark:bg-[#131722]/60 space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <MapPin size={13} />
                      Student Profile Details (Optional Info)
                    </p>
                    {studentDetails && (studentDetails.fullName || studentDetails.classLevel || studentDetails.dateOfBirth || studentDetails.state || studentDetails.district || studentDetails.bio || studentDetails.achievements) ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        {studentDetails.fullName && (
                          <div>
                            <span className="text-slate-400 block">Full Name</span>
                            <span className="font-semibold text-slate-900 dark:text-white">{studentDetails.fullName}</span>
                          </div>
                        )}
                        {studentDetails.classLevel && (
                          <div>
                            <span className="text-slate-400 block">Class / Exam</span>
                            <span className="font-semibold text-slate-900 dark:text-white">{studentDetails.classLevel}</span>
                          </div>
                        )}
                        {studentDetails.dateOfBirth && (
                          <div>
                            <span className="text-slate-400 block">Date of Birth</span>
                            <span className="font-semibold text-slate-900 dark:text-white tabular-nums">{studentDetails.dateOfBirth}</span>
                          </div>
                        )}
                        {(studentDetails.country || studentDetails.state || studentDetails.district) && (
                          <div>
                            <span className="text-slate-400 block">Location</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {[studentDetails.district, studentDetails.state, studentDetails.country].filter(Boolean).join(', ')}
                            </span>
                          </div>
                        )}
                        {studentDetails.bio && (
                          <div className="sm:col-span-2">
                            <span className="text-slate-400 block">About / Bio</span>
                            <span className="text-slate-700 dark:text-slate-200">{studentDetails.bio}</span>
                          </div>
                        )}
                        {studentDetails.achievements && (
                          <div className="sm:col-span-2">
                            <span className="text-slate-400 block">Achievements</span>
                            <span className="text-slate-700 dark:text-slate-200">{studentDetails.achievements}</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        User has not filled optional profile details yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Block User Confirmation Modal */}
      {showBlockModal && record && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
          <div
            onClick={() => !blockBusy && setShowBlockModal(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <Ban size={18} />
                <h3 className="text-sm font-bold">Block User Account</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBlockModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Blocking{' '}
                <span
                  data-no-translate="true"
                  translate="no"
                  className="font-bold text-slate-900 dark:text-white notranslate"
                >
                  {record.displayName}
                </span>{' '}
                ({record.email || record.id}) will immediately stop them from using NIRAJ SmartStudy AI on any device until you unblock them.
              </p>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Reason (Optional — shown on blocked screen)
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={pendingBlockReason}
                  onChange={(e) => setPendingBlockReason(e.target.value)}
                  placeholder="e.g., Temporarily paused by administrator"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101319] text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={blockBusy}
                  onClick={() => setShowBlockModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={blockBusy}
                  onClick={() => applyBlockStatus(true, pendingBlockReason)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white disabled:opacity-60"
                >
                  {blockBusy ? 'Blocking...' : 'Confirm Block'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Activity History Confirmation Modal */}
      {showClearConfirm && record && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
          <div
            onClick={() => !clearingAll && setShowClearConfirm(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
              <AlertTriangle size={18} />
              <h3 className="text-sm font-bold">Clear User Activity History?</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This will permanently delete all {activities.length} logged chat, talk, search, and tool history entries for{' '}
              <span
                data-no-translate="true"
                translate="no"
                className="font-semibold text-slate-900 dark:text-white notranslate"
              >
                {record.displayName}
              </span>.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={clearingAll}
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingAll}
                onClick={handleClearAllActivity}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white disabled:opacity-60"
              >
                {clearingAll ? 'Deleting...' : 'Delete All History'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Q&A Inspection Modal */}
      {inspectActivity && (
        <div className="fixed inset-0 z-[96] flex items-center justify-center p-4">
          <div
            onClick={() => setInspectActivity(null)}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#171a21] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                    {getCategoryLabel(inspectActivity.category)}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatFullDateTime(inspectActivity.createdAtMs)}
                  </span>
                  {inspectActivity.meta && (
                    <>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="text-slate-500 dark:text-slate-400">{inspectActivity.meta}</span>
                    </>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 break-words">
                  {inspectActivity.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectActivity(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {inspectActivity.prompt && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    User Question / Input
                  </p>
                  <p className="text-xs sm:text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words leading-relaxed">
                    {inspectActivity.prompt}
                  </p>
                </div>
              )}

              {inspectActivity.response && (
                <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/50 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400">
                    Full AI Response / Saved Output
                  </p>
                  <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                    {inspectActivity.response}
                  </p>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const text = [
                    `[${getCategoryLabel(inspectActivity.category)}] ${inspectActivity.title}`,
                    `Time: ${formatFullDateTime(inspectActivity.createdAtMs)}`,
                    inspectActivity.prompt ? `Question:\n${inspectActivity.prompt}` : '',
                    inspectActivity.response ? `Response:\n${inspectActivity.response}` : '',
                  ]
                    .filter(Boolean)
                    .join('\n\n');
                  void copyText(text, `modal-${inspectActivity.id}`);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {copiedId === `modal-${inspectActivity.id}` ? (
                  <>
                    <Check size={13} className="text-emerald-500" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={13} />
                    <span>Copy Full Q&amp;A</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setInspectActivity(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
