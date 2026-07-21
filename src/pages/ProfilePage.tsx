import { useEffect, useState } from 'react';
import { Award, CreditCard } from 'lucide-react';
import { useBundles, useProfile, useUpdateProfile } from '../lib/queries';
import { openSettlements, tripTotal } from '../lib/derive';
import { usePrefs, setPrefs } from '../lib/prefs';
import { useSession } from '../lib/auth';
import { DEMO_MODE } from '../lib/supabase';
import { Avatar, Pill, SectionCard, StatCard } from '../components/ui';

export default function ProfilePage() {
  const prefs = usePrefs();
  const { session } = useSession();
  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const { data: bundles = [] } = useBundles();
  const [name, setName] = useState(DEMO_MODE ? prefs.displayName : '');
  const [saved, setSaved] = useState(false);

  // Authed: the input reflects the account profile once it loads.
  useEffect(() => {
    if (!DEMO_MODE && profile) setName(profile.displayName);
  }, [profile]);

  const displayName = DEMO_MODE
    ? prefs.displayName
    : profile?.displayName || session?.user.email || '';

  function save() {
    const trimmed = name.trim();
    if (DEMO_MODE) {
      setPrefs({ displayName: trimmed });
    } else {
      updateProfile.mutate({ displayName: trimmed });
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  const expenseCount = bundles.reduce((s, b) => s + b.expenses.length, 0);
  const total = tripTotal(bundles.flatMap((b) => b.expenses));
  const currency = bundles[0]?.trip.currency ?? prefs.defaultCurrency;
  const settledTrips = bundles.filter(
    (b) =>
      b.expenses.length > 0 && openSettlements([b]).length === 0,
  ).length;

  const achievements = [
    { id: 'first-trip', label: 'First trip created', earned: bundles.length >= 1 },
    { id: 'five-expenses', label: '5 expenses logged', earned: expenseCount >= 5 },
    { id: 'settled', label: 'Settled a trip', earned: settledTrips >= 1 },
    { id: 'season', label: '3+ trips in a season', earned: bundles.length >= 3 },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Avatar name={displayName || '?'} size="lg" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {displayName || 'Your profile'}
          </h1>
          <p className="text-sm text-stone-500">
            {DEMO_MODE
              ? 'Session profile — no account needed in the demo.'
              : session?.user.email}
          </p>
        </div>
      </div>

      <SectionCard title="Personal information">
        <div className="flex max-w-md gap-2">
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Display name"
            aria-label="Display name"
          />
          <button type="button" onClick={save} className="btn-primary shrink-0">
            {saved ? 'Saved' : 'Save'}
          </button>
        </div>
        <p className="mt-2 text-xs text-stone-400">
          {DEMO_MODE
            ? 'Used for your avatar in the top bar. Stored only in this browser session.'
            : 'Used for your avatar and as your member name on new trips. Synced to your account across devices.'}
        </p>
        {updateProfile.isError && (
          <p className="mt-2 text-sm text-red-600">
            {updateProfile.error instanceof Error
              ? updateProfile.error.message
              : 'Could not save — try again'}
          </p>
        )}
      </SectionCard>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Trips this session" value={String(bundles.length)} />
        <StatCard label="Expenses logged" value={String(expenseCount)} />
        <StatCard label="Total tracked" cents={total} currency={currency} />
      </div>

      <SectionCard title="Achievements">
        <ul className="grid gap-2 sm:grid-cols-2">
          {achievements.map((a) => (
            <li
              key={a.id}
              className={`flex items-center gap-3 rounded-2xl border p-3.5 ${
                a.earned ? 'border-emerald-200 bg-emerald-50/60' : 'border-stone-200 opacity-60'
              }`}
            >
              <Award
                className={`size-5 ${a.earned ? 'text-emerald-600' : 'text-stone-400'}`}
                aria-hidden
              />
              <span className="text-sm font-medium">{a.label}</span>
              {a.earned && <Pill tone="emerald">Earned</Pill>}
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Payment methods">
        <div className="flex items-center gap-3 text-sm text-stone-500">
          <CreditCard className="size-5 text-stone-400" aria-hidden />
          Saved payment methods arrive with Stripe integration in Phase 2.
        </div>
      </SectionCard>
    </div>
  );
}
