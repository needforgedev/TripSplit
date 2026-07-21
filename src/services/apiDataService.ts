import type { Expense, Member, SettlementRecord, Trip } from '../domain/types';
import type {
  AddExpenseInput,
  CreateTripInput,
  DataService,
  RecordSettlementInput,
  UpdateTripPatch,
} from './dataService';
import { ApiError, apiFetch } from './api';

/**
 * DataService backed by the Edge Function API. Wire format = domain model,
 * so every method is a thin, typed HTTP call.
 */
export class ApiDataService implements DataService {
  listTrips(): Promise<Trip[]> {
    return apiFetch<Trip[]>('/trips');
  }

  async getTrip(tripId: string): Promise<Trip | null> {
    try {
      return await apiFetch<Trip>(`/trips/${tripId}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  }

  createTrip(input: CreateTripInput): Promise<Trip> {
    return apiFetch<Trip>('/trips', { method: 'POST', body: JSON.stringify(input) });
  }

  updateTrip(tripId: string, patch: UpdateTripPatch): Promise<Trip> {
    return apiFetch<Trip>(`/trips/${tripId}`, { method: 'PATCH', body: JSON.stringify(patch) });
  }

  deleteTrip(tripId: string): Promise<void> {
    return apiFetch<void>(`/trips/${tripId}`, { method: 'DELETE' });
  }

  addMember(tripId: string, name: string): Promise<Member> {
    return apiFetch<Member>(`/trips/${tripId}/members`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  }

  removeMember(tripId: string, memberId: string): Promise<void> {
    return apiFetch<void>(`/trips/${tripId}/members/${memberId}`, { method: 'DELETE' });
  }

  listExpenses(tripId: string): Promise<Expense[]> {
    return apiFetch<Expense[]>(`/trips/${tripId}/expenses`);
  }

  addExpense(input: AddExpenseInput): Promise<Expense> {
    const { tripId, ...body } = input;
    return apiFetch<Expense>(`/trips/${tripId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  deleteExpense(_tripId: string, expenseId: string): Promise<void> {
    return apiFetch<void>(`/expenses/${expenseId}`, { method: 'DELETE' });
  }

  listSettlements(tripId: string): Promise<SettlementRecord[]> {
    return apiFetch<SettlementRecord[]>(`/trips/${tripId}/settlements`);
  }

  recordSettlement(input: RecordSettlementInput): Promise<SettlementRecord> {
    const { tripId, ...body } = input;
    return apiFetch<SettlementRecord>(`/trips/${tripId}/settlements`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  deleteSettlement(_tripId: string, settlementId: string): Promise<void> {
    return apiFetch<void>(`/settlements/${settlementId}`, { method: 'DELETE' });
  }
}

/* ---------- own profile (authed mode only — not part of DataService) ---------- */

export interface Profile {
  id: string;
  displayName: string;
  defaultCurrency: string;
  createdAt: string;
}

export const profileApi = {
  get: (): Promise<Profile> => apiFetch<Profile>('/profile'),
  update: (patch: { displayName?: string; defaultCurrency?: string }): Promise<Profile> =>
    apiFetch<Profile>('/profile', { method: 'PATCH', body: JSON.stringify(patch) }),
};
