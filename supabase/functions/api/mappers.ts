/**
 * Row → domain mapping, in one place.
 *
 * The wire format of this API is exactly the frontend's domain model
 * (src/domain/types.ts), so `ApiDataService` needs zero translation.
 * Types are imported from the same files the rest of the app uses —
 * snake_case never leaves the database layer.
 */
import type { Expense, Member, SettlementRecord, Trip } from '../../../src/domain/types.ts';
import type {
  ExpenseRow,
  ExpenseSplitRow,
  SettlementRow,
  TripMemberRow,
  TripRow,
} from '../../../db/schema.ts';

export function toMember(row: TripMemberRow): Member {
  return { id: row.id, name: row.name };
}

export function toTrip(row: TripRow, members: TripMemberRow[]): Trip {
  return {
    id: row.id,
    name: row.name,
    currency: row.currency,
    startDate: row.startDate ?? undefined,
    endDate: row.endDate ?? undefined,
    budgetCents: row.budgetCents ?? undefined,
    closedAt: row.closedAt?.toISOString(),
    createdAt: row.createdAt.toISOString(),
    members: members.map(toMember),
  };
}

export function toSettlement(row: SettlementRow): SettlementRecord {
  return {
    id: row.id,
    tripId: row.tripId,
    fromMemberId: row.fromMemberId,
    toMemberId: row.toMemberId,
    amountCents: row.amountCents,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toExpense(row: ExpenseRow, splits: ExpenseSplitRow[]): Expense {
  return {
    id: row.id,
    tripId: row.tripId,
    description: row.description,
    amountCents: row.amountCents,
    paidBy: row.paidBy,
    category: row.category,
    date: row.date,
    notes: row.notes ?? undefined,
    splitMethod: row.splitMethod,
    splits: splits.map((s) => ({ memberId: s.memberId, amountCents: s.amountCents })),
  };
}
