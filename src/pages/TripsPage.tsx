import { Link } from 'react-router-dom';
import { CalendarDays, Map, ReceiptText } from 'lucide-react';
import { useBundles } from '../lib/queries';
import { outstandingTotal, tripStatus, tripTotal, daysUntil } from '../lib/derive';
import { formatCents } from '../domain/money';
import { AvatarGroup, EmptyState, MeterBar, Pill, StatusPill } from '../components/ui';

export default function TripsPage() {
  const { data: bundles, isLoading } = useBundles();

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-52" />
        ))}
      </div>
    );
  }

  if (!bundles || bundles.length === 0) {
    return (
      <EmptyState
        icon={Map}
        title="No trips yet"
        body="Create your first trip to start tracking and splitting group costs — or start from a template built for your sport."
        action={{ to: '/trips/new', label: 'Create a trip' }}
        secondary={{ to: '/templates', label: 'Browse templates' }}
      />
    );
  }

  const sorted = [...bundles].sort((a, b) =>
    (b.trip.startDate ?? b.trip.createdAt).localeCompare(a.trip.startDate ?? a.trip.createdAt),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trips</h1>
          <p className="mt-0.5 text-sm text-stone-500">
            {bundles.length} {bundles.length === 1 ? 'trip' : 'trips'} this season.
          </p>
        </div>
        <Link to="/trips/new" className="btn-primary">
          New trip
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sorted.map((bundle) => {
          const { trip, expenses } = bundle;
          const status = tripStatus(trip);
          const total = tripTotal(expenses);
          const outstanding = outstandingTotal([bundle]);
          const overBudget = trip.budgetCents !== undefined && total > trip.budgetCents;
          return (
            <Link key={trip.id} to={`/trips/${trip.id}`} className="card card-hover flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <StatusPill status={status} />
                {status === 'upcoming' && trip.startDate && (
                  <span className="text-xs font-medium text-stone-500">
                    in {daysUntil(trip.startDate)} days
                  </span>
                )}
              </div>
              <h2 className="mt-3 text-lg font-semibold tracking-tight">{trip.name}</h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-stone-500">
                <CalendarDays className="size-3.5" aria-hidden />
                {trip.startDate
                  ? `${trip.startDate}${trip.endDate ? ` → ${trip.endDate}` : ''}`
                  : 'Dates not set'}
              </p>

              <div className="mt-4 flex items-center justify-between gap-2">
                <AvatarGroup members={trip.members} />
                <span className="flex items-center gap-1 text-xs text-stone-500">
                  <ReceiptText className="size-3.5" aria-hidden />
                  {expenses.length}
                </span>
              </div>

              <div className="mt-4 border-t border-stone-100 pt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-stone-500">Spent</span>
                  <span className="font-semibold tabular-nums">
                    {formatCents(total, trip.currency)}
                    {trip.budgetCents !== undefined && (
                      <span className="ml-1 text-xs font-normal text-stone-400">
                        / {formatCents(trip.budgetCents, trip.currency)}
                      </span>
                    )}
                  </span>
                </div>
                {trip.budgetCents !== undefined && trip.budgetCents > 0 && (
                  <MeterBar
                    pct={(total / trip.budgetCents) * 100}
                    tone={overBudget ? 'red' : 'blue'}
                    className="mt-2"
                  />
                )}
                <div className="mt-3 flex items-center gap-1.5">
                  {outstanding > 0 ? (
                    <Pill tone="amber">{formatCents(outstanding, trip.currency)} outstanding</Pill>
                  ) : expenses.length > 0 ? (
                    <Pill tone="emerald">Settled</Pill>
                  ) : (
                    <Pill tone="stone">No expenses yet</Pill>
                  )}
                  {overBudget && <Pill tone="red">Over budget</Pill>}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
