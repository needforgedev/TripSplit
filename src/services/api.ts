import { SUPABASE_URL, supabase } from '../lib/supabase';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const BASE = `${SUPABASE_URL ?? ''}/functions/v1/api`;

/**
 * Authenticated fetch against the Edge Function API. The access token comes
 * from the current Supabase session (auto-refreshed by supabase-js); the API
 * responds in the domain-model shape, so results need no mapping.
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (!supabase) throw new ApiError('API is unavailable in demo mode', 0);
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError('You are signed out', 401);

  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (res.status === 204) return undefined as T;
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return body as T;
}
