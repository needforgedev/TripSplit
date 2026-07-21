# TripSplit — Build Plan & Progress Tracker

**Updated:** 2026-07-21
**Backend:** Supabase (hosted Postgres + Auth + Realtime + Edge Functions) · Drizzle ORM owns the schema, migrations and data access
**How to use this file:** every actionable item is a checkbox — tick it (`[x]`) as it lands. Each sprint ends with **Accept when** criteria; a sprint is only done when those are ticked too. No local Postgres anywhere — all database work runs against the Supabase project.

---

## Progress at a glance

| Phase | Scope | Status |
|---|---|---|
| A — Frontend platform | React 19 demo app on sessionStorage | ✅ Complete |
| B1 — Database on Supabase | Provision project, run migrations, verify integrity | ✅ Complete |
| B2 — Auth | Supabase Auth: magic link + Google, profiles | 🔄 Built + E2E-tested; browser walkthrough + Google creds pending |
| B3 — API layer + DataService swap | Edge Functions API (Drizzle) + `ApiDataService` | 🔄 Code complete + live E2E; UI walkthrough pending |
| B4 — Invites & multi-user | Join links, claiming offline members | 🔄 API written, UI pending |
| B5 — Realtime & hardening | Live updates, RLS, optimistic UI, error states | 🔄 RLS migration done |
| B6 — Deploy & launch | Vercel + Supabase prod, monitoring, smoke test | ⬜ Not started |
| C — Post-backend | Stripe, receipt OCR, benchmarks, dark mode, Flutter | ⏸ Deferred |

---

## Phase A — Frontend platform ✅

Built in `web/` — React 19 + TypeScript (strict) + Vite + Tailwind v4 + React Router 7 + TanStack Query + Vitest (34 tests, all passing).

- [x] Design system: Inter, deep-blue/emerald/amber/red palette, 24px cards, soft shadows, lucide icons, count-up numbers, skeletons, reduced-motion support.
- [x] App shell: collapsible sidebar, top bar (search, trip switcher, invite, notifications, avatar), mobile bottom nav + FAB.
- [x] Screens: Landing, Dashboard, Trips grid, 3-step trip wizard (+ 8 templates), Trip workspace (Overview / Expenses / Members / Budget / Settle / Receipts / Settings), 6-step expense wizard, Season dashboard (validated chart palette), Expenses, Reports (CSV + print), Templates, Insights (rule-based, honest), Payments, Notifications, Profile, Settings.
- [x] Domain engines (unit-tested): split math (equal / percentage / custom, integer cents, largest-remainder rounding), balances, settlement minimization.
- [x] Data behind a swappable `DataService` interface backed by sessionStorage; app starts empty; zero fabricated data anywhere.

### The seam that makes the backend cheap

```
web/src/services/dataService.ts        ← interface the whole UI talks to
web/src/services/webStorageService.ts  ← sessionStorage impl (stays as demo mode)
web/src/services/index.ts              ← THE ONE LINE that picks the implementation
web/db/schema.ts                       ← the same domain model, as Postgres tables
```

---

## Phase B — Backend on Supabase

**Goal:** multi-user, real-time TripSplit with accounts, shared trips, and invite links — no UI redesign, no domain-logic changes.

**Stack**

| Concern | Choice |
|---|---|
| Database | **Supabase-hosted PostgreSQL** (pooled connection for the API, session pooler for migrations) |
| Schema & migrations | **Drizzle ORM + drizzle-kit** (`web/db/`) — schema in TypeScript, migrations as versioned SQL |
| Data access | **Supabase Edge Functions** (Deno) — one `api` function containing a Hono router, using Drizzle over the runtime-injected `SUPABASE_DB_URL`. Server-side only — the browser never sees a DB connection string |
| Auth | **Supabase Auth** (magic link + Google); the API verifies the JWT; `profiles.id` = auth user id |
| Realtime | **Supabase Realtime** (`postgres_changes`) — works regardless of writes going through the API |
| Frontend swap | new `ApiDataService implements DataService`; flip `services/index.ts` |

**Ground rules**

1. Money stays **integer cents** (`bigint`, `mode: 'number'`) end to end.
2. `sum(splits) = amount` is enforced **in the database** (deferred triggers, `0001_integrity.sql`), not just the client.
3. Every API query is **scoped by membership** (caller must have a `trip_members` row). **RLS on top** — required for Realtime authorization, and defense-in-depth for the API.
4. Trip members can exist **without an account** (added by name), claimable later via invite link (`trip_members.user_id` starts NULL).
5. Demo mode stays: `VITE_DEMO_MODE=true` keeps the sessionStorage service so the marketing demo never needs a login.
6. Production starts **empty** — no seed data, same as the demo.

### Schema (implemented — see `web/db/schema.ts`)

```
profiles       (id = auth user id, display_name, default_currency, created_at)
trips          (id, name, currency, start_date, end_date, budget_cents,
                invite_code UNIQUE, created_by → profiles, created_at)
trip_members   (id, trip_id → trips CASCADE, name, user_id → profiles NULL,
                role owner|member, UNIQUE(trip_id, user_id),
                UNIQUE(trip_id, lower(name)))
expenses       (id, trip_id → trips CASCADE, description, amount_cents > 0,
                paid_by → trip_members RESTRICT, category enum, date, notes,
                split_method enum, created_by, created_at)
expense_splits (expense_id → expenses CASCADE, member_id → trip_members RESTRICT,
                amount_cents > 0, PK(expense_id, member_id))
```

Member removal while referenced by expenses is blocked by the RESTRICT FKs — the same rule the sessionStorage service enforces today.

---

### Sprint B1 — Database on Supabase

- [x] Install `drizzle-orm`, `drizzle-kit`, `postgres`; add `drizzle.config.ts`.
- [x] Write `web/db/schema.ts` mirroring the domain model (enums, checks, FKs, indexes, relations).
- [x] `drizzle-kit generate` → `0000_core.sql`; custom `0001_integrity.sql` (deferred split-sum triggers).
- [x] Server-only client factory `web/db/client.ts` (`createDb`, pooler-safe `prepare: false`).
- [x] **Create the Supabase project** — `TripSplit`, ref `vcrajjvwmfrvjfibstws`, Northeast Asia (Tokyo).
- [x] Copy the **session pooler** connection string (port 5432) from Dashboard → Connect — used only by `drizzle-kit migrate` / `studio`. (The API needs none: Edge Functions get `SUPABASE_DB_URL` injected at runtime.)
- [x] `web/.env` (git-ignored): `DATABASE_URL` set to the session pooler URI (`.env.example` documents all placeholders).
- [x] Add npm scripts: `db:generate`, `db:migrate`, `db:studio`, `functions:deploy`; `drizzle.config.ts` auto-loads `web/.env`.
- [x] `npm run db:migrate` against Supabase — all four migrations (`0000`–`0003`) applied 2026-07-21.
- [x] Inspected via psql: 5 tables with RLS enabled, 5 SELECT-only policies, zero `anon` grants, 3 tables in the `supabase_realtime` publication, all 3 triggers present.
- **Accept when:**
  - [x] Inserting an expense whose splits don't sum to the amount **fails at COMMIT** — verified: `ERROR: Splits (900) must sum to the expense amount (1000)`, nothing persisted.
  - [x] Deleting a trip cascades its expenses and splits — verified: 0 rows remain in expenses / expense_splits / trip_members.
  - [x] Removing a member referenced by an expense is rejected (RESTRICT) — verified: FK violation on `expense_splits_member_id_trip_members_id_fk`.

### Sprint B2 — Auth (Supabase Auth)

- [x] Magic link (email) works out of the box; `supabase config push` set dev auth URLs (`site_url` + redirect allow-list → `http://localhost:5173`, `/dashboard`, `/reset-password`).
- [x] **Email + password auth**: sign-in/sign-up modes on `/login`, "Forgot password?" → `/reset-password` page; server-enforced 8-char minimum (live-tested: short rejected, signup + sign-in OK).
- [ ] Google provider — **deferred by decision 2026-07-21**: UI removed; to re-add, restore the button and paste OAuth creds in Dashboard → Authentication → Providers.
- [x] Install `@supabase/supabase-js`; `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` in `.env` / `.env.example`.
- [x] New migration `0002_auth.sql`: FK `profiles.id → auth.users(id)` + on-signup trigger that inserts the `profiles` row (id, display_name from metadata).
- [x] Auth context + `useSession` hook (`src/lib/auth.tsx`); `/login` screen — password sign-in/sign-up as the main flow, "email me a sign-in link" as the alternative.
- [x] `AppLayout` redirects signed-out users to `/login` (skipped in demo mode); avatar menu with email + sign-out; sign-in/out clears the React Query cache.
- [x] Profile page reads/writes the `profiles` row via the API when authed (demo keeps session prefs); Settings syncs `defaultCurrency` to the profile.
- **Accept when:** *(API layer E2E-verified 2026-07-21: signup issued a session, trigger provisioned the profile — browser walkthrough still to do)*
  - [ ] Sign in works on two browsers; profile edits persist across devices.
  - [ ] Demo mode (`VITE_DEMO_MODE=true`) still works with zero login.

### Sprint B3 — API layer + DataService swap

One Supabase Edge Function (`supabase/functions/api/`) containing a thin Hono router (Hono runs natively on Deno), so every route lives under `/functions/v1/api/…`. Drizzle connects via `createDb()` pointed at the runtime-injected `SUPABASE_DB_URL` (`prepare: false`, pooler-safe). Edge Functions verify the caller's Supabase JWT before the handler runs; middleware reads the user id from it. Every handler scopes by membership. Local serving of edge functions needs Docker, so we test by deploying to the hosted project instead (`supabase functions deploy api`).

| `DataService` method | API route | Drizzle implementation |
|---|---|---|
| `listTrips` | `GET /api/trips` | `query.trips.findMany` where caller ∈ members (join on `trip_members.user_id`) |
| `getTrip` | `GET /api/trips/:id` | `findFirst` + membership guard, `with: { members }` |
| `createTrip` | `POST /api/trips` | transaction: insert trip → insert members (creator = `owner`, linked `user_id`) |
| `updateTrip` | `PATCH /api/trips/:id` | membership guard → `update` |
| `deleteTrip` | `DELETE /api/trips/:id` | owner guard → `delete` (cascades) |
| `addMember` / `removeMember` | `POST/DELETE /api/trips/:id/members` | insert / delete (RESTRICT FK returns 409 if referenced) |
| `listExpenses` | `GET /api/trips/:id/expenses` | `findMany with: { splits }` |
| `addExpense` | `POST /api/trips/:id/expenses` | **transaction**: insert expense + splits — the deferred trigger validates the sum at commit |
| `deleteExpense` | `DELETE /api/expenses/:id` | membership guard → `delete` |

- [x] `supabase init` in the repo (`supabase/config.toml` with `[functions.api] verify_jwt = true`).
- [x] `supabase link --project-ref vcrajjvwmfrvjfibstws` — linked.
- [x] Deployed: `supabase functions deploy api --use-api` (also `npm run functions:deploy`). Smoke-tested live: gateway 401 without a token; our middleware's JSON 401 for a non-user token (proves the function boots with its cross-directory imports).
- [x] Scaffold `supabase/functions/api/` with a Hono router (Deno); wire Drizzle to `SUPABASE_DB_URL`.
- [x] Auth middleware: bearer token re-verified via Supabase Auth (`auth.getUser`); caller id only ever comes from the verified token.
- [x] Implement all routes from the table, each with membership scoping; CORS allow-list (`ALLOWED_ORIGINS` secret), secure headers, `Cache-Control: no-store`; also `GET/PATCH /profile`.
- [x] `mappers.ts`: snake_case ↔ camelCase in one place, typed from the `$inferSelect` row types; wire format = `src/domain/types.ts` exactly.
- [x] Central error mapping: Postgres `23505`/`23503` → 409, `23514`/trigger `P0001` → 400, everything else → opaque 500.
- [x] `deno check` passes; frontend `tsc` + 34 unit tests unaffected.
- [x] `ApiDataService implements DataService` in the frontend — fetch to `/functions/v1/api/…` with `Authorization: Bearer <access_token>`; 404→null mapping for `getTrip`; `profileApi` for the profile routes.
- [x] Flip `services/index.ts`: sessionStorage when `VITE_DEMO_MODE=true` (or Supabase unconfigured), otherwise the API.
- [ ] Committed integration test suite for the API (ad-hoc live E2E passed 2026-07-21: signup → profile trigger → create trip → valid expense 201 → bad splits 400 → cross-user read/delete 404 → owner delete 204 → cleanup).
- **Accept when:**
  - [ ] The full UI works logged-in with zero component changes (browser walkthrough).
  - [x] All 34 existing unit tests still pass (+ `tsc`, ESLint, production build clean).

### Sprint B4 — Invites & multi-user

- [ ] "Invite members" copies `https://…/join/<invite_code>` (replaces the copy-URL stub in the top bar and Trip Overview).
- [x] `POST /join/:code` (+ `GET /join/:code` preview): claim an existing offline member (race-safe guarded update) or insert a new member linked to the caller.
- [ ] `/join/:code` route: sign in if needed → pick "I'm one of these members" or "add me" → land in the trip.
- [ ] Members tab shows linked vs offline members (avatar badge).
- **Accept when:**
  - [ ] Two real accounts share one trip; both add expenses; balances agree on both.

### Sprint B5 — Realtime & UX hardening

- [x] New migration `0003_rls.sql`: RLS enabled on all five tables; SELECT-only policies scoped by membership (`private.is_trip_member`, SECURITY DEFINER); `anon`/`authenticated` table privileges revoked down to SELECT — writes are impossible outside the API.
- [x] Realtime publication: `0003_rls.sql` adds `trips`, `trip_members`, `expenses` to `supabase_realtime` (no dashboard step needed).
- [ ] Frontend subscription for the user's trip ids → invalidate the matching React Query keys (replace today's blanket `invalidateQueries()`).
- [ ] Optimistic add-expense (instant UI, rollback on API error).
- [ ] Error states: session expiry, offline banner, API failures surfaced in forms.
- **Accept when:**
  - [ ] An expense added on phone A appears on laptop B within ~1s, no refresh.

### Sprint B6 — Deploy & launch checklist

- [ ] Vercel project for the static `web/` build (SPA rewrite); `VITE_*` env vars for prod + preview.
- [ ] CI on deploy: `drizzle-kit migrate` (never `push` in prod) + `supabase functions deploy api`.
- [ ] Supabase prod hygiene: point-in-time backups, prod `site_url` + redirect URLs, `enable_confirmations = true` for email signups (dev default is off), rate limits, custom SMTP, `ALLOWED_ORIGINS` secret for the API's CORS.
- [ ] Sentry (frontend + API) + basic analytics (per PRD §8).
- [ ] Smoke run of the full flow against prod before inviting beta users.
- **Accept when:**
  - [ ] A stranger can sign up, create a trip, invite a friend, split an expense, and settle — on production URLs.

---

## Phase C — Explicitly deferred (post-backend)

- [ ] Stripe payment links
- [ ] Receipt upload + OCR (Supabase Storage + edge/serverless function)
- [ ] Benchmark insights (needs aggregate data)
- [ ] Dark mode
- [ ] Flutter mobile

The Receipts/Payments UI stubs already reserve their places.

---

## Decision log

- 2026-07-16: PRD aligned with source X thread; season-spend visibility added as differentiator.
- 2026-07-17: Frontend platform completed (premium redesign, sessionStorage, zero mock data).
- 2026-07-17: Backend planned on Supabase.
- 2026-07-17: **Switched to Drizzle ORM for schema, migrations and data access.** Schema implemented in `web/db/schema.ts`; migrations `0000_core.sql` + `0001_integrity.sql` generated. Data access moves behind an API layer (Drizzle is server-side only); Supabase keeps hosting Postgres, Auth and Realtime.
- 2026-07-21: **Supabase confirmed as the only backend environment** — no local Postgres for development or verification. Plan restructured into this tick-box tracker; RLS promoted from "defense-in-depth" to a required B5 item (Realtime authorization depends on it).
- 2026-07-21: **Auth = email+password AND magic link, user's choice; Google removed for now** (re-add post-launch). Password minimum raised to 8, reset flow at `/reset-password`.
- 2026-07-22: **Two features added by request** (migrations `0004` + `0005`, live-tested):
  - *Manual trip status*: `trips.closed_at` override — "Mark trip as completed" / "Reopen" in trip Settings (owner-only via API); date-based status still applies when not closed.
  - *Recorded payments*: `settlements` table + API + "Mark paid" on each Settle-up suggestion, recorded-payments history with undo; partial payments shrink the remaining suggestion; balances/outstanding/insights all account for them; members with payment history can't be removed (RESTRICT → 409). RLS + realtime publication match the other tables.
  - Fixed: Drizzle wraps driver errors (`DrizzleQueryError`) — the API error mapper now unwraps `.cause`, so DB constraint violations map to 409/400 instead of 500. Tests 34 → 41.
- 2026-07-21: **API layer moves to Supabase Edge Functions** (Deno + Hono router in one `api` function), replacing the Vercel-serverless-functions plan. Drizzle keeps owning schema/migrations/data access; Vercel only hosts the static frontend. Edge Functions use the injected `SUPABASE_DB_URL`, so `DATABASE_URL` in `web/.env` exists solely for `drizzle-kit`.
- Next: finish Sprint B1 — create the Supabase project, run migrations, verify the integrity triggers.
