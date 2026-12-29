import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, RefreshCw, UserCheck, XCircle } from 'lucide-react';
import { useAdminAuth } from '../lib/AdminAuthContext';
import { auth } from '../firebase';

interface GuestPayReq {
  id: string;
  submissionId: string;
  guestId: string;
  userId: string;
  userName: string;
  userEmail: string;
  planId: 'plus' | 'pro';
  billingCycle: 'weekly' | 'monthly' | 'yearly';
  amountInr: number;
  utrNumber: string;
  paymentDate: string;
  screenshotUrl: string;
  status: string;
  adminReason: string;
  boundToEmail?: string;
  createdAt: string;
}

export const AdminGuestPaymentsCard: React.FC = () => {
  const { session } = useAdminAuth();
  const adminToken = session?.token ?? null;
  const [requests, setRequests] = useState<GuestPayReq[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});

  const getHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken) {
      headers.Authorization = `Bearer ${adminToken}`;
      return headers;
    }
    const u = auth.currentUser;
    if (u) {
      const idTok = await u.getIdToken();
      headers.Authorization = `Bearer ${idTok}`;
    }
    return headers;
  }, [adminToken]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/guest-payments', { headers, cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data?.requests)) {
        setRequests(data.requests);
      }
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAction = async (
    requestId: string,
    action: 'approved' | 'rejected' | 'under_review' | 'revoked'
  ) => {
    setBusyId(requestId);
    setNotice(null);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/guest-payments/action', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          requestId,
          action,
          reason: reasonDrafts[requestId] || (action === 'rejected' ? 'UPI payment could not be verified.' : ''),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setNotice(data?.error || 'Action failed.');
        return;
      }
      setNotice(`Guest payment marked as ${action.toUpperCase()}.`);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  if (!loading && requests.length === 0) return null;

  return (
    <div className="rounded-3xl bg-white dark:bg-[#141824] border border-indigo-200 dark:border-indigo-900/60 p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white inline-flex items-center gap-2">
            <UserCheck size={17} className="text-indigo-500" />
            Guest Membership Payments (Without Google Login)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Approve karne par membership turant uske Permanent Guest ID par active ho jayegi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      <div className="space-y-3">
        {requests.map((r) => (
          <div
            key={r.id}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  {r.userName} · <span className="uppercase text-indigo-600 dark:text-indigo-400">{r.planId}</span> ({r.billingCycle}) · ₹{r.amountInr}
                </p>
                <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  Guest ID: {r.guestId} · UTR: {r.utrNumber} · {r.submissionId}
                </p>
                {r.boundToEmail && (
                  <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    Bound to Gmail: {r.boundToEmail}
                  </p>
                )}
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 font-black uppercase text-[10px]">
                {r.status}
              </span>
            </div>

            {r.screenshotUrl && (
              <a
                href={adminToken ? `${r.screenshotUrl}?token=${encodeURIComponent(adminToken)}` : r.screenshotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-600 dark:text-sky-400 font-semibold hover:underline"
              >
                <ExternalLink size={12} /> View Payment Screenshot
              </a>
            )}

            {(r.status === 'pending' || r.status === 'under_review') && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={reasonDrafts[r.id] || ''}
                  onChange={(e) => setReasonDrafts((p) => ({ ...p, [r.id]: e.target.value }))}
                  placeholder="Optional note / rejection reason..."
                  className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => void handleAction(r.id, 'approved')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                >
                  {busyId === r.id ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                  Approve
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => void handleAction(r.id, 'rejected')}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <XCircle size={12} /> Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
