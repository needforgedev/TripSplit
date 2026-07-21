/**
 * Authentication middleware.
 *
 * The platform gateway already rejects requests without a valid Supabase JWT
 * (verify_jwt = true in config.toml). We still re-verify the token against
 * Supabase Auth here so the API fails closed even if that gateway setting is
 * ever misconfigured — the caller's identity is only ever taken from a
 * server-verified token, never from a decoded-but-unverified payload.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';

/** Hono environment: every handler can read the verified caller's profile id. */
export type ApiEnv = { Variables: { profileId: string } };

let client: SupabaseClient | null = null;

function getAuthClient(): SupabaseClient {
  if (client) return client;
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !anonKey) throw new HTTPException(500, { message: 'Auth is not configured' });
  client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export async function requireUser(c: Context<ApiEnv>, next: Next) {
  const header = c.req.header('Authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  if (!token) throw new HTTPException(401, { message: 'Missing bearer token' });

  const { data, error } = await getAuthClient().auth.getUser(token);
  if (error || !data.user) {
    throw new HTTPException(401, { message: 'Invalid or expired token' });
  }

  c.set('profileId', data.user.id);
  await next();
}
