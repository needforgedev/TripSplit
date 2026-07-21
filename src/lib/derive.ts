import { computeBalances, computeSettlements } from '../domain/balances';
import { formatCents } from '../domain/money';
import type { Expense, Settlement, SettlementRecord, Trip } from '../domain/types';
import { CATEGORIES, type CategoryMeta } from '../ui/categories';

/** A trip plus its expenses and recorded payments — the unit most pages work with. */
export interface TripBundle {
  trip: Trip;
  expenses: Expense[];
  settlements: SettlementRecord[];
}

export const tripTotal = (expenses: Expense[]): number =>
  expenses.reduce((sum, e) => sum + e.amountCents, 0);

export type TripStatus = 'upcoming' | 'active' | 'past' | 'unscheduled';

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function tripStatus(trip: Trip, today = todayIso()): TripStatus {
  // Manual "mark completed" always wins over the date-based status.
  if (trip.closedAt) return 'past';
  if (!trip.startDate) return 'unscheduled';
  const end = trip.endDate ?? trip.startDate;
  if (today < trip.startDate) return 'upcoming';
  if (today > end) return 'past';
  return 'active';
}

export function daysUntil(dateIso: string, today = todayIso()): number {
  return Math.ceil((Date.parse(dateIso) - Date.parse(today)) / 86_400_000);
}

export function monthLabel(monthKey: string): string {
  return new Date(`${monthKey}-15T00:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });
}

export function monthlyTotals(expenses: Expense[]): { month: string; cents: number }[] {
  const map = new Map<string, number>();
  for (const e of expenses) {
    const key = e.date.slice(0, 7);
    map.set(key, (map.get(key) ?? 0) + e.amountCents);
  }
  return [...map.entries()]
    .map(([month, cents]) => ({ month, cents }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export interface CategorySlice {
  cat: CategoryMeta;
  cents: number;
}

export function categoryTotals(expenses: Expense[]): CategorySlice[] {
  return CATEGORIES.map((cat) => ({
    cat,
    cents: tripTotal(expenses.filter((e) => e.category === cat.id)),
  }))
    .filter((c) => c.cents > 0)
    .sort((a, b) => b.cents - a.cents);
}

/** Category segments in the fixed CATEGORIES order (stable stacking order for charts). */
export function categorySegments(expenses: Expense[]): CategorySlice[] {
  return CATEGORIES.map((cat) => ({
    cat,
    cents: tripTotal(expenses.filter((e) => e.category === cat.id)),
  })).filter((c) => c.cents > 0);
}

export interface OpenSettlement {
  trip: Trip;
  settlement: Settlement;
}

export function openSettlements(bundles: TripBundle[]): OpenSettlement[] {
  return bundles.flatMap(({ trip, expenses, settlements }) =>
    computeSettlements(computeBalances(trip.members, expenses, settlements)).map((settlement) => ({
      trip,
      settlement,
    })),
  );
}

/** Total money currently in motion: the sum of positive nets across all trips. */
export function outstandingTotal(bundles: TripBundle[]): number {
  return bundles.reduce(
    (sum, { trip, expenses, settlements }) =>
      sum +
      computeBalances(trip.members, expenses, settlements)
        .filter((b) => b.netCents > 0)
        .reduce((s, b) => s + b.netCents, 0),
    0,
  );
}

export interface ActivityEvent {
  id: string;
  kind: 'expense' | 'trip';
  date: string;
  title: string;
  subtitle: string;
  amountCents?: number;
  currency: string;
  tripId: string;
}

export function activityFeed(bundles: TripBundle[], limit = 8): ActivityEvent[] {
  const events: ActivityEvent[] = [];
  for (const { trip, expenses } of bundles) {
    events.push({
      id: `trip-${trip.id}`,
      kind: 'trip',
      date: trip.createdAt.slice(0, 10),
      title: 'Trip created',
      subtitle: trip.name,
      currency: trip.currency,
      tripId: trip.id,
    });
    for (const e of expenses) {
      const payer = trip.members.find((m) => m.id === e.paidBy)?.name ?? 'Unknown';
      events.push({
        id: e.id,
        kind: 'expense',
        date: e.date,
        title: e.description,
        subtitle: `${trip.name} · paid by ${payer}`,
        amountCents: e.amountCents,
        currency: trip.currency,
        tripId: trip.id,
      });
    }
  }
  return events.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}

export interface Insight {
  id: string;
  tone: 'info' | 'good' | 'warn';
  title: string;
  body: string;
  to?: string;
}

/**
 * Rule-based insights computed purely from this session's data —
 * nothing here is fabricated or estimated from external sources.
 */
export function buildInsights(bundles: TripBundle[]): Insight[] {
  const insights: Insight[] = [];
  const all = bundles.flatMap((b) => b.expenses);
  const total = tripTotal(all);
  const currency = bundles[0]?.trip.currency ?? 'USD';
  if (total === 0) return insights;

  const cats = categoryTotals(all);
  if (cats.length > 0) {
    const top = cats[0];
    insights.push({
      id: 'top-category',
      tone: 'info',
      title: `${top.cat.emoji} ${top.cat.label} is your biggest cost`,
      body: `${Math.round((top.cents / total) * 100)}% of season spend (${formatCents(top.cents, currency)}).`,
      to: '/season',
    });
  }

  const open = openSettlements(bundles);
  if (open.length > 0) {
    insights.push({
      id: 'open-settlements',
      tone: 'warn',
      title: `${open.length} unpaid ${open.length === 1 ? 'balance remains' : 'balances remain'}`,
      body: `${formatCents(outstandingTotal(bundles), currency)} in motion — settle up to zero everyone out.`,
      to: '/payments',
    });
  } else if (bundles.length > 0) {
    insights.push({
      id: 'all-settled',
      tone: 'good',
      title: 'Everything is settled',
      body: 'No outstanding balances across any trip. Nice.',
    });
  }

  const withSpend = bundles.filter((b) => b.expenses.length > 0);
  if (withSpend.length >= 2) {
    const priciest = [...withSpend].sort((a, b) => tripTotal(b.expenses) - tripTotal(a.expenses))[0];
    const cents = tripTotal(priciest.expenses);
    insights.push({
      id: 'priciest-trip',
      tone: 'info',
      title: `“${priciest.trip.name}” is your most expensive trip`,
      body: `${formatCents(cents, currency)} — ${Math.round((cents / total) * 100)}% of the season.`,
      to: `/trips/${priciest.trip.id}`,
    });
  }

  const overBudget = bundles.find(
    (b) => b.trip.budgetCents && tripTotal(b.expenses) > b.trip.budgetCents,
  );
  if (overBudget) {
    const over = tripTotal(overBudget.expenses) - overBudget.trip.budgetCents!;
    insights.push({
      id: 'over-budget',
      tone: 'warn',
      title: `“${overBudget.trip.name}” is over budget`,
      body: `${formatCents(over, currency)} above the ${formatCents(overBudget.trip.budgetCents!, currency)} you planned.`,
      to: `/trips/${overBudget.trip.id}`,
    });
  }

  const months = monthlyTotals(all);
  if (months.length >= 2) {
    const prev = months[months.length - 2];
    const last = months[months.length - 1];
    if (prev.cents > 0) {
      const delta = Math.round(((last.cents - prev.cents) / prev.cents) * 100);
      if (Math.abs(delta) >= 5) {
        insights.push({
          id: 'monthly-trend',
          tone: delta > 0 ? 'warn' : 'good',
          title: `Spending ${delta > 0 ? 'rose' : 'fell'} ${Math.abs(delta)}% in ${monthLabel(last.month)}`,
          body: `${formatCents(prev.cents, currency)} in ${monthLabel(prev.month)} → ${formatCents(last.cents, currency)} in ${monthLabel(last.month)}.`,
          to: '/season',
        });
      }
    }
  }

  if (withSpend.length >= 1) {
    const avg = Math.round(total / withSpend.length);
    insights.push({
      id: 'projection',
      tone: 'info',
      title: 'Planning the next tournament?',
      body: `At your current average of ${formatCents(avg, currency)} per trip, each additional trip adds about that much to the season.`,
    });
  }

  return insights.slice(0, 5);
}
