import { beforeEach, describe, expect, it } from 'vitest';
import { WebStorageDataService, type StorageLike } from './webStorageService';
import type { Trip } from '../domain/types';

class FakeStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('WebStorageDataService', () => {
  let storage: FakeStorage;
  let service: WebStorageDataService;

  beforeEach(() => {
    storage = new FakeStorage();
    service = new WebStorageDataService(storage);
  });

  async function createSampleTrip(): Promise<Trip> {
    return service.createTrip({
      name: 'Tournament in Dallas',
      currency: 'USD',
      startDate: '2026-08-14',
      memberNames: ['Alice', 'Bob', 'Carol'],
    });
  }

  it('starts with no trips', async () => {
    expect(await service.listTrips()).toEqual([]);
  });

  it('creates and fetches a trip with members', async () => {
    const trip = await createSampleTrip();
    expect(trip.members).toHaveLength(3);

    const fetched = await service.getTrip(trip.id);
    expect(fetched?.name).toBe('Tournament in Dallas');
    expect(await service.listTrips()).toHaveLength(1);
  });

  it('rejects empty trip names and filters empty member names', async () => {
    await expect(service.createTrip({ name: '  ', currency: 'USD', memberNames: [] })).rejects.toThrow(
      'Trip name is required',
    );
    const trip = await service.createTrip({
      name: 'Trip',
      currency: 'USD',
      memberNames: ['Alice', '  ', ''],
    });
    expect(trip.members).toHaveLength(1);
  });

  it('persists across service instances (same storage)', async () => {
    const trip = await createSampleTrip();
    const secondInstance = new WebStorageDataService(storage);
    expect(await secondInstance.getTrip(trip.id)).not.toBeNull();
  });

  it('updates trip fields via patch', async () => {
    const trip = await createSampleTrip();
    const updated = await service.updateTrip(trip.id, { name: 'Renamed', budgetCents: 50000 });
    expect(updated.name).toBe('Renamed');
    expect(updated.budgetCents).toBe(50000);
    expect((await service.getTrip(trip.id))?.budgetCents).toBe(50000);
    await expect(service.updateTrip(trip.id, { name: '  ' })).rejects.toThrow('name is required');
    await expect(service.updateTrip('nope', {})).rejects.toThrow('Trip not found');
  });

  it('adds and removes members', async () => {
    const trip = await createSampleTrip();
    const dave = await service.addMember(trip.id, 'Dave');
    expect((await service.getTrip(trip.id))?.members).toHaveLength(4);

    await service.removeMember(trip.id, dave.id);
    expect((await service.getTrip(trip.id))?.members).toHaveLength(3);
  });

  it('adds an expense whose splits sum to the total', async () => {
    const trip = await createSampleTrip();
    const [alice, bob, carol] = trip.members;
    const expense = await service.addExpense({
      tripId: trip.id,
      description: 'Team dinner',
      amountCents: 10000,
      paidBy: alice.id,
      category: 'food',
      date: '2026-08-14',
      splitMethod: 'equal',
      splits: [
        { memberId: alice.id, amountCents: 3334 },
        { memberId: bob.id, amountCents: 3333 },
        { memberId: carol.id, amountCents: 3333 },
      ],
    });
    expect((await service.listExpenses(trip.id))[0].id).toBe(expense.id);
  });

  it('rejects expenses whose splits do not sum to the total', async () => {
    const trip = await createSampleTrip();
    const [alice, bob] = trip.members;
    await expect(
      service.addExpense({
        tripId: trip.id,
        description: 'Hotel',
        amountCents: 10000,
        paidBy: alice.id,
        category: 'lodging',
        date: '2026-08-14',
        splitMethod: 'custom',
        splits: [
          { memberId: alice.id, amountCents: 5000 },
          { memberId: bob.id, amountCents: 4000 },
        ],
      }),
    ).rejects.toThrow('must sum');
  });

  it('rejects non-positive and non-integer amounts', async () => {
    const trip = await createSampleTrip();
    const base = {
      tripId: trip.id,
      description: 'Bad',
      paidBy: trip.members[0].id,
      category: 'other' as const,
      date: '2026-08-14',
      splitMethod: 'equal' as const,
      splits: [],
    };
    await expect(service.addExpense({ ...base, amountCents: 0 })).rejects.toThrow('positive');
    await expect(service.addExpense({ ...base, amountCents: 10.5 })).rejects.toThrow('positive');
  });

  it('blocks removing a member who is part of expenses', async () => {
    const trip = await createSampleTrip();
    const [alice, bob] = trip.members;
    await service.addExpense({
      tripId: trip.id,
      description: 'Gas',
      amountCents: 4000,
      paidBy: alice.id,
      category: 'transport',
      date: '2026-08-14',
      splitMethod: 'equal',
      splits: [
        { memberId: alice.id, amountCents: 2000 },
        { memberId: bob.id, amountCents: 2000 },
      ],
    });
    await expect(service.removeMember(trip.id, bob.id)).rejects.toThrow('part of expenses');
  });

  it('deleting a trip deletes its expenses', async () => {
    const trip = await createSampleTrip();
    const [alice] = trip.members;
    await service.addExpense({
      tripId: trip.id,
      description: 'Snacks',
      amountCents: 500,
      paidBy: alice.id,
      category: 'food',
      date: '2026-08-14',
      splitMethod: 'equal',
      splits: [{ memberId: alice.id, amountCents: 500 }],
    });
    await service.deleteTrip(trip.id);
    expect(await service.listTrips()).toEqual([]);
    expect(await service.listExpenses(trip.id)).toEqual([]);
  });

  it('recovers from corrupted storage', async () => {
    storage.setItem('tripsplit:v1', '{not json');
    expect(await service.listTrips()).toEqual([]);
  });

  it('records, lists and deletes settlements', async () => {
    const trip = await createSampleTrip();
    const [alice, bob] = trip.members;
    const s = await service.recordSettlement({
      tripId: trip.id,
      fromMemberId: bob.id,
      toMemberId: alice.id,
      amountCents: 1500,
    });
    expect((await service.listSettlements(trip.id)).map((x) => x.id)).toEqual([s.id]);
    await service.deleteSettlement(trip.id, s.id);
    expect(await service.listSettlements(trip.id)).toEqual([]);
  });

  it('rejects invalid settlements', async () => {
    const trip = await createSampleTrip();
    const [alice, bob] = trip.members;
    await expect(
      service.recordSettlement({
        tripId: trip.id,
        fromMemberId: alice.id,
        toMemberId: alice.id,
        amountCents: 100,
      }),
    ).rejects.toThrow('cannot pay themselves');
    await expect(
      service.recordSettlement({
        tripId: trip.id,
        fromMemberId: bob.id,
        toMemberId: 'not-a-member',
        amountCents: 100,
      }),
    ).rejects.toThrow('belong to this trip');
    await expect(
      service.recordSettlement({
        tripId: trip.id,
        fromMemberId: bob.id,
        toMemberId: alice.id,
        amountCents: 0,
      }),
    ).rejects.toThrow('positive');
  });

  it('blocks removing a member who is part of recorded payments', async () => {
    const trip = await createSampleTrip();
    const [alice, bob] = trip.members;
    await service.recordSettlement({
      tripId: trip.id,
      fromMemberId: bob.id,
      toMemberId: alice.id,
      amountCents: 500,
    });
    await expect(service.removeMember(trip.id, bob.id)).rejects.toThrow('recorded payments');
  });

  it('deleting a trip deletes its settlements', async () => {
    const trip = await createSampleTrip();
    const [alice, bob] = trip.members;
    await service.recordSettlement({
      tripId: trip.id,
      fromMemberId: bob.id,
      toMemberId: alice.id,
      amountCents: 500,
    });
    await service.deleteTrip(trip.id);
    expect(await service.listSettlements(trip.id)).toEqual([]);
  });

  it('marks a trip completed and reopens it via the closed patch', async () => {
    const trip = await createSampleTrip();
    const closedTrip = await service.updateTrip(trip.id, { closed: true });
    expect(closedTrip.closedAt).toBeTruthy();
    const reopened = await service.updateTrip(trip.id, { closed: false });
    expect(reopened.closedAt).toBeUndefined();
  });
});
