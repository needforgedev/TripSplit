import type { Expense, Member, Settlement } from './types';

export interface MemberBalance {
  memberId: string;
  /** Total this member paid out of pocket. */
  paidCents: number;
  /** Total of this member's shares across all expenses. */
  owedCents: number;
  /** paid − owed. Positive: others owe them. Negative: they owe others. */
  netCents: number;
}

/**
 * paidCents/owedCents reflect expenses only; recorded payments (money members
 * actually handed each other) adjust netCents — payer up, recipient down —
 * so settled-up members net to zero and partial payments shrink what's left.
 */
export function computeBalances(
  members: Member[],
  expenses: Expense[],
  payments: Settlement[] = [],
): MemberBalance[] {
  const byId = new Map<string, MemberBalance>(
    members.map((m) => [m.id, { memberId: m.id, paidCents: 0, owedCents: 0, netCents: 0 }]),
  );
  for (const expense of expenses) {
    const payer = byId.get(expense.paidBy);
    if (payer) payer.paidCents += expense.amountCents;
    for (const split of expense.splits) {
      const member = byId.get(split.memberId);
      if (member) member.owedCents += split.amountCents;
    }
  }
  for (const balance of byId.values()) {
    balance.netCents = balance.paidCents - balance.owedCents;
  }
  for (const payment of payments) {
    const from = byId.get(payment.fromMemberId);
    const to = byId.get(payment.toMemberId);
    if (from) from.netCents += payment.amountCents;
    if (to) to.netCents -= payment.amountCents;
  }
  return members.map((m) => byId.get(m.id)!);
}

/**
 * Suggest a near-minimal set of payments that zeroes out all balances:
 * repeatedly match the largest debtor with the largest creditor.
 * Deterministic — ties are broken by memberId.
 */
export function computeSettlements(balances: MemberBalance[]): Settlement[] {
  const creditors = balances
    .filter((b) => b.netCents > 0)
    .map((b) => ({ memberId: b.memberId, remaining: b.netCents }));
  const debtors = balances
    .filter((b) => b.netCents < 0)
    .map((b) => ({ memberId: b.memberId, remaining: -b.netCents }));

  const settlements: Settlement[] = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.remaining - a.remaining || a.memberId.localeCompare(b.memberId));
    debtors.sort((a, b) => b.remaining - a.remaining || a.memberId.localeCompare(b.memberId));
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.remaining, debtor.remaining);
    settlements.push({ fromMemberId: debtor.memberId, toMemberId: creditor.memberId, amountCents: amount });
    creditor.remaining -= amount;
    debtor.remaining -= amount;
    if (creditor.remaining === 0) creditors.shift();
    if (debtor.remaining === 0) debtors.splice(debtors.indexOf(debtor), 1);
  }
  return settlements;
}
