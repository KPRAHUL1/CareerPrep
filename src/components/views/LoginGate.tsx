import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { loginWithPassword } from '../../lib/api.ts';
import { btnPrimaryClass, btnSecondaryClass, inputClass, surfaceClass } from '../ui/Primitives.tsx';

interface LoginGateProps {
  onAuthenticated: () => void;
  isModal?: boolean;
  onClose?: () => void;
  message?: string;
}

export function LoginGate({
  onAuthenticated,
  isModal = false,
  onClose,
  message,
}: LoginGateProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginWithPassword(password);
      setPassword('');
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  const card = (
    <div className={`${surfaceClass} w-full max-w-sm p-6 shadow-xl`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
          <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <h1 className="text-base font-semibold tracking-tight">
            {isModal ? 'Sign in required' : 'Career Command Center'}
          </h1>
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
        {message ?? 'Enter your configured password to access your private workspace.'}
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password or PIN"
          required
          autoFocus
          className={inputClass}
        />
        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex items-center justify-end gap-2">
          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className={btnSecondaryClass}
              disabled={submitting}
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className={`${btnPrimaryClass} ${isModal ? '' : 'w-full'}`}
          >
            {submitting ? 'Signing in...' : 'Unlock Workspace'}
          </button>
        </div>
      </form>
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label="Sign in required"
      >
        {card}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#f8f9fb] dark:bg-[#0b0f14]">
      {card}
    </div>
  );
}
