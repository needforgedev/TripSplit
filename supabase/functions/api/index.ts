/**
 * TripSplit API — a single Supabase Edge Function ("api") with a Hono router.
 * Reached at /functions/v1/api/… ; the frontend's ApiDataService is its only
 * intended client.
 *
 * Security layers, outermost first:
 *   1. Platform gateway: verify_jwt = true (config.toml) — unauthenticated
 *      requests never reach this code.
 *   2. requireUser middleware: re-verifies the token with Supabase Auth and
 *      pins the caller's profile id for the request.
 *   3. Per-handler membership/ownership guards + strict input validation.
 *   4. Database: CHECKs, RESTRICT FKs, deferred split-sum trigger, RLS.
 */
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { HTTPException } from 'hono/http-exception';
import { requireUser, type ApiEnv } from './auth.ts';
import { tripsRouter } from './trips.ts';
import { expensesRouter } from './expenses.ts';
import { settlementsRouter } from './settlements.ts';
import { profileRouter } from './profile.ts';
import { joinRouter } from './join.ts';

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const app = new Hono<ApiEnv>().basePath('/api');

app.use('*', secureHeaders());
app.use('*', async (c, next) => {
  await next();
  // Responses are per-user and token-authorized — never cacheable.
  c.header('Cache-Control', 'no-store');
});
app.use(
  '*',
  cors({
    origin: (origin) => (origin && ALLOWED_ORIGINS.includes(origin) ? origin : null),
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Authorization', 'Content-Type', 'apikey', 'x-client-info'],
    maxAge: 86400,
  }),
);
app.use('*', requireUser);

app.route('/', profileRouter);
app.route('/', tripsRouter);
app.route('/', expensesRouter);
app.route('/', settlementsRouter);
app.route('/', joinRouter);

app.notFound((c) => c.json({ error: 'Not found' }, 404));

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ error: err.message || 'Request failed' }, err.status);
  }

  // Postgres constraint violations → client errors with safe messages.
  // Drizzle wraps driver errors (DrizzleQueryError); the PostgresError with
  // its code lives on .cause — unwrap before matching.
  const cause = (err as { cause?: unknown }).cause;
  const pg = (
    cause && typeof cause === 'object' && 'code' in cause ? cause : err
  ) as { code?: string; constraint_name?: string; message?: string };
  if (pg.code === '23505') {
    if (pg.constraint_name === 'trip_members_trip_name_idx') {
      return c.json({ error: 'A member with that name already exists on this trip' }, 409);
    }
    if (pg.constraint_name === 'trip_members_trip_user_unique') {
      return c.json({ error: 'You are already a member of this trip' }, 409);
    }
    return c.json({ error: 'That would create a duplicate' }, 409);
  }
  if (pg.code === '23503') {
    return c.json({ error: 'Cannot remove a member who is part of expenses or recorded payments' }, 409);
  }
  if (pg.code === '23514') {
    return c.json({ error: 'A database constraint rejected this data' }, 400);
  }
  if (pg.code === 'P0001') {
    // Raised by the deferred split-sum trigger; its message is safe and useful.
    return c.json({ error: pg.message ?? 'Invalid data' }, 400);
  }

  console.error('Unhandled API error:', err);
  return c.json({ error: 'Internal server error' }, 500);
});

Deno.serve(app.fetch);
