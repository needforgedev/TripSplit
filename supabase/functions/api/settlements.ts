/**
 * Settlement routes — recorded "mark as paid" payments between members.
 * Any trip member can record or remove one; both sides of the payment must
 * be members of that same trip. Amounts are free-form (partial payments are
 * legitimate), so nothing here depends on the current computed balances.
 */
import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { getDb, schema } from './db.ts';
import type { ApiEnv } from './auth.ts';
import { listMembers, notFound, requireMembership } from './guards.ts';
import { toSettlement } from './mappers.ts';
import { bad, readJson, requirePositiveCents, requireUuid } from './validate.ts';

export const settlementsRouter = new Hono<ApiEnv>();

/** GET /trips/:tripId/settlements — newest first. */
settlementsRouter.get('/trips/:tripId/settlements', async (c) => {
  const tripId = requireUuid(c.req.param('tripId'), 'tripId');
  await requireMembership(tripId, c.get('profileId'));
  const rows = await getDb().query.settlements.findMany({
    where: eq(schema.settlements.tripId, tripId),
    orderBy: (s, { desc }) => [desc(s.createdAt), desc(s.id)],
  });
  return c.json(rows.map(toSettlement));
});

/** POST /trips/:tripId/settlements — record a payment. */
settlementsRouter.post('/trips/:tripId/settlements', async (c) => {
  const tripId = requireUuid(c.req.param('tripId'), 'tripId');
  const profileId = c.get('profileId');
  await requireMembership(tripId, profileId);
  const body = await readJson(c);

  const fromMemberId = requireUuid(body.fromMemberId, 'fromMemberId');
  const toMemberId = requireUuid(body.toMemberId, 'toMemberId');
  const amountCents = requirePositiveCents(body.amountCents, 'amountCents');
  if (fromMemberId === toMemberId) bad('A member cannot pay themselves');

  const db = getDb();
  const memberIds = new Set((await listMembers(db, tripId)).map((m) => m.id));
  if (!memberIds.has(fromMemberId) || !memberIds.has(toMemberId)) {
    bad('Both members must belong to this trip');
  }

  const [row] = await db
    .insert(schema.settlements)
    .values({ tripId, fromMemberId, toMemberId, amountCents, createdBy: profileId })
    .returning();
  return c.json(toSettlement(row), 201);
});

/** DELETE /settlements/:settlementId — undo a recorded payment. */
settlementsRouter.delete('/settlements/:settlementId', async (c) => {
  const settlementId = requireUuid(c.req.param('settlementId'), 'settlementId');
  const db = getDb();
  const row = await db.query.settlements.findFirst({
    where: eq(schema.settlements.id, settlementId),
  });
  if (!row) notFound();
  await requireMembership(row.tripId, c.get('profileId'));

  await db.delete(schema.settlements).where(eq(schema.settlements.id, settlementId));
  return c.body(null, 204);
});
