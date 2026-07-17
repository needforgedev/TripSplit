import { Link } from 'react-router-dom';
import { Bell, Plane, ReceiptText } from 'lucide-react';
import { useBundles } from '../lib/queries';
import { activityFeed } from '../lib/derive';
import { formatCents } from '../domain/money';
import { EmptyState } from '../components/ui';

export default function NotificationsPage() {
  const { data: bundles, isLoading } = useBundles();

  if (isLoading) return <div className="skeleton h-96" />;

  const feed = bundles ? activityFeed(bundles, 30) : [];

  if (feed.length === 0) {
    return (
      <EmptyState
        icon={Bell}
        title="No activity yet"
        body="Trip and expense activity shows up here as it happens in this session."
        action={{ to: '/trips/new', label: 'Create a trip' }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
        <p className="mt-0.5 text-sm text-stone-500">Everything that happened, newest first.</p>
      </div>

      <ol className="relative space-y-5 border-l border-stone-200 pl-6">
        {feed.map((e) => (
          <li key={e.id} className="relative">
            <span
              className="absolute top-0.5 -left-[35px] flex size-6 items-center justify-center rounded-full bg-white ring-1 ring-stone-200"
              aria-hidden
            >
              {e.kind === 'expense' ? (
                <ReceiptText className="size-3 text-blue-600" />
              ) : (
                <Plane className="size-3 text-emerald-600" />
              )}
            </span>
            <Link to={`/trips/${e.tripId}`} className="group block">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium group-hover:text-blue-700">
                  {e.kind === 'expense' ? 'Expense added — ' : ''}
                  {e.title}
                </p>
                {e.amountCents !== undefined && (
                  <span className="text-sm font-semibold tabular-nums">
                    {formatCents(e.amountCents, e.currency)}
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500">
                {e.subtitle} · {e.date}
              </p>
            </Link>
          </li>
        ))}
      </ol>

      <p className="text-center text-xs text-stone-400">
        Reminders, budget alerts and receipt approvals arrive with accounts in Phase 2.
      </p>
    </div>
  );
}
