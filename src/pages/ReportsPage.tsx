import { Download, FileText, Printer } from 'lucide-react';
import { useBundles } from '../lib/queries';
import { monthLabel, monthlyTotals, tripTotal } from '../lib/derive';
import { formatCents } from '../domain/money';
import { exportSeasonCsv, exportTripCsv } from '../lib/csv';
import { EmptyState, Pill, SectionCard } from '../components/ui';

export default function ReportsPage() {
  const { data: bundles, isLoading } = useBundles();

  if (isLoading) return <div className="skeleton h-96" />;

  if (!bundles || bundles.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No reports yet"
        body="Reports are generated from your trips and expenses — create a trip to get started."
        action={{ to: '/trips/new', label: 'Create a trip' }}
      />
    );
  }

  const currency = bundles[0].trip.currency;
  const allExpenses = bundles.flatMap((b) => b.expenses);
  const months = monthlyTotals(allExpenses);
  const total = tripTotal(allExpenses);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Export what happened — for the team group chat, the coach, or your own records.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Season report">
          <p className="text-sm text-stone-500">
            Every expense across {bundles.length} {bundles.length === 1 ? 'trip' : 'trips'} —{' '}
            {formatCents(total, currency)} total.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportSeasonCsv(bundles)}
              className="btn-primary"
              disabled={allExpenses.length === 0}
            >
              <Download className="size-4" aria-hidden /> CSV
            </button>
            <button type="button" onClick={() => window.print()} className="btn-secondary">
              <Printer className="size-4" aria-hidden /> Print / PDF
            </button>
          </div>
        </SectionCard>

        <SectionCard title="Per-trip reports">
          <ul className="space-y-2">
            {bundles.map(({ trip, expenses }) => (
              <li key={trip.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate font-medium">{trip.name}</span>
                <button
                  type="button"
                  onClick={() => exportTripCsv(trip, expenses)}
                  disabled={expenses.length === 0}
                  className="btn-ghost shrink-0 text-blue-700 disabled:opacity-40"
                >
                  <Download className="size-4" aria-hidden /> CSV
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard title="More formats">
          <ul className="space-y-2 text-sm text-stone-500">
            <li className="flex items-center justify-between">
              Excel export <Pill tone="stone">Phase 2</Pill>
            </li>
            <li className="flex items-center justify-between">
              Family statements <Pill tone="stone">Phase 2</Pill>
            </li>
            <li className="flex items-center justify-between">
              Coach summary <Pill tone="stone">Phase 2</Pill>
            </li>
          </ul>
        </SectionCard>
      </div>

      <SectionCard title="Season summary (printable)">
        {months.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-400">No expenses yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-left text-xs text-stone-500 uppercase">
                  <th className="py-2 pr-4 font-medium">Month</th>
                  <th className="py-2 pr-4 text-right font-medium">Spend</th>
                  <th className="py-2 text-right font-medium">Share of season</th>
                </tr>
              </thead>
              <tbody>
                {months.map((m) => (
                  <tr key={m.month} className="border-b border-stone-100">
                    <td className="py-2.5 pr-4">{monthLabel(m.month)}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">
                      {formatCents(m.cents, currency)}
                    </td>
                    <td className="py-2.5 text-right text-stone-500 tabular-nums">
                      {Math.round((m.cents / total) * 100)}%
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="py-2.5 pr-4 font-semibold">Total</td>
                  <td className="py-2.5 pr-4 text-right font-semibold tabular-nums">
                    {formatCents(total, currency)}
                  </td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
