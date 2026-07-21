import type { Expense, Member, SettlementRecord, Trip } from '../domain/types';
import type {
  AddExpenseInput,
  CreateTripInput,
  DataService,
  RecordSettlementInput,
  UpdateTripPatch,
} from './dataService';

/** Minimal subset of the Storage API, so tests can inject a fake. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface Db {
  trips: Trip[];
  expenses: Expense[];
  settlements: SettlementRecord[];
}

const STORAGE_KEY = 'tripsplit:v1';
const EMPTY_DB: Db = { trips: [], expenses: [], settlements: [] };

/** DataService backed by any Web Storage (sessionStorage for the demo build). */
export class WebStorageDataService implements DataService {
  constructor(private storage: StorageLike) {}

  private read(): Db {
    const raw = this.storage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(EMPTY_DB);
    try {
      const parsed = JSON.parse(raw) as Partial<Db>;
      return {
        trips: parsed.trips ?? [],
        expenses: parsed.expenses ?? [],
        settlements: parsed.settlements ?? [],
      };
    } catch {
      return structuredClone(EMPTY_DB);
    }
  }

  private write(db: Db): void {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  async listTrips(): Promise<Trip[]> {
    return this.read().trips;
  }

  async getTrip(tripId: string): Promise<Trip | null> {
    return this.read().trips.find((t) => t.id === tripId) ?? null;
  }

  async createTrip(input: CreateTripInput): Promise<Trip> {
    const name = input.name.trim();
    if (!name) throw new Error('Trip name is required');
    const db = this.read();
    const trip: Trip = {
      id: crypto.randomUUID(),
      name,
      currency: input.currency,
      startDate: input.startDate,
      endDate: input.endDate,
      budgetCents: input.budgetCents,
      createdAt: new Date().toISOString(),
      members: input.memberNames
        .map((n) => n.trim())
        .filter(Boolean)
        .map((n) => ({ id: crypto.randomUUID(), name: n })),
    };
    db.trips.push(trip);
    this.write(db);
    return trip;
  }

  async updateTrip(tripId: string, patch: UpdateTripPatch): Promise<Trip> {
    const db = this.read();
    const trip = db.trips.find((t) => t.id === tripId);
    if (!trip) throw new Error(`Trip not found: ${tripId}`);
    if (patch.name !== undefined) {
      const name = patch.name.trim();
      if (!name) throw new Error('Trip name is required');
      trip.name = name;
    }
    if (patch.currency !== undefined) trip.currency = patch.currency;
    if (patch.startDate !== undefined) trip.startDate = patch.startDate;
    if (patch.endDate !== undefined) trip.endDate = patch.endDate;
    if (patch.budgetCents !== undefined) trip.budgetCents = patch.budgetCents;
    if (patch.closed !== undefined) {
      trip.closedAt = patch.closed ? new Date().toISOString() : undefined;
    }
    this.write(db);
    return trip;
  }

  async deleteTrip(tripId: string): Promise<void> {
    const db = this.read();
    db.trips = db.trips.filter((t) => t.id !== tripId);
    db.expenses = db.expenses.filter((e) => e.tripId !== tripId);
    db.settlements = db.settlements.filter((s) => s.tripId !== tripId);
    this.write(db);
  }

  async addMember(tripId: string, name: string): Promise<Member> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Member name is required');
    const db = this.read();
    const trip = db.trips.find((t) => t.id === tripId);
    if (!trip) throw new Error(`Trip not found: ${tripId}`);
    const member: Member = { id: crypto.randomUUID(), name: trimmed };
    trip.members.push(member);
    this.write(db);
    return member;
  }

  async removeMember(tripId: string, memberId: string): Promise<void> {
    const db = this.read();
    const trip = db.trips.find((t) => t.id === tripId);
    if (!trip) throw new Error(`Trip not found: ${tripId}`);
    const hasExpenses = db.expenses.some(
      (e) =>
        e.tripId === tripId &&
        (e.paidBy === memberId || e.splits.some((s) => s.memberId === memberId)),
    );
    if (hasExpenses) throw new Error('Cannot remove a member who is part of expenses');
    const hasSettlements = db.settlements.some(
      (s) => s.tripId === tripId && (s.fromMemberId === memberId || s.toMemberId === memberId),
    );
    if (hasSettlements) throw new Error('Cannot remove a member who is part of recorded payments');
    trip.members = trip.members.filter((m) => m.id !== memberId);
    this.write(db);
  }

  async listExpenses(tripId: string): Promise<Expense[]> {
    return this.read().expenses.filter((e) => e.tripId === tripId);
  }

  async addExpense(input: AddExpenseInput): Promise<Expense> {
    const db = this.read();
    const trip = db.trips.find((t) => t.id === input.tripId);
    if (!trip) throw new Error(`Trip not found: ${input.tripId}`);
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      throw new Error('Expense amount must be a positive integer of cents');
    }
    const splitTotal = input.splits.reduce((sum, s) => sum + s.amountCents, 0);
    if (splitTotal !== input.amountCents) {
      throw new Error(`Splits (${splitTotal}) must sum to the expense amount (${input.amountCents})`);
    }
    const expense: Expense = { id: crypto.randomUUID(), ...input };
    db.expenses.push(expense);
    this.write(db);
    return expense;
  }

  async deleteExpense(tripId: string, expenseId: string): Promise<void> {
    const db = this.read();
    db.expenses = db.expenses.filter((e) => !(e.tripId === tripId && e.id === expenseId));
    this.write(db);
  }

  async listSettlements(tripId: string): Promise<SettlementRecord[]> {
    return this.read().settlements.filter((s) => s.tripId === tripId);
  }

  async recordSettlement(input: RecordSettlementInput): Promise<SettlementRecord> {
    const db = this.read();
    const trip = db.trips.find((t) => t.id === input.tripId);
    if (!trip) throw new Error(`Trip not found: ${input.tripId}`);
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      throw new Error('Payment amount must be a positive integer of cents');
    }
    if (input.fromMemberId === input.toMemberId) {
      throw new Error('A member cannot pay themselves');
    }
    const memberIds = new Set(trip.members.map((m) => m.id));
    if (!memberIds.has(input.fromMemberId) || !memberIds.has(input.toMemberId)) {
      throw new Error('Both members must belong to this trip');
    }
    const settlement: SettlementRecord = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      ...input,
    };
    db.settlements.push(settlement);
    this.write(db);
    return settlement;
  }

  async deleteSettlement(tripId: string, settlementId: string): Promise<void> {
    const db = this.read();
    db.settlements = db.settlements.filter(
      (s) => !(s.tripId === tripId && s.id === settlementId),
    );
    this.write(db);
  }
}
