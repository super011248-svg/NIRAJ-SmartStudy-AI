import React, { useState } from 'react';
import { CheckCircle2, Link2, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { getOrCreateGuestIdentity } from '../lib/guestIdentity';
import { bindGuestAccountWithGoogle, getBoundGuestMeta } from '../lib/accountBinding';

interface BindAccountCardProps {
  compact?: boolean;
  onBound?: (email: string) => void;
}

export const BindAccountCard: React.FC<BindAccountCardProps> = ({ compact = false, onBound }) => {
  const { user } = useAuth();
  const [binding, setBinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const guest = getOrCreateGuestIdentity();
  const boundMeta = getBoundGuestMeta();

  if (user) {
    if (!boundMeta) return null;
    return (
      <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 p-3.5 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-200">
        <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
        <div className="min-w-0">
          <p className="font-bold">Guest ID Bound to Gmail</p>
          <p className="opacity-90 break-all">
            <span className="font-mono">{boundMeta.guestId}</span> → <strong>{boundMeta.email}</strong>
            {boundMeta.transferredPlan ? ` · ${boundMeta.transferredPlan.toUpperCase()} transferred` : ''}
          </p>
        </div>
      </div>
    );
  }

  const handleBind = async () => {
    if (binding) return;
    setBinding(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await bindGuestAccountWithGoogle(null);
      if (!res.ok) {
        setError(res.error || 'Account bind nahi ho saka. Kripya dobara try karein.');
        return;
      }
      const planNote = res.transferredPlan ? ` Aur aapka ${res.transferredPlan.toUpperCase()} membership bhi transfer ho gaya!` : '';
      setSuccessMsg(`Safal! Aapka Guest ID ab ${res.email} se jud gaya hai — XP, streak aur progress safe hain.${planNote}`);
      onBound?.(res.email || '');
    } finally {
      setBinding(false);
    }
  };

  return (
    <div
      className={`rounded-3xl border border-indigo-200/90 dark:border-indigo-800/70 bg-gradient-to-br from-indigo-50 via-white to-sky-50 dark:from-indigo-950/40 dark:via-[#141824] dark:to-slate-900 ${
        compact ? 'p-4 space-y-2.5' : 'p-5 space-y-3'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-black text-indigo-700 dark:text-indigo-300">
            <Link2 size={15} className="shrink-0" />
            <span>Bind Account (Guest ID → Gmail)</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Apni Guest ID (<span className="font-mono font-semibold">{guest.id}</span>) ko apni Gmail / Google ID mein convert karein. Aapka{' '}
            <strong>Study XP, Streak, Plus/Pro Membership, Pending Payments aur Notes</strong> sab safe transfer ho jayenge.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleBind()}
          disabled={binding}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-60 shrink-0 cursor-pointer"
        >
          {binding ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
          <span>{binding ? 'Binding...' : 'Bind Account'}</span>
        </button>
      </div>

      {successMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {successMsg}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
    </div>
  );
};
