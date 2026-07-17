import { Link } from 'react-router-dom';
import { CalendarRange, Download, Lightbulb } from 'lucide-react';
import { useBundles } from '../lib/queries';
import {
  buildInsights,
  categorySegments,
  categoryTotals,
  monthLabel,
  outstandingTotal,
  tripStatus,
  tripTotal,
} from '../lib/derive';
import { formatCents } from '../domain/money';
import { exportSeasonCsv } from '../lib/csv';
import { EmptyState, SectionCard, StatCard, StatusPill } from '../components/ui';
import type { ExpenseCategory } from '../domain/types';

/**
 * Categorical chart palette — the validated reference palette (dataviz skill),
 * assigned to categories in fixed order, never cycled.
 */
const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  lodging: '#2a78d6',
  food: '#008300',
  transport: '#e87ba4',
  activities: '#eda100',
  equipment: '#1baf7a',
  fees: '#eb6834',
  other: '#4a3aa7',
};

export default function SeasonPage() {
  const { data: bundles, isLoading } = useBundles();

  if (isLoading) return <div className="skeleton h-96" />;

  if (!bundles || bundles.length === 0) {
    return (
      <EmptyState
        icon={CalendarRange}
        title="Nothing to add up yet"
        body="Once you have trips with expenses, this is where you see what the season actually costs — every trip, one number."
        action={{ to: '/trips/new', label: 'Create a trip' }}
        secondary={{ to: '/templates', label: 'Browse templates' }}
      />
    );
  }

  const currency = bundles[0].trip.currency;
  const allExpenses = bundles.flatMap((b) => b.expenses);
  const total = tripTotal(allExpenses);
  const withSpend = bundles.filter((b) => b.expenses.length > 0);
  const avgPerTrip = withSpend.length ? Math.round(total / withSpend.length) : 0;
  const avgPerFamily = withSpend.length
    ? Math.round(
        withSpend.reduce((s, b) => s + tripTotal(b.expenses) / b.trip.members.length, 0) /
          withSpend.length,
      )
    : 0;
  const sortedBySpend = [...withSpend].sort(
    (a, b) => tripTotal(b.expenses) - tripTotal(a.expenses),
  );
  const priciest = sortedBySpend[0];
  const cheapest = sortedBySpend[sortedBySpend.length - 1];
  const outstanding = outstandingTotal(bundles);

  // Monthly stacked data
  const monthKeys = [...new Set(allExpenses.map((e) => e.date.slice(0, 7)))].sort();
  const byMonth = monthKeys.map((month) => {
    const monthExpenses = allExpenses.filter((e) => e.date.slice(0, 7) === month);
    return { month, total: tripTotal(monthExpenses), segments: categorySegments(monthExpenses) };
  });
  const maxMonth = Math.max(...byMonth.map((m) => m.total), 1);

  const cats = categoryTotals(allExpenses);
  const usedCategories = cats.map((c) => c.cat);

  const timeline = [...bundles].sort((a, b) =>
    (a.trip.startDate ?? a.trip.createdAt).localeCompare(b.trip.startDate ?? b.trip.createdAt),
  );
  const maxTrip = Math.max(...bundles.map((b) => tripTotal(b.expenses)), 1);

  const insights = buildInsights(bundles);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Season overview</h1>
          <p className="mt-0.5 text-sm text-stone-500">
            Every trip, one number — what this season actually costs.
          </p>
        </div>
        {allExpenses.length > 0 && (
          <button type="button" onClick={() => exportSeasonCsv(bundles)} className="btn-secondary">
            <Download className="size-4" aria-hidden /> Export season CSV
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total season spend" cents={total} currency={currency} />
        <StatCard label="Avg per trip" cents={avgPerTrip} currency={currency} />
        <StatCard label="Avg per family, per trip" cents={avgPerFamily} currency={currency} />
        <StatCard
          label="Most expensive"
          cents={priciest ? tripTotal(priciest.expenses) : 0}
          currency={currency}
          sub={priciest?.trip.name ?? '—'}
        />
        <StatCard
          label="Least expensive"
          cents={cheapest ? tripTotal(cheapest.expenses) : 0}
          currency={currency}
          sub={cheapest?.trip.name ?? '—'}
        />
        <StatCard
          label="Outstanding"
          cents={outstanding}
          currency={currency}
          sub={outstanding === 0 ? 'all settled' : 'across all trips'}
        />
      </div>

      {byMonth.length > 0 && (
        <SectionCard title="Monthly trend">
          <Legend categories={usedCategories.map((c) => c.id)} />
          <div className="mt-4 space-y-4">
            {byMonth.map((m) => (
              <div key={m.month}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-stone-700">{monthLabel(m.month)}</span>
                  <span className="text-stone-600 tabular-nums">
                    {formatCents(m.total, currency)}
                  </span>
                </div>
                <StackedBar
                  segments={m.segments}
                  scaleTotal={maxMonth}
                  currency={currency}
                  className="mt-1.5"
                />
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Where the money goes">
          {cats.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-400">No expenses yet.</p>
          ) : (
            <ul className="space-y-3.5">
              {cats.map(({ cat, cents }) => (
                <li key={cat.id}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 text-stone-700">
                      <span
                        className="size-2.5 rounded-sm"
                        style={{ background: CATEGORY_COLORS[cat.id] }}
                        aria-hidden
                      />
                      <span aria-hidden>{cat.emoji}</span> {cat.label}
                    </span>
                    <span className="text-stone-600 tabular-nums">
                      {formatCents(cents, currency)}
                      <span className="ml-1.5 text-xs text-stone-400">
                        {Math.round((cents / total) * 100)}%
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(2, (cents / cats[0].cents) * 100)}%`,
                        background: CATEGORY_COLORS[cat.id],
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Season insights" action={<Lightbulb className="size-4 text-amber-500" aria-hidden />}>
          {insights.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-400">
              Add expenses to unlock insights.
            </p>
          ) : (
            <ul className="space-y-3">
              {insights.map((i) => (
                <li key={i.id} className="rounded-xl bg-stone-50 p-3">
                  <p className="text-sm font-medium">{i.title}</p>
                  <p className="mt-0.5 text-xs text-stone-500">{i.body}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Trip timeline">
        <ol className="relative space-y-6 border-l border-stone-200 pl-6">
          {timeline.map(({ trip, expenses }) => {
            const t = tripTotal(expenses);
            return (
              <li key={trip.id} className="relative">
                <span
                  className="absolute top-1.5 -left-[30px] size-2.5 rounded-full bg-blue-600 ring-4 ring-white"
                  aria-hidden
                />
                <Link to={`/trips/${trip.id}`} className="group block">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium group-hover:text-blue-700">{trip.name}</span>
                    <span className="font-semibold tabular-nums">{formatCents(t, currency)}</span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-stone-500">
                    {trip.startDate ?? 'No dates'} · {trip.members.length} members ·{' '}
                    {expenses.length} expenses <StatusPill status={tripStatus(trip)} />
                  </p>
                  <StackedBar
                    segments={categorySegments(expenses)}
                    scaleTotal={maxTrip}
                    currency={currency}
                    className="mt-2"
                  />
                </Link>
              </li>
            );
          })}
        </ol>
      </SectionCard>
    </div>
  );
}

/** Horizontal stacked bar: segments in fixed category order, 2px gaps, direct tooltips. */
function StackedBar({
  segments,
  scaleTotal,
  currency,
  className = '',
}: {
  segments: { cat: { id: ExpenseCategory; label: string }; cents: number }[];
  scaleTotal: number;
  currency: string;
  className?: string;
}) {
  const total = segments.reduce((s, x) => s + x.cents, 0);
  if (total === 0) {
    return <div className={`h-2.5 rounded-full bg-stone-100 ${className}`} />;
  }
  return (
    <div
      className={`flex h-2.5 gap-[2px] overflow-hidden rounded-full ${className}`}
      style={{ width: `${Math.max(3, (total / scaleTotal) * 100)}%` }}
      role="img"
      aria-label={segments.map((s) => `${s.cat.label} ${formatCents(s.cents, currency)}`).join(', ')}
    >
      {segments.map((s) => (
        <span
          key={s.cat.id}
          title={`${s.cat.label}: ${formatCents(s.cents, currency)}`}
          className="h-full first:rounded-l-full last:rounded-r-full"
          style={{
            width: `${(s.cents / total) * 100}%`,
            background: CATEGORY_COLORS[s.cat.id],
          }}
        />
      ))}
    </div>
  );
}

function Legend({ categories }: { categories: ExpenseCategory[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
      {categories.map((id) => (
        <span key={id} className="flex items-center gap-1.5 text-xs text-stone-600">
          <span
            className="size-2.5 rounded-sm"
            style={{ background: CATEGORY_COLORS[id] }}
            aria-hidden
          />
          {id.charAt(0).toUpperCase() + id.slice(1)}
        </span>
      ))}
    </div>
  );
}
