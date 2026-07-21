/**
 * Server-side database client factory.
 *
 * IMPORTANT: never import this (or anything that reads DATABASE_URL) from
 * web/src — the browser bundle must never see a database connection string.
 * This is for the API layer, edge functions, migration scripts, and tests.
 */
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export function createDb(url: string | undefined = process.env.DATABASE_URL) {
  if (!url) throw new Error('DATABASE_URL is not set');
  // prepare:false keeps this compatible with transaction-mode connection
  // poolers (e.g. Supabase's pooled connection string).
  const client = postgres(url, { prepare: false });
  return drizzle(client, { schema });
}

export type Db = ReturnType<typeof createDb>;
export * as schema from './schema';
