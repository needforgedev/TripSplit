import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, ReceiptText } from 'lucide-react';
import { useBundles } from '../lib/queries';
import { formatCents } from '../domain/money';
import { CATEGORIES, categoryMeta } from '../ui/categories';
import { EmptyState } from '../components/ui';

export default function ExpensesPage() {
  const { data: bundles, isLoading } = useBundles();
  const [params, setParams] = useSearchParams();
  const [category, setCategory] = useState('');
  const [tripFilter, setTripFilter] = useState('');
  const query = params.get('q') ?? '';

  const rows = useMemo(() => {
    if (!bundles) return [];
    return bundles
      .flatMap(({ trip, expenses }) =>
        expenses.map((e) => ({
          e,
          trip,
          payer: trip.members.find((m) => m.id === e.paidBy)?.name ?? 'Unknown',
        })),
      )
      .filter(
        ({ e, trip }) =>
          (!query || e.description.toLowerCase().includes(query.toLowerCase())) &&
          (!category || e.category === category) &&
          (!tripFilter || trip.id === tripFilter),
      )
      .sort((a, b) => b.e.date.localeCompare(a.e.date));
  }, [bundles, query, category, tripFilter]);

  if (isLoading) return <div className="skeleton h-96" />;

  if (!bundles || bundles.length === 0) {
    return (
      <EmptyState
        icon={ReceiptText}
        title="No expenses yet"
        body="Create a trip, then log expenses as they happen — they all show up here."
        action={{ to: '/trips/new', label: 'Create a trip' }}
      />
    );
  }

  const total = rows.reduce((s, r) => s + r.e.amountCents, 0);
  const currency = bundles[0].trip.currency;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Expenses</h1>
          <p className="mt-0.5 text-sm text-stone-500">
            {rows.length} {rows.length === 1 ? 'expense' : 'expenses'} ·{' '}
            {formatCents(total, currency)}
          </p>
        </div>
        <Link to="/expenses/new" className="btn-primary">
          <Plus className="size-4" aria-hidden /> Add expense
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          className="input max-w-xs"
          placeholder="Search descriptions…"
          value={query}
          onChange={(e) =>
            setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })
          }
        />
        <select
          className="input w-auto"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji} {c.label}
            </option>
          ))}
        </select>
        <select
          className="input w-auto"
          value={tripFilter}
          onChange={(e) => setTripFilter(e.target.value)}
          aria-label="Filter by trip"
        >
          <option value="">All trips</option>
          {bundles.map(({ trip }) => (
            <option key={trip.id} value={trip.id}>
              {trip.name}
            </option>
          ))}
        </select>
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ReceiptText}
            title="Nothing matches"
            body="Try clearing the search or filters."
          />
        </div>
      ) : (
        <div className="card divide-y divide-stone-100">
          {rows.map(({ e, trip, payer }) => (
            <Link
              key={e.id}
              to={`/trips/${trip.id}`}
              className="flex items-center gap-3 p-4 hover:bg-stone-50 sm:gap-4"
            >
              <span className="text-2xl" aria-hidden>
                {categoryMeta(e.category).emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{e.description}</span>
                <span className="block truncate text-xs text-stone-500">
                  {e.date} · {trip.name} · paid by {payer}
                </span>
              </span>
              <span className="font-semibold tabular-nums">
                {formatCents(e.amountCents, trip.currency)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
