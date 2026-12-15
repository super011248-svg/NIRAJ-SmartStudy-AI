import { playAdminPaymentAlertChime } from './splashAudio';

const ADMIN_PHONE_ALERTS_KEY = 'niraj_admin_phone_alerts_enabled_v1';
const USER_PHONE_ALERTS_KEY = 'niraj_user_phone_alerts_enabled_v1';
const ADMIN_NOTIFIED_PAYMENTS_KEY = 'niraj_admin_notified_payment_ids_v1';

export const APP_BRAND_NAME = 'NIRAJ SmartStudy AI';
export const APP_NOTIFICATION_ICON =
  '/assets/aistudio/file_00000000e69c8211994bb8999ac2c98c_84f7485c.png';

export type PhoneNotificationPermissionState = NotificationPermission | 'unsupported';

export interface AdminPaymentNotificationPayload {
  submissionId: string;
  userName: string;
  userEmail: string;
  planId: string;
  billingCycle: string;
  amountInr: number;
  utrNumber: string;
}

export interface AdminExpiryNotificationPayload {
  userId: string;
  userName: string;
  userEmail: string;
  planId: string;
  expiresAtIso: string;
  alreadyExpired: boolean;
}

export interface AppBroadcastPhonePayload {
  id: string;
  title: string;
  message: string;
  linkUrl?: string;
}

export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isPhoneNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getPhoneNotificationPermission(): PhoneNotificationPermissionState {
  if (!isPhoneNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function isAdminPhoneAlertsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(ADMIN_PHONE_ALERTS_KEY);
    return raw === null ? true : raw !== 'false';
  } catch {
    return true;
  }
}

export function setAdminPhoneAlertsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ADMIN_PHONE_ALERTS_KEY, enabled ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('niraj-admin-phone-alerts-changed', { detail: { enabled } }));
  } catch {
    // ignore storage errors
  }
}

export function isUserPhoneAlertsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(USER_PHONE_ALERTS_KEY);
    return raw === null ? true : raw !== 'false';
  } catch {
    return true;
  }
}

export function setUserPhoneAlertsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(USER_PHONE_ALERTS_KEY, enabled ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('niraj-user-phone-alerts-changed', { detail: { enabled } }));
  } catch {
    // ignore storage errors
  }
}

export async function requestAdminPhoneNotificationPermission(): Promise<PhoneNotificationPermissionState> {
  if (!isPhoneNotificationSupported()) return 'unsupported';
  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setAdminPhoneAlertsEnabled(true);
      setUserPhoneAlertsEnabled(true);
    }
    return perm;
  } catch {
    return getPhoneNotificationPermission();
  }
}

export function getPermissionBlockedHint(permission: PhoneNotificationPermissionState): string {
  if (permission === 'unsupported') {
    return 'इस ब्राउज़र में Phone Bar Notification सपोर्टेड नहीं है। कृपया Google Chrome या Installed App में खोलें।';
  }
  if (isRunningInIframe()) {
    return 'प्रीव्यू मोड में ब्राउज़र फ़ोन नोटिफ़िकेशन ब्लॉक करता है। असली फ़ोन नोटिफ़िकेशन बार अलर्ट के लिए कृपया ऐप को सीधे अपने Google Chrome ब्राउज़र या Installed App में खोलकर Allow करें।';
  }
  return 'नोटिफ़िकेशन अनुमति ब्लॉक है। फ़ोन की Chrome Settings → Site Settings → Notifications में जाकर इस साइट को Allow करें।';
}

export function getAlreadyNotifiedPaymentIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(ADMIN_NOTIFIED_PAYMENTS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.map(String));
    }
  } catch {
    // ignore corrupt cache
  }
  return new Set();
}

export function markPaymentIdsNotified(ids: string[]): void {
  if (typeof window === 'undefined' || ids.length === 0) return;
  try {
    const existing = Array.from(getAlreadyNotifiedPaymentIds());
    const merged = Array.from(new Set([...existing, ...ids])).slice(-300);
    localStorage.setItem(ADMIN_NOTIFIED_PAYMENTS_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
}

function vibratePhone(pattern: number[] = [180, 80, 200]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported vibration
  }
}

async function dispatchSystemBarNotification(params: {
  title: string;
  body: string;
  tag: string;
  url: string;
  requireInteraction?: boolean;
}): Promise<boolean> {
  if (!isPhoneNotificationSupported()) return false;
  if (Notification.permission !== 'granted') return false;

  const notifOptions: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
  } = {
    body: params.body,
    icon: APP_NOTIFICATION_ICON,
    badge: APP_NOTIFICATION_ICON,
    tag: params.tag,
    renotify: true,
    requireInteraction: params.requireInteraction ?? true,
    vibrate: [200, 90, 220],
    data: { url: params.url },
  };

  // Prefer ServiceWorkerRegistration.showNotification() — required on Android Chrome for system Notification Bar!
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg =
        (await navigator.serviceWorker.getRegistration()) ||
        (await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
        ]));
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(params.title, notifOptions);
        return true;
      }
    } catch {
      // Fallback below
    }
  }

  // Desktop browser fallback
  try {
    const n = new Notification(params.title, notifOptions);
    n.onclick = () => {
      window.focus();
      if (/^https?:\/\//i.test(params.url) && !params.url.startsWith(window.location.origin)) {
        window.location.assign(params.url);
      } else {
        window.location.assign(params.url);
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Developer-only Phone Bar Alert: New Membership Payment Screenshot Submitted
 */
export async function showAdminPhonePaymentNotification(
  payload: AdminPaymentNotificationPayload
): Promise<boolean> {
  vibratePhone([200, 80, 220]);
  void playAdminPaymentAlertChime();

  const planLabel = (payload.planId || 'PRO').toUpperCase();
  const amountLabel = `₹${Number(payload.amountInr || 0).toLocaleString('en-IN')}`;
  const title = `${APP_BRAND_NAME} · New ${planLabel} Payment (${amountLabel})`;
  const body = `${payload.userName || 'Student'} ने ${planLabel} मेंबरशिप का पेमेंट सबमिट किया है (UTR: ${payload.utrNumber})। Verify करने के लिए टैप करें।`;

  return dispatchSystemBarNotification({
    title,
    body,
    tag: `niraj-admin-payment-${payload.submissionId}`,
    url: '/admin?tab=subscriptions',
    requireInteraction: true,
  });
}

/**
 * Developer-only Phone Bar Alert: Payment Verified & Membership Activated
 */
export async function showAdminPaymentVerifiedNotification(
  payload: AdminPaymentNotificationPayload
): Promise<boolean> {
  vibratePhone([150, 70, 180]);
  void playAdminPaymentAlertChime();

  const planLabel = (payload.planId || 'PRO').toUpperCase();
  const amountLabel = `₹${Number(payload.amountInr || 0).toLocaleString('en-IN')}`;
  const title = `${APP_BRAND_NAME} · Payment Verified ✅`;
  const body = `${payload.userName || 'Student'} का ${planLabel} (${amountLabel}) पेमेंट वेरीफाई हो गया है और मेंबरशिप एक्टिवेट हो गई है।`;

  return dispatchSystemBarNotification({
    title,
    body,
    tag: `niraj-admin-verified-${payload.submissionId}`,
    url: '/admin?tab=subscriptions',
    requireInteraction: true,
  });
}

/**
 * Developer-only Phone Bar Alert: User Membership Expiring Soon or Expired
 */
export async function showAdminMembershipExpiryNotification(
  payload: AdminExpiryNotificationPayload
): Promise<boolean> {
  vibratePhone([160, 90, 160]);
  void playAdminPaymentAlertChime();

  const planLabel = (payload.planId || 'PRO').toUpperCase();
  const who = payload.userName || payload.userEmail || payload.userId;
  const title = payload.alreadyExpired
    ? `${APP_BRAND_NAME} · Membership Expired`
    : `${APP_BRAND_NAME} · Membership Expiring Soon`;
  const body = payload.alreadyExpired
    ? `${who} का ${planLabel} मेंबरशिप प्लान खत्म हो गया है। Admin Panel देखने के लिए टैप करें।`
    : `${who} का ${planLabel} मेंबरशिप प्लान जल्द ही (24 घंटे के अंदर) खत्म होने वाला है।`;

  return dispatchSystemBarNotification({
    title,
    body,
    tag: `niraj-admin-expiry-${payload.userId}-${payload.alreadyExpired ? 'exp' : 'soon'}`,
    url: '/admin?tab=subscriptions',
    requireInteraction: false,
  });
}

/**
 * All-Users Phone Bar Alert: Admin-Sent App Broadcast Notification (with optional link)
 */
export async function showAppBroadcastPhoneNotification(
  payload: AppBroadcastPhonePayload
): Promise<boolean> {
  vibratePhone([140, 70, 140]);
  const title = `${APP_BRAND_NAME} · ${payload.title}`;
  const targetUrl =
    payload.linkUrl && payload.linkUrl.trim() ? payload.linkUrl.trim() : '/';

  return dispatchSystemBarNotification({
    title,
    body: payload.message,
    tag: `niraj-app-broadcast-${payload.id}`,
    url: targetUrl,
    requireInteraction: false,
  });
}

export async function sendTestAdminPhoneNotification(): Promise<{
  ok: boolean;
  permission: PhoneNotificationPermissionState;
}> {
  let permission = getPhoneNotificationPermission();
  if (permission === 'default') {
    permission = await requestAdminPhoneNotificationPermission();
  }
  if (permission !== 'granted') {
    return { ok: false, permission };
  }

  const delivered = await showAdminPhonePaymentNotification({
    submissionId: `TEST-${Date.now()}`,
    userName: 'Niraj Demo Student',
    userEmail: 'student@example.com',
    planId: 'pro',
    billingCycle: 'monthly',
    amountInr: 99,
    utrNumber: '434512890123',
  });

  return { ok: delivered, permission };
}
