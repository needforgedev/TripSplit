// Core domain model. All money values are integer cents — never floats.

export interface Member {
  id: string;
  name: string;
}

export interface Trip {
  id: string;
  name: string;
  /** ISO 4217 code, e.g. "USD" */
  currency: string;
  /** ISO date, e.g. "2026-08-14" */
  startDate?: string;
  endDate?: string;
  /** Optional trip budget, integer cents. */
  budgetCents?: number;
  createdAt: string;
  members: Member[];
}

export type SplitMethod = 'equal' | 'percentage' | 'custom';

export type ExpenseCategory =
  | 'lodging'
  | 'food'
  | 'transport'
  | 'activities'
  | 'equipment'
  | 'fees'
  | 'other';

/** One member's share of an expense. */
export interface Split {
  memberId: string;
  amountCents: number;
}

export interface Expense {
  id: string;
  tripId: string;
  description: string;
  amountCents: number;
  /** Member who paid. */
  paidBy: string;
  category: ExpenseCategory;
  /** ISO date. */
  date: string;
  notes?: string;
  splitMethod: SplitMethod;
  /** Per-member shares; must sum to amountCents. */
  splits: Split[];
}

/** A suggested payment to zero out balances. */
export interface Settlement {
  fromMemberId: string;
  toMemberId: string;
  amountCents: number;
}
