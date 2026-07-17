import { describe, expect, it } from 'vitest';
import { computeEqualSplits, computePercentageSplits } from './split';

const sum = (splits: { amountCents: number }[]) => splits.reduce((s, x) => s + x.amountCents, 0);

describe('computeEqualSplits', () => {
  it('splits evenly when divisible', () => {
    expect(computeEqualSplits(9000, ['a', 'b', 'c'])).toEqual([
      { memberId: 'a', amountCents: 3000 },
      { memberId: 'b', amountCents: 3000 },
      { memberId: 'c', amountCents: 3000 },
    ]);
  });

  it('distributes remainder cents deterministically ($10 ÷ 3)', () => {
    const splits = computeEqualSplits(1000, ['a', 'b', 'c']);
    expect(splits.map((s) => s.amountCents)).toEqual([334, 333, 333]);
    expect(sum(splits)).toBe(1000);
  });

  it('always sums exactly to the total', () => {
    for (const amount of [1, 7, 99, 101, 12345]) {
      for (const n of [1, 2, 3, 4, 7]) {
        const ids = Array.from({ length: n }, (_, i) => `m${i}`);
        expect(sum(computeEqualSplits(amount, ids))).toBe(amount);
      }
    }
  });

  it('rejects empty members and invalid amounts', () => {
    expect(() => computeEqualSplits(1000, [])).toThrow('At least one member');
    expect(() => computeEqualSplits(0, ['a'])).toThrow('positive integer');
    expect(() => computeEqualSplits(10.5, ['a'])).toThrow('positive integer');
  });
});

describe('computePercentageSplits', () => {
  it('splits by whole percentages', () => {
    const splits = computePercentageSplits(21000, [
      { memberId: 'a', percent: 50 },
      { memberId: 'b', percent: 25 },
      { memberId: 'c', percent: 25 },
    ]);
    expect(splits.map((s) => s.amountCents)).toEqual([10500, 5250, 5250]);
  });

  it('handles fractional percentages with largest-remainder rounding', () => {
    const splits = computePercentageSplits(10000, [
      { memberId: 'a', percent: 33.33 },
      { memberId: 'b', percent: 33.33 },
      { memberId: 'c', percent: 33.34 },
    ]);
    expect(sum(splits)).toBe(10000);
    expect(splits.map((s) => s.amountCents)).toEqual([3333, 3333, 3334]);
  });

  it('sums exactly to the total on awkward amounts', () => {
    const splits = computePercentageSplits(101, [
      { memberId: 'a', percent: 33.33 },
      { memberId: 'b', percent: 33.33 },
      { memberId: 'c', percent: 33.34 },
    ]);
    expect(sum(splits)).toBe(101);
  });

  it('supports zero-percent members', () => {
    const splits = computePercentageSplits(5000, [
      { memberId: 'a', percent: 100 },
      { memberId: 'b', percent: 0 },
    ]);
    expect(splits).toEqual([
      { memberId: 'a', amountCents: 5000 },
      { memberId: 'b', amountCents: 0 },
    ]);
  });

  it('rejects percentages that do not sum to 100', () => {
    expect(() =>
      computePercentageSplits(1000, [
        { memberId: 'a', percent: 60 },
        { memberId: 'b', percent: 30 },
      ]),
    ).toThrow('must sum to 100');
  });

  it('rejects negative percentages', () => {
    expect(() =>
      computePercentageSplits(1000, [
        { memberId: 'a', percent: 150 },
        { memberId: 'b', percent: -50 },
      ]),
    ).toThrow('negative');
  });
});
