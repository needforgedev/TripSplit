/**
 * Invite-link routes (/join/:code).
 *
 * The invite code is a random uuid (122 bits — unguessable); knowing it and
 * being signed in is what authorizes joining, which is the product's invite
 * model. A joiner either claims an existing offline member ("I'm Sarah K.")
 * or is added as a new linked member.
 */
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { and, eq, isNull } from 'drizzle-orm';
import { getDb, schema } from './db.ts';
import type { ApiEnv } from './auth.ts';
import { listMembers, notFound } from './guards.ts';
import { toMember } from './mappers.ts';
import { optionalString, readJson, requireUuid } from './validate.ts';

export const joinRouter = new Hono<ApiEnv>();

async function findTripByCode(code: string) {
  const trip = await getDb().query.trips.findFirst({
    where: eq(schema.trips.inviteCode, code),
  });
  if (!trip) notFound();
  return trip;
}

/** GET /join/:code — preview: trip name + members that can be claimed. */
joinRouter.get('/join/:code', async (c) => {
  const code = requireUuid(c.req.param('code'), 'invite code');
  const trip = await findTripByCode(code);
  const db = getDb();
  const members = await listMembers(db, trip.id);
  const profileId = c.get('profileId');
  return c.json({
    tripId: trip.id,
    tripName: trip.name,
    memberCount: members.length,
    alreadyMember: members.some((m) => m.userId === profileId),
    claimable: members.filter((m) => m.userId === null).map(toMember),
  });
});

/** POST /join/:code — { memberId } to claim, or { name? } to join as new. */
joinRouter.post('/join/:code', async (c) => {
  const code = requireUuid(c.req.param('code'), 'invite code');
  const profileId = c.get('profileId');
  const trip = await findTripByCode(code);
  const body = await readJson(c);

  const db = getDb();
  const existing = await db.query.tripMembers.findFirst({
    where: and(eq(schema.tripMembers.tripId, trip.id), eq(schema.tripMembers.userId, profileId)),
  });
  if (existing) return c.json({ tripId: trip.id, memberId: existing.id });

  if (body.memberId !== undefined) {
    const memberId = requireUuid(body.memberId, 'memberId');
    // Guarded update: only an unclaimed member of THIS trip can be claimed —
    // a concurrent claim of the same member loses cleanly with a 409.
    const [claimed] = await db
      .update(schema.tripMembers)
      .set({ userId: profileId })
      .where(
        and(
          eq(schema.tripMembers.id, memberId),
          eq(schema.tripMembers.tripId, trip.id),
          isNull(schema.tripMembers.userId),
        ),
      )
      .returning();
    if (!claimed) {
      throw new HTTPException(409, { message: 'That member was already claimed — pick another or join as new' });
    }
    return c.json({ tripId: trip.id, memberId: claimed.id });
  }

  const profile = await db.query.profiles.findFirst({ where: eq(schema.profiles.id, profileId) });
  const name =
    optionalString(body.name, 'name', 80) ?? (profile?.displayName.trim() || 'New member');
  // Duplicate names / double-join race are caught by the unique constraints
  // and surfaced as a 409 by the central error handler.
  const [member] = await db
    .insert(schema.tripMembers)
    .values({ tripId: trip.id, name, userId: profileId })
    .returning();
  return c.json({ tripId: trip.id, memberId: member.id }, 201);
});
