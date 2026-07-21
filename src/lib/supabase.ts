import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Demo mode: explicit opt-in via VITE_DEMO_MODE, or automatic when Supabase
 * isn't configured — the marketing build must never crash or demand a login.
 */
export const DEMO_MODE =
  import.meta.env.VITE_DEMO_MODE === 'true' || !SUPABASE_URL || !anonKey;

/** Null in demo mode — auth and API code no-ops against it. */
export const supabase: SupabaseClient | null = DEMO_MODE
  ? null
  : createClient(SUPABASE_URL!, anonKey!);
