import type { Split } from './types';

/**
 * Split an amount equally. Remainder cents are distributed one per member,
 * in member order, so results are deterministic and sum exactly to the total.
 */
export function computeEqualSplits(amountCents: number, memberIds: string[]): Split[] {
  assertPositiveAmount(amountCents);
  if (memberIds.length === 0) throw new Error('At least one member is required');
  const base = Math.floor(amountCents / memberIds.length);
  const remainder = amountCents - base * memberIds.length;
  return memberIds.map((memberId, i) => ({
    memberId,
    amountCents: base + (i < remainder ? 1 : 0),
  }));
}

export interface PercentageEntry {
  memberId: string;
  /** 0–100, up to 2 decimals. All entries must sum to 100. */
  percent: number;
}

/**
 * Split an amount by percentages using the largest-remainder method, so the
 * result always sums exactly to the total.
 */
export function computePercentageSplits(amountCents: number, entries: PercentageEntry[]): Split[] {
  assertPositiveAmount(amountCents);
  if (entries.length === 0) throw new Error('At least one member is required');
  if (entries.some((e) => e.percent < 0)) throw new Error('Percentages cannot be negative');
  const totalPercent = entries.reduce((sum, e) => sum + e.percent, 0);
  if (Math.abs(totalPercent - 100) > 0.001) {
    throw new Error(`Percentages must sum to 100 (got ${totalPercent})`);
  }

  const raw = entries.map((e) => (amountCents * e.percent) / 100);
  const floored = raw.map(Math.floor);
  let leftover = amountCents - floored.reduce((sum, v) => sum + v, 0);

  // Hand out leftover cents to the largest fractional remainders first
  // (ties broken by entry order, so the result is deterministic).
  const order = raw
    .map((value, index) => ({ index, frac: value - Math.floor(value) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);
  const result = [...floored];
  for (const { index } of order) {
    if (leftover === 0) break;
    result[index] += 1;
    leftover -= 1;
  }

  return entries.map((e, i) => ({ memberId: e.memberId, amountCents: result[i] }));
}

function assertPositiveAmount(amountCents: number): void {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new Error('Amount must be a positive integer of cents');
  }
}
