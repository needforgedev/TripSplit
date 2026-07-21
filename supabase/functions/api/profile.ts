/**
 * Own-profile routes. A caller can only ever read or update their own row —
 * the id always comes from the verified JWT, never from the request.
 */
import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { getDb, schema } from './db.ts';
import type { ApiEnv } from './auth.ts';
import { readJson, requireCurrency, bad } from './validate.ts';
import type { ProfileRow } from '../../../db/schema.ts';

export const profileRouter = new Hono<ApiEnv>();

function toProfile(row: ProfileRow) {
  return {
    id: row.id,
    displayName: row.displayName,
    defaultCurrency: row.defaultCurrency,
    createdAt: row.createdAt.toISOString(),
  };
}

/** The signup trigger creates the row; self-heal if it's ever missing. */
async function getOrCreateProfile(profileId: string): Promise<ProfileRow> {
  const db = getDb();
  const existing = await db.query.profiles.findFirst({ where: eq(schema.profiles.id, profileId) });
  if (existing) return existing;
  const [created] = await db
    .insert(schema.profiles)
    .values({ id: profileId })
    .onConflictDoNothing()
    .returning();
  return created ?? (await db.query.profiles.findFirst({ where: eq(schema.profiles.id, profileId) }))!;
}

profileRouter.get('/profile', async (c) => {
  return c.json(toProfile(await getOrCreateProfile(c.get('profileId'))));
});

profileRouter.patch('/profile', async (c) => {
  const profileId = c.get('profileId');
  const body = await readJson(c);

  const patch: Partial<typeof schema.profiles.$inferInsert> = {};
  if (body.displayName !== undefined) {
    if (typeof body.displayName !== 'string') bad('displayName must be a string');
    const trimmed = body.displayName.trim();
    if (trimmed.length > 80) bad('displayName is too long (max 80 characters)');
    patch.displayName = trimmed;
  }
  if (body.defaultCurrency !== undefined) {
    patch.defaultCurrency = requireCurrency(body.defaultCurrency);
  }
  if (Object.keys(patch).length === 0) bad('Nothing to update');

  await getOrCreateProfile(profileId);
  const [updated] = await getDb()
    .update(schema.profiles)
    .set(patch)
    .where(eq(schema.profiles.id, profileId))
    .returning();
  return c.json(toProfile(updated));
});
