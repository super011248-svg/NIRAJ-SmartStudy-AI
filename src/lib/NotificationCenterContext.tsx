import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from './AuthContext';
import { useMembership } from './MembershipContext';
import { useUsageLimits } from './UsageLimitContext';
import { isVerifiedOwnerUser } from './ownerConfig';
import {
  AppBroadcastNotificationRecord,
  subscribeToAppBroadcastNotifications,
} from './appNotificationService';
import {
  getAlreadyNotifiedPaymentIds,
  isAdminPhoneAlertsEnabled,
  isUserPhoneAlertsEnabled,
  markPaymentIdsNotified,
  showAdminMembershipExpiryNotification,
  showAdminPaymentVerifiedNotification,
  showAdminPhonePaymentNotification,
  showAppBroadcastPhoneNotification,
} from './adminPhoneNotifications';

const SEEN_APP_NOTIFS_PREFIX = 'niraj_seen_app_notifs_v1_';
const SEEN_ADMIN_ALERTS_KEY = 'niraj_seen_admin_alerts_v1';
const ADMIN_ALERTS_LOG_KEY = 'niraj_admin_alerts_log_v1';
const NOTIFIED_BROADCAST_IDS_KEY = 'niraj_notified_broadcast_ids_v1';

export type AdminAlertKind =
  | 'payment_submitted'
  | 'payment_verified'
  | 'payment_rejected'
  | 'membership_expiring'
  | 'membership_expired';

export interface AdminAlertItem {
  id: string;
  kind: AdminAlertKind;
  title: string;
  message: string;
  userName: string;
  planId?: string;
  amountInr?: number;
  utrNumber?: string;
  url: string;
  createdAtMs: number;
}

interface NotificationCenterContextValue {
  /** Visible app notifications for the current user (filtered by audience) */
  appNotifications: AppBroadcastNotificationRecord[];
  /** Admin-only real-time alerts (payment submitted, payment verified, membership expiry). ALWAYS empty for regular users! */
  adminAlerts: AdminAlertItem[];
  /** True only when verified developer/admin account is logged in */
  isDeveloperAdmin: boolean;
  /** Unseen count of app notifications */
  appUnreadCount: number;
  /** Unseen count of admin-only alerts (0 for regular users) */
  adminUnreadCount: number;
  /** Combined unseen badge count shown on the Bell icon */
  totalUnreadCount: number;
  isAppNotificationSeen: (id: string) => boolean;
  isAdminAlertSeen: (id: string) => boolean;
  markAppNotificationSeen: (id: string) => void;
  markAllAppNotificationsSeen: () => void;
  markAdminAlertSeen: (id: string) => void;
  markAllAdminAlertsSeen: () => void;
  clearAdminAlerts: () => void;
  /** Latest live floating toast banner (developer-only events) */
  liveAdminToast: AdminAlertItem | null;
  dismissLiveAdminToast: () => void;
}

const NotificationCenterContext = createContext<NotificationCenterContextValue>({
  appNotifications: [],
  adminAlerts: [],
  isDeveloperAdmin: false,
  appUnreadCount: 0,
  adminUnreadCount: 0,
  totalUnreadCount: 0,
  isAppNotificationSeen: () => true,
  isAdminAlertSeen: () => true,
  markAppNotificationSeen: () => {},
  markAllAppNotificationsSeen: () => {},
  markAdminAlertSeen: () => {},
  markAllAdminAlertsSeen: () => {},
  clearAdminAlerts: () => {},
  liveAdminToast: null,
  dismissLiveAdminToast: () => {},
});

function readStringSet(key: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.map(String));
  } catch {
    // ignore corrupt cache
  }
  return new Set();
}

function writeStringSet(key: string, values: Set<string>, max = 300): void {
  if (typeof window === 'undefined') return;
  try {
    const arr = Array.from(values).slice(-max);
    localStorage.setItem(key, JSON.stringify(arr));
  } catch {
    // ignore storage quota
  }
}

function readAdminAlertLog(): AdminAlertItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ADMIN_ALERTS_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is AdminAlertItem => Boolean(x && typeof x.id === 'string' && typeof x.title === 'string'))
      .slice(0, 60);
  } catch {
    return [];
  }
}

function writeAdminAlertLog(items: AdminAlertItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ADMIN_ALERTS_LOG_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // ignore
  }
}

export const NotificationCenterProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, authReady } = useAuth();
  const { activePlan } = useMembership();
  const { guestId } = useUsageLimits();

  const identityKey = user?.uid || guestId || 'guest';
  const seenAppStorageKey = `${SEEN_APP_NOTIFS_PREFIX}${identityKey}`;

  // STRICTLY locked ONLY to the verified developer/owner Gmail (nirajkannaujiya920@gmail.com).
  // No other Gmail account or guest user ever receives or sees any Admin notification or UI.
  const isDeveloperAdmin = Boolean(authReady && isVerifiedOwnerUser(user));

  const [rawAppNotifs, setRawAppNotifs] = useState<AppBroadcastNotificationRecord[]>([]);
  const [seenAppIds, setSeenAppIds] = useState<Set<string>>(() =>
    readStringSet(seenAppStorageKey)
  );
  const [adminAlerts, setAdminAlerts] = useState<AdminAlertItem[]>(() =>
    readAdminAlertLog()
  );
  const [seenAdminIds, setSeenAdminIds] = useState<Set<string>>(() =>
    readStringSet(SEEN_ADMIN_ALERTS_KEY)
  );
  const [liveAdminToast, setLiveAdminToast] = useState<AdminAlertItem | null>(null);

  const [adminPhoneEnabled, setAdminPhoneEnabled] = useState<boolean>(() =>
    isAdminPhoneAlertsEnabled()
  );
  const [userPhoneEnabled, setUserPhoneEnabled] = useState<boolean>(() =>
    isUserPhoneAlertsEnabled()
  );

  const appNotifsInitRef = useRef(false);
  const notifiedBroadcastIdsRef = useRef<Set<string>>(
    readStringSet(NOTIFIED_BROADCAST_IDS_KEY)
  );

  const paymentStatusMapRef = useRef<Map<string, string>>(new Map());
  const paymentsInitRef = useRef(false);
  const notifiedAdminEventIdsRef = useRef<Set<string>>(getAlreadyNotifiedPaymentIds());
  const toastTimerRef = useRef<number | null>(null);

  // Sync seen app notification set when user/guest switches
  useEffect(() => {
    setSeenAppIds(readStringSet(seenAppStorageKey));
  }, [seenAppStorageKey]);

  // Listen to alert toggle changes
  useEffect(() => {
    const onAdminToggle = () => setAdminPhoneEnabled(isAdminPhoneAlertsEnabled());
    const onUserToggle = () => setUserPhoneEnabled(isUserPhoneAlertsEnabled());
    window.addEventListener('niraj-admin-phone-alerts-changed', onAdminToggle);
    window.addEventListener('niraj-user-phone-alerts-changed', onUserToggle);
    return () => {
      window.removeEventListener('niraj-admin-phone-alerts-changed', onAdminToggle);
      window.removeEventListener('niraj-user-phone-alerts-changed', onUserToggle);
    };
  }, []);

  // Filter broadcast notifications for current user's audience
  const appNotifications = useMemo(() => {
    const isGoogle = Boolean(user);
    const isPaid = activePlan === 'plus' || activePlan === 'pro';
    return rawAppNotifs.filter((item) => {
      if (isDeveloperAdmin) return true; // Admin sees all broadcasts
      if (item.targetAudience === 'all') return true;
      if (item.targetAudience === 'google') return isGoogle;
      if (item.targetAudience === 'paid') return isPaid;
      if (item.targetAudience === 'free') return !isPaid;
      return true;
    });
  }, [rawAppNotifs, user, activePlan, isDeveloperAdmin]);

  // 1) Real-time App Broadcast Notifications listener (ALL USERS: Google & Guest)
  useEffect(() => {
    const unsub = subscribeToAppBroadcastNotifications(
      (items) => {
        setRawAppNotifs(items);

        if (!appNotifsInitRef.current) {
          appNotifsInitRef.current = true;
          // Record existing IDs so initial page load doesn't flood Phone Notification Bar
          // (They STILL appear as unseen in the Bell icon until the user views them!)
          items.forEach((it) => notifiedBroadcastIdsRef.current.add(it.id));
          writeStringSet(NOTIFIED_BROADCAST_IDS_KEY, notifiedBroadcastIdsRef.current);
          return;
        }

        const fresh = items.filter((it) => !notifiedBroadcastIdsRef.current.has(it.id));
        if (fresh.length === 0) return;

        fresh.forEach((it) => notifiedBroadcastIdsRef.current.add(it.id));
        writeStringSet(NOTIFIED_BROADCAST_IDS_KEY, notifiedBroadcastIdsRef.current);

        if (userPhoneEnabled) {
          fresh.forEach((notif) => {
            void showAppBroadcastPhoneNotification({
              id: notif.id,
              title: notif.title,
              message: notif.message,
              linkUrl: notif.linkUrl,
            });
          });
        }
      },
      () => {
        // Non-fatal if offline
      }
    );

    return () => unsub();
  }, [userPhoneEnabled]);

  const pushAdminAlert = useCallback((alert: AdminAlertItem, showToast = true) => {
    setAdminAlerts((prev) => {
      if (prev.some((p) => p.id === alert.id)) return prev;
      const next = [alert, ...prev].slice(0, 60);
      writeAdminAlertLog(next);
      return next;
    });
    if (showToast) {
      setLiveAdminToast(alert);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setLiveAdminToast(null);
      }, 14000);
    }
  }, []);

  // 2) Developer/Admin-ONLY Real-Time Payment Submissions & Payment Verifications Watcher
  useEffect(() => {
    if (!isDeveloperAdmin) {
      paymentsInitRef.current = false;
      paymentStatusMapRef.current.clear();
      setLiveAdminToast(null);
      return;
    }

    const q = query(collection(db, 'paymentRequests'), limit(60));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            docId: docSnap.id,
            submissionId: String(d.submissionId || docSnap.id),
            userName: String(d.userName || 'Student'),
            userEmail: String(d.userEmail || ''),
            planId: String(d.planId || 'pro'),
            billingCycle: String(d.billingCycle || 'monthly'),
            amountInr: Number(d.amountInr || 0),
            utrNumber: String(d.utrNumber || ''),
            status: String(d.status || 'pending'),
          };
        });

        if (!paymentsInitRef.current) {
          paymentsInitRef.current = true;
          const initKeys: string[] = [];
          docs.forEach((item) => {
            paymentStatusMapRef.current.set(item.submissionId, item.status);
            initKeys.push(`pay_${item.submissionId}_${item.status}`);
          });
          initKeys.forEach((k) => notifiedAdminEventIdsRef.current.add(k));
          markPaymentIdsNotified(initKeys);
          return;
        }

        const newlyNotifiedKeys: string[] = [];

        docs.forEach((item) => {
          const prevStatus = paymentStatusMapRef.current.get(item.submissionId);
          paymentStatusMapRef.current.set(item.submissionId, item.status);

          const eventKey = `pay_${item.submissionId}_${item.status}`;
          if (notifiedAdminEventIdsRef.current.has(eventKey)) return;

          // Case A: Brand new pending payment screenshot submitted
          if (!prevStatus && item.status === 'pending') {
            notifiedAdminEventIdsRef.current.add(eventKey);
            newlyNotifiedKeys.push(eventKey);

            const alert: AdminAlertItem = {
              id: eventKey,
              kind: 'payment_submitted',
              title: `New ${item.planId.toUpperCase()} Payment (₹${item.amountInr.toLocaleString('en-IN')})`,
              message: `${item.userName} ने पेमेंट स्क्रीनशॉट और UTR (${item.utrNumber}) सबमिट किया है।`,
              userName: item.userName,
              planId: item.planId,
              amountInr: item.amountInr,
              utrNumber: item.utrNumber,
              url: '/admin?tab=subscriptions',
              createdAtMs: Date.now(),
            };
            pushAdminAlert(alert, true);
            if (adminPhoneEnabled) {
              void showAdminPhonePaymentNotification(item);
            }
            return;
          }

          // Case B: Payment verified & approved!
          if (prevStatus && prevStatus !== 'approved' && item.status === 'approved') {
            notifiedAdminEventIdsRef.current.add(eventKey);
            newlyNotifiedKeys.push(eventKey);

            const alert: AdminAlertItem = {
              id: eventKey,
              kind: 'payment_verified',
              title: `Payment Verified · ${item.userName}`,
              message: `${item.userName} का ${item.planId.toUpperCase()} (₹${item.amountInr.toLocaleString('en-IN')}) पेमेंट वेरीफाई और एक्टिवेट हो गया है।`,
              userName: item.userName,
              planId: item.planId,
              amountInr: item.amountInr,
              utrNumber: item.utrNumber,
              url: '/admin?tab=subscriptions',
              createdAtMs: Date.now(),
            };
            pushAdminAlert(alert, true);
            if (adminPhoneEnabled) {
              void showAdminPaymentVerifiedNotification(item);
            }
            return;
          }

          // Case C: Payment rejected
          if (prevStatus && prevStatus !== 'rejected' && item.status === 'rejected') {
            notifiedAdminEventIdsRef.current.add(eventKey);
            newlyNotifiedKeys.push(eventKey);

            pushAdminAlert(
              {
                id: eventKey,
                kind: 'payment_rejected',
                title: `Payment Rejected · ${item.userName}`,
                message: `${item.userName} का ${item.planId.toUpperCase()} पेमेंट रिजेक्ट किया गया (UTR: ${item.utrNumber}).`,
                userName: item.userName,
                planId: item.planId,
                amountInr: item.amountInr,
                utrNumber: item.utrNumber,
                url: '/admin?tab=subscriptions',
                createdAtMs: Date.now(),
              },
              false
            );
          }
        });

        if (newlyNotifiedKeys.length > 0) {
          markPaymentIdsNotified(newlyNotifiedKeys);
        }
      },
      () => {
        // Non-fatal if missing admin claim
      }
    );

    return () => unsubscribe();
  }, [isDeveloperAdmin, adminPhoneEnabled, pushAdminAlert]);

  // 3) Developer/Admin-ONLY Membership Expiry / Expiring Soon Watcher
  useEffect(() => {
    if (!isDeveloperAdmin) return;

    const q = query(collection(db, 'userSubscriptions'), limit(80));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const now = Date.now();
        const ONE_DAY_MS = 24 * 60 * 60 * 1000;
        const newlyNotifiedKeys: string[] = [];

        snapshot.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const plan = String(d.plan || 'free');
          if (plan !== 'plus' && plan !== 'pro') return;
          const expiresAtRaw = typeof d.expiresAt === 'string' ? d.expiresAt : '';
          const expiresMs = expiresAtRaw ? Date.parse(expiresAtRaw) : NaN;
          if (!Number.isFinite(expiresMs)) return;

          const userId = String(d.userId || docSnap.id);
          const userEmail = typeof d.email === 'string' ? d.email : '';
          const userName = userEmail ? userEmail.split('@')[0] : userId;

          const alreadyExpired = expiresMs <= now;
          const expiringSoon = !alreadyExpired && expiresMs - now <= ONE_DAY_MS;
          if (!alreadyExpired && !expiringSoon) return;

          const stateTag = alreadyExpired ? 'expired' : 'expiring';
          const eventKey = `sub_${userId}_${expiresAtRaw.slice(0, 10)}_${stateTag}`;
          if (notifiedAdminEventIdsRef.current.has(eventKey)) return;

          notifiedAdminEventIdsRef.current.add(eventKey);
          newlyNotifiedKeys.push(eventKey);

          const alert: AdminAlertItem = {
            id: eventKey,
            kind: alreadyExpired ? 'membership_expired' : 'membership_expiring',
            title: alreadyExpired
              ? `Membership Expired · ${userName}`
              : `Membership Expiring Soon · ${userName}`,
            message: alreadyExpired
              ? `${userEmail || userName} का ${plan.toUpperCase()} मेंबरशिप खत्म हो गया है।`
              : `${userEmail || userName} का ${plan.toUpperCase()} मेंबरशिप 24 घंटे के अंदर खत्म होने वाला है।`,
            userName: userEmail || userName,
            planId: plan,
            url: '/admin?tab=subscriptions',
            createdAtMs: Date.now(),
          };

          pushAdminAlert(alert, true);
          if (adminPhoneEnabled) {
            void showAdminMembershipExpiryNotification({
              userId,
              userName,
              userEmail,
              planId: plan,
              expiresAtIso: expiresAtRaw,
              alreadyExpired,
            });
          }
        });

        if (newlyNotifiedKeys.length > 0) {
          markPaymentIdsNotified(newlyNotifiedKeys);
        }
      },
      () => {
        // Non-fatal
      }
    );

    return () => unsubscribe();
  }, [isDeveloperAdmin, adminPhoneEnabled, pushAdminAlert]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const isAppNotificationSeen = useCallback(
    (id: string) => seenAppIds.has(id),
    [seenAppIds]
  );

  const isAdminAlertSeen = useCallback(
    (id: string) => seenAdminIds.has(id),
    [seenAdminIds]
  );

  const markAppNotificationSeen = useCallback(
    (id: string) => {
      setSeenAppIds((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev);
        next.add(id);
        writeStringSet(seenAppStorageKey, next);
        return next;
      });
    },
    [seenAppStorageKey]
  );

  const markAllAppNotificationsSeen = useCallback(() => {
    setSeenAppIds((prev) => {
      const next = new Set(prev);
      appNotifications.forEach((n) => next.add(n.id));
      writeStringSet(seenAppStorageKey, next);
      return next;
    });
  }, [appNotifications, seenAppStorageKey]);

  const markAdminAlertSeen = useCallback((id: string) => {
    setSeenAdminIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      writeStringSet(SEEN_ADMIN_ALERTS_KEY, next);
      return next;
    });
  }, []);

  const markAllAdminAlertsSeen = useCallback(() => {
    setSeenAdminIds((prev) => {
      const next = new Set(prev);
      adminAlerts.forEach((a) => next.add(a.id));
      writeStringSet(SEEN_ADMIN_ALERTS_KEY, next);
      return next;
    });
  }, [adminAlerts]);

  const clearAdminAlerts = useCallback(() => {
    setAdminAlerts([]);
    writeAdminAlertLog([]);
  }, []);

  const dismissLiveAdminToast = useCallback(() => {
    setLiveAdminToast(null);
  }, []);

  const visibleAdminAlerts = useMemo(
    () => (isDeveloperAdmin ? adminAlerts : []),
    [isDeveloperAdmin, adminAlerts]
  );

  const appUnreadCount = useMemo(
    () => appNotifications.filter((n) => !seenAppIds.has(n.id)).length,
    [appNotifications, seenAppIds]
  );

  const adminUnreadCount = useMemo(
    () =>
      isDeveloperAdmin
        ? visibleAdminAlerts.filter((a) => !seenAdminIds.has(a.id)).length
        : 0,
    [isDeveloperAdmin, visibleAdminAlerts, seenAdminIds]
  );

  const totalUnreadCount = appUnreadCount + adminUnreadCount;

  return (
    <NotificationCenterContext.Provider
      value={{
        appNotifications,
        adminAlerts: visibleAdminAlerts,
        isDeveloperAdmin,
        appUnreadCount,
        adminUnreadCount,
        totalUnreadCount,
        isAppNotificationSeen,
        isAdminAlertSeen,
        markAppNotificationSeen,
        markAllAppNotificationsSeen,
        markAdminAlertSeen,
        markAllAdminAlertsSeen,
        clearAdminAlerts,
        liveAdminToast: isDeveloperAdmin ? liveAdminToast : null,
        dismissLiveAdminToast,
      }}
    >
      {children}
    </NotificationCenterContext.Provider>
  );
};

export const useNotificationCenter = () => useContext(NotificationCenterContext);
