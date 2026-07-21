/**
 * Trip + member routes. Every handler is scoped to the verified caller:
 * you only ever see or touch trips you are a member of.
 */
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { eq, inArray } from 'drizzle-orm';
import { getDb, schema } from './db.ts';
import type { ApiEnv } from './auth.ts';
import { listMembers, notFound, requireMembership, requireOwnership } from './guards.ts';
import { toMember, toTrip } from './mappers.ts';
import {
  bad,
  optionalCentsOrNull,
  optionalIsoDate,
  readJson,
  requireCurrency,
  requireString,
  requireUuid,
} from './validate.ts';

const MAX_MEMBERS_PER_TRIP = 100;

export const tripsRouter = new Hono<ApiEnv>();

/** GET /trips — every trip the caller belongs to, with members. */
tripsRouter.get('/trips', async (c) => {
  const db = getDb();
  const memberships = await db
    .select({ tripId: schema.tripMembers.tripId })
    .from(schema.tripMembers)
    .where(eq(schema.tripMembers.userId, c.get('profileId')));
  const tripIds = memberships.map((m) => m.tripId);
  if (tripIds.length === 0) return c.json([]);

  const rows = await db.query.trips.findMany({
    where: inArray(schema.trips.id, tripIds),
    with: { members: { orderBy: (m, { asc }) => [asc(m.createdAt), asc(m.id)] } },
    orderBy: (t, { asc }) => [asc(t.createdAt)],
  });
  return c.json(rows.map((row) => toTrip(row, row.members)));
});

/** GET /trips/:tripId */
tripsRouter.get('/trips/:tripId', async (c) => {
  const tripId = requireUuid(c.req.param('tripId'), 'tripId');
  await requireMembership(tripId, c.get('profileId'));
  const db = getDb();
  const row = await db.query.trips.findFirst({
    where: eq(schema.trips.id, tripId),
    with: { members: { orderBy: (m, { asc }) => [asc(m.createdAt), asc(m.id)] } },
  });
  if (!row) notFound();
  return c.json(toTrip(row, row.members));
});

/** POST /trips — create trip; caller becomes the linked owner member. */
tripsRouter.post('/trips', async (c) => {
  const profileId = c.get('profileId');
  const body = await readJson(c);

  const name = requireString(body.name, 'name', 120);
  const currency = requireCurrency(body.currency);
  const startDate = optionalIsoDate(body.startDate, 'startDate');
  const endDate = optionalIsoDate(body.endDate, 'endDate');
  if (startDate && endDate && startDate > endDate) bad('startDate must be on or before endDate');
  const budgetCents = optionalCentsOrNull(body.budgetCents, 'budgetCents') ?? null;

  if (!Array.isArray(body.memberNames)) bad('memberNames must be an array');
  const memberNames = (body.memberNames as unknown[]).map((n, i) =>
    requireString(n, `memberNames[${i}]`, 80),
  );

  const db = getDb();
  const profile = await db.query.profiles.findFirst({ where: eq(schema.profiles.id, profileId) });
  const ownerName = profile?.displayName.trim() || 'Trip owner';

  // The owner is always a member; drop any typed name that collides with it,
  // and reject duplicates among the rest (the DB enforces this too).
  const seen = new Set([ownerName.toLowerCase()]);
  const offlineNames: string[] = [];
  for (const n of memberNames) {
    const key = n.toLowerCase();
    if (key === ownerName.toLowerCase()) continue;
    if (seen.has(key)) bad(`Duplicate member name: "${n}"`);
    seen.add(key);
    offlineNames.push(n);
  }
  if (offlineNames.length + 1 > MAX_MEMBERS_PER_TRIP) {
    bad(`A trip can have at most ${MAX_MEMBERS_PER_TRIP} members`);
  }

  const { tripRow, memberRows } = await db.transaction(async (tx) => {
    const [trip] = await tx
      .insert(schema.trips)
      .values({ name, currency, startDate, endDate, budgetCents, createdBy: profileId })
      .returning();
    const members = await tx
      .insert(schema.tripMembers)
      .values([
        { tripId: trip.id, name: ownerName, userId: profileId, role: 'owner' as const },
        ...offlineNames.map((n) => ({ tripId: trip.id, name: n })),
      ])
      .returning();
    return { tripRow: trip, memberRows: members };
  });

  return c.json(toTrip(tripRow, memberRows), 201);
});

/** PATCH /trips/:tripId — whitelisted fields only. */
tripsRouter.patch('/trips/:tripId', async (c) => {
  const tripId = requireUuid(c.req.param('tripId'), 'tripId');
  const membership = await requireMembership(tripId, c.get('profileId'));
  const body = await readJson(c);

  const db = getDb();
  const current = await db.query.trips.findFirst({ where: eq(schema.trips.id, tripId) });
  if (!current) notFound();

  const patch: Partial<typeof schema.trips.$inferInsert> = {};
  if (body.name !== undefined) patch.name = requireString(body.name, 'name', 120);
  if (body.currency !== undefined) patch.currency = requireCurrency(body.currency);
  if (body.startDate !== undefined) patch.startDate = optionalIsoDate(body.startDate, 'startDate') ?? null;
  if (body.endDate !== undefined) patch.endDate = optionalIsoDate(body.endDate, 'endDate') ?? null;
  if (body.budgetCents !== undefined) {
    patch.budgetCents = optionalCentsOrNull(body.budgetCents, 'budgetCents') as number | null;
  }
  if (body.closed !== undefined) {
    if (typeof body.closed !== 'boolean') bad('closed must be true or false');
    if (membership.role !== 'owner') {
      throw new HTTPException(403, { message: 'Only the trip owner can change the trip status' });
    }
    patch.closedAt = body.closed ? new Date() : null;
  }
  if (Object.keys(patch).length === 0) bad('Nothing to update');

  const finalStart = patch.startDate !== undefined ? patch.startDate : current.startDate;
  const finalEnd = patch.endDate !== undefined ? patch.endDate : current.endDate;
  if (finalStart && finalEnd && finalStart > finalEnd) bad('startDate must be on or before endDate');

  const [updated] = await db.update(schema.trips).set(patch).where(eq(schema.trips.id, tripId)).returning();
  return c.json(toTrip(updated, await listMembers(db, tripId)));
});

/** DELETE /trips/:tripId — owner only; cascades expenses + splits. */
tripsRouter.delete('/trips/:tripId', async (c) => {
  const tripId = requireUuid(c.req.param('tripId'), 'tripId');
  await requireOwnership(tripId, c.get('profileId'));
  await getDb().delete(schema.trips).where(eq(schema.trips.id, tripId));
  return c.body(null, 204);
});

/** POST /trips/:tripId/members — add an offline member by name. */
tripsRouter.post('/trips/:tripId/members', async (c) => {
  const tripId = requireUuid(c.req.param('tripId'), 'tripId');
  await requireMembership(tripId, c.get('profileId'));
  const body = await readJson(c);
  const name = requireString(body.name, 'name', 80);

  const db = getDb();
  const count = (await listMembers(db, tripId)).length;
  if (count >= MAX_MEMBERS_PER_TRIP) bad(`A trip can have at most ${MAX_MEMBERS_PER_TRIP} members`);

  const [member] = await db.insert(schema.tripMembers).values({ tripId, name }).returning();
  return c.json(toMember(member), 201);
});

/** DELETE /trips/:tripId/members/:memberId */
tripsRouter.delete('/trips/:tripId/members/:memberId', async (c) => {
  const tripId = requireUuid(c.req.param('tripId'), 'tripId');
  const memberId = requireUuid(c.req.param('memberId'), 'memberId');
  await requireMembership(tripId, c.get('profileId'));

  const db = getDb();
  const target = await db.query.tripMembers.findFirst({
    where: eq(schema.tripMembers.id, memberId),
  });
  if (!target || target.tripId !== tripId) notFound();
  if (target.role === 'owner') {
    throw new HTTPException(400, { message: 'The trip owner cannot be removed' });
  }

  // The RESTRICT FKs reject this when the member is referenced by expenses;
  // the central error handler maps that to a 409.
  await db.delete(schema.tripMembers).where(eq(schema.tripMembers.id, memberId));
  return c.body(null, 204);
});
