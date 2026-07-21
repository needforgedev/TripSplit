/**
 * Authorization guards. Every trip-scoped handler goes through one of these —
 * a caller with no membership row gets a 404 (never a 403) so the API leaks
 * nothing about whether a trip id exists.
 */
import { and, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { getDb, schema, type Db } from './db.ts';
import type { TripMemberRow } from '../../../db/schema.ts';

export function notFound(): never {
  throw new HTTPException(404, { message: 'Not found' });
}

/** The caller's membership row for a trip, or 404. */
export async function requireMembership(tripId: string, profileId: string): Promise<TripMemberRow> {
  const db = getDb();
  const membership = await db.query.tripMembers.findFirst({
    where: and(eq(schema.tripMembers.tripId, tripId), eq(schema.tripMembers.userId, profileId)),
  });
  if (!membership) notFound();
  return membership;
}

/** Membership with role owner, or 403 (404 when not a member at all). */
export async function requireOwnership(tripId: string, profileId: string): Promise<TripMemberRow> {
  const membership = await requireMembership(tripId, profileId);
  if (membership.role !== 'owner') {
    throw new HTTPException(403, { message: 'Only the trip owner can do this' });
  }
  return membership;
}

/** All member rows of a trip, in stable creation order. */
export async function listMembers(db: Db, tripId: string): Promise<TripMemberRow[]> {
  return db.query.tripMembers.findMany({
    where: eq(schema.tripMembers.tripId, tripId),
    orderBy: (m, { asc }) => [asc(m.createdAt), asc(m.id)],
  });
}
