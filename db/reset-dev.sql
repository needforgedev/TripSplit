x-- ⚠️  DEV RESET — wipes ALL TripSplit data AND all user accounts.
--     For the dev project only. Never run against production.

-- 1. All app data: trip_members, expenses, expense_splits cascade from trips.
TRUNCATE trips CASCADE;

-- 2. All accounts: profiles cascade from auth.users, along with sessions,
--    identities and refresh tokens. Comment this line out to keep your
--    account and only wipe trips.
DELETE FROM auth.users;

-- Sanity check — every column should read 0.
SELECT
  (SELECT count(*) FROM trips)          AS trips,
  (SELECT count(*) FROM trip_members)   AS members,
  (SELECT count(*) FROM expenses)       AS expenses,
  (SELECT count(*) FROM expense_splits) AS splits,
  (SELECT count(*) FROM profiles)       AS profiles,
  (SELECT count(*) FROM auth.users)     AS auth_users;
