import { useCallback, useEffect, useState } from 'react';
import { Laptop, LogOut, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import {
  fetchSessions,
  revokeSession,
  type ActiveSession,
} from '../../lib/api.ts';
import { formatDateTime } from '../../lib/dates.ts';
import { btnDangerClass, btnSecondaryClass, Modal } from '../ui/Primitives.tsx';

interface SessionsModalProps {
  open: boolean;
  onClose: () => void;
  authEnabled: boolean;
  onLogoutAll: () => Promise<void>;
  onRevokeCurrent: () => void;
}

export function SessionsModal({
  open,
  onClose,
  authEnabled,
  onLogoutAll,
  onRevokeCurrent,
}: SessionsModalProps) {
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const load = useCallback(async () => {
    if (!authEnabled) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSessions();
      setSessions(res.sessions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load active sessions.');
    } finally {
      setLoading(false);
    }
  }, [authEnabled]);

  useEffect(() => {
    if (open && authEnabled) {
      void load();
    }
  }, [open, authEnabled, load]);

  async function handleRevoke(session: ActiveSession) {
    setBusyId(session.id);
    try {
      await revokeSession(session.id);
      if (session.isCurrent) {
        onRevokeCurrent();
      } else {
        setSessions((prev) => prev.filter((s) => s.id !== session.id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke session.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSignOutAll() {
    setSigningOutAll(true);
    try {
      await onLogoutAll();
      onClose();
    } finally {
      setSigningOutAll(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Security & Sessions"
      description="Manage active sign-in sessions and rotating token protection."
      maxWidth="max-w-xl"
    >
      {!authEnabled ? (
        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f141c] p-4 flex gap-3">
            <ShieldCheck className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium text-slate-900 dark:text-slate-100">
                Password protection is optional
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Add <code className="font-mono px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800">APP_PASSWORD</code> in{' '}
                <strong>Settings → Secrets</strong> to turn on rotating 30-day refresh sessions, short-lived access tokens, brute-force rate limiting, and active device management.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className={btnSecondaryClass}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f141c] p-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Sessions use short-lived access tokens (15 min) paired with rotating 30-day HTTP-only refresh cookies so you stay signed in across visits without keeping secrets in browser storage.
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
              Active sessions ({sessions.length})
            </h3>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

          {loading && sessions.length === 0 ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-14 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 animate-pulse"
                />
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No active sessions found.</p>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <Laptop className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {s.device}
                        {s.isCurrent && (
                          <span className="ml-2 text-xs font-normal text-emerald-600 dark:text-emerald-400">
                            Current device
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        Last active {formatDateTime(s.lastUsedAt)} · Signed in {formatDateTime(s.createdAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === s.id}
                    onClick={() => void handleRevoke(s)}
                    aria-label="Revoke session"
                    title={s.isCurrent ? 'Sign out this device' : 'Revoke session'}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleSignOutAll()}
              disabled={signingOutAll}
              className={btnDangerClass}
            >
              <LogOut className="w-4 h-4" />
              {signingOutAll ? 'Signing out...' : 'Sign out all devices'}
            </button>
            <button type="button" onClick={onClose} className={btnSecondaryClass}>
              Done
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
