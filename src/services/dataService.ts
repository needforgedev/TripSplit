import type {
  Expense,
  ExpenseCategory,
  Member,
  SettlementRecord,
  Split,
  SplitMethod,
  Trip,
} from '../domain/types';

export interface CreateTripInput {
  name: string;
  currency: string;
  startDate?: string;
  endDate?: string;
  budgetCents?: number;
  memberNames: string[];
}

export type UpdateTripPatch = Partial<
  Pick<Trip, 'name' | 'currency' | 'startDate' | 'endDate' | 'budgetCents'>
> & {
  /** true = mark the trip completed now; false = reopen (status follows dates again). */
  closed?: boolean;
};

export interface RecordSettlementInput {
  tripId: string;
  fromMemberId: string;
  toMemberId: string;
  amountCents: number;
}

export interface AddExpenseInput {
  tripId: string;
  description: string;
  amountCents: number;
  paidBy: string;
  category: ExpenseCategory;
  date: string;
  notes?: string;
  splitMethod: SplitMethod;
  splits: Split[];
}

/**
 * The only surface the UI talks to. Backed by localStorage for the MVP;
 * swapped for a Supabase implementation in Sprint 4. Components must
 * import `dataService` from services/index.ts — never a concrete class.
 */
export interface DataService {
  listTrips(): Promise<Trip[]>;
  getTrip(tripId: string): Promise<Trip | null>;
  createTrip(input: CreateTripInput): Promise<Trip>;
  updateTrip(tripId: string, patch: UpdateTripPatch): Promise<Trip>;
  deleteTrip(tripId: string): Promise<void>;
  addMember(tripId: string, name: string): Promise<Member>;
  removeMember(tripId: string, memberId: string): Promise<void>;
  listExpenses(tripId: string): Promise<Expense[]>;
  addExpense(input: AddExpenseInput): Promise<Expense>;
  deleteExpense(tripId: string, expenseId: string): Promise<void>;
  listSettlements(tripId: string): Promise<SettlementRecord[]>;
  recordSettlement(input: RecordSettlementInput): Promise<SettlementRecord>;
  deleteSettlement(tripId: string, settlementId: string): Promise<void>;
}
