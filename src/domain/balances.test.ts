import { describe, expect, it } from 'vitest';
import { computeBalances, computeSettlements } from './balances';
import type { Expense, Member } from './types';

const members: Member[] = [
  { id: 'alice', name: 'Alice' },
  { id: 'bob', name: 'Bob' },
  { id: 'carol', name: 'Carol' },
];

function expense(paidBy: string, amountCents: number, splits: [string, number][]): Expense {
  return {
    id: crypto.randomUUID(),
    tripId: 'trip1',
    description: 'test',
    amountCents,
    paidBy,
    category: 'other',
    date: '2026-08-14',
    splitMethod: 'custom',
    splits: splits.map(([memberId, cents]) => ({ memberId, amountCents: cents })),
  };
}

describe('computeBalances', () => {
  it('computes paid, owed and net for a single expense', () => {
    const balances = computeBalances(members, [
      expense('alice', 9000, [
        ['alice', 3000],
        ['bob', 3000],
        ['carol', 3000],
      ]),
    ]);
    expect(balances).toEqual([
      { memberId: 'alice', paidCents: 9000, owedCents: 3000, netCents: 6000 },
      { memberId: 'bob', paidCents: 0, owedCents: 3000, netCents: -3000 },
      { memberId: 'carol', paidCents: 0, owedCents: 3000, netCents: -3000 },
    ]);
  });

  it('nets multiple expenses and always sums to zero', () => {
    const balances = computeBalances(members, [
      expense('alice', 9000, [
        ['alice', 3000],
        ['bob', 3000],
        ['carol', 3000],
      ]),
      expense('bob', 3000, [
        ['alice', 1500],
        ['bob', 1500],
      ]),
    ]);
    expect(balances.reduce((sum, b) => sum + b.netCents, 0)).toBe(0);
    expect(balances.find((b) => b.memberId === 'alice')?.netCents).toBe(4500);
    expect(balances.find((b) => b.memberId === 'bob')?.netCents).toBe(-1500);
  });

  it('returns zeroed balances with no expenses', () => {
    for (const balance of computeBalances(members, [])) {
      expect(balance.netCents).toBe(0);
    }
  });
});

describe('computeSettlements', () => {
  it('settles a simple one-payer trip', () => {
    const balances = computeBalances(members, [
      expense('alice', 9000, [
        ['alice', 3000],
        ['bob', 3000],
        ['carol', 3000],
      ]),
    ]);
    expect(computeSettlements(balances)).toEqual([
      { fromMemberId: 'bob', toMemberId: 'alice', amountCents: 3000 },
      { fromMemberId: 'carol', toMemberId: 'alice', amountCents: 3000 },
    ]);
  });

  it('produces a minimal chain for one creditor, two debtors', () => {
    const settlements = computeSettlements([
      { memberId: 'alice', paidCents: 0, owedCents: 0, netCents: 5000 },
      { memberId: 'bob', paidCents: 0, owedCents: 0, netCents: -2000 },
      { memberId: 'carol', paidCents: 0, owedCents: 0, netCents: -3000 },
    ]);
    expect(settlements).toEqual([
      { fromMemberId: 'carol', toMemberId: 'alice', amountCents: 3000 },
      { fromMemberId: 'bob', toMemberId: 'alice', amountCents: 2000 },
    ]);
  });

  it('returns nothing when everyone is settled', () => {
    expect(
      computeSettlements([
        { memberId: 'alice', paidCents: 100, owedCents: 100, netCents: 0 },
        { memberId: 'bob', paidCents: 100, owedCents: 100, netCents: 0 },
      ]),
    ).toEqual([]);
  });

  it('a recorded payment zeroes out the payer and reduces the creditor', () => {
    const balances = computeBalances(
      members,
      [
        expense('alice', 9000, [
          ['alice', 3000],
          ['bob', 3000],
          ['carol', 3000],
        ]),
      ],
      [{ fromMemberId: 'bob', toMemberId: 'alice', amountCents: 3000 }],
    );
    expect(balances.find((b) => b.memberId === 'bob')?.netCents).toBe(0);
    expect(balances.find((b) => b.memberId === 'alice')?.netCents).toBe(3000);
    // Only carol's payment remains suggested.
    expect(computeSettlements(balances)).toEqual([
      { fromMemberId: 'carol', toMemberId: 'alice', amountCents: 3000 },
    ]);
  });

  it('a partial payment shrinks the remaining suggestion', () => {
    const balances = computeBalances(
      members,
      [
        expense('alice', 6000, [
          ['alice', 3000],
          ['bob', 3000],
        ]),
      ],
      [{ fromMemberId: 'bob', toMemberId: 'alice', amountCents: 1000 }],
    );
    expect(computeSettlements(balances)).toEqual([
      { fromMemberId: 'bob', toMemberId: 'alice', amountCents: 2000 },
    ]);
  });

  it('settlement totals exactly cancel all balances', () => {
    const balances = computeBalances(members, [
      expense('alice', 10001, [
        ['alice', 3334],
        ['bob', 3334],
        ['carol', 3333],
      ]),
      expense('bob', 4999, [
        ['alice', 2500],
        ['carol', 2499],
      ]),
    ]);
    const settlements = computeSettlements(balances);
    const delta = new Map(balances.map((b) => [b.memberId, b.netCents]));
    for (const s of settlements) {
      delta.set(s.fromMemberId, delta.get(s.fromMemberId)! + s.amountCents);
      delta.set(s.toMemberId, delta.get(s.toMemberId)! - s.amountCents);
    }
    for (const remaining of delta.values()) expect(remaining).toBe(0);
  });
});
