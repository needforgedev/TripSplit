import { Link } from 'react-router-dom';
import { ArrowRight, Lightbulb, Sparkles } from 'lucide-react';
import { useBundles } from '../lib/queries';
import { buildInsights, outstandingTotal, tripTotal } from '../lib/derive';
import { EmptyState, StatCard } from '../components/ui';

const TONE_STYLES = {
  info: 'border-blue-100 bg-blue-50/60',
  good: 'border-emerald-100 bg-emerald-50/60',
  warn: 'border-amber-100 bg-amber-50/60',
} as const;

export default function InsightsPage() {
  const { data: bundles, isLoading } = useBundles();

  if (isLoading) return <div className="skeleton h-96" />;

  const insights = bundles ? buildInsights(bundles) : [];

  if (!bundles || bundles.length === 0 || insights.length === 0) {
    return (
      <EmptyState
        icon={Lightbulb}
        title="Insights unlock with data"
        body="Add trips and expenses, and TripSplit surfaces what's driving your costs — computed entirely from this session's data, nothing invented."
        action={{ to: '/trips/new', label: 'Create a trip' }}
      />
    );
  }

  const total = tripTotal(bundles.flatMap((b) => b.expenses));
  const withSpend = bundles.filter((b) => b.expenses.length > 0);
  const avg = withSpend.length ? Math.round(total / withSpend.length) : 0;
  const currency = bundles[0].trip.currency;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          Insights <Sparkles className="size-5 text-amber-500" aria-hidden />
        </h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Computed live from your session's data — no estimates, no made-up benchmarks.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Season so far" cents={total} currency={currency} />
        <StatCard label="Avg per trip" cents={avg} currency={currency} />
        <StatCard label="Outstanding" cents={outstandingTotal(bundles)} currency={currency} />
      </div>

      <div className="grid gap-3">
        {insights.map((i) => (
          <div key={i.id} className={`rounded-2xl border p-5 ${TONE_STYLES[i.tone]}`}>
            <p className="font-semibold">{i.title}</p>
            <p className="mt-1 text-sm text-stone-600">{i.body}</p>
            {i.to && (
              <Link
                to={i.to}
                className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
              >
                Take a look <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </div>
        ))}
      </div>

      <p className="text-xs text-stone-400">
        Benchmark comparisons (“vs. similar teams”) and AI cost-saving suggestions arrive in Phase
        2, once there's real aggregate data to compare against.
      </p>
    </div>
  );
}
