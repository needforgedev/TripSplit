/**
 * Expense routes. The split-sum invariant is checked three times on the way
 * in: request validation here, the shared domain rule, and finally the
 * deferred DB trigger at COMMIT — the database always has the last word.
 */
import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { getDb, schema } from './db.ts';
import type { ApiEnv } from './auth.ts';
import { listMembers, notFound, requireMembership } from './guards.ts';
import { toExpense } from './mappers.ts';
import {
  bad,
  optionalString,
  readJson,
  requireCategory,
  requireIsoDate,
  requirePositiveCents,
  requireSplitMethod,
  requireString,
  requireUuid,
} from './validate.ts';

export const expensesRouter = new Hono<ApiEnv>();

/** GET /trips/:tripId/expenses — with splits, insertion order. */
expensesRouter.get('/trips/:tripId/expenses', async (c) => {
  const tripId = requireUuid(c.req.param('tripId'), 'tripId');
  await requireMembership(tripId, c.get('profileId'));
  const db = getDb();
  const rows = await db.query.expenses.findMany({
    where: eq(schema.expenses.tripId, tripId),
    with: { splits: true },
    orderBy: (e, { asc }) => [asc(e.createdAt), asc(e.id)],
  });
  return c.json(rows.map((row) => toExpense(row, row.splits)));
});

/** POST /trips/:tripId/expenses — transactional insert of expense + splits. */
expensesRouter.post('/trips/:tripId/expenses', async (c) => {
  const tripId = requireUuid(c.req.param('tripId'), 'tripId');
  const profileId = c.get('profileId');
  await requireMembership(tripId, profileId);
  const body = await readJson(c);

  const description = requireString(body.description, 'description', 200);
  const amountCents = requirePositiveCents(body.amountCents, 'amountCents');
  const paidBy = requireUuid(body.paidBy, 'paidBy');
  const category = requireCategory(body.category);
  const date = requireIsoDate(body.date, 'date');
  const notes = optionalString(body.notes, 'notes', 500);
  const splitMethod = requireSplitMethod(body.splitMethod);

  if (!Array.isArray(body.splits) || body.splits.length === 0) {
    bad('splits must be a non-empty array');
  }
  const splits = (body.splits as unknown[]).map((raw, i) => {
    if (typeof raw !== 'object' || raw === null) bad(`splits[${i}] must be an object`);
    const s = raw as Record<string, unknown>;
    return {
      memberId: requireUuid(s.memberId, `splits[${i}].memberId`),
      amountCents: requirePositiveCents(s.amountCents, `splits[${i}].amountCents`),
    };
  });

  const splitTotal = splits.reduce((sum, s) => sum + s.amountCents, 0);
  if (splitTotal !== amountCents) {
    bad(`Splits (${splitTotal}) must sum to the expense amount (${amountCents})`);
  }
  const uniqueMemberIds = new Set(splits.map((s) => s.memberId));
  if (uniqueMemberIds.size !== splits.length) bad('Each member can appear in splits only once');

  // paidBy and every split member must belong to THIS trip — a caller can
  // never reference members of a trip they aren't looking at.
  const db = getDb();
  const memberIds = new Set((await listMembers(db, tripId)).map((m) => m.id));
  if (!memberIds.has(paidBy)) bad('paidBy is not a member of this trip');
  for (const s of splits) {
    if (!memberIds.has(s.memberId)) bad('Every split member must belong to this trip');
  }

  const { expenseRow, splitRows } = await db.transaction(async (tx) => {
    const [expense] = await tx
      .insert(schema.expenses)
      .values({
        tripId,
        description,
        amountCents,
        paidBy,
        category,
        date,
        notes: notes ?? null,
        splitMethod,
        createdBy: profileId,
      })
      .returning();
    const inserted = await tx
      .insert(schema.expenseSplits)
      .values(splits.map((s) => ({ expenseId: expense.id, ...s })))
      .returning();
    return { expenseRow: expense, splitRows: inserted };
  });

  return c.json(toExpense(expenseRow, splitRows), 201);
});

/** DELETE /expenses/:expenseId — membership derived from the expense's trip. */
expensesRouter.delete('/expenses/:expenseId', async (c) => {
  const expenseId = requireUuid(c.req.param('expenseId'), 'expenseId');
  const db = getDb();
  const expense = await db.query.expenses.findFirst({
    where: eq(schema.expenses.id, expenseId),
  });
  if (!expense) notFound();
  await requireMembership(expense.tripId, c.get('profileId'));

  await db.delete(schema.expenses).where(eq(schema.expenses.id, expenseId));
  return c.body(null, 204);
});
