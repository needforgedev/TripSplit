-- Custom migration: Row Level Security.
--
-- Security model
--   • ALL writes go through the Edge Function API, which connects as the
--     `postgres` role (table owner — not subject to RLS) and enforces
--     membership scoping in every handler.
--   • Browser roles (`anon`, `authenticated`) get read-only access, and only
--     to rows of trips the caller belongs to. This is what authorizes
--     Supabase Realtime (`postgres_changes` respects RLS) and acts as
--     defense-in-depth for PostgREST.
--   • No INSERT/UPDATE/DELETE policies exist for browser roles, and their
--     table privileges are revoked besides SELECT — writes are impossible
--     even if a policy bug slips in later.

-- Membership check used by every policy. SECURITY DEFINER so it can read
-- trip_members without tripping RLS recursion; empty search_path pinned.
CREATE SCHEMA IF NOT EXISTS private;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION private.is_trip_member(p_trip_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.trip_members tm
    WHERE tm.trip_id = p_trip_id
      AND tm.user_id = (SELECT auth.uid())
  );
$$;
--> statement-breakpoint

REVOKE ALL ON FUNCTION private.is_trip_member(uuid) FROM PUBLIC, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.is_trip_member(uuid) TO authenticated;
--> statement-breakpoint

-- Enable RLS everywhere.
ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."trips" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."trip_members" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."expenses" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."expense_splits" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Privilege hardening: browser roles can at most SELECT; anon gets nothing.
REVOKE ALL ON "public"."profiles", "public"."trips", "public"."trip_members",
  "public"."expenses", "public"."expense_splits" FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON "public"."profiles", "public"."trips", "public"."trip_members",
  "public"."expenses", "public"."expense_splits" TO authenticated;
--> statement-breakpoint

-- SELECT policies (the only policies — writes stay API-only).
CREATE POLICY "profiles_select_own" ON "public"."profiles"
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);
--> statement-breakpoint

CREATE POLICY "trips_select_member" ON "public"."trips"
  FOR SELECT TO authenticated
  USING (private.is_trip_member(id));
--> statement-breakpoint

CREATE POLICY "trip_members_select_member" ON "public"."trip_members"
  FOR SELECT TO authenticated
  USING (private.is_trip_member(trip_id));
--> statement-breakpoint

CREATE POLICY "expenses_select_member" ON "public"."expenses"
  FOR SELECT TO authenticated
  USING (private.is_trip_member(trip_id));
--> statement-breakpoint

CREATE POLICY "expense_splits_select_member" ON "public"."expense_splits"
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM "public"."expenses" e
      WHERE e.id = expense_id AND private.is_trip_member(e.trip_id)
    )
  );
--> statement-breakpoint

-- Realtime: broadcast row changes for the tables the UI watches (B5).
-- postgres_changes delivery is authorized per-subscriber by the RLS above.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime
      ADD TABLE "public"."trips", "public"."trip_members", "public"."expenses";
  END IF;
END $$;
