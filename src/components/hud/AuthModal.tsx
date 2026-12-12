import { type FormEvent, useEffect, useState } from 'react';
import { Loader2, Lock, Mail, ShieldCheck, User, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

interface AuthModalProps {
  onClose: () => void;
}

export function AuthModal({ onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      setError('Enter a valid email and a password of at least 6 characters.');
      return;
    }

    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      if (mode === 'register') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              display_name: displayName.trim() || trimmedEmail.split('@')[0],
            },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          onClose();
        } else {
          setInfoMessage(
            'Account created. Check your email inbox to confirm your address, then sign in.',
          );
          setMode('login');
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInErr) throw signInErr;
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Authentication failed. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Observer authentication"
    >
      <div className="nebula-glass flex w-full max-w-md flex-col rounded-2xl p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-400/12 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-300" />
            <div>
              <h2 className="font-display text-sm font-semibold tracking-[0.16em] text-slate-50 uppercase">
                {mode === 'login' ? 'Sign In to NEBULA' : 'Create Observer Account'}
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Private cloud memory protected by Row Level Security
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isSupabaseConfigured ? (
          <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-300">
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-amber-100">
              Supabase environment credentials are not configured yet. NEBULA is currently running in Local Sandbox mode.
            </div>
            <p className="text-[11px] text-slate-400">
              To enable persistent cloud memory, authentication, and storage attachments, add{' '}
              <code className="font-mono text-slate-200">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono text-slate-200">VITE_SUPABASE_ANON_KEY</code> to{' '}
              <code className="font-mono text-slate-200">.env.local</code> and apply{' '}
              <code className="font-mono text-slate-200">supabase/migrations/001_nebula_schema.sql</code>.
            </p>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-400/20 bg-slate-900/70 px-4 py-2 text-xs text-slate-200 hover:text-white"
              >
                Continue in Local Mode
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/75 p-1 ring-1 ring-slate-400/15">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  mode === 'login'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  mode === 'register'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Register
              </button>
            </div>

            {error && (
              <p className="rounded-lg border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {error}
              </p>
            )}

            {infoMessage && (
              <p className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                {infoMessage}
              </p>
            )}

            {mode === 'register' && (
              <div>
                <label htmlFor="auth-display-name" className="mb-1 block text-xs font-medium text-slate-200">
                  Display Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    id="auth-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Astronomer / Observer"
                    className="w-full rounded-xl border border-slate-400/20 bg-slate-950/75 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-slate-200">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-400/20 bg-slate-950/75 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-slate-200">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-slate-400/20 bg-slate-950/75 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-400/12 pt-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-400/20 bg-slate-900/70 px-4 py-2 text-xs text-slate-300 hover:text-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-4 py-2 text-xs font-medium text-sky-100 hover:bg-sky-500/30 disabled:opacity-50"
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
