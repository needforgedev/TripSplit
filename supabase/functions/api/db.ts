/**
 * Drizzle client for the Edge Function runtime.
 *
 * Connects with SUPABASE_DB_URL, which Supabase injects into every Edge
 * Function — no connection string is ever configured or shipped by us.
 * The pool is tiny and cached per isolate; `prepare: false` keeps it safe
 * behind Supavisor transaction pooling.
 */
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../../../db/schema.ts';

let cached: ReturnType<typeof create> | null = null;

function create() {
  const url = Deno.env.get('SUPABASE_DB_URL');
  if (!url) throw new Error('SUPABASE_DB_URL is not set');
  const client = postgres(url, { prepare: false, max: 2 });
  return drizzle(client, { schema });
}

export function getDb() {
  cached ??= create();
  return cached;
}

export type Db = ReturnType<typeof getDb>;
export { schema };
