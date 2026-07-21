import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { DEMO_MODE, supabase } from './supabase';

interface AuthValue {
  session: Session | null;
  /** True until the initial session restore has finished (always false in demo). */
  loading: boolean;
  signInWithMagicLink: (email: string) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  /** Returns whether the user still has to confirm their email (prod setting). */
  signUpWithPassword: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const noop = async () => {};
const AuthContext = createContext<AuthValue>({
  session: null,
  loading: false,
  signInWithMagicLink: noop,
  signInWithPassword: noop,
  signUpWithPassword: async () => ({ needsConfirmation: false }),
  resetPassword: noop,
  updatePassword: noop,
  signOut: noop,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(!DEMO_MODE);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) {
        setSession(data.session);
        setLoading(false);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setLoading(false);
      // A different (or no) user means every cached query is someone else's data.
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') queryClient.clear();
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [queryClient]);

  const value: AuthValue = {
    session,
    loading,
    async signInWithMagicLink(email: string) {
      if (!supabase) return;
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/dashboard` },
      });
      if (error) throw new Error(error.message);
    },
    async signInWithPassword(email: string, password: string) {
      if (!supabase) return;
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },
    async signUpWithPassword(email: string, password: string) {
      if (!supabase) return { needsConfirmation: false };
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw new Error(error.message);
      // With confirmations on, an already-registered email returns a stub user
      // with no identities (anti-enumeration) — surface it as a friendly error.
      if (data.user && !data.session && (data.user.identities?.length ?? 0) === 0) {
        throw new Error('An account with this email already exists — sign in instead.');
      }
      return { needsConfirmation: !data.session };
    },
    async resetPassword(email: string) {
      if (!supabase) return;
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw new Error(error.message);
    },
    async updatePassword(password: string) {
      if (!supabase) return;
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      if (!supabase) return;
      await supabase.auth.signOut();
      queryClient.clear();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthValue {
  return useContext(AuthContext);
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSession(): { session: Session | null; loading: boolean } {
  const { session, loading } = useAuth();
  return { session, loading };
}
