import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { DEMO_MODE } from '../lib/supabase';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

type Mode = 'signin' | 'signup';

const SENT_COPY = {
  magic: {
    title: 'Check your email',
    body: 'We sent a sign-in link to',
    hint: "Click it on this device and you're in.",
  },
  reset: {
    title: 'Check your email',
    body: 'We sent a password-reset link to',
    hint: 'Follow it to choose a new password.',
  },
  confirm: {
    title: 'Confirm your email',
    body: 'We sent a confirmation link to',
    hint: 'Confirm it to finish creating your account.',
  },
} as const;
type SentKind = keyof typeof SENT_COPY;

export default function LoginPage() {
  const { session, loading, signInWithPassword, signUpWithPassword, signInWithMagicLink, resetPassword } =
    useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState<{ kind: SentKind; to: string } | null>(null);
  const [busy, setBusy] = useState<'password' | 'magic' | 'reset' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (DEMO_MODE) return <Navigate to="/dashboard" replace />;
  if (!loading && session) return <Navigate to="/dashboard" replace />;

  function validEmail(): string | null {
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmed)) {
      setError('Enter a valid email address');
      return null;
    }
    return trimmed;
  }

  const fail = (err: unknown, fallback: string) =>
    setError(err instanceof Error ? err.message : fallback);

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    const addr = validEmail();
    if (!addr) return;
    if (password.length < MIN_PASSWORD) {
      return setError(`Password must be at least ${MIN_PASSWORD} characters`);
    }
    setBusy('password');
    setError(null);
    try {
      if (mode === 'signin') {
        await signInWithPassword(addr, password);
        // Session lands via the auth listener → the <Navigate> above fires.
      } else {
        const { needsConfirmation } = await signUpWithPassword(addr, password);
        if (needsConfirmation) setSent({ kind: 'confirm', to: addr });
      }
    } catch (err) {
      fail(err, 'Something went wrong — try again');
    } finally {
      setBusy(null);
    }
  }

  async function sendMagicLink() {
    const addr = validEmail();
    if (!addr) return;
    setBusy('magic');
    setError(null);
    try {
      await signInWithMagicLink(addr);
      setSent({ kind: 'magic', to: addr });
    } catch (err) {
      fail(err, 'Could not send the link — try again');
    } finally {
      setBusy(null);
    }
  }

  async function sendReset() {
    const addr = validEmail();
    if (!addr) return;
    setBusy('reset');
    setError(null);
    try {
      await resetPassword(addr);
      setSent({ kind: 'reset', to: addr });
    } catch (err) {
      fail(err, 'Could not send the reset link — try again');
    } finally {
      setBusy(null);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-stone-50 px-4 py-10">
      <Link to="/" className="mb-8 text-xl font-bold tracking-tight text-blue-700">
        ✈️ TripSplit
      </Link>

      <div className="card w-full max-w-md p-8">
        {sent ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <span className="flex size-14 items-center justify-center rounded-3xl bg-emerald-50">
              <MailCheck className="size-6 text-emerald-600" aria-hidden />
            </span>
            <div>
              <h1 className="text-lg font-semibold text-stone-900">{SENT_COPY[sent.kind].title}</h1>
              <p className="mt-1 text-sm text-stone-500">
                {SENT_COPY[sent.kind].body}{' '}
                <span className="font-medium text-stone-700">{sent.to}</span>.{' '}
                {SENT_COPY[sent.kind].hint}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSent(null)}
              className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
            >
              <ArrowLeft className="size-4" aria-hidden /> Back to sign in
            </button>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-bold tracking-tight text-stone-900">
              {mode === 'signin' ? 'Sign in' : 'Create your account'}
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              {mode === 'signin'
                ? 'Use your password, or have a sign-in link emailed to you.'
                : 'Free forever for tracking and splitting.'}
            </p>

            <form onSubmit={submitPassword} className="mt-6 space-y-3">
              <label className="block">
                <span className="label">Email</span>
                <input
                  className="input"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoFocus
                />
              </label>
              <label className="block">
                <span className="flex items-baseline justify-between">
                  <span className="label">Password</span>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={sendReset}
                      disabled={busy !== null}
                      className="mb-1.5 text-xs font-medium text-blue-700 hover:underline"
                    >
                      {busy === 'reset' ? 'Sending…' : 'Forgot password?'}
                    </button>
                  )}
                </span>
                <input
                  className="input"
                  type="password"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? `At least ${MIN_PASSWORD} characters` : '••••••••'}
                />
              </label>
              <button type="submit" disabled={busy !== null} className="btn-primary w-full">
                {busy === 'password'
                  ? mode === 'signin'
                    ? 'Signing in…'
                    : 'Creating account…'
                  : mode === 'signin'
                    ? 'Sign in'
                    : 'Create account'}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-stone-400" aria-hidden>
              <span className="h-px flex-1 bg-stone-200" /> or{' '}
              <span className="h-px flex-1 bg-stone-200" />
            </div>

            <button
              type="button"
              onClick={sendMagicLink}
              disabled={busy !== null}
              className="btn-secondary w-full"
            >
              <MailCheck className="size-4" aria-hidden />
              {busy === 'magic' ? 'Sending…' : 'Email me a sign-in link instead'}
            </button>

            {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

            <p className="mt-6 text-center text-sm text-stone-500">
              {mode === 'signin' ? (
                <>
                  New here?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-medium text-blue-700 hover:underline"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-medium text-blue-700 hover:underline"
                  >
                    Sign in
                  </button>
                </>
              )}
            </p>
          </>
        )}
      </div>

      <p className="mt-6 max-w-sm text-center text-xs text-stone-400">
        Just looking? The <Link to="/" className="text-blue-700 hover:underline">landing page</Link>{' '}
        links to a no-signup demo.
      </p>
    </div>
  );
}
