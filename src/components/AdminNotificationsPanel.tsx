import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  AppBroadcastNotificationRecord,
  AppNotificationAudience,
  AppNotificationCategory,
  CATEGORY_LABELS,
  deleteAppBroadcastNotificationAdmin,
  publishAppBroadcastNotificationAdmin,
  sanitizeNotificationLink,
  subscribeToAppBroadcastNotifications,
} from '../lib/appNotificationService';
import {
  APP_BRAND_NAME,
  APP_NOTIFICATION_ICON,
  PhoneNotificationPermissionState,
  getPermissionBlockedHint,
  getPhoneNotificationPermission,
  isAdminPhoneAlertsEnabled,
  isRunningInIframe,
  requestAdminPhoneNotificationPermission,
  sendTestAdminPhoneNotification,
  setAdminPhoneAlertsEnabled,
} from '../lib/adminPhoneNotifications';
import { useNotificationCenter } from '../lib/NotificationCenterContext';

interface AdminNotificationsPanelProps {
  isFirestoreAdmin: boolean;
  adminEmail: string;
}

const QUICK_ROUTE_PRESETS = [
  { label: 'Membership Plans', url: '/plans', btn: 'View Plans' },
  { label: 'Current Affairs & GK', url: '/current-affairs', btn: 'Read Today GK' },
  { label: 'XP Leaderboard', url: '/leaderboard', btn: 'Check Rank' },
  { label: 'NIRAJ Live AI', url: '/voice-assistant', btn: 'Talk to AI' },
  { label: 'Smart Quiz', url: '/quiz', btn: 'Start Quiz' },
];

const AUDIENCE_LABELS: Record<AppNotificationAudience, string> = {
  all: 'All Users (Google + Guest)',
  google: 'Google Signed-In Users',
  paid: 'Plus & Pro Members',
  free: 'Free & Guest Users',
};

export const AdminNotificationsPanel: React.FC<AdminNotificationsPanelProps> = ({
  isFirestoreAdmin,
  adminEmail,
}) => {
  const { adminAlerts } = useNotificationCenter();

  // Composer state
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<AppNotificationCategory>('announcement');
  const [targetAudience, setTargetAudience] = useState<AppNotificationAudience>('all');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [sending, setSending] = useState(false);

  // History state
  const [sentList, setSentList] = useState<AppBroadcastNotificationRecord[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Developer-only Phone Bar Alert controls
  const [permState, setPermState] = useState<PhoneNotificationPermissionState>(() =>
    getPhoneNotificationPermission()
  );
  const [adminAlertsOn, setAdminAlertsOn] = useState<boolean>(() =>
    isAdminPhoneAlertsEnabled()
  );
  const [testingAlert, setTestingAlert] = useState(false);
  const inIframe = isRunningInIframe();

  useEffect(() => {
    const unsub = subscribeToAppBroadcastNotifications((items) => {
      setSentList(items);
    });
    return () => unsub();
  }, []);

  const handleToggleDevPhoneAlerts = async () => {
    setNotice(null);
    if (permState !== 'granted') {
      const next = await requestAdminPhoneNotificationPermission();
      setPermState(next);
      if (next === 'granted') {
        setAdminAlertsOn(true);
        setAdminPhoneAlertsEnabled(true);
        setNotice({
          type: 'ok',
          text: 'Developer Phone Bar Alerts ON ho gaye hain! Payment submission, verification aur membership expiry ke alerts sirf aapke phone ke Notification Bar mein aayenge.',
        });
      } else {
        setNotice({ type: 'err', text: getPermissionBlockedHint(next) });
      }
      return;
    }

    const nextEnabled = !adminAlertsOn;
    setAdminAlertsOn(nextEnabled);
    setAdminPhoneAlertsEnabled(nextEnabled);
    setNotice({
      type: 'ok',
      text: nextEnabled
        ? 'Developer Phone Bar Alerts ON kar diye gaye hain.'
        : 'Developer Phone Bar Alerts pause kar diye gaye hain.',
    });
  };

  const handleTestDevAlert = async () => {
    setTestingAlert(true);
    setNotice(null);
    try {
      const res = await sendTestAdminPhoneNotification();
      setPermState(res.permission);
      if (res.ok) {
        setAdminAlertsOn(true);
        setNotice({
          type: 'ok',
          text: 'Test notification aapke phone ke top Notification Bar mein NIRAJ SmartStudy AI logo ke sath bhej diya gaya hai!',
        });
      } else {
        setNotice({ type: 'err', text: getPermissionBlockedHint(res.permission) });
      }
    } finally {
      setTestingAlert(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!isFirestoreAdmin) {
      setNotice({
        type: 'err',
        text: 'Please sign in with your verified Admin Google account first to broadcast app notifications.',
      });
      return;
    }
    setSending(true);
    const res = await publishAppBroadcastNotificationAdmin({
      title,
      message,
      category,
      targetAudience,
      linkUrl,
      linkLabel,
      adminEmail,
    });
    setSending(false);

    if (!res.ok) {
      setNotice({ type: 'err', text: res.error || 'Could not send notification.' });
      return;
    }

    setTitle('');
    setMessage('');
    setLinkUrl('');
    setLinkLabel('');
    setNotice({
      type: 'ok',
      text: 'App Notification live bhej diya gaya hai! Sabhi users ke Bell Icon (unseen badge) aur Phone Notification Bar mein turant dikhega.',
    });
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setNotice(null);
    const res = await deleteAppBroadcastNotificationAdmin(id);
    setDeletingId(null);
    if (!res.ok) {
      setNotice({ type: 'err', text: res.error || 'Could not delete notification.' });
    } else {
      setNotice({ type: 'ok', text: 'Notification sabhi users ke bell se hata diya gaya hai.' });
    }
  };

  const previewLink = sanitizeNotificationLink(linkUrl);
  const previewCategory = CATEGORY_LABELS[category];

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs font-semibold flex items-start justify-between gap-3 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span className="leading-relaxed">{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-current opacity-70 hover:opacity-100 font-black"
          >
            ×
          </button>
        </div>
      )}

      {/* Card 1: Developer-Only Phone Notification Bar Control */}
      <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <img
              src={APP_NOTIFICATION_ICON}
              alt={APP_BRAND_NAME}
              className="w-12 h-12 rounded-2xl object-cover border border-indigo-500/40 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  Developer-Only Phone Bar Alerts
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                  Only Developer Phone
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Payment Submitted, Payment Verified (with User Name), and Membership Expiring/Expired alerts appear <strong>exclusively</strong> on your Developer phone Notification Bar with the <strong>{APP_BRAND_NAME}</strong> name &amp; app logo — never shown to regular users.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleToggleDevPhoneAlerts()}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                permState === 'granted' && adminAlertsOn
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
              }`}
            >
              {permState === 'granted' && adminAlertsOn ? (
                <BellRing size={14} />
              ) : (
                <BellOff size={14} />
              )}
              <span>
                {permState === 'granted'
                  ? adminAlertsOn
                    ? 'Developer Alerts ON'
                    : 'Developer Alerts Paused'
                  : 'Enable Phone Alerts'}
              </span>
            </button>
            <button
              type="button"
              disabled={testingAlert}
              onClick={() => void handleTestDevAlert()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131a] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-60"
            >
              {testingAlert ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />}
              <span>Test Phone Alert</span>
            </button>
          </div>
        </div>

        {inIframe && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
            <strong>Important:</strong> प्रीव्यू मोड में ब्राउज़र Phone Notification Bar ब्लॉक रखता है। असली फ़ोन नोटिफ़िकेशन के लिए इस ऐप को सीधे अपने फ़ोन के <strong>Google Chrome / Installed App</strong> में खोलें और वहाँ <strong>Enable Phone Alerts</strong> पर Allow दबाएँ।
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#10131a] border border-slate-200/80 dark:border-slate-800 flex items-center gap-2.5">
            <ShieldCheck size={16} className="text-sky-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white">Payment Submitted</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">User Name + Plan + UTR</p>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#10131a] border border-slate-200/80 dark:border-slate-800 flex items-center gap-2.5">
            <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white">Payment Verified</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">User Name + Activated Plan</p>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#10131a] border border-slate-200/80 dark:border-slate-800 flex items-center gap-2.5">
            <BellRing size={16} className="text-amber-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white">Membership Expiry</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                24h warning &amp; expired ({adminAlerts.length} logged)
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Card 2: Broadcast App Notification Composer (Sent to ALL Users!) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handlePublish}
          className="lg:col-span-7 bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Send size={16} className="text-indigo-500" />
                <span>Send App Notification to Users</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Delivered instantly to every user&apos;s Bell Icon (with unseen count) and Phone Notification Bar.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Notification Title *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., New SSC / Board Exam Practice Pack Live!"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131a] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Notification Message *
            </label>
            <textarea
              required
              rows={4}
              maxLength={800}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write the full notification message in Hindi, English, or Hinglish..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131a] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AppNotificationCategory)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131a] text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="announcement">Announcement</option>
                <option value="update">App Update</option>
                <option value="offer">Special Offer / Membership</option>
                <option value="exam_alert">Exam Alert / Current Affairs</option>
                <option value="important">Important Notice</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Target Audience
              </label>
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value as AppNotificationAudience)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131a] text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Users (Google + Guest)</option>
                <option value="google">Google Signed-In Users Only</option>
                <option value="paid">Plus &amp; Pro Members Only</option>
                <option value="free">Free &amp; Guest Users Only</option>
              </select>
            </div>
          </div>

          {/* Optional Clickable Link Section */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#10131a] border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Link2 size={14} className="text-indigo-500" />
                <span>Attach Clickable Link (Optional)</span>
              </span>
              <span className="text-[10px] text-slate-400">App route or https:// URL</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                maxLength={400}
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://... or /plans"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161922] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <input
                type="text"
                maxLength={48}
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                placeholder="Button label (e.g. Open Now)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161922] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_ROUTE_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => {
                    setLinkUrl(preset.url);
                    if (!linkLabel.trim()) setLinkLabel(preset.btn);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-[11px] font-semibold text-slate-600 dark:text-slate-300 transition-colors"
                >
                  + {preset.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={sending || !title.trim() || !message.trim()}
            className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
            <span>{sending ? 'Sending Notification...' : 'Send Notification to Users'}</span>
          </button>
        </form>

        {/* Live Preview Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Live Phone Bar Preview
            </h4>
            <div className="rounded-2xl bg-slate-950 text-white border border-slate-800 p-3.5 shadow-lg space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                <span className="flex items-center gap-1.5 font-bold text-slate-200">
                  <img
                    src={APP_NOTIFICATION_ICON}
                    alt={APP_BRAND_NAME}
                    className="w-4 h-4 rounded-full object-cover"
                  />
                  {APP_BRAND_NAME}
                </span>
                <span>now</span>
              </div>
              <div className="flex items-start gap-3">
                <img
                  src={APP_NOTIFICATION_ICON}
                  alt={APP_BRAND_NAME}
                  className="w-10 h-10 rounded-xl object-cover shrink-0 border border-white/10"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-white truncate">
                    {title.trim() || 'Your Notification Title'}
                  </p>
                  <p className="text-[11px] text-slate-300 line-clamp-2 mt-0.5 leading-relaxed">
                    {message.trim() || 'Your notification message will appear here in every user’s phone notification bar.'}
                  </p>
                </div>
              </div>
            </div>

            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 pt-2">
              In-App Bell Drawer Preview
            </h4>
            <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/20 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold ${previewCategory.colorClass}`}
                >
                  <Sparkles size={10} />
                  {previewCategory.label}
                </span>
                <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                  <Users size={11} />
                  {AUDIENCE_LABELS[targetAudience]}
                </span>
              </div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {title.trim() || 'Notification Title'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {message.trim() || 'Students see an unseen badge count on the Bell icon until they read this notification.'}
              </p>
              {previewLink && (
                <div className="pt-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
                    <ExternalLink size={12} />
                    <span>{linkLabel.trim() || 'Open Link'}</span>
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Sent Notifications History & Management */}
      <section className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Sent App Notifications ({sentList.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active notifications currently visible inside users&apos; Bell drawer. Deleting removes them immediately.
            </p>
          </div>
        </div>

        {sentList.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No broadcast notifications sent yet. Use the form above to send your first app notification!
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {sentList.map((item) => {
              const cat = CATEGORY_LABELS[item.category] || CATEGORY_LABELS.announcement;
              return (
                <div
                  key={item.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold ${cat.colorClass}`}
                      >
                        {cat.label}
                      </span>
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {AUDIENCE_LABELS[item.targetAudience]}
                      </span>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {new Date(item.createdAtMs).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                      {item.message}
                    </p>
                    {item.linkUrl && (
                      <p className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 truncate">
                        Link: {item.linkUrl} {item.linkLabel ? `(${item.linkLabel})` : ''}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => void handleDelete(item.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition-colors shrink-0 self-start disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                    <span>{deletingId === item.id ? 'Removing...' : 'Delete'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
