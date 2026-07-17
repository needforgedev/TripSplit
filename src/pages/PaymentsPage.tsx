import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, CreditCard } from 'lucide-react';
import { useBundles } from '../lib/queries';
import { openSettlements, outstandingTotal } from '../lib/derive';
import { formatCents } from '../domain/money';
import { Avatar, EmptyState, Pill, SectionCard, StatCard } from '../components/ui';

export default function PaymentsPage() {
  const { data: bundles, isLoading } = useBundles();
  const [copiedTrip, setCopiedTrip] = useState<string | null>(null);

  if (isLoading) return <div className="skeleton h-96" />;

  if (!bundles || bundles.length === 0) {
    return (
      <EmptyState
        icon={CreditCard}
        title="No payments to track yet"
        body="Once trips have expenses, settlement suggestions show up here — who pays whom, in as few payments as possible."
        action={{ to: '/trips/new', label: 'Create a trip' }}
      />
    );
  }

  const currency = bundles[0].trip.currency;
  const open = openSettlements(bundles);
  const byTrip = bundles
    .map((b) => ({
      trip: b.trip,
      settlements: open.filter((o) => o.trip.id === b.trip.id).map((o) => o.settlement),
    }))
    .filter((g) => g.settlements.length > 0);
  const settledTrips = bundles.filter(
    (b) => b.expenses.length > 0 && !byTrip.some((g) => g.trip.id === b.trip.id),
  );

  async function copyTrip(tripName: string, tripId: string, lines: string[]) {
    try {
      await navigator.clipboard.writeText(`${tripName} — settle up:\n${lines.join('\n')}`);
      setCopiedTrip(tripId);
      setTimeout(() => setCopiedTrip(null), 1800);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          The fewest payments that zero out every trip.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Outstanding" cents={outstandingTotal(bundles)} currency={currency} />
        <StatCard label="Suggested payments" value={String(open.length)} />
        <StatCard
          label="Settled trips"
          value={String(settledTrips.length)}
          sub={`of ${bundles.filter((b) => b.expenses.length > 0).length} with expenses`}
        />
      </div>

      {byTrip.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={CreditCard}
            title="All settled"
            body="No outstanding balances across any trip. 🎉"
          />
        </div>
      ) : (
        byTrip.map(({ trip, settlements }) => {
          const memberName = (id: string) =>
            trip.members.find((m) => m.id === id)?.name ?? 'Unknown';
          const lines = settlements.map(
            (s) =>
              `${memberName(s.fromMemberId)} pays ${memberName(s.toMemberId)} ${formatCents(s.amountCents, trip.currency)}`,
          );
          return (
            <SectionCard
              key={trip.id}
              title={trip.name}
              action={
                <button
                  type="button"
                  onClick={() => copyTrip(trip.name, trip.id, lines)}
                  className="btn-ghost text-blue-700"
                >
                  <Copy className="size-4" aria-hidden />
                  {copiedTrip === trip.id ? 'Copied' : 'Copy'}
                </button>
              }
            >
              <div className="divide-y divide-stone-100">
                {settlements.map((s, i) => (
                  <div key={i} className="flex items-center justify-between gap-3 py-3">
                    <span className="flex items-center gap-2 text-sm">
                      <Avatar name={memberName(s.fromMemberId)} size="sm" />
                      <span className="font-semibold">{memberName(s.fromMemberId)}</span>
                      <span className="text-stone-400" aria-hidden>
                        →
                      </span>
                      <Avatar name={memberName(s.toMemberId)} size="sm" />
                      <span className="font-semibold">{memberName(s.toMemberId)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-semibold tabular-nums">
                        {formatCents(s.amountCents, trip.currency)}
                      </span>
                      <Pill tone="amber">pending</Pill>
                    </span>
                  </div>
                ))}
              </div>
              <Link
                to={`/trips/${trip.id}`}
                className="mt-2 inline-block text-sm font-medium text-blue-700 hover:underline"
              >
                Open trip
              </Link>
            </SectionCard>
          );
        })
      )}

      <p className="text-center text-xs text-stone-400">
        Payment requests and Stripe payment links arrive in Phase 2 — for now, copy and share the
        summary.
      </p>
    </div>
  );
}
