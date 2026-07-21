import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { DEMO_MODE } from '../lib/supabase';

const MIN_PASSWORD = 8;

/**
 * Where the password-recovery email link lands. Clicking the link gives the
 * browser a temporary session (handled by supabase-js), so this page just
 * collects the new password. No session → the link was invalid or expired.
 */
export default function ResetPasswordPage() {
  const { session, loading, updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (DEMO_MODE) return <Navigate to="/dashboard" replace />;

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-stone-50">
        <div className="skeleton h-28 w-72" />
      </div>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) {
      return setError(`Password must be at least ${MIN_PASSWORD} characters`);
    }
    if (password !== confirm) return setError('Passwords do not match');
    setBusy(true);
    setError(null);
    try {
      await updatePassword(password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the password — try again');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-stone-50 px-4 py-10">
      <Link to="/" className="mb-8 text-xl font-bold tracking-tight text-blue-700">
        ✈️ TripSplit
      </Link>

      <div className="card w-full max-w-md p-8">
        {session ? (
          <>
            <span className="flex size-12 items-center justify-center rounded-2xl bg-blue-50">
              <KeyRound className="size-5 text-blue-700" aria-hidden />
            </span>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-stone-900">
              Choose a new password
            </h1>
            <p className="mt-1 text-sm text-stone-500">for {session.user.email}</p>

            <form onSubmit={submit} className="mt-6 space-y-3">
              <label className="block">
                <span className="label">New password</span>
                <input
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={`At least ${MIN_PASSWORD} characters`}
                  autoFocus
                />
              </label>
              <label className="block">
                <span className="label">Confirm new password</span>
                <input
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </label>
              <button type="submit" disabled={busy} className="btn-primary w-full">
                {busy ? 'Saving…' : 'Save new password'}
              </button>
            </form>
            {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
          </>
        ) : (
          <div className="text-center">
            <h1 className="text-lg font-semibold text-stone-900">This link has expired</h1>
            <p className="mt-1 text-sm text-stone-500">
              Password-reset links are single-use and short-lived. Request a fresh one from the
              sign-in page.
            </p>
            <Link to="/login" className="btn-primary mt-5 inline-flex">
              Back to sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
