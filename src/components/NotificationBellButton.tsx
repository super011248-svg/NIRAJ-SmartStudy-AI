import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  ExternalLink,
  Link2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useNotificationCenter } from '../lib/NotificationCenterContext';
import { CATEGORY_LABELS } from '../lib/appNotificationService';
import {
  APP_BRAND_NAME,
  APP_NOTIFICATION_ICON,
  PhoneNotificationPermissionState,
  getPermissionBlockedHint,
  getPhoneNotificationPermission,
  isUserPhoneAlertsEnabled,
  requestAdminPhoneNotificationPermission,
  setUserPhoneAlertsEnabled,
} from '../lib/adminPhoneNotifications';

function formatRelativeTime(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export const NotificationBellButton: React.FC = () => {
  const navigate = useNavigate();
  const {
    appNotifications,
    adminAlerts,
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
  } = useNotificationCenter();

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'app' | 'admin'>('app');
  const [permState, setPermState] = useState<PhoneNotificationPermissionState>(() =>
    getPhoneNotificationPermission()
  );
  const [phoneAlertsOn, setPhoneAlertsOn] = useState<boolean>(() =>
    isUserPhoneAlertsEnabled()
  );
  const [permMessage, setPermMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPermState(getPhoneNotificationPermission());
    setPhoneAlertsOn(isUserPhoneAlertsEnabled());
    setPermMessage(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // If user is not developer admin, never show admin tab
  const effectiveTab = isDeveloperAdmin ? activeTab : 'app';

  const handleTogglePhoneAlerts = async () => {
    setPermMessage(null);
    if (permState === 'granted') {
      const next = !phoneAlertsOn;
      setUserPhoneAlertsEnabled(next);
      setPhoneAlertsOn(next);
      return;
    }

    const res = await requestAdminPhoneNotificationPermission();
    setPermState(res);
    if (res === 'granted') {
      setUserPhoneAlertsEnabled(true);
      setPhoneAlertsOn(true);
      setPermMessage('Phone Notification Bar alerts enabled!');
    } else {
      setPermMessage(getPermissionBlockedHint(res));
    }
  };

  const handleOpenLink = (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    setIsOpen(false);
    if (trimmed.startsWith('/')) {
      navigate(trimmed);
    } else if (/^https?:\/\//i.test(trimmed)) {
      window.location.assign(trimmed);
    }
  };

  const badgeText = totalUnreadCount > 99 ? '99+' : String(totalUnreadCount);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={
          totalUnreadCount > 0
            ? `Notifications (${totalUnreadCount} unseen)`
            : 'Notifications'
        }
        title={
          totalUnreadCount > 0
            ? `${totalUnreadCount} unseen notifications`
            : 'Notifications'
        }
        className={`relative p-1.5 sm:p-2 rounded-lg transition-colors shrink-0 ${
          isOpen
            ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
            : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300'
        }`}
      >
        {totalUnreadCount > 0 ? (
          <BellRing size={19} className="text-blue-600 dark:text-blue-400" />
        ) : (
          <Bell size={19} />
        )}
        {totalUnreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black leading-none flex items-center justify-center ring-2 ring-white dark:ring-[#1e1e1e] tabular-nums shadow-sm">
            {badgeText}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[75] flex items-start justify-end pt-16 px-2.5 sm:px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              className="relative z-10 mt-1.5 w-full max-w-sm sm:max-w-md bg-white dark:bg-[#171a22] border border-gray-200 dark:border-gray-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
            >
              {/* Header */}
              <div className="px-4 py-3.5 bg-gray-50/90 dark:bg-[#12151d] border-b border-gray-200/80 dark:border-gray-800 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={APP_NOTIFICATION_ICON}
                    alt={APP_BRAND_NAME}
                    className="w-8 h-8 rounded-full object-cover border border-blue-500/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-black text-gray-900 dark:text-white truncate">
                        Notifications
                      </h3>
                      {totalUnreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black tabular-nums">
                          {totalUnreadCount} New
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                      {APP_BRAND_NAME}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {effectiveTab === 'app' && appUnreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllAppNotificationsSeen}
                      title="Mark all seen"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-[11px] font-bold transition-colors"
                    >
                      <CheckCheck size={13} />
                      <span>Mark Seen</span>
                    </button>
                  )}
                  {effectiveTab === 'admin' && adminUnreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllAdminAlertsSeen}
                      title="Mark all admin alerts seen"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-[11px] font-bold transition-colors"
                    >
                      <CheckCheck size={13} />
                      <span>Mark Seen</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close notifications"
                    className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-200/60 dark:hover:bg-gray-800 transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Developer-Only Segmented Switcher (Invisible to Regular Users) */}
              {isDeveloperAdmin && (
                <div className="px-3.5 pt-2.5 pb-1 bg-white dark:bg-[#171a22] shrink-0">
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-gray-100 dark:bg-[#10131a]">
                    <button
                      type="button"
                      onClick={() => setActiveTab('app')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold transition-colors ${
                        effectiveTab === 'app'
                          ? 'bg-white dark:bg-[#1d2230] text-blue-600 dark:text-blue-400 shadow-xs'
                          : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                      }`}
                    >
                      <Bell size={13} />
                      <span>App Updates</span>
                      {appUnreadCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black tabular-nums">
                          {appUnreadCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('admin')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold transition-colors ${
                        effectiveTab === 'admin'
                          ? 'bg-white dark:bg-[#1d2230] text-emerald-600 dark:text-emerald-400 shadow-xs'
                          : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                      }`}
                    >
                      <ShieldCheck size={13} />
                      <span>Admin Only</span>
                      {adminUnreadCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-black tabular-nums">
                          {adminUnreadCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Phone Notification Bar Toggle Strip */}
              <div className="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800/80 flex items-center justify-between gap-2 bg-gray-50/50 dark:bg-[#141720] shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  {permState === 'granted' && phoneAlertsOn ? (
                    <BellRing size={14} className="text-emerald-500 shrink-0" />
                  ) : (
                    <BellOff size={14} className="text-gray-400 shrink-0" />
                  )}
                  <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 truncate">
                    Phone Bar Notification
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleTogglePhoneAlerts()}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors shrink-0 ${
                    permState === 'granted' && phoneAlertsOn
                      ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {permState === 'granted'
                    ? phoneAlertsOn
                      ? 'ON'
                      : 'OFF'
                    : 'Allow'}
                </button>
              </div>

              {permMessage && (
                <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/80 dark:border-amber-900/60 text-[11px] font-medium text-amber-800 dark:text-amber-200 leading-relaxed shrink-0">
                  {permMessage}
                </div>
              )}

              {/* Notification List */}
              <div className="flex-1 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800/80">
                {effectiveTab === 'app' ? (
                  appNotifications.length === 0 ? (
                    <div className="py-12 px-6 text-center space-y-2">
                      <div className="w-12 h-12 mx-auto rounded-2xl bg-gray-100 dark:bg-gray-800/70 text-gray-400 flex items-center justify-center">
                        <Bell size={22} />
                      </div>
                      <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                        No notifications yet
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Important updates, offers, and exam alerts from NIRAJ SmartStudy AI will appear here.
                      </p>
                    </div>
                  ) : (
                    appNotifications.map((item) => {
                      const seen = isAppNotificationSeen(item.id);
                      const cat = CATEGORY_LABELS[item.category] || CATEGORY_LABELS.announcement;
                      return (
                        <div
                          key={item.id}
                          onClick={() => markAppNotificationSeen(item.id)}
                          className={`p-4 transition-colors cursor-pointer ${
                            seen
                              ? 'bg-white dark:bg-[#171a22] hover:bg-gray-50/70 dark:hover:bg-gray-800/30'
                              : 'bg-blue-50/60 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/30'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                seen ? 'bg-transparent' : 'bg-blue-600 dark:bg-blue-400'
                              }`}
                            />
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold ${cat.colorClass}`}
                                >
                                  <Sparkles size={10} />
                                  {cat.label}
                                </span>
                                <span className="text-[10px] font-semibold text-gray-400 tabular-nums shrink-0">
                                  {formatRelativeTime(item.createdAtMs)}
                                </span>
                              </div>
                              <p
                                className={`text-sm leading-snug ${
                                  seen
                                    ? 'font-semibold text-gray-800 dark:text-gray-200'
                                    : 'font-extrabold text-gray-950 dark:text-white'
                                }`}
                              >
                                {item.title}
                              </p>
                              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-wrap break-words">
                                {item.message}
                              </p>

                              {item.linkUrl && (
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      markAppNotificationSeen(item.id);
                                      handleOpenLink(item.linkUrl);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
                                  >
                                    {item.linkUrl.startsWith('/') ? (
                                      <Link2 size={13} />
                                    ) : (
                                      <ExternalLink size={13} />
                                    )}
                                    <span>{item.linkLabel || 'Open Link'}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )
                ) : (
                  <>
                    {adminAlerts.length === 0 ? (
                      <div className="py-12 px-6 text-center space-y-2">
                        <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500 flex items-center justify-center">
                          <ShieldCheck size={22} />
                        </div>
                        <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                          Developer Admin Alerts
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Live membership payments, verified approvals, and expiring plans appear exclusively on your developer account.
                        </p>
                      </div>
                    ) : (
                      adminAlerts.map((alert) => {
                        const seen = isAdminAlertSeen(alert.id);
                        return (
                          <div
                            key={alert.id}
                            onClick={() => {
                              markAdminAlertSeen(alert.id);
                              setIsOpen(false);
                              navigate(alert.url || '/admin?tab=subscriptions');
                            }}
                            className={`p-4 transition-colors cursor-pointer ${
                              seen
                                ? 'bg-white dark:bg-[#171a22] hover:bg-gray-50 dark:hover:bg-gray-800/30'
                                : 'bg-emerald-50/60 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <span
                                className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                  seen ? 'bg-transparent' : 'bg-emerald-500'
                                }`}
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                    Developer Only
                                  </span>
                                  <span className="text-[10px] font-semibold text-gray-400 tabular-nums">
                                    {formatRelativeTime(alert.createdAtMs)}
                                  </span>
                                </div>
                                <p className="text-xs font-extrabold text-gray-900 dark:text-white leading-snug">
                                  {alert.title}
                                </p>
                                <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                                  {alert.message}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}

                    {adminAlerts.length > 0 && (
                      <div className="p-3 bg-gray-50/70 dark:bg-[#12151d] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            navigate('/admin?tab=notifications');
                          }}
                          className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Manage in Admin Panel →
                        </button>
                        <button
                          type="button"
                          onClick={clearAdminAlerts}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500 hover:text-rose-500"
                        >
                          <Trash2 size={12} />
                          <span>Clear Log</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Admin quick shortcut footer */}
              {isDeveloperAdmin && effectiveTab === 'app' && (
                <div className="px-4 py-2.5 bg-gray-50 dark:bg-[#12151d] border-t border-gray-200/80 dark:border-gray-800 flex items-center justify-between shrink-0">
                  <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                    Developer Control
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      navigate('/admin?tab=notifications');
                    }}
                    className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Send Notification →
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
