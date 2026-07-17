import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Lightbulb,
  Plane,
  ReceiptText,
  Rocket,
  Wallet,
} from 'lucide-react';
import { useBundles } from '../lib/queries';
import {
  activityFeed,
  buildInsights,
  categoryTotals,
  daysUntil,
  monthLabel,
  monthlyTotals,
  outstandingTotal,
  tripStatus,
  tripTotal,
} from '../lib/derive';
import { formatCents } from '../domain/money';
import { EmptyState, SectionCard, StatCard, StatusPill } from '../components/ui';
import { usePrefs } from '../lib/prefs';

export default function DashboardPage() {
  const { data: bundles, isLoading } = useBundles();
  const prefs = usePrefs();

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-28" />
        ))}
      </div>
    );
  }

  if (!bundles || bundles.length === 0) {
    return (
      <EmptyState
        icon={Rocket}
        title="Start tracking your season"
        body="Create your first trip to see spend, balances and season totals come to life — everything stays in this browser session."
        action={{ to: '/trips/new', label: 'Create a trip' }}
        secondary={{ to: '/templates', label: 'Browse templates' }}
      />
    );
  }

  const allExpenses = bundles.flatMap((b) => b.expenses);
  const currency = bundles[0].trip.currency;
  const total = tripTotal(allExpenses);
  const withSpend = bundles.filter((b) => b.expenses.length > 0);
  const avgPerTrip = withSpend.length ? Math.round(total / withSpend.length) : 0;
  const upcoming = bundles
    .filter((b) => tripStatus(b.trip) === 'upcoming')
    .sort((a, b) => (a.trip.startDate ?? '').localeCompare(b.trip.startDate ?? ''));
  const outstanding = outstandingTotal(bundles);
  const months = monthlyTotals(allExpenses);
  const maxMonth = Math.max(...months.map((m) => m.cents), 1);
  const cats = categoryTotals(allExpenses);
  const maxCat = Math.max(...cats.map((c) => c.cents), 1);
  const insights = buildInsights(bundles);
  const feed = activityFeed(bundles, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {prefs.workspaceName || 'Dashboard'}
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">Your season at a glance.</p>
        </div>
        <Link to="/trips/new" className="btn-primary">
          New trip
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total season spend" cents={total} currency={currency} icon={Wallet} />
        <StatCard
          label="Trips"
          value={String(bundles.length)}
          sub={upcoming.length ? `${upcoming.length} upcoming` : 'none upcoming'}
          icon={Plane}
        />
        <StatCard
          label="Outstanding balances"
          cents={outstanding}
          currency={currency}
          sub={outstanding === 0 ? 'all settled' : 'waiting to be settled'}
          icon={ReceiptText}
        />
        <StatCard label="Avg per trip" cents={avgPerTrip} currency={currency} icon={CalendarDays} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Monthly spend">
          {months.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-400">No expenses yet.</p>
          ) : (
            <div className="flex h-44 items-end gap-3">
              {months.map((m) => (
                <div key={m.month} className="flex h-full flex-1 flex-col justify-end text-center">
                  <p className="mb-1 text-[11px] font-medium text-stone-500 tabular-nums">
                    {formatCents(m.cents, currency)}
                  </p>
                  <div
                    title={`${monthLabel(m.month)}: ${formatCents(m.cents, currency)}`}
                    className="mx-auto w-full max-w-14 rounded-t-md bg-blue-600 transition-[height] duration-500"
                    style={{ height: `${Math.max(4, (m.cents / maxMonth) * 100)}%` }}
                  />
                  <p className="mt-2 text-xs text-stone-500">{monthLabel(m.month)}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Expense categories"
          action={
            <Link to="/season" className="text-sm font-medium text-blue-700 hover:underline">
              Season view
            </Link>
          }
        >
          {cats.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-400">No expenses yet.</p>
          ) : (
            <ul className="space-y-3.5">
              {cats.slice(0, 5).map(({ cat, cents }) => (
                <li key={cat.id}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="text-stone-700">
                      <span aria-hidden>{cat.emoji}</span> {cat.label}
                    </span>
                    <span className="text-stone-600 tabular-nums">
                      {formatCents(cents, currency)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${Math.max(2, (cents / maxCat) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Recent activity">
          {feed.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-400">Nothing yet.</p>
          ) : (
            <ul className="space-y-3">
              {feed.map((e) => (
                <li key={e.id}>
                  <Link to={`/trips/${e.tripId}`} className="group flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-500">
                      {e.kind === 'expense' ? (
                        <ReceiptText className="size-4" aria-hidden />
                      ) : (
                        <Plane className="size-4" aria-hidden />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium group-hover:text-blue-700">
                        {e.title}
                      </span>
                      <span className="block truncate text-xs text-stone-500">{e.subtitle}</span>
                    </span>
                    {e.amountCents !== undefined && (
                      <span className="text-sm font-semibold tabular-nums">
                        {formatCents(e.amountCents, e.currency)}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Upcoming">
          {upcoming.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-400">
              No upcoming trips — plan the next one.
            </p>
          ) : (
            <ul className="space-y-3">
              {upcoming.slice(0, 4).map(({ trip }) => (
                <li key={trip.id}>
                  <Link
                    to={`/trips/${trip.id}`}
                    className="group flex items-center justify-between gap-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium group-hover:text-blue-700">
                        {trip.name}
                      </span>
                      <span className="block text-xs text-stone-500">
                        {trip.startDate} · in {daysUntil(trip.startDate!)} days
                      </span>
                    </span>
                    <StatusPill status="upcoming" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Insights"
          action={
            <Link to="/insights" className="text-sm font-medium text-blue-700 hover:underline">
              All insights
            </Link>
          }
        >
          {insights.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-400">
              Add expenses to unlock insights.
            </p>
          ) : (
            <ul className="space-y-3">
              {insights.slice(0, 3).map((i) => (
                <li key={i.id} className="flex gap-2.5">
                  <Lightbulb
                    className={`mt-0.5 size-4 shrink-0 ${
                      i.tone === 'warn'
                        ? 'text-amber-500'
                        : i.tone === 'good'
                          ? 'text-emerald-600'
                          : 'text-blue-600'
                    }`}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{i.title}</p>
                    <p className="text-xs text-stone-500">{i.body}</p>
                    {i.to && (
                      <Link
                        to={i.to}
                        className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                      >
                        View <ArrowRight className="size-3" aria-hidden />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
