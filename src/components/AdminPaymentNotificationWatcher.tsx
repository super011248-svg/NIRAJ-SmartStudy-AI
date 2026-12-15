import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BellRing, CheckCircle2, Clock, ShieldCheck, X } from 'lucide-react';
import { useNotificationCenter } from '../lib/NotificationCenterContext';
import { APP_BRAND_NAME, APP_NOTIFICATION_ICON } from '../lib/adminPhoneNotifications';

/**
 * Floating Developer-Only Admin Live Alert Banner.
 * Renders ONLY for verified Admin/Developer accounts when a live payment is submitted,
 * verified, or a membership expires/is expiring soon.
 */
export const AdminPaymentNotificationWatcher: React.FC = () => {
  const { liveAdminToast, dismissLiveAdminToast, markAdminAlertSeen, isDeveloperAdmin } =
    useNotificationCenter();
  const navigate = useNavigate();

  if (!isDeveloperAdmin || !liveAdminToast) return null;

  const isVerified = liveAdminToast.kind === 'payment_verified';
  const isExpiry =
    liveAdminToast.kind === 'membership_expired' ||
    liveAdminToast.kind === 'membership_expiring';

  const borderTone = isVerified
    ? 'border-emerald-400/50'
    : isExpiry
      ? 'border-amber-400/50'
      : 'border-sky-400/50';

  const labelTone = isVerified
    ? 'text-emerald-300'
    : isExpiry
      ? 'text-amber-300'
      : 'text-sky-300';

  const actionBtnClass = isVerified
    ? 'bg-emerald-500 hover:bg-emerald-600 text-slate-950'
    : isExpiry
      ? 'bg-amber-400 hover:bg-amber-500 text-slate-950'
      : 'bg-sky-400 hover:bg-sky-500 text-slate-950';

  return (
    <div
      role="status"
      aria-live="assertive"
      className={`fixed top-4 right-4 left-4 sm:left-auto sm:w-[400px] z-[95] rounded-2xl bg-slate-950/95 text-white border ${borderTone} shadow-2xl backdrop-blur-xl p-4`}
    >
      <div className="flex items-start gap-3">
        <div className="relative w-11 h-11 rounded-xl overflow-hidden border border-white/15 bg-slate-900 shrink-0">
          <img
            src={APP_NOTIFICATION_ICON}
            alt={APP_BRAND_NAME}
            className="w-full h-full object-cover"
          />
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-slate-950 flex items-center justify-center">
            {isVerified ? (
              <CheckCircle2 size={12} className="text-emerald-400" />
            ) : isExpiry ? (
              <Clock size={12} className="text-amber-400" />
            ) : (
              <BellRing size={11} className="text-sky-400" />
            )}
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className={`text-[11px] font-black uppercase tracking-wider truncate ${labelTone}`}>
              {APP_BRAND_NAME} · Admin Alert
            </p>
            <button
              type="button"
              onClick={dismissLiveAdminToast}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              aria-label="Dismiss admin alert"
            >
              <X size={14} />
            </button>
          </div>
          <p className="text-sm font-bold text-white leading-snug">{liveAdminToast.title}</p>
          <p className="text-xs text-slate-300 leading-relaxed">{liveAdminToast.message}</p>
          <div className="pt-1.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                markAdminAlertSeen(liveAdminToast.id);
                dismissLiveAdminToast();
                navigate(liveAdminToast.url || '/admin?tab=subscriptions');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${actionBtnClass}`}
            >
              <ShieldCheck size={14} />
              <span>Open Admin Panel</span>
            </button>
            <button
              type="button"
              onClick={() => {
                markAdminAlertSeen(liveAdminToast.id);
                dismissLiveAdminToast();
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:bg-white/10 transition-colors"
            >
              Mark Seen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
