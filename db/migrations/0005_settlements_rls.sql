-- Custom migration: RLS for settlements — same posture as 0003_rls.sql.
-- Browser roles: SELECT only, scoped by trip membership; writes are API-only.

ALTER TABLE "public"."settlements" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

REVOKE ALL ON "public"."settlements" FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON "public"."settlements" TO authenticated;
--> statement-breakpoint

CREATE POLICY "settlements_select_member" ON "public"."settlements"
  FOR SELECT TO authenticated
  USING (private.is_trip_member(trip_id));
--> statement-breakpoint

-- Realtime: settle-up changes should sync live once B5 lands.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE "public"."settlements";
  END IF;
END $$;
